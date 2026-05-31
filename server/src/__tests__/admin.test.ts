import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app";

const SECRET = "test-secret-for-jest";

const mockExecute = jest.fn();
jest.mock("../db/pool", () => ({
  getPool: jest.fn(() => ({ execute: mockExecute })),
}));
jest.mock("../middleware/rateLimit", () => ({
  loginLimiter: (_: any, __: any, next: any) => next(),
  apiLimiter: (_: any, __: any, next: any) => next(),
}));

function makeToken(role = "admin", id = "user-1") {
  return jwt.sign({ id, email: "test@example.com", role, name: "Test" }, SECRET);
}

describe("GET /api/admin/guardian-links", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/admin/guardian-links");
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .get("/api/admin/guardian-links")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(403);
  });

  it("returns list of guardian-child links for admin", async () => {
    const sampleLinks = [
      {
        childId: "c-1",
        guardianId: "g-1",
        childName: "Alice Anderson",
        guardianName: "Jane Anderson",
        guardianEmail: "jane@example.com",
      },
    ];
    mockExecute.mockResolvedValueOnce([sampleLinks]);
    const res = await request(app)
      .get("/api/admin/guardian-links")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.links).toHaveLength(1);
    expect(res.body.links[0].childName).toBe("Alice Anderson");
  });
});

describe("POST /api/admin/guardian-links", () => {
  it("returns 400 when childId or guardianId missing", async () => {
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/admin/guardian-links")
      .set("Cookie", `token=${token}`)
      .send({ childId: "c-1" }); // missing guardianId
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/);
  });

  it("creates guardian link", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/admin/guardian-links")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ childId: "c-1", guardianId: "g-1" });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
  });

  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .post("/api/admin/guardian-links")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ childId: "c-1", guardianId: "g-1" });
    expect(res.status).toBe(403);
  });
});

describe("DELETE /api/admin/guardian-links/:childId/:guardianId", () => {
  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .delete("/api/admin/guardian-links/c-1/g-1")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(403);
  });

  it("deletes guardian link for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/admin/guardian-links/c-1/g-1")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("GET /api/admin/stats", () => {
  it("returns stats for admin", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ total: 10 }]])
      .mockResolvedValueOnce([[{ total: 5 }]])
      .mockResolvedValueOnce([[{ present: 7 }]])
      .mockResolvedValueOnce([[{ total: 3 }]]);
    const res = await request(app)
      .get("/api/admin/stats")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.totalChildren).toBe(10);
    expect(res.body.totalUsers).toBe(5);
    expect(res.body.presentToday).toBe(7);
  });
});

describe("POST /api/admin/users", () => {
  it("returns 400 when required fields missing", async () => {
    const res = await request(app)
      .post("/api/admin/users")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ name: "No Email" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid role", async () => {
    const res = await request(app)
      .post("/api/admin/users")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ name: "X", email: "x@x.com", password: "pass", role: "superuser" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid role/);
  });

  it("creates user successfully", async () => {
    const newUser = { id: "u-new", name: "Jane", email: "jane@school.com", role: "educator", createdAt: new Date() };
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[newUser]]);
    const res = await request(app)
      .post("/api/admin/users")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ name: "Jane", email: "jane@school.com", password: "password123", role: "educator" });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("jane@school.com");
  });
});
