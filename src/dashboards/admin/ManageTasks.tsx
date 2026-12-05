import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractErrorMessage } from '../../services/api';
import type { Task } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate } from '../../utils/format';

export function ManageTasks() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const { data: tasks, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-tasks', debouncedSearch],
    queryFn: async () =>
      (
        await api.get<{ items: Task[] }>('/admin/tasks', {
          params: { search: debouncedSearch || undefined },
        })
      ).data.items,
  });

  const handleDelete = async (task: Task) => {
    const refundable =
      Math.max(0, Math.min(task.required_workers, task.original_workers - task.approved_count)) *
      task.payable_amount;

    const ok = await confirmAction({
      title: 'Remove platform task?',
      text: `Delete "${task.task_title}" by ${task.buyer_name}?${
        refundable > 0
          ? ` ${formatCoins(refundable)} unused escrowed coins will be refunded to the buyer and they will be notified.`
          : ' The buyer will be notified.'
      }`,
      confirmText: 'Remove Task',
      tone: 'danger',
    });
    if (!ok) return;

    setBusyId(task.id);
    try {
      const { data } = await api.delete<{ refundedCoins: number }>(`/admin/tasks/${task.id}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['public-featured-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['public-stats'] }),
      ]);
      await showSuccessToast(
        'Task removed',
        data.refundedCoins > 0
          ? `${formatCoins(data.refundedCoins)} unused coins refunded to buyer.`
          : undefined
      );
    } catch (err) {
      await showErrorAlert('Removal failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Manage Tasks
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect all platform tasks and remove inappropriate or policy-violating listings.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title, buyer name, or email..."
            className="w-full h-10 rounded-lg border border-slate-300 pl-9 pr-3 text-sm focus:border-indigo-600"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Unable to load platform tasks.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !tasks || tasks.length === 0 ? (
          <EmptyState
            title="No tasks found"
            description="No tasks match your current query or none have been published yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Task Title</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4 text-right">Reward</th>
                  <th className="py-3 px-4 text-right">Required Workers</th>
                  <th className="py-3 px-4">Completion Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {tasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{task.task_title}</p>
                      <p className="text-xs text-slate-500">{task.category}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-slate-900">{task.buyer_name}</p>
                      <p className="text-xs text-slate-500">{task.buyer_email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCoins(task.payable_amount)} coins
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {task.required_workers} / {task.original_workers}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(task.completion_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === task.id}
                        onClick={() => void handleDelete(task)}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        {busyId === task.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Delete</span>
                      </button>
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
