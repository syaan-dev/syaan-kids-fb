Project: Preschool Management MVP
Date: 2026-05-31
Source: Analysis of https://tyra.io/ and product patterns for preschool apps

Goal
Provide a small, usable product that a new preschool can adopt quickly to manage children, staff, and parent communication. Focus on features that deliver immediate operational value and parent engagement.

Assumptions

- Target customers: small-to-medium preschools (10–200 children)
- Initial market: EU (GDPR applies) but stack should be globally deployable
- First delivery: web + PWA (mobile apps later)

MVP feature set (prioritized)

1. User & Role Management
   - Roles: Admin (management), Educator (staff), Guardian (parent)
   - Authentication: email + password, magic link; optional phone/SSO later
2. Child & Guardian Profiles
   - Child record, photo, allergies/medical notes, class/group
   - Link one or more guardians to each child and store contact info
3. Attendance & Check-in/Check-out
   - Daily attendance, manual or QR / PIN check-in for parents/staff
   - Attendance history export (CSV)
4. Daily Reports / Observations
   - Educator can post short daily notes per child with optional photos
   - Gallery/media attachment and timestamps; visible to linked guardians
5. Messaging & Announcements
   - One-to-one messages (educator ↔ guardian) and broadcast announcements to groups
   - Read receipts and basic moderation by admins
6. Notifications
   - Email and push notifications (for PWA) for new messages, reports, announcements
7. Class / Group Management
   - Create classes, assign children and educators
8. Basic Admin Dashboard & Reports
   - Counts (children, active guardians), activity feed, CSV export for enrollment

Deferred / Nice-to-have (post-MVP)

- Payments / Billing & invoicing
- Detailed learning documentation and curriculum tracking
- Multi-language support beyond initial locale
- Native mobile apps (React Native) and advanced offline sync
- Integrations (calendar sync, payroll, national reporting)

Core data model (high-level)

- Users: id, role, name, email, phone, profile_photo
- Children: id, name, dob, allergies, notes, class_id, photos
- Guardians: user_id (FK), relationship, children[]
- Classes: id, name, educators[], children[]
- Attendance: child_id, date, status, checked_in_by, timestamp
- Reports: child_id, author_id, text, media_refs[], created_at
- Messages: from_id, to_id(s), body, attachments[], read_at

Tech-stack recommendations
Option A — Fast MVP (minimal ops, lowest time-to-market)

- Frontend: React + TypeScript, Vite or Next.js (for future SSR), PWA enabled
- Backend: Firebase (Auth), Firestore (real-time data), Firebase Storage (media), Cloud Functions
- Hosting: Vercel (frontend) or Firebase Hosting
- Pros: very fast to develop, built-in auth and notifications
- Cons: vendor lock-in, harder to migrate, limited relational queries

Option B — Scalable full-stack (recommended for control & compliance)

- Frontend: Next.js + TypeScript (React), Tailwind CSS
- API: Node.js + TypeScript, NestJS or Express + Prisma ORM
- Database: PostgreSQL (managed: Supabase / Render Postgres / Railway)
- File storage: S3-compatible (AWS S3 / DigitalOcean Spaces)
- Auth: Auth.js (NextAuth) or Supabase Auth; consider OIDC later
- Notifications: Firebase Cloud Messaging (for PWA push) + transactional emails via SendGrid/Mailgun
- Hosting / Infra: Vercel (frontend), Railway/Render/AWS for backend; Dockerized services
- Observability: Sentry for errors, Prometheus/Cloud metrics optional
- CI/CD: GitHub Actions -> deploy pipelines
- Pros: full control, easier to scale, portable; GDPR-friendly

Security & Compliance

- GDPR: data minimization, purpose-limited data, consent for photos, data export & deletion
- Encrypt data at rest (managed DB) and in transit (HTTPS)
- Role-based access control and server-side authorization checks
- Audit logs for sensitive actions (data edits, exports)

Infra & Dev tooling

- GitHub repo + Actions, staging & prod environments
- Storybook for component dev, Jest + React Testing Library for unit tests, Playwright for E2E
- ESLint, Prettier, Husky pre-commit hooks
- Use feature flagging (e.g., Unleash/LaunchDarkly) for progressive rollout

Iteration plan (recommended: 2-week sprints)
Preparation (1 week)

- Product discovery: 3–5 user stories, wireframes for main flows (onboard, daily report, messaging)
- Setup repo, CI, infra accounts, staging environment

Sprint 1 (2 weeks) — Core accounts & data model

- Implement auth and RBAC
- Implement child & guardian profiles and class management UI
- Basic DB schema, migrations, and seed data
  Deliverable: Admin can create classes, users, and child records

