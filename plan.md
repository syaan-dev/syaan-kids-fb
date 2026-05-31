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

Progress update — implemented (by assistant)
- MVP plan created and saved to plan.md (this file).
- Repository initialized and committed with README and .gitignore.
- Scaffolding: Next.js + TypeScript app with basic folder structure.
- Authentication: JWT-based login (POST /api/auth/login) and session check (GET /api/auth/me). Admin user created: admin@example.com / password.
- User roles: admin, educator, guardian supported in auth payload.
- Children management: GET /api/children and POST /api/children (RBAC: admin/educator). UI: /children.
- Attendance: GET /api/attendance?date=YYYY-MM-DD and POST /api/attendance to mark present/absent (RBAC: admin/educator). UI: /attendance.
- CSV export: GET /api/attendance_export?date=YYYY-MM-DD (adds Export CSV button in UI).
- Guardian support: guardian role and read-only API at /api/guardian/children; Guardian UI at /guardian. A sample guardian user was added: guardian1@example.com / password and linked to the first child.

How to test locally
1. Install and run:
   - npm install
   - npm run dev
2. Login as admin:
   - Visit /login and use admin@example.com / password
   - Visit /dashboard, /children, /attendance
3. Children flow:
   - Go to /children, add a child (admin or educator)
   - Confirm the child appears in the list and in data/children.json
4. Attendance flow:
   - As admin/educator, go to /attendance and mark child Present or Absent
   - Export CSV via the Export CSV button and verify contents
5. Guardian flow:
   - Login as guardian1@example.com / password at /login
   - Visit /guardian to see linked children and today's attendance (read-only)
6. API testing:
   - Use curl/Postman to POST /api/auth/login to receive HTTP-only cookie `token`
   - Call protected endpoints (e.g., /api/children, /api/attendance) with the cookie included

Notes & next steps
- Persistence: Current implementation uses JSON files in data/ for quick iteration. Plan to migrate to PostgreSQL + Prisma or Supabase before production.
- Security: Use stronger secrets (set JWT_SECRET), secure cookies (Secure, SameSite), HTTPS, and rotate secrets. Implement rate limits and input validation.
- Next priorities: messaging (educator↔guardian), daily reports with photo uploads (media storage), PWA push notifications, and a basic admin dashboard.

If you want, I can now: (a) implement messaging, (b) add photo uploads for reports, (c) migrate to PostgreSQL+Prisma. Pick one and I'll continue.