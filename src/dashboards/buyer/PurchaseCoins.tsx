import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Info, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { CoinPackage } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatUsd } from '../../utils/format';

const FALLBACK_PACKAGES: CoinPackage[] = [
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

export function PurchaseCoins() {
  const { user, config, updateLocalCoins, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const stripeConfigured = Boolean(config?.stripeConfigured);
  const packages = config?.coinPackages?.length ? config.coinPackages : FALLBACK_PACKAGES;
  const cancelled = searchParams.get('checkout') === 'cancelled';

  const handleSelectPackage = async (pkg: CoinPackage) => {
    setBusyId(pkg.id);
    try {
      const { data } = await api.post<{
        mode: 'stripe' | 'demo';
        checkoutUrl?: string;
        message?: string;
      }>('/buyer/payments/create-checkout', { packageId: pkg.id });

      if (data.mode === 'stripe' && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      // Clearly labeled Demo Payment Mode (only active when STRIPE_SECRET_KEY is unset)
      const confirmed = await confirmAction({
        title: `Demo Checkout — ${formatCoins(pkg.coins)} Coins`,
        text: `DEMO PAYMENT MODE (no real card charge). Stripe keys are not set in this environment. Proceed to credit ${formatCoins(pkg.coins)} test coins and log a demo receipt for ${formatUsd(pkg.priceUsd)}?`,
        confirmText: 'Complete Demo Purchase',
      });
      if (!confirmed) return;

      const idempotencyKey = `${pkg.id}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await api.post<{ updatedCoins: number; message: string }>(
        '/buyer/payments/demo-complete',
        { packageId: pkg.id, idempotencyKey }
      );

      updateLocalCoins(res.data.updatedCoins);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-payments'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-stats'] }),
        refreshUser(),
      ]);
      await showSuccessToast(
        'Demo coins credited',
        `+${formatCoins(pkg.coins)} test coins added (labeled Demo Mode in payment history).`
      );
    } catch (err) {
      await showErrorAlert('Checkout error', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Purchase Coins
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Current balance:{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatCoins(user?.coins ?? 0)} coins
            </span>
          </p>
        </div>
        <Link
          to="/dashboard/buyer/payments"
          className="text-sm font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap shrink-0"
        >
          View payment history &rarr;
        </Link>
      </div>

      {cancelled && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Stripe checkout was cancelled. No charges were made and no coins were added.
        </div>
      )}

      {!stripeConfigured && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 flex items-start gap-3">
          <Info className="h-4 w-4 text-indigo-700 mt-0.5 shrink-0" />
          <div className="text-sm text-slate-800 space-y-1">
            <p className="font-semibold text-slate-900">
              Demo Payment Mode active (development preview)
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              No real payment is processed because{' '}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-indigo-100">
                STRIPE_SECRET_KEY
              </code>{' '}
              and{' '}
              <code className="font-mono bg-white px-1 py-0.5 rounded border border-indigo-100">
                STRIPE_WEBHOOK_SECRET
              </code>{' '}
              are not configured yet. Purchases are recorded idempotently as{' '}
              <span className="font-medium">Demo Mode</span>. Configure Stripe test keys to enable
              real Stripe Checkout and signed webhook verification.
            </p>
          </div>
        </div>
      )}

      {/* 4 Pricing Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {packages.map((pkg) => {
          const isBusy = busyId === pkg.id;
          return (
            <div
              key={pkg.id}
              className={`flex flex-col justify-between rounded-xl border bg-white p-6 transition-colors ${
                pkg.featured ? 'border-indigo-700 ring-1 ring-indigo-700/15' : 'border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      {pkg.label}
                    </h2>
                    {pkg.featured && (
                      <span className="text-xs font-medium text-indigo-700">Best value</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{pkg.audience}</p>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {formatCoins(pkg.coins)}
                    <span className="ml-1.5 text-sm font-normal text-slate-500">coins</span>
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
                    <span className="font-mono font-semibold text-slate-900">
                      {formatUsd(pkg.priceUsd)}
                    </span>{' '}
                    one-time · <span className="font-mono text-xs">{pkg.costPerCoin}/coin</span>
                  </p>
                </div>

                <dl className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <dt>20-coin tasks funded</dt>
                    <dd className="font-mono font-medium text-slate-900 tabular-nums">
                      {Math.floor(pkg.coins / 20) || '<1'} slots
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Unused slot refund</dt>
                    <dd className="font-medium text-slate-900">100%</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Coin expiry</dt>
                    <dd className="font-medium text-slate-900">Never</dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => void handleSelectPackage(pkg)}
                className={`mt-6 h-10 w-full rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  pkg.featured
                    ? 'bg-indigo-700 text-white hover:bg-indigo-800'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isBusy
                    ? 'Processing...'
                    : stripeConfigured
                      ? `Buy for ${formatUsd(pkg.priceUsd)}`
                      : `Demo Buy (${formatUsd(pkg.priceUsd)})`}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
