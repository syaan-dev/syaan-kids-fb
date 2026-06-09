import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import path from "path";
import { apiLimiter } from "./middleware/rateLimit";
import authRouter from "./routes/auth";
import childrenRouter from "./routes/children";
import attendanceRouter from "./routes/attendance";
import messagesRouter from "./routes/messages";
import reportsRouter from "./routes/reports";
import adminRouter from "./routes/admin";
import guardianRouter from "./routes/guardian";
import educatorRouter from "./routes/educator";
import notificationsRouter from "./routes/notifications";
import classesRouter from "./routes/classes";
import announcementsRouter from "./routes/announcements";
import eventsRouter from "./routes/events";
import schedulesRouter from "./routes/schedules";
import holidaysRouter from "./routes/holidays";

const app = express();

// Disable ETags — prevents browsers (Flutter Web) from sending If-None-Match
// and receiving 304 empty responses on API calls.
app.set("etag", false);

// Trust the first proxy hop so express-rate-limit can correctly read client IPs
// from X-Forwarded-For (set by nginx, load balancers, or local proxies).
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

const normalizeOrigin = (value: string) =>
  value
    .replace(/[\u200B-\u200D\uFEFF\u2060]/g, "")
    .trim()
    .replace(/\/$/, "");

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((s) => normalizeOrigin(s))
  .concat([
    "http://localhost:3000",
    "http://localhost:4040", // Flutter web default dev port
    "http://localhost:8080",
    "http://localhost:8081",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:8080",
    "http://127.0.0.1:8081",
  ])
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, etc.)
      if (!origin) return callback(null, true);
      const normalizedOrigin = normalizeOrigin(origin);
      if (allowedOrigins.includes(normalizedOrigin))
        return callback(null, true);
      // Allow any localhost port in development
      if (
        process.env.NODE_ENV !== "production" &&
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)
      ) {
        return callback(null, true);
      }
      callback(new Error(`CORS: origin ${normalizedOrigin} not allowed`));
    },
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
app.use("/api", apiLimiter);

app.use("/api/auth", authRouter);
app.use("/api/children", childrenRouter);
app.use("/api/attendance", attendanceRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/guardian", guardianRouter);
app.use("/api/educator", educatorRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/classes", classesRouter);
app.use("/api/announcements", announcementsRouter);
app.use("/api/events", eventsRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/holidays", holidaysRouter);

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, timestamp: new Date().toISOString() }),
);

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res
      .status(err.status || 500)
      .json({ error: err.message || "Internal server error" });
  },
);

export default app;
