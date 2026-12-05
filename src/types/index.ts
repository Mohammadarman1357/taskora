export type UserRole = 'worker' | 'buyer' | 'admin';
export type TaskStatus = 'active' | 'completed' | 'paused';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';
export type WithdrawalStatus = 'pending' | 'approved';
export type PaymentStatus = 'paid' | 'demo_paid' | 'pending' | 'failed';
export type PaymentMethod = 'Stripe' | 'Bkash' | 'Rocket' | 'Nagad' | 'Other';

export interface User {
  id: string;
  name: string;
  email: string;
  photoURL: string;
  role: UserRole;
  coins: number;
  reserved_coins: number;
  authProvider: 'password' | 'google';
  createdAt: string;
}

export interface Task {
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
  alreadySubmitted?: boolean;
}

export interface Submission {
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

export interface Withdrawal {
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

export interface Payment {
  id: string;
  buyer_email: string;
  package_label: string;
  amount: number;
  coins: number;
  transaction_id: string;
  payment_status: PaymentStatus;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  message: string;
  toEmail: string;
  actionRoute: string;
  isRead: boolean;
  createdAt: string;
}

export interface CoinPackage {
  id: string;
  label: string;
  audience: string;
  coins: number;
  priceUsd: number;
  priceCents: number;
  costPerCoin: string;
  featured?: boolean;
}

export interface PublicConfig {
  githubUrl: string;
  serverGithubUrl: string;
  linkedinUrl: string;
  facebookUrl: string;
  stripeConfigured: boolean;
  imgbbConfigured: boolean;
  googleAuthConfigured: boolean;
  adminBootstrapAvailable: boolean;
  coinsPerUsd: number;
  minWithdrawalCoins: number;
  coinPackages: CoinPackage[];
}

export interface PublicStats {
  activeTasks: number;
  totalWorkers: number;
  totalBuyers: number;
  coinsEarned: number;
  approvedSubmissions: number;
}

export interface TopWorker {
  id: string;
  name: string;
  photoURL: string;
  coins: number;
  completedTasks: number;
  rank: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
