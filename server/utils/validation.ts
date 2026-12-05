import { z } from 'zod';
import { MIN_WITHDRAWAL_COINS, PAYMENT_METHODS } from '../config/constants.ts';

export class HttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return /^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const safeImageUrlSchema = z
  .string()
  .trim()
  .max(1000, 'Image URL is too long')
  .refine((val) => isSafeImageUrl(val), 'Image URL must use http://, https://, or a verified asset path')
  .optional()
  .default('');

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be under 128 characters')
  .refine((p) => /[A-Z]/.test(p), 'Password must include at least one uppercase letter')
  .refine((p) => /[a-z]/.test(p), 'Password must include at least one lowercase letter')
  .refine((p) => /[0-9]/.test(p), 'Password must include at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').max(160).transform((e) => e.toLowerCase()),
  password: strongPasswordSchema,
  photoURL: safeImageUrlSchema,
  role: z.enum(['worker', 'buyer'], { message: 'Role must be Worker or Buyer' }),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160).transform((e) => e.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(128),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(20, 'Valid Google ID token is required').max(8000),
  role: z.enum(['worker', 'buyer']).optional().default('worker'),
});

export const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2).max(100).optional().default('Taskora Administrator'),
  email: z.string().trim().email('Valid email is required').max(160).transform((e) => e.toLowerCase()),
  password: strongPasswordSchema,
});

export const createTaskSchema = z.object({
  task_title: z.string().trim().min(4, 'Task title must be at least 4 characters').max(160),
  task_detail: z.string().trim().min(10, 'Task description must be at least 10 characters').max(4000),
  category: z.string().trim().min(2).max(60).optional().default('General'),
  required_workers: z.coerce.number().int().min(1, 'At least 1 worker is required').max(10000),
  payable_amount: z.coerce.number().int().min(1, 'Payable amount must be at least 1 coin').max(100000),
  completion_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format for completion date'),
  submission_info: z.string().trim().min(5, 'Provide clear submission instructions').max(2000),
  task_image_url: safeImageUrlSchema,
});

export const updateTaskSchema = z.object({
  task_title: z.string().trim().min(4, 'Task title must be at least 4 characters').max(160),
  task_detail: z.string().trim().min(10, 'Task description must be at least 10 characters').max(4000),
  submission_info: z.string().trim().min(5, 'Provide clear submission instructions').max(2000),
});

export const createSubmissionSchema = z.object({
  task_id: z.string().trim().min(4, 'Invalid task ID').max(64),
  submission_details: z
    .string()
    .trim()
    .min(10, 'Please include thorough proof or deliverables (at least 10 characters)')
    .max(5000),
});

export const createWithdrawalSchema = z.object({
  withdrawal_coin: z.coerce
    .number()
    .int('Withdrawal coins must be a whole number')
    .min(MIN_WITHDRAWAL_COINS, `Minimum withdrawal is ${MIN_WITHDRAWAL_COINS} coins ($10)`),
  payment_system: z.enum(PAYMENT_METHODS, { message: 'Select a valid payment method' }),
  account_number: z.string().trim().min(4, 'Account number or email is required').max(120),
});

export const updateRoleSchema = z.object({
  role: z.enum(['admin', 'buyer', 'worker'], { message: 'Invalid role selected' }),
});

export const checkoutPackageSchema = z.object({
  packageId: z.string().trim().min(2).max(64),
});

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function sanitizeId(raw: unknown): string {
  if (typeof raw !== 'string') throw new HttpError(400, 'Invalid identifier');
  const trimmed = raw.trim();
  if (!/^[a-fA-F0-9]{24}$/.test(trimmed)) {
    throw new HttpError(400, 'Malformed identifier');
  }
  return trimmed;
}
