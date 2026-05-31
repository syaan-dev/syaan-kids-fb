import { useState, useEffect } from "react";

interface Event {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  classId?: string;
  className?: string;
  createdByName?: string;
}

interface Rsvp {
  userId: string;
  name: string;
  email: string;
  status: string;
}

interface ClassItem {
  id: string;
  name: string;
}

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [role, setRole] = useState("");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewRsvps, setViewRsvps] = useState<{ eventId: string; title: string; rsvps: Rsvp[] } | null>(null);
  const [form, setForm] = useState({ title: "", description: "", startDate: "", endDate: "", classId: "" });

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setRole(j.user?.role ?? ""));
    loadEvents();
    fetch("/api/classes").then((r) => r.json()).then((j) => setClasses(j.classes || []));
  }, []);

  async function loadEvents() {
    const now = new Date();
    const res = await fetch(`/api/events?year=${now.getFullYear()}&month=${now.getMonth() + 1}`);
    const data = await res.json();
    setEvents(data.events || []);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `/api/events/${editingId}` : "/api/events";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setShowForm(false);
    setEditingId(null);
    setForm({ title: "", description: "", startDate: "", endDate: "", classId: "" });
    loadEvents();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this event?")) return;
    await fetch(`/api/events/${id}`, { method: "DELETE" });
    loadEvents();
  }

  async function showRsvpList(ev: Event) {
    const res = await fetch(`/api/events/${ev.id}/rsvps`);
    const data = await res.json();
    setViewRsvps({ eventId: ev.id, title: ev.title, rsvps: data.rsvps || [] });
  }

  function editEvent(ev: Event) {
    setForm({ title: ev.title, description: ev.description || "", startDate: ev.startDate.slice(0, 10), endDate: (ev.endDate || ev.startDate).slice(0, 10), classId: ev.classId || "" });
    setEditingId(ev.id);
    setShowForm(true);
  }

  const canManage = role === "admin" || role === "educator";

  return (
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-800">📋 School Events</h1>
          {canManage && (
            <button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ title: "", description: "", startDate: "", endDate: "", classId: "" }); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">+ New Event</button>
          )}
        </div>

        {showForm && canManage && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-6 mb-6 space-y-4">
            <h2 className="font-semibold">{editingId ? "Edit Event" : "Create Event"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input className="border rounded-lg px-3 py-2" placeholder="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select className="border rounded-lg px-3 py-2" value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="">All classes (school-wide)</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input className="border rounded-lg px-3 py-2" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              <input className="border rounded-lg px-3 py-2" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
            <textarea className="border rounded-lg px-3 py-2 w-full" rows={3} placeholder="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex gap-2">
              <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">{editingId ? "Update" : "Create"}</button>
              <button type="button" onClick={() => setShowForm(false)} className="border px-4 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </form>
        )}

        {viewRsvps && (
          <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setViewRsvps(null)}>
            <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 max-h-[70vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
              <h2 className="font-bold text-lg mb-4">RSVPs — {viewRsvps.title}</h2>
              {viewRsvps.rsvps.length === 0 ? (
                <p className="text-gray-400 text-sm">No RSVPs yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left border-b"><th className="py-1">Name</th><th>Status</th></tr></thead>
                  <tbody>
                    {viewRsvps.rsvps.map((r) => (
                      <tr key={r.userId} className="border-b last:border-0">
                        <td className="py-1.5">{r.name}</td>
                        <td><span className={`px-2 py-0.5 rounded-full text-xs ${r.status === "attending" ? "bg-green-100 text-green-700" : r.status === "declined" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>{r.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <button onClick={() => setViewRsvps(null)} className="mt-4 border px-3 py-1 rounded text-sm hover:bg-gray-50">Close</button>
            </div>
          </div>
        )}

        {events.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-2">📋</p>
            <p>No upcoming events.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="bg-white rounded-xl border p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-800">{ev.title}</h3>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {ev.startDate.slice(0, 10)}
                      {ev.endDate && ev.endDate.slice(0, 10) !== ev.startDate.slice(0, 10) && ` → ${ev.endDate.slice(0, 10)}`}
                      {ev.className && <span className="ml-2 bg-gray-100 px-2 rounded-full text-xs">{ev.className}</span>}
                    </p>
                    {ev.description && <p className="text-sm text-gray-600 mt-2">{ev.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    {canManage && (
                      <>
                        <button onClick={() => showRsvpList(ev)} className="text-xs bg-gray-100 px-2 py-1 rounded hover:bg-gray-200" title="View RSVPs">📊</button>
                        <button onClick={() => editEvent(ev)} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded hover:bg-indigo-100">✏️</button>
                        {role === "admin" && <button onClick={() => handleDelete(ev.id)} className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded hover:bg-red-100">🗑️</button>}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
