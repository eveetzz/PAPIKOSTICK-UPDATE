import { getAuth, getDb } from "../config/firebase.js";
import { AppError } from "../utils/AppError.js";

/**
 * Memverifikasi Firebase ID token pada header Authorization
 * dan memuat profil aplikasi dari koleksi `users`.
 */
export const verifyToken = async (req, _res, next) => {
  try {
    const header = req.get("Authorization") || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      throw AppError.unauthenticated("Header Authorization tidak berisi Bearer token.");
    }

    let decoded;
    try {
      decoded = await getAuth().verifyIdToken(token);
    } catch {
      throw AppError.unauthenticated("Token tidak valid atau sudah kedaluwarsa.");
    }

    const snapshot = await getDb().collection("users").doc(decoded.uid).get();
    const profile = snapshot.exists ? snapshot.data() : null;

    req.auth = {
      uid: decoded.uid,
      email: decoded.email || profile?.email || null,
      role: profile?.role === "admin" ? "admin" : "user",
      profile,
    };

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Membatasi endpoint pada peran tertentu.
 * @param {...string} roles
 */
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.auth) return next(AppError.unauthenticated());
    if (!roles.includes(req.auth.role)) {
      return next(
        AppError.forbidden(`Endpoint ini hanya untuk peran: ${roles.join(", ")}.`),
      );
    }
    next();
  };
