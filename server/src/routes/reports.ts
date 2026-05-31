import { Router } from "express";
import { randomUUID } from "crypto";
import multer from "multer";
import path from "path";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, "../../uploads"),
    filename: (_req, file, cb) =>
      cb(
        null,
        `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.]/g, "_")}`,
      ),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

const router = Router();

router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const pool = getPool();
    const { childId } = req.query;
    let query: string;
    let params: any[];

    if (req.user!.role === "guardian") {
      query = `
        SELECT dr.*, c.firstName, c.lastName, u.name as authorName
        FROM daily_reports dr
        JOIN children c ON c.id = dr.childId
        JOIN users u ON u.id = dr.authorId
        JOIN child_guardians cg ON cg.childId = dr.childId
        WHERE cg.userId = ? ${childId ? "AND dr.childId = ?" : ""}
        ORDER BY dr.date DESC, dr.createdAt DESC`;
      params = childId ? [req.user!.id, childId] : [req.user!.id];
    } else {
      query = `
        SELECT dr.*, c.firstName, c.lastName, u.name as authorName
        FROM daily_reports dr
        JOIN children c ON c.id = dr.childId
        JOIN users u ON u.id = dr.authorId
        ${childId ? "WHERE dr.childId = ?" : ""}
        ORDER BY dr.date DESC, dr.createdAt DESC`;
      params = childId ? [childId] : [];
    }

    const [reports] = (await pool.execute(query, params)) as any[];
    res.json({ reports });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  upload.single("photo"),
  async (req: AuthRequest, res) => {
    try {
      const { childId, date, mood, notes } = req.body;
      if (!childId || !date) {
        res.status(400).json({ error: "childId and date required" });
        return;
      }
      if (!["happy", "neutral", "sad"].includes(mood)) {
        res.status(400).json({ error: "invalid mood" });
        return;
      }

      const pool = getPool();
      const id = randomUUID();
      const photoPath = req.file ? `uploads/${req.file.filename}` : null;

      await pool.execute(
        "INSERT INTO daily_reports (id, childId, authorId, date, mood, notes, photoPath) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          id,
          childId,
          req.user!.id,
          date,
          mood || "neutral",
          notes || "",
          photoPath,
        ],
      );

      const [[report]] = (await pool.execute(
        `SELECT dr.*, c.firstName, c.lastName, u.name as authorName
       FROM daily_reports dr JOIN children c ON c.id = dr.childId JOIN users u ON u.id = dr.authorId
       WHERE dr.id = ?`,
        [id],
      )) as any[];
      res.status(201).json({ report });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
