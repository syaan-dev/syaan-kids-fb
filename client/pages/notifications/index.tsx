import { useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  if (!base64String) return new Uint8Array();
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i)
    outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export default function NotificationsPage() {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  async function subscribe() {
    if (!("serviceWorker" in navigator)) {
      setStatus("error: Service workers not supported");
      return;
    }
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          process.env.NEXT_PUBLIC_VAPID_KEY || "",
        ),
      });
      const res = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub }),
      });
      if (!res.ok) throw new Error("Subscribe request failed");
      setStatus("✅ Subscribed to push notifications");
    } catch (e: any) {
      setStatus(`❌ ${e.message}`);
    }
    setLoading(false);
  }

  async function sendTest() {
    setLoading(true);
    const res = await fetch("/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Test Notification",
        body: "This is a test from Syaan Kids!",
      }),
    });
    const j = await res.json();
    setStatus(
      res.ok
        ? `✅ ${j.note || `Sent to ${j.sent} device(s)`}`
        : `❌ ${j.error}`,
    );
    setLoading(false);
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        <p className="text-gray-500">Manage push notification subscriptions</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 max-w-lg">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">
          Push Notifications
        </h2>
        <p className="text-sm text-gray-500 mb-4">
          Subscribe to receive real-time updates on your device.
        </p>

        {status && (
          <div
            className={`mb-4 p-3 rounded-lg text-sm ${status.startsWith("✅") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
          >
            {status}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={subscribe}
            disabled={loading}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm disabled:opacity-50"
          >
            🔔 Subscribe
          </button>
          <button
            onClick={sendTest}
            disabled={loading}
            className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800 transition text-sm disabled:opacity-50"
          >
            📤 Send Test
          </button>
        </div>

        <div className="mt-4 p-3 bg-amber-50 rounded-lg text-xs text-amber-700">
          <strong>Note:</strong> VAPID keys must be configured in server/.env
          for push notifications to work.
        </div>
      </div>
    </div>
  );
}
