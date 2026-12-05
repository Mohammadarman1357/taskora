import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { connectDatabase } from './server/config/db.ts';
import { handleStripeWebhook } from './server/routes/buyer.ts';
import { apiRouter } from './server/routes/index.ts';
import { dataStore } from './server/services/dataStore.ts';
import { HttpError } from './server/utils/validation.ts';

async function startServer() {
  await connectDatabase();
  await dataStore.seedIfNeeded();

  const app = express();
  app.set('trust proxy', 1);

  // Strict CORS allowlist (never wildcard on credentialed endpoints)
  const configuredOrigins = new Set(
    [process.env.CLIENT_URL, process.env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000']
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().replace(/\/$/, ''))
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: false });
        return;
      }
      const cleanOrigin = origin.replace(/\/$/, '');
      const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
      let isSameHost = false;
      if (host) {
        try {
          isSameHost = new URL(cleanOrigin).host === host;
        } catch {
          isSameHost = false;
        }
      }
      if (isSameHost || configuredOrigins.has(cleanOrigin)) {
        callback(null, { origin: cleanOrigin, credentials: true });
      } else {
        callback(null, { origin: false });
      }
    })
  );

  // Baseline security headers (avoid X-Frame-Options so iframe preview stays embeddable)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Stripe webhook requires the raw unparsed request body for signature verification
  app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), (req, res) => {
    void handleStripeWebhook(req, res);
  });

  // JSON body parser (8MB limit to accommodate base64 ImgBB image uploads)
  app.use(express.json({ limit: '8mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Mount API routes
  app.use('/api', apiRouter);

  // Unknown API route 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      const firstIssue = err.issues[0];
      res.status(400).json({
        message: firstIssue?.message || 'Invalid input provided.',
        errors: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }
    if (err instanceof HttpError) {
      res.status(err.status).json({
        message: err.message,
        ...(err.code ? { code: err.code } : {}),
      });
      return;
    }
    console.error('[server] Unhandled error:', err);
    res.status(500).json({ message: 'An unexpected server error occurred. Please try again.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`[taskora] Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[taskora] Fatal startup error:', err);
  process.exit(1);
});
