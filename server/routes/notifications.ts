import { Router } from 'express';
import { requireAuth } from '../middleware/auth.ts';
import { dataStore } from '../services/dataStore.ts';
import { sanitizeId } from '../utils/validation.ts';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const result = await dataStore.listNotifications(req.user!.email);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/read-all', async (req, res, next) => {
  try {
    await dataStore.markAllNotificationsRead(req.user!.email);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    await dataStore.markNotificationRead(id, req.user!.email);
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});
