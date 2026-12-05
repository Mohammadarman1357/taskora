# Taskora — Micro-Task & Earning Platform

A full-stack micro-task and earning marketplace connecting **Buyers** who publish structured micro-tasks with **Workers** who complete verified deliverables and withdraw earnings, overseen by **Admin** governance tools.

## Project Links & Access

- **Live Website URL**: Configure via `APP_URL` upon deployment
- **Client GitHub Repository**: Set via `CLIENT_GITHUB_URL` / `VITE_CLIENT_GITHUB_URL`
- **Server GitHub Repository**: Set via `SERVER_GITHUB_URL`
- **Admin Assessment Access**: Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in server environment variables (`.env` / Secrets). On a fresh instance where `ADMIN_PASSWORD` is unset, visit `/login` to claim the single one-time administrator account securely. *(No plaintext production credentials are committed to source control.)*

## Technology Stack

**Frontend**
- React 19 + Vite
- Tailwind CSS v4
- React Router DOM
- Axios (centralized client with credentialed sessions & in-memory Bearer token)
- TanStack Query
- React Hook Form
- Motion (subtle entrance transitions)
- Swiper.js (Hero & Testimonial sliders)
- Lucide React icons
- SweetAlert2 (confirmations & feedback toasts)
- Recharts (Admin analytics)
- Firebase Auth Web SDK (optional Google Sign-In)

**Backend**
- Node.js + Express.js
- MongoDB & Mongoose models (`User`, `Task`, `Submission`, `Withdrawal`, `Payment`, `Notification`)
- Automatic local ACID SQLite fallback (`data/taskora.db` via Node 22 `node:sqlite`) when `MONGODB_URI` is not yet configured
- JWT authentication (`HttpOnly` session cookie + `Authorization: Bearer`)
- `bcryptjs` password hashing (cost 12)
- Server-side Firebase ID token verification using Google public X.509 certificates
- Stripe Checkout & signed webhook verification (`POST /api/webhooks/stripe`) with clearly labeled Demo Payment Mode fallback
- ImgBB server-side upload proxy (`POST /api/upload/image`)
- Zod input validation & `express-rate-limit`

## Main Features

1. **Responsive Public Website**: Three-slide Swiper hero carousel, real-time platform statistics, How It Works progression, live Featured Tasks feed, Top 6 Workers leaderboard by coin balance, Why Choose Taskora overview, Testimonials Swiper slider, and FAQ accordion.
2. **Role-Based Authentication & Authorization**: Email/password registration and login plus optional Firebase Google Sign-In. Public registration supports `Worker` (10 starting coins) and `Buyer` (50 starting coins) strictly once per account; Admin registration is blocked publicly.
3. **Reload-Persistent Sessions**: Authenticated users remain signed in across full page refreshes via verified `HttpOnly` session cookies and in-memory JWT tokens without storing tokens in `localStorage`.
4. **Worker Dashboard**: Overview KPIs (Total Submissions, Pending Submissions, Approved Earnings), searchable/filterable/paginated Task List, full Task Details with duplicate/expiry guards, server-paginated My Submissions table, and Withdrawals.
5. **Buyer Dashboard**: Overview KPIs, Task To Review queue with full submission inspection modal, transactional Approve/Reject workflow, Add New Task with live escrow cost calculation, My Tasks CRUD with unfilled-slot refunds, Purchase Coins, and Payment History.
6. **Admin Dashboard**: Aggregated platform metrics with Recharts analytics, Manage Users (search, role updates, deletion with last-admin protection), Manage Tasks (moderation with automatic buyer refund & notification), and Withdrawal Requests approval.
7. **Atomic Coin Escrow & Accounting**: Task creation deducts `Required Workers × Payable Amount` atomically. Deleting a task refunds only unfilled funded slots without reversing approved worker payouts.
8. **Withdrawal Reserve Holds**: Fixed payout rate (`20 coins = $1.00 USD`, minimum `200 coins = $10.00`). Requesting a withdrawal immediately reserves the coins to block double-spending; Admin "Payment Success" finalizes the hold atomically.
9. **Stripe Checkout & Webhook Idempotency**: Four coin packages (`10=$1`, `150=$10`, `500=$20`, `1000=$35`) with server-side Stripe session creation, raw-body webhook signature verification, unique `transaction_id` idempotency, and a clearly labeled Demo Payment Mode when Stripe keys are absent.
10. **Real-Time Notification System**: Persistent notifications triggered on task submission, approval, rejection, task moderation removal, and withdrawal approval, rendered in a header popover with unread counters, mark-as-read actions, and click-outside dismissal.
11. **Server-Side ImgBB Upload Proxy**: Validates MIME type and 5 MB limit, displays upload progress and live previews, and keeps `IMGBB_API_KEY` off the client bundle.
12. **Layered Security Controls**: Server-derived identity/role checks from fresh database records on every request, resource ownership verification, parameterized queries / typed filters, strict CORS allowlist, CSRF header/origin checks on cookie mutations, and endpoint rate limiting.

