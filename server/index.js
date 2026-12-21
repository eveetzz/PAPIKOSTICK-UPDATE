"use strict";

require("./lib/firebase");

const express = require("express");
const cors = require("cors");
const { handlers } = require("./handlers");
const { buildContext } = require("./context");
const { HttpsError } = require("./lib/errors");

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
    methods: ["POST", "GET", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "psi-api" });
});

app.post("/api/:name", async (req, res, next) => {
  try {
    const name = req.params.name;
    const handler = handlers[name];
    if (!handler) {
      throw new HttpsError("not-found", `Endpoint tidak ditemukan: ${name}`);
    }
    const context = await buildContext(req);
    const result = await handler(req.body || {}, context);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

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
