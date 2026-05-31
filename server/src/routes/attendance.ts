import { Router } from "express";
import { randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const date =
      (req.query.date as string) || new Date().toISOString().slice(0, 10);
    const [rows] = await getPool().execute(
      "SELECT * FROM attendance WHERE date = ?",
      [date],
    );
    res.json({ attendance: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { childId, status, date: reqDate } = req.body;
      if (!childId || !status) {
        res.status(400).json({ error: "childId and status required" });
        return;
      }
      if (!["present", "absent"].includes(status)) {
        res.status(400).json({ error: "invalid status" });
        return;
      }

      const date = reqDate || new Date().toISOString().slice(0, 10);
      const id = randomUUID();
      const pool = getPool();

      await pool.execute(
        `INSERT INTO attendance (id, childId, date, status, markedBy) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = VALUES(id), status = VALUES(status), markedBy = VALUES(markedBy)`,
        [id, childId, date, status, req.user!.id],
      );

      const [[record]] = (await pool.execute(
        "SELECT * FROM attendance WHERE childId = ? AND date = ?",
        [childId, date],
      )) as any[];
      res.status(201).json({ attendance: record });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

router.get("/export", authenticate, async (req, res) => {
  try {
    const date =
      (req.query.date as string) || new Date().toISOString().slice(0, 10);
    const pool = getPool();
    const [children] = (await pool.execute("SELECT * FROM children")) as any[];
    const [attendance] = (await pool.execute(
      "SELECT * FROM attendance WHERE date = ?",
      [date],
    )) as any[];

    const attMap: Record<string, any> = {};
    attendance.forEach((a: any) => {
      attMap[a.childId] = a;
    });

    const header = [
      "childId",
      "firstName",
      "lastName",
      "date",
      "status",
      "markedBy",
      "createdAt",
    ];
    const rows = [header.join(",")];
    children.forEach((c: any) => {
      const a = attMap[c.id];
      const row = [
        c.id,
        c.firstName,
        c.lastName,
        date,
        a?.status || "",
        a?.markedBy || "",
        a?.createdAt || "",
      ]
        .map((v: any) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
      rows.push(row);
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance-${date}.csv"`,
    );
    res.send(rows.join("\n"));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// GET /api/attendance/monthly?year=&month=&childId= — all attendance for a full month
router.get("/monthly", authenticate, async (req: AuthRequest, res) => {
  try {
    const { year, month, childId } = req.query;
    if (!year || !month) {
      res.status(400).json({ error: "year and month query params required" });
      return;
    }

    const pool = getPool();
    let query: string;
    let params: any[];

    if (req.user!.role === "guardian") {
      // Only show attendance for the guardian's linked children
      query = `
        SELECT a.*, c.firstName, c.lastName FROM attendance a
        JOIN children c ON c.id = a.childId
        JOIN child_guardians cg ON cg.childId = a.childId
        WHERE cg.userId = ? AND YEAR(a.date) = ? AND MONTH(a.date) = ?
        ${childId ? "AND a.childId = ?" : ""}
        ORDER BY a.date, c.firstName`;
      params = childId
        ? [req.user!.id, year, month, childId]
        : [req.user!.id, year, month];
    } else {
      query = `
        SELECT a.*, c.firstName, c.lastName FROM attendance a
        JOIN children c ON c.id = a.childId
        WHERE YEAR(a.date) = ? AND MONTH(a.date) = ?
        ${childId ? "AND a.childId = ?" : ""}
        ORDER BY a.date, c.firstName`;
      params = childId ? [year, month, childId] : [year, month];
    }

    const [attendance] = await pool.execute(query, params);
    res.json({ attendance });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

export default router;
