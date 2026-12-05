import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import type { Swiper as SwiperInstance } from 'swiper';
import { Autoplay, EffectFade, Keyboard } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Avatar } from '../components/Avatar';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton, Skeleton } from '../components/Skeleton';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { PublicStats, Task, TopWorker } from '../types';
import { formatCoins, formatDate, getDashboardHomeForRole } from '../utils/format';

const HERO_SLIDES = [
  {
    kicker: 'For independent contributors',
    headline: 'Complete focused micro-tasks. Earn predictable payouts.',
    description:
      'Pick from reviewed UX audits, ticket labeling, content checks, and research briefs. Every task reward is funded in escrow before you begin.',
    image: '/src/assets/images/hero_workspace_earn_1796488758191.jpg',
    imageAlt: 'Sunlit minimalist workspace desk with a laptop and notebook',
    primaryLabel: 'Start Earning',
    primaryTo: '/register?role=worker',
    secondaryLabel: 'Post a Task',
    secondaryTo: '/register?role=buyer',
  },
  {
    kicker: 'For product & operations teams',
    headline: 'Distribute structured quality checks at scale.',
    description:
      'Publish a brief in minutes, fund exact worker slots with coins, review every submission side-by-side, and pay only for approved deliverables.',
    image: '/src/assets/images/hero_team_review_1796488760234.jpg',
    imageAlt: 'Two product specialists reviewing interface layouts on a studio monitor',
    primaryLabel: 'Start Earning',
    primaryTo: '/register?role=worker',
    secondaryLabel: 'Post a Task',
    secondaryTo: '/register?role=buyer',
  },
  {
    kicker: 'Transparent coin ledger',
    headline: 'Clear math from submission to withdrawal.',
    description:
      'Twenty coins equal one US dollar with zero hidden conversion spreads. Request payouts once your balance reaches 200 coins via Stripe, Bkash, Rocket, or Nagad.',
    image: '/src/assets/images/hero_global_payout_1796488760677.jpg',
    imageAlt: 'Independent specialist working on a silver laptop inside a bright studio',
    primaryLabel: 'Start Earning',
    primaryTo: '/register?role=worker',
    secondaryLabel: 'Post a Task',
    secondaryTo: '/register?role=buyer',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Discover Tasks',
    detail:
      'Browse active micro-tasks with open worker slots, clear deadlines, exact coin rewards, and full buyer instructions before committing.',
    note: '10 starting coins on worker registration',
  },
  {
    num: '02',
    title: 'Complete Tasks',
    detail:
      'Follow the submission checklist and send your proof directly inside the task view. Duplicate entries and expired briefs are automatically blocked.',
    note: 'Real-time buyer notification on submit',
  },
  {
    num: '03',
    title: 'Earn Coins',
    detail:
      'Once the buyer approves your submission, coins transfer atomically from escrow into your balance. Withdraw anytime from 200 coins ($10.00).',
    note: '20 coins = $1.00 USD fixed rate',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Before switching to Taskora, coordinating 20 mobile checkout testers over spreadsheets took us four days. Now we fund 20 slots upfront, review structured notes in one queue, and ship fixes the same afternoon.',
    name: 'Claire Bennett',
    role: 'Product Operations Lead',
    organization: 'Northstar Commerce',
    outcome: 'Cut QA turnaround from 4 days to 6 hours',
  },
  {
    quote:
      'I spend an hour each evening completing documentation checks and UX audits. Because rewards are reserved before a task goes live, every approved submission credits immediately without chasing invoices.',
    name: 'Nadia Rahman',
    role: 'Independent QA Contributor',
    organization: 'Dhaka, Bangladesh',
    outcome: '640 coins earned across verified briefs',
  },
  {
    quote:
      'When we closed a ticket-classification batch early, unused worker slots refunded back to our coin balance automatically. The atomic accounting saved our finance team hours of reconciliation.',
    name: 'Kenji Watanabe',
    role: 'Support Analytics Manager',
    organization: 'Kestrel Labs',
    outcome: '100% accurate slot escrow & instant refunds',
  },
  {
    quote:
      'Instructions are structured, duplicate submissions cannot clutter the queue, and status notifications tell me right away when a buyer reviews my work or an admin finalizes a withdrawal.',
    name: 'Marcus Chen',
    role: 'Data Evaluation Specialist',
    organization: 'Vancouver, Canada',
    outcome: '37 approved submissions in 6 weeks',
  },
];

