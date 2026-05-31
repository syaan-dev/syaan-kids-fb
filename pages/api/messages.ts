import type { NextApiRequest, NextApiResponse } from "next";
import { verifyToken } from "../../lib/auth";
import { getDb } from "../../lib/db";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const cookie = req.headers.cookie;
  if (!cookie) return res.status(401).json({ error: "not authenticated" });
  const m = cookie.match(/token=([^;]+)/);
  const token = m ? m[1] : null;
  if (!token) return res.status(401).json({ error: "not authenticated" });
  const payload: any = verifyToken(token as string);
  if (!payload) return res.status(401).json({ error: "invalid token" });

  const db = getDb();

  if (req.method === "GET") {
    const messages = db
      .prepare(
        `
      SELECT m.*, u.name as fromName, u.email as fromEmail
      FROM messages m
      JOIN users u ON u.id = m.fromId
      WHERE m.fromId = ? OR m.id IN (SELECT messageId FROM message_recipients WHERE userId = ?)
      ORDER BY m.createdAt DESC
    `,
      )
      .all(payload.id, payload.id);

    // Add recipients info
    const enriched = messages.map((msg: any) => {
      const recipients = db
        .prepare(
          `
        SELECT mr.*, u.name, u.email FROM message_recipients mr JOIN users u ON u.id = mr.userId WHERE mr.messageId = ?
      `,
        )
        .all(msg.id);
      return { ...msg, recipients };
    });
    return res.json({ messages: enriched });
  }

  if (req.method === "POST") {
    const { toEmail, subject, body: text } = req.body || {};
    if (!toEmail || !text)
      return res.status(400).json({ error: "toEmail and body required" });
    const emails = toEmail.split(",").map((s: string) => s.trim());
    const recipients = emails
      .map((email: string) =>
        db.prepare("SELECT * FROM users WHERE email = ?").get(email),
      )
      .filter(Boolean);
    if (recipients.length === 0)
      return res.status(404).json({ error: "no valid recipients" });

    const id = `msg-${Date.now()}`;
    db.prepare(
      "INSERT INTO messages (id, fromId, subject, body) VALUES (?, ?, ?, ?)",
    ).run(id, payload.id, subject || "", text);
    for (const r of recipients) {
      db.prepare(
        "INSERT INTO message_recipients (messageId, userId) VALUES (?, ?)",
      ).run(id, (r as any).id);
    }
    const msg = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
    return res.status(201).json({ message: msg });
  }

  if (req.method === "PATCH") {
    const { id, action } = req.body || {};
    if (!id || action !== "mark_read")
      return res
        .status(400)
        .json({ error: "id and action=mark_read required" });
    db.prepare(
      'UPDATE message_recipients SET readAt = datetime("now") WHERE messageId = ? AND userId = ?',
    ).run(id, payload.id);
    return res.json({ ok: true });
  }

  return res.status(405).end();
}
