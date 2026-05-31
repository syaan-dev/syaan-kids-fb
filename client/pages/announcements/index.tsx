import { useState, useEffect } from "react";

interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  authorName: string;
  createdAt: string;
}

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Everyone",
  guardians: "Guardians only",
  educators: "Educators only",
};

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => setRole(j.user?.role ?? ""));
    loadAnnouncements();
  }, []);

  async function loadAnnouncements() {
    setLoading(true);
    const r = await fetch("/api/announcements");
    const j = await r.json();
    setAnnouncements(j.announcements ?? []);
    setLoading(false);
  }

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const r = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, audience }),
    });
    const j = await r.json();
    if (!r.ok) {
      setError(j.error);
      return;
    }
    setTitle("");
    setBody("");
    setAudience("all");
    setSuccess("Announcement posted!");
    setTimeout(() => setSuccess(""), 3000);
    loadAnnouncements();
  }

  async function deleteAnn(id: string) {
    if (!confirm("Delete this announcement?")) return;
    await fetch(`/api/announcements/${id}`, { method: "DELETE" });
    loadAnnouncements();
  }

  return (
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">
          Announcements
        </h1>

        {(role === "admin" || role === "educator") && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="font-semibold text-gray-700 mb-4">
              Post Announcement
            </h2>
            <form onSubmit={post} className="space-y-3">
              <input
                className="w-full border rounded-lg px-3 py-2 text-sm"
                placeholder="Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <textarea
                className="w-full border rounded-lg px-3 py-2 text-sm h-24 resize-none"
                placeholder="Message *"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
              />
              <div className="flex items-center gap-3">
                <label className="text-sm text-gray-600">Audience:</label>
                <select
                  className="border rounded-lg px-3 py-2 text-sm"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                >
                  <option value="all">Everyone</option>
                  <option value="guardians">Guardians only</option>
                  <option value="educators">Educators only</option>
                </select>
              </div>
              {error && <p className="text-red-500 text-sm">{error}</p>}
              {success && <p className="text-green-600 text-sm">{success}</p>}
              <button
                type="submit"
                className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
              >
                Post
              </button>
            </form>
          </div>
        )}

        {loading ? (
          <p className="text-gray-500">Loading…</p>
        ) : announcements.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-8 text-center text-gray-400">
            No announcements yet.
          </div>
        ) : (
          <div className="space-y-4">
            {announcements.map((ann) => (
              <div key={ann.id} className="bg-white rounded-xl shadow p-5">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{ann.title}</h3>
                    <p className="text-sm text-gray-700 mt-1 whitespace-pre-line">
                      {ann.body}
                    </p>
                  </div>
                  {role === "admin" && (
                    <button
                      onClick={() => deleteAnn(ann.id)}
                      className="text-xs text-red-400 hover:text-red-600 shrink-0"
                    >
                      Delete
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-3 text-xs text-gray-400">
                  <span>By {ann.authorName}</span>
                  <span>·</span>
                  <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full">
                    {AUDIENCE_LABELS[ann.audience] ?? ann.audience}
                  </span>
                  <span>·</span>
                  <span>{new Date(ann.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}
