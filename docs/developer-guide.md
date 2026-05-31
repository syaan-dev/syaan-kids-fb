# Syaan Kids — Developer Guide

A reference for software engineers working on the **Syaan Kids** preschool management platform. Covers architecture, API contracts, data flows, local setup, testing, and how to implement new features across all three services.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Server (Node.js / Express)](#3-server-nodejs--express)
4. [Client (Next.js Web App)](#4-client-nextjs-web-app)
5. [Mobile (Flutter Guardian App)](#5-mobile-flutter-guardian-app)
6. [Authentication Flow](#6-authentication-flow)
7. [Key Feature Flows](#7-key-feature-flows)
8. [Database Schema Overview](#8-database-schema-overview)
9. [Local Development Setup](#9-local-development-setup)
10. [Testing](#10-testing)
11. [Implementing a New Feature](#11-implementing-a-new-feature)
12. [Environment Variables](#12-environment-variables)

---

## 1. Project Overview

| Service    | Technology                             | Role                          | Default Port                                       |
| ---------- | -------------------------------------- | ----------------------------- | -------------------------------------------------- |
| **server** | Node.js · Express · TypeScript · MySQL | REST API + file uploads       | `4000`                                             |
| **client** | Next.js 14 · React 18 · Tailwind CSS   | Admin / Educator web portal   | `3000`                                             |
| **mobile-guardian** | Flutter (Dart) · Provider · Dio        | Guardian companion mobile app | `10.0.2.2:4000` (Android) / `localhost:4000` (iOS) |

All three services are **co-located in a monorepo** and communicate over a single REST API served by the `server`.

### User Roles

| Role       | Access Surface                                             |
| ---------- | ---------------------------------------------------------- |
| `admin`    | Full access — users, classes, children, reports, all CRUD  |
| `educator` | Children, attendance, messages, announcements              |
| `guardian` | Read-only — their linked children, messages, announcements |

---

## 2. System Architecture

### High-Level Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                          Syaan Kids Platform                          │
│                                                                      │
│   ┌───────────────────┐          ┌──────────────────────────────┐    │
│   │   Client (Web)    │          │     Mobile (Flutter)         │    │
│   │  Next.js 14 / TS  │          │  Android · iOS · Web         │    │
│   │  Port 3000        │          │  Dio HTTP Client             │    │
│   └────────┬──────────┘          └─────────────┬────────────────┘    │
│            │  HTTP + HttpOnly Cookie             │ HTTP + HttpOnly Cookie (native: CookieJar)
│            └──────────────┬────────────────────-┘                    │
│                           ▼                                          │
│              ┌─────────────────────────┐                             │
│              │   Server  (Port 4000)   │                             │
│              │   Express · TypeScript  │                             │
│              │                         │                             │
│              │  ┌─────────────────┐   │                             │
│              │  │   JWT Auth MW   │   │                             │
│              │  │  (cookie-based) │   │                             │
│              │  └────────┬────────┘   │                             │
│              │           │            │                             │
│              │  ┌────────▼────────┐   │  ┌──────────────────────┐  │
│              │  │   REST Routes   │   │  │  MySQL Database       │  │
│              │  │  /api/auth      │◄──┼──►  users               │  │
│              │  │  /api/children  │   │  │  children             │  │
│              │  │  /api/attendance│   │  │  classes              │  │
│              │  │  /api/messages  │   │  │  attendance           │  │
│              │  │  /api/reports   │   │  │  messages             │  │
│              │  │  /api/classes   │   │  │  message_recipients   │  │
│              │  │  /api/guardian  │   │  │  announcements        │  │
│              │  │  /api/admin     │   │  │  notifications        │  │
│              │  │  /api/notif..   │   │  │  push_subscriptions   │  │
│              │  │  /api/announce. │   │  │  reports              │  │
│              │  └─────────────────┘   │  │  password_reset_tokens│  │
│              │                         │  └──────────────────────┘  │
│              │  ┌─────────────────┐   │                             │
│              │  │  File Storage   │   │                             │
│              │  │  /uploads       │   │                             │
│              │  └─────────────────┘   │                             │
│              └─────────────────────────┘                             │
└──────────────────────────────────────────────────────────────────────┘
```

### Component Dependency Graph

```
mobile-guardian ──────────────────────────────────────────────────────────────┐
  lib/                                                                │
  ├── core/                                                           │
  │   ├── api/api_client.dart        ← Dio HTTP wrapper               │
  │   ├── constants.dart             ← API base URL                   │
  │   ├── models/                    ← Data models                    │
  │   └── providers/auth_provider.dart ← Auth state (Provider)        │
  └── features/                                                       │
      ├── auth/        shell/        home/        children/           │
      ├── announcements/ messages/  profile/      reports/            │
                                                                      │
client ──────────────────────────────────────────────────────────────┤
  pages/                                                              │
  ├── login.tsx         reset-password.tsx    dashboard.tsx           │
  ├── children/         attendance/           messages/               │
  ├── classes/          guardian/             admin/                  │
  ├── announcements/    notifications/        reports/                │
  └── profile.tsx                                                     │
  components/                                                         │
  └── Layout.tsx                                                      │
                                                                      │
                    ┌──────────────────────────────┐                  │
                    │     server/src/               │◄─────────────────┘
                    │     app.ts                    │
                    │     index.ts                  │
                    │     db/pool.ts                │
                    │     middleware/auth.ts         │
                    │     middleware/rateLimit.ts    │
                    │     routes/*.ts               │
                    └──────────────────────────────┘
```

---

## 3. Server (Node.js / Express)

### Stack

| Concern            | Library                               |
| ------------------ | ------------------------------------- |
| Framework          | Express 4                             |
| Language           | TypeScript 5                          |
| Database           | MySQL 2 (connection pool)             |
| Auth               | JWT (jsonwebtoken) + HttpOnly cookies |
| Password hashing   | bcryptjs (12 rounds)                  |
| Rate limiting      | express-rate-limit                    |
| Security headers   | helmet                                |
| File uploads       | multer                                |
| Push notifications | web-push (VAPID)                      |
| Tests              | Jest + Supertest                      |

### Directory Structure

```
server/
├── src/
│   ├── index.ts              Entry point (creates HTTP server)
│   ├── app.ts                Express app factory (middleware + routes)
│   ├── db/
│   │   └── pool.ts           MySQL connection pool singleton
│   ├── middleware/
│   │   ├── auth.ts           JWT verify, authenticate(), requireRole()
│   │   └── rateLimit.ts      apiLimiter, loginLimiter
│   └── routes/
│       ├── auth.ts           Login, logout, /me, change/forgot/reset-password
│       ├── children.ts       CRUD for child records
│       ├── attendance.ts     Mark attendance, export CSV
│       ├── messages.ts       Internal messaging, mark-read
│       ├── reports.ts        Progress reports
│       ├── classes.ts        Class management
│       ├── guardian.ts       Guardian ↔ child linking
│       ├── admin.ts          User management (admin only)
│       ├── notifications.ts  Web Push subscribe/send
│       └── announcements.ts  School-wide announcements
├── scripts/
│   ├── migrate.ts            Run DB migrations
│   └── seed.ts               Seed development data
└── uploads/                  Persisted uploaded files
```

### API Reference

#### Auth — `/api/auth`

| Method | Path               | Auth | Role | Description                               |
| ------ | ------------------ | ---- | ---- | ----------------------------------------- |
| `POST` | `/login`           | —    | —    | Login; sets `token` cookie                |
| `GET`  | `/me`              | ✅   | any  | Returns current user payload              |
| `POST` | `/logout`          | —    | —    | Clears `token` cookie                     |
| `POST` | `/change-password` | ✅   | any  | Change own password                       |
| `POST` | `/forgot-password` | —    | —    | Generate reset token (dev: returns token) |
| `POST` | `/reset-password`  | —    | —    | Consume token, set new password           |

#### Children — `/api/children`

| Method   | Path   | Auth | Role             | Description         |
| -------- | ------ | ---- | ---------------- | ------------------- |
| `GET`    | `/`    | ✅   | any              | List all children   |
| `POST`   | `/`    | ✅   | admin · educator | Create child record |
| `DELETE` | `/:id` | ✅   | admin            | Delete child        |

#### Attendance — `/api/attendance`

| Method | Path      | Auth | Role             | Description                                    |
| ------ | --------- | ---- | ---------------- | ---------------------------------------------- |
| `GET`  | `/`       | ✅   | any              | Get attendance for a date (`?date=YYYY-MM-DD`) |
| `POST` | `/`       | ✅   | admin · educator | Mark attendance (`present`/`absent`)           |
| `GET`  | `/export` | ✅   | any              | Download CSV for a date                        |

#### Messages — `/api/messages`

| Method  | Path        | Auth | Role | Description                        |
| ------- | ----------- | ---- | ---- | ---------------------------------- |
| `GET`   | `/`         | ✅   | any  | List inbox + sent messages         |
| `POST`  | `/`         | ✅   | any  | Send message to one or more emails |
| `PATCH` | `/:id/read` | ✅   | any  | Mark message as read               |

#### Notifications — `/api/notifications`

| Method | Path         | Auth | Role             | Description                    |
| ------ | ------------ | ---- | ---------------- | ------------------------------ |
| `POST` | `/subscribe` | ✅   | any              | Register Web Push subscription |
| `POST` | `/send`      | ✅   | admin · educator | Push notification to users     |

#### Other Routes

| Prefix               | Route File       | Summary                      |
| -------------------- | ---------------- | ---------------------------- |
| `/api/reports`       | reports.ts       | Progress reports per child   |
| `/api/classes`       | classes.ts       | Class CRUD                   |
| `/api/guardian`      | guardian.ts      | Guardian–child associations  |
| `/api/admin`         | admin.ts         | User management (admin only) |
| `/api/announcements` | announcements.ts | School announcements         |

#### Health Check

```
GET /api/health
→ { ok: true, timestamp: "2024-01-15T10:30:00.000Z" }
```

### Middleware Pipeline

```
Request
  │
  ▼
helmet()                ← Security headers
cors()                  ← Origin whitelist + credentials
cookieParser()          ← Parse cookie header into req.cookies
express.json()          ← Parse JSON body
express.urlencoded()    ← Parse form data
  │
  ▼
/uploads                ← Static file serving
/api/*  → apiLimiter    ← 100 req / 15 min per IP
  │
  ▼
Route handler
  ├── authenticate()    ← Verify JWT from cookie; attach req.user
  └── requireRole()     ← Check req.user.role against allowed roles
  │
  ▼
Global error handler    ← Catch-all: returns { error: message }
```

---

## 4. Client (Next.js Web App)

### Stack

| Concern   | Library                      |
| --------- | ---------------------------- |
| Framework | Next.js 14 (Pages Router)    |
| Language  | TypeScript 5                 |
| Styling   | Tailwind CSS 3               |
| Tests     | Jest + React Testing Library |
| Linting   | ESLint (next/recommended)    |

### Directory Structure

```
client/
├── pages/
│   ├── _app.tsx              App wrapper, global providers
│   ├── index.tsx             Redirect to /login or /dashboard
│   ├── login.tsx             Login page
│   ├── dashboard.tsx         Role-aware dashboard
│   ├── profile.tsx           User profile & password change
│   ├── reset-password.tsx    Password reset flow
│   ├── children/             Child list + detail
│   ├── classes/              Class management
│   ├── attendance/           Daily attendance grid
│   ├── messages/             Inbox + compose
│   ├── guardian/             Guardian management
│   ├── admin/                Admin panel (users)
│   ├── reports/              Progress reports
│   ├── announcements/        Announcements feed
│   └── notifications/        Push notification management
├── components/
│   └── Layout.tsx            Shell: nav sidebar + page wrapper
├── styles/                   Global CSS
└── public/                   Static assets
```

### Page–Role Matrix

| Page             | admin | educator |     guardian      |
| ---------------- | :---: | :------: | :---------------: |
| `/dashboard`     |  ✅   |    ✅    |        ✅         |
| `/children`      |  ✅   |    ✅    |        🔒         |
| `/attendance`    |  ✅   |    ✅    |         —         |
| `/messages`      |  ✅   |    ✅    |        ✅         |
| `/classes`       |  ✅   |    ✅    |         —         |
| `/guardian`      |  ✅   |    —     |         —         |
| `/admin`         |  ✅   |    —     |         —         |
| `/reports`       |  ✅   |    ✅    | ✅ (own children) |
| `/announcements` |  ✅   |    ✅    |        ✅         |
| `/notifications` |  ✅   |    ✅    |         —         |

---

## 5. Mobile (Flutter Guardian App)

### Stack

| Concern          | Library                     |
| ---------------- | --------------------------- |
| Framework        | Flutter 3 (Material Design) |
| Language         | Dart ≥ 3.3                  |
| State management | Provider 6                  |
| HTTP client      | Dio 5 + dio_cookie_manager  |
| Cookies (native) | cookie_jar 4                |
| Images           | cached_network_image 3      |

### Directory Structure

```
mobile-guardian/lib/
├── main.dart                   App entry point; MultiProvider setup
├── app.dart                    MaterialApp routing
├── core/
│   ├── constants.dart          API_BASE_URL (compile-time env)
│   ├── api/
│   │   └── api_client.dart     Dio singleton with cookie management
│   ├── models/
│   │   ├── user.dart
│   │   ├── child.dart
│   │   ├── attendance.dart
│   │   ├── message.dart
│   │   ├── announcement.dart
│   │   └── report.dart
│   └── providers/
│       └── auth_provider.dart  Auth state: login, logout, currentUser
└── features/
    ├── auth/
    │   ├── login_screen.dart
    │   └── forgot_password_screen.dart
    ├── shell/                  Bottom nav + authenticated shell
    ├── home/
    │   └── home_screen.dart    Guardian dashboard
    ├── children/               Child profiles linked to guardian
    ├── announcements/          Announcements feed
    ├── messages/               Inbox + compose
    ├── reports/                Child progress reports
    └── profile/                Account settings
```

### API Client Design

```dart
// ApiClient is a lightweight Dio wrapper.
// - On native (Android/iOS): CookieJar stores the HttpOnly token cookie.
// - On web: browser handles cookies; extra: {'withCredentials': true}.
// - Timeout: connect 10s, receive 15s.
// - validateStatus: (s) => true  ← never throws on HTTP errors; caller checks status.

final response = await apiClient.post('/api/auth/login', data: {...});
if (response.statusCode == 200) { /* success */ }
```

### API Base URL Configuration

```bash
# Android emulator (default)
API_BASE_URL=http://10.0.2.2:4000

# iOS simulator
API_BASE_URL=http://localhost:4000

# Physical device (use your machine's LAN IP)
API_BASE_URL=http://192.168.1.x:4000

# Build with custom URL
flutter run --dart-define=API_BASE_URL=http://your-server:4000
```

---

## 6. Authentication Flow

### Login Flow (applies to both Client and Mobile)

```
User                   Client/Mobile              Server                 MySQL
 │                         │                         │                     │
 │── enter credentials ───►│                         │                     │
 │                         │── POST /api/auth/login ─►│                     │
 │                         │   { email, password }    │── SELECT users ────►│
 │                         │                         │◄─ user row ─────────│
 │                         │                         │── bcrypt.compare()   │
 │                         │                         │── jwt.sign(payload)  │
 │                         │◄─ 200 { user } ─────────│                     │
 │                         │   Set-Cookie: token=JWT  │                     │
 │◄─ redirect dashboard ───│                         │                     │
```

### Per-Request Auth Guard

```
Client Request (cookie: token=JWT)
        │
        ▼
  authenticate() middleware
        │
        ├─ No cookie?      → 401 "not authenticated"
        ├─ Invalid JWT?    → 401 "invalid token"
        └─ Valid JWT       → req.user = { id, email, role, name }
                │
                ▼
        requireRole("admin", "educator")   [optional]
                │
                ├─ role not allowed?  → 403 "forbidden"
                └─ allowed           → route handler
```

### Password Reset Flow

```
User           Client            Server                 MySQL
 │                 │                 │                     │
 │─ forgot pw ───►│                 │                     │
 │                 │── POST /api/auth/forgot-password ────►│
 │                 │   { email }     │── INSERT reset token ►│
 │                 │◄─ 200 { message }│                     │
 │                 │                 │                     │
 │  (email link/token in dev response)                     │
 │─ click reset ──►│                 │                     │
 │                 │── POST /api/auth/reset-password ──────►│
 │                 │   { token, newPassword }│── UPDATE pw ─►│
 │                 │◄─ 200 { ok: true } ─────│              │
```

---

## 7. Key Feature Flows

### Attendance Marking

```
Educator (Client/Mobile)            Server                  MySQL
        │                               │                     │
        │── GET /api/children ──────────►│── SELECT children ──►│
        │◄─ { children: [...] } ─────────│◄────────────────────│
        │                               │                     │
        │  [for each child: mark present/absent]              │
        │── POST /api/attendance ───────►│                     │
        │   { childId, status, date }    │── INSERT attendance  │
        │                               │   ON DUPLICATE KEY   │
        │                               │   UPDATE ───────────►│
        │◄─ 201 { attendance: {...} } ───│◄────────────────────│
        │                               │                     │
        │── GET /api/attendance/export ─►│── SELECT + join ────►│
        │◄─ CSV download ────────────────│◄────────────────────│
```

### Messaging

```
Sender                          Server                      MySQL
  │                                 │                           │
  │── POST /api/messages ───────────►│                           │
  │   { toEmail, subject, body }     │── SELECT users by email ──►│
  │                                 │── INSERT messages ─────────►│
  │                                 │── INSERT message_recipients─►│
  │◄─ 201 { message } ──────────────│                           │
  │                                 │                           │
Recipient                           │                           │
  │── GET /api/messages ────────────►│── SELECT messages ─────────►│
  │                                 │   JOIN message_recipients   │
  │◄─ { messages: [...] } ──────────│◄──────────────────────────│
  │── PATCH /api/messages/:id/read ─►│── UPDATE readAt ────────────►│
  │◄─ { ok: true } ─────────────────│                           │
```

### Push Notifications

```
Browser/PWA                  Server                        Web Push Service
     │                           │                               │
     │── POST /api/notifications  │                               │
     │   /subscribe               │── INSERT push_subscriptions ──►DB
     │   { subscription }         │                               │
     │◄─ { ok: true } ────────────│                               │
     │                           │                               │
Admin/Educator                   │                               │
     │── POST /api/notifications  │                               │
     │   /send                    │── SELECT push_subscriptions    │
     │   { title, body, userIds } │── webpush.sendNotification() ─►│
     │                           │                   ┌───────────┘
     │◄─ { ok: true, sent: N } ───│                   │
     │                           │               Push message ───►Browser
```

---

## 8. Database Schema Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌───────────────────┐
│     users        │     │    children      │     │     classes        │
├─────────────────┤     ├─────────────────┤     ├───────────────────┤
│ id (UUID PK)     │     │ id (UUID PK)     │     │ id (UUID PK)       │
│ name            │     │ firstName        │     │ name              │
│ email (unique)  │     │ lastName         │     │ educatorId (FK→users)│
│ passwordHash    │     │ dob              │     │ createdAt         │
│ role            │     │ allergies        │     └───────────────────┘
│ createdAt       │     │ classId (FK→classes)│
└────────┬────────┘     │ createdAt        │
         │               └────────┬────────┘
         │                        │
┌────────▼────────┐     ┌────────▼────────┐     ┌───────────────────┐
│    messages      │     │   attendance    │     │     reports        │
├─────────────────┤     ├─────────────────┤     ├───────────────────┤
│ id (UUID PK)     │     │ id (UUID PK)     │     │ id (UUID PK)       │
│ fromId (FK)     │     │ childId (FK)     │     │ childId (FK)       │
│ subject         │     │ date            │     │ educatorId (FK)    │
│ body            │     │ status          │     │ content            │
│ createdAt       │     │ markedBy (FK)   │     │ createdAt          │
└─────────────────┘     │ createdAt       │     └───────────────────┘
                        │ UNIQUE(childId,date)│
┌─────────────────┐     └─────────────────┘     ┌───────────────────┐
│ message_recipients│                             │  announcements    │
├─────────────────┤     ┌─────────────────┐     ├───────────────────┤
│ messageId (FK)   │     │ guardian_children│     │ id (UUID PK)       │
│ userId (FK)     │     ├─────────────────┤     │ authorId (FK)      │
│ readAt          │     │ guardianId (FK)  │     │ title             │
└─────────────────┘     │ childId (FK)    │     │ body              │
                        └─────────────────┘     │ createdAt         │
                                                └───────────────────┘
┌─────────────────────────┐     ┌────────────────────────────────────┐
│  password_reset_tokens  │     │        push_subscriptions          │
├─────────────────────────┤     ├────────────────────────────────────┤
│ id (UUID PK)             │     │ id (UUID PK)                        │
│ userId (FK)             │     │ userId (FK)                        │
│ token (unique)          │     │ subscription (JSON)                │
│ expiresAt               │     │ createdAt                          │
│ usedAt                  │     └────────────────────────────────────┘
└─────────────────────────┘
```

---

## 9. Local Development Setup

### Prerequisites

- **Node.js** ≥ 20
- **MySQL** 8.x (or Docker)
- **Flutter** SDK ≥ 3.3 (+ Android Studio / Xcode for mobile targets)

### 1 — Clone & Root Install

```bash
git clone <repo-url>
cd syaan-kids-fb
npm install         # root workspace scripts (if any)
```

### 2 — Server

```bash
cd server
cp .env.example .env    # or create .env (see §12)

npm install
npm run migrate         # creates all tables
npm run seed            # seeds dev users / sample data
npm run dev             # ts-node + nodemon on :4000
```

### 3 — Client

```bash
cd client
cp .env.local.example .env.local

npm install
npm run dev             # Next.js on :3000
```

Visit `http://localhost:3000` — login with seeded credentials.

### 4 — Mobile

```bash
cd mobile-guardian
flutter pub get

# Android emulator (API_BASE_URL defaults to 10.0.2.2:4000)
flutter run

# iOS simulator
flutter run --dart-define=API_BASE_URL=http://localhost:4000

# Physical device (replace with your LAN IP)
flutter run --dart-define=API_BASE_URL=http://192.168.1.x:4000
```

### Running Everything at Once

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm run dev

# Terminal 3
cd mobile-guardian && flutter run
```

---

## 10. Testing

### Server Tests

```bash
cd server

npm test                  # Jest + Supertest (runs serially with --runInBand)
npm run test:coverage     # with coverage report
```

Test files live in `server/src/__tests__/`.  
Each test suite spins up the Express app via `supertest(app)` without starting a real HTTP server.

**Pattern for a new route test:**

```typescript
// server/src/__tests__/myFeature.test.ts
import request from "supertest";
import app from "../app";

describe("GET /api/my-feature", () => {
  it("returns 401 when unauthenticated", async () => {
    const res = await request(app).get("/api/my-feature");
    expect(res.status).toBe(401);
  });

  it("returns data for authenticated user", async () => {
    // 1. Login to get a cookie
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@example.com", password: "password123" });
    const cookie = loginRes.headers["set-cookie"];

    // 2. Call the protected route
    const res = await request(app).get("/api/my-feature").set("Cookie", cookie);
    expect(res.status).toBe(200);
  });
});
```

### Client Tests

```bash
cd client

npm test                  # Jest + React Testing Library
npm run test:coverage
```

Test files live in `client/__tests__/`. Use `@testing-library/react` to render pages and assert on DOM.

**Pattern for a new page test:**

```tsx
// client/__tests__/MyFeature.test.tsx
import { render, screen } from "@testing-library/react";
import MyFeaturePage from "../pages/my-feature";

describe("MyFeature page", () => {
  it("renders the heading", () => {
    render(<MyFeaturePage />);
    expect(
      screen.getByRole("heading", { name: /my feature/i }),
    ).toBeInTheDocument();
  });
});
```

### Mobile Tests

```bash
cd mobile-guardian

flutter test              # unit + widget tests
flutter test --coverage   # generates coverage/lcov.info
```

Test files live in `mobile-guardian/test/`. Use `flutter_test` for widgets and unit tests.

**Pattern for a new feature test:**

```dart
// mobile-guardian/test/my_feature_test.dart
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('MyFeature', () {
    test('parses model correctly', () {
      final model = MyModel.fromJson({'id': '1', 'name': 'Test'});
      expect(model.name, equals('Test'));
    });
  });
}
```

---

## 11. Implementing a New Feature

Follow this checklist for any new feature (e.g., "Parent Pickup Tracking"):

### Step 1 — Define the API Contract

Decide the HTTP method, path, request body, response shape, and required role.

```
POST /api/pickups
Body: { childId, guardianId, scheduledAt }
Auth: educator, admin
Response: 201 { pickup: { id, childId, guardianId, scheduledAt } }
```

### Step 2 — Server: Add the Route

```typescript
// server/src/routes/pickups.ts
import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    const { childId, guardianId, scheduledAt } = req.body;
    if (!childId || !guardianId || !scheduledAt) {
      res
        .status(400)
        .json({ error: "childId, guardianId, scheduledAt required" });
      return;
    }
    const id = randomUUID();
    await getPool().execute(
      "INSERT INTO pickups (id, childId, guardianId, scheduledAt) VALUES (?, ?, ?, ?)",
      [id, childId, guardianId, scheduledAt],
    );
    const [[pickup]] = (await getPool().execute(
      "SELECT * FROM pickups WHERE id = ?",
      [id],
    )) as any[];
    res.status(201).json({ pickup });
  },
);

export default router;
```

### Step 3 — Register the Route in `app.ts`

```typescript
// server/src/app.ts  (add these two lines)
import pickupsRouter from "./routes/pickups";
app.use("/api/pickups", pickupsRouter);
```

### Step 4 — Add the DB Migration

```typescript
// server/scripts/migrate.ts  (add to migration list)
await pool.execute(`
  CREATE TABLE IF NOT EXISTS pickups (
    id CHAR(36) PRIMARY KEY,
    childId CHAR(36) NOT NULL,
    guardianId CHAR(36) NOT NULL,
    scheduledAt DATETIME NOT NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (childId) REFERENCES children(id) ON DELETE CASCADE,
    FOREIGN KEY (guardianId) REFERENCES users(id) ON DELETE CASCADE
  )
`);
```

Run: `cd server && npm run migrate`

### Step 5 — Write the Server Test

```typescript
// server/src/__tests__/pickups.test.ts
import request from "supertest";
import app from "../app";

describe("POST /api/pickups", () => {
  it("requires auth", async () => {
    const res = await request(app).post("/api/pickups").send({});
    expect(res.status).toBe(401);
  });
  // ... more cases
});
```

### Step 6 — Client: Add the Page

```
client/pages/pickups/
├── index.tsx       List / dashboard view
└── [id].tsx        Detail view (optional)
```

```tsx
// client/pages/pickups/index.tsx
import { useEffect, useState } from "react";
import Layout from "../../components/Layout";

export default function PickupsPage() {
  const [pickups, setPickups] = useState([]);
  useEffect(() => {
    fetch("/api/pickups", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setPickups(d.pickups));
  }, []);
  return (
    <Layout>
      <h1>Pickups</h1>
      {/* render list */}
    </Layout>
  );
}
```

Add a nav link in `components/Layout.tsx`.

### Step 7 — Mobile: Add the Feature

```
mobile-guardian/lib/
├── core/models/pickup.dart          ← Data model
└── features/pickups/
    ├── pickups_screen.dart          ← UI
    └── pickups_provider.dart        ← State + API calls (optional)
```

```dart
// mobile-guardian/lib/core/models/pickup.dart
class Pickup {
  final String id, childId, guardianId, scheduledAt;
  Pickup({required this.id, required this.childId,
          required this.guardianId, required this.scheduledAt});
  factory Pickup.fromJson(Map<String, dynamic> j) => Pickup(
    id: j['id'], childId: j['childId'],
    guardianId: j['guardianId'], scheduledAt: j['scheduledAt'],
  );
}
```

Wire the screen into `app.dart` routing and `shell/` bottom nav (if applicable).

### Step 8 — Add Mobile/Client Tests

Write tests for the new model, screen, or component as described in §10.

---

## 12. Environment Variables

### Server (`server/.env`)

| Variable            | Required | Default                           | Description                          |
| ------------------- | -------- | --------------------------------- | ------------------------------------ |
| `PORT`              | No       | `4000`                            | HTTP server port                     |
| `DB_HOST`           | Yes      | —                                 | MySQL host                           |
| `DB_PORT`           | No       | `3306`                            | MySQL port                           |
| `DB_USER`           | Yes      | —                                 | MySQL user                           |
| `DB_PASSWORD`       | Yes      | —                                 | MySQL password                       |
| `DB_NAME`           | Yes      | —                                 | Database name                        |
| `JWT_SECRET`        | Yes      | `dev-secret-change-in-production` | JWT signing key                      |
| `CLIENT_URL`        | No       | `http://localhost:3000`           | Comma-separated allowed CORS origins |
| `NODE_ENV`          | No       | `development`                     | `production` enables secure cookies  |
| `VAPID_PUBLIC_KEY`  | No       | —                                 | Web Push public key                  |
| `VAPID_PRIVATE_KEY` | No       | —                                 | Web Push private key                 |
| `EMAIL_FROM`        | No       | `admin@example.com`               | mailto: in VAPID details             |

### Client (`client/.env.local`)

| Variable              | Required | Default    | Description                            |
| --------------------- | -------- | ---------- | -------------------------------------- |
| `NEXT_PUBLIC_API_URL` | No       | (relative) | API base URL for SSR or absolute calls |

### Mobile (compile-time `--dart-define`)

| Variable       | Default                | Description  |
| -------------- | ---------------------- | ------------ |
| `API_BASE_URL` | `http://10.0.2.2:4000` | API base URL |

---

## Appendix: Quick Reference

### Useful npm Scripts

| Service | Command             | Description                |
| ------- | ------------------- | -------------------------- |
| server  | `npm run dev`       | Start with hot reload      |
| server  | `npm run migrate`   | Run DB migrations          |
| server  | `npm run seed`      | Seed dev data              |
| server  | `npm test`          | Run all tests              |
| client  | `npm run dev`       | Start Next.js dev server   |
| client  | `npm test`          | Run Jest tests             |
| client  | `npm run lint`      | ESLint                     |
| mobile-guardian  | `flutter run`       | Launch on connected device |
| mobile-guardian  | `flutter test`      | Run all tests              |
| mobile-guardian  | `flutter build apk` | Build Android release      |
| mobile-guardian  | `flutter build ios` | Build iOS release          |

### JWT Token Structure

```json
{
  "id": "uuid-v4",
  "email": "user@example.com",
  "role": "admin | educator | guardian",
  "name": "Display Name",
  "iat": 1705312200,
  "exp": 1705917000
}
```

Token is stored in an **HttpOnly, SameSite=Strict** cookie (`token`).  
Expires in **7 days**. Refresh by logging in again.

### Rate Limits

| Limiter        | Window | Max Requests | Applied To             |
| -------------- | ------ | ------------ | ---------------------- |
| `apiLimiter`   | 15 min | 100          | All `/api/*` routes    |
| `loginLimiter` | 15 min | 10           | `POST /api/auth/login` |
