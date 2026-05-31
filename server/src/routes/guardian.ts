import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

router.get(
  "/children",
  authenticate,
  requireRole("guardian"),
  async (req: AuthRequest, res) => {
    try {
      const [children] = await getPool().execute(
        `SELECT c.* FROM children c
       JOIN child_guardians cg ON cg.childId = c.id WHERE cg.userId = ?`,
        [req.user!.id],
      );
      res.json({ children });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// Returns list of educators so guardians can select recipients when composing messages
router.get(
  "/educators",
  authenticate,
  requireRole("guardian"),
  async (_req, res) => {
    try {
      const [educators] = await getPool().execute(
        "SELECT id, name, email FROM users WHERE role = 'educator' ORDER BY name",
      );
      res.json({ educators });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// ─── Absence / Vacation Notices ───────────────────────────────────────────────
//
// Table DDL (run once against the database):
//
// CREATE TABLE IF NOT EXISTS absence_notices (
//   id         VARCHAR(36)  NOT NULL PRIMARY KEY,
//   childId    VARCHAR(36)  NOT NULL,
//   guardianId VARCHAR(36)  NOT NULL,
//   startDate  DATE         NOT NULL,
//   endDate    DATE         NOT NULL,
//   type       ENUM('absent','vacation') NOT NULL DEFAULT 'absent',
//   reason     TEXT,
//   createdAt  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
//   FOREIGN KEY (childId)    REFERENCES children(id) ON DELETE CASCADE,
//   FOREIGN KEY (guardianId) REFERENCES users(id)    ON DELETE CASCADE
// );

// GET /api/guardian/absences?childId=&year=&month=
router.get(
  "/absences",
  authenticate,
  requireRole("guardian"),
  async (req: AuthRequest, res) => {
    try {
      const childId = req.query.childId as string | undefined;
      const year = req.query.year as string | undefined;
      const month = req.query.month as string | undefined;
      if (!year || !month) {
        res.status(400).json({ error: "year and month query params required" });
        return;
      }
      const pool = getPool();
      let query: string;
      let params: any[];

      if (childId) {
        // Verify the guardian owns this child
        const [[ownership]] = (await pool.execute(
          "SELECT 1 FROM child_guardians WHERE childId = ? AND userId = ?",
          [childId, req.user!.id],
        )) as any[];
        if (!ownership) {
          res.status(403).json({ error: "forbidden" });
          return;
        }
        query = `
          SELECT an.*, c.firstName, c.lastName
          FROM absence_notices an
          JOIN children c ON c.id = an.childId
          WHERE an.guardianId = ? AND an.childId = ?
            AND (YEAR(an.startDate) = ? OR YEAR(an.endDate) = ?)
            AND (MONTH(an.startDate) = ? OR MONTH(an.endDate) = ?)
          ORDER BY an.startDate`;
        params = [req.user!.id, childId, year, year, month, month];
      } else {
        query = `
          SELECT an.*, c.firstName, c.lastName
          FROM absence_notices an
          JOIN children c ON c.id = an.childId
          JOIN child_guardians cg ON cg.childId = an.childId
          WHERE an.guardianId = ? AND cg.userId = ?
            AND (YEAR(an.startDate) = ? OR YEAR(an.endDate) = ?)
            AND (MONTH(an.startDate) = ? OR MONTH(an.endDate) = ?)
          ORDER BY an.startDate`;
        params = [req.user!.id, req.user!.id, year, year, month, month];
      }

      const [notices] = await pool.execute(query, params);
      res.json({ notices });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// POST /api/guardian/absences
router.post(
  "/absences",
  authenticate,
  requireRole("guardian"),
  async (req: AuthRequest, res) => {
    try {
      const { childId, startDate, endDate, type, reason } = req.body;
      if (!childId || !startDate || !endDate || !type) {
        res
          .status(400)
          .json({ error: "childId, startDate, endDate and type are required" });
        return;
      }
      if (!["absent", "vacation"].includes(type)) {
        res.status(400).json({ error: "type must be 'absent' or 'vacation'" });
        return;
      }
      if (endDate < startDate) {
        res.status(400).json({ error: "endDate must not be before startDate" });
        return;
      }

      const pool = getPool();
      // Verify guardian owns this child
      const [[ownership]] = (await pool.execute(
        "SELECT 1 FROM child_guardians WHERE childId = ? AND userId = ?",
        [childId, req.user!.id],
      )) as any[];
      if (!ownership) {
        res.status(403).json({ error: "forbidden" });
        return;
      }

      const id = randomUUID();
      await pool.execute(
        `INSERT INTO absence_notices (id, childId, guardianId, startDate, endDate, type, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, childId, req.user!.id, startDate, endDate, type, reason ?? null],
      );

      const [[notice]] = (await pool.execute(
        "SELECT * FROM absence_notices WHERE id = ?",
        [id],
      )) as any[];
      res.status(201).json({ notice });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/guardian/absences/:id
router.delete(
  "/absences/:id",
  authenticate,
  requireRole("guardian"),
  async (req: AuthRequest, res) => {
    try {
      const pool = getPool();
      const [[notice]] = (await pool.execute(
        "SELECT * FROM absence_notices WHERE id = ? AND guardianId = ?",
        [req.params.id, req.user!.id],
      )) as any[];
      if (!notice) {
        res.status(404).json({ error: "notice not found" });
        return;
      }
      await pool.execute("DELETE FROM absence_notices WHERE id = ?", [
        req.params.id,
      ]);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
