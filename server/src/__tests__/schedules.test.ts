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

const sampleSchedule = {
  id: "sch-1",
  classId: "cls-1",
  className: "Sunshine",
  dayOfWeek: 1,
  startTime: "09:00:00",
  endTime: "10:00:00",
  activity: "Morning Circle",
  location: "Room 1",
};

describe("GET /api/schedules", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/schedules");
    expect(res.status).toBe(401);
  });

  it("returns all schedules for admin", async () => {
    mockExecute.mockResolvedValueOnce([[sampleSchedule]]);
    const res = await request(app)
      .get("/api/schedules")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.schedules).toHaveLength(1);
    expect(res.body.schedules[0].activity).toBe("Morning Circle");
  });

  it("filters by classId when provided", async () => {
    mockExecute.mockResolvedValueOnce([[sampleSchedule]]);
    const res = await request(app)
      .get("/api/schedules?classId=cls-1")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(200);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining("s.classId = ?"),
      expect.arrayContaining(["cls-1"]),
    );
  });

  it("guardian sees filtered schedules for their children", async () => {
    mockExecute.mockResolvedValueOnce([[sampleSchedule]]);
    const res = await request(app)
      .get("/api/schedules")
      .set("Cookie", `token=${makeToken("guardian", "guardian-1")}`);
    expect(res.status).toBe(200);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining("child_guardians"),
      expect.arrayContaining(["guardian-1"]),
    );
  });
});

describe("POST /api/schedules", () => {
  it("returns 403 for educator", async () => {
    const res = await request(app)
      .post("/api/schedules")
      .set("Cookie", `token=${makeToken("educator")}`)
      .send({ classId: "cls-1", dayOfWeek: 1, startTime: "09:00", endTime: "10:00", activity: "Math" });
    expect(res.status).toBe(403);
  });

  it("returns 400 when required fields missing", async () => {
    const res = await request(app)
      .post("/api/schedules")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ classId: "cls-1" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid dayOfWeek", async () => {
    const res = await request(app)
      .post("/api/schedules")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ classId: "cls-1", dayOfWeek: 8, startTime: "09:00", endTime: "10:00", activity: "Math" });
    expect(res.status).toBe(400);
  });

  it("creates schedule entry and returns 201", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/schedules")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ classId: "cls-1", dayOfWeek: 1, startTime: "09:00", endTime: "10:00", activity: "Morning Circle", location: "Room 1" });
    expect(res.status).toBe(201);
    expect(res.body.activity).toBe("Morning Circle");
    expect(res.body.id).toBeDefined();
  });
});

describe("PUT /api/schedules/:id", () => {
  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .put("/api/schedules/sch-1")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ classId: "cls-1", dayOfWeek: 2, startTime: "09:00", endTime: "10:00", activity: "Art" });
    expect(res.status).toBe(403);
  });

  it("updates schedule for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .put("/api/schedules/sch-1")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ classId: "cls-1", dayOfWeek: 2, startTime: "10:00", endTime: "11:00", activity: "Art" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("DELETE /api/schedules/:id", () => {
  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .delete("/api/schedules/sch-1")
      .set("Cookie", `token=${makeToken("guardian")}`);
    expect(res.status).toBe(403);
  });

  it("deletes schedule for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/schedules/sch-1")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
