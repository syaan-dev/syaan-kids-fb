import { useEffect, useState } from "react";

export default function MessagesPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [showCompose, setShowCompose] = useState(false);

  useEffect(() => {
    fetch("/api/messages")
      .then((r) => r.json())
      .then((j) => {
        if (j.messages) setMessages(j.messages);
      });
  }, []);

  async function send(e: any) {
    e.preventDefault();
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toEmail, subject, body: text }),
    });
    const j = await res.json();
    if (!res.ok) return setError(j.error || "send failed");
    setMessages((prev) => [j.message, ...prev]);
    setText("");
    setSubject("");
    setToEmail("");
    setShowCompose(false);
  }

  async function markRead(id: string) {
    await fetch("/api/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "mark_read" }),
    });
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, _read: true } : m)),
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
          <p className="text-gray-500">{messages.length} conversations</p>
        </div>
        <button
          onClick={() => setShowCompose(!showCompose)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm"
        >
          {showCompose ? "Cancel" : "✉️ Compose"}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {showCompose && (
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">New Message</h2>
          <form onSubmit={send} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To (email)
              </label>
              <input
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="guardian1@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subject
              </label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Optional subject"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Message
              </label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                required
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
            >
              Send Message
            </button>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className="bg-white rounded-xl shadow-sm p-5 hover:shadow-md transition"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold text-gray-900">
                  {m.subject || "(No subject)"}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  From: {m.fromName || m.fromEmail || m.fromId}
                </p>
                {m.recipients && (
                  <p className="text-sm text-gray-400">
                    To: {m.recipients.map((r: any) => r.email).join(", ")}
                  </p>
                )}
              </div>
              <span className="text-xs text-gray-400">
                {m.createdAt?.slice(0, 10)}
              </span>
            </div>
            <p className="mt-3 text-gray-700 text-sm">{m.body}</p>
            <div className="mt-3 flex items-center gap-3">
              {m.recipients?.some((r: any) => r.readAt) && (
                <span className="text-xs text-green-600">✓ Read</span>
              )}
              <button
                onClick={() => markRead(m.id)}
                className="text-xs text-indigo-600 hover:underline"
              >
                Mark as read
              </button>
            </div>
          </div>
        ))}
        {messages.length === 0 && (
          <p className="text-center text-gray-400 py-8">No messages yet.</p>
        )}
      </div>
    </div>
  );
}
