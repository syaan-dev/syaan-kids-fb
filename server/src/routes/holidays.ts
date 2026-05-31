import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/holidays?year= — list holidays for a year (or upcoming)
router.get("/", authenticate, async (req, res) => {
  try {
    const { year } = req.query;
    let query: string;
    let params: any[];

    if (year) {
      query = `SELECT * FROM holidays WHERE YEAR(startDate) = ? OR YEAR(endDate) = ? ORDER BY startDate`;
      params = [year, year];
    } else {
      query = `SELECT * FROM holidays WHERE endDate >= CURDATE() ORDER BY startDate LIMIT 50`;
      params = [];
    }

    const [holidays] = await getPool().execute(query, params);
    res.json({ holidays });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/holidays — create (admin)
router.post(
  "/",
  authenticate,
  requireRole("admin"),
  async (req: AuthRequest, res) => {
    try {
      const { title, startDate, endDate, type } = req.body;
      if (!title || !startDate || !endDate) {
        res.status(400).json({ error: "title, startDate, endDate required" });
        return;
      }
      const validTypes = ["holiday", "closure", "inset_day"];
      if (type && !validTypes.includes(type)) {
        res.status(400).json({ error: `type must be one of: ${validTypes.join(", ")}` });
        return;
      }
      const id = randomUUID();
      await getPool().execute(
        `INSERT INTO holidays (id, title, startDate, endDate, type, createdBy) VALUES (?, ?, ?, ?, ?, ?)`,
        [id, title, startDate, endDate, type || "holiday", req.user!.id],
      );
      res.status(201).json({ id, title, startDate, endDate, type: type || "holiday" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// PUT /api/holidays/:id — update (admin)
router.put(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { title, startDate, endDate, type } = req.body;
      await getPool().execute(
        `UPDATE holidays SET title=?, startDate=?, endDate=?, type=? WHERE id=?`,
        [title, startDate, endDate, type || "holiday", req.params.id],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/holidays/:id — delete (admin)
router.delete(
  "/:id",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute("DELETE FROM holidays WHERE id = ?", [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
