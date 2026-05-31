import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { signToken } from "../../../lib/auth";
import { getDb } from "../../../lib/db";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") return res.status(405).end();
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: "email and password required" });

  const db = getDb();
  const user: any = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email);
  if (!user) return res.status(401).json({ error: "invalid credentials" });

  const ok = bcrypt.compareSync(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "invalid credentials" });

  const token = signToken({
    id: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
  });
  res.setHeader(
    "Set-Cookie",
    `token=${token}; HttpOnly; Path=/; Max-Age=${7 * 24 * 60 * 60}`,
  );
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
