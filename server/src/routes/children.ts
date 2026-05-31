import { Router } from "express";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/children — list all children with their guardians
router.get("/", authenticate, async (_req, res) => {
  try {
    const pool = getPool();
    const [children] = await pool.execute(
      "SELECT * FROM children ORDER BY firstName",
    ) as any[];

    // Attach guardian info to each child
    const [guardians] = await pool.execute(
      `SELECT cg.childId, cg.relationship, u.id, u.name, u.email, u.phone, u.address
       FROM child_guardians cg JOIN users u ON u.id = cg.userId
       ORDER BY u.name`,
    ) as any[];

    const guardiansByChild: Record<string, any[]> = {};
    for (const g of guardians) {
      if (!guardiansByChild[g.childId]) guardiansByChild[g.childId] = [];
      guardiansByChild[g.childId].push(g);
    }

    const enriched = children.map((c: any) => ({
      ...c,
      guardians: guardiansByChild[c.id] || [],
    }));

    res.json({ children: enriched });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// GET /api/children/:id — single child with full detail
router.get("/:id", authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const [[child]] = await pool.execute(
      "SELECT * FROM children WHERE id = ?", [req.params.id],
    ) as any[];
    if (!child) { res.status(404).json({ error: "not found" }); return; }

    const [guardians] = await pool.execute(
      `SELECT cg.relationship, u.id, u.name, u.email, u.phone, u.address
       FROM child_guardians cg JOIN users u ON u.id = cg.userId WHERE cg.childId = ?`,
      [req.params.id],
    ) as any[];

    res.json({ child: { ...child, guardians } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/children — create child with optional guardians[]
// Each guardian: { name, email, phone, address, relationship, password? }
// If email already exists → link existing account; otherwise create a new guardian account.
router.post(
  "/",
  authenticate,
  requireRole("admin", "educator"),
  async (req: AuthRequest, res) => {
    try {
      const { firstName, lastName, dob, allergies, classId, guardians } = req.body;
      if (!firstName) {
        res.status(400).json({ error: "firstName required" });
        return;
      }

      const pool = getPool();
      const childId = randomUUID();

      await pool.execute(
        "INSERT INTO children (id, firstName, lastName, dob, allergies, classId) VALUES (?, ?, ?, ?, ?, ?)",
        [childId, firstName, lastName || "", dob || null, allergies || "", classId || ""],
      );

      const linkedGuardians: any[] = [];

      if (Array.isArray(guardians) && guardians.length > 0) {
        for (const g of guardians) {
          if (!g.email || !g.name) continue; // skip incomplete entries

          // Check if a user with this email already exists
          const [[existing]] = await pool.execute(
            "SELECT id, name, email, phone, address FROM users WHERE email = ?",
            [g.email],
          ) as any[];

          let guardianId: string;

          if (existing) {
            guardianId = existing.id;
            // Update contact info if provided
            if (g.phone || g.address) {
              await pool.execute(
                "UPDATE users SET phone = COALESCE(NULLIF(?, ''), phone), address = COALESCE(NULLIF(?, ''), address) WHERE id = ?",
                [g.phone || "", g.address || "", guardianId],
              );
            }
          } else {
            // Create new guardian account
            guardianId = randomUUID();
            const tempPassword = g.password || Math.random().toString(36).slice(-8);
            const hash = await bcrypt.hash(tempPassword, 10);
            await pool.execute(
              "INSERT INTO users (id, name, email, role, passwordHash, phone, address) VALUES (?, ?, ?, 'guardian', ?, ?, ?)",
              [guardianId, g.name, g.email, hash, g.phone || "", g.address || ""],
            );
          }

          const relationship = g.relationship || "guardian";
          await pool.execute(
            "INSERT IGNORE INTO child_guardians (childId, userId, relationship) VALUES (?, ?, ?)",
            [childId, guardianId, relationship],
          );

          const [[linked]] = await pool.execute(
            "SELECT id, name, email, phone, address FROM users WHERE id = ?",
            [guardianId],
          ) as any[];
          linkedGuardians.push({ ...linked, relationship });
        }
      }

      const [[child]] = await pool.execute(
        "SELECT * FROM children WHERE id = ?", [childId],
      ) as any[];

      res.status(201).json({ child: { ...child, guardians: linkedGuardians } });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// PUT /api/children/:id — update child details
router.put(
  "/:id",
  authenticate,
  requireRole("admin", "educator"),
  async (req, res) => {
    try {
      const { firstName, lastName, dob, allergies, classId } = req.body;
      await getPool().execute(
        "UPDATE children SET firstName=?, lastName=?, dob=?, allergies=?, classId=? WHERE id=?",
        [firstName, lastName || "", dob || null, allergies || "", classId || "", req.params.id],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// POST /api/children/:id/guardians — add/link a guardian to an existing child
router.post(
  "/:id/guardians",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { name, email, phone, address, relationship, password } = req.body;
      if (!email || !name) {
        res.status(400).json({ error: "name and email required" });
        return;
      }
      const pool = getPool();
      const [[existing]] = await pool.execute(
        "SELECT id FROM users WHERE email = ?", [email],
      ) as any[];

      let guardianId: string;
      if (existing) {
        guardianId = existing.id;
        if (phone || address) {
          await pool.execute(
            "UPDATE users SET phone = COALESCE(NULLIF(?, ''), phone), address = COALESCE(NULLIF(?, ''), address) WHERE id = ?",
            [phone || "", address || "", guardianId],
          );
        }
      } else {
        guardianId = randomUUID();
        const tempPassword = password || Math.random().toString(36).slice(-8);
        const hash = await bcrypt.hash(tempPassword, 10);
        await pool.execute(
          "INSERT INTO users (id, name, email, role, passwordHash, phone, address) VALUES (?, ?, ?, 'guardian', ?, ?, ?)",
          [guardianId, name, email, hash, phone || "", address || ""],
        );
      }

      await pool.execute(
        "INSERT IGNORE INTO child_guardians (childId, userId, relationship) VALUES (?, ?, ?)",
        [req.params.id, guardianId, relationship || "guardian"],
      );

      res.status(201).json({ ok: true, guardianId });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// DELETE /api/children/:id/guardians/:guardianId — unlink a guardian
router.delete(
  "/:id/guardians/:guardianId",
  authenticate,
  requireRole("admin"),
  async (req, res) => {
    try {
      await getPool().execute(
        "DELETE FROM child_guardians WHERE childId = ? AND userId = ?",
        [req.params.id, req.params.guardianId],
      );
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

router.delete("/:id", authenticate, requireRole("admin"), async (req, res) => {
  try {
    await getPool().execute("DELETE FROM children WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

export default router;
