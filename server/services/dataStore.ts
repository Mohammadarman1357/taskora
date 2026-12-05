import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  COINS_PER_USD,
  GENERATED_TASK_IMAGES,
  INITIAL_COINS,
  MIN_WITHDRAWAL_COINS,
  type AuthProvider,
  type PaymentMethod,
  type PaymentStatus,
  type SubmissionStatus,
  type TaskStatus,
  type UserRole,
  type WithdrawalStatus,
} from '../config/constants.ts';
import { generateId, getDbEngine, getSqlite } from '../config/db.ts';
import { NotificationModel } from '../models/Notification.ts';
import { PaymentModel } from '../models/Payment.ts';
import { SubmissionModel } from '../models/Submission.ts';
import { TaskModel } from '../models/Task.ts';
import { UserModel } from '../models/User.ts';
import { WithdrawalModel } from '../models/Withdrawal.ts';
import { getTodayIsoDate, HttpError } from '../utils/validation.ts';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  photoURL: string;
  role: UserRole;
  coins: number;
  reserved_coins: number;
  authProvider: AuthProvider;
  createdAt: string;
}

interface InternalUser extends PublicUser {
  password: string;
}

export interface TaskRecord {
  id: string;
  task_title: string;
  task_detail: string;
  category: string;
  required_workers: number;
  original_workers: number;
  approved_count: number;
  payable_amount: number;
  completion_date: string;
  submission_info: string;
  task_image_url: string;
  buyer_email: string;
  buyer_name: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionRecord {
  id: string;
  task_id: string;
  task_title: string;
  payable_amount: number;
  worker_email: string;
  worker_name: string;
  buyer_email: string;
  buyer_name: string;
  submission_details: string;
  submission_date: string;
  status: SubmissionStatus;
  createdAt: string;
}

export interface WithdrawalRecord {
  id: string;
  worker_email: string;
  worker_name: string;
  withdrawal_coin: number;
  withdrawal_amount: number;
  payment_system: PaymentMethod;
  account_number: string;
  withdraw_date: string;
  status: WithdrawalStatus;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  buyer_email: string;
  package_label: string;
  amount: number;
  coins: number;
  transaction_id: string;
  payment_status: PaymentStatus;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  message: string;
  toEmail: string;
  actionRoute: string;
  isRead: boolean;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TopWorkerItem {
  id: string;
  name: string;
  photoURL: string;
  coins: number;
  completedTasks: number;
  rank: number;
}

function toPublicUser(u: InternalUser): PublicUser {
  const { password: _password, ...pub } = u;
  return pub;
}

function mapSqliteUser(row: Record<string, unknown>): InternalUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email).toLowerCase(),
    password: String(row.password || ''),
    photoURL: String(row.photoURL || ''),
    role: row.role as UserRole,
    coins: Number(row.coins),
    reserved_coins: Number(row.reserved_coins || 0),
    authProvider: (row.authProvider as AuthProvider) || 'password',
    createdAt: String(row.createdAt),
  };
}

