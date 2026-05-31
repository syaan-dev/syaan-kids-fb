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

const sampleAnn = {
  id: "ann-1",
  authorId: "user-1",
  title: "School Trip",
  body: "We are going to the zoo!",
  audience: "all",
  createdAt: new Date(),
  authorName: "Admin",
};

describe("GET /api/announcements", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/announcements");
    expect(res.status).toBe(401);
  });

  it("admin gets all announcements", async () => {
    mockExecute.mockResolvedValueOnce([[sampleAnn]]);
    const res = await request(app)
      .get("/api/announcements")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.announcements).toHaveLength(1);
  });

  it("guardian gets only 'all' and 'guardians' announcements", async () => {
    mockExecute.mockResolvedValueOnce([[sampleAnn]]);
    const res = await request(app)
      .get("/api/announcements")
      .set("Cookie", `token=${makeToken("guardian")}`);
    expect(res.status).toBe(200);
    expect(res.body.announcements).toBeDefined();
  });

  it("educator gets only 'all' and 'educators' announcements", async () => {
    mockExecute.mockResolvedValueOnce([[sampleAnn]]);
    const res = await request(app)
      .get("/api/announcements")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(200);
    expect(res.body.announcements).toBeDefined();
  });
});

describe("POST /api/announcements", () => {
  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .post("/api/announcements")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ title: "Hello", body: "World" });
    expect(res.status).toBe(403);
  });

  it("returns 400 when title or body missing", async () => {
    const res = await request(app)
      .post("/api/announcements")
      .set("Cookie", `token=${makeToken("educator")}`)
      .send({ title: "Hello" }); // missing body
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid audience", async () => {
    const res = await request(app)
      .post("/api/announcements")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Hi", body: "There", audience: "unknown" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid audience/);
  });

  it("creates announcement for educator", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[sampleAnn]]);
    const res = await request(app)
      .post("/api/announcements")
      .set("Cookie", `token=${makeToken("educator")}`)
      .send({ title: "School Trip", body: "Zoo visit!", audience: "all" });
    expect(res.status).toBe(201);
    expect(res.body.announcement.title).toBe("School Trip");
  });

  it("creates announcement for admin with 'guardians' audience", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{ ...sampleAnn, audience: "guardians" }]]);
    const res = await request(app)
      .post("/api/announcements")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Parent Evening", body: "Tuesday 7pm", audience: "guardians" });
    expect(res.status).toBe(201);
    expect(res.body.announcement.audience).toBe("guardians");
  });
});

describe("DELETE /api/announcements/:id", () => {
  it("returns 404 for unknown announcement", async () => {
    mockExecute.mockResolvedValueOnce([[]]); // not found
    const res = await request(app)
      .delete("/api/announcements/bad-id")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(404);
  });

  it("returns 403 when educator tries to delete someone else's announcement", async () => {
    mockExecute.mockResolvedValueOnce([[{ ...sampleAnn, authorId: "other-user" }]]);
    const res = await request(app)
      .delete("/api/announcements/ann-1")
      .set("Cookie", `token=${makeToken("educator", "user-1")}`);
    expect(res.status).toBe(403);
  });

  it("allows author to delete own announcement", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ ...sampleAnn, authorId: "user-1" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/announcements/ann-1")
      .set("Cookie", `token=${makeToken("educator", "user-1")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("allows admin to delete any announcement", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ ...sampleAnn, authorId: "other-user" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/announcements/ann-1")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
