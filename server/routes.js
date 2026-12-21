import * as handlers from "./handlers.js";
import { requireAuth } from "./auth.js";
import { AppError, statusFor } from "./errors.js";

export function mountApi(app) {
  app.post("/api/:name", requireAuth, async (req, res) => {
    const name = req.params.name;
    const fn = handlers[name];

    if (typeof fn !== "function") {
      const err = new AppError("not-found", `Endpoint tidak ada: ${name}`);
      return res.status(statusFor(err.code)).json({
        error: { code: `functions/${err.code}`, message: err.message },
      });
    }

    try {
      const data = await fn(req.body || {}, { auth: req.auth });
      res.json({ data });
    } catch (e) {
      const code = e.code || "internal";
      console.error(`[api] ${name}:`, e.message);
      res.status(statusFor(code)).json({
        error: { code: `functions/${code}`, message: e.message || "Terjadi kesalahan" },
      });
    }
  });
}
