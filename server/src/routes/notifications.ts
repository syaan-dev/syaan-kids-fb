import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

router.post("/subscribe", authenticate, async (req: AuthRequest, res) => {
  try {
    const { subscription } = req.body;
    if (!subscription) {
      res.status(400).json({ error: "subscription required" });
      return;
    }

    const pool = getPool();
    const id = randomUUID();
    await pool.execute(
      "INSERT INTO push_subscriptions (id, userId, subscription) VALUES (?, ?, ?)",
      [id, req.user!.id, JSON.stringify(subscription)],
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.post(
  "/send",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { title, body, userIds } = req.body;
      if (!title || !body) {
        res.status(400).json({ error: "title and body required" });
        return;
      }

      if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
        res.json({ ok: true, note: "VAPID keys not configured, push skipped" });
        return;
      }

      const webpush = await import("web-push");
      webpush.setVapidDetails(
        `mailto:${process.env.EMAIL_FROM || "admin@example.com"}`,
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY,
      );

      const pool = getPool();
      let query = "SELECT * FROM push_subscriptions";
      let params: any[] = [];
      if (userIds?.length > 0) {
        query += " WHERE userId IN (?)";
        params = [userIds];
      }

      const [subs] = (await pool.execute(query, params)) as any[];
      const results = await Promise.allSettled(
        (subs as any[]).map((sub: any) =>
          webpush.sendNotification(
            JSON.parse(sub.subscription),
            JSON.stringify({ title, body }),
          ),
        ),
      );
      res.json({
        ok: true,
        sent: results.filter((r) => r.status === "fulfilled").length,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
