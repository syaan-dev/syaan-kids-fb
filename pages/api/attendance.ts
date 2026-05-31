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
    const qdate =
      (req.query.date as string) || new Date().toISOString().slice(0, 10);
    const attendance = db
      .prepare("SELECT * FROM attendance WHERE date = ?")
      .all(qdate);
    return res.json({ attendance });
  }

  if (req.method === "POST") {
    if (!["admin", "educator"].includes(payload.role))
      return res.status(403).json({ error: "forbidden" });
    const { childId, status } = req.body || {};
    if (!childId || !status)
      return res.status(400).json({ error: "childId and status required" });
    const child = db
      .prepare("SELECT * FROM children WHERE id = ?")
      .get(childId);
    if (!child) return res.status(404).json({ error: "child not found" });

    const date =
      (req.body.date as string) || new Date().toISOString().slice(0, 10);
    const id = `att-${Date.now()}`;
    db.prepare(
      `INSERT OR REPLACE INTO attendance (id, childId, date, status, actorId) VALUES (?, ?, ?, ?, ?)`,
    ).run(id, childId, date, status, payload.id);
    const record = db
      .prepare("SELECT * FROM attendance WHERE childId = ? AND date = ?")
      .get(childId, date);
    return res.status(201).json({ attendance: record });
  }

  return res.status(405).end();
}
