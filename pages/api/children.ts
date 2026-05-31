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
    const children = db
      .prepare("SELECT * FROM children ORDER BY firstName")
      .all();
    return res.json({ children });
  }

  if (req.method === "POST") {
    if (!["admin", "educator"].includes(payload.role))
      return res.status(403).json({ error: "forbidden" });
    const { firstName, lastName, dob, allergies, classId } = req.body || {};
    if (!firstName)
      return res.status(400).json({ error: "firstName required" });
    const id = `child-${Date.now()}`;
    db.prepare(
      "INSERT INTO children (id, firstName, lastName, dob, allergies, classId) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      firstName,
      lastName || "",
      dob || "",
      allergies || "",
      classId || "",
    );
    const child = db.prepare("SELECT * FROM children WHERE id = ?").get(id);
    return res.status(201).json({ child });
  }

  if (req.method === "DELETE") {
    if (payload.role !== "admin")
      return res.status(403).json({ error: "forbidden" });
    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: "id required" });
    db.prepare("DELETE FROM child_guardians WHERE childId = ?").run(id);
    db.prepare("DELETE FROM attendance WHERE childId = ?").run(id);
    db.prepare("DELETE FROM children WHERE id = ?").run(id);
    return res.json({ ok: true });
  }

  return res.status(405).end();
}
