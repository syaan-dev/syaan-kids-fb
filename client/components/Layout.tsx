import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useState } from "react";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: string;
  roles?: string[];
  section: string;
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "📊", section: "Overview" },
  {
    href: "/children",
    label: "Children",
    icon: "👦",
    roles: ["admin", "educator"],
    section: "Management",
  },
  {
    href: "/attendance",
    label: "Attendance",
    icon: "✅",
    roles: ["admin", "educator"],
    section: "Management",
  },
  {
    href: "/classes",
    label: "Classes",
    icon: "🏫",
    roles: ["admin", "educator"],
    section: "Management",
  },
  { href: "/calendar", label: "Calendar", icon: "📅", section: "Schedule" },
  {
    href: "/events",
    label: "Events",
    icon: "🎉",
    roles: ["admin", "educator"],
    section: "Schedule",
  },
  {
    href: "/schedules",
    label: "Timetable",
    icon: "🕐",
    roles: ["admin", "educator"],
    section: "Schedule",
  },
  {
    href: "/holidays",
    label: "Holidays",
    icon: "🏖️",
    roles: ["admin"],
    section: "Schedule",
  },
  {
    href: "/reports",
    label: "Daily Reports",
    icon: "📋",
    section: "Communication",
  },
  {
    href: "/announcements",
    label: "Announcements",
    icon: "📢",
    section: "Communication",
  },
  {
    href: "/messages",
    label: "Messages",
    icon: "💬",
    section: "Communication",
  },
  {
    href: "/guardian",
    label: "My Children",
    icon: "👨‍👩‍👧",
    roles: ["guardian"],
    section: "Overview",
  },
  {
    href: "/admin",
    label: "Admin",
    icon: "⚙️",
    roles: ["admin"],
    section: "Settings",
  },
  {
    href: "/profile",
    label: "Change Password",
    icon: "🔑",
    section: "Settings",
  },
  {
    href: "/notifications",
    label: "Notifications",
    icon: "🔔",
    section: "Settings",
  },
];

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/children": "Children",
  "/attendance": "Attendance",
  "/classes": "Classes",
  "/calendar": "Calendar",
  "/events": "Events",
  "/schedules": "Timetable",
  "/holidays": "Holidays",
  "/reports": "Daily Reports",
  "/announcements": "Announcements",
  "/messages": "Messages",
  "/guardian": "My Children",
  "/admin": "Admin Panel",
  "/profile": "Account Settings",
  "/notifications": "Notifications",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.user) setUser(j.user);
      })
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  if (router.pathname === "/login") return <>{children}</>;

  const visibleNav = NAV.filter(
    (item) => !item.roles || (user?.role && item.roles.includes(user.role)),
  );

  const sections = Array.from(new Set(visibleNav.map((i) => i.section)));

  const pageTitle =
    Object.entries(PAGE_TITLES).find(
      ([key]) =>
        router.pathname === key || router.pathname.startsWith(key + "/"),
    )?.[1] ?? "Syaan Kids";

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      {/* Sidebar */}
      <aside className="w-60 bg-slate-900 flex flex-col shrink-0 shadow-2xl">
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg text-lg">
              🎒
            </div>
            <div>
              <p className="text-sm font-bold text-white tracking-tight leading-tight">
                Syaan Kids
              </p>
              <p className="text-[10px] text-slate-400 leading-tight">
                Preschool Management
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-4">
          {sections.map((section) => {
            const items = visibleNav.filter((i) => i.section === section);
            return (
              <div key={section}>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 px-3 mb-1">
                  {section}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active =
                      router.pathname === item.href ||
                      router.pathname.startsWith(item.href + "/");
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                          active
                            ? "bg-violet-600 text-white"
                            : "text-slate-400 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        <span className="text-base leading-none w-5 text-center">
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User */}
        <div className="px-4 py-4 border-t border-slate-800">
          {user && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {getInitials(user.name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate leading-tight">
                  {user.name}
                </p>
                <p className="text-xs text-slate-400 capitalize leading-tight">
                  {user.role}
                </p>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="text-slate-500 hover:text-white transition-colors p-1 rounded"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"
                  />
                </svg>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center gap-4 shadow-sm">
          <div>
            <h1 className="text-lg font-semibold text-slate-800 leading-tight">
              {pageTitle}
            </h1>
            <p className="text-xs text-slate-400 leading-tight">
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-8">{children}</main>
      </div>
    </div>
  );
}