Sprint 2 (2 weeks) — Attendance & Reporting

- Implement attendance API/UI (mark attendance, export CSV)
- Implement report posting (text + photo upload) and media storage
- Basic notifications for new reports
  Deliverable: Educators can post daily reports and parents receive notifications

Sprint 3 (2 weeks) — Messaging & Announcements

- Implement messaging subsystem (1:1 and broadcast to groups)
- Admin announcement UI and read receipts
- Role permissions enforcement and rate-limits
  Deliverable: Messaging flow working end-to-end

Sprint 4 (2 weeks) — Admin dashboard, polish & pilot

- Implement dashboard metrics, CSV export, basic search
- End-to-end tests, accessibility checks, performance tuning
- Pilot deployment, onboarding docs, admin training script
  Deliverable: Pilot-ready product with onboarding checklist

Pilot (2–4 weeks)

- Roll out to 1–3 preschools, collect feedback, fix issues
- Measure KPIs and iterate on UX

KPIs / Success criteria for MVP

- Onboarding time: < 1 hour for admin to setup a class and add first 10 children
- Engagement: >75% of parents open at least 1 report in first 30 days
- Reliability: Critical flows (reporting, messaging, attendance) uptime > 99% in pilot
- Support load: fewer than 2 support tickets per week per pilot site

Next steps (immediate)

1. Confirm choice between Option A (speed) or Option B (scalable)
2. Prepare minimal user stories / wireframes for Sprint 1
3. Create GitHub repo and provision staging infra

Contact & references

- Tyra: https://tyra.io/ (source inspiration)

---

Notes: This plan is optimized for launching a usable product quickly while keeping a path to scale and comply with GDPR. Adjust timelines depending on team size (1–2 engineers + 1 designer + part-time PM recommended).

---

## Implementation Status

### Architecture (COMPLETED)

Monorepo with two independent apps:

- `server/` — Express.js + TypeScript + MySQL2 API on port 4000
- `client/` — Next.js 14 + TypeScript + Tailwind CSS on port 3000

Next.js proxies all `/api/*` requests to the Express server via `next.config.js` rewrites, so there are no CORS issues.

### Features Implemented (ALL COMPLETED)

| Feature                            | Status | Notes                                                     |
| ---------------------------------- | ------ | --------------------------------------------------------- |
| JWT Auth (login/logout/me)         | ✅     | HttpOnly cookie, bcrypt cost 12                           |
| User & Role Management             | ✅     | admin, educator, guardian roles                           |
| Child Profiles                     | ✅     | Name, DOB, allergies, notes                               |
| Guardian ↔ Child linking           | ✅     | `child_guardians` join table + admin UI (/admin)          |
| Attendance (mark, export CSV)      | ✅     | MySQL ON DUPLICATE KEY upsert                             |
| Daily Reports + Photo Upload       | ✅     | multer → server/uploads/, mood selector                   |
| Messaging (inbox, send, mark-read) | ✅     | `messages` + `message_recipients` tables                  |
| Broadcast Announcements            | ✅     | Role-filtered feed, admin/educator create, /announcements |
| Class / Group Management           | ✅     | Full CRUD + child & educator assignment, /classes         |
| Password Reset (token-based)       | ✅     | `/forgot-password` → token → `/reset-password` page       |
| Change Password                    | ✅     | Authenticated endpoint + /profile page                    |
| Push Notifications (PWA)           | ✅     | web-push / VAPID, /notifications page                     |
| Admin Dashboard                    | ✅     | Stats (children, users, attendance, messages) + user CRUD |
| Guardian Portal                    | ✅     | Read-only view of linked children                         |
| Rate Limiting                      | ✅     | 10 login/15min, 200 API/min                               |
| Security Headers                   | ✅     | helmet, SameSite cookie, secure in prod                   |
| MySQL Database                     | ✅     | 13 tables, migrate + seed scripts                         |
| Server Tests                       | ✅     | 57 tests (Jest + Supertest, all passing)                  |
| Client Tests                       | ✅     | 27 tests (Jest + Testing Library, all passing)            |

### Database Tables

- `users` — id, name, email, password_hash, role
- `children` — id, name, dob, allergies, notes, class_name
- `child_guardians` — child_id, guardian_id (many-to-many)
- `attendance` — child_id, date, status, marked_by (UNIQUE per child+date)
- `messages` — id, from_id, subject, body, created_at
- `message_recipients` — message_id, recipient_id, read_at
- `daily_reports` — id, child_id, author_id, mood, notes, photo_path, report_date
- `push_subscriptions` — user_id, subscription (JSON)
- `classes` — id, name, description, created_at
- `class_children` — class_id, child_id (many-to-many)
- `class_educators` — class_id, educator_id (many-to-many)
- `announcements` — id, author_id, title, body, audience (all/guardians/educators), created_at
- `password_reset_tokens` — id, user_id, token, expires_at, used_at

