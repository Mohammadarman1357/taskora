import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { Payment } from '../../types';
import { formatCoins, formatDate, formatUsd } from '../../utils/format';

export function PaymentHistory() {
  const { refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const checkoutSuccess = searchParams.get('checkout') === 'success';

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['buyer-payments'],
    queryFn: async () => (await api.get<{ items: Payment[] }>('/buyer/payments')).data.items,
  });

  useEffect(() => {
    if (checkoutSuccess) {
      void refreshUser();
      void refetch();
    }
  }, [checkoutSuccess, refreshUser, refetch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Payment History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verified coin purchase receipts scoped to your buyer account.
          </p>
        </div>
        <Link
          to="/dashboard/buyer/purchase"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
        >
          Purchase Coins
        </Link>
      </div>

      {checkoutSuccess && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Checkout completed. Coins are credited automatically once Stripe delivers the signed
          webhook confirmation. Refresh momentarily if your latest receipt is still syncing.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Failed to load payment history.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState
            title="No payment records yet"
            description="When you purchase a coin package, the transaction receipt and idempotency ID will appear here."
            action={
              <Link
                to="/dashboard/buyer/purchase"
                className="inline-flex items-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
              >
                View Coin Packages
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Transaction ID</th>
                  <th className="py-3 px-4">Coin Package</th>
                  <th className="py-3 px-4 text-right">Coins</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-4">Payment Date</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {data.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 font-mono text-xs text-slate-600 max-w-[200px] truncate">
                      {tx.transaction_id}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {tx.package_label}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      +{formatCoins(tx.coins)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatUsd(tx.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDate(tx.createdAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <StatusBadge status={tx.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
