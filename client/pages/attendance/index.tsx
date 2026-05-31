import { useEffect, useState } from "react";

export default function AttendancePage() {
  const [children, setChildren] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [error, setError] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    fetch("/api/children")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setError(j.error);
        else setChildren(j.children || []);
      });
    fetch(`/api/attendance?date=${today}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setError(j.error);
        else setAttendance(j.attendance || []);
      });
  }, []);

  async function exportCSV() {
    try {
      const res = await fetch(`/api/attendance/export?date=${today}`);
      if (!res.ok) return setError("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-${today}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError("Export failed");
    }
  }

  async function mark(childId: string, status: string) {
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId, status }),
    });
    const j = await res.json();
    if (!res.ok) return setError(j.error || "failed");
    setAttendance((prev) => {
      const filtered = prev.filter((a) => a.childId !== childId);
      return [...filtered, j.attendance];
    });
  }

  function getStatus(childId: string) {
    const r = attendance.find((a) => a.childId === childId);
    return r ? r.status : "";
  }

  const presentCount = children.filter(
    (c) => getStatus(c.id) === "present",
  ).length;
  const absentCount = children.filter(
    (c) => getStatus(c.id) === "absent",
  ).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
          <p className="text-gray-500">{today}</p>
        </div>
        <button
          onClick={exportCSV}
          className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800 transition text-sm"
        >
          📥 Export CSV
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-lg p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-gray-900">{children.length}</p>
          <p className="text-xs text-gray-500">Total</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-green-600">{presentCount}</p>
          <p className="text-xs text-gray-500">Present</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-sm text-center">
          <p className="text-2xl font-bold text-red-600">{absentCount}</p>
          <p className="text-xs text-gray-500">Absent</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Child
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {children.map((c) => {
              const status = getStatus(c.id);
              return (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center text-sm font-medium text-indigo-700">
                        {(c.firstName || "")[0]}
                      </div>
                      <span className="font-medium text-gray-900">
                        {c.firstName} {c.lastName}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {status === "present" && (
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                        Present
                      </span>
                    )}
                    {status === "absent" && (
                      <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                        Absent
                      </span>
                    )}
                    {!status && (
                      <span className="px-2 py-1 bg-gray-100 text-gray-500 rounded-full text-xs font-medium">
                        Not marked
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => mark(c.id, "present")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition ${status === "present" ? "bg-green-600 text-white" : "bg-green-50 text-green-700 hover:bg-green-100"}`}
                    >
                      ✓ Present
                    </button>
                    <button
                      onClick={() => mark(c.id, "absent")}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition ${status === "absent" ? "bg-red-600 text-white" : "bg-red-50 text-red-700 hover:bg-red-100"}`}
                    >
                      ✗ Absent
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {children.length === 0 && (
          <p className="p-6 text-center text-gray-400">
            No children registered.
          </p>
        )}
      </div>
    </div>
  );
}