### Demo Users (after running seed)

| Email                 | Password | Role     |
| --------------------- | -------- | -------- |
| admin@example.com     | password | admin    |
| educator1@example.com | password | educator |
| guardian1@example.com | password | guardian |

Demo children: Alice Anderson, Bob Brown, Charlie Clark (guardian1 linked to Alice + Bob)

---

## How to Run Locally

### Prerequisites

- Node.js 18+
- MySQL 8+ running locally

### 1. Create MySQL database

```sql
CREATE DATABASE syaan_kids CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure server environment

Edit `server/.env`:

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=syaan_kids
JWT_SECRET=change-this-to-a-long-random-string
NODE_ENV=development
PORT=4000
```

### 3. Install dependencies

```bash
npm install                    # root (installs concurrently)
npm install --prefix server    # Express + MySQL2 deps
npm install --prefix client    # Next.js + Tailwind deps
```

### 4. Run database migration and seed

```bash
npm run migrate    # creates all 8 tables
npm run seed       # creates demo users + children
```

### 5. Start both servers

```bash
npm run dev
```

- Client: http://localhost:3000
- Server API: http://localhost:4000/api

### 6. Test flows

**Admin flow:**

1. Visit http://localhost:3000/login
2. Login: admin@example.com / password
3. Navigate to /admin — see stats + create/delete users
4. Navigate to /children — add children
5. Navigate to /attendance — mark present/absent, export CSV

**Educator flow:**

1. Login: educator1@example.com / password
2. /children — view children
3. /attendance — mark daily attendance
4. /reports — create daily report with mood and optional photo
5. /messages — send messages to guardians

**Guardian flow:**

1. Login: guardian1@example.com / password
2. /guardian — see linked children (Alice, Bob) with today's attendance
3. /reports — see daily reports for their children (read-only)
4. /messages — read messages from educators
5. /notifications — subscribe to push notifications

**API testing (curl):**

```bash
# Login
curl -c cookies.txt -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'

# Get children (with cookie)
curl -b cookies.txt http://localhost:4000/api/children

# Mark attendance
curl -b cookies.txt -X POST http://localhost:4000/api/attendance \
  -H "Content-Type: application/json" \
  -d '{"childId":"<id>","date":"2025-01-15","status":"present"}'
```

---

## Project Structure

```
syaan-kids-fb/
├── package.json          # root: concurrently scripts
├── server/               # Express API (port 4000)
│   ├── src/
│   │   ├── index.ts      # app entry, middleware, routes
│   │   ├── db/pool.ts    # MySQL2 connection pool
│   │   ├── middleware/   # auth.ts, rateLimit.ts
│   │   └── routes/       # auth, children, attendance, messages,
│   │                     # reports, admin, guardian, notifications
│   ├── scripts/
│   │   ├── migrate.ts    # creates DB tables
│   │   └── seed.ts       # creates demo data
│   ├── uploads/          # photo uploads (gitignored)
│   └── .env              # DB + JWT config (gitignored)
└── client/               # Next.js frontend (port 3000)
    ├── pages/            # login, dashboard, children, attendance,
    │                     # messages, reports, admin, guardian, notifications
    ├── components/
    │   └── Layout.tsx    # sidebar nav (role-aware)
    └── next.config.js    # proxies /api/* → localhost:4000
```

---

## Remaining / Future Work

### Completed ✅

- Guardian↔child linking UI — admin can manage via `/admin` guardian-links panel
- Broadcast announcements — role-filtered feed at `/announcements`
- Class/group management — full CRUD at `/classes` with child & educator assignment
- Password reset (token flow) + change password — `/reset-password` + `/profile`
- Test suites — 57 server tests + 27 client tests, all passing

### Next up

- **Email notifications** — transactional emails (SendGrid/Mailgun) for new messages, reports, and password reset tokens (currently token returned in API response for dev)
- **S3 photo storage** — replace local `uploads/` with S3-compatible storage for production
- **GDPR compliance** — data export endpoint, consent flows, data deletion (right to erasure)
- **Native mobile apps** — React Native client using the same Express API
- **E2E tests** — Playwright covering key flows (login → mark attendance → view report)
- **Admin analytics** — attendance trends, message volume charts
