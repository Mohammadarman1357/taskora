import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton, TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { Submission } from '../../types';
import { formatCoins, formatDate, formatUsd } from '../../utils/format';

interface WorkerStatsResponse {
  totalSubmissions: number;
  pendingSubmissions: number;
  approvedSubmissions: number;
  totalEarnings: number;
  approvedList: Submission[];
}

export function WorkerHome() {
  const { user } = useAuth();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['worker-stats'],
    queryFn: async () => (await api.get<WorkerStatsResponse>('/worker/stats')).data,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your submitted deliverables, pending reviews, and approved coin earnings.
          </p>
        </div>
        <Link
          to="/dashboard/worker/tasks"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Browse tasks</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* KPI Strip — Single-elevation clean border grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Submissions</p>
          {isLoading ? (
            <Skeleton className="h-8 w-20 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.totalSubmissions ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">All statuses combined</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Pending Submissions</p>
          {isLoading ? (
            <Skeleton className="h-8 w-20 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.pendingSubmissions ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Awaiting buyer review</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Earnings (Approved)</p>
          {isLoading ? (
            <Skeleton className="h-8 w-28 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.totalEarnings ?? 0)}{' '}
              <span className="text-base font-normal text-slate-500">coins</span>
            </p>
          )}
          <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
            {formatUsd((data?.totalEarnings ?? 0) / 20)} from approved tasks only
          </p>
        </div>
      </div>

      {/* Approved Submissions Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Approved Submissions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified tasks whose rewards have been credited to your wallet.
            </p>
          </div>
          <Link
            to="/dashboard/worker/submissions"
            className="text-xs font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap shrink-0"
          >
            View all submissions &rarr;
          </Link>
        </div>

        {isLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Failed to load worker statistics.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !data || data.approvedList.length === 0 ? (
          <EmptyState
            title="No approved submissions yet"
            description="Complete an open micro-task from the catalog. Once a buyer approves your deliverable, your payout appears here."
            action={
              <Link
                to="/dashboard/worker/tasks"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors"
              >
                <span>Explore available tasks</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Task Title</th>
                  <th className="py-3 px-4">Buyer Name</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Payable Amount</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {data.approvedList.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-slate-900 max-w-xs truncate">
                      {sub.task_title}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {sub.buyer_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDate(sub.submission_date)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCoins(sub.payable_amount)} coins
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <StatusBadge status={sub.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
