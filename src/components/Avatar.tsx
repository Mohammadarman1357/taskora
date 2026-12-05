import { useState } from 'react';
import { getAvatarTone, getInitials } from '../utils/format';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
};

export function Avatar({ name, src, size = 'sm', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src && src.trim() && !failed);
  const tone = getAvatarTone(name || 'User');

  if (showImage) {
    return (
      <img
        src={src}
        alt={`${name} profile`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-lg object-cover border border-slate-200 shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={`${SIZE_CLASSES[size]} ${tone} inline-flex items-center justify-center rounded-lg font-display font-semibold tracking-tight shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
