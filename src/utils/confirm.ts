import Swal from 'sweetalert2';

const baseClasses = {
  popup: 'taskora-swal',
  title: 'taskora-swal-title',
  htmlContainer: 'taskora-swal-text',
  confirmButton:
    'inline-flex items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors cursor-pointer mx-1.5',
  cancelButton:
    'inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer mx-1.5',
};

export async function confirmAction(options: {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'primary' | 'danger' | 'success';
}): Promise<boolean> {
  const confirmBtnClass =
    options.tone === 'danger'
      ? 'inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 transition-colors cursor-pointer mx-1.5'
      : options.tone === 'success'
        ? 'inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer mx-1.5'
        : baseClasses.confirmButton;

  const result = await Swal.fire({
    title: options.title,
    text: options.text,
    icon: options.tone === 'danger' ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: options.confirmText || 'Confirm',
    cancelButtonText: options.cancelText || 'Cancel',
    reverseButtons: true,
    buttonsStyling: false,
    customClass: {
      ...baseClasses,
      confirmButton: confirmBtnClass,
    },
  });
  return result.isConfirmed;
}

export async function showSuccessToast(title: string, text?: string): Promise<void> {
  await Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'success',
    title,
    text,
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
    customClass: {
      popup: 'taskora-swal !p-3.5 !text-left',
      title: '!text-sm !font-semibold !text-slate-900',
      htmlContainer: '!text-xs !text-slate-600 !m-0 !mt-0.5',
    },
  });
}

export async function showErrorAlert(title: string, text: string): Promise<void> {
  await Swal.fire({
    title,
    text,
    icon: 'error',
    confirmButtonText: 'Close',
    buttonsStyling: false,
    customClass: baseClasses,
  });
}

export async function showInsufficientCoinsAlert(
  requiredCoins: number,
  availableCoins: number
): Promise<boolean> {
  const result = await Swal.fire({
    title: 'Not enough coins',
    text: `Not enough coins. Please purchase more coins. This task requires ${requiredCoins.toLocaleString()} coins, and your current balance is ${availableCoins.toLocaleString()} coins.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Purchase Coins',
    cancelButtonText: 'Stay Here',
    reverseButtons: true,
    buttonsStyling: false,
    customClass: baseClasses,
  });
  return result.isConfirmed;
}
