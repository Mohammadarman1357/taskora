import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Banknote,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Coins,
  CreditCard,
  FolderKanban,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PlusSquare,
  Receipt,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { BrandLogo } from '../components/BrandLogo';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';
import type { UserRole } from '../types';
import { formatCoins } from '../utils/format';

interface NavItem {
  label: string;
  to: string;
  end?: boolean;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  worker: [
    { label: 'Home', to: '/dashboard/worker', end: true, icon: LayoutDashboard },
    { label: 'Task List', to: '/dashboard/worker/tasks', icon: ListChecks },
    { label: 'My Submissions', to: '/dashboard/worker/submissions', icon: ClipboardCheck },
    { label: 'Withdrawals', to: '/dashboard/worker/withdrawals', icon: Banknote },
  ],
  buyer: [
    { label: 'Home', to: '/dashboard/buyer', end: true, icon: LayoutDashboard },
    { label: 'Add New Task', to: '/dashboard/buyer/add-task', icon: PlusSquare },
    { label: 'My Tasks', to: '/dashboard/buyer/tasks', icon: Briefcase },
    { label: 'Purchase Coins', to: '/dashboard/buyer/purchase', icon: CreditCard },
    { label: 'Payment History', to: '/dashboard/buyer/payments', icon: Receipt },
  ],
  admin: [
    { label: 'Home', to: '/dashboard/admin', end: true, icon: LayoutDashboard },
    { label: 'Manage Users', to: '/dashboard/admin/users', icon: Users },
    { label: 'Manage Tasks', to: '/dashboard/admin/tasks', icon: FolderKanban },
    { label: 'Withdraw Requests', to: '/dashboard/admin/withdrawals', icon: Banknote },
  ],
};

function getPageLabel(pathname: string, navItems: NavItem[]): string {
  if (/^\/dashboard\/worker\/tasks\/[a-fA-F0-9]+$/.test(pathname)) {
    return 'Task Details';
  }
  const exact = navItems.find((item) => item.to === pathname);
  if (exact) return exact.label;
  const prefix = navItems.find((item) => !item.end && pathname.startsWith(item.to));
  return prefix ? prefix.label : 'Overview';
}

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const navItems = ROLE_NAV[user.role];
  const currentLabel = getPageLabel(location.pathname, navItems);
  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      {/* Logo Row */}
      <div
        className={`h-16 flex items-center border-b border-slate-200 px-4 ${
          !isMobile && collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <Link to="/" onClick={() => setMobileOpen(false)} className="min-w-0">
          <BrandLogo compact={!isMobile && collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed on desktop */}
      {!isMobile && collapsed && (
        <div className="flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Role label */}
      {(isMobile || !collapsed) && (
        <div className="px-4 pt-5 pb-2">
          <p className="text-xs font-medium text-slate-500">{roleLabel} Workspace</p>
        </div>
      )}

      {/* Navigation items */}
      <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              title={!isMobile && collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  !isMobile && collapsed ? 'justify-center px-0' : ''
                } ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} />
              {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom links */}
      <div className="border-t border-slate-200 p-3 space-y-1">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          title={!isMobile && collapsed ? 'Public Home' : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap ${
            !isMobile && collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Home className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} />
          {(isMobile || !collapsed) && <span>Public site</span>}
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          title={!isMobile && collapsed ? 'Logout' : undefined}
          className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors whitespace-nowrap cursor-pointer ${
            !isMobile && collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} />
          {(isMobile || !collapsed) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-200 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full border-r border-slate-200 shadow-xl z-10">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Dashboard Header */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Clean Breadcrumb */}
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap shrink-0">
                {roleLabel}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Live Coin Balance */}
            {user.role !== 'admin' && (
              <div
                className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                title={
                  user.reserved_coins > 0
                    ? `${formatCoins(user.coins)} available · ${formatCoins(user.reserved_coins)} reserved for pending withdrawal`
                    : `${formatCoins(user.coins)} available coins`
                }
              >
                <Coins className="h-4 w-4 text-indigo-700 shrink-0" strokeWidth={1.85} />
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCoins(user.coins)}
                </span>
                <span className="hidden sm:inline text-xs text-slate-500">coins</span>
              </div>
            )}

            <NotificationBell />

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200 min-w-0">
              <Avatar name={user.name} src={user.photoURL} size="sm" />
              <div className="text-left leading-tight max-w-[140px]">
                <p className="text-sm font-medium text-slate-900 truncate">{user.name}</p>
                <p className="text-xs text-slate-500">{roleLabel}</p>
              </div>
            </div>
            <div className="sm:hidden">
              <Avatar name={user.name} src={user.photoURL} size="sm" />
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
