import { useState, useEffect } from "react";

interface Schedule {
  id: string;
  classId: string;
  className?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  activity: string;
  location?: string;
}

interface ClassItem {
  id: string;
  name: string;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [role, setRole] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ classId: "", dayOfWeek: "1", startTime: "09:00", endTime: "10:00", activity: "", location: "" });

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setRole(j.user?.role ?? ""));
    fetch("/api/classes").then((r) => r.json()).then((j) => {
      const cls = j.classes || [];
      setClasses(cls);
      if (cls.length > 0) setSelectedClass(cls[0].id);
    });
  }, []);

  useEffect(() => {
    if (selectedClass) loadSchedules();
  }, [selectedClass]);

  async function loadSchedules() {
    const res = await fetch(`/api/schedules?classId=${selectedClass}`);
    const data = await res.json();
    setSchedules(data.schedules || []);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `/api/schedules/${editingId}` : "/api/schedules";
    const body = { ...form, dayOfWeek: parseInt(form.dayOfWeek), classId: form.classId || selectedClass };
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setShowForm(false);
    setEditingId(null);
    setForm({ classId: "", dayOfWeek: "1", startTime: "09:00", endTime: "10:00", activity: "", location: "" });
    loadSchedules();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this schedule entry?")) return;
    await fetch(`/api/schedules/${id}`, { method: "DELETE" });
    loadSchedules();
  }

  function editSchedule(s: Schedule) {
    setForm({ classId: s.classId, dayOfWeek: String(s.dayOfWeek), startTime: s.startTime, endTime: s.endTime, activity: s.activity, location: s.location || "" });
    setEditingId(s.id);
    setShowForm(true);
  }

  const canManage = role === "admin" || role === "educator";

  // Group by day
  const byDay: Record<number, Schedule[]> = {};
  schedules.forEach((s) => {
    if (!byDay[s.dayOfWeek]) byDay[s.dayOfWeek] = [];
    byDay[s.dayOfWeek].push(s);
  });

  return (
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">🕐 Class Timetable</h1>
          <div className="flex items-center gap-3">
            <select className="border rounded-lg px-3 py-2 text-sm" value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {canManage && (
              <button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ classId: selectedClass, dayOfWeek: "1", startTime: "09:00", endTime: "10:00", activity: "", location: "" }); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">+ Add Slot</button>
            )}
          </div>
        </div>

        {showForm && canManage && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-6 mb-6 space-y-4">
            <h2 className="font-semibold">{editingId ? "Edit Schedule" : "Add Schedule Entry"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <select className="border rounded-lg px-3 py-2" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
              <input className="border rounded-lg px-3 py-2" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
              <input className="border rounded-lg px-3 py-2" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input className="border rounded-lg px-3 py-2" placeholder="Activity (e.g. Math, Free Play)" required value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} />
              <input className="border rounded-lg px-3 py-2" placeholder="Location (optional)" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">{editingId ? "Update" : "Add"}</button>
              <button type="button" onClick={() => setShowForm(false)} className="border px-4 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        )}

        {schedules.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-2">🕐</p>
            <p>No schedule entries for this class.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 0, 6].filter((d) => byDay[d]).map((day) => (
              <div key={day} className="bg-white rounded-xl border overflow-hidden">
                <div className="bg-gray-50 px-4 py-2 border-b">
                  <h3 className="font-semibold text-sm text-gray-700">{DAY_NAMES[day]}</h3>
                </div>
                <div className="divide-y">
                  {byDay[day].sort((a, b) => a.startTime.localeCompare(b.startTime)).map((s) => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3">
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-indigo-600 font-mono w-28">{s.startTime} – {s.endTime}</span>
                        <span className="font-medium text-gray-800">{s.activity}</span>
                        {s.location && <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{s.location}</span>}
                      </div>
                      {canManage && (
                        <div className="flex gap-1">
                          <button onClick={() => editSchedule(s)} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded hover:bg-indigo-100">✏️</button>
                          <button onClick={() => handleDelete(s.id)} className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded hover:bg-red-100">🗑️</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
