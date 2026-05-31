import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const pool = getPool();
    const [messages] = (await pool.execute(
      `SELECT m.*, u.name as fromName, u.email as fromEmail
       FROM messages m JOIN users u ON u.id = m.fromId
       WHERE m.fromId = ? OR m.id IN (SELECT messageId FROM message_recipients WHERE userId = ?)
       ORDER BY m.createdAt DESC`,
      [req.user!.id, req.user!.id],
    )) as any[];

    const enriched = await Promise.all(
      (messages as any[]).map(async (msg: any) => {
        const [recipients] = (await pool.execute(
          `SELECT mr.*, u.name, u.email FROM message_recipients mr
         JOIN users u ON u.id = mr.userId WHERE mr.messageId = ?`,
          [msg.id],
        )) as any[];
        return { ...msg, recipients };
      }),
    );
    res.json({ messages: enriched });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.post("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const { toEmail, subject, body } = req.body;
    if (!toEmail || !body) {
      res.status(400).json({ error: "toEmail and body required" });
      return;
    }

    const pool = getPool();
    const emails = toEmail.split(",").map((s: string) => s.trim());
    const recipients: any[] = [];
    for (const email of emails) {
      const [rows] = (await pool.execute(
        "SELECT * FROM users WHERE email = ?",
        [email],
      )) as any[];
      if ((rows as any[])[0]) recipients.push((rows as any[])[0]);
    }
    if (recipients.length === 0) {
      res.status(404).json({ error: "no valid recipients" });
      return;
    }

    const id = randomUUID();
    await pool.execute(
      "INSERT INTO messages (id, fromId, subject, body) VALUES (?, ?, ?, ?)",
      [id, req.user!.id, subject || "", body],
    );
    for (const r of recipients) {
      await pool.execute(
        "INSERT IGNORE INTO message_recipients (messageId, userId) VALUES (?, ?)",
        [id, r.id],
      );
    }

    const [[msg]] = (await pool.execute("SELECT * FROM messages WHERE id = ?", [
      id,
    ])) as any[];
    res.status(201).json({ message: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.patch("/:id/read", authenticate, async (req: AuthRequest, res) => {
  try {
    await getPool().execute(
      "UPDATE message_recipients SET readAt = NOW() WHERE messageId = ? AND userId = ?",
      [req.params.id, req.user!.id],
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

export default router;
