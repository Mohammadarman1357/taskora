import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getSafeHref } from '../utils/format';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const { config } = useAuth();
  const year = new Date().getFullYear();

  const githubUrl = getSafeHref(
    config?.githubUrl || '',
    'https://github.com/taskora-platform/taskora-client'
  );
  const linkedinUrl = getSafeHref(config?.linkedinUrl || '', 'https://linkedin.com');
  const facebookUrl = getSafeHref(config?.facebookUrl || '', 'https://facebook.com');

  return (
    <footer className="bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="inline-block">
              <BrandLogo />
            </Link>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              Structured micro-task marketplace connecting independent workers and product teams
              with transparent coin escrow, reviewed deliverables, and reliable payouts.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">Platform</h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/" className="hover:text-slate-900 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <a href="/#how-it-works" className="hover:text-slate-900 transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="/#featured-tasks" className="hover:text-slate-900 transition-colors">
                  Featured Tasks
                </a>
              </li>
              <li>
                <a href="/#top-workers" className="hover:text-slate-900 transition-colors">
                  Top Workers
                </a>
              </li>
              <li>
                <a href="/#faq" className="hover:text-slate-900 transition-colors">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">Account</h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/register?role=worker" className="hover:text-slate-900 transition-colors">
                  Start Earning
                </Link>
              </li>
              <li>
                <Link to="/register?role=buyer" className="hover:text-slate-900 transition-colors">
                  Post a Task
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-slate-900 transition-colors">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">Connect</h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900 transition-colors"
                >
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900 transition-colors"
                >
                  LinkedIn
                </a>
              </li>
              <li>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-900 transition-colors"
                >
                  Facebook
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>&copy; {year} Taskora. All rights reserved.</p>
          <p className="font-mono tabular-nums">Exchange rate: 20 coins = $1.00 USD</p>
        </div>
      </div>
    </footer>
  );
}
