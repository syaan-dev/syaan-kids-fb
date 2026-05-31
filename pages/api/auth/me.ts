import type { NextApiRequest, NextApiResponse } from "next";
import { getTokenFromReq, verifyToken } from "../../../lib/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const token = getTokenFromReq(req);
  if (!token) return res.status(401).json({ error: "not authenticated" });
  const payload = verifyToken(token as string);
  if (!payload) return res.status(401).json({ error: "invalid token" });
  res.json({ user: payload });
}
