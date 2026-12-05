import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { SafeImage } from '../../components/SafeImage';
import { CardGridSkeleton } from '../../components/Skeleton';
import { api, extractErrorMessage } from '../../services/api';
import type { PaginatedResponse, Task } from '../../types';
import { formatCoins, formatDate } from '../../utils/format';

type TaskListResponse = PaginatedResponse<Task> & { categories: string[] };

export function TaskList() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('newest');
  const [minReward, setMinReward] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['worker-tasks', debouncedSearch, category, sort, minReward, page],
    queryFn: async () =>
      (
        await api.get<TaskListResponse>('/worker/tasks', {
          params: {
            search: debouncedSearch || undefined,
            category: category !== 'all' ? category : undefined,
            sort,
            minReward: minReward ? Number(minReward) : undefined,
            page,
            limit: 9,
          },
        })
      ).data,
  });

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setCategory('all');
    setSort('newest');
    setMinReward('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Available Tasks
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Showing active, non-expired micro-tasks with remaining funded worker slots.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title, buyer, or keyword..."
            aria-label="Search available tasks"
            className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-indigo-600"
          >
            <option value="all">All categories</option>
            {(data?.categories || []).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <input
            type="number"
            min={0}
            value={minReward}
            onChange={(e) => {
              setMinReward(e.target.value);
              setPage(1);
            }}
            placeholder="Min coins"
            aria-label="Minimum reward in coins"
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 font-mono tabular-nums focus:border-indigo-600"
          />
        </div>

        <div className="lg:col-span-2">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort tasks"
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-indigo-600"
          >
            <option value="newest">Newest first</option>
            <option value="reward_desc">Highest reward</option>
            <option value="reward_asc">Lowest reward</option>
            <option value="deadline_asc">Soonest deadline</option>
          </select>
        </div>
      </div>

      {/* Results count */}
      {!isLoading && data && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            {data.total} open {data.total === 1 ? 'task' : 'tasks'} found
          </span>
          {(debouncedSearch || category !== 'all' || minReward) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-indigo-700 font-medium hover:text-indigo-800 cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : isError ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-rose-700">
            {extractErrorMessage(error, 'Could not load available tasks.')}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl">
          <EmptyState
            title="No matching tasks found"
            description="Try adjusting your search terms or clearing the category and reward filters."
            action={
              (debouncedSearch || category !== 'all' || minReward) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Clear all filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.items.map((task) => (
              <article
                key={task.id}
                className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
              >
                <div className="aspect-[4/3] max-h-44 w-full bg-slate-100 overflow-hidden border-b border-slate-200/70">
                  <SafeImage
                    src={task.task_image_url}
                    alt={task.task_title}
                    fallbackLabel={task.category}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      {task.category} <span aria-hidden="true">·</span> Due{' '}
                      {formatDate(task.completion_date)}
                    </p>
                    <h2 className="font-display text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                      {task.task_title}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {task.buyer_name} <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono tabular-nums">{task.required_workers}</span>{' '}
                      available {task.required_workers === 1 ? 'worker' : 'workers'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                        {formatCoins(task.payable_amount)} coins
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        ${(task.payable_amount / 20).toFixed(2)} USD
                      </p>
                    </div>
                    <Link
                      to={`/dashboard/worker/tasks/${task.id}`}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        task.alreadySubmitted
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-indigo-700 text-white hover:bg-indigo-800'
                      }`}
                    >
                      {task.alreadySubmitted ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Submitted</span>
                        </>
                      ) : (
                        <>
                          <span>View Details</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500 tabular-nums">
                Page {data.page} of {data.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
