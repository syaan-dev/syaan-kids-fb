# Syaan Kids — Preschool Management MVP

A web application for managing preschool operations: children profiles, daily attendance, educator reports with photos, guardian messaging, and push notifications.

Inspired by [tyra.io](https://tyra.io/). Built with Next.js 14 (frontend) + Express.js + MySQL (backend).

---

## Tech Stack

| Layer              | Technology                           |
| ------------------ | ------------------------------------ |
| Frontend           | Next.js 14, TypeScript, Tailwind CSS |
| Backend            | Express.js, TypeScript, MySQL2       |
| Database           | MySQL 8+                             |
| Auth               | JWT (HttpOnly cookie) + bcrypt       |
| File uploads       | multer (local `server/uploads/`)     |
| Push notifications | web-push (VAPID)                     |
| Dev tooling        | concurrently, ts-node, nodemon       |

---

## Project Structure

```
syaan-kids-fb/
├── package.json          # root: workspace scripts (dev, migrate, seed)
├── server/               # Express API — runs on port 4000
│   ├── src/
│   │   ├── index.ts      # app entry, middleware, route mounting
│   │   ├── db/pool.ts    # MySQL2 connection pool
│   │   ├── middleware/   # auth.ts (JWT), rateLimit.ts
│   │   └── routes/       # auth, children, attendance, messages,
│   │                     # reports, admin, guardian, notifications
│   ├── scripts/
│   │   ├── migrate.ts    # creates all DB tables
│   │   └── seed.ts       # inserts demo users + children
│   ├── uploads/          # uploaded photos (git-ignored)
│   └── .env              # DB credentials + JWT secret (git-ignored)
└── client/               # Next.js frontend — runs on port 3000
    ├── pages/            # login, dashboard, children, attendance,
    │                     # messages, reports, admin, guardian, notifications
    ├── components/
    │   └── Layout.tsx    # sidebar navigation (role-aware)
    └── next.config.js    # proxies /api/* → http://localhost:4000
```

---

## Prerequisites

- **Node.js 18+**
- **MySQL 8+** running locally (or a remote MySQL instance)

---

## Setup

### 1. Create the MySQL database

```sql
CREATE DATABASE syaan_kids CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure the server

Copy and edit `server/.env`:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=syaan_kids
JWT_SECRET=change-this-to-a-long-random-secret
NODE_ENV=development
PORT=4000
```

> ⚠️ Never commit `server/.env` — it is git-ignored.

### 3. Install dependencies

```bash
npm install                    # root (installs concurrently)
npm install --prefix server    # Express + MySQL2 + multer + web-push ...
npm install --prefix client    # Next.js + Tailwind CSS ...
```

### 4. Run database migration

```bash
npm run migrate
```

Creates 13 tables: `users`, `children`, `child_guardians`, `attendance`, `messages`, `message_recipients`, `daily_reports`, `push_subscriptions`, `classes`, `class_children`, `class_educators`, `announcements`, `password_reset_tokens`.

### 5. Seed demo data

```bash
npm run seed
```

---

## Starting the Application

```bash
npm run dev
```

This starts both servers concurrently:

- **Frontend:** http://localhost:3000
- **API:** http://localhost:4000/api

---

## Run Locally with Docker Compose

Use this flow when you want MySQL in one container and all app services (server, client, mobile-guardian web, mobile-teacher web) in one container.

### 1. Build and start containers

    docker compose up -d --build

### 2. Check container status

    docker compose ps

Expected endpoints:

- Web client: http://localhost:3000
- API: http://localhost:4000/api
- Guardian web app: http://localhost:8080
- Teacher web app: http://localhost:8081
- MySQL: localhost:3306

### 3. Run migration (inside services container)

    docker compose exec services node /app/server/dist/scripts/migrate.js

### 4. Seed demo data for testing

    docker compose exec services node /app/server/dist/scripts/seed.js

### 5. View logs

    docker compose logs -f services

### 6. Stop containers

    docker compose down

### Optional: reset database for a clean test run

    docker compose down -v
    docker compose up -d --build
    docker compose exec services node /app/server/dist/scripts/migrate.js
    docker compose exec services node /app/server/dist/scripts/seed.js

---

## Demo Accounts

| Email                 | Password | Role     |
| --------------------- | -------- | -------- |
| admin@example.com     | password | Admin    |
| educator1@example.com | password | Educator |
| guardian1@example.com | password | Guardian |

**Demo children:** Alice Anderson, Bob Brown, Charlie Clark  
Guardian1 is linked to Alice and Bob.

---

## Features

| Feature                                   | Roles                                             |
| ----------------------------------------- | ------------------------------------------------- |
| Login / logout                            | All                                               |
| Forgot password / reset via token         | All                                               |
| Change password                           | All (own account)                                 |
| Dashboard                                 | All                                               |
| Children profiles                         | Admin, Educator (view); Admin (add/delete)        |
| Daily attendance + CSV export             | Admin, Educator                                   |
| Daily reports with photo upload           | Educator (create); Guardian (view their children) |
| Messaging (inbox + send)                  | All                                               |
| Broadcast announcements                   | Admin, Educator (create); All (view)              |
| Push notifications (PWA)                  | All                                               |
| Class / group management                  | Admin (CRUD + assign children & educators)        |
| Guardian↔child linking                    | Admin                                             |
| Guardian portal (linked children)         | Guardian                                          |
| Admin dashboard (stats + user management) | Admin                                             |

---

## Available Scripts

| Script                         | Description                                          |
| ------------------------------ | ---------------------------------------------------- |
| `npm run dev`                  | Start client (:3000) and server (:4000) concurrently |
| `npm run migrate`              | Create all MySQL tables (safe to re-run)             |
| `npm run seed`                 | Seed demo users, children, class & announcement      |
| `npm run build` (in `client/`) | Production build of the frontend                     |
| `npm test` (in `server/`)      | Run 57 server tests (Jest + Supertest)               |
| `npm test` (in `client/`)      | Run 27 client tests (Jest + Testing Library)         |

---

## API Overview

All API routes are served by Express on port 4000 and proxied through Next.js:

```
POST   /api/auth/login
GET    /api/auth/me
POST   /api/auth/logout
POST   /api/auth/change-password
POST   /api/auth/forgot-password
POST   /api/auth/reset-password

GET    /api/children
POST   /api/children
DELETE /api/children/:id

GET    /api/attendance?date=YYYY-MM-DD
POST   /api/attendance
GET    /api/attendance/export?date=YYYY-MM-DD

GET    /api/messages
POST   /api/messages
PATCH  /api/messages/:id/read

GET    /api/reports
POST   /api/reports          (multipart/form-data with optional photo)

GET    /api/announcements
POST   /api/announcements
DELETE /api/announcements/:id

GET    /api/classes
POST   /api/classes
GET    /api/classes/:id
PUT    /api/classes/:id
DELETE /api/classes/:id
POST   /api/classes/:id/children   (assign child)
DELETE /api/classes/:id/children/:childId
POST   /api/classes/:id/educators  (assign educator)
DELETE /api/classes/:id/educators/:educatorId

GET    /api/guardian/children

GET    /api/admin/stats
GET    /api/admin/users
POST   /api/admin/users
DELETE /api/admin/users/:id
GET    /api/admin/guardian-links
POST   /api/admin/guardian-links
DELETE /api/admin/guardian-links

POST   /api/notifications/subscribe
POST   /api/notifications/send
```

---

## Security Notes

- JWT stored in an HttpOnly, SameSite=strict cookie (Secure flag enabled in production)
- Passwords hashed with bcrypt (cost factor 12)
- `helmet` security headers enabled
- Rate limiting: 10 login attempts / 15 min · 200 API requests / min
- Set a strong, random `JWT_SECRET` before any real deployment

---

See [plan.md](./plan.md) for the full product plan, feature roadmap, and remaining work.
