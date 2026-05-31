import { Router } from "express";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/stats", authenticate, requireRole("admin"), async (req, res) => {
  try {
    const pool = getPool();
    const today = new Date().toISOString().slice(0, 10);
    const [[{ total: totalChildren }]] = (await pool.execute(
      "SELECT COUNT(*) as total FROM children",
    )) as any[];
    const [[{ total: totalUsers }]] = (await pool.execute(
      "SELECT COUNT(*) as total FROM users",
    )) as any[];
    const [[{ present: presentToday }]] = (await pool.execute(
      'SELECT COUNT(*) as present FROM attendance WHERE date = ? AND status = "present"',
      [today],
    )) as any[];
    const [[{ total: unreadMessages }]] = (await pool.execute(
      "SELECT COUNT(*) as total FROM message_recipients WHERE readAt IS NULL",
    )) as any[];
    res.json({ totalChildren, totalUsers, presentToday, unreadMessages });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.get("/users", authenticate, requireRole("admin"), async (_req, res) => {
  try {
    const [users] = await getPool().execute(
      "SELECT id, name, email, role, createdAt FROM users ORDER BY createdAt DESC",
    );
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.post(
  "/users",
  authenticate,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    try {
      const { name, email, password, role } = req.body;
      if (!name || !email || !password || !role) {
        res.status(400).json({ error: "all fields required" });
        return;
      }
      if (!["admin", "educator", "guardian"].includes(role)) {
        res.status(400).json({ error: "invalid role" });
        return;
      }

      const pool = getPool();
      const id = randomUUID();
      const passwordHash = await bcrypt.hash(password, 12);

      await pool.execute(
        "INSERT INTO users (id, name, email, role, passwordHash) VALUES (?, ?, ?, ?, ?)",
        [id, name, email.toLowerCase().trim(), role, passwordHash],
      );
      const [[user]] = (await pool.execute(
        "SELECT id, name, email, role, createdAt FROM users WHERE id = ?",
        [id],
      )) as any[];
      res.status(201).json({ user });
    } catch (err: any) {
      if (err.code === "ER_DUP_ENTRY") {
        res.status(409).json({ error: "email already in use" });
        return;
      }
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

router.delete(
  "/users/:id",
  authenticate,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    try {
      if (req.params.id === req.user!.id) {
        res.status(400).json({ error: "cannot delete your own account" });
        return;
      }
      await getPool().execute("DELETE FROM users WHERE id = ?", [
        req.params.id,
      ]);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// GET /api/admin/guardian-links — list all guardian↔child links with names
router.get(
  "/guardian-links",
  authenticate,
  requireRole("admin"),
  async (_req, res) => {
    try {
      const [links] = await getPool().execute(
        `SELECT cg.childId, cg.userId AS guardianId,
          CONCAT(c.firstName, ' ', c.lastName) AS childName,
          u.name AS guardianName, u.email AS guardianEmail
         FROM child_guardians cg
         JOIN children c ON c.id = cg.childId
         JOIN users u ON u.id = cg.userId
         ORDER BY c.firstName`,
      );
      res.json({ links });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// POST /api/admin/guardian-links — link a guardian to a child
router.post(
  "/guardian-links",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { childId, guardianId } = req.body;
      if (!childId || !guardianId) {
        res.status(400).json({ error: "childId and guardianId required" });
        return;
      }
      await getPool().execute(
        "INSERT IGNORE INTO child_guardians (childId, userId) VALUES (?, ?)",
        [childId, guardianId],
      );
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/admin/guardian-links/:childId/:guardianId — unlink
router.delete(
  "/guardian-links/:childId/:guardianId",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute(
        "DELETE FROM child_guardians WHERE childId = ? AND userId = ?",
        [req.params.childId, req.params.guardianId],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
