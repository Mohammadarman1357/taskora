import { Router } from 'express';
import { adminRouter } from './admin.ts';
import { authRouter } from './auth.ts';
import { buyerRouter } from './buyer.ts';
import { notificationsRouter } from './notifications.ts';
import { publicRouter } from './public.ts';
import { uploadRouter } from './upload.ts';
import { workerRouter } from './worker.ts';

export const apiRouter = Router();

apiRouter.use('/public', publicRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/worker', workerRouter);
apiRouter.use('/buyer', buyerRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/upload', uploadRouter);

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
