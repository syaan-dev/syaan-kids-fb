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
  if (req.method !== "GET") return res.status(405).end();

  const db = getDb();
  const date =
    (req.query.date as string) || new Date().toISOString().slice(0, 10);

  const children = db.prepare("SELECT * FROM children").all() as any[];
  const attendance = db
    .prepare("SELECT * FROM attendance WHERE date = ?")
    .all(date) as any[];

  const attMap: Record<string, any> = {};
  attendance.forEach((a: any) => {
    attMap[a.childId] = a;
  });

  const header = [
    "childId",
    "firstName",
    "lastName",
    "date",
    "status",
    "markedBy",
    "createdAt",
  ];
  const rows: string[] = [header.join(",")];

  children.forEach((c: any) => {
    const a = attMap[c.id];
    const row = [
      c.id,
      c.firstName || "",
      c.lastName || "",
      date,
      a?.status || "",
      a?.markedBy || "",
      a?.createdAt || "",
    ]
      .map((v) => '"' + String(v).replace(/"/g, '""') + '"')
      .join(",");
    rows.push(row);
  });

  const csv = rows.join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="attendance-${date}.csv"`,
  );
  res.status(200).send(csv);
}
