import { useState } from 'react';
import { Layers } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackLabel?: string;
  className?: string;
  containerClassName?: string;
}

export function SafeImage({
  src,
  alt,
  fallbackLabel,
  className = 'h-full w-full object-cover',
  containerClassName = '',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 border border-slate-200/70 ${containerClassName} ${className}`}
      >
        <Layers className="h-6 w-6 text-slate-400 mb-1.5" strokeWidth={1.6} />
        {fallbackLabel && (
          <span className="text-xs font-medium text-slate-500 px-3 text-center line-clamp-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
