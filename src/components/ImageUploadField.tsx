import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Link2, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api, extractErrorMessage } from '../services/api';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  helperText?: string;
  presets?: Array<{ label: string; url: string }>;
  aspect?: 'square' | 'landscape';
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = 'https://i.ibb.co/...',
  helperText,
  presets,
  aspect = 'landscape',
}: ImageUploadFieldProps) {
  const { config } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError('Please select a JPEG, PNG, WebP, or GIF image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setUploadError('Image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    setProgress(20);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      setProgress(55);
      const { data } = await api.post<{ url: string }>(
        '/upload/image',
        {
          imageBase64: base64,
          mimeType: file.type,
          fileName: file.name,
        },
        {
          onUploadProgress: (evt) => {
            if (evt.total) {
              const pct = Math.min(95, Math.round(55 + (evt.loaded / evt.total) * 40));
              setProgress(pct);
            }
          },
        }
      );

      setProgress(100);
      setPreviewFailed(false);
      onChange(data.url);
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Unable to upload image via ImgBB.'));
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 500);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-slate-800">{label}</label>
        <span className="text-xs text-slate-500">
          {config?.imgbbConfigured ? 'ImgBB ready · max 5 MB' : 'Paste URL or configure ImgBB'}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Link2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={value}
            onChange={(e) => {
              setPreviewFailed(false);
              setUploadError('');
              onChange(e.target.value);
            }}
            placeholder={placeholder}
            className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear image URL"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_TYPES.join(',')}
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading {progress}%</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              <span>Upload file</span>
            </>
          )}
        </button>
      </div>

      {uploading && (
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-700 transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}
      {helperText && !uploadError && <p className="text-xs text-slate-500">{helperText}</p>}

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-slate-500">Quick cover:</span>
          {presets.map((p) => (
            <button
              key={p.url}
              type="button"
              onClick={() => {
                setPreviewFailed(false);
                onChange(p.url);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                value === p.url
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      {value && !previewFailed && (
        <div className="pt-1">
          <img
            src={value}
            alt="Upload preview"
            referrerPolicy="no-referrer"
            onError={() => setPreviewFailed(true)}
            className={
              aspect === 'square'
                ? 'h-16 w-16 rounded-lg object-cover border border-slate-200'
                : 'h-32 w-52 rounded-lg object-cover border border-slate-200'
            }
          />
        </div>
      )}
    </div>
  );
}
