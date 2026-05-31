import type { NextApiRequest, NextApiResponse } from "next";
import { verifyToken } from "../../../lib/auth";
import { getDb } from "../../../lib/db";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const cookie = req.headers.cookie;
  if (!cookie) return res.status(401).json({ error: "not authenticated" });
  const m = cookie.match(/token=([^;]+)/);
  const token = m ? m[1] : null;
  if (!token) return res.status(401).json({ error: "not authenticated" });
  const payload: any = verifyToken(token as string);
  if (!payload) return res.status(401).json({ error: "invalid token" });
  if (payload.role !== "guardian")
    return res.status(403).json({ error: "forbidden" });

  const db = getDb();
  const children = db
    .prepare(
      `
    SELECT c.* FROM children c
    JOIN child_guardians cg ON cg.childId = c.id
    WHERE cg.userId = ?
  `,
    )
    .all(payload.id);

  res.json({ children });
}
