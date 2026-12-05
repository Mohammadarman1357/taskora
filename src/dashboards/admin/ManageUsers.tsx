import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search, Trash2 } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/Skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import type { User, UserRole } from '../../types';
import { confirmAction, showErrorAlert, showSuccessToast } from '../../utils/confirm';
import { formatCoins, formatDate } from '../../utils/format';

export function ManageUsers() {
  const { user: currentUser, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const { data: users, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-users', debouncedSearch, roleFilter],
    queryFn: async () =>
      (
        await api.get<{ items: User[] }>('/admin/users', {
          params: {
            search: debouncedSearch || undefined,
            role: roleFilter || undefined,
          },
        })
      ).data.items,
  });

  const adminCount = (users || []).filter((u) => u.role === 'admin').length;

  const handleRoleChange = async (target: User, nextRole: UserRole) => {
    if (target.role === nextRole) return;
    const ok = await confirmAction({
      title: 'Change user role?',
      text: `Change ${target.name} (${target.email}) from ${target.role} to ${nextRole}?`,
      confirmText: 'Update Role',
    });
    if (!ok) return;

    setBusyId(target.id);
    try {
      await api.patch(`/admin/users/${target.id}/role`, { role: nextRole });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['public-top-workers'] }),
      ]);
      if (target.id === currentUser?.id) {
        await refreshUser();
      }
      await showSuccessToast('Role updated', `${target.name} is now a ${nextRole}.`);
    } catch (err) {
      await showErrorAlert('Role update failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (target: User) => {
    const ok = await confirmAction({
      title: 'Delete user account?',
      text: `Permanently remove ${target.name} (${target.email})? This cannot be undone.`,
      confirmText: 'Delete User',
      tone: 'danger',
    });
    if (!ok) return;

    setBusyId(target.id);
    try {
      await api.delete(`/admin/users/${target.id}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
        queryClient.invalidateQueries({ queryKey: ['public-top-workers'] }),
        queryClient.invalidateQueries({ queryKey: ['public-stats'] }),
      ]);
      await showSuccessToast('User deleted');
    } catch (err) {
      await showErrorAlert('Delete failed', extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Manage Users
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update user roles or remove accounts. The last remaining administrator is protected from
          demotion or deletion.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by display name or email..."
            className="w-full h-10 rounded-lg border border-slate-300 pl-9 pr-3 text-sm focus:border-indigo-600"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-44 focus:border-indigo-600"
        >
          <option value="">All roles</option>
          <option value="worker">Workers</option>
          <option value="buyer">Buyers</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : isError ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-700">
              {extractErrorMessage(error, 'Unable to load users.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : !users || users.length === 0 ? (
          <EmptyState
            title="No users match your filter"
            description="Try clearing your search input or role filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Coins</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isLastAdmin = u.role === 'admin' && !roleFilter && !debouncedSearch && adminCount <= 1;
                  const isBusy = busyId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={u.name} src={u.photoURL} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-xs font-normal text-slate-500">
                                  (you)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={isBusy || isLastAdmin}
                          onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                          className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-600 cursor-pointer"
                        >
                          <option value="worker">Worker</option>
                          <option value="buyer">Buyer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCoins(u.coins)}
                        {u.reserved_coins > 0 && (
                          <span className="block text-[11px] text-slate-500">
                            +{formatCoins(u.reserved_coins)} held
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy || isSelf || isLastAdmin}
                          title={
                            isSelf
                              ? 'Cannot delete your own active admin account'
                              : isLastAdmin
                                ? 'Cannot delete the last admin account'
                                : 'Delete user'
                          }
                          onClick={() => void handleDelete(u)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
