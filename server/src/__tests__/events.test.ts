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

const sampleEvent = {
  id: "evt-1",
  title: "Sports Day",
  description: "Annual sports day",
  startDate: "2025-06-01",
  endDate: "2025-06-01",
  allDay: 1,
  classId: null,
  createdByName: "Admin",
  className: null,
};

describe("GET /api/events", () => {
  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(401);
  });

  it("returns events list for authenticated user", async () => {
    mockExecute.mockResolvedValueOnce([[sampleEvent]]);
    const res = await request(app)
      .get("/api/events")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].title).toBe("Sports Day");
  });

  it("filters events by year/month", async () => {
    mockExecute.mockResolvedValueOnce([[sampleEvent]]);
    const res = await request(app)
      .get("/api/events?year=2025&month=6")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(200);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining("YEAR(e.startDate)"),
      expect.arrayContaining(["2025", "6"]),
    );
  });
});

describe("POST /api/events", () => {
  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ title: "Test", startDate: "2025-06-01" });
    expect(res.status).toBe(403);
  });

  it("returns 400 when title missing", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ startDate: "2025-06-01" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when startDate missing", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "No date event" });
    expect(res.status).toBe(400);
  });

  it("creates event and returns 201", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/events")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Sports Day", startDate: "2025-06-01" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Sports Day");
    expect(res.body.id).toBeDefined();
  });

  it("educator can create events", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/events")
      .set("Cookie", `token=${makeToken("educator", "edu-1")}`)
      .send({ title: "Class Party", startDate: "2025-07-01", classId: "cls-1" });
    expect(res.status).toBe(201);
  });
});

describe("PUT /api/events/:id", () => {
  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .put("/api/events/evt-1")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ title: "Updated", startDate: "2025-06-01" });
    expect(res.status).toBe(403);
  });

  it("updates event for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .put("/api/events/evt-1")
      .set("Cookie", `token=${makeToken("admin")}`)
      .send({ title: "Updated Sports Day", startDate: "2025-06-02" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("DELETE /api/events/:id", () => {
  it("returns 403 for educator", async () => {
    const res = await request(app)
      .delete("/api/events/evt-1")
      .set("Cookie", `token=${makeToken("educator")}`);
    expect(res.status).toBe(403);
  });

  it("deletes event for admin", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .delete("/api/events/evt-1")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("POST /api/events/:id/rsvp", () => {
  it("returns 400 for invalid status", async () => {
    const res = await request(app)
      .post("/api/events/evt-1/rsvp")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ status: "unknown" });
    expect(res.status).toBe(400);
  });

  it("accepts attending rsvp", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/events/evt-1/rsvp")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ status: "attending" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("accepts declined rsvp", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/events/evt-1/rsvp")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ status: "declined" });
    expect(res.status).toBe(200);
  });

  it("accepts maybe rsvp", async () => {
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    const res = await request(app)
      .post("/api/events/evt-1/rsvp")
      .set("Cookie", `token=${makeToken("guardian")}`)
      .send({ status: "maybe" });
    expect(res.status).toBe(200);
  });
});

describe("GET /api/events/:id/rsvps", () => {
  it("returns 403 for guardian", async () => {
    const res = await request(app)
      .get("/api/events/evt-1/rsvps")
      .set("Cookie", `token=${makeToken("guardian")}`);
    expect(res.status).toBe(403);
  });

  it("returns rsvp list for admin", async () => {
    const rsvp = { userId: "u-1", name: "Jane Doe", email: "jane@test.com", status: "attending" };
    mockExecute.mockResolvedValueOnce([[rsvp]]);
    const res = await request(app)
      .get("/api/events/evt-1/rsvps")
      .set("Cookie", `token=${makeToken("admin")}`);
    expect(res.status).toBe(200);
    expect(res.body.rsvps).toHaveLength(1);
    expect(res.body.rsvps[0].status).toBe("attending");
  });
});
