import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";

export default function Dashboard() {
  const [stats, setStats] = useState({
    children: 0,
    presentToday: 0,
    messages: 0,
  });
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) return router.push("/login");
        setUser(j.user);
      });
    const today = new Date().toISOString().slice(0, 10);
    fetch("/api/children")
      .then((r) => r.json())
      .then((j) => {
        setStats((prev) => ({ ...prev, children: j.children?.length || 0 }));
      });
    fetch(`/api/attendance?date=${today}`)
      .then((r) => r.json())
      .then((j) => {
        const present = (j.attendance || []).filter(
          (a: any) => a.status === "present",
        ).length;
        setStats((prev) => ({ ...prev, presentToday: present }));
      });
    fetch("/api/messages")
      .then((r) => r.json())
      .then((j) => {
        setStats((prev) => ({ ...prev, messages: j.messages?.length || 0 }));
      });
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">
          Welcome back{user?.name ? `, ${user.name}` : ""}!
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center text-2xl">
              👶
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {stats.children}
              </p>
              <p className="text-sm text-gray-500">Total Children</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center text-2xl">
              ✅
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {stats.presentToday}
              </p>
              <p className="text-sm text-gray-500">Present Today</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center text-2xl">
              💬
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {stats.messages}
              </p>
              <p className="text-sm text-gray-500">Messages</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/children/"
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm"
          >
            Add Child
          </Link>
          <Link
            href="/attendance/"
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition text-sm"
          >
            Mark Attendance
          </Link>
          <Link
            href="/messages/"
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition text-sm"
          >
            Send Message
          </Link>
        </div>
      </div>
    </div>
  );
}
