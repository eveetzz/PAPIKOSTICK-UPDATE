import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
import { getDb } from "../config/firebase.js";
import { AppError } from "../utils/AppError.js";

const router = Router();

const syncSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
});

/**
 * Sinkronisasi profil setelah login Google atau registrasi.
 * Idempoten: dokumen yang sudah ada tidak ditimpa.
 */
router.post(
  "/sync-profile",
  validate({ body: syncSchema }),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const ref = db.collection("users").doc(req.auth.uid);
    const snapshot = await ref.get();

    if (snapshot.exists) {
      return ok(res, { uid: req.auth.uid, created: false, role: snapshot.data().role });
    }

    const name = req.body.name || req.auth.email?.split("@")[0] || "Pengguna";

    await ref.set({
      email: req.auth.email,
      displayName: name,
      role: "user",
      position: "-",
      company: "-",
      examStatus: "-",
      examStartTime: null,
      examEndTime: null,
      hasReviewed: false,
      emailSentAt: null,
      createdAt: Date.now(),
      createdBy: null,
    });

    return ok(res, { uid: req.auth.uid, created: true, role: "user" }, 201);
  }),
);

/**
 * Profil pengguna aktif beserta perannya.
 */
router.get(
  "/me",
  asyncHandler(async (req, res) => {
    if (!req.auth.profile) {
      throw AppError.notFound("Profil pengguna belum dibuat.");
    }
    const { password, ...profile } = req.auth.profile;
    return ok(res, {
      uid: req.auth.uid,
      role: req.auth.role,
      ...profile,
    });
  }),
);

export default router;
