# Syaan Kids — Guardian Flutter App

A Flutter application for parents/guardians to stay connected with their child's preschool.

## Features

| Screen            | Description                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------- |
| **Login**         | Email + password sign-in, forgot password flow                                           |
| **Home**          | Dashboard with today's attendance, recent reports, unread messages, latest announcements |
| **Children**      | List of linked children with age, class, allergy info                                    |
| **Child Detail**  | Per-child attendance history (last 7 days) + daily reports                               |
| **Daily Reports** | Feed of educator observations with mood indicator                                        |
| **Messages**      | Inbox + compose message to educators                                                     |
| **Announcements** | School news feed                                                                         |
| **Profile**       | Change password, sign out                                                                |

## Tech Stack

- **Flutter** 3.x with Material 3 design
- **Dio** + **CookieJar** — HTTP client with automatic session cookie management
- **Provider** — lightweight state management
- **intl** — date formatting

## Prerequisites

1. [Flutter SDK](https://docs.flutter.dev/get-started/install) ≥ 3.3.0
2. Syaan Kids backend server running (see `../server/`)
3. Android Studio / Xcode for running on emulator or device

## Setup

### 1. Scaffold the platform files (first time only)

The `lib/` code is ready; you just need Flutter to generate the platform boilerplate:

```bash
cd mobile
flutter create . --project-name syaan_kids --org com.syaankids
```

> This generates `android/`, `ios/`, `web/` etc. without touching your existing `lib/` files.

### 2. Install dependencies

```bash
flutter pub get
```

### 3. Configure the API base URL

Edit `lib/core/constants.dart`:

```dart
// Android emulator → host machine
static const String baseUrl = 'http://10.0.2.2:4000';

// iOS simulator → host machine
static const String baseUrl = 'http://localhost:4000';

// Physical device → your machine's LAN IP
static const String baseUrl = 'http://192.168.1.X:4000';
```

Or pass it at build time:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:4000
```

### 4. Allow HTTP (cleartext) traffic for development

**Android** — add to `android/app/src/main/AndroidManifest.xml` inside `<application>`:

```xml
android:usesCleartextTraffic="true"
```

**iOS** — add to `ios/Runner/Info.plist`:

```xml
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
</dict>
```

> Remove these before production — use HTTPS instead.

### 5. Start the backend

```bash
# from the repo root
npm run dev
```

This starts the API on port 4000.

### 6. Run the Flutter app

```bash
flutter run
```

or

```bash
flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:4000
```

## Demo Accounts (Guardian role)

| Email                 | Password | Linked children           |
| --------------------- | -------- | ------------------------- |
| guardian1@example.com | password | Alice Anderson, Bob Brown |

## Project Structure

```
lib/
├── main.dart                  # Entry point + providers
├── app.dart                   # MaterialApp + auth routing
├── core/
│   ├── constants.dart         # API base URL
│   ├── api/api_client.dart    # Dio + CookieJar HTTP client
│   ├── models/                # Data models (Child, Report, etc.)
│   └── providers/
│       └── auth_provider.dart # Login / logout / change password
└── features/
    ├── auth/                  # Login + forgot password screens
    ├── shell/main_shell.dart  # Bottom navigation wrapper
    ├── home/                  # Dashboard screen
    ├── children/              # Children list + detail
    ├── reports/               # Daily reports feed
    ├── messages/              # Inbox + compose
    ├── announcements/         # Announcements feed
    └── profile/               # Profile + change password
```

## Architecture Notes

- **Session cookies**: The Express backend sets an HttpOnly `token` cookie on login. `CookieJar` stores it in memory and automatically sends it on every subsequent request.
- **Cookie persistence**: Currently uses in-memory `CookieJar` (user must re-login after app restart). To persist across restarts, replace with `PersistCookieJar` + `path_provider`.
- **Guardian role only**: This app is scoped to the `guardian` role. Admins and educators use the web app at http://localhost:3000.
