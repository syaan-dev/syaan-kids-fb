import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/schedules?classId= — get timetable for a class
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const { classId } = req.query;
    const pool = getPool();

    if (classId) {
      const [schedules] = await pool.execute(
        `SELECT s.*, c.name as className FROM schedules s
         JOIN classes c ON c.id = s.classId
         WHERE s.classId = ? ORDER BY s.dayOfWeek, s.startTime`,
        [classId as string],
      );
      res.json({ schedules });
      return;
    }

    // Guardians see schedules for their children's classes
    if (req.user!.role === "guardian") {
      const [schedules] = await pool.execute(
        `SELECT s.*, c.name as className FROM schedules s
         JOIN classes c ON c.id = s.classId
         WHERE s.classId IN (
           SELECT cc.classId FROM class_children cc
           JOIN child_guardians cg ON cg.childId = cc.childId
           WHERE cg.userId = ?
         )
         ORDER BY s.dayOfWeek, s.startTime`,
        [req.user!.id],
      );
      res.json({ schedules });
      return;
    }

    // Admin/educators see all schedules
    const [schedules] = await pool.execute(
      `SELECT s.*, c.name as className FROM schedules s
       JOIN classes c ON c.id = s.classId
       ORDER BY c.name, s.dayOfWeek, s.startTime`,
    );
    res.json({ schedules });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/schedules — create entry (admin)
router.post(
  "/",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { classId, dayOfWeek, startTime, endTime, activity, location } = req.body;
      if (!classId || dayOfWeek === undefined || !startTime || !endTime || !activity) {
        res.status(400).json({ error: "classId, dayOfWeek, startTime, endTime, activity required" });
        return;
      }
      if (dayOfWeek < 0 || dayOfWeek > 6) {
        res.status(400).json({ error: "dayOfWeek must be 0-6 (Sun-Sat)" });
        return;
      }
      const id = randomUUID();
      await getPool().execute(
        `INSERT INTO schedules (id, classId, dayOfWeek, startTime, endTime, activity, location)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, classId, dayOfWeek, startTime, endTime, activity, location || ""],
      );
      res.status(201).json({ id, classId, dayOfWeek, activity });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// PUT /api/schedules/:id — update (admin)
router.put(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { classId, dayOfWeek, startTime, endTime, activity, location } = req.body;
      await getPool().execute(
        `UPDATE schedules SET classId=?, dayOfWeek=?, startTime=?, endTime=?, activity=?, location=?
         WHERE id=?`,
        [classId, dayOfWeek, startTime, endTime, activity, location || "", req.params.id],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/schedules/:id — delete (admin)
router.delete(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute("DELETE FROM schedules WHERE id = ?", [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
