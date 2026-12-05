import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatCoins, getDashboardHomeForRole, getSafeHref } from '../utils/format';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';

export function Navbar() {
  const { user, config, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const githubHref = getSafeHref(
    config?.githubUrl || (import.meta.env.VITE_CLIENT_GITHUB_URL as string | undefined) || '',
    'https://github.com/taskora-platform/taskora-client'
  );

  const dashboardHref = user ? getDashboardHomeForRole(user.role) : '/login';

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <Link to="/" className="whitespace-nowrap shrink-0 focus-visible:outline-2 rounded-md">
          <BrandLogo />
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <Link
            to="/"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Home
          </Link>
          {user ? (
            <Link
              to={dashboardHref}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
          )}
          <a
            href={githubHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Join as Developer</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </a>
        </nav>

        {/* Zone 3: Primary action / authenticated compact account group */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          {user ? (
            <>
              <span className="text-sm font-mono font-medium text-slate-800 tabular-nums whitespace-nowrap shrink-0">
                {formatCoins(user.coins)} coins
              </span>
              <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
              <Link
                to={dashboardHref}
                title={`${user.name} (${user.role})`}
                className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
              >
                <Avatar name={user.name} src={user.photoURL} size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-sm font-medium text-slate-600 hover:text-rose-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden h-11 w-11 inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Home
          </Link>
          {user ? (
            <>
              <Link
                to={dashboardHref}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </Link>
              <div className="px-3 py-2.5 flex items-center justify-between border-y border-slate-100 my-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={user.name} src={user.photoURL} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
                    <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                  </div>
                </div>
                <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatCoins(user.coins)} coins
                </span>
              </div>
              <a
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Join as Developer</span>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </a>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Login
              </Link>
              <a
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Join as Developer</span>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </a>
              <div className="pt-2">
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full text-center rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-800"
                >
                  Register
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}