function mapMongoUser(doc: any): InternalUser {
  return {
    id: String(doc._id),
    name: String(doc.name),
    email: String(doc.email).toLowerCase(),
    password: String(doc.password || ''),
    photoURL: String(doc.photoURL || ''),
    role: doc.role as UserRole,
    coins: Number(doc.coins),
    reserved_coins: Number(doc.reserved_coins || 0),
    authProvider: (doc.authProvider as AuthProvider) || 'password',
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapTask(row: any): TaskRecord {
  return {
    id: String(row._id ?? row.id),
    task_title: String(row.task_title),
    task_detail: String(row.task_detail),
    category: String(row.category || 'General'),
    required_workers: Number(row.required_workers),
    original_workers: Number(row.original_workers ?? row.required_workers),
    approved_count: Number(row.approved_count ?? 0),
    payable_amount: Number(row.payable_amount),
    completion_date: String(row.completion_date),
    submission_info: String(row.submission_info),
    task_image_url: String(row.task_image_url || ''),
    buyer_email: String(row.buyer_email).toLowerCase(),
    buyer_name: String(row.buyer_name),
    status: row.status as TaskStatus,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt ?? row.createdAt),
  };
}

function mapSubmission(row: any): SubmissionRecord {
  return {
    id: String(row._id ?? row.id),
    task_id: String(row.task_id),
    task_title: String(row.task_title),
    payable_amount: Number(row.payable_amount),
    worker_email: String(row.worker_email).toLowerCase(),
    worker_name: String(row.worker_name),
    buyer_email: String(row.buyer_email).toLowerCase(),
    buyer_name: String(row.buyer_name),
    submission_details: String(row.submission_details),
    submission_date:
      row.submission_date instanceof Date ? row.submission_date.toISOString() : String(row.submission_date),
    status: row.status as SubmissionStatus,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function mapWithdrawal(row: any): WithdrawalRecord {
  return {
    id: String(row._id ?? row.id),
    worker_email: String(row.worker_email).toLowerCase(),
    worker_name: String(row.worker_name),
    withdrawal_coin: Number(row.withdrawal_coin),
    withdrawal_amount: Number(row.withdrawal_amount),
    payment_system: row.payment_system as PaymentMethod,
    account_number: String(row.account_number),
    withdraw_date: row.withdraw_date instanceof Date ? row.withdraw_date.toISOString() : String(row.withdraw_date),
    status: row.status as WithdrawalStatus,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function mapPayment(row: any): PaymentRecord {
  return {
    id: String(row._id ?? row.id),
    buyer_email: String(row.buyer_email).toLowerCase(),
    package_label: String(row.package_label || `${row.coins} Coins`),
    amount: Number(row.amount),
    coins: Number(row.coins),
    transaction_id: String(row.transaction_id),
    payment_status: row.payment_status as PaymentStatus,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function mapNotification(row: any): NotificationRecord {
  return {
    id: String(row._id ?? row.id),
    message: String(row.message),
    toEmail: String(row.toEmail).toLowerCase(),
    actionRoute: String(row.actionRoute || '/dashboard'),
    isRead: Boolean(row.isRead),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

function runSqliteTx<T>(fn: () => T): T {
  const db = getSqlite();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure if already rolled back
    }
    throw err;
  }
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

export const dataStore = {
  // ---------------------------------------------------------------------------
  // Seeding & Admin Bootstrap
  // ---------------------------------------------------------------------------
  async seedIfNeeded(): Promise<void> {
    // 1. Seed or sync Admin strictly from server environment variables when configured
    const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envAdminPassword = process.env.ADMIN_PASSWORD?.trim();
    const envAdminName = process.env.ADMIN_NAME?.trim() || 'Taskora Administrator';

    if (envAdminEmail && envAdminPassword && envAdminPassword.length >= 8) {
      const hashed = await bcrypt.hash(envAdminPassword, 12);
      if (getDbEngine() === 'mongodb') {
        const existing = await UserModel.findOne({ email: envAdminEmail });
        if (!existing) {
          await UserModel.create({
            name: envAdminName,
            email: envAdminEmail,
            password: hashed,
            photoURL: '',
            role: 'admin',
            coins: 0,
            reserved_coins: 0,
            authProvider: 'password',
          });
          console.log(`[seed] Created configured admin account: ${envAdminEmail}`);
        } else if (existing.role !== 'admin') {
          existing.role = 'admin';
          existing.password = hashed;
          await existing.save();
        } else {
          // Keep env password authoritative when configured
          const matches = await bcrypt.compare(envAdminPassword, existing.password || '');
          if (!matches) {
            existing.password = hashed;
            await existing.save();
          }
        }
      } else {
        const db = getSqlite();
        const existing = db
          .prepare('SELECT id, password, role FROM users WHERE email = ?')
          .get(envAdminEmail) as Record<string, unknown> | undefined;
        const now = new Date().toISOString();
        if (!existing) {
          db.prepare(
            `INSERT INTO users (id, name, email, password, photoURL, role, coins, reserved_coins, authProvider, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, '', 'admin', 0, 0, 'password', ?, ?)`
          ).run(generateId(), envAdminName, envAdminEmail, hashed, now, now);
          console.log(`[seed] Created configured admin account: ${envAdminEmail}`);
        } else {
          const matches = await bcrypt.compare(envAdminPassword, String(existing.password || ''));
          if (!matches || existing.role !== 'admin') {
            db.prepare('UPDATE users SET role = ?, password = ?, updatedAt = ? WHERE id = ?').run(
              'admin',
              hashed,
              now,
              String(existing.id)
            );
          }
        }
      }
    }

    // 2. Seed realistic marketplace sample catalog strictly once when no non-admin users exist
    const nonAdminCount = await this.countNonAdminUsers();
    if (nonAdminCount > 0) return;

    // Non-interactive unloginable random hash for public showcase leaderboard accounts
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

    const seedWorkers = [
      { name: 'Nadia Rahman', email: 'nadia.rahman@taskora.example', coins: 640, completed: 42, ago: 28 },
      { name: 'Marcus Chen', email: 'marcus.chen@taskora.example', coins: 585, completed: 37, ago: 24 },
      { name: 'Elena Morales', email: 'elena.morales@taskora.example', coins: 510, completed: 31, ago: 21 },
      { name: 'Tariq Hassan', email: 'tariq.hassan@taskora.example', coins: 465, completed: 29, ago: 19 },
      { name: 'Hannah Lindqvist', email: 'hannah.lindqvist@taskora.example', coins: 420, completed: 26, ago: 16 },
      { name: 'Devon Brooks', email: 'devon.brooks@taskora.example', coins: 390, completed: 23, ago: 14 },
      { name: 'Priya Nair', email: 'priya.nair@taskora.example', coins: 245, completed: 15, ago: 10 },
    ];

    const seedBuyers = [
      { name: 'Claire Bennett', email: 'claire.bennett@northstar-ops.example', coins: 820, ago: 30 },
      { name: 'Kenji Watanabe', email: 'kenji.watanabe@kestrel-labs.example', coins: 540, ago: 22 },
      { name: 'Daniel Okafor', email: 'daniel.okafor@harborline.example', coins: 390, ago: 15 },
    ];

    const seedTasks = [
      {
        task_title: 'Audit mobile checkout flow for friction points',
        task_detail:
          'Walk through a 4-step staging checkout screen on mobile viewport (390px) and document any clipped labels, unclear error states, or focus-order issues across shipping and promo code inputs.',
        category: 'UX Testing',
        required_workers: 12,
        original_workers: 18,
        approved_count: 6,
        payable_amount: 25,
        completion_date: addDaysIso(14),
        submission_info:
          'Provide 3–5 bullet observations with device/browser details, expected vs actual behavior, and a short severity rating for each finding.',
        task_image_url: GENERATED_TASK_IMAGES.uxAudit,
        buyer_email: 'claire.bennett@northstar-ops.example',
        buyer_name: 'Claire Bennett',
        ago: 2,
      },
      {
        task_title: 'Classify 25 SaaS support tickets by intent tag',
        task_detail:
          'Review anonymized B2B customer support messages and assign each one an exact primary intent label (Billing, Access, Bug Report, Integration, Feature Request) along with a confidence note when ambiguous.',
        category: 'Data Labeling',
        required_workers: 20,
        original_workers: 25,
        approved_count: 5,
        payable_amount: 18,
        completion_date: addDaysIso(10),
        submission_info:
          'Paste your numbered 1–25 label sheet using format "Ticket #ID — Label — Note" inside the submission textarea.',
        task_image_url: GENERATED_TASK_IMAGES.dataLabel,
        buyer_email: 'kenji.watanabe@kestrel-labs.example',
        buyer_name: 'Kenji Watanabe',
        ago: 3,
      },
      {
        task_title: 'Proofread onboarding email sequence for clarity',
        task_detail:
          'Check a 5-part developer onboarding email sequence (approx. 900 words total) for grammar consistency, awkward phrasing, broken placeholder syntax, and overly dense paragraphs.',
        category: 'Content QA',
        required_workers: 8,
        original_workers: 10,
        approved_count: 2,
        payable_amount: 30,
        completion_date: addDaysIso(12),
        submission_info:
          'Submit a concise line-by-line edit list referencing Email #1–#5 with original phrase, suggested revision, and brief reason.',
        task_image_url: GENERATED_TASK_IMAGES.contentQa,
        buyer_email: 'daniel.okafor@harborline.example',
        buyer_name: 'Daniel Okafor',
        ago: 1,
      },
      {
        task_title: 'Verify public API documentation code snippets',
        task_detail:
          'Compare curl and JavaScript fetch examples across 6 REST documentation pages against the listed JSON response schemas to identify mismatched parameter names or outdated headers.',
        category: 'Research',
        required_workers: 9,
        original_workers: 12,
        approved_count: 3,
        payable_amount: 35,
        completion_date: addDaysIso(18),
        submission_info:
          'List each endpoint reviewed, confirm whether request/response fields match, and note any discrepancies found.',
        task_image_url: GENERATED_TASK_IMAGES.dataLabel,
        buyer_email: 'kenji.watanabe@kestrel-labs.example',
        buyer_name: 'Kenji Watanabe',
        ago: 4,
      },
      {
        task_title: 'Evaluate search relevance for 15 retail queries',
        task_detail:
          'Score the top 5 returned product results for 15 everyday home-goods queries on a 1–3 relevance scale (Exact Match, Related Alternative, Off-Topic) to help calibrate ranking weights.',
        category: 'Data Labeling',
        required_workers: 15,
        original_workers: 20,
        approved_count: 5,
        payable_amount: 15,
        completion_date: addDaysIso(9),
        submission_info:
          'Include all 15 queries with the 5 scores per query and flag any result that appears miscategorized.',
        task_image_url: GENERATED_TASK_IMAGES.uxAudit,
        buyer_email: 'claire.bennett@northstar-ops.example',
        buyer_name: 'Claire Bennett',
        ago: 5,
      },
      {
        task_title: 'Compare regional shipping policies for 8 carriers',
        task_detail:
          'Collect standard transit windows, tracking inclusion, and weekend delivery availability for 8 domestic parcel services and present them in a clean standardized summary.',
        category: 'Research',
        required_workers: 6,
        original_workers: 8,
        approved_count: 2,
        payable_amount: 28,
        completion_date: addDaysIso(21),
        submission_info:
          'Provide structured notes per carrier including source URL and date accessed.',
        task_image_url: GENERATED_TASK_IMAGES.contentQa,
        buyer_email: 'daniel.okafor@harborline.example',
        buyer_name: 'Daniel Okafor',
        ago: 6,
      },
      {
        task_title: 'Review dark-mode contrast on pricing comparison table',
        task_detail:
          'Inspect muted labels, disabled toggle states, footnotes, and inline borders across desktop (1440px) and tablet (768px) layouts to verify crisp readability.',
        category: 'UX Testing',
        required_workers: 10,
        original_workers: 14,
        approved_count: 4,
        payable_amount: 20,
        completion_date: addDaysIso(16),
        submission_info:
          'Report at least 3 contrast checks with element name, measured or observed readability issue, and suggested fix.',
        task_image_url: GENERATED_TASK_IMAGES.uxAudit,
        buyer_email: 'claire.bennett@northstar-ops.example',
        buyer_name: 'Claire Bennett',
        ago: 7,
      },
      {
        task_title: 'Check invoice PDF formatting across 4 currencies',
        task_detail:
          'Verify thousand separators, decimal alignment, tax subtotal lines, and symbol spacing for USD, EUR, GBP, and JPY sample invoice exports.',
        category: 'Content QA',
        required_workers: 14,
        original_workers: 15,
        approved_count: 1,
        payable_amount: 22,
        completion_date: addDaysIso(25),
        submission_info:
          'Summarize pass/fail per currency for subtotal alignment, rounding accuracy, and header date formatting.',
        task_image_url: GENERATED_TASK_IMAGES.contentQa,
        buyer_email: 'kenji.watanabe@kestrel-labs.example',
        buyer_name: 'Kenji Watanabe',
        ago: 8,
      },
    ];

    const seedPayments = [
      { buyer_email: 'claire.bennett@northstar-ops.example', package_label: 'Volume Pack (1000 Coins)', amount: 35, coins: 1000, transaction_id: 'seed_tx_1001', payment_status: 'paid' as PaymentStatus, ago: 26 },
      { buyer_email: 'kenji.watanabe@kestrel-labs.example', package_label: 'Operations Pack (500 Coins)', amount: 20, coins: 500, transaction_id: 'seed_tx_1002', payment_status: 'paid' as PaymentStatus, ago: 20 },
      { buyer_email: 'daniel.okafor@harborline.example', package_label: 'Operations Pack (500 Coins)', amount: 20, coins: 500, transaction_id: 'seed_tx_1003', payment_status: 'paid' as PaymentStatus, ago: 14 },
      { buyer_email: 'claire.bennett@northstar-ops.example', package_label: 'Team Pack (150 Coins)', amount: 10, coins: 150, transaction_id: 'seed_tx_1004', payment_status: 'paid' as PaymentStatus, ago: 9 },
      { buyer_email: 'kenji.watanabe@kestrel-labs.example', package_label: 'Volume Pack (1000 Coins)', amount: 35, coins: 1000, transaction_id: 'seed_tx_1005', payment_status: 'paid' as PaymentStatus, ago: 4 },
    ];

    if (getDbEngine() === 'mongodb') {
      for (const w of seedWorkers) {
        await UserModel.create({
          name: w.name,
          email: w.email,
          password: lockedHash,
          photoURL: '',
          role: 'worker',
          coins: w.coins,
          reserved_coins: w.email === 'elena.morales@taskora.example' ? 220 : 0,
          authProvider: 'password',
          createdAt: new Date(daysAgoIso(w.ago)),
        });
      }
      for (const b of seedBuyers) {
        await UserModel.create({
          name: b.name,
          email: b.email,
          password: lockedHash,
          photoURL: '',
          role: 'buyer',
          coins: b.coins,
          reserved_coins: 0,
          authProvider: 'password',
          createdAt: new Date(daysAgoIso(b.ago)),
        });
      }
      const createdTasks = [];
      for (const t of seedTasks) {
        const doc = await TaskModel.create({
          task_title: t.task_title,
          task_detail: t.task_detail,
          category: t.category,
          required_workers: t.required_workers,
          original_workers: t.original_workers,
          approved_count: t.approved_count,
          payable_amount: t.payable_amount,
          completion_date: t.completion_date,
          submission_info: t.submission_info,
          task_image_url: t.task_image_url,
          buyer_email: t.buyer_email,
          buyer_name: t.buyer_name,
          status: 'active',
          createdAt: new Date(daysAgoIso(t.ago)),
        });
        createdTasks.push(doc);
      }
      for (let i = 0; i < Math.min(seedWorkers.length, createdTasks.length); i++) {
        const w = seedWorkers[i];
        const t = createdTasks[i];
        await SubmissionModel.create({
          task_id: String(t._id),
          task_title: t.task_title,
          payable_amount: t.payable_amount,
          worker_email: w.email,
          worker_name: w.name,
          buyer_email: t.buyer_email,
          buyer_name: t.buyer_name,
          submission_details: `Completed verification batch for "${t.task_title}" following all checklist guidelines. Confirmed formatting and documented 4 concrete notes.`,
          submission_date: new Date(daysAgoIso(Math.max(1, i + 1))),
          status: 'approved',
        });
      }
      await WithdrawalModel.create([
        {
          worker_email: 'nadia.rahman@taskora.example',
          worker_name: 'Nadia Rahman',
          withdrawal_coin: 300,
          withdrawal_amount: 15,
          payment_system: 'Stripe',
          account_number: 'acct_nadia_verified',
          withdraw_date: new Date(daysAgoIso(6)),
          status: 'approved',
        },
        {
          worker_email: 'elena.morales@taskora.example',
          worker_name: 'Elena Morales',
          withdrawal_coin: 220,
          withdrawal_amount: 11,
          payment_system: 'Bkash',
          account_number: '01700-448219',
          withdraw_date: new Date(daysAgoIso(1)),
          status: 'pending',
        },
      ]);
      for (const p of seedPayments) {
        await PaymentModel.create({
          buyer_email: p.buyer_email,
          package_label: p.package_label,
          amount: p.amount,
          coins: p.coins,
          transaction_id: p.transaction_id,
          payment_status: p.payment_status,
          createdAt: new Date(daysAgoIso(p.ago)),
        });
      }
      console.log('[seed] Populated initial Taskora marketplace records in MongoDB');
      return;
    }

    // SQLite atomic seed
    runSqliteTx(() => {
      const db = getSqlite();
      const insUser = db.prepare(
        `INSERT INTO users (id, name, email, password, photoURL, role, coins, reserved_coins, authProvider, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, 'password', ?, ?)`
      );
      for (const w of seedWorkers) {
        const ts = daysAgoIso(w.ago);
        const reserved = w.email === 'elena.morales@taskora.example' ? 220 : 0;
        insUser.run(generateId(), w.name, w.email, lockedHash, 'worker', w.coins, reserved, ts, ts);
      }
      for (const b of seedBuyers) {
        const ts = daysAgoIso(b.ago);
        insUser.run(generateId(), b.name, b.email, lockedHash, 'buyer', b.coins, 0, ts, ts);
      }

      const insTask = db.prepare(
        `INSERT INTO tasks (id, task_title, task_detail, category, required_workers, original_workers, approved_count, payable_amount, completion_date, submission_info, task_image_url, buyer_email, buyer_name, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
      );
      const taskIds: { id: string; t: (typeof seedTasks)[number] }[] = [];
      for (const t of seedTasks) {
        const id = generateId();
        const ts = daysAgoIso(t.ago);
        insTask.run(
          id,
          t.task_title,
          t.task_detail,
          t.category,
          t.required_workers,
          t.original_workers,
          t.approved_count,
          t.payable_amount,
          t.completion_date,
          t.submission_info,
          t.task_image_url,
          t.buyer_email,
          t.buyer_name,
          ts,
          ts
        );
        taskIds.push({ id, t });
      }

      const insSub = db.prepare(
        `INSERT INTO submissions (id, task_id, task_title, payable_amount, worker_email, worker_name, buyer_email, buyer_name, submission_details, submission_date, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`
      );
      for (let i = 0; i < seedWorkers.length; i++) {
        const w = seedWorkers[i];
        const pair = taskIds[i % taskIds.length];
        const ts = daysAgoIso(Math.max(1, i + 1));
        insSub.run(
          generateId(),
          pair.id,
          pair.t.task_title,
          pair.t.payable_amount,
          w.email,
          w.name,
          pair.t.buyer_email,
          pair.t.buyer_name,
          `Completed verification batch for "${pair.t.task_title}" following all checklist guidelines. Confirmed formatting and documented 4 concrete notes.`,
          ts,
          ts,
          ts
        );
      }
      // Also seed an extra few approved submissions so completed task counts vary realistically
      for (let i = 0; i < 4; i++) {
        const w = seedWorkers[i];
        const pair = taskIds[(i + 3) % taskIds.length];
        const ts = daysAgoIso(i + 5);
        insSub.run(
          generateId(),
          pair.id,
          pair.t.task_title,
          pair.t.payable_amount,
          w.email,
          w.name,
          pair.t.buyer_email,
          pair.t.buyer_name,
          `Second completed quality check with line-by-line documentation and edge-case notes.`,
          ts,
          ts,
          ts
        );
      }

      const insWithdraw = db.prepare(
        `INSERT INTO withdrawals (id, worker_email, worker_name, withdrawal_coin, withdrawal_amount, payment_system, account_number, withdraw_date, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const w1Ts = daysAgoIso(6);
      insWithdraw.run(
        generateId(),
        'nadia.rahman@taskora.example',
        'Nadia Rahman',
        300,
        15,
        'Stripe',
        'acct_nadia_verified',
        w1Ts,
        'approved',
        w1Ts,
        w1Ts
      );
      const w2Ts = daysAgoIso(1);
      insWithdraw.run(
        generateId(),
        'elena.morales@taskora.example',
        'Elena Morales',
        220,
        11,
        'Bkash',
        '01700-448219',
        w2Ts,
        'pending',
        w2Ts,
        w2Ts
      );

      const insPayment = db.prepare(
        `INSERT INTO payments (id, buyer_email, package_label, amount, coins, transaction_id, payment_status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const p of seedPayments) {
        const ts = daysAgoIso(p.ago);
        insPayment.run(generateId(), p.buyer_email, p.package_label, p.amount, p.coins, p.transaction_id, p.payment_status, ts, ts);
      }
    });

    console.log('[seed] Populated initial Taskora marketplace records in SQLite');
  },

  async countNonAdminUsers(): Promise<number> {
    if (getDbEngine() === 'mongodb') {
      return UserModel.countDocuments({ role: { $ne: 'admin' } });
    }
    const row = getSqlite()
      .prepare("SELECT COUNT(*) as c FROM users WHERE role != 'admin'")
      .get() as { c: number };
    return Number(row.c);
  },

  async countAdmins(): Promise<number> {
    if (getDbEngine() === 'mongodb') {
      return UserModel.countDocuments({ role: 'admin' });
    }
    const row = getSqlite()
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'")
      .get() as { c: number };
    return Number(row.c);
  },

  async bootstrapFirstAdmin(input: { name: string; email: string; password: string }): Promise<PublicUser> {
    const email = input.email.toLowerCase().trim();
    const hashed = await bcrypt.hash(input.password, 12);

    if (process.env.ADMIN_PASSWORD?.trim()) {
      throw new HttpError(403, 'Admin bootstrap is disabled because ADMIN_PASSWORD is configured on the server.');
    }

    if (getDbEngine() === 'mongodb') {
      const existingAdmins = await UserModel.countDocuments({ role: 'admin' });
      if (existingAdmins > 0) {
        throw new HttpError(409, 'An administrator account has already been claimed.');
      }
      const dup = await UserModel.findOne({ email });
      if (dup) {
        throw new HttpError(409, 'An account with this email already exists.');
      }
      const created = await UserModel.create({
        name: input.name.trim(),
        email,
        password: hashed,
        photoURL: '',
        role: 'admin',
        coins: 0,
        reserved_coins: 0,
        authProvider: 'password',
      });
      return toPublicUser(mapMongoUser(created));
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const adminRow = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
      if (Number(adminRow.c) > 0) {
        throw new HttpError(409, 'An administrator account has already been claimed.');
      }
      const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (dup) {
        throw new HttpError(409, 'An account with this email already exists.');
      }
      const id = generateId();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, name, email, password, photoURL, role, coins, reserved_coins, authProvider, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, '', 'admin', 0, 0, 'password', ?, ?)`
      ).run(id, input.name.trim(), email, hashed, now, now);
      const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
      return toPublicUser(mapSqliteUser(created));
    });
  },

  // ---------------------------------------------------------------------------
  // Users & Auth
  // ---------------------------------------------------------------------------
  async findUserById(id: string): Promise<PublicUser | null> {
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? toPublicUser(mapMongoUser(doc)) : null;
    }
    const row = getSqlite().prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? toPublicUser(mapSqliteUser(row)) : null;
  },

  async findUserByEmailWithPassword(email: string): Promise<InternalUser | null> {
    const normalized = email.toLowerCase().trim();
    if (getDbEngine() === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const row = getSqlite().prepare('SELECT * FROM users WHERE email = ?').get(normalized) as
      | Record<string, unknown>
      | undefined;
    return row ? mapSqliteUser(row) : null;
  },

  /**
   * Creates a new Worker or Buyer user and allocates initial registration coins ONCE.
   * Rejects duplicate emails strictly. Never allows public admin creation.
   */
  async registerUser(input: {
    name: string;
    email: string;
    password: string;
    photoURL: string;
    role: 'worker' | 'buyer';
  }): Promise<PublicUser> {
    const email = input.email.toLowerCase().trim();
    const startingCoins = INITIAL_COINS[input.role];
    const hashed = await bcrypt.hash(input.password, 12);

    if (getDbEngine() === 'mongodb') {
      try {
        const doc = await UserModel.create({
          name: input.name.trim(),
          email,
          password: hashed,
          photoURL: input.photoURL.trim(),
          role: input.role,
          coins: startingCoins,
          reserved_coins: 0,
          authProvider: 'password',
        });
        return toPublicUser(mapMongoUser(doc));
      } catch (err: any) {
        if (err?.code === 11000) {
          throw new HttpError(409, 'An account with this email already exists. Please sign in instead.');
        }
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (dup) {
        throw new HttpError(409, 'An account with this email already exists. Please sign in instead.');
      }
      const id = generateId();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, name, email, password, photoURL, role, coins, reserved_coins, authProvider, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'password', ?, ?)`
      ).run(id, input.name.trim(), email, hashed, input.photoURL.trim(), input.role, startingCoins, now, now);
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
      return toPublicUser(mapSqliteUser(row));
    });
  },

  /**
   * Google Sign-In upsert: allocates initial coins STRICTLY ONCE if creating a brand-new account.
   * Existing accounts keep their exact coins and role.
   */
  async findOrCreateGoogleUser(input: {
    name: string;
    email: string;
    photoURL: string;
    role: 'worker' | 'buyer';
  }): Promise<{ user: PublicUser; isNew: boolean }> {
    const email = input.email.toLowerCase().trim();
    const existing = await this.findUserByEmailWithPassword(email);
    if (existing) {
      return { user: toPublicUser(existing), isNew: false };
    }

    const startingCoins = INITIAL_COINS[input.role];
    if (getDbEngine() === 'mongodb') {
      try {
        const doc = await UserModel.create({
          name: input.name.trim(),
          email,
          password: '',
          photoURL: input.photoURL.trim(),
          role: input.role,
          coins: startingCoins,
          reserved_coins: 0,
          authProvider: 'google',
        });
        return { user: toPublicUser(mapMongoUser(doc)), isNew: true };
      } catch (err: any) {
        if (err?.code === 11000) {
          const raceExisting = await this.findUserByEmailWithPassword(email);
          if (raceExisting) return { user: toPublicUser(raceExisting), isNew: false };
        }
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const dup = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
        | Record<string, unknown>
        | undefined;
      if (dup) {
        return { user: toPublicUser(mapSqliteUser(dup)), isNew: false };
      }
      const id = generateId();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, name, email, password, photoURL, role, coins, reserved_coins, authProvider, createdAt, updatedAt)
         VALUES (?, ?, ?, '', ?, ?, ?, 0, 'google', ?, ?)`
      ).run(id, input.name.trim(), email, input.photoURL.trim(), input.role, startingCoins, now, now);
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
      return { user: toPublicUser(mapSqliteUser(row)), isNew: true };
    });
  },

  // ---------------------------------------------------------------------------
  // Public Endpoints
  // ---------------------------------------------------------------------------
  async getPublicStats(): Promise<{
    activeTasks: number;
    totalWorkers: number;
    totalBuyers: number;
    coinsEarned: number;
    approvedSubmissions: number;
  }> {
    const today = getTodayIsoDate();
    if (getDbEngine() === 'mongodb') {
      const [activeTasks, totalWorkers, totalBuyers, subAgg] = await Promise.all([
        TaskModel.countDocuments({
          status: 'active',
          required_workers: { $gt: 0 },
          completion_date: { $gte: today },
        }),
        UserModel.countDocuments({ role: 'worker' }),
        UserModel.countDocuments({ role: 'buyer' }),
        SubmissionModel.aggregate([
          { $match: { status: 'approved' } },
          { $group: { _id: null, coins: { $sum: '$payable_amount' }, count: { $sum: 1 } } },
        ]),
      ]);
      const workerCoinsAgg = await UserModel.aggregate([
        { $match: { role: 'worker' } },
        { $group: { _id: null, coins: { $sum: '$coins' } } },
      ]);
      return {
        activeTasks,
        totalWorkers,
        totalBuyers,
        coinsEarned: Math.max(Number(subAgg[0]?.coins || 0), Number(workerCoinsAgg[0]?.coins || 0)),
        approvedSubmissions: Number(subAgg[0]?.count || 0),
      };
    }

    const db = getSqlite();
    const activeTasks = Number(
      (
        db
          .prepare(
            "SELECT COUNT(*) as c FROM tasks WHERE status = 'active' AND required_workers > 0 AND completion_date >= ?"
          )
          .get(today) as { c: number }
      ).c
    );
    const totalWorkers = Number(
      (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'worker'").get() as { c: number }).c
    );
    const totalBuyers = Number(
      (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'buyer'").get() as { c: number }).c
    );
    const subRow = db
      .prepare(
        "SELECT COALESCE(SUM(payable_amount), 0) as coins, COUNT(*) as count FROM submissions WHERE status = 'approved'"
      )
      .get() as { coins: number; count: number };
    const workerCoinsRow = db
      .prepare("SELECT COALESCE(SUM(coins), 0) as coins FROM users WHERE role = 'worker'")
      .get() as { coins: number };

    return {
      activeTasks,
      totalWorkers,
      totalBuyers,
      coinsEarned: Math.max(Number(subRow.coins), Number(workerCoinsRow.coins)),
      approvedSubmissions: Number(subRow.count),
    };
  },

  async getTopWorkers(limit = 6): Promise<TopWorkerItem[]> {
    if (getDbEngine() === 'mongodb') {
      const workers = await UserModel.find({ role: 'worker' })
        .sort({ coins: -1, createdAt: 1 })
        .limit(limit)
        .select('name email photoURL coins')
        .lean();
      const emails = workers.map((w) => w.email);
      const counts = await SubmissionModel.aggregate([
        { $match: { worker_email: { $in: emails }, status: 'approved' } },
        { $group: { _id: '$worker_email', count: { $sum: 1 } } },
      ]);
      const countMap = new Map<string, number>(counts.map((c: any) => [String(c._id), Number(c.count)]));
      return workers.map((w, idx) => ({
        id: String(w._id),
        name: w.name,
        photoURL: w.photoURL || '',
        coins: Number(w.coins),
        completedTasks: countMap.get(w.email) || 0,
        rank: idx + 1,
      }));
    }

    const db = getSqlite();
    const rows = db
      .prepare(
        `SELECT u.id, u.name, u.photoURL, u.coins,
                (SELECT COUNT(*) FROM submissions s WHERE s.worker_email = u.email AND s.status = 'approved') as completedTasks
         FROM users u
         WHERE u.role = 'worker'
         ORDER BY u.coins DESC, u.createdAt ASC
         LIMIT ?`
      )
      .all(limit) as Array<Record<string, unknown>>;

    return rows.map((r, idx) => ({
      id: String(r.id),
      name: String(r.name),
      photoURL: String(r.photoURL || ''),
      coins: Number(r.coins),
      completedTasks: Number(r.completedTasks || 0),
      rank: idx + 1,
    }));
  },

  async getFeaturedTasks(limit = 6): Promise<TaskRecord[]> {
    const today = getTodayIsoDate();
    if (getDbEngine() === 'mongodb') {
      const docs = await TaskModel.find({
        status: 'active',
        required_workers: { $gt: 0 },
        completion_date: { $gte: today },
      })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      return docs.map(mapTask);
    }

    const rows = getSqlite()
      .prepare(
        `SELECT * FROM tasks
         WHERE status = 'active' AND required_workers > 0 AND completion_date >= ?
         ORDER BY createdAt DESC
         LIMIT ?`
      )
      .all(today, limit);
    return rows.map(mapTask);
  },

  // ---------------------------------------------------------------------------
  // Worker Operations
  // ---------------------------------------------------------------------------
  async getWorkerStats(workerEmail: string): Promise<{
    totalSubmissions: number;
    pendingSubmissions: number;
    approvedSubmissions: number;
    totalEarnings: number;
    approvedList: SubmissionRecord[];
  }> {
    const email = workerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const [agg, approvedDocs] = await Promise.all([
        SubmissionModel.aggregate([
          { $match: { worker_email: email } },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              coins: { $sum: '$payable_amount' },
            },
          },
        ]),
        SubmissionModel.find({ worker_email: email, status: 'approved' })
          .sort({ submission_date: -1 })
          .limit(50)
          .lean(),
      ]);
      let totalSubmissions = 0;
      let pendingSubmissions = 0;
      let approvedSubmissions = 0;
      let totalEarnings = 0;
      for (const row of agg) {
        totalSubmissions += Number(row.count);
        if (row._id === 'pending') pendingSubmissions = Number(row.count);
        if (row._id === 'approved') {
          approvedSubmissions = Number(row.count);
          totalEarnings = Number(row.coins);
        }
      }
      return {
        totalSubmissions,
        pendingSubmissions,
        approvedSubmissions,
        totalEarnings,
        approvedList: approvedDocs.map(mapSubmission),
      };
    }

    const db = getSqlite();
    const stats = db
      .prepare(
        `SELECT
           COUNT(*) as totalSubmissions,
           COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pendingSubmissions,
           COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) as approvedSubmissions,
           COALESCE(SUM(CASE WHEN status = 'approved' THEN payable_amount ELSE 0 END), 0) as totalEarnings
         FROM submissions
         WHERE worker_email = ?`
      )
      .get(email) as Record<string, number>;

    const approvedRows = db
      .prepare(
        `SELECT * FROM submissions
         WHERE worker_email = ? AND status = 'approved'
         ORDER BY submission_date DESC
         LIMIT 50`
      )
      .all(email);

    return {
      totalSubmissions: Number(stats.totalSubmissions || 0),
      pendingSubmissions: Number(stats.pendingSubmissions || 0),
      approvedSubmissions: Number(stats.approvedSubmissions || 0),
      totalEarnings: Number(stats.totalEarnings || 0),
      approvedList: approvedRows.map(mapSubmission),
    };
  },

  async listAvailableTasks(params: {
    search?: string;
    category?: string;
    sort?: string;
    minReward?: number;
    page?: number;
    limit?: number;
    workerEmail?: string;
  }): Promise<PaginatedResult<TaskRecord & { alreadySubmitted?: boolean }> & { categories: string[] }> {
    const today = getTodayIsoDate();
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(24, Math.max(1, Number(params.limit) || 9));
    const skip = (page - 1) * limit;
    const search = (params.search || '').trim();
    const category = (params.category || '').trim();
    const minReward = Math.max(0, Number(params.minReward) || 0);
    const sort = params.sort || 'newest';

    if (getDbEngine() === 'mongodb') {
      const filter: Record<string, unknown> = {
        status: 'active',
        required_workers: { $gt: 0 },
        completion_date: { $gte: today },
      };
      if (category && category !== 'all') {
        filter.category = category;
      }
      if (minReward > 0) {
        filter.payable_amount = { $gte: minReward };
      }
      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [{ task_title: regex }, { buyer_name: regex }, { task_detail: regex }];
      }

      const sortObj: Record<string, 1 | -1> =
        sort === 'reward_desc'
          ? { payable_amount: -1, createdAt: -1 }
          : sort === 'reward_asc'
            ? { payable_amount: 1, createdAt: -1 }
            : sort === 'deadline_asc'
              ? { completion_date: 1, createdAt: -1 }
              : { createdAt: -1 };

      const [docs, total, categories] = await Promise.all([
        TaskModel.find(filter).sort(sortObj).skip(skip).limit(limit).lean(),
        TaskModel.countDocuments(filter),
        TaskModel.distinct('category', {
          status: 'active',
          required_workers: { $gt: 0 },
          completion_date: { $gte: today },
        }),
      ]);

      let submittedSet = new Set<string>();
      if (params.workerEmail && docs.length > 0) {
        const subs = await SubmissionModel.find({
          worker_email: params.workerEmail.toLowerCase(),
          task_id: { $in: docs.map((d) => String(d._id)) },
        })
          .select('task_id')
          .lean();
        submittedSet = new Set(subs.map((s) => String(s.task_id)));
      }

      return {
        items: docs.map((d) => ({ ...mapTask(d), alreadySubmitted: submittedSet.has(String(d._id)) })),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        categories: categories.filter(Boolean).sort(),
      };
    }

    const db = getSqlite();
    const where: string[] = ["status = 'active'", 'required_workers > 0', 'completion_date >= ?'];
    const args: (string | number)[] = [today];

    if (category && category !== 'all') {
      where.push('category = ?');
      args.push(category);
    }
    if (minReward > 0) {
      where.push('payable_amount >= ?');
      args.push(minReward);
    }
    if (search) {
      where.push('(task_title LIKE ? OR buyer_name LIKE ? OR task_detail LIKE ?)');
      const like = `%${search}%`;
      args.push(like, like, like);
    }

    const orderBy =
      sort === 'reward_desc'
        ? 'payable_amount DESC, createdAt DESC'
        : sort === 'reward_asc'
          ? 'payable_amount ASC, createdAt DESC'
          : sort === 'deadline_asc'
            ? 'completion_date ASC, createdAt DESC'
            : 'createdAt DESC';

    const whereSql = where.join(' AND ');
    const total = Number(
      (db.prepare(`SELECT COUNT(*) as c FROM tasks WHERE ${whereSql}`).get(...args) as { c: number }).c
    );
    const rows = db
      .prepare(`SELECT * FROM tasks WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...args, limit, skip);

    const catRows = db
      .prepare(
        "SELECT DISTINCT category FROM tasks WHERE status = 'active' AND required_workers > 0 AND completion_date >= ? ORDER BY category ASC"
      )
      .all(today) as Array<{ category: string }>;

    let submittedSet = new Set<string>();
    if (params.workerEmail && rows.length > 0) {
      const subs = db
        .prepare('SELECT task_id FROM submissions WHERE worker_email = ?')
        .all(params.workerEmail.toLowerCase()) as Array<{ task_id: string }>;
      submittedSet = new Set(subs.map((s) => s.task_id));
    }

    return {
      items: rows.map((r) => {
        const mapped = mapTask(r);
        return { ...mapped, alreadySubmitted: submittedSet.has(mapped.id) };
      }),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      categories: catRows.map((c) => c.category).filter(Boolean),
    };
  },

  async getTaskByIdForWorker(
    taskId: string,
    workerEmail: string
  ): Promise<{ task: TaskRecord; existingSubmission: SubmissionRecord | null }> {
    const email = workerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(taskId)) throw new HttpError(404, 'Task not found');
      const [doc, sub] = await Promise.all([
        TaskModel.findById(taskId).lean(),
        SubmissionModel.findOne({ task_id: taskId, worker_email: email }).lean(),
      ]);
      if (!doc) throw new HttpError(404, 'Task not found');
      return {
        task: mapTask(doc),
        existingSubmission: sub ? mapSubmission(sub) : null,
      };
    }

    const db = getSqlite();
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!row) throw new HttpError(404, 'Task not found');
    const sub = db
      .prepare('SELECT * FROM submissions WHERE task_id = ? AND worker_email = ?')
      .get(taskId, email);
    return {
      task: mapTask(row),
      existingSubmission: sub ? mapSubmission(sub) : null,
    };
  },

  async createSubmission(input: {
    taskId: string;
    worker: PublicUser;
    submissionDetails: string;
  }): Promise<SubmissionRecord> {
    const today = getTodayIsoDate();
    const workerEmail = input.worker.email.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(input.taskId)) throw new HttpError(404, 'Task not found');
      const task = await TaskModel.findById(input.taskId).lean();
      if (!task) throw new HttpError(404, 'Task not found');
      if (task.buyer_email === workerEmail) {
        throw new HttpError(400, 'You cannot submit work to your own task.');
      }
      if (task.status !== 'active' || task.required_workers <= 0) {
        throw new HttpError(400, 'This task no longer has available worker slots.');
      }
      if (task.completion_date < today) {
        throw new HttpError(400, 'This task has already expired.');
      }
      try {
        const sub = await SubmissionModel.create({
          task_id: String(task._id),
          task_title: task.task_title,
          payable_amount: task.payable_amount,
          worker_email: workerEmail,
          worker_name: input.worker.name,
          buyer_email: task.buyer_email,
          buyer_name: task.buyer_name,
          submission_details: input.submissionDetails.trim(),
          submission_date: new Date(),
          status: 'pending',
        });
        await NotificationModel.create({
          message: `${input.worker.name} submitted work for "${task.task_title}".`,
          toEmail: task.buyer_email,
          actionRoute: '/dashboard/buyer',
          isRead: false,
        });
        return mapSubmission(sub);
      } catch (err: any) {
        if (err?.code === 11000) {
          throw new HttpError(409, 'You have already submitted work for this task.');
        }
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(input.taskId);
      if (!row) throw new HttpError(404, 'Task not found');
      const task = mapTask(row);

      if (task.buyer_email === workerEmail) {
        throw new HttpError(400, 'You cannot submit work to your own task.');
      }
      if (task.status !== 'active' || task.required_workers <= 0) {
        throw new HttpError(400, 'This task no longer has available worker slots.');
      }
      if (task.completion_date < today) {
        throw new HttpError(400, 'This task has already expired.');
      }

      const dup = db
        .prepare('SELECT id FROM submissions WHERE task_id = ? AND worker_email = ?')
        .get(task.id, workerEmail);
      if (dup) {
        throw new HttpError(409, 'You have already submitted work for this task.');
      }

      const id = generateId();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO submissions (id, task_id, task_title, payable_amount, worker_email, worker_name, buyer_email, buyer_name, submission_details, submission_date, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      ).run(
        id,
        task.id,
        task.task_title,
        task.payable_amount,
        workerEmail,
        input.worker.name,
        task.buyer_email,
        task.buyer_name,
        input.submissionDetails.trim(),
        now,
        now,
        now
      );

      db.prepare(
        `INSERT INTO notifications (id, message, toEmail, actionRoute, isRead, createdAt, updatedAt)
         VALUES (?, ?, ?, '/dashboard/buyer', 0, ?, ?)`
      ).run(
        generateId(),
        `${input.worker.name} submitted work for "${task.task_title}".`,
        task.buyer_email,
        now,
        now
      );

      return mapSubmission(db.prepare('SELECT * FROM submissions WHERE id = ?').get(id));
    });
  },

  async listWorkerSubmissions(params: {
    workerEmail: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<SubmissionRecord>> {
    const email = params.workerEmail.toLowerCase();
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.limit) || 8));
    const skip = (page - 1) * limit;
    const status = params.status && ['pending', 'approved', 'rejected'].includes(params.status) ? params.status : '';

    if (getDbEngine() === 'mongodb') {
      const filter: Record<string, unknown> = { worker_email: email };
      if (status) filter.status = status;
      const [docs, total] = await Promise.all([
        SubmissionModel.find(filter).sort({ submission_date: -1 }).skip(skip).limit(limit).lean(),
        SubmissionModel.countDocuments(filter),
      ]);
      return {
        items: docs.map(mapSubmission),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    const db = getSqlite();
    const where = status ? 'worker_email = ? AND status = ?' : 'worker_email = ?';
    const args = status ? [email, status] : [email];
    const total = Number(
      (db.prepare(`SELECT COUNT(*) as c FROM submissions WHERE ${where}`).get(...args) as { c: number }).c
    );
    const rows = db
      .prepare(`SELECT * FROM submissions WHERE ${where} ORDER BY submission_date DESC LIMIT ? OFFSET ?`)
      .all(...args, limit, skip);
    return {
      items: rows.map(mapSubmission),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async listWorkerWithdrawals(workerEmail: string): Promise<WithdrawalRecord[]> {
    const email = workerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const docs = await WithdrawalModel.find({ worker_email: email }).sort({ withdraw_date: -1 }).lean();
      return docs.map(mapWithdrawal);
    }
    const rows = getSqlite()
      .prepare('SELECT * FROM withdrawals WHERE worker_email = ? ORDER BY withdraw_date DESC')
      .all(email);
    return rows.map(mapWithdrawal);
  },

  /**
   * Atomically reserves requested coins (`coins -= W`, `reserved_coins += W`) so
   * multiple pending withdrawals cannot double-spend the same balance.
   */
  async createWithdrawal(input: {
    worker: PublicUser;
    withdrawalCoin: number;
    paymentSystem: PaymentMethod;
    accountNumber: string;
  }): Promise<{ withdrawal: WithdrawalRecord; updatedCoins: number; updatedReserved: number }> {
    const coins = Math.floor(input.withdrawalCoin);
    if (!Number.isFinite(coins) || coins < MIN_WITHDRAWAL_COINS) {
      throw new HttpError(400, `Minimum withdrawal is ${MIN_WITHDRAWAL_COINS} coins ($10.00).`);
    }
    // Always compute USD amount server-side (20 coins = $1)
    const amountUsd = Math.round((coins / COINS_PER_USD) * 100) / 100;
    const workerEmail = input.worker.email.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      const updatedUser = await UserModel.findOneAndUpdate(
        { _id: input.worker.id, coins: { $gte: coins } },
        { $inc: { coins: -coins, reserved_coins: coins } },
        { new: true }
      );
      if (!updatedUser) {
        throw new HttpError(400, 'Insufficient available coins for this withdrawal request.');
      }
      try {
        const doc = await WithdrawalModel.create({
          worker_email: workerEmail,
          worker_name: input.worker.name,
          withdrawal_coin: coins,
          withdrawal_amount: amountUsd,
          payment_system: input.paymentSystem,
          account_number: input.accountNumber.trim(),
          withdraw_date: new Date(),
          status: 'pending',
        });
        return {
          withdrawal: mapWithdrawal(doc),
          updatedCoins: Number(updatedUser.coins),
          updatedReserved: Number(updatedUser.reserved_coins),
        };
      } catch (err) {
        // Compensate reserve if withdrawal insert fails
        await UserModel.updateOne(
          { _id: input.worker.id },
          { $inc: { coins, reserved_coins: -coins } }
        );
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const now = new Date().toISOString();
      const res = db
        .prepare(
          `UPDATE users
           SET coins = coins - ?, reserved_coins = reserved_coins + ?, updatedAt = ?
           WHERE id = ? AND coins >= ?`
        )
        .run(coins, coins, now, input.worker.id, coins);
      if (res.changes === 0) {
        throw new HttpError(400, 'Insufficient available coins for this withdrawal request.');
      }

      const id = generateId();
      db.prepare(
        `INSERT INTO withdrawals (id, worker_email, worker_name, withdrawal_coin, withdrawal_amount, payment_system, account_number, withdraw_date, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      ).run(
        id,
        workerEmail,
        input.worker.name,
        coins,
        amountUsd,
        input.paymentSystem,
        input.accountNumber.trim(),
        now,
        now,
        now
      );

      const userRow = db
        .prepare('SELECT coins, reserved_coins FROM users WHERE id = ?')
        .get(input.worker.id) as { coins: number; reserved_coins: number };

      return {
        withdrawal: mapWithdrawal(db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id)),
        updatedCoins: Number(userRow.coins),
        updatedReserved: Number(userRow.reserved_coins),
      };
    });
  },

  // ---------------------------------------------------------------------------
  // Buyer Operations
  // ---------------------------------------------------------------------------
  async getBuyerStats(buyerEmail: string): Promise<{
    totalTasks: number;
    pendingWorkers: number;
    totalPaymentsUsd: number;
    totalCoinsPurchased: number;
    totalCoinsPaidToWorkers: number;
  }> {
    const email = buyerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const [taskAgg, payAgg, workerPayAgg] = await Promise.all([
        TaskModel.aggregate([
          { $match: { buyer_email: email } },
          { $group: { _id: null, count: { $sum: 1 }, pendingWorkers: { $sum: '$required_workers' } } },
        ]),
        PaymentModel.aggregate([
          { $match: { buyer_email: email, payment_status: { $in: ['paid', 'demo_paid'] } } },
          { $group: { _id: null, usd: { $sum: '$amount' }, coins: { $sum: '$coins' } } },
        ]),
        SubmissionModel.aggregate([
          { $match: { buyer_email: email, status: 'approved' } },
          { $group: { _id: null, coins: { $sum: '$payable_amount' } } },
        ]),
      ]);
      return {
        totalTasks: Number(taskAgg[0]?.count || 0),
        pendingWorkers: Number(taskAgg[0]?.pendingWorkers || 0),
        totalPaymentsUsd: Math.round(Number(payAgg[0]?.usd || 0) * 100) / 100,
        totalCoinsPurchased: Number(payAgg[0]?.coins || 0),
        totalCoinsPaidToWorkers: Number(workerPayAgg[0]?.coins || 0),
      };
    }

    const db = getSqlite();
    const taskRow = db
      .prepare(
        'SELECT COUNT(*) as count, COALESCE(SUM(required_workers), 0) as pendingWorkers FROM tasks WHERE buyer_email = ?'
      )
      .get(email) as { count: number; pendingWorkers: number };
    const payRow = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as usd, COALESCE(SUM(coins), 0) as coins FROM payments WHERE buyer_email = ? AND payment_status IN ('paid', 'demo_paid')"
      )
      .get(email) as { usd: number; coins: number };
    const wpRow = db
      .prepare(
        "SELECT COALESCE(SUM(payable_amount), 0) as coins FROM submissions WHERE buyer_email = ? AND status = 'approved'"
      )
      .get(email) as { coins: number };

    return {
      totalTasks: Number(taskRow.count || 0),
      pendingWorkers: Number(taskRow.pendingWorkers || 0),
      totalPaymentsUsd: Math.round(Number(payRow.usd || 0) * 100) / 100,
      totalCoinsPurchased: Number(payRow.coins || 0),
      totalCoinsPaidToWorkers: Number(wpRow.coins || 0),
    };
  },

  async listBuyerPendingSubmissions(buyerEmail: string): Promise<SubmissionRecord[]> {
    const email = buyerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const docs = await SubmissionModel.find({ buyer_email: email, status: 'pending' })
        .sort({ submission_date: -1 })
        .lean();
      return docs.map(mapSubmission);
    }
    const rows = getSqlite()
      .prepare(
        "SELECT * FROM submissions WHERE buyer_email = ? AND status = 'pending' ORDER BY submission_date DESC"
      )
      .all(email);
    return rows.map(mapSubmission);
  },

  /**
   * Atomically approves a pending submission owned by the authenticated buyer:
   * - Guards submission.status === 'pending' (prevents duplicate payouts)
   * - Guards task.required_workers > 0
   * - Credits worker's coins by submission.payable_amount
   * - Decrements task.required_workers by 1 & increments approved_count
   * - Sends notification to worker
   */
  async approveSubmission(submissionId: string, buyerEmail: string): Promise<SubmissionRecord> {
    const email = buyerEmail.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(submissionId)) throw new HttpError(404, 'Submission not found');
      const existing = await SubmissionModel.findById(submissionId);
      if (!existing) throw new HttpError(404, 'Submission not found');
      if (existing.buyer_email !== email) {
        throw new HttpError(403, 'You do not own the task for this submission.');
      }
      if (existing.status !== 'pending') {
        throw new HttpError(409, `Submission has already been ${existing.status}.`);
      }

      // Atomic conditional claim of submission
      const updatedTask = await TaskModel.findOneAndUpdate(
        { _id: existing.task_id, buyer_email: email, required_workers: { $gt: 0 } },
        { $inc: { required_workers: -1, approved_count: 1 } },
        { new: true }
      );
      if (!updatedTask) {
        throw new HttpError(409, 'No remaining funded worker slots on this task.');
      }

      const claimed = await SubmissionModel.findOneAndUpdate(
        { _id: submissionId, buyer_email: email, status: 'pending' },
        { $set: { status: 'approved' } },
        { new: true }
      );
      if (!claimed) {
        // Roll back task slot decrement
        await TaskModel.updateOne(
          { _id: existing.task_id },
          { $inc: { required_workers: 1, approved_count: -1 } }
        );
        throw new HttpError(409, 'Submission was already processed.');
      }

      if (updatedTask.required_workers === 0 && updatedTask.status === 'active') {
        await TaskModel.updateOne({ _id: updatedTask._id }, { $set: { status: 'completed' } });
      }

      await UserModel.updateOne(
        { email: claimed.worker_email },
        { $inc: { coins: claimed.payable_amount } }
      );

      await NotificationModel.create({
        message: `Your submission has been approved. You earned ${claimed.payable_amount} coins for completing "${claimed.task_title}".`,
        toEmail: claimed.worker_email,
        actionRoute: '/dashboard/worker/submissions',
        isRead: false,
      });

      return mapSubmission(claimed);
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId);
      if (!row) throw new HttpError(404, 'Submission not found');
      const sub = mapSubmission(row);

      if (sub.buyer_email !== email) {
        throw new HttpError(403, 'You do not own the task for this submission.');
      }
      if (sub.status !== 'pending') {
        throw new HttpError(409, `Submission has already been ${sub.status}.`);
      }

      const now = new Date().toISOString();
      const taskRes = db
        .prepare(
          `UPDATE tasks
           SET required_workers = required_workers - 1,
               approved_count = approved_count + 1,
               status = CASE WHEN required_workers - 1 <= 0 THEN 'completed' ELSE status END,
               updatedAt = ?
           WHERE id = ? AND buyer_email = ? AND required_workers > 0`
        )
        .run(now, sub.task_id, email);
      if (taskRes.changes === 0) {
        throw new HttpError(409, 'No remaining funded worker slots on this task.');
      }

      const subRes = db
        .prepare(
          "UPDATE submissions SET status = 'approved', updatedAt = ? WHERE id = ? AND buyer_email = ? AND status = 'pending'"
        )
        .run(now, submissionId, email);
      if (subRes.changes === 0) {
        throw new HttpError(409, 'Submission was already processed.');
      }

      db.prepare('UPDATE users SET coins = coins + ?, updatedAt = ? WHERE email = ?').run(
        sub.payable_amount,
        now,
        sub.worker_email
      );

      db.prepare(
        `INSERT INTO notifications (id, message, toEmail, actionRoute, isRead, createdAt, updatedAt)
         VALUES (?, ?, ?, '/dashboard/worker/submissions', 0, ?, ?)`
      ).run(
        generateId(),
        `Your submission has been approved. You earned ${sub.payable_amount} coins for completing "${sub.task_title}".`,
        sub.worker_email,
        now,
        now
      );

      return mapSubmission(db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId));
    });
  },

  /**
   * Atomically rejects a pending submission owned by the authenticated buyer.
   * Re-opens slot capped at (original_workers - approved_count) to prevent escrow inflation.
   */
  async rejectSubmission(submissionId: string, buyerEmail: string): Promise<SubmissionRecord> {
    const email = buyerEmail.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(submissionId)) throw new HttpError(404, 'Submission not found');
      const existing = await SubmissionModel.findById(submissionId);
      if (!existing) throw new HttpError(404, 'Submission not found');
      if (existing.buyer_email !== email) {
        throw new HttpError(403, 'You do not own the task for this submission.');
      }
      if (existing.status !== 'pending') {
        throw new HttpError(409, `Submission has already been ${existing.status}.`);
      }

      const claimed = await SubmissionModel.findOneAndUpdate(
        { _id: submissionId, buyer_email: email, status: 'pending' },
        { $set: { status: 'rejected' } },
        { new: true }
      );
      if (!claimed) {
        throw new HttpError(409, 'Submission was already processed.');
      }

      const task = await TaskModel.findById(claimed.task_id);
      if (task) {
        const maxRemaining = Math.max(0, task.original_workers - task.approved_count);
        if (task.required_workers < maxRemaining) {
          task.required_workers = Math.min(maxRemaining, task.required_workers + 1);
          if (task.status === 'completed' && task.required_workers > 0) {
            task.status = 'active';
          }
          await task.save();
        }
      }

      await NotificationModel.create({
        message: `Your submission for "${claimed.task_title}" was rejected by ${claimed.buyer_name}.`,
        toEmail: claimed.worker_email,
        actionRoute: '/dashboard/worker/submissions',
        isRead: false,
      });

      return mapSubmission(claimed);
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId);
      if (!row) throw new HttpError(404, 'Submission not found');
      const sub = mapSubmission(row);
      if (sub.buyer_email !== email) {
        throw new HttpError(403, 'You do not own the task for this submission.');
      }
      if (sub.status !== 'pending') {
        throw new HttpError(409, `Submission has already been ${sub.status}.`);
      }

      const now = new Date().toISOString();
      const subRes = db
        .prepare(
          "UPDATE submissions SET status = 'rejected', updatedAt = ? WHERE id = ? AND buyer_email = ? AND status = 'pending'"
        )
        .run(now, submissionId, email);
      if (subRes.changes === 0) {
        throw new HttpError(409, 'Submission was already processed.');
      }

      // Cap required_workers at funded unfilled slots (original_workers - approved_count)
      db.prepare(
        `UPDATE tasks
         SET required_workers = MIN(original_workers - approved_count, required_workers + 1),
             status = CASE WHEN MIN(original_workers - approved_count, required_workers + 1) > 0 THEN 'active' ELSE status END,
             updatedAt = ?
         WHERE id = ?`
      ).run(now, sub.task_id);

      db.prepare(
        `INSERT INTO notifications (id, message, toEmail, actionRoute, isRead, createdAt, updatedAt)
         VALUES (?, ?, ?, '/dashboard/worker/submissions', 0, ?, ?)`
      ).run(
        generateId(),
        `Your submission for "${sub.task_title}" was rejected by ${sub.buyer_name}.`,
        sub.worker_email,
        now,
        now
      );

      return mapSubmission(db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId));
    });
  },

  async createTask(input: {
    buyer: PublicUser;
    task_title: string;
    task_detail: string;
    category: string;
    required_workers: number;
    payable_amount: number;
    completion_date: string;
    submission_info: string;
    task_image_url: string;
  }): Promise<{ task: TaskRecord; updatedCoins: number; totalCost: number }> {
    const today = getTodayIsoDate();
    if (input.completion_date < today) {
      throw new HttpError(400, 'Completion date must be today or in the future.');
    }

    const totalCost = input.required_workers * input.payable_amount;
    if (!Number.isSafeInteger(totalCost) || totalCost <= 0) {
      throw new HttpError(400, 'Invalid task cost calculation.');
    }

    const fallbackImage =
      input.category.toLowerCase().includes('data')
        ? GENERATED_TASK_IMAGES.dataLabel
        : input.category.toLowerCase().includes('content')
          ? GENERATED_TASK_IMAGES.contentQa
          : GENERATED_TASK_IMAGES.uxAudit;

    const imageUrl = input.task_image_url.trim() || fallbackImage;

    if (getDbEngine() === 'mongodb') {
      const updatedUser = await UserModel.findOneAndUpdate(
        { _id: input.buyer.id, coins: { $gte: totalCost } },
        { $inc: { coins: -totalCost } },
        { new: true }
      );
      if (!updatedUser) {
        throw new HttpError(402, 'Not enough coins. Please purchase more coins.', 'INSUFFICIENT_COINS');
      }

      try {
        const doc = await TaskModel.create({
          task_title: input.task_title.trim(),
          task_detail: input.task_detail.trim(),
          category: input.category.trim() || 'General',
          required_workers: input.required_workers,
          original_workers: input.required_workers,
          approved_count: 0,
          payable_amount: input.payable_amount,
          completion_date: input.completion_date,
          submission_info: input.submission_info.trim(),
          task_image_url: imageUrl,
          buyer_email: input.buyer.email.toLowerCase(),
          buyer_name: input.buyer.name,
          status: 'active',
        });
        return { task: mapTask(doc), updatedCoins: Number(updatedUser.coins), totalCost };
      } catch (err) {
        await UserModel.updateOne({ _id: input.buyer.id }, { $inc: { coins: totalCost } });
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const now = new Date().toISOString();
      const res = db
        .prepare('UPDATE users SET coins = coins - ?, updatedAt = ? WHERE id = ? AND coins >= ?')
        .run(totalCost, now, input.buyer.id, totalCost);
      if (res.changes === 0) {
        throw new HttpError(402, 'Not enough coins. Please purchase more coins.', 'INSUFFICIENT_COINS');
      }

      const id = generateId();
      db.prepare(
        `INSERT INTO tasks (id, task_title, task_detail, category, required_workers, original_workers, approved_count, payable_amount, completion_date, submission_info, task_image_url, buyer_email, buyer_name, status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
      ).run(
        id,
        input.task_title.trim(),
        input.task_detail.trim(),
        input.category.trim() || 'General',
        input.required_workers,
        input.required_workers,
        input.payable_amount,
        input.completion_date,
        input.submission_info.trim(),
        imageUrl,
        input.buyer.email.toLowerCase(),
        input.buyer.name,
        now,
        now
      );

      const userRow = db.prepare('SELECT coins FROM users WHERE id = ?').get(input.buyer.id) as {
        coins: number;
      };
      return {
        task: mapTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)),
        updatedCoins: Number(userRow.coins),
        totalCost,
      };
    });
  },

  async listBuyerTasks(buyerEmail: string): Promise<TaskRecord[]> {
    const email = buyerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const docs = await TaskModel.find({ buyer_email: email }).sort({ createdAt: -1 }).lean();
      return docs.map(mapTask);
    }
    const rows = getSqlite()
      .prepare('SELECT * FROM tasks WHERE buyer_email = ? ORDER BY createdAt DESC')
      .all(email);
    return rows.map(mapTask);
  },

  async updateBuyerTask(input: {
    taskId: string;
    buyerEmail: string;
    task_title: string;
    task_detail: string;
    submission_info: string;
  }): Promise<TaskRecord> {
    const email = input.buyerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(input.taskId)) throw new HttpError(404, 'Task not found');
      const existing = await TaskModel.findById(input.taskId);
      if (!existing) throw new HttpError(404, 'Task not found');
      if (existing.buyer_email !== email) {
        throw new HttpError(403, 'You do not have permission to edit this task.');
      }
      existing.task_title = input.task_title.trim();
      existing.task_detail = input.task_detail.trim();
      existing.submission_info = input.submission_info.trim();
      await existing.save();
      return mapTask(existing);
    }

    const db = getSqlite();
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(input.taskId);
    if (!row) throw new HttpError(404, 'Task not found');
    const task = mapTask(row);
    if (task.buyer_email !== email) {
      throw new HttpError(403, 'You do not have permission to edit this task.');
    }
    const now = new Date().toISOString();
    db.prepare(
      'UPDATE tasks SET task_title = ?, task_detail = ?, submission_info = ?, updatedAt = ? WHERE id = ?'
    ).run(input.task_title.trim(), input.task_detail.trim(), input.submission_info.trim(), now, input.taskId);
    return mapTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(input.taskId));
  },

  /**
   * Deletes a buyer's task and atomically refunds remaining unfilled worker slots.
   * Refund = min(required_workers, original_workers - approved_count) * payable_amount.
   * Never refunds already approved worker payouts.
   */
  async deleteBuyerTask(
    taskId: string,
    buyerEmail: string
  ): Promise<{ refundedCoins: number; updatedCoins: number }> {
    const email = buyerEmail.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(taskId)) throw new HttpError(404, 'Task not found');
      const deleted = await TaskModel.findOneAndDelete({ _id: taskId, buyer_email: email });
      if (!deleted) {
        const exists = await TaskModel.findById(taskId).select('buyer_email').lean();
        if (exists) throw new HttpError(403, 'You do not have permission to delete this task.');
        throw new HttpError(404, 'Task not found');
      }
      const refundableSlots = Math.max(
        0,
        Math.min(deleted.required_workers, deleted.original_workers - deleted.approved_count)
      );
      const refundedCoins = refundableSlots * deleted.payable_amount;
      const updatedUser = await UserModel.findOneAndUpdate(
        { email },
        { $inc: { coins: refundedCoins } },
        { new: true }
      );
      // Mark any lingering pending submissions on this deleted task as rejected so they can't be approved later
      await SubmissionModel.updateMany(
        { task_id: taskId, status: 'pending' },
        { $set: { status: 'rejected' } }
      );
      return { refundedCoins, updatedCoins: Number(updatedUser?.coins ?? 0) };
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
      if (!row) throw new HttpError(404, 'Task not found');
      const task = mapTask(row);
      if (task.buyer_email !== email) {
        throw new HttpError(403, 'You do not have permission to delete this task.');
      }

      const del = db.prepare('DELETE FROM tasks WHERE id = ? AND buyer_email = ?').run(taskId, email);
      if (del.changes === 0) throw new HttpError(404, 'Task not found');

      const refundableSlots = Math.max(
        0,
        Math.min(task.required_workers, task.original_workers - task.approved_count)
      );
      const refundedCoins = refundableSlots * task.payable_amount;
      const now = new Date().toISOString();

      if (refundedCoins > 0) {
        db.prepare('UPDATE users SET coins = coins + ?, updatedAt = ? WHERE email = ?').run(
          refundedCoins,
          now,
          email
        );
      }
      db.prepare(
        "UPDATE submissions SET status = 'rejected', updatedAt = ? WHERE task_id = ? AND status = 'pending'"
      ).run(now, taskId);

      const userRow = db.prepare('SELECT coins FROM users WHERE email = ?').get(email) as {
        coins: number;
      };
      return { refundedCoins, updatedCoins: Number(userRow.coins) };
    });
  },

  /**
   * Idempotently records a verified payment (Stripe webhook or labeled Demo Mode)
   * and credits the buyer's coins EXACTLY ONCE per transaction_id.
   */
  async recordPaymentAndCreditCoins(input: {
    buyerEmail: string;
    packageLabel: string;
    amountUsd: number;
    coins: number;
    transactionId: string;
    paymentStatus: 'paid' | 'demo_paid';
  }): Promise<{ payment: PaymentRecord; alreadyProcessed: boolean; updatedCoins: number }> {
    const email = input.buyerEmail.toLowerCase();

    if (getDbEngine() === 'mongodb') {
      const existing = await PaymentModel.findOne({ transaction_id: input.transactionId }).lean();
      if (existing) {
        const u = await UserModel.findOne({ email }).select('coins').lean();
        return {
          payment: mapPayment(existing),
          alreadyProcessed: true,
          updatedCoins: Number(u?.coins ?? 0),
        };
      }
      try {
        const paymentDoc = await PaymentModel.create({
          buyer_email: email,
          package_label: input.packageLabel,
          amount: input.amountUsd,
          coins: input.coins,
          transaction_id: input.transactionId,
          payment_status: input.paymentStatus,
        });
        const updatedUser = await UserModel.findOneAndUpdate(
          { email },
          { $inc: { coins: input.coins } },
          { new: true }
        );
        return {
          payment: mapPayment(paymentDoc),
          alreadyProcessed: false,
          updatedCoins: Number(updatedUser?.coins ?? 0),
        };
      } catch (err: any) {
        if (err?.code === 11000) {
          const dup = await PaymentModel.findOne({ transaction_id: input.transactionId }).lean();
          const u = await UserModel.findOne({ email }).select('coins').lean();
          return {
            payment: mapPayment(dup),
            alreadyProcessed: true,
            updatedCoins: Number(u?.coins ?? 0),
          };
        }
        throw err;
      }
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const existing = db
        .prepare('SELECT * FROM payments WHERE transaction_id = ?')
        .get(input.transactionId);
      if (existing) {
        const u = db.prepare('SELECT coins FROM users WHERE email = ?').get(email) as {
          coins: number;
        };
        return {
          payment: mapPayment(existing),
          alreadyProcessed: true,
          updatedCoins: Number(u?.coins ?? 0),
        };
      }

      const id = generateId();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO payments (id, buyer_email, package_label, amount, coins, transaction_id, payment_status, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        email,
        input.packageLabel,
        input.amountUsd,
        input.coins,
        input.transactionId,
        input.paymentStatus,
        now,
        now
      );

      db.prepare('UPDATE users SET coins = coins + ?, updatedAt = ? WHERE email = ?').run(
        input.coins,
        now,
        email
      );
      const u = db.prepare('SELECT coins FROM users WHERE email = ?').get(email) as {
        coins: number;
      };
      return {
        payment: mapPayment(db.prepare('SELECT * FROM payments WHERE id = ?').get(id)),
        alreadyProcessed: false,
        updatedCoins: Number(u?.coins ?? 0),
      };
    });
  },

  async listBuyerPayments(buyerEmail: string): Promise<PaymentRecord[]> {
    const email = buyerEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const docs = await PaymentModel.find({ buyer_email: email }).sort({ createdAt: -1 }).lean();
      return docs.map(mapPayment);
    }
    const rows = getSqlite()
      .prepare('SELECT * FROM payments WHERE buyer_email = ? ORDER BY createdAt DESC')
      .all(email);
    return rows.map(mapPayment);
  },

  // ---------------------------------------------------------------------------
  // Admin Operations
  // ---------------------------------------------------------------------------
  async getAdminStats(): Promise<{
    totalWorkers: number;
    totalBuyers: number;
    totalAvailableCoins: number;
    totalPaymentsUsd: number;
    pendingWithdrawals: number;
    activeTasks: number;
    categoryBreakdown: Array<{ category: string; tasks: number; coinsEscrowed: number }>;
    roleDistribution: Array<{ role: string; count: number; coins: number }>;
    submissionBreakdown: Array<{ status: string; count: number }>;
  }> {
    if (getDbEngine() === 'mongodb') {
      const [userAgg, payAgg, pendingWithdrawals, activeTasks, catAgg, subAgg] = await Promise.all([
        UserModel.aggregate([
          { $group: { _id: '$role', count: { $sum: 1 }, coins: { $sum: '$coins' } } },
        ]),
        PaymentModel.aggregate([
          { $match: { payment_status: { $in: ['paid', 'demo_paid'] } } },
          { $group: { _id: null, usd: { $sum: '$amount' } } },
        ]),
        WithdrawalModel.countDocuments({ status: 'pending' }),
        TaskModel.countDocuments({ status: 'active', required_workers: { $gt: 0 } }),
        TaskModel.aggregate([
          {
            $group: {
              _id: '$category',
              tasks: { $sum: 1 },
              coinsEscrowed: { $sum: { $multiply: ['$required_workers', '$payable_amount'] } },
            },
          },
          { $sort: { tasks: -1 } },
        ]),
        SubmissionModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);

      let totalWorkers = 0;
      let totalBuyers = 0;
      let totalAvailableCoins = 0;
      const roleDistribution = userAgg.map((r: any) => {
        if (r._id === 'worker') totalWorkers = Number(r.count);
        if (r._id === 'buyer') totalBuyers = Number(r.count);
        totalAvailableCoins += Number(r.coins);
        return {
          role: String(r._id).charAt(0).toUpperCase() + String(r._id).slice(1),
          count: Number(r.count),
          coins: Number(r.coins),
        };
      });

      return {
        totalWorkers,
        totalBuyers,
        totalAvailableCoins,
        totalPaymentsUsd: Math.round(Number(payAgg[0]?.usd || 0) * 100) / 100,
        pendingWithdrawals,
        activeTasks,
        categoryBreakdown: catAgg.map((c: any) => ({
          category: String(c._id || 'General'),
          tasks: Number(c.tasks),
          coinsEscrowed: Number(c.coinsEscrowed),
        })),
        roleDistribution,
        submissionBreakdown: subAgg.map((s: any) => ({
          status: String(s._id).charAt(0).toUpperCase() + String(s._id).slice(1),
          count: Number(s.count),
        })),
      };
    }

    const db = getSqlite();
    const userRows = db
      .prepare('SELECT role, COUNT(*) as count, COALESCE(SUM(coins), 0) as coins FROM users GROUP BY role')
      .all() as Array<{ role: string; count: number; coins: number }>;

    let totalWorkers = 0;
    let totalBuyers = 0;
    let totalAvailableCoins = 0;
    const roleDistribution = userRows.map((r) => {
      if (r.role === 'worker') totalWorkers = Number(r.count);
      if (r.role === 'buyer') totalBuyers = Number(r.count);
      totalAvailableCoins += Number(r.coins);
      return {
        role: r.role.charAt(0).toUpperCase() + r.role.slice(1),
        count: Number(r.count),
        coins: Number(r.coins),
      };
    });

    const payRow = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as usd FROM payments WHERE payment_status IN ('paid', 'demo_paid')"
      )
      .get() as { usd: number };
    const pendingWithdrawals = Number(
      (db.prepare("SELECT COUNT(*) as c FROM withdrawals WHERE status = 'pending'").get() as { c: number }).c
    );
    const activeTasks = Number(
      (
        db
          .prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'active' AND required_workers > 0")
          .get() as { c: number }
      ).c
    );
    const catRows = db
      .prepare(
        `SELECT category, COUNT(*) as tasks, COALESCE(SUM(required_workers * payable_amount), 0) as coinsEscrowed
         FROM tasks GROUP BY category ORDER BY tasks DESC`
      )
      .all() as Array<{ category: string; tasks: number; coinsEscrowed: number }>;
    const subRows = db
      .prepare('SELECT status, COUNT(*) as count FROM submissions GROUP BY status')
      .all() as Array<{ status: string; count: number }>;

    return {
      totalWorkers,
      totalBuyers,
      totalAvailableCoins,
      totalPaymentsUsd: Math.round(Number(payRow.usd || 0) * 100) / 100,
      pendingWithdrawals,
      activeTasks,
      categoryBreakdown: catRows.map((c) => ({
        category: String(c.category || 'General'),
        tasks: Number(c.tasks),
        coinsEscrowed: Number(c.coinsEscrowed),
      })),
      roleDistribution,
      submissionBreakdown: subRows.map((s) => ({
        status: s.status.charAt(0).toUpperCase() + s.status.slice(1),
        count: Number(s.count),
      })),
    };
  },

  async listAllUsers(search?: string, role?: string): Promise<PublicUser[]> {
    const q = (search || '').trim();
    const r = role && ['admin', 'buyer', 'worker'].includes(role) ? role : '';

    if (getDbEngine() === 'mongodb') {
      const filter: Record<string, unknown> = {};
      if (r) filter.role = r;
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [{ name: regex }, { email: regex }];
      }
      const docs = await UserModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map((d) => toPublicUser(mapMongoUser(d)));
    }

    const db = getSqlite();
    const where: string[] = [];
    const args: string[] = [];
    if (r) {
      where.push('role = ?');
      args.push(r);
    }
    if (q) {
      where.push('(name LIKE ? OR email LIKE ?)');
      args.push(`%${q}%`, `%${q}%`);
    }
    const sql =
      where.length > 0
        ? `SELECT * FROM users WHERE ${where.join(' AND ')} ORDER BY createdAt DESC`
        : 'SELECT * FROM users ORDER BY createdAt DESC';
    const rows = db.prepare(sql).all(...args) as Array<Record<string, unknown>>;
    return rows.map((row) => toPublicUser(mapSqliteUser(row)));
  },

  async updateUserRole(targetUserId: string, newRole: UserRole): Promise<PublicUser> {
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(targetUserId)) throw new HttpError(404, 'User not found');
      const target = await UserModel.findById(targetUserId);
      if (!target) throw new HttpError(404, 'User not found');
      if (target.role === 'admin' && newRole !== 'admin') {
        const adminCount = await UserModel.countDocuments({ role: 'admin' });
        if (adminCount <= 1) {
          throw new HttpError(400, 'Cannot demote the last remaining administrator account.');
        }
      }
      target.role = newRole;
      await target.save();
      return toPublicUser(mapMongoUser(target));
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
        | Record<string, unknown>
        | undefined;
      if (!row) throw new HttpError(404, 'User not found');
      const target = mapSqliteUser(row);
      if (target.role === 'admin' && newRole !== 'admin') {
        const count = Number(
          (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c
        );
        if (count <= 1) {
          throw new HttpError(400, 'Cannot demote the last remaining administrator account.');
        }
      }
      const now = new Date().toISOString();
      db.prepare('UPDATE users SET role = ?, updatedAt = ? WHERE id = ?').run(newRole, now, targetUserId);
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as Record<
        string,
        unknown
      >;
      return toPublicUser(mapSqliteUser(updated));
    });
  },

  async deleteUser(targetUserId: string, actingAdminId: string): Promise<void> {
    if (targetUserId === actingAdminId) {
      throw new HttpError(400, 'You cannot delete your own active administrator account.');
    }

    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(targetUserId)) throw new HttpError(404, 'User not found');
      const target = await UserModel.findById(targetUserId);
      if (!target) throw new HttpError(404, 'User not found');
      if (target.role === 'admin') {
        const adminCount = await UserModel.countDocuments({ role: 'admin' });
        if (adminCount <= 1) {
          throw new HttpError(400, 'Cannot delete the last remaining administrator account.');
        }
      }
      await UserModel.deleteOne({ _id: targetUserId });
      return;
    }

    runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
        | Record<string, unknown>
        | undefined;
      if (!row) throw new HttpError(404, 'User not found');
      const target = mapSqliteUser(row);
      if (target.role === 'admin') {
        const count = Number(
          (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c
        );
        if (count <= 1) {
          throw new HttpError(400, 'Cannot delete the last remaining administrator account.');
        }
      }
      db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
    });
  },

  async listAllTasks(search?: string): Promise<TaskRecord[]> {
    const q = (search || '').trim();
    if (getDbEngine() === 'mongodb') {
      const filter: Record<string, unknown> = {};
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [{ task_title: regex }, { buyer_name: regex }, { buyer_email: regex }];
      }
      const docs = await TaskModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(mapTask);
    }

    const db = getSqlite();
    if (q) {
      const like = `%${q}%`;
      const rows = db
        .prepare(
          'SELECT * FROM tasks WHERE task_title LIKE ? OR buyer_name LIKE ? OR buyer_email LIKE ? ORDER BY createdAt DESC'
        )
        .all(like, like, like);
      return rows.map(mapTask);
    }
    return db.prepare('SELECT * FROM tasks ORDER BY createdAt DESC').all().map(mapTask);
  },

  async adminDeleteTask(taskId: string): Promise<{ refundedCoins: number }> {
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(taskId)) throw new HttpError(404, 'Task not found');
      const deleted = await TaskModel.findByIdAndDelete(taskId);
      if (!deleted) throw new HttpError(404, 'Task not found');
      const refundableSlots = Math.max(
        0,
        Math.min(deleted.required_workers, deleted.original_workers - deleted.approved_count)
      );
      const refundedCoins = refundableSlots * deleted.payable_amount;
      if (refundedCoins > 0) {
        await UserModel.updateOne(
          { email: deleted.buyer_email },
          { $inc: { coins: refundedCoins } }
        );
      }
      await SubmissionModel.updateMany(
        { task_id: taskId, status: 'pending' },
        { $set: { status: 'rejected' } }
      );
      await NotificationModel.create({
        message: `Task "${deleted.task_title}" was removed by an administrator.${refundedCoins > 0 ? ` ${refundedCoins} unused coins were refunded.` : ''}`,
        toEmail: deleted.buyer_email,
        actionRoute: '/dashboard/buyer/tasks',
        isRead: false,
      });
      return { refundedCoins };
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
      if (!row) throw new HttpError(404, 'Task not found');
      const task = mapTask(row);
      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);

      const refundableSlots = Math.max(
        0,
        Math.min(task.required_workers, task.original_workers - task.approved_count)
      );
      const refundedCoins = refundableSlots * task.payable_amount;
      const now = new Date().toISOString();

      if (refundedCoins > 0) {
        db.prepare('UPDATE users SET coins = coins + ?, updatedAt = ? WHERE email = ?').run(
          refundedCoins,
          now,
          task.buyer_email
        );
      }
      db.prepare(
        "UPDATE submissions SET status = 'rejected', updatedAt = ? WHERE task_id = ? AND status = 'pending'"
      ).run(now, taskId);
      db.prepare(
        `INSERT INTO notifications (id, message, toEmail, actionRoute, isRead, createdAt, updatedAt)
         VALUES (?, ?, ?, '/dashboard/buyer/tasks', 0, ?, ?)`
      ).run(
        generateId(),
        `Task "${task.task_title}" was removed by an administrator.${refundedCoins > 0 ? ` ${refundedCoins} unused coins were refunded.` : ''}`,
        task.buyer_email,
        now,
        now
      );
      return { refundedCoins };
    });
  },

  async listWithdrawalsForAdmin(status?: string): Promise<WithdrawalRecord[]> {
    const s = status === 'pending' || status === 'approved' ? status : '';
    if (getDbEngine() === 'mongodb') {
      const filter: Record<string, unknown> = s ? { status: s } : {};
      const docs = await WithdrawalModel.find(filter).sort({ withdraw_date: -1 }).lean();
      return docs.map(mapWithdrawal);
    }
    const db = getSqlite();
    const rows = s
      ? db.prepare('SELECT * FROM withdrawals WHERE status = ? ORDER BY withdraw_date DESC').all(s)
      : db.prepare('SELECT * FROM withdrawals ORDER BY withdraw_date DESC').all();
    return rows.map(mapWithdrawal);
  },

  /**
   * Atomically approves a pending withdrawal:
   * - Verifies status is still 'pending' (prevents duplicate processing)
   * - Finalizes/deducts the reserved hold (`reserved_coins -= withdrawal_coin`)
   *   (coins were already subtracted from spendable `coins` upon request creation!)
   * - Notifies worker
   */
  async approveWithdrawal(withdrawalId: string): Promise<WithdrawalRecord> {
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(withdrawalId)) throw new HttpError(404, 'Withdrawal request not found');
      const claimed = await WithdrawalModel.findOneAndUpdate(
        { _id: withdrawalId, status: 'pending' },
        { $set: { status: 'approved' } },
        { new: true }
      );
      if (!claimed) {
        const exists = await WithdrawalModel.findById(withdrawalId).select('status').lean();
        if (exists) throw new HttpError(409, 'This withdrawal request has already been processed.');
        throw new HttpError(404, 'Withdrawal request not found');
      }

      // Release reserved hold safely (never go negative)
      const worker = await UserModel.findOne({ email: claimed.worker_email });
      if (worker) {
        worker.reserved_coins = Math.max(0, worker.reserved_coins - claimed.withdrawal_coin);
        await worker.save();
      }

      await NotificationModel.create({
        message: `Your withdrawal of ${claimed.withdrawal_coin} coins ($${claimed.withdrawal_amount.toFixed(2)}) via ${claimed.payment_system} has been approved.`,
        toEmail: claimed.worker_email,
        actionRoute: '/dashboard/worker/withdrawals',
        isRead: false,
      });

      return mapWithdrawal(claimed);
    }

    return runSqliteTx(() => {
      const db = getSqlite();
      const row = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(withdrawalId);
      if (!row) throw new HttpError(404, 'Withdrawal request not found');
      const w = mapWithdrawal(row);
      if (w.status !== 'pending') {
        throw new HttpError(409, 'This withdrawal request has already been processed.');
      }

      const now = new Date().toISOString();
      const res = db
        .prepare("UPDATE withdrawals SET status = 'approved', updatedAt = ? WHERE id = ? AND status = 'pending'")
        .run(now, withdrawalId);
      if (res.changes === 0) {
        throw new HttpError(409, 'This withdrawal request has already been processed.');
      }

      db.prepare(
        'UPDATE users SET reserved_coins = MAX(0, reserved_coins - ?), updatedAt = ? WHERE email = ?'
      ).run(w.withdrawal_coin, now, w.worker_email);

      db.prepare(
        `INSERT INTO notifications (id, message, toEmail, actionRoute, isRead, createdAt, updatedAt)
         VALUES (?, ?, ?, '/dashboard/worker/withdrawals', 0, ?, ?)`
      ).run(
        generateId(),
        `Your withdrawal of ${w.withdrawal_coin} coins ($${w.withdrawal_amount.toFixed(2)}) via ${w.payment_system} has been approved.`,
        w.worker_email,
        now,
        now
      );

      return mapWithdrawal(db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(withdrawalId));
    });
  },

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------
  async listNotifications(userEmail: string): Promise<{ items: NotificationRecord[]; unreadCount: number }> {
    const email = userEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      const [docs, unreadCount] = await Promise.all([
        NotificationModel.find({ toEmail: email }).sort({ createdAt: -1 }).limit(30).lean(),
        NotificationModel.countDocuments({ toEmail: email, isRead: false }),
      ]);
      return { items: docs.map(mapNotification), unreadCount };
    }

    const db = getSqlite();
    const rows = db
      .prepare('SELECT * FROM notifications WHERE toEmail = ? ORDER BY createdAt DESC LIMIT 30')
      .all(email);
    const unread = Number(
      (
        db
          .prepare('SELECT COUNT(*) as c FROM notifications WHERE toEmail = ? AND isRead = 0')
          .get(email) as { c: number }
      ).c
    );
    return { items: rows.map(mapNotification), unreadCount: unread };
  },

  async markNotificationRead(id: string, userEmail: string): Promise<void> {
    const email = userEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Notification not found');
      await NotificationModel.updateOne({ _id: id, toEmail: email }, { $set: { isRead: true } });
      return;
    }
    const now = new Date().toISOString();
    getSqlite()
      .prepare('UPDATE notifications SET isRead = 1, updatedAt = ? WHERE id = ? AND toEmail = ?')
      .run(now, id, email);
  },

  async markAllNotificationsRead(userEmail: string): Promise<void> {
    const email = userEmail.toLowerCase();
    if (getDbEngine() === 'mongodb') {
      await NotificationModel.updateMany({ toEmail: email, isRead: false }, { $set: { isRead: true } });
      return;
    }
    const now = new Date().toISOString();
    getSqlite()
      .prepare('UPDATE notifications SET isRead = 1, updatedAt = ? WHERE toEmail = ? AND isRead = 0')
      .run(now, email);
  },
};
