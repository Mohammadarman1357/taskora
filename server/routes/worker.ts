import { Router } from 'express';
import { COINS_PER_USD, MIN_WITHDRAWAL_COINS } from '../config/constants.ts';
import { requireAuth, requireWorker } from '../middleware/auth.ts';
import { dataStore } from '../services/dataStore.ts';
import {
  createSubmissionSchema,
  createWithdrawalSchema,
  sanitizeId,
} from '../utils/validation.ts';

export const workerRouter = Router();

workerRouter.use(requireAuth, requireWorker);

workerRouter.get('/stats', async (req, res, next) => {
  try {
    const stats = await dataStore.getWorkerStats(req.user!.email);
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/tasks', async (req, res, next) => {
  try {
    const result = await dataStore.listAvailableTasks({
      search: typeof req.query.search === 'string' ? req.query.search : '',
      category: typeof req.query.category === 'string' ? req.query.category : '',
      sort: typeof req.query.sort === 'string' ? req.query.sort : 'newest',
      minReward: typeof req.query.minReward === 'string' ? Number(req.query.minReward) : 0,
      page: typeof req.query.page === 'string' ? Number(req.query.page) : 1,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : 9,
      workerEmail: req.user!.email,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/tasks/:id', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const data = await dataStore.getTaskByIdForWorker(id, req.user!.email);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/submissions', async (req, res, next) => {
  try {
    const parsed = createSubmissionSchema.parse(req.body);
    const taskId = sanitizeId(parsed.task_id);
    const submission = await dataStore.createSubmission({
      taskId,
      worker: req.user!,
      submissionDetails: parsed.submission_details,
    });
    res.status(201).json({ submission, message: 'Submission sent for buyer review.' });
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/submissions', async (req, res, next) => {
  try {
    const result = await dataStore.listWorkerSubmissions({
      workerEmail: req.user!.email,
      status: typeof req.query.status === 'string' ? req.query.status : '',
      page: typeof req.query.page === 'string' ? Number(req.query.page) : 1,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : 8,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/withdrawals', async (req, res, next) => {
  try {
    const items = await dataStore.listWorkerWithdrawals(req.user!.email);
    const availableCoins = req.user!.coins;
    const maxWithdrawableUsd = Math.floor((availableCoins / COINS_PER_USD) * 100) / 100;
    res.json({
      items,
      availableCoins,
      reservedCoins: req.user!.reserved_coins,
      maxWithdrawableUsd,
      coinsPerUsd: COINS_PER_USD,
      minWithdrawalCoins: MIN_WITHDRAWAL_COINS,
    });
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/withdrawals', async (req, res, next) => {
  try {
    const parsed = createWithdrawalSchema.parse(req.body);
    const result = await dataStore.createWithdrawal({
      worker: req.user!,
      withdrawalCoin: parsed.withdrawal_coin,
      paymentSystem: parsed.payment_system,
      accountNumber: parsed.account_number,
    });
    res.status(201).json({
      ...result,
      message: `Withdrawal request for ${result.withdrawal.withdrawal_coin} coins ($${result.withdrawal.withdrawal_amount.toFixed(2)}) submitted.`,
    });
  } catch (err) {
    next(err);
  }
});