const FAQS = [
  {
    q: 'How many coins do I receive when I create an account?',
    a: 'New Worker accounts receive 10 coins and new Buyer accounts receive 50 coins once during registration. Initial coins are never duplicated on subsequent logins or profile updates.',
  },
  {
    q: 'How does the coin-to-USD conversion and minimum withdrawal work?',
    a: 'Taskora uses a fixed worker payout rate of 20 coins = $1.00 USD. Workers can submit a withdrawal request once they hold at least 200 available coins ($10.00). Requested coins are atomically reserved until an administrator marks the payout complete.',
  },
  {
    q: 'What happens if a Buyer deletes a task before all slots are filled?',
    a: 'Taskora refunds coins strictly for remaining unfilled worker slots (Remaining Required Workers x Payable Amount). Payments for submissions that have already been approved are never reversed or refunded.',
  },
  {
    q: 'Can a Worker submit multiple times to the same task?',
    a: 'No. The database enforces a unique index per (task, worker) pair, preventing duplicate submissions on the same task as well as submissions to expired or filled tasks.',
  },
  {
    q: 'How are coin purchases handled if Stripe test keys are not set?',
    a: 'When Stripe API and webhook keys are configured, Taskora launches Stripe Checkout and credits coins idempotently inside the verified webhook handler. In development environments without Stripe keys, Purchase Coins displays a clearly labeled Demo Payment Mode.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const heroSwiperRef = useRef<SwiperInstance | null>(null);
  const testimonialSwiperRef = useRef<SwiperInstance | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['public-stats'],
    queryFn: async () => (await api.get<PublicStats>('/public/stats')).data,
  });

  const { data: topWorkers, isLoading: workersLoading } = useQuery({
    queryKey: ['public-top-workers'],
    queryFn: async () => (await api.get<{ items: TopWorker[] }>('/public/top-workers')).data.items,
  });

  const { data: featuredTasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['public-featured-tasks'],
    queryFn: async () => (await api.get<{ items: Task[] }>('/public/featured-tasks')).data.items,
  });

  const resolveTaskLink = (taskId: string) => {
    if (!user) return '/register?role=worker';
    if (user.role === 'worker') return `/dashboard/worker/tasks/${taskId}`;
    return getDashboardHomeForRole(user.role);
  };

  return (
    <div>
      {/* 1. HERO SECTION — 3-Slide Swiper Carousel */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <Swiper
            modules={[Autoplay, EffectFade, Keyboard]}
            effect="fade"
            fadeEffect={{ crossFade: true }}
            autoplay={{ delay: 6500, disableOnInteraction: true }}
            keyboard={{ enabled: true }}
            loop
            onSwiper={(instance) => {
              heroSwiperRef.current = instance;
            }}
            onSlideChange={(instance) => setHeroIndex(instance.realIndex)}
            className="w-full"
          >
            {HERO_SLIDES.map((slide, idx) => (
              <SwiperSlide key={idx}>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-between py-2">
                    <div className="space-y-5">
                      <p className="text-sm font-medium text-indigo-700">{slide.kicker}</p>
                      <h1 className="font-display text-[clamp(2.2rem,3.8vw,3.45rem)] font-bold tracking-tight leading-[1.08] text-slate-900">
                        {slide.headline}
                      </h1>
                      <p className="text-base sm:text-[17px] text-slate-600 leading-relaxed max-w-xl">
                        {slide.description}
                      </p>
                    </div>

                    <div className="mt-8 space-y-6">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to={user ? getDashboardHomeForRole(user.role) : slide.primaryTo}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-5 py-3 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>{user ? 'Open Dashboard' : slide.primaryLabel}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link
                          to={
                            user
                              ? user.role === 'buyer'
                                ? '/dashboard/buyer/add-task'
                                : getDashboardHomeForRole(user.role)
                              : slide.secondaryTo
                          }
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          {slide.secondaryLabel}
                        </Link>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>20 coins = $1.00 USD</span>
                        <span aria-hidden="true">·</span>
                        <span>$10 minimum withdrawal</span>
                        <span aria-hidden="true">·</span>
                        <span>Escrow-funded slots</span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[380px]">
                      <SafeImage
                        src={slide.image}
                        alt={slide.imageAlt}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>

          {/* Subtle Carousel Controls */}
          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                0{heroIndex + 1} / 0{HERO_SLIDES.length}
              </span>
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => heroSwiperRef.current?.slideToLoop(i)}
                    aria-label={`Go to slide ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === heroIndex ? 'w-8 bg-indigo-700' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => heroSwiperRef.current?.slidePrev()}
                aria-label="Previous slide"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => heroSwiperRef.current?.slideNext()}
                aria-label="Next slide"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-width 4-Column Platform Statistics Strip (Adjacent to Hero Proposition) */}
        <div className="border-t border-slate-200 bg-slate-50/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-slate-200">
            <div className="py-6 sm:px-6 first:pl-0">
              <p className="text-xs font-medium text-slate-500">Active Micro-Tasks</p>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 mt-1.5" />
              ) : (
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCoins(stats?.activeTasks ?? 0)}
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">Open with funded slots</p>
            </div>

            <div className="py-6 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Registered Workers</p>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 mt-1.5" />
              ) : (
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCoins(stats?.totalWorkers ?? 0)}
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">Verified contributor accounts</p>
            </div>

            <div className="py-6 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Worker Coins Held</p>
              {statsLoading ? (
                <Skeleton className="h-8 w-24 mt-1.5" />
              ) : (
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCoins(stats?.coinsEarned ?? 0)}
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">Backed at 20 coins per $1</p>
            </div>

            <div className="py-6 sm:px-6 last:pr-0">
              <p className="text-xs font-medium text-slate-500">Approved Deliverables</p>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 mt-1.5" />
              ) : (
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCoins(stats?.approvedSubmissions ?? 0)}
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">Reviewed by {stats?.totalBuyers ?? 0} buyers</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS — Clean Editorial Numbered Progression */}
      <section id="how-it-works" className="py-20 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-sm font-medium text-indigo-700">How it works</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Three steps from open brief to settled coins
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every step is backed by database constraints so buyers never overpay and workers see
              exact coin balances immediately after review.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-xl overflow-hidden border-x">
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-6 items-start"
              >
                <span className="sm:col-span-2 font-mono text-sm font-semibold text-indigo-700 tabular-nums pt-0.5">
                  {step.num}.
                </span>
                <div className="sm:col-span-10 space-y-2">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                    {step.detail}
                  </p>
                  <p className="text-xs font-medium text-slate-500 pt-1">{step.note}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED TASKS — Real Database Feed */}
      <section id="featured-tasks" className="py-20 lg:py-24 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2 max-w-xl">
              <p className="text-sm font-medium text-indigo-700">Live task catalog</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                Featured micro-tasks
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Recently published briefs with remaining worker slots and active deadlines.
              </p>
            </div>
            <Link
              to={user?.role === 'worker' ? '/dashboard/worker/tasks' : '/register?role=worker'}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:text-indigo-800 whitespace-nowrap shrink-0"
            >
              <span>Browse all open tasks</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {tasksLoading ? (
            <CardGridSkeleton count={6} />
          ) : !featuredTasks || featuredTasks.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-12 text-center bg-slate-50">
              <p className="font-display text-base font-semibold text-slate-900">
                No active tasks right now
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Register as a Buyer to publish the first task with your 50 starting coins.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredTasks.map((task) => (
                <article
                  key={task.id}
                  className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
                >
                  <div className="aspect-[4/3] max-h-48 w-full bg-slate-100 overflow-hidden border-b border-slate-200/70">
                    <SafeImage
                      src={task.task_image_url}
                      alt={task.task_title}
                      fallbackLabel={task.category}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">
                        {task.category} <span aria-hidden="true">·</span> Due{' '}
                        {formatDate(task.completion_date)}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                        {task.task_title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Posted by <span className="font-medium text-slate-800">{task.buyer_name}</span>{' '}
                        <span aria-hidden="true">·</span>{' '}
                        <span className="tabular-nums">{task.required_workers}</span>{' '}
                        {task.required_workers === 1 ? 'slot left' : 'slots left'}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                          {formatCoins(task.payable_amount)} coins
                        </span>
                        <span className="ml-1.5 text-xs text-slate-500 tabular-nums">
                          (${(task.payable_amount / 20).toFixed(2)})
                        </span>
                      </div>
                      <Link
                        to={resolveTaskLink(task.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>View details</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. TOP WORKERS — Real Top 6 Leaderboard */}
      <section id="top-workers" className="py-20 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2 max-w-xl">
            <p className="text-sm font-medium text-indigo-700">Contributor rankings</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Top six workers by coin balance
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Live rankings queried directly from verified worker balances in the database.
            </p>
          </div>
          <Link
            to="/register?role=worker"
            className="text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Join the leaderboard &rarr;
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {workersLoading ? (
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : !topWorkers || topWorkers.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-600">
              No workers ranked yet. Register as a worker to earn the top spot.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 border-collapse">
              {topWorkers.map((worker, idx) => (
                <div
                  key={worker.id}
                  className={`p-6 flex items-center justify-between gap-4 border-slate-200 ${
                    idx < 3 ? 'lg:border-b' : ''
                  } ${idx % 3 !== 2 ? 'lg:border-r' : ''} ${
                    idx % 2 === 0 ? 'md:border-r lg:border-r' : 'md:border-r-0'
                  } ${idx < 4 ? 'md:border-b' : ''}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums w-6 shrink-0 ${
                        worker.rank === 1 ? 'text-indigo-700' : 'text-slate-400'
                      }`}
                    >
                      #{worker.rank}
                    </span>
                    <Avatar name={worker.name} src={worker.photoURL} size="md" />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-slate-900 truncate">
                        {worker.name}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {worker.completedTasks} approved{' '}
                        {worker.completedTasks === 1 ? 'task' : 'tasks'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {formatCoins(worker.coins)}
                    </p>
                    <p className="text-[11px] text-slate-500">coins</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. WHY CHOOSE TASKORA — Asymmetric Bento Grid */}
      <section className="py-20 lg:py-24 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-2 max-w-xl mb-10">
            <p className="text-sm font-medium text-indigo-700">Why choose Taskora</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Built around reliable ledger accounting
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-7 sm:p-9 flex flex-col justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Atomic coin escrow protects both sides
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  When a buyer publishes a task, the full slot budget (Required Workers × Reward)
                  is reserved atomically in the database. Workers know payouts are funded before
                  starting, and buyers get instant refunds for any unfilled slots if a brief closes
                  early.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5 border-t border-slate-200 text-sm">
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">0</p>
                  <p className="text-xs text-slate-600 mt-0.5">Negative balances permitted</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">1×</p>
                  <p className="text-xs text-slate-600 mt-0.5">Strict single payout per approval</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">100%</p>
                  <p className="text-xs text-slate-600 mt-0.5">Server-side role verification</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Idempotent withdrawal holds
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Submitting a withdrawal immediately reserves the requested coins so parallel
                  requests can never spend the same balance twice.
                </p>
              </div>
              <p className="text-xs font-mono text-slate-500 pt-4 border-t border-slate-100">
                Stripe · Bkash · Rocket · Nagad
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Dedicated role workspaces
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Separate dashboards and API middlewares for Workers, Buyers, and Admins ensure
                  every workflow stays focused and private records stay isolated.
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-4 border-t border-slate-100">
                JWT + fresh database role lookup
              </p>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-lg">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Instant notifications for every state change
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Buyers receive an alert on new submissions. Workers are notified immediately when
                  submissions are approved or rejected, or when an administrator finalizes a
                  withdrawal.
                </p>
              </div>
              <Link
                to={user ? getDashboardHomeForRole(user.role) : '/register'}
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {user ? 'Go to dashboard' : 'Create free account'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS — Swiper Slider */}
      <section className="py-20 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2 max-w-xl">
            <p className="text-sm font-medium text-indigo-700">Customer &amp; worker notes</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Measurable results across both sides
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => testimonialSwiperRef.current?.slidePrev()}
              aria-label="Previous testimonial"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => testimonialSwiperRef.current?.slideNext()}
              aria-label="Next testimonial"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <Swiper
          modules={[Autoplay, Keyboard]}
          spaceBetween={24}
          slidesPerView={1}
          breakpoints={{
            768: { slidesPerView: 2 },
            1200: { slidesPerView: 3 },
          }}
          autoplay={{ delay: 7000, disableOnInteraction: true }}
          keyboard={{ enabled: true }}
          loop
          onSwiper={(instance) => {
            testimonialSwiperRef.current = instance;
          }}
        >
          {TESTIMONIALS.map((item) => (
            <SwiperSlide key={item.name} className="!h-auto">
              <figure className="h-full bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-xs font-medium text-indigo-700">{item.outcome}</p>
                  <blockquote className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>
                <figcaption className="flex items-center gap-3 pt-4 border-t border-slate-100">
                  <Avatar name={item.name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.role} · {item.organization}
                    </p>
                  </div>
                </figcaption>
              </figure>
            </SwiperSlide>
          ))}
        </Swiper>
      </section>

      {/* 7. FAQ ACCORDION */}
      <section id="faq" className="py-20 lg:py-24 bg-white border-t border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-2 mb-10">
            <p className="text-sm font-medium text-indigo-700">Frequently asked questions</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Straight answers on coins, escrow, and payouts
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <span className="font-display text-base font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-700' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-sm text-slate-600 leading-relaxed">{faq.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
