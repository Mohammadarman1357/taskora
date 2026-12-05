import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { Router } from 'express';
import Stripe from 'stripe';
import { COIN_PACKAGES } from '../config/constants.ts';
import { requireAuth, requireBuyer } from '../middleware/auth.ts';
import { paymentRateLimiter } from '../middleware/rateLimit.ts';
import { dataStore } from '../services/dataStore.ts';
import {
  checkoutPackageSchema,
  createTaskSchema,
  HttpError,
  sanitizeId,
  updateTaskSchema,
} from '../utils/validation.ts';

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

export async function handleStripeWebhook(req: Request, res: Response): Promise<void> {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !webhookSecret) {
    res.status(400).json({ message: 'Stripe webhook is not configured.' });
    return;
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ message: 'Missing Stripe signature header.' });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, webhookSecret);
  } catch (err) {
    res.status(400).json({
      message: `Webhook signature verification failed: ${err instanceof Error ? err.message : 'invalid'}`,
    });
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status !== 'paid') {
      res.json({ received: true });
      return;
    }

    const buyerEmail = session.metadata?.buyer_email?.toLowerCase();
    const packageId = session.metadata?.package_id;
    const pkg = COIN_PACKAGES.find((p) => p.id === packageId);
    if (!buyerEmail || !pkg) {
      res.status(400).json({ message: 'Invalid checkout session metadata.' });
      return;
    }

    const txId = String(session.payment_intent || session.id);
    await dataStore.recordPaymentAndCreditCoins({
      buyerEmail,
      packageLabel: `${pkg.label} (${pkg.coins} Coins)`,
      amountUsd: pkg.priceUsd,
      coins: pkg.coins,
      transactionId: txId,
      paymentStatus: 'paid',
    });
  }

  res.json({ received: true });
}

export const buyerRouter = Router();

buyerRouter.use(requireAuth, requireBuyer);

