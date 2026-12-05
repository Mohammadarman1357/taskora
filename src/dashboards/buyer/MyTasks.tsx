import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { Task } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate } from '../../utils/format';

interface EditTaskForm {
  task_title: string;
  task_detail: string;
  submission_info: string;
}

export function MyTasks() {
  const { updateLocalCoins, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Task | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: tasks, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['buyer-tasks'],
    queryFn: async () => (await api.get<{ items: Task[] }>('/buyer/tasks')).data.items,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditTaskForm>();

  const openEdit = (task: Task) => {
    setEditing(task);
    reset({
      task_title: task.task_title,
      task_detail: task.task_detail,
      submission_info: task.submission_info,
    });
  };

  const onSaveEdit = async (values: EditTaskForm) => {
    if (!editing) return;
    try {
      await api.patch(`/buyer/tasks/${editing.id}`, values);
      setEditing(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['public-featured-tasks'] }),
      ]);
      await showSuccessToast('Task updated');
    } catch (err) {
      await showErrorAlert('Update failed', extractErrorMessage(err));
    }
  };

  const handleDelete = async (task: Task) => {
    const refundableSlots = Math.max(
      0,
      Math.min(task.required_workers, task.original_workers - task.approved_count)
    );
    const refundAmount = refundableSlots * task.payable_amount;

    const ok = await confirmAction({
      title: 'Delete this task?',
      text:
        refundAmount > 0
          ? `This deletes "${task.task_title}" and refunds ${formatCoins(refundAmount)} coins (${refundableSlots} unfilled × ${task.payable_amount} coins) back to your balance. Approved worker payments remain settled.`
          : `This permanently deletes "${task.task_title}". All funded slots were already paid out.`,
      confirmText: 'Delete Task',
      tone: 'danger',
    });
    if (!ok) return;

    setDeletingId(task.id);
    try {
      const { data } = await api.delete<{ refundedCoins: number; updatedCoins: number }>(
        `/buyer/tasks/${task.id}`
      );
      updateLocalCoins(data.updatedCoins);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-pending-submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['public-featured-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['public-stats'] }),
        refreshUser(),
      ]);
      await showSuccessToast(
        'Task deleted',
        data.refundedCoins > 0
          ? `${formatCoins(data.refundedCoins)} unused coins refunded.`
          : 'No unfilled slots remained to refund.'
      );
    } catch (err) {
      await showErrorAlert('Delete failed', extractErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            My Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sorted newest first. Deleting a task refunds only remaining unfilled worker slots.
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

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Could not load your tasks.')}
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
            title="You have not created any tasks yet"
            description="Use your starting 50 coins (or purchase a coin pack) to publish your first micro-task."
            action={
              <Link
                to="/dashboard/buyer/add-task"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Task</span>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Task Title</th>
                  <th className="py-3 px-4 text-right">Remaining Slots</th>
                  <th className="py-3 px-4 text-right">Payable Amount</th>
                  <th className="py-3 px-4">Completion Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {tasks.map((task) => (
                  <tr key={task.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{task.task_title}</p>
                      <p className="text-xs text-slate-500">
                        {task.category} · {task.approved_count} approved
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {task.required_workers} / {task.original_workers}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCoins(task.payable_amount)} coins
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDate(task.completion_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === task.id}
                          onClick={() => void handleDelete(task)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                        >
                          {deletingId === task.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal (Title, Description, Submission Instructions) */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Task"
        subtitle="Update wording and instructions. Escrowed slots and reward remain locked."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSaveEdit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Task Title</label>
            <input
              type="text"
              {...register('task_title', {
                required: 'Task title is required',
                minLength: { value: 4, message: 'At least 4 characters' },
              })}
              className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-600"
            />
            {errors.task_title && (
              <p className="text-xs text-rose-600">{errors.task_title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Task Description</label>
            <textarea
              rows={4}
              {...register('task_detail', {
                required: 'Task description is required',
                minLength: { value: 10, message: 'At least 10 characters' },
              })}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:border-indigo-600"
            />
            {errors.task_detail && (
              <p className="text-xs text-rose-600">{errors.task_detail.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">
              Submission Instructions
            </label>
            <textarea
              rows={3}
              {...register('submission_info', {
                required: 'Instructions are required',
                minLength: { value: 5, message: 'At least 5 characters' },
              })}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:border-indigo-600"
            />
            {errors.submission_info && (
              <p className="text-xs text-rose-600">{errors.submission_info.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
