import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useState } from "react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/children", label: "Children", icon: "👶" },
  { href: "/attendance", label: "Attendance", icon: "✅" },
  { href: "/messages", label: "Messages", icon: "💬" },
  { href: "/notifications", label: "Notifications", icon: "🔔" },
];

export default function Layout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.user) setUser(j.user);
      });
  }, []);

  async function logout() {
    document.cookie = "token=; Path=/; Max-Age=0";
    router.push("/login");
  }

  if (router.pathname === "/login") return <>{children}</>;

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-indigo-700 text-white flex flex-col">
        <div className="p-6">
          <h1 className="text-xl font-bold">🎒 Syaan Kids</h1>
          <p className="text-indigo-200 text-sm mt-1">Preschool Management</p>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const active = router.pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-indigo-800 text-white"
                    : "text-indigo-100 hover:bg-indigo-600"
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
          {user?.role === "guardian" && (
            <Link
              href="/guardian"
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                router.pathname.startsWith("/guardian")
                  ? "bg-indigo-800 text-white"
                  : "text-indigo-100 hover:bg-indigo-600"
              }`}
            >
              <span>👨‍👩‍👧</span> My Children
            </Link>
          )}
        </nav>
        <div className="p-4 border-t border-indigo-600">
          {user && (
            <div className="text-sm">
              <p className="text-indigo-200">{user.email || user.name}</p>
              <p className="text-indigo-300 text-xs capitalize">{user.role}</p>
              <button
                onClick={logout}
                className="mt-2 text-indigo-200 hover:text-white text-xs underline"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}
