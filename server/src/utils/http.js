import { randomUUID } from "node:crypto";

/**
 * Membungkus handler async agar galat dilempar ke error handler Express.
 */
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

/**
 * Menempelkan requestId pada request dan response.
 */
export const requestId = (req, res, next) => {
  req.id = req.get("X-Request-Id") || randomUUID();
  res.set("X-Request-Id", req.id);
  next();
};

/**
 * Format balasan sukses yang seragam.
 */
export const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });

/**
 * Format balasan sukses berhalaman.
 */
export const okPage = (res, data, meta) =>
  res.status(200).json({ success: true, data, meta });