## Project Structure

```text
├── server.ts                  # Express entrypoint mounting /api/* + Vite dev middleware / dist static
├── server/
│   ├── config/                # Domain constants, coin packages, MongoDB/SQLite connector
│   ├── models/                # Mongoose schemas (User, Task, Submission, Withdrawal, Payment, Notification)
│   ├── services/              # Unified transactional dataStore & Firebase ID token verifier
│   ├── middleware/            # Fresh-DB JWT auth, role guards, CSRF check, rate limiters
│   ├── utils/                 # Zod schemas, safe URL check, JWT & cookie helpers
│   └── routes/                # public, auth, worker, buyer (+ Stripe webhook), admin, notifications, upload
├── src/
│   ├── assets/images/         # Generated editorial photography assets
│   ├── components/            # Reusable UI primitives, Navbar, Footer, Modal, NotificationBell, ImageUploadField
│   ├── contexts/              # AuthContext
│   ├── dashboards/            # Role-specific views: worker/, buyer/, admin/
│   ├── layouts/               # PublicLayout & responsive DashboardLayout
│   ├── pages/                 # HomePage, LoginPage, RegisterPage, NotFoundPage
│   ├── routes/                # ProtectedRoute
│   ├── services/              # Axios API client & Firebase web auth helper
│   ├── types/                 # Domain interfaces
│   └── utils/                 # Formatting & SweetAlert2 wrappers
├── .env.example               # Environment variable template (no secrets)
└── package.json
```

## Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in values as needed:
   - Leave `MONGODB_URI` blank to run immediately with the persistent local SQLite ACID store (`data/taskora.db`), or set your MongoDB Atlas URI to run against MongoDB/Mongoose.
   - Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to auto-seed your admin account (or use the one-time first-run claim form on `/login`).
   - Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for Stripe Checkout test mode (or test with the labeled Demo Payment Mode).
   - Add `IMGBB_API_KEY` to enable direct image uploads.
   - Add `VITE_FIREBASE_*` and `FIREBASE_PROJECT_ID` to enable Google Sign-In.
3. **Start the full-stack server (port 3000)**
   ```bash
   npm run dev
   ```
4. **Type-check & build for production**
   ```bash
   npm run lint
   npm run build
   ```

## Deployment

- Build the frontend bundle with `npm run build` (outputs to `dist/`).
- Set `NODE_ENV=production` along with `MONGODB_URI`, `JWT_SECRET`, `APP_URL`, `CLIENT_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `IMGBB_API_KEY` in your hosting platform's secret manager.
- Configure your Stripe webhook endpoint to forward `checkout.session.completed` events to `https://<your-domain>/api/webhooks/stripe`.
- Start with `npx tsx server.ts` (or `node server.ts` on Node 22+ with TypeScript support).
