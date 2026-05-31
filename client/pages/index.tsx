import Link from "next/link";

export default function Home() {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-xl shadow-sm p-8">
        <h1 className="text-3xl font-bold text-gray-900">Welcome to Syaan Kids</h1>
        <p className="text-gray-600 mt-2">Preschool Management System — MVP</p>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <Link href="/dashboard" className="block p-4 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition">
            <span className="text-2xl">📊</span>
            <p className="mt-1 font-semibold text-indigo-900">Dashboard</p>
          </Link>
          <Link href="/children" className="block p-4 bg-green-50 rounded-lg hover:bg-green-100 transition">
            <span className="text-2xl">👶</span>
            <p className="mt-1 font-semibold text-green-900">Children</p>
          </Link>
          <Link href="/attendance" className="block p-4 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition">
            <span className="text-2xl">✅</span>
            <p className="mt-1 font-semibold text-yellow-900">Attendance</p>
          </Link>
          <Link href="/messages" className="block p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition">
            <span className="text-2xl">💬</span>
            <p className="mt-1 font-semibold text-purple-900">Messages</p>
          </Link>
        </div>

        <div className="mt-6 p-4 bg-gray-50 rounded-lg text-sm text-gray-600">
          <p className="font-medium text-gray-800">Test credentials:</p>
          <p className="mt-1">Admin: admin@example.com / password</p>
          <p>Educator: educator1@example.com / password</p>
          <p>Guardian: guardian1@example.com / password</p>
        </div>
      </div>
    </div>
  );
}
