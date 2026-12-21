import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mountApi } from "./routes.js";
import { statusFor } from "./errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, "../dist");

export function createApp() {
  const app = express();

  app.use(express.json());
  mountApi(app);

  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(dist, "index.html"));
  });

  // Error handler terakhir: petakan AppError ke JSON yang sama dengan onCall.
  app.use((err, _req, res, _next) => {
    const code = err.code || "internal";
    console.error("[error]", err.message);
    res.status(statusFor(code)).json({
      error: {
        code: `functions/${code}`,
        message: err.message || "Terjadi kesalahan",
      },
    });
  });

  return app;
}
