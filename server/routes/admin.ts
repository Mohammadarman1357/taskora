import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { dataStore } from '../services/dataStore.ts';
import { sanitizeId, updateRoleSchema } from '../utils/validation.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/stats', async (_req, res, next) => {
  try {
    const stats = await dataStore.getAdminStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const role = typeof req.query.role === 'string' ? req.query.role : '';
    const items = await dataStore.listAllUsers(search, role);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id/role', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const parsed = updateRoleSchema.parse(req.body);
    const user = await dataStore.updateUserRole(id, parsed.role);
    res.json({ user, message: `Updated ${user.name}'s role to ${user.role}.` });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/users/:id', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    await dataStore.deleteUser(id, req.user!.id);
    res.json({ message: 'User account removed.' });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/tasks', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const items = await dataStore.listAllTasks(search);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/tasks/:id', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const result = await dataStore.adminDeleteTask(id);
    res.json({
      ...result,
      message:
        result.refundedCoins > 0
          ? `Task removed and ${result.refundedCoins} unused coins refunded to the buyer.`
          : 'Task removed.',
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/withdrawals', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const items = await dataStore.listWithdrawalsForAdmin(status);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/withdrawals/:id/approve', async (req, res, next) => {
  try {
    const id = sanitizeId(req.params.id);
    const withdrawal = await dataStore.approveWithdrawal(id);
    res.json({
      withdrawal,
      message: `Approved payout of ${withdrawal.withdrawal_coin} coins ($${withdrawal.withdrawal_amount.toFixed(2)}) for ${withdrawal.worker_name}.`,
    });
  } catch (err) {
    next(err);
  }
});
