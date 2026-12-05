import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { ImageUploadField } from '../../components/ImageUploadField';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorCode, extractErrorMessage } from '../../services/api';
import { showInsufficientCoinsAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins } from '../../utils/format';

interface AddTaskForm {
  task_title: string;
  category: string;
  task_detail: string;
  required_workers: number;
  payable_amount: number;
  completion_date: string;
  submission_info: string;
}

const TASK_PRESETS = [
  { label: 'UX Testing', url: '/src/assets/images/task_ux_audit_1796488761130.jpg' },
  { label: 'Data & Analytics', url: '/src/assets/images/task_data_label_1796488761927.jpg' },
  { label: 'Content QA', url: '/src/assets/images/task_content_qa_1796488762773.jpg' },
];

const CATEGORIES = ['UX Testing', 'Data Labeling', 'Content QA', 'Research', 'Social', 'General'];

function defaultDeadline(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  return d.toISOString().slice(0, 10);
}

export function AddNewTask() {
  const { user, updateLocalCoins, refreshUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [imageUrl, setImageUrl] = useState(TASK_PRESETS[0].url);
  const [serverError, setServerError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const availableCoins = user?.coins ?? 0;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddTaskForm>({
    defaultValues: {
      task_title: '',
      category: 'UX Testing',
      task_detail: '',
      required_workers: 5,
      payable_amount: 10,
      completion_date: defaultDeadline(),
      submission_info: '',
    },
  });

  const requiredWorkers = Math.max(0, Math.floor(Number(watch('required_workers') || 0)));
  const payableAmount = Math.max(0, Math.floor(Number(watch('payable_amount') || 0)));
  const totalCost = requiredWorkers * payableAmount;
  const insufficient = totalCost > availableCoins;

  const onSubmit = async (values: AddTaskForm) => {
    setServerError('');
    const computedCost = Number(values.required_workers) * Number(values.payable_amount);

    if (computedCost > availableCoins) {
      const goPurchase = await showInsufficientCoinsAlert(computedCost, availableCoins);
      if (goPurchase) navigate('/dashboard/buyer/purchase');
      return;
    }

    try {
      const { data } = await api.post<{ updatedCoins: number; totalCost: number }>('/buyer/tasks', {
        ...values,
        required_workers: Number(values.required_workers),
        payable_amount: Number(values.payable_amount),
        task_image_url: imageUrl.trim(),
      });

      updateLocalCoins(data.updatedCoins);
      reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['public-featured-tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['public-stats'] }),
        refreshUser(),
      ]);
      await showSuccessToast(
        'Task published',
        `${formatCoins(data.totalCost)} coins reserved in escrow.`
      );
      navigate('/dashboard/buyer/tasks');
    } catch (err) {
      if (extractErrorCode(err) === 'INSUFFICIENT_COINS') {
        const goPurchase = await showInsufficientCoinsAlert(computedCost, availableCoins);
        if (goPurchase) navigate('/dashboard/buyer/purchase');
        return;
      }
      setServerError(extractErrorMessage(err, 'Unable to publish task.'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Add New Task
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Publish a structured brief. The total slot budget is reserved atomically from your coin
          balance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          noValidate
        >
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="t-title" className="block text-sm font-medium text-slate-800">
                Task Title
              </label>
              <input
                id="t-title"
                type="text"
                placeholder="e.g. Test signup form accessibility on mobile Safari"
                {...register('task_title', {
                  required: 'Task title is required',
                  minLength: { value: 4, message: 'At least 4 characters' },
                  maxLength: { value: 160, message: 'Max 160 characters' },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              {errors.task_title && (
                <p className="text-xs text-rose-600">{errors.task_title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="t-cat" className="block text-sm font-medium text-slate-800">
                Category
              </label>
              <select
                id="t-cat"
                {...register('category')}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="t-detail" className="block text-sm font-medium text-slate-800">
              Task Description
            </label>
            <textarea
              id="t-detail"
              rows={4}
              placeholder="Explain the goal, exact steps, scope, and quality expectations..."
              {...register('task_detail', {
                required: 'Task description is required',
                minLength: { value: 10, message: 'At least 10 characters' },
              })}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            />
            {errors.task_detail && (
              <p className="text-xs text-rose-600">{errors.task_detail.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="t-workers" className="block text-sm font-medium text-slate-800">
                Required Workers
              </label>
              <input
                id="t-workers"
                type="number"
                min={1}
                max={10000}
                step={1}
                {...register('required_workers', {
                  required: 'Required',
                  valueAsNumber: true,
                  min: { value: 1, message: 'Minimum 1 worker' },
                  validate: (v) => Number.isInteger(v) || 'Whole numbers only',
                })}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-indigo-600"
              />
              {errors.required_workers && (
                <p className="text-xs text-rose-600">{errors.required_workers.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="t-pay" className="block text-sm font-medium text-slate-800">
                Payable Amount (coins)
              </label>
              <input
                id="t-pay"
                type="number"
                min={1}
                max={100000}
                step={1}
                {...register('payable_amount', {
                  required: 'Required',
                  valueAsNumber: true,
                  min: { value: 1, message: 'Minimum 1 coin' },
                  validate: (v) => Number.isInteger(v) || 'Whole numbers only',
                })}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-indigo-600"
              />
              {errors.payable_amount && (
                <p className="text-xs text-rose-600">{errors.payable_amount.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="t-date" className="block text-sm font-medium text-slate-800">
                Completion Date
              </label>
              <input
                id="t-date"
                type="date"
                min={today}
                {...register('completion_date', {
                  required: 'Deadline is required',
                  validate: (v) => v >= today || 'Date must be today or later',
                })}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-indigo-600"
              />
              {errors.completion_date && (
                <p className="text-xs text-rose-600">{errors.completion_date.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="t-sub" className="block text-sm font-medium text-slate-800">
              Submission Instructions
            </label>
            <textarea
              id="t-sub"
              rows={3}
              placeholder="Tell workers exactly what proof to include (e.g., numbered bullets, link, device model, summary)..."
              {...register('submission_info', {
                required: 'Submission instructions are required',
                minLength: { value: 5, message: 'Provide clear instructions' },
              })}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            />
            {errors.submission_info && (
              <p className="text-xs text-rose-600">{errors.submission_info.message}</p>
            )}
          </div>

          <ImageUploadField
            label="Task Cover Image"
            value={imageUrl}
            onChange={setImageUrl}
            presets={TASK_PRESETS}
            placeholder="https://i.ibb.co/task-cover.jpg"
            helperText="Upload via ImgBB, paste a direct URL, or select a curated cover image."
          />

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <Link
              to="/dashboard/buyer/tasks"
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-5 rounded-lg bg-indigo-700 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? 'Publishing...' : 'Publish Task'}</span>
            </button>
          </div>
        </form>

        {/* Escrow Cost Summary */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-semibold text-slate-900">Escrow Summary</h2>

          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Required workers</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {formatCoins(requiredWorkers)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Reward per worker</dt>
              <dd className="font-mono font-medium text-slate-900 tabular-nums">
                {formatCoins(payableAmount)} coins
              </dd>
            </div>
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <dt className="font-medium text-slate-900">Total Cost</dt>
              <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatCoins(totalCost)} coins
              </dd>
            </div>
            <div className="flex items-center justify-between text-xs">
              <dt className="text-slate-500">Your current balance</dt>
              <dd className="font-mono font-medium text-slate-700 tabular-nums">
                {formatCoins(availableCoins)} coins
              </dd>
            </div>
            <div className="flex items-center justify-between text-xs">
              <dt className="text-slate-500">Balance after publishing</dt>
              <dd
                className={`font-mono font-semibold tabular-nums ${
                  insufficient ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {insufficient
                  ? `-${formatCoins(totalCost - availableCoins)} short`
                  : `${formatCoins(availableCoins - totalCost)} coins`}
              </dd>
            </div>
          </dl>

          {insufficient && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2.5">
              <p className="text-xs text-amber-900 leading-relaxed">
                Not enough coins. Please purchase more coins to fund all {requiredWorkers} slots.
              </p>
              <Link
                to="/dashboard/buyer/purchase"
                className="inline-flex w-full justify-center rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
              >
                Purchase Coins
              </Link>
            </div>
          )}

          <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
            Deleting a task later automatically refunds all remaining unfilled worker slots.
          </p>
        </aside>
      </div>
    </div>
  );
}
