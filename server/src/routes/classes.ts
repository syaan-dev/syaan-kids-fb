import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/classes — list all classes with member counts
router.get("/", authenticate, async (_req, res) => {
  try {
    const [classes] = await getPool().execute(`
      SELECT c.*,
        COUNT(DISTINCT cc.childId) AS childCount,
        COUNT(DISTINCT ce.educatorId) AS educatorCount
      FROM classes c
      LEFT JOIN class_children cc ON cc.classId = c.id
      LEFT JOIN class_educators ce ON ce.classId = c.id
      GROUP BY c.id
      ORDER BY c.name
    `);
    res.json({ classes });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// GET /api/classes/:id — single class with full member details
router.get("/:id", authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [[cls]] = (await pool.execute(
      "SELECT * FROM classes WHERE id = ?",
      [req.params.id],
    )) as any[];
    if (!cls) {
      res.status(404).json({ error: "class not found" });
      return;
    }
    const [children] = await pool.execute(
      `SELECT ch.* FROM children ch
       JOIN class_children cc ON cc.childId = ch.id
       WHERE cc.classId = ? ORDER BY ch.firstName`,
      [req.params.id],
    );
    const [educators] = await pool.execute(
      `SELECT u.id, u.name, u.email FROM users u
       JOIN class_educators ce ON ce.educatorId = u.id
       WHERE ce.classId = ? ORDER BY u.name`,
      [req.params.id],
    );
    res.json({ class: { ...cls, children, educators } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/classes — create class (admin only)
router.post(
  "/",
  authenticate,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    try {
      const { name, description } = req.body;
      if (!name) {
        res.status(400).json({ error: "name required" });
        return;
      }
      const id = randomUUID();
      const pool = getPool();
      await pool.execute(
        "INSERT INTO classes (id, name, description) VALUES (?, ?, ?)",
        [id, name, description || ""],
      );
      const [[cls]] = (await pool.execute(
        "SELECT * FROM classes WHERE id = ?",
        [id],
      )) as any[];
      res.status(201).json({ class: cls });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// PATCH /api/classes/:id — rename/update class (admin)
router.patch(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { name, description } = req.body;
      const pool = getPool();
      await pool.execute(
        "UPDATE classes SET name = COALESCE(?, name), description = COALESCE(?, description) WHERE id = ?",
        [name ?? null, description ?? null, req.params.id],
      );
      const [[cls]] = (await pool.execute(
        "SELECT * FROM classes WHERE id = ?",
        [req.params.id],
      )) as any[];
      if (!cls) {
        res.status(404).json({ error: "class not found" });
        return;
      }
      res.json({ class: cls });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/classes/:id (admin)
router.delete("/:id", authenticate, requireRole("admin"), async (req, res) => {
  try {
    await getPool().execute("DELETE FROM classes WHERE id = ?", [
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/classes/:id/children — add child to class (admin/educator)
router.post(
  "/:id/children",
  authenticate,
  requireRole("admin", "educator"),
  async (req, res) => {
    try {
      const { childId } = req.body;
      if (!childId) {
        res.status(400).json({ error: "childId required" });
        return;
      }
      const pool = getPool();
      await pool.execute(
        "INSERT IGNORE INTO class_children (classId, childId) VALUES (?, ?)",
        [req.params.id, childId],
      );
      // Keep children.classId in sync for backwards compat
      await pool.execute("UPDATE children SET classId = ? WHERE id = ?", [
        req.params.id,
        childId,
      ]);
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/classes/:id/children/:childId (admin)
router.delete(
  "/:id/children/:childId",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const pool = getPool();
      await pool.execute(
        "DELETE FROM class_children WHERE classId = ? AND childId = ?",
        [req.params.id, req.params.childId],
      );
      await pool.execute(
        "UPDATE children SET classId = '' WHERE id = ? AND classId = ?",
        [req.params.childId, req.params.id],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// POST /api/classes/:id/educators (admin)
router.post(
  "/:id/educators",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { educatorId } = req.body;
      if (!educatorId) {
        res.status(400).json({ error: "educatorId required" });
        return;
      }
      await getPool().execute(
        "INSERT IGNORE INTO class_educators (classId, educatorId) VALUES (?, ?)",
        [req.params.id, educatorId],
      );
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/classes/:id/educators/:educatorId (admin)
router.delete(
  "/:id/educators/:educatorId",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute(
        "DELETE FROM class_educators WHERE classId = ? AND educatorId = ?",
        [req.params.id, req.params.educatorId],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
