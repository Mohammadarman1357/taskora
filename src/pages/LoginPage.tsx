import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { extractErrorMessage } from '../services/api';
import { isFirebaseWebConfigured } from '../services/firebase';
import { showSuccessToast } from '../utils/confirm';
import { getDashboardHomeForRole } from '../utils/format';

interface LoginForm {
  email: string;
  password: string;
}

interface AdminClaimForm {
  name: string;
  email: string;
  password: string;
}

export function LoginPage() {
  const { user, loading, config, login, loginWithGoogle, bootstrapAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [showAdminClaim, setShowAdminClaim] = useState(false);
  const [adminError, setAdminError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>();

  const {
    register: registerAdmin,
    handleSubmit: handleAdminSubmit,
    formState: { errors: adminErrors, isSubmitting: adminSubmitting },
  } = useForm<AdminClaimForm>({
    defaultValues: {
      name: 'Taskora Administrator',
      email: 'admin@taskora.app',
      password: '',
    },
  });

  if (!loading && user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from || getDashboardHomeForRole(user.role)} replace />;
  }

  const onSubmit = async (values: LoginForm) => {
    setServerError('');
    try {
      const signedIn = await login(values.email, values.password);
      await showSuccessToast(`Welcome back, ${signedIn.name}`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || getDashboardHomeForRole(signedIn.role), { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Invalid email or password.'));
    }
  };

  const handleGoogle = async () => {
    setServerError('');
    if (!isFirebaseWebConfigured()) {
      setServerError(
        'Google Sign-In is not configured in this environment yet. Add VITE_FIREBASE_* keys or sign in with email and password.'
      );
      return;
    }
    setGoogleBusy(true);
    try {
      const { user: signedIn, isNew } = await loginWithGoogle('worker');
      await showSuccessToast(
        isNew ? `Account created (+${signedIn.coins} coins)` : `Welcome back, ${signedIn.name}`
      );
      navigate(getDashboardHomeForRole(signedIn.role), { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Google Sign-In could not be completed.'));
    } finally {
      setGoogleBusy(false);
    }
  };

  const onClaimAdmin = async (values: AdminClaimForm) => {
    setAdminError('');
    try {
      const adminUser = await bootstrapAdmin(values);
      await showSuccessToast('Administrator account claimed', 'Setup lock is now active.');
      navigate(getDashboardHomeForRole(adminUser.role), { replace: true });
    } catch (err) {
      setAdminError(extractErrorMessage(err, 'Could not initialize administrator account.'));
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
          <div className="space-y-2">
            <Link to="/" className="inline-block mb-1">
              <BrandLogo />
            </Link>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Sign in to Taskora
            </h1>
            <p className="text-sm text-slate-600">
              Access your Worker, Buyer, or Admin workspace.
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
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address',
                  },
                })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
              />
              {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register('password', { required: 'Password is required' })}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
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
              {errors.password && (
                <p className="text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 rounded-lg bg-indigo-700 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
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
            <span>Continue with Google</span>
          </button>

          <p className="text-center text-sm text-slate-600">
            New to Taskora?{' '}
            <Link to="/register" className="font-medium text-indigo-700 hover:text-indigo-800">
              Create an account
            </Link>
          </p>
        </div>

        {/* First-run Admin Setup (only shown when no admin exists & ADMIN_PASSWORD is not configured) */}
        {config?.adminBootstrapAvailable && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Shield className="h-4 w-4 text-indigo-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">First-run Admin Setup</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    No administrator password is set yet. Claim the one-time admin account or set{' '}
                    <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                      ADMIN_PASSWORD
                    </code>{' '}
                    in server secrets.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminClaim((v) => !v)}
                className="text-xs font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAdminClaim ? 'Hide' : 'Claim'}
              </button>
            </div>

            {showAdminClaim && (
              <form
                onSubmit={handleAdminSubmit(onClaimAdmin)}
                className="space-y-3 pt-3 border-t border-slate-100"
                noValidate
              >
                {adminError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
                    {adminError}
                  </p>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Admin Name
                  </label>
                  <input
                    type="text"
                    {...registerAdmin('name', { required: 'Name is required', minLength: 2 })}
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Admin Email
                  </label>
                  <input
                    type="email"
                    {...registerAdmin('email', { required: 'Email is required' })}
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  {adminErrors.email && (
                    <p className="text-xs text-rose-600 mt-1">{adminErrors.email.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Choose Strong Password
                  </label>
                  <input
                    type="password"
                    placeholder="Min 8 chars, upper, lower & number"
                    {...registerAdmin('password', {
                      required: 'Password is required',
                      minLength: { value: 8, message: 'At least 8 characters' },
                    })}
                    className="w-full h-9 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  {adminErrors.password && (
                    <p className="text-xs text-rose-600 mt-1">{adminErrors.password.message}</p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={adminSubmitting}
                  className="w-full h-9 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {adminSubmitting ? 'Creating admin...' : 'Initialize & Sign In as Admin'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
