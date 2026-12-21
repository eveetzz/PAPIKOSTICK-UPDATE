import { auth } from "./lib/admin.js";
import { AppError } from "./errors.js";

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return next(new AppError("unauthenticated", "Token tidak ada"));
  }

  try {
    const decoded = await auth.verifyIdToken(token);
    req.auth = { uid: decoded.uid, token: decoded };
    next();
  } catch {
    next(new AppError("unauthenticated", "Token tidak valid atau kedaluwarsa"));
  }
}
