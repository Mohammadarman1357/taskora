import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, Loader2, Plus, X } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { Skeleton, TableSkeleton } from '../../components/Skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { Submission } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate, formatUsd } from '../../utils/format';

interface BuyerStats {
  totalTasks: number;
  pendingWorkers: number;
  totalPaymentsUsd: number;
  totalCoinsPurchased: number;
  totalCoinsPaidToWorkers: number;
}

export function BuyerHome() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [inspecting, setInspecting] = useState<Submission | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
  } = useQuery({
    queryKey: ['buyer-stats'],
    queryFn: async () => (await api.get<BuyerStats>('/buyer/stats')).data,
  });

  const {
    data: pendingSubs,
    isLoading: pendingLoading,
    isError: pendingError,
    error: pendingErrObj,
    refetch,
  } = useQuery({
    queryKey: ['buyer-pending-submissions'],
    queryFn: async () =>
      (await api.get<{ items: Submission[] }>('/buyer/submissions/pending')).data.items,
  });

  const handleApprove = async (sub: Submission) => {
    const ok = await confirmAction({
      title: 'Approve submission?',
      text: `Credit ${formatCoins(sub.payable_amount)} coins to ${sub.worker_name} for "${sub.task_title}"? This action cannot be undone.`,
      confirmText: 'Approve & Pay',
      tone: 'success',
    });
    if (!ok) return;

    setBusyId(sub.id);
    try {
      await api.patch(`/buyer/submissions/${sub.id}/approve`);
      setInspecting(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-pending-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-tasks'] }),
      ]);
      await showSuccessToast(
        'Submission approved',
        `${formatCoins(sub.payable_amount)} coins credited to ${sub.worker_name}.`
      );
    } catch (err) {
      await showErrorAlert('Approval failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (sub: Submission) => {
    const ok = await confirmAction({
      title: 'Reject submission?',
      text: `Mark ${sub.worker_name}'s submission for "${sub.task_title}" as rejected? The worker will be notified.`,
      confirmText: 'Reject',
      tone: 'danger',
    });
    if (!ok) return;

    setBusyId(sub.id);
    try {
      await api.patch(`/buyer/submissions/${sub.id}/reject`);
      setInspecting(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-pending-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-tasks'] }),
      ]);
      await showSuccessToast('Submission rejected', `${sub.worker_name} has been notified.`);
    } catch (err) {
      await showErrorAlert('Action failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor open worker slots, review incoming deliverables, and track coin spending.
          </p>
        </div>
        <Link
          to="/dashboard/buyer/add-task"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Task</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Tasks Created</p>
          {statsLoading ? (
            <Skeleton className="h-8 w-16 mt-2" />
          ) : statsError ? (
            <p className="mt-2 text-sm text-rose-600">Error</p>
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(stats?.totalTasks ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Active &amp; completed briefs</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Pending Workers</p>
          {statsLoading ? (
            <Skeleton className="h-8 w-16 mt-2" />
          ) : statsError ? (
            <p className="mt-2 text-sm text-rose-600">Error</p>
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(stats?.pendingWorkers ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Remaining unfilled slots</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Payments</p>
          {statsLoading ? (
            <Skeleton className="h-8 w-24 mt-2" />
          ) : statsError ? (
            <p className="mt-2 text-sm text-rose-600">Error</p>
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatUsd(stats?.totalPaymentsUsd ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
            {formatCoins(stats?.totalCoinsPaidToWorkers ?? 0)} coins paid to workers
          </p>
        </div>
      </div>

      {/* Task To Review Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Task To Review</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pending worker submissions awaiting your approval or rejection.
            </p>
          </div>
          {pendingSubs && pendingSubs.length > 0 && (
            <span className="text-xs font-mono font-medium text-amber-800 tabular-nums">
              {pendingSubs.length} pending
            </span>
          )}
        </div>

        {pendingLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : pendingError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(pendingErrObj, 'Failed to load pending submissions.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !pendingSubs || pendingSubs.length === 0 ? (
          <EmptyState
            title="Review queue is clear"
            description="When workers submit proof for your active tasks, their entries will show up here for inspection."
            action={
              <Link
                to="/dashboard/buyer/add-task"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
              >
                <Plus className="h-4 w-4" />
                <span>Publish a task</span>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Worker Name</th>
                  <th className="py-3 px-4">Task Title</th>
                  <th className="py-3 px-4 text-right">Payable Amount</th>
                  <th className="py-3 px-4">Submission</th>
                  <th className="py-3 px-6 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {pendingSubs.map((sub) => {
                  const isBusy = busyId === sub.id;
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{sub.worker_name}</p>
                        <p className="text-xs text-slate-500">{formatDate(sub.submission_date)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-xs truncate">
                        {sub.task_title}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCoins(sub.payable_amount)} coins
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspecting(sub)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View Submission</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApprove(sub)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReject(sub)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Submission Inspection Modal */}
      <Modal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting?.task_title || 'Submission Proof'}
        subtitle={
          inspecting
            ? `By ${inspecting.worker_name} (${inspecting.worker_email}) · ${formatDate(inspecting.submission_date)}`
            : ''
        }
        maxWidthClass="max-w-xl"
      >
        {inspecting && (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Payable upon approval</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCoins(inspecting.payable_amount)} coins
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Worker deliverable notes</p>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {inspecting.submission_details}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                disabled={busyId === inspecting.id}
                onClick={() => void handleReject(inspecting)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busyId === inspecting.id}
                onClick={() => void handleApprove(inspecting)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                Approve &amp; Credit Coins
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
