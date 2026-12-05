import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import mongoose from 'mongoose';

export type DbEngine = 'mongodb' | 'sqlite';

let activeEngine: DbEngine = 'sqlite';
let sqliteDb: DatabaseSync | null = null;

export function getDbEngine(): DbEngine {
  return activeEngine;
}

export function getSqlite(): DatabaseSync {
  if (!sqliteDb) {
    throw new Error('SQLite database has not been initialized');
  }
  return sqliteDb;
}

export function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function initSqliteSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password TEXT NOT NULL DEFAULT '',
      photoURL TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK(role IN ('worker', 'buyer', 'admin')),
      coins INTEGER NOT NULL DEFAULT 0 CHECK(coins >= 0),
      reserved_coins INTEGER NOT NULL DEFAULT 0 CHECK(reserved_coins >= 0),
      authProvider TEXT NOT NULL DEFAULT 'password' CHECK(authProvider IN ('password', 'google')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_role_coins ON users(role, coins DESC);

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      task_title TEXT NOT NULL,
      task_detail TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      required_workers INTEGER NOT NULL CHECK(required_workers >= 0),
      original_workers INTEGER NOT NULL CHECK(original_workers >= 1),
      approved_count INTEGER NOT NULL DEFAULT 0 CHECK(approved_count >= 0),
      payable_amount INTEGER NOT NULL CHECK(payable_amount >= 1),
      completion_date TEXT NOT NULL,
      submission_info TEXT NOT NULL,
      task_image_url TEXT NOT NULL DEFAULT '',
      buyer_email TEXT NOT NULL COLLATE NOCASE,
      buyer_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'paused')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_buyer ON tasks(buyer_email, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_tasks_active ON tasks(status, required_workers, completion_date);

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      task_title TEXT NOT NULL,
      payable_amount INTEGER NOT NULL CHECK(payable_amount >= 1),
      worker_email TEXT NOT NULL COLLATE NOCASE,
      worker_name TEXT NOT NULL,
      buyer_email TEXT NOT NULL COLLATE NOCASE,
      buyer_name TEXT NOT NULL,
      submission_details TEXT NOT NULL,
      submission_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(task_id, worker_email)
    );

    CREATE INDEX IF NOT EXISTS idx_sub_worker ON submissions(worker_email, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_sub_buyer_status ON submissions(buyer_email, status, createdAt DESC);

    CREATE TABLE IF NOT EXISTS withdrawals (
      id TEXT PRIMARY KEY,
      worker_email TEXT NOT NULL COLLATE NOCASE,
      worker_name TEXT NOT NULL,
      withdrawal_coin INTEGER NOT NULL CHECK(withdrawal_coin >= 200),
      withdrawal_amount REAL NOT NULL CHECK(withdrawal_amount >= 10),
      payment_system TEXT NOT NULL,
      account_number TEXT NOT NULL,
      withdraw_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_withdraw_worker ON withdrawals(worker_email, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_withdraw_status ON withdrawals(status, createdAt DESC);

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      buyer_email TEXT NOT NULL COLLATE NOCASE,
      package_label TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      coins INTEGER NOT NULL CHECK(coins >= 1),
      transaction_id TEXT NOT NULL UNIQUE,
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK(payment_status IN ('paid', 'demo_paid', 'pending', 'failed')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payments_buyer ON payments(buyer_email, createdAt DESC);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      message TEXT NOT NULL,
      toEmail TEXT NOT NULL COLLATE NOCASE,
      actionRoute TEXT NOT NULL DEFAULT '/dashboard',
      isRead INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notif_email ON notifications(toEmail, createdAt DESC);
  `);
}

export async function connectDatabase(): Promise<DbEngine> {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 6000,
      });
      activeEngine = 'mongodb';
      console.log('[db] Connected to MongoDB via Mongoose');
      return 'mongodb';
    } catch (err) {
      console.warn(
        '[db] MongoDB connection failed, falling back to persistent SQLite store:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'taskora.db');
  sqliteDb = new DatabaseSync(dbPath);
  initSqliteSchema(sqliteDb);
  activeEngine = 'sqlite';
  console.log(`[db] Persistent SQLite ACID database ready at ${dbPath}`);
  return 'sqlite';
}
