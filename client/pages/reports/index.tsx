import { useEffect, useState } from "react";

const moodEmoji: Record<string, string> = {
  happy: "😊",
  neutral: "😐",
  sad: "😢",
};
const moodColor: Record<string, string> = {
  happy: "bg-green-100 text-green-700",
  neutral: "bg-yellow-100 text-yellow-700",
  sad: "bg-red-100 text-red-700",
};

export default function ReportsPage() {
  const [children, setChildren] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [childId, setChildId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [mood, setMood] = useState("neutral");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => setUser(j.user));
    fetch("/api/children")
      .then((r) => r.json())
      .then((j) => setChildren(j.children || []));
    fetch("/api/reports")
      .then((r) => r.json())
      .then((j) => setReports(j.reports || []));
  }, []);

  async function submit(e: any) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const fd = new FormData();
    fd.append("childId", childId);
    fd.append("date", date);
    fd.append("mood", mood);
    fd.append("notes", notes);
    if (photo) fd.append("photo", photo);

    const res = await fetch("/api/reports", { method: "POST", body: fd });
    const j = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(j.error || "Failed to save report");
      return;
    }
    setReports((prev) => [j.report, ...prev]);
    setShowForm(false);
    setNotes("");
    setPhoto(null);
  }

  const canCreate = user?.role === "admin" || user?.role === "educator";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Daily Reports</h1>
          <p className="text-gray-500">
            Activity and mood updates for children
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm"
          >
            {showForm ? "Cancel" : "+ New Report"}
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Create Daily Report</h2>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Child
                </label>
                <select
                  value={childId}
                  onChange={(e) => setChildId(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="">Select child...</option>
                  {children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mood
              </label>
              <div className="flex gap-3">
                {(["happy", "neutral", "sad"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border-2 transition ${mood === m ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-gray-200 hover:border-gray-300"}`}
                  >
                    {moodEmoji[m]} {m.charAt(0).toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="How was the child today?"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Photo (optional, max 5MB)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                className="text-sm text-gray-600"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Report"}
            </button>
          </form>
        </div>
      )}

      <div className="space-y-4">
        {reports.map((r: any) => (
          <div key={r.id} className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center text-sm font-bold text-indigo-700">
                    {(r.firstName || "")[0]}
                  </div>
                  <h3 className="font-semibold text-gray-900">
                    {r.firstName} {r.lastName}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${moodColor[r.mood] || moodColor.neutral}`}
                  >
                    {moodEmoji[r.mood]} {r.mood}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1 ml-11">
                  By {r.authorName} · {String(r.date).slice(0, 10)}
                </p>
              </div>
            </div>
            {r.notes && (
              <p className="mt-3 text-gray-700 text-sm ml-11">{r.notes}</p>
            )}
            {r.photoPath && (
              <img
                src={`/${r.photoPath}`}
                alt="Report photo"
                className="mt-3 ml-11 rounded-lg max-h-48 object-cover"
              />
            )}
          </div>
        ))}
        {reports.length === 0 && (
          <p className="text-center text-gray-400 py-10">No reports yet.</p>
        )}
      </div>
    </div>
  );
}
