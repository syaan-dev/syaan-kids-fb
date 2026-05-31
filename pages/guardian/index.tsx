import { useEffect, useState } from "react";

export default function GuardianPage() {
  const [children, setChildren] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, any>>({});
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    fetch("/api/guardian/children")
      .then((r) => r.json())
      .then((j) => {
        setChildren(j.children || []);
      });
    fetch(`/api/attendance?date=${today}`)
      .then((r) => r.json())
      .then((j) => {
        const map: Record<string, any> = {};
        (j.attendance || []).forEach((a: any) => {
          map[a.childId] = a;
        });
        setAttendanceMap(map);
      });
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Guardian Dashboard</h1>
        <p className="text-gray-500">Your children&apos;s overview for {today}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {children.map((c) => {
          const att = attendanceMap[c.id];
          return (
            <div
              key={c.id}
              className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-lg font-bold text-indigo-700">
                  {(c.firstName || "")[0]}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {c.firstName} {c.lastName}
                  </h3>
                  <p className="text-sm text-gray-500">DOB: {c.dob || "—"}</p>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Today&apos;s Attendance</span>
                  {att?.status === "present" && (
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                      Present
                    </span>
                  )}
                  {att?.status === "absent" && (
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                      Absent
                    </span>
                  )}
                  {!att?.status && (
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-xs">
                      Not marked
                    </span>
                  )}
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Allergies</span>
                  <span className="text-gray-900">{c.allergies || "None"}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {children.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          No children linked to your account.
        </div>
      )}
    </div>
  );
}
