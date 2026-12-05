import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { Skeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { api, extractErrorMessage } from '../../services/api';
import type { Submission, Task } from '../../types';
import { showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate, getDaysRemaining } from '../../utils/format';

interface TaskDetailResponse {
  task: Task;
  existingSubmission: Submission | null;
}

interface SubmissionForm {
  submission_details: string;
}

export function TaskDetails() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['worker-task-detail', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<TaskDetailResponse>(`/worker/tasks/${id}`)).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmissionForm>();

  const onSubmit = async (values: SubmissionForm) => {
    if (!id) return;
    setSubmitError('');
    try {
      await api.post('/worker/submissions', {
        task_id: id,
        submission_details: values.submission_details,
      });
      reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['worker-task-detail', id] }),
        queryClient.invalidateQueries({ queryKey: ['worker-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['worker-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['worker-submissions'] }),
      ]);
      await showSuccessToast('Submission sent', 'The buyer has been notified to review your work.');
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Failed to submit work.'));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-8 h-96" />
          <Skeleton className="lg:col-span-4 h-72" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <p className="text-sm text-rose-700">
          {extractErrorMessage(error, 'Task could not be found.')}
        </p>
        <Link
          to="/dashboard/worker/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:text-indigo-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Task List</span>
        </Link>
      </div>
    );
  }

  const { task, existingSubmission } = data;
  const daysLeft = getDaysRemaining(task.completion_date);
  const isExpired = daysLeft < 0;
  const isFull = task.required_workers <= 0 || task.status !== 'active';
  const canSubmit = !existingSubmission && !isExpired && !isFull;

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard/worker/tasks"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Task List</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Full Brief & Image */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="aspect-[16/9] max-h-80 w-full bg-slate-100 border-b border-slate-200 overflow-hidden">
              <SafeImage
                src={task.task_image_url}
                alt={task.task_title}
                fallbackLabel={task.category}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs text-slate-500">
                  {task.category} <span aria-hidden="true">·</span> Posted{' '}
                  {formatDate(task.createdAt)}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  {task.task_title}
                </h1>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-200">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Task Description
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
                  {task.task_detail}
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-200">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Submission Instructions
                </h2>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {task.submission_info}
                </div>
              </div>
            </div>
          </div>

          {/* Submission Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {existingSubmission ? 'Your Submission' : 'Submit Completed Work'}
            </h2>

            {existingSubmission ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs text-slate-500">
                    Submitted on {formatDate(existingSubmission.submission_date)}
                  </span>
                  <StatusBadge status={existingSubmission.status} />
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 border border-slate-200 rounded-lg p-4">
                  {existingSubmission.submission_details}
                </p>
                <p className="text-xs text-slate-500">
                  One submission per worker is allowed for each task. Check{' '}
                  <Link
                    to="/dashboard/worker/submissions"
                    className="font-medium text-indigo-700 hover:underline"
                  >
                    My Submissions
                  </Link>{' '}
                  for live review updates.
                </p>
              </div>
            ) : !canSubmit ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                {isExpired
                  ? 'This task deadline has passed and is no longer accepting submissions.'
                  : 'All funded worker slots for this task have been filled.'}
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                  >
                    {submitError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="submission-details"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Submission proof / deliverable details
                  </label>
                  <textarea
                    id="submission-details"
                    rows={6}
                    placeholder="Enter your complete notes, verification checklist, links, or deliverable proof as requested in the instructions above..."
                    {...register('submission_details', {
                      required: 'Please provide your submission details',
                      minLength: {
                        value: 10,
                        message: 'Include at least 10 characters of clear proof or notes',
                      },
                    })}
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 leading-relaxed"
                  />
                  {errors.submission_details && (
                    <p className="text-xs text-rose-600">{errors.submission_details.message}</p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500">
                    Submitting notifies <span className="font-medium">{task.buyer_name}</span> for
                    review.
                  </p>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-10 px-5 rounded-lg bg-indigo-700 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{isSubmitting ? 'Submitting...' : 'Submit Task'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right: Structured Summary Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="pb-5 border-b border-slate-200">
            <p className="text-xs font-medium text-slate-500">Reward per approval</p>
            <p className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(task.payable_amount)}{' '}
              <span className="text-base font-normal text-slate-500">coins</span>
            </p>
            <p className="mt-0.5 text-xs font-mono text-slate-500 tabular-nums">
              ${(task.payable_amount / 20).toFixed(2)} USD equivalent
            </p>
          </div>

          <dl className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Status</dt>
              <dd>
                <StatusBadge status={isExpired ? 'paused' : task.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Remaining slots</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {task.required_workers} / {task.original_workers}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Completion deadline</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {formatDate(task.completion_date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Time remaining</dt>
              <dd
                className={`text-xs font-medium tabular-nums ${
                  isExpired ? 'text-rose-700' : daysLeft <= 2 ? 'text-amber-700' : 'text-slate-700'
                }`}
              >
                {isExpired ? 'Expired' : daysLeft === 0 ? 'Due today' : `${daysLeft} days left`}
              </dd>
            </div>
          </dl>

          <div className="pt-5 border-t border-slate-200 space-y-1">
            <p className="text-xs font-medium text-slate-500">Buyer</p>
            <p className="text-sm font-semibold text-slate-900">{task.buyer_name}</p>
            <p className="text-xs text-slate-500 break-all">{task.buyer_email}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
