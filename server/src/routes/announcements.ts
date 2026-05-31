import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/announcements — role-filtered list
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const pool = getPool();
    const role = req.user!.role;
    let rows: any[];

    if (role === "admin") {
      [rows] = (await pool.execute(
        `SELECT a.*, u.name AS authorName
         FROM announcements a JOIN users u ON u.id = a.authorId
         ORDER BY a.createdAt DESC`,
      )) as any[];
    } else if (role === "guardian") {
      [rows] = (await pool.execute(
        `SELECT a.*, u.name AS authorName
         FROM announcements a JOIN users u ON u.id = a.authorId
         WHERE a.audience IN ('all','guardians')
         ORDER BY a.createdAt DESC`,
      )) as any[];
    } else {
      // educator
      [rows] = (await pool.execute(
        `SELECT a.*, u.name AS authorName
         FROM announcements a JOIN users u ON u.id = a.authorId
         WHERE a.audience IN ('all','educators')
         ORDER BY a.createdAt DESC`,
      )) as any[];
    }

    res.json({ announcements: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/announcements — create (admin/educator)
router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { title, body, audience } = req.body;
      if (!title || !body) {
        res.status(400).json({ error: "title and body required" });
        return;
      }
      const validAudiences = ["all", "guardians", "educators"];
      const aud = audience || "all";
      if (!validAudiences.includes(aud)) {
        res.status(400).json({ error: "invalid audience" });
        return;
      }

      const id = randomUUID();
      const pool = getPool();
      await pool.execute(
        "INSERT INTO announcements (id, authorId, title, body, audience) VALUES (?, ?, ?, ?, ?)",
        [id, req.user!.id, title, body, aud],
      );
      const [[ann]] = (await pool.execute(
        `SELECT a.*, u.name AS authorName
         FROM announcements a JOIN users u ON u.id = a.authorId
         WHERE a.id = ?`,
        [id],
      )) as any[];
      res.status(201).json({ announcement: ann });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/announcements/:id — admin or author
router.delete("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const pool = getPool();
    const [[ann]] = (await pool.execute(
      "SELECT * FROM announcements WHERE id = ?",
      [req.params.id],
    )) as any[];
    if (!ann) {
      res.status(404).json({ error: "not found" });
      return;
    }
    if (req.user!.role !== "admin" && ann.authorId !== req.user!.id) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    await pool.execute("DELETE FROM announcements WHERE id = ?", [
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

export default router;
