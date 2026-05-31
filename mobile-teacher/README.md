# Syaan Kids – Teacher App

Flutter companion app for **educators** at Syaan Kids preschool. Provides a focused, educator-specific view of the Syaan Kids platform.

> The **Guardian app** lives in `../mobile/`. This app shares the same backend API.

---

## Features

| Screen            | What educators can do                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**     | Today's greeting, attendance summary (present / absent / not-yet-marked), recent reports, latest announcements                                                                |
| **My Class**      | Search & browse all children assigned to the educator's class, view allergies and guardian contacts at a glance                                                               |
| **Child Detail**  | Three tabs — _Info_ (DOB, allergies, medical notes, guardian contacts with quick message button), _Attendance_ (14-day history), _Reports_ (daily report history + write new) |
| **Attendance**    | Full class roster for any date; per-child **Check-In**, **Check-Out**, **Mark Absent** (with optional reason), **Mark Late**, and **Undo** actions                            |
| **Messages**      | Inbox (read / unread), open messages, reply, compose new message to any guardian                                                                                              |
| **Announcements** | School-wide announcements with expandable cards                                                                                                                               |
| **Profile**       | View name / role, change password, sign out                                                                                                                                   |

---

## API endpoints used

| Method | Path                        | Purpose                                      |
| ------ | --------------------------- | -------------------------------------------- |
| GET    | `/api/auth/me`              | Restore session                              |
| POST   | `/api/auth/login`           | Login (educator/admin role only)             |
| POST   | `/api/auth/logout`          | Logout                                       |
| POST   | `/api/auth/change-password` | Change password                              |
| GET    | `/api/educator/children`    | Class roster                                 |
| GET    | `/api/educator/guardians`   | Guardian list for messaging                  |
| GET    | `/api/attendance?date=`     | Attendance for a date                        |
| POST   | `/api/attendance`           | Create attendance record                     |
| PATCH  | `/api/attendance/:id`       | Update attendance (check-out, status change) |
| GET    | `/api/reports?childId=`     | Daily reports                                |
| POST   | `/api/reports`              | Create daily report                          |
| GET    | `/api/messages`             | Message inbox                                |
| POST   | `/api/messages`             | Send message                                 |
| PATCH  | `/api/messages/:id/read`    | Mark message as read                         |
| GET    | `/api/announcements`        | School announcements                         |

---

## Getting started

```bash
cd mobile-teacher
flutter pub get
flutter run
```

To point at a different backend:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:4000
```

---

## Architecture

Follows the same patterns as the Guardian app (`../mobile/`):

```
lib/
├── main.dart            # MultiProvider bootstrap
├── app.dart             # MaterialApp + teal theme (distinct from guardian violet)
├── core/
│   ├── api/             # Dio HTTP client with cookie management
│   ├── constants.dart   # API base URL
│   ├── models/          # Child (+ Guardian), Attendance, Message, DailyReport, Announcement
│   └── providers/       # AuthProvider (validates educator/admin role)
└── features/
    ├── auth/            # Login screen
    ├── shell/           # Bottom navigation shell (5 tabs)
    ├── home/            # Dashboard
    ├── children/        # Class roster + child detail (Info / Attendance / Reports tabs)
    ├── attendance/       # Full attendance management with per-child actions
    ├── messages/        # Inbox + compose to guardian
    ├── reports/         # Write daily report screen
    ├── announcements/   # School news
    └── profile/         # Profile + change password + logout
```

**State management:** `provider`  
**HTTP:** `dio` + `cookie_jar` (session cookies, same as backend)  
**Theme:** Material 3, teal-600 primary (vs guardian app's violet-700)
