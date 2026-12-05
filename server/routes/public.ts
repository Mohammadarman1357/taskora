import { Router } from 'express';
import { COIN_PACKAGES, COINS_PER_USD, MIN_WITHDRAWAL_COINS } from '../config/constants.ts';
import { dataStore } from '../services/dataStore.ts';

export const publicRouter = Router();

publicRouter.get('/config', async (_req, res, next) => {
  try {
    const adminCount = await dataStore.countAdmins();
    res.json({
      githubUrl:
        process.env.CLIENT_GITHUB_URL?.trim() ||
        process.env.VITE_CLIENT_GITHUB_URL?.trim() ||
        'https://github.com/taskora-platform/taskora-client',
      serverGithubUrl:
        process.env.SERVER_GITHUB_URL?.trim() ||
        'https://github.com/taskora-platform/taskora-server',
      linkedinUrl: process.env.SOCIAL_LINKEDIN_URL?.trim() || 'https://linkedin.com',
      facebookUrl: process.env.SOCIAL_FACEBOOK_URL?.trim() || 'https://facebook.com',
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      imgbbConfigured: Boolean(process.env.IMGBB_API_KEY?.trim()),
      googleAuthConfigured: Boolean(
        process.env.VITE_FIREBASE_API_KEY?.trim() &&
          (process.env.FIREBASE_PROJECT_ID?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim())
      ),
      adminBootstrapAvailable: !process.env.ADMIN_PASSWORD?.trim() && adminCount === 0,
      coinsPerUsd: COINS_PER_USD,
      minWithdrawalCoins: MIN_WITHDRAWAL_COINS,
      coinPackages: COIN_PACKAGES,
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/stats', async (_req, res, next) => {
  try {
    const stats = await dataStore.getPublicStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/top-workers', async (_req, res, next) => {
  try {
    const workers = await dataStore.getTopWorkers(6);
    res.json({ items: workers });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/featured-tasks', async (_req, res, next) => {
  try {
    const tasks = await dataStore.getFeaturedTasks(6);
    res.json({ items: tasks });
  } catch (err) {
    next(err);
  }
});
