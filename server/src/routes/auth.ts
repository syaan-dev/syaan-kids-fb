import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "crypto";
import { getPool } from "../db/pool";
import { authenticate, AuthRequest } from "../middleware/auth";
import { loginLimiter } from "../middleware/rateLimit";

const router = Router();
const SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";

router.post("/login", loginLimiter, async (req, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: "email and password required" });
      return;
    }

    const pool = getPool();
    const [rows] = (await pool.execute("SELECT * FROM users WHERE email = ?", [
      email.toLowerCase().trim(),
    ])) as any[];
    const users = rows as any[];
    if (users.length === 0) {
      res.status(401).json({ error: "invalid credentials" });
      return;
    }

    const user = users[0];
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "invalid credentials" });
      return;
    }

    const payload = {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    };
    const token = jwt.sign(payload, SECRET, { expiresIn: "7d" });

    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ user: payload });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

router.get("/me", authenticate, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.post("/logout", (_req, res) => {
  res.clearCookie("token", { httpOnly: true, sameSite: "strict" });
  res.json({ ok: true });
});

// POST /api/auth/change-password — authenticated user changes their own password
router.post("/change-password", authenticate, async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      res
        .status(400)
        .json({ error: "currentPassword and newPassword required" });
      return;
    }
    if (newPassword.length < 8) {
      res
        .status(400)
        .json({ error: "newPassword must be at least 8 characters" });
      return;
    }

    const pool = getPool();
    const [rows] = (await pool.execute("SELECT * FROM users WHERE id = ?", [
      req.user!.id,
    ])) as any[];
    const user = (rows as any[])[0];
    if (!user) {
      res.status(404).json({ error: "user not found" });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "current password is incorrect" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.execute("UPDATE users SET passwordHash = ? WHERE id = ?", [
      newHash,
      req.user!.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/auth/forgot-password — request a password reset token
// In production this would send an email; in dev the token is returned directly
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: "email required" });
      return;
    }

    const pool = getPool();
    const [rows] = (await pool.execute("SELECT id FROM users WHERE email = ?", [
      email.toLowerCase().trim(),
    ])) as any[];
    const user = (rows as any[])[0];

    // Always 200 to avoid leaking user existence
    if (!user) {
      res.json({ message: "If that email exists, a reset link was sent." });
      return;
    }

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await pool.execute(
      "INSERT INTO password_reset_tokens (id, userId, token, expiresAt) VALUES (?, ?, ?, ?)",
      [randomUUID(), user.id, token, expiresAt],
    );

    res.json({
      message: "If that email exists, a reset link was sent.",
      // Expose token only outside production (would be emailed instead)
      ...(process.env.NODE_ENV !== "production" && { token }),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

// POST /api/auth/reset-password — consume a token and set a new password
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      res.status(400).json({ error: "token and newPassword required" });
      return;
    }
    if (newPassword.length < 8) {
      res
        .status(400)
        .json({ error: "newPassword must be at least 8 characters" });
      return;
    }

    const pool = getPool();
    const [rows] = (await pool.execute(
      "SELECT * FROM password_reset_tokens WHERE token = ? AND usedAt IS NULL AND expiresAt > NOW()",
      [token],
    )) as any[];
    const tokenRow = (rows as any[])[0];
    if (!tokenRow) {
      res.status(400).json({ error: "invalid or expired token" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.execute("UPDATE users SET passwordHash = ? WHERE id = ?", [
      newHash,
      tokenRow.userId,
    ]);
    await pool.execute(
      "UPDATE password_reset_tokens SET usedAt = NOW() WHERE id = ?",
      [tokenRow.id],
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "internal error" });
  }
});

export default router;
