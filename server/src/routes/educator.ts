import { Router } from "express";
import { getPool } from "../db/pool";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// GET /api/educator/children
// Returns all children in the classes assigned to the logged-in educator.
router.get(
  "/children",
  authenticate,
  requireRole("educator", "admin"),
  async (req: AuthRequest, res) => {
    try {
      // For admin: return all children. For educator: return children in their classes.
      let children: any[];
      if (req.user!.role === "admin") {
        const [rows] = await getPool().execute(`
          SELECT
            c.*,
            cl.name  AS className,
            cl.id    AS classId,
            GROUP_CONCAT(
              CONCAT(u.name, '|', u.email, '|', COALESCE(cg.relationship,'guardian'))
              ORDER BY u.name SEPARATOR ';;'
            ) AS guardianData
          FROM children c
          LEFT JOIN classes cl ON cl.id = c.classId
          LEFT JOIN child_guardians cg ON cg.childId = c.id
          LEFT JOIN users u ON u.id = cg.userId
          GROUP BY c.id, cl.name, cl.id
          ORDER BY c.firstName, c.lastName
        `);
        children = rows as any[];
      } else {
        const [rows] = await getPool().execute(
          `SELECT
            c.*,
            cl.name  AS className,
            cl.id    AS classId,
            GROUP_CONCAT(
              CONCAT(u.name, '|', u.email, '|', COALESCE(cg.relationship,'guardian'))
              ORDER BY u.name SEPARATOR ';;'
            ) AS guardianData
          FROM children c
          JOIN class_children cc ON cc.childId = c.id
          JOIN class_educators ce ON ce.classId = cc.classId
          LEFT JOIN classes cl ON cl.id = cc.classId
          LEFT JOIN child_guardians cg ON cg.childId = c.id
          LEFT JOIN users u ON u.id = cg.userId
          WHERE ce.educatorId = ?
          GROUP BY c.id, cl.name, cl.id
          ORDER BY c.firstName, c.lastName`,
          [req.user!.id],
        );
        children = rows as any[];
      }

      // Parse the concatenated guardian data into a nested array
      const result = children.map((child) => {
        const guardians = child.guardianData
          ? (child.guardianData as string).split(";;").map((raw: string) => {
              const [name, email, relationship] = raw.split("|");
              return { name, email, relationship };
            })
          : [];
        const { guardianData, ...rest } = child;
        return { ...rest, guardians };
      });

      res.json({ children: result });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

// GET /api/educator/guardians
// Returns all guardians of children in the educator's classes (for composing messages).
router.get(
  "/guardians",
  authenticate,
  requireRole("educator", "admin"),
  async (req: AuthRequest, res) => {
    try {
      let guardians: any[];
      if (req.user!.role === "admin") {
        const [rows] = await getPool().execute(
          `SELECT DISTINCT u.id, u.name, u.email
           FROM users u
           JOIN child_guardians cg ON cg.userId = u.id
           ORDER BY u.name`,
        );
        guardians = rows as any[];
      } else {
        const [rows] = await getPool().execute(
          `SELECT DISTINCT u.id, u.name, u.email
           FROM users u
           JOIN child_guardians cg ON cg.userId = u.id
           JOIN class_children cc ON cc.childId = cg.childId
           JOIN class_educators ce ON ce.classId = cc.classId
           WHERE ce.educatorId = ?
           ORDER BY u.name`,
          [req.user!.id],
        );
        guardians = rows as any[];
      }
      res.json({ guardians });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "internal error" });
    }
  },
);

export default router;
