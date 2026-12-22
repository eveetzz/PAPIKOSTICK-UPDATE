"use strict";

require("./lib/firebase");

const express = require("express");
const cors = require("cors");
const { buildContext } = require("./context");
const { HttpsError } = require("./lib/errors");

const usersController = require("./controllers/users");
const examsController = require("./controllers/exams");
const emailsController = require("./controllers/emails");

const app = express();

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN ||
  "https://eveetzz.github.io,http://localhost:5173,http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // Non-browser requests (no Origin header) and known origins are allowed.
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      return cb(new Error("Origin tidak diizinkan: " + origin));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "psi-api" });
});

// Verify the Bearer token once, then pass the callable-like context to controllers.
const withAuth = (controller) => async (req, res, next) => {
  try {
    const context = await buildContext(req);
    await controller(req, res, context);
  } catch (err) {
    next(err);
  }
};

// Users (uid di path karena admin mengelola user lain).
app.patch("/users/:uid/role", withAuth(usersController.setAdminRole));
app.post("/users", withAuth(usersController.createUser));
app.patch("/users/:uid", withAuth(usersController.editUser));
app.delete("/users/:uid", withAuth(usersController.deleteUser));
app.post("/users/:uid/reset", withAuth(usersController.resetProgress));
app.patch("/users/:uid/review", withAuth(usersController.setReview));

// Exams (uid diambil dari token, bukan URL).
app.post("/exams/start", withAuth(examsController.startExam));
app.post("/exams/extra-time", withAuth(examsController.requestExtraTime));
app.post("/exams/submit", withAuth(examsController.submitExam));

// Email.
app.post("/emails/exam", withAuth(emailsController.sendExamEmail));

// Error middleware: HttpsError -> HTTP status; unknown -> 500.
app.use((err, req, res, next) => {
  if (err instanceof HttpsError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message },
    });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({
    error: {
      code: "internal",
      message: err.message || "Internal server error",
    },
  });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`psi-api listening on port ${PORT}`);
});
