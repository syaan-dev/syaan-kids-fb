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

const sampleHoliday = {
  id: "hol-1",
  title: "Summer Break",
  startDate: "2025-07-01",
  endDate: "2025-08-31",
  type: "holiday",
};

describe("GET /api/holidays", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/holidays");
    expect(res.status).toBe(401);
  });

  it("returns holiday list for any authenticated user", async () => {
    mockExecute.mockResolvedValueOnce([[sampleHoliday]]);
    const res = await request(app)
      .get("/api/holidays")
      .set("Cookie", `token=${makeToken("guardian")}`);
    expect(res.status).toBe(200);
    expect(res.body.holidays).toHaveLength(1);
    expect(res.body.holidays[0].title).toBe("Summer Break");
  });

  it("filters by year when provided", async () => {
    mockExecute.mockResolvedValueOnce([[sampleHoliday]]);
    const res = await request(app)
      .get("/api/holidays?year=2025")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(200);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining("YEAR(startDate)"),
      expect.arrayContaining(["2025"]),
    );
  });
});

describe("POST /api/holidays", () => {
  it("returns 403 for educator", async () => {
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("educator")}`)
      .send({ title: "Test", startDate: "2025-12-25", endDate: "2025-12-26" });
    expect(res.status).toBe(403);
  });

  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ title: "Test", startDate: "2025-12-25", endDate: "2025-12-26" });
    expect(res.status).toBe(403);
  });

  it("returns 400 when title missing", async () => {
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ startDate: "2025-12-25", endDate: "2025-12-26" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when startDate missing", async () => {
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Christmas", endDate: "2025-12-26" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid type", async () => {
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Test", startDate: "2025-12-25", endDate: "2025-12-26", type: "invalid_type" });
    expect(res.status).toBe(400);
  });

  it("creates holiday and returns 201", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Christmas", startDate: "2025-12-25", endDate: "2025-12-26", type: "holiday" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Christmas");
    expect(res.body.type).toBe("holiday");
    expect(res.body.id).toBeDefined();
  });

  it("defaults type to holiday when omitted", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Staff Training", startDate: "2025-09-01", endDate: "2025-09-01" });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe("holiday");
  });

  it("creates closure type", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/holidays")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Emergency Closure", startDate: "2025-11-01", endDate: "2025-11-01", type: "closure" });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe("closure");
  });
});

describe("PUT /api/holidays/:id", () => {
  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .put("/api/holidays/hol-1")
      .set("Cookie", `token=${makeToken("educator")}`)
      .send({ title: "Updated", startDate: "2025-07-01", endDate: "2025-07-01" });
    expect(res.status).toBe(403);
  });

  it("updates holiday for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .put("/api/holidays/hol-1")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Extended Summer", startDate: "2025-07-01", endDate: "2025-09-15", type: "holiday" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("DELETE /api/holidays/:id", () => {
  it("returns 403 for educator", async () => {
    const res = await request(app)
      .delete("/api/holidays/hol-1")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(403);
  });

  it("deletes holiday for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/holidays/hol-1")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
