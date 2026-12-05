import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { Skeleton } from '../../components/Skeleton';
import { api, extractErrorMessage } from '../../services/api';
import { formatCoins, formatUsd } from '../../utils/format';

interface AdminStats {
  totalWorkers: number;
  totalBuyers: number;
  totalAvailableCoins: number;
  totalPaymentsUsd: number;
  pendingWithdrawals: number;
  activeTasks: number;
  categoryBreakdown: Array<{ category: string; tasks: number; coinsEscrowed: number }>;
  roleDistribution: Array<{ role: string; count: number; coins: number }>;
  submissionBreakdown: Array<{ status: string; count: number }>;
}

const STATUS_COLORS: Record<string, string> = {
  Approved: '#059669',
  Pending: '#D97706',
  Rejected: '#E11D48',
};

export function AdminHome() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get<AdminStats>('/admin/stats')).data,
  });

  if (isError) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <p className="text-sm text-rose-700">
          {extractErrorMessage(error, 'Failed to load platform analytics.')}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time database aggregations across users, circulating coins, tasks, and payouts.
          </p>
        </div>
        {data && data.pendingWithdrawals > 0 && (
          <Link
            to="/dashboard/admin/withdrawals"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Review {data.pendingWithdrawals} pending withdrawal{data.pendingWithdrawals === 1 ? '' : 's'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Workers</p>
          {isLoading ? (
            <Skeleton className="h-8 w-16 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.totalWorkers ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Registered worker accounts</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Buyers</p>
          {isLoading ? (
            <Skeleton className="h-8 w-16 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.totalBuyers ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Active &amp; past task posters</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Available Coins</p>
          {isLoading ? (
            <Skeleton className="h-8 w-24 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(data?.totalAvailableCoins ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
            {formatUsd((data?.totalAvailableCoins ?? 0) / 20)} liability at 20/$1
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Payments</p>
          {isLoading ? (
            <Skeleton className="h-8 w-24 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatUsd(data?.totalPaymentsUsd ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">{data?.activeTasks ?? 0} active tasks live</p>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Escrowed Coins by Task Category
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Remaining funded coins locked inside active unfilled worker slots.
            </p>
          </div>

          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : !data?.categoryBreakdown.length ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No task categories to chart yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.categoryBreakdown}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [`${formatCoins(Number(val ?? 0))} coins`, 'Escrowed']}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="coinsEscrowed" fill="#4338CA" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Submission Outcomes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Count of approved, pending, and rejected worker submissions.
            </p>
          </div>

          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : !data?.submissionBreakdown.length ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No submissions recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.submissionBreakdown}
                  layout="vertical"
                  margin={{ top: 8, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={76}
                    tick={{ fontSize: 12, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [formatCoins(Number(val ?? 0)), 'Submissions']}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={30}>
                    {data.submissionBreakdown.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || '#475569'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
