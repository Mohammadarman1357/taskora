import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton, TableSkeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { PaymentMethod, Withdrawal } from '../../types';
import { confirmAction, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate, formatUsd } from '../../utils/format';

interface WithdrawalsResponse {
  items: Withdrawal[];
  availableCoins: number;
  reservedCoins: number;
  maxWithdrawableUsd: number;
  coinsPerUsd: number;
  minWithdrawalCoins: number;
}

interface WithdrawalForm {
  withdrawal_coin: number;
  payment_system: PaymentMethod;
  account_number: string;
}

const METHODS: PaymentMethod[] = ['Stripe', 'Bkash', 'Rocket', 'Nagad', 'Other'];

export function Withdrawals() {
  const { updateLocalCoins, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['worker-withdrawals'],
    queryFn: async () => (await api.get<WithdrawalsResponse>('/worker/withdrawals')).data,
  });

  const availableCoins = data?.availableCoins ?? 0;
  const reservedCoins = data?.reservedCoins ?? 0;
  const coinsPerUsd = data?.coinsPerUsd ?? 20;
  const minCoins = data?.minWithdrawalCoins ?? 200;
  const canWithdraw = availableCoins >= minCoins;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<WithdrawalForm>({
    defaultValues: {
      withdrawal_coin: 200,
      payment_system: 'Stripe',
      account_number: '',
    },
  });

  const watchedCoins = Number(watch('withdrawal_coin') || 0);
  const calculatedUsd =
    Number.isFinite(watchedCoins) && watchedCoins > 0
      ? Math.round((watchedCoins / coinsPerUsd) * 100) / 100
      : 0;

  const onSubmit = async (values: WithdrawalForm) => {
    setFormError('');
    const coins = Math.floor(Number(values.withdrawal_coin));
    const usd = Math.round((coins / coinsPerUsd) * 100) / 100;

    const ok = await confirmAction({
      title: 'Confirm withdrawal request',
      text: `Reserve ${formatCoins(coins)} coins (${formatUsd(usd)}) for payout via ${values.payment_system} to ${values.account_number}?`,
      confirmText: 'Submit request',
    });
    if (!ok) return;

    try {
      const res = await api.post<{
        withdrawal: Withdrawal;
        updatedCoins: number;
        updatedReserved: number;
      }>('/worker/withdrawals', {
        withdrawal_coin: coins,
        payment_system: values.payment_system,
        account_number: values.account_number,
      });

      updateLocalCoins(res.data.updatedCoins, res.data.updatedReserved);
      reset({ withdrawal_coin: 200, payment_system: values.payment_system, account_number: '' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['worker-withdrawals'] }),
        refreshUser(),
      ]);
      await showSuccessToast(
        'Withdrawal requested',
        `${formatCoins(coins)} coins reserved pending admin payout approval.`
      );
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Unable to submit withdrawal request.'));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Withdrawals
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Fixed conversion: <span className="font-mono font-medium">20 coins = $1.00 USD</span>.
          Minimum payout is <span className="font-mono font-medium">200 coins ($10.00)</span>.
        </p>
      </div>

      {/* Balance KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Current Available Balance</p>
          {isLoading ? (
            <Skeleton className="h-8 w-24 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(availableCoins)}{' '}
              <span className="text-base font-normal text-slate-500">coins</span>
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Ready to request for payout</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Maximum Withdrawable Amount</p>
          {isLoading ? (
            <Skeleton className="h-8 w-24 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatUsd(data?.maxWithdrawableUsd ?? 0)}
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Calculated at 20 coins per $1.00</p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Reserved in Pending Requests</p>
          {isLoading ? (
            <Skeleton className="h-8 w-20 mt-2" />
          ) : (
            <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {formatCoins(reservedCoins)}{' '}
              <span className="text-base font-normal text-slate-500">coins</span>
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Held until administrator payout</p>
        </div>
      </div>

      {/* Form + History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Request Withdrawal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Requested coins are atomically reserved to prevent double spending.
            </p>
          </div>

          {!isLoading && !canWithdraw && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Insufficient coins to withdraw. You need at least{' '}
              <span className="font-mono font-semibold">{minCoins} coins ($10.00)</span>. Earn{' '}
              <span className="font-mono font-semibold">{minCoins - availableCoins}</span> more{' '}
              {minCoins - availableCoins === 1 ? 'coin' : 'coins'} to unlock payouts.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="w-coins" className="block text-sm font-medium text-slate-800">
                Coins to Withdraw
              </label>
              <input
                id="w-coins"
                type="number"
                step={1}
                min={minCoins}
                max={Math.max(minCoins, availableCoins)}
                disabled={!canWithdraw}
                {...register('withdrawal_coin', {
                  required: 'Enter the number of coins to withdraw',
                  valueAsNumber: true,
                  min: { value: minCoins, message: `Minimum withdrawal is ${minCoins} coins` },
                  max: {
                    value: availableCoins,
                    message: `Cannot exceed your available balance (${availableCoins} coins)`,
                  },
                  validate: (v) => Number.isInteger(v) || 'Enter a whole number of coins',
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              {errors.withdrawal_coin && (
                <p className="text-xs text-rose-600">{errors.withdrawal_coin.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="w-amount" className="block text-sm font-medium text-slate-800">
                Withdrawal Amount (USD)
              </label>
              <input
                id="w-amount"
                type="text"
                readOnly
                value={formatUsd(calculatedUsd)}
                className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-mono font-semibold tabular-nums text-slate-800 cursor-default"
              />
              <p className="text-xs text-slate-500">
                Automatically verified on the server (20 coins = $1.00).
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="w-method" className="block text-sm font-medium text-slate-800">
                Payment Method
              </label>
              <select
                id="w-method"
                disabled={!canWithdraw}
                {...register('payment_system', { required: true })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100 focus:border-indigo-600"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="w-account" className="block text-sm font-medium text-slate-800">
                Account Number / Payout ID
              </label>
              <input
                id="w-account"
                type="text"
                disabled={!canWithdraw}
                placeholder="e.g. 01700-000000 or Stripe account email"
                {...register('account_number', {
                  required: 'Account number is required',
                  minLength: { value: 4, message: 'Enter at least 4 characters' },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              {errors.account_number && (
                <p className="text-xs text-rose-600">{errors.account_number.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!canWithdraw || isSubmitting}
              className="w-full h-10 rounded-lg bg-indigo-700 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? 'Submitting...' : 'Submit Withdrawal Request'}</span>
            </button>
          </form>
        </section>

        {/* Withdrawal History */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Withdrawal History
            </h2>
          </div>

          {isLoading ? (
            <TableSkeleton rows={4} cols={5} />
          ) : isError ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-rose-700">
                {extractErrorMessage(error, 'Failed to load withdrawal history.')}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No withdrawal requests yet"
              description="Once you earn 200 or more coins and submit a payout request, it will be tracked here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4 text-right">Coins</th>
                    <th className="py-3 px-4 text-right">USD</th>
                    <th className="py-3 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {data.items.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDate(w.withdraw_date)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {w.payment_system}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 max-w-[140px] truncate">
                        {w.account_number}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {formatCoins(w.withdrawal_coin)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatUsd(w.withdrawal_amount)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <StatusBadge status={w.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
