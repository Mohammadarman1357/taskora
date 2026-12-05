import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2 } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractErrorMessage } from '../../services/api';
import type { Withdrawal } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate, formatUsd } from '../../utils/format';

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: '', label: 'All' },
];

export function WithdrawRequests() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('pending');
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: items, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-withdrawals', status],
    queryFn: async () =>
      (
        await api.get<{ items: Withdrawal[] }>('/admin/withdrawals', {
          params: { status: status || undefined },
        })
      ).data.items,
  });

  const handleApprove = async (w: Withdrawal) => {
    const ok = await confirmAction({
      title: 'Confirm Payment Success?',
      text: `Mark ${w.worker_name}'s withdrawal of ${formatCoins(w.withdrawal_coin)} coins (${formatUsd(w.withdrawal_amount)}) via ${w.payment_system} (${w.account_number}) as paid? This releases the reserved coin hold and notifies the worker.`,
      confirmText: 'Payment Success',
      tone: 'success',
    });
    if (!ok) return;

    setBusyId(w.id);
    try {
      await api.patch(`/admin/withdrawals/${w.id}/approve`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
      ]);
      await showSuccessToast(
        'Withdrawal approved',
        `${w.worker_name} has been notified of the ${formatUsd(w.withdrawal_amount)} payout.`
      );
    } catch (err) {
      await showErrorAlert('Approval failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Withdrawal Requests
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Process pending worker payout requests atomically. Coins are already reserved on submit.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatus(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                status === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={4} cols={7} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Failed to load withdrawal requests.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !items || items.length === 0 ? (
          <EmptyState
            title={
              status === 'pending' ? 'No pending withdrawal requests' : 'No withdrawal requests'
            }
            description={
              status === 'pending'
                ? 'All submitted worker payout requests have been processed.'
                : 'Worker withdrawal entries will appear here once submitted.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Worker</th>
                  <th className="py-3 px-4 text-right">Coins</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Requested</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {items.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{w.worker_name}</p>
                      <p className="text-xs text-slate-500">{w.worker_email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {formatCoins(w.withdrawal_coin)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatUsd(w.withdrawal_amount)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {w.payment_system}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 max-w-[160px] truncate">
                      {w.account_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDate(w.withdraw_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={w.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {w.status === 'pending' ? (
                        <button
                          type="button"
                          disabled={busyId === w.id}
                          onClick={() => void handleApprove(w)}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === w.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>Payment Success</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Processed</span>
                      )}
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
