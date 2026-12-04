# CleanKam — Kamalanagar Waste Management

A full-stack trash collection service management platform for Kamalanagar town, India. Covers 4 wards with one collection truck.

## Project Structure

```
CleanKam/
├── backend/     Node.js + Express + PostgreSQL + Prisma ORM
├── admin/       React + Vite + Tailwind CSS (web dashboard)
├── mobile/      React Native + Expo (subscriber app)
└── UPSCCompass/ Separate project: native macOS (SwiftUI) study app for UPSC CSE — see UPSCCompass/README.md
```

---

## Quick Start (Docker)

```bash
docker-compose up -d
# API:   http://localhost:3000
# Admin: http://localhost:5173
```

Seed default data (first run only):
```bash
docker-compose exec backend npm run db:seed
```

Default admin login: `admin@cleankam.com` / `Admin@123`

---

## Manual Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Expo CLI (`npm i -g expo-cli`)

### 1 — Backend

```bash
cd backend
cp .env.example .env        # fill in your credentials
npm install
npx prisma migrate dev      # creates tables
npm run db:seed             # seeds plans, admin, ward schedules
npm run dev                 # starts on :3000
```

**Required env vars** (`.env`):

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Secret for 15-min access tokens |
| `JWT_REFRESH_SECRET` | Secret for 7-day refresh tokens |
| `MSG91_AUTH_KEY` | MSG91 API key for SMS (optional in dev — OTPs print to console) |
| `MSG91_TEMPLATE_ID` | MSG91 SMS template ID |
| `MSG91_OTP_TEMPLATE_ID` | MSG91 OTP template ID |
| `RAZORPAY_KEY_ID` | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret |

### 2 — Admin Dashboard

```bash
cd admin
npm install
npm run dev     # starts on :5173
```

### 3 — Mobile App

```bash
cd mobile
npm install
npx expo start  # scan QR with Expo Go
```

Set `API_URL` in `mobile/.env` to your backend address (use LAN IP for device testing, e.g. `http://192.168.x.x:3000/api`).

---

## Architecture

### Backend API

| Prefix | Scope |
|---|---|
| `POST /api/auth/*` | Register, OTP login, password login, refresh |
| `GET/PUT /api/subscribers/*` | Profile, schedule, pickups, plans, payments, complaints, ratings, notifications |
| `POST /api/admin/auth/*` | Admin login, refresh |
| `GET/PUT /api/admin/dashboard/*` | Metrics, revenue chart |
| `* /api/admin/subscribers/*` | CRUD + activate/deactivate |
| `* /api/admin/schedules/*` | Weekly ward schedule, mark pickups |
| `* /api/admin/payments/*` | Transactions, cash recording |
| `* /api/admin/complaints/*` | List, detail, respond, resolve |
| `POST /api/admin/notifications/*` | Send SMS/push by ward or all |

### Database Models
`User` · `Admin` · `Plan` · `Subscription` · `Schedule` · `Pickup` · `Payment` · `Complaint` · `Rating` · `Notification` · `OTP`

### Cron Jobs (auto-start with server)
- **Daily 8 AM** — pickup reminder SMS to users whose ward collects today
- **25th of each month** — payment due reminder to subscribers expiring within 7 days
- **Daily midnight** — mark expired subscriptions

### Authentication
- Subscribers: JWT Bearer (access 15 min / refresh 7 days) via OTP or password login
- Admins: separate JWT with `role: admin` claim; cannot use subscriber routes

### Payments
- **UPI / QR**: Razorpay order → payment → HMAC-SHA256 signature verification
- **Cash**: Admin records cash payment directly in dashboard
- Receipt format: `CK-{YYYYMM}-{0001}`

---

## Ward Schedule (default)

| Ward | Days | Time |
|---|---|---|
| Ward 1 | Mon / Wed / Fri | 08:00–10:00 |
| Ward 2 | Tue / Thu / Sat | 08:00–10:00 |
| Ward 3 | Mon / Wed / Fri | 10:00–12:00 |
| Ward 4 | Tue / Thu / Sat | 10:00–12:00 |

Admins can change any slot via the Schedule page in the dashboard.

---

## Plans (default)

| Plan | Duration | Price |
|---|---|---|
| Monthly | 1 month | ₹200 |
| Quarterly | 3 months | ₹550 |
| Annual | 12 months | ₹2,000 |

---

## Admin Dashboard Pages

- **Dashboard** — subscriber count, monthly revenue, open complaints, avg rating, 12-month revenue chart
- **Schedule** — 7×4 weekly grid, edit time slots, mark pickups completed/missed
- **Subscribers** — search, filter by ward/status, add, view detail, edit, activate/deactivate
- **Payments** — filter by month/ward/method, record cash, summary totals
- **Complaints** — list by status/ward, respond, update status
- **Notifications** — compose and send SMS/push to specific ward or all subscribers

## Subscriber App Screens

Splash → OTP Login / Password Login / Register → Home (read-only weekly calendar) → Pickups → Plans → Payment (UPI/QR/Cash) → Receipt → Rate Service → Report Issue → Notifications → Profile
