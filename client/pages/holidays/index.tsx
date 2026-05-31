import { useState, useEffect } from "react";

interface Holiday {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  type: string;
}

export default function HolidaysPage() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [role, setRole] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", startDate: "", endDate: "", type: "holiday" });

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setRole(j.user?.role ?? ""));
    loadHolidays();
  }, []);

  async function loadHolidays() {
    const res = await fetch(`/api/holidays?year=${new Date().getFullYear()}`);
    const data = await res.json();
    setHolidays(data.holidays || []);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `/api/holidays/${editingId}` : "/api/holidays";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setShowForm(false);
    setEditingId(null);
    setForm({ title: "", startDate: "", endDate: "", type: "holiday" });
    loadHolidays();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this holiday?")) return;
    await fetch(`/api/holidays/${id}`, { method: "DELETE" });
    loadHolidays();
  }

  function editHoliday(h: Holiday) {
    setForm({ title: h.title, startDate: h.startDate.slice(0, 10), endDate: h.endDate.slice(0, 10), type: h.type });
    setEditingId(h.id);
    setShowForm(true);
  }

  const canManage = role === "admin";
  const typeColors: Record<string, string> = {
    holiday: "bg-green-100 text-green-700",
    closure: "bg-red-100 text-red-700",
    inset_day: "bg-yellow-100 text-yellow-700",
  };

  return (
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">🏖️ Holidays & Closures</h1>
          {canManage && (
            <button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ title: "", startDate: "", endDate: "", type: "holiday" }); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">+ Add Holiday</button>
          )}
        </div>

        {showForm && canManage && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-6 mb-6 space-y-4">
            <h2 className="font-semibold">{editingId ? "Edit Holiday" : "Add Holiday / Closure"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input className="border rounded-lg px-3 py-2" placeholder="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select className="border rounded-lg px-3 py-2" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="holiday">Holiday</option>
                <option value="closure">Closure</option>
                <option value="inset_day">Inset Day</option>
              </select>
              <input className="border rounded-lg px-3 py-2" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              <input className="border rounded-lg px-3 py-2" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">{editingId ? "Update" : "Add"}</button>
              <button type="button" onClick={() => setShowForm(false)} className="border px-4 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        )}

        {holidays.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-2">🏖️</p>
            <p>No holidays or closures listed.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {holidays.map((h) => (
              <div key={h.id} className="bg-white rounded-xl border p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-800">{h.title}</h3>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {h.startDate.slice(0, 10)}
                      {h.endDate.slice(0, 10) !== h.startDate.slice(0, 10) && ` → ${h.endDate.slice(0, 10)}`}
                      <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${typeColors[h.type] || "bg-gray-100"}`}>{h.type.replace("_", " ")}</span>
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex gap-1">
                      <button onClick={() => editHoliday(h)} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded hover:bg-indigo-100">✏️</button>
                      <button onClick={() => handleDelete(h.id)} className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded hover:bg-red-100">🗑️</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
