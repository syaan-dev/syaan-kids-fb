import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import app from "../app";

const SECRET = "test-secret-for-jest";

// Mock DB pool
const mockExecute = jest.fn();
jest.mock("../db/pool", () => ({
  getPool: jest.fn(() => ({ execute: mockExecute })),
}));

// Bypass rate limiter in tests
jest.mock("../middleware/rateLimit", () => ({
  loginLimiter: (_: any, __: any, next: any) => next(),
  apiLimiter: (_: any, __: any, next: any) => next(),
}));

function makeToken(role = "admin", id = "user-1") {
  return jwt.sign({ id, email: "test@example.com", role, name: "Test" }, SECRET);
}

describe("POST /api/auth/login", () => {
  it("returns 400 when email or password missing", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "x@x.com" });
    expect(res.status).toBe(400);
  });

  it("returns 401 for unknown email", async () => {
    mockExecute.mockResolvedValueOnce([[]]);
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "pass" });
    expect(res.status).toBe(401);
  });

  it("returns 401 for wrong password", async () => {
    const hash = await bcrypt.hash("correct", 4);
    mockExecute.mockResolvedValueOnce([[{ id: "1", email: "a@b.com", role: "admin", name: "A", passwordHash: hash }]]);
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("returns 200 and sets cookie for valid credentials", async () => {
    const hash = await bcrypt.hash("password", 4);
    mockExecute.mockResolvedValueOnce([[{ id: "1", email: "a@b.com", role: "admin", name: "Admin", passwordHash: hash }]]);
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "password" });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("a@b.com");
    expect(res.headers["set-cookie"]).toBeDefined();
  });
});

describe("GET /api/auth/me", () => {
  it("returns 401 without cookie", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns user with valid token", async () => {
    const token = makeToken("educator", "u-1");
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("educator");
  });
});

describe("POST /api/auth/logout", () => {
  it("clears cookie and returns ok", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("POST /api/auth/change-password", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app)
      .post("/api/auth/change-password")
      .send({ currentPassword: "old", newPassword: "newpass1" });
    expect(res.status).toBe(401);
  });

  it("returns 400 when fields missing", async () => {
    const token = makeToken();
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", `token=${token}`)
      .send({ currentPassword: "old" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when new password too short", async () => {
    const token = makeToken();
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", `token=${token}`)
      .send({ currentPassword: "old", newPassword: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/8 characters/);
  });

  it("returns 401 when current password wrong", async () => {
    const hash = await bcrypt.hash("correct", 4);
    mockExecute.mockResolvedValueOnce([[{ id: "user-1", passwordHash: hash }]]);
    const token = makeToken();
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", `token=${token}`)
      .send({ currentPassword: "wrong", newPassword: "newpassword" });
    expect(res.status).toBe(401);
  });

  it("returns 200 when password changed successfully", async () => {
    const hash = await bcrypt.hash("correct", 4);
    mockExecute
      .mockResolvedValueOnce([[{ id: "user-1", passwordHash: hash }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const token = makeToken();
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", `token=${token}`)
      .send({ currentPassword: "correct", newPassword: "newpassword" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("POST /api/auth/forgot-password", () => {
  it("returns 400 when email missing", async () => {
    const res = await request(app).post("/api/auth/forgot-password").send({});
    expect(res.status).toBe(400);
  });

  it("returns 200 even when email not found (no leak)", async () => {
    mockExecute.mockResolvedValueOnce([[]]); // no user found
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.message).toBeDefined();
  });

  it("returns token in dev mode when email exists", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: "user-1" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "admin@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined(); // returned in non-production
  });
});

describe("POST /api/auth/reset-password", () => {
  it("returns 400 when fields missing", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "abc" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid or expired token", async () => {
    mockExecute.mockResolvedValueOnce([[]]); // no matching token
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "badtoken", newPassword: "newpassword" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired/);
  });

  it("resets password with valid token", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: "tok-1", userId: "user-1" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "validtoken123", newPassword: "newpassword" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
