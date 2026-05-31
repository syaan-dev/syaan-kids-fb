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

const sampleClass = { id: "cls-1", name: "Sunshine", description: "Morning class", createdAt: new Date() };

describe("GET /api/classes", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/classes");
    expect(res.status).toBe(401);
  });

  it("returns class list for authenticated user", async () => {
    mockExecute.mockResolvedValueOnce([[{ ...sampleClass, childCount: 2, educatorCount: 1 }]]);
    const token = makeToken("educator");
    const res = await request(app)
      .get("/api/classes")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.classes).toHaveLength(1);
    expect(res.body.classes[0].name).toBe("Sunshine");
  });
});

describe("GET /api/classes/:id", () => {
  it("returns 404 for unknown class", async () => {
    mockExecute.mockResolvedValueOnce([[]]); // no class
    const token = makeToken();
    const res = await request(app)
      .get("/api/classes/unknown-id")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(404);
  });

  it("returns class with children and educators", async () => {
    mockExecute
      .mockResolvedValueOnce([[sampleClass]])
      .mockResolvedValueOnce([[{ id: "c-1", firstName: "Alice" }]])
      .mockResolvedValueOnce([[{ id: "u-1", name: "Ms. Smith", email: "smith@school.com" }]]);
    const token = makeToken();
    const res = await request(app)
      .get("/api/classes/cls-1")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.class.children).toHaveLength(1);
    expect(res.body.class.educators).toHaveLength(1);
  });
});

describe("POST /api/classes", () => {
  it("returns 403 for non-admin", async () => {
    const token = makeToken("educator");
    const res = await request(app)
      .post("/api/classes")
      .set("Cookie", `token=${token}`)
      .send({ name: "New Class" });
    expect(res.status).toBe(403);
  });

  it("returns 400 when name missing", async () => {
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes")
      .set("Cookie", `token=${token}`)
      .send({ description: "No name" });
    expect(res.status).toBe(400);
  });

  it("creates class and returns 201", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[sampleClass]]);
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes")
      .set("Cookie", `token=${token}`)
      .send({ name: "Sunshine", description: "Morning class" });
    expect(res.status).toBe(201);
    expect(res.body.class.name).toBe("Sunshine");
  });
});

describe("DELETE /api/classes/:id", () => {
  it("returns 403 for non-admin", async () => {
    const token = makeToken("guardian");
    const res = await request(app)
      .delete("/api/classes/cls-1")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(403);
  });

  it("deletes class for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const token = makeToken("admin");
    const res = await request(app)
      .delete("/api/classes/cls-1")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("POST /api/classes/:id/children", () => {
  it("returns 400 when childId missing", async () => {
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes/cls-1/children")
      .set("Cookie", `token=${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it("adds child to class", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes/cls-1/children")
      .set("Cookie", `token=${token}`)
      .send({ childId: "child-1" });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
  });
});

describe("DELETE /api/classes/:id/children/:childId", () => {
  it("removes child from class", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const token = makeToken("admin");
    const res = await request(app)
      .delete("/api/classes/cls-1/children/child-1")
      .set("Cookie", `token=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("POST /api/classes/:id/educators", () => {
  it("returns 400 when educatorId missing", async () => {
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes/cls-1/educators")
      .set("Cookie", `token=${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it("adds educator to class", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const token = makeToken("admin");
    const res = await request(app)
      .post("/api/classes/cls-1/educators")
      .set("Cookie", `token=${token}`)
      .send({ educatorId: "edu-1" });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
  });
});
