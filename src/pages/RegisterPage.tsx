import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ImageUploadField } from '../components/ImageUploadField';
import { useAuth } from '../contexts/AuthContext';
import { extractErrorMessage } from '../services/api';
import { isFirebaseWebConfigured } from '../services/firebase';
import { showSuccessToast } from '../utils/confirm';
import { getDashboardHomeForRole } from '../utils/format';

interface RegisterForm {
  name: string;
  email: string;
  password: string;
  role: 'worker' | 'buyer';
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'buyer' ? 'buyer' : 'worker';

  const { user, loading, register: registerAccount, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [photoURL, setPhotoURL] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: initialRole,
    },
  });

  const selectedRole = watch('role');
  const passwordValue = watch('password') || '';

  if (!loading && user) {
    return <Navigate to={getDashboardHomeForRole(user.role)} replace />;
  }

  const passwordChecks = [
    { label: '8+ chars', ok: passwordValue.length >= 8 },
    { label: 'Uppercase', ok: /[A-Z]/.test(passwordValue) },
    { label: 'Lowercase', ok: /[a-z]/.test(passwordValue) },
    { label: 'Number', ok: /[0-9]/.test(passwordValue) },
  ];

  const onSubmit = async (values: RegisterForm) => {
    setServerError('');
    try {
      const created = await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        photoURL: photoURL.trim(),
        role: values.role,
      });
      await showSuccessToast(
        'Account created',
        `${created.coins} starting coins credited to your ${created.role} wallet.`
      );
      navigate(getDashboardHomeForRole(created.role), { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Could not create your account.'));
    }
  };

  const handleGoogle = async () => {
    setServerError('');
    if (!isFirebaseWebConfigured()) {
      setServerError(
        'Google Sign-In is not configured in this environment yet. Register with email and password or add VITE_FIREBASE_* keys.'
      );
      return;
    }
    setGoogleBusy(true);
    try {
      const { user: signedIn, isNew } = await loginWithGoogle(selectedRole);
      await showSuccessToast(
        isNew
          ? `Registered as ${signedIn.role} (+${signedIn.coins} coins)`
          : `Welcome back, ${signedIn.name}`
      );
      navigate(getDashboardHomeForRole(signedIn.role), { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Google Sign-In failed.'));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
        <div className="space-y-2">
          <Link to="/" className="inline-block mb-1">
            <BrandLogo />
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Create your account
          </h1>
          <p className="text-sm text-slate-600">
            Choose your workspace role. Starting coins are awarded once on registration.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Role selector */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-slate-800">Account role</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setValue('role', 'worker')}
                className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  selectedRole === 'worker'
                    ? 'border-indigo-700 bg-indigo-50/60'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p className="font-display text-sm font-semibold text-slate-900">Worker</p>
                <p className="text-xs text-slate-600 mt-0.5">Complete tasks &amp; withdraw</p>
                <p className="text-xs font-mono font-medium text-indigo-700 mt-2 tabular-nums">
                  +10 starting coins
                </p>
              </button>

              <button
                type="button"
                onClick={() => setValue('role', 'buyer')}
                className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  selectedRole === 'buyer'
                    ? 'border-indigo-700 bg-indigo-50/60'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p className="font-display text-sm font-semibold text-slate-900">Buyer</p>
                <p className="text-xs text-slate-600 mt-0.5">Publish briefs &amp; review</p>
                <p className="text-xs font-mono font-medium text-indigo-700 mt-2 tabular-nums">
                  +50 starting coins
                </p>
              </button>
            </div>
            <input type="hidden" {...register('role')} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-sm font-medium text-slate-800">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                placeholder="Amira Patel"
                {...register('name', {
                  required: 'Full name is required',
                  minLength: { value: 2, message: 'At least 2 characters' },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-800">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="amira@example.com"
                {...register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address',
                  },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
            </div>
          </div>

          <ImageUploadField
            label="Profile picture (optional)"
            value={photoURL}
            onChange={setPhotoURL}
            aspect="square"
            placeholder="https://i.ibb.co/your-avatar.jpg"
            helperText="Leave empty to use a clean monogram avatar."
          />

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-800">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a strong password"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 8, message: 'Minimum 8 characters required' },
                  validate: {
                    upper: (v) => /[A-Z]/.test(v) || 'Include at least one uppercase letter',
                    lower: (v) => /[a-z]/.test(v) || 'Include at least one lowercase letter',
                    num: (v) => /[0-9]/.test(v) || 'Include at least one number',
                  },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
              {passwordChecks.map((chk) => (
                <span
                  key={chk.label}
                  className={chk.ok ? 'text-emerald-700 font-medium' : 'text-slate-400'}
                >
                  {chk.ok ? '✓' : '·'} {chk.label}
                </span>
              ))}
            </div>
            {errors.password && <p className="text-xs text-rose-600">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-lg bg-indigo-700 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isSubmitting
                ? 'Creating account...'
                : `Register as ${selectedRole === 'buyer' ? 'Buyer' : 'Worker'}`}
            </span>
          </button>
        </form>

        <div className="relative flex items-center py-0.5">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-xs text-slate-500">or</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        <button
          type="button"
          onClick={() => void handleGoogle()}
          disabled={googleBusy}
          className="w-full h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          {googleBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
          )}
          <span>Continue with Google ({selectedRole === 'buyer' ? 'Buyer' : 'Worker'})</span>
        </button>

        <p className="text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-700 hover:text-indigo-800">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
