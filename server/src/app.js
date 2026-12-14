import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { requestId } from "./utils/http.js";
import { AppError } from "./utils/AppError.js";
import { verifyToken } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

import authRoutes from "./routes/authRoutes.js";
import candidateRoutes from "./routes/candidateRoutes.js";
import { configRoutes, examSessionRoutes } from "./routes/examRoutes.js";
import resultRoutes from "./routes/resultRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";

export const createApp = () => {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(
          AppError.forbidden(`Origin tidak diizinkan: ${origin}`),
        );      },
      credentials: false,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(requestId);

  app.get("/api/v1/health", (_req, res) =>
    res.json({ success: true, data: { status: "ok" } }),
  );

  app.use("/api/v1/auth", verifyToken, authRoutes);
  app.use("/api/v1/candidates", verifyToken, candidateRoutes);
  app.use("/api/v1/results", verifyToken, resultRoutes);
  app.use("/api/v1/audit-logs", verifyToken, auditRoutes);
  app.use("/api/v1/exam-sessions", verifyToken, examSessionRoutes);
  app.use("/api/v1/config", verifyToken, configRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
