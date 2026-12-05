import { Check, Clock, Pause, X } from 'lucide-react';

type BadgeVariant =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'completed'
  | 'paused'
  | 'paid'
  | 'demo_paid'
  | 'failed'
  | 'worker'
  | 'buyer'
  | 'admin';

const CONFIG: Record<
  BadgeVariant,
  { label: string; classes: string; icon?: 'check' | 'clock' | 'x' | 'pause' }
> = {
  pending: {
    label: 'Pending',
    classes: 'text-amber-800 bg-amber-50 border-amber-200/80',
    icon: 'clock',
  },
  approved: {
    label: 'Approved',
    classes: 'text-emerald-800 bg-emerald-50 border-emerald-200/80',
    icon: 'check',
  },
  rejected: {
    label: 'Rejected',
    classes: 'text-rose-800 bg-rose-50 border-rose-200/80',
    icon: 'x',
  },
  active: {
    label: 'Active',
    classes: 'text-emerald-800 bg-emerald-50 border-emerald-200/80',
    icon: 'check',
  },
  completed: {
    label: 'Filled',
    classes: 'text-slate-700 bg-slate-100 border-slate-200',
    icon: 'check',
  },
  paused: {
    label: 'Paused',
    classes: 'text-slate-700 bg-slate-100 border-slate-200',
    icon: 'pause',
  },
  paid: {
    label: 'Paid (Stripe)',
    classes: 'text-emerald-800 bg-emerald-50 border-emerald-200/80',
    icon: 'check',
  },
  demo_paid: {
    label: 'Demo Mode',
    classes: 'text-indigo-800 bg-indigo-50 border-indigo-200/80',
    icon: 'check',
  },
  failed: {
    label: 'Failed',
    classes: 'text-rose-800 bg-rose-50 border-rose-200/80',
    icon: 'x',
  },
  worker: {
    label: 'Worker',
    classes: 'text-slate-700 bg-slate-100 border-slate-200',
  },
  buyer: {
    label: 'Buyer',
    classes: 'text-indigo-800 bg-indigo-50 border-indigo-200/80',
  },
  admin: {
    label: 'Admin',
    classes: 'text-slate-900 bg-slate-200/80 border-slate-300',
  },
};

interface StatusBadgeProps {
  status: BadgeVariant;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const cfg = CONFIG[status] || {
    label: String(status),
    classes: 'text-slate-700 bg-slate-100 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium border whitespace-nowrap shrink-0 ${cfg.classes} ${className}`}
    >
      {cfg.icon === 'check' && <Check className="h-3 w-3 shrink-0" strokeWidth={2.2} />}
      {cfg.icon === 'clock' && <Clock className="h-3 w-3 shrink-0" strokeWidth={2.2} />}
      {cfg.icon === 'x' && <X className="h-3 w-3 shrink-0" strokeWidth={2.2} />}
      {cfg.icon === 'pause' && <Pause className="h-3 w-3 shrink-0" strokeWidth={2.2} />}
      <span>{cfg.label}</span>
    </span>
  );
}
