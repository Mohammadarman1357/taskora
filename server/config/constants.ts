export type UserRole = 'worker' | 'buyer' | 'admin';
export type AuthProvider = 'password' | 'google';
export type TaskStatus = 'active' | 'completed' | 'paused';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';
export type WithdrawalStatus = 'pending' | 'approved';
export type PaymentStatus = 'paid' | 'demo_paid' | 'pending' | 'failed';

export const INITIAL_COINS: Record<'worker' | 'buyer' | 'admin', number> = {
  worker: 10,
  buyer: 50,
  admin: 0,
};

export const COINS_PER_USD = 20;
export const MIN_WITHDRAWAL_COINS = 200; // $10.00

export const PAYMENT_METHODS = ['Stripe', 'Bkash', 'Rocket', 'Nagad', 'Other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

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

export const COIN_PACKAGES: CoinPackage[] = [
  {
    id: 'starter_10',
    label: 'Starter Pack',
    audience: 'For testing a quick single task',
    coins: 10,
    priceUsd: 1,
    priceCents: 100,
    costPerCoin: '$0.100',
  },
  {
    id: 'growth_150',
    label: 'Team Pack',
    audience: 'For small research or QA batches',
    coins: 150,
    priceUsd: 10,
    priceCents: 1000,
    costPerCoin: '$0.067',
  },
  {
    id: 'scale_500',
    label: 'Operations Pack',
    audience: 'For recurring weekly workflows',
    coins: 500,
    priceUsd: 20,
    priceCents: 2000,
    costPerCoin: '$0.040',
    featured: true,
  },
  {
    id: 'enterprise_1000',
    label: 'Volume Pack',
    audience: 'For high-throughput labeling runs',
    coins: 1000,
    priceUsd: 35,
    priceCents: 3500,
    costPerCoin: '$0.035',
  },
];

export const GENERATED_TASK_IMAGES = {
  uxAudit: '/src/assets/images/task_ux_audit_1796488761130.jpg',
  dataLabel: '/src/assets/images/task_data_label_1796488761927.jpg',
  contentQa: '/src/assets/images/task_content_qa_1796488762773.jpg',
};
