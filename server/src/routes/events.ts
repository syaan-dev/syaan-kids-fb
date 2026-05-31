import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/events?year=&month= — list events for a month (or all upcoming)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const { year, month } = req.query;
    const pool = getPool();
    let query: string;
    let params: any[];

    if (year && month) {
      query = `
        SELECT e.*, u.name as createdByName, c.name as className
        FROM events e
        LEFT JOIN users u ON u.id = e.createdBy
        LEFT JOIN classes c ON c.id = e.classId
        WHERE (YEAR(e.startDate) = ? AND MONTH(e.startDate) = ?)
           OR (YEAR(e.endDate) = ? AND MONTH(e.endDate) = ?)
        ORDER BY e.startDate ASC`;
      params = [year, month, year, month];
    } else {
      query = `
        SELECT e.*, u.name as createdByName, c.name as className
        FROM events e
        LEFT JOIN users u ON u.id = e.createdBy
        LEFT JOIN classes c ON c.id = e.classId
        WHERE e.startDate >= CURDATE()
        ORDER BY e.startDate ASC
        LIMIT 50`;
      params = [];
    }

    // Filter by class for guardians
    if (req.user!.role === "guardian") {
      query = `
        SELECT e.*, u.name as createdByName, c.name as className
        FROM events e
        LEFT JOIN users u ON u.id = e.createdBy
        LEFT JOIN classes c ON c.id = e.classId
        WHERE (e.classId IS NULL OR e.classId IN (
          SELECT cc.classId FROM class_children cc
          JOIN child_guardians cg ON cg.childId = cc.childId
          WHERE cg.userId = ?
        ))
        ${year && month ? "AND ((YEAR(e.startDate) = ? AND MONTH(e.startDate) = ?) OR (YEAR(e.endDate) = ? AND MONTH(e.endDate) = ?))" : "AND e.startDate >= CURDATE()"}
        ORDER BY e.startDate ASC
        LIMIT 50`;
      params = year && month
        ? [req.user!.id, year, month, year, month]
        : [req.user!.id];
    }

    const [events] = await pool.execute(query, params);
    res.json({ events });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/events — create event (admin/educator)
router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { title, description, startDate, endDate, allDay, classId } = req.body;
      if (!title || !startDate) {
        res.status(400).json({ error: "title and startDate required" });
        return;
      }
      const id = randomUUID();
      await getPool().execute(
        `INSERT INTO events (id, title, description, startDate, endDate, allDay, classId, createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          title,
          description || "",
          startDate,
          endDate || startDate,
          allDay !== false ? 1 : 0,
          classId || null,
          req.user!.id,
        ],
      );
      res.status(201).json({ id, title, startDate });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// PUT /api/events/:id — update event (admin/educator)
router.put(
  "/:id",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { title, description, startDate, endDate, allDay, classId } = req.body;
      await getPool().execute(
        `UPDATE events SET title=?, description=?, startDate=?, endDate=?, allDay=?, classId=?
         WHERE id=?`,
        [
          title,
          description || "",
          startDate,
          endDate || startDate,
          allDay !== false ? 1 : 0,
          classId || null,
          req.params.id,
        ],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/events/:id — delete event (admin)
router.delete(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute("DELETE FROM events WHERE id = ?", [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// POST /api/events/:id/rsvp — guardian submits RSVP
router.post("/:id/rsvp", authenticate, async (req: AuthRequest, res) => {
  try {
    const { status } = req.body;
    if (!["attending", "declined", "maybe"].includes(status)) {
      res.status(400).json({ error: "status must be attending, declined, or maybe" });
      return;
    }
    await getPool().execute(
      `INSERT INTO event_rsvps (eventId, userId, status) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), respondedAt = CURRENT_TIMESTAMP`,
      [req.params.id, req.user!.id, status],
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// GET /api/events/:id/rsvps — view RSVPs (admin/educator)
router.get(
  "/:id/rsvps",
  authenticate,
  requireRole("admin", "educator"),
  async (req, res) => {
    try {
      const [rsvps] = await getPool().execute(
        `SELECT er.*, u.name, u.email, u.role FROM event_rsvps er
         JOIN users u ON u.id = er.userId WHERE er.eventId = ?
         ORDER BY u.name`,
        [req.params.id],
      );
      res.json({ rsvps });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