buyerRouter.get('/stats', async (req, res, next) => {
  try {
    const stats = await dataStore.getBuyerStats(req.user!.email);
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

buyerRouter.get('/submissions/pending', async (req, res, next) => {
  try {
    const items = await dataStore.listBuyerPendingSubmissions(req.user!.email);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

buyerRouter.patch('/submissions/:id/approve', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const submission = await dataStore.approveSubmission(id, req.user!.email);
    res.json({
      submission,
      message: `Approved submission and credited ${submission.payable_amount} coins to ${submission.worker_name}.`,
    });
  } catch (err) {
    next(err);
  }
});

buyerRouter.patch('/submissions/:id/reject', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const submission = await dataStore.rejectSubmission(id, req.user!.email);
    res.json({
      submission,
      message: `Submission from ${submission.worker_name} was rejected.`,
    });
  } catch (err) {
    next(err);
  }
});

buyerRouter.post('/tasks', async (req, res, next) => {
  try {
    const parsed = createTaskSchema.parse(req.body);
    const result = await dataStore.createTask({
      buyer: req.user!,
      task_title: parsed.task_title,
      task_detail: parsed.task_detail,
      category: parsed.category,
      required_workers: parsed.required_workers,
      payable_amount: parsed.payable_amount,
      completion_date: parsed.completion_date,
      submission_info: parsed.submission_info,
      task_image_url: parsed.task_image_url || '',
    });
    res.status(201).json({
      ...result,
      message: `Task published. ${result.totalCost} coins reserved from your balance.`,
    });
  } catch (err) {
    next(err);
  }
});

buyerRouter.get('/tasks', async (req, res, next) => {
  try {
    const items = await dataStore.listBuyerTasks(req.user!.email);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

buyerRouter.patch('/tasks/:id', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const parsed = updateTaskSchema.parse(req.body);
    const task = await dataStore.updateBuyerTask({
      taskId: id,
      buyerEmail: req.user!.email,
      task_title: parsed.task_title,
      task_detail: parsed.task_detail,
      submission_info: parsed.submission_info,
    });
    res.json({ task, message: 'Task updated successfully.' });
  } catch (err) {
    next(err);
  }
});

buyerRouter.delete('/tasks/:id', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const result = await dataStore.deleteBuyerTask(id, req.user!.email);
    res.json({
      ...result,
      message:
        result.refundedCoins > 0
          ? `Task deleted. ${result.refundedCoins} unused coins refunded to your account.`
          : 'Task deleted. All funded worker slots were already paid out.',
    });
  } catch (err) {
    next(err);
  }
});

buyerRouter.get('/payments', async (req, res, next) => {
  try {
    const items = await dataStore.listBuyerPayments(req.user!.email);
    res.json({
      items,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      packages: COIN_PACKAGES,
    });
  } catch (err) {
    next(err);
  }
});

buyerRouter.post('/payments/create-checkout', paymentRateLimiter, async (req, res, next) => {
  try {
    const parsed = checkoutPackageSchema.parse(req.body);
    const pkg = COIN_PACKAGES.find((p) => p.id === parsed.packageId);
    if (!pkg) {
      throw new HttpError(400, 'Selected coin package does not exist.');
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(200).json({
        mode: 'demo',
        message: 'Stripe credentials are not configured. Demo payment mode is active.',
        package: pkg,
      });
      return;
    }

    const baseUrl =
      process.env.APP_URL?.trim() ||
      process.env.CLIENT_URL?.trim() ||
      `${(req.headers['x-forwarded-proto'] as string) || req.protocol}://${req.headers['x-forwarded-host'] || req.headers.host}`;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: req.user!.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: pkg.priceCents,
            product_data: {
              name: `Taskora ${pkg.label} — ${pkg.coins} Coins`,
              description: pkg.audience,
            },
          },
        },
      ],
      metadata: {
        buyer_email: req.user!.email,
        package_id: pkg.id,
        coins: String(pkg.coins),
      },
      success_url: `${baseUrl.replace(/\/$/, '')}/dashboard/buyer/payments?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl.replace(/\/$/, '')}/dashboard/buyer/purchase?checkout=cancelled`,
    });

    res.json({
      mode: 'stripe',
      checkoutUrl: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Explicitly labeled Demo Payment Mode endpoint — ONLY active when STRIPE_SECRET_KEY is not configured.
 * Records status as 'demo_paid' so demo transactions are never misrepresented as real charges.
 */
buyerRouter.post('/payments/demo-complete', paymentRateLimiter, async (req, res, next) => {
  try {
    if (process.env.STRIPE_SECRET_KEY?.trim()) {
      throw new HttpError(
        403,
        'Demo payment mode is disabled while live/test Stripe credentials are configured.'
      );
    }

    const parsed = checkoutPackageSchema.parse(req.body);
    const pkg = COIN_PACKAGES.find((p) => p.id === parsed.packageId);
    if (!pkg) {
      throw new HttpError(400, 'Selected coin package does not exist.');
    }

    // Optional client idempotency key to prevent accidental double-clicks
    const rawKey = typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
    const txId =
      rawKey && /^[a-zA-Z0-9_-]{8,64}$/.test(rawKey)
        ? `demo_${rawKey}`
        : `demo_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

    const result = await dataStore.recordPaymentAndCreditCoins({
      buyerEmail: req.user!.email,
      packageLabel: `${pkg.label} (${pkg.coins} Coins)`,
      amountUsd: pkg.priceUsd,
      coins: pkg.coins,
      transactionId: txId,
      paymentStatus: 'demo_paid',
    });

    res.status(result.alreadyProcessed ? 200 : 201).json({
      ...result,
      message: result.alreadyProcessed
        ? 'This demo transaction was already processed.'
        : `Demo checkout completed: ${pkg.coins} test coins added to your balance.`,
    });
  } catch (err) {
    next(err);
  }
});
