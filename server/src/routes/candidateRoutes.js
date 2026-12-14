import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
import { requireRole } from "../middleware/auth.js";
import { AppError } from "../utils/AppError.js";
import {
  createUser,
  deleteUser,
  findExistingEmails,
  getUser,
  listUsers,
  resetUserProgress,
  setReviewStatus,
  updateUser,
} from "../services/candidateService.js";
import { sendInvites } from "../services/emailService.js";
import { writeAuditLog } from "../services/auditService.js";

const router = Router();

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
});

const createSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(100),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter.").max(128),
  role: z.enum(["admin", "user"]).default("user"),
  position: z.string().trim().max(100).optional(),
  company: z.string().trim().max(100).optional(),
  sendInvite: z.boolean().optional(),
});

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().email().optional(),
    role: z.enum(["admin", "user"]).optional(),
    position: z.string().trim().max(100).optional(),
    company: z.string().trim().max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

const reviewSchema = z.object({
  reviewed: z.boolean(),
});

const duplicateSchema = z.object({
  emails: z.array(z.string()).max(1000),
});

const inviteSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1).max(100),
});

router.use(requireRole("admin"));

router.get(
  "/",
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const items = await listUsers();
    const search = req.query.search?.toLowerCase();
    const filtered = search
      ? items.filter(
          (item) =>
            String(item.displayName || "").toLowerCase().includes(search) ||
            String(item.email || "").toLowerCase().includes(search),
        )
      : items;
    return ok(res, filtered);
  }),
);

router.get(
  "/:uid",
  asyncHandler(async (req, res) => ok(res, await getUser(req.params.uid))),
);

router.post(
  "/",
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const created = await createUser({ ...req.body, actorUid: req.auth.uid });

    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "CANDIDATE_CREATED",
      targetUid: created.id,
      metadata: { email: created.email, role: created.role },
      requestId: req.id,
    });

    if (req.body.sendInvite) {
      const invite = await sendInvites([created.id]);
      return ok(res, { candidate: created, invite }, 201);
    }

    return ok(res, created, 201);
  }),
);

router.patch(
  "/:uid",
  validate({ body: updateSchema }),
  asyncHandler(async (req, res) => {
    const updated = await updateUser(req.params.uid, req.body);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "CANDIDATE_UPDATED",
      targetUid: req.params.uid,
      metadata: { fields: Object.keys(req.body) },
      requestId: req.id,
    });
    return ok(res, updated);
  }),
);

router.delete(
  "/:uid",
  asyncHandler(async (req, res) => {
    if (req.params.uid === req.auth.uid) {
      throw AppError.badRequest("Tidak dapat menghapus akun sendiri.");
    }
    await deleteUser(req.params.uid);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "CANDIDATE_DELETED",
      targetUid: req.params.uid,
      requestId: req.id,
    });
    return ok(res, { uid: req.params.uid, deleted: true });
  }),
);

router.post(
  "/:uid/reset",
  asyncHandler(async (req, res) => {
    await resetUserProgress(req.params.uid);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "CANDIDATE_PROGRESS_RESET",
      targetUid: req.params.uid,
      requestId: req.id,
    });
    return ok(res, { uid: req.params.uid, reset: true });
  }),
);

router.patch(
  "/:uid/review",
  validate({ body: reviewSchema }),
  asyncHandler(async (req, res) => {
    await setReviewStatus(req.params.uid, req.body.reviewed, req.auth.uid);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "RESULT_REVIEWED",
      targetUid: req.params.uid,
      metadata: { reviewed: req.body.reviewed },
      requestId: req.id,
    });
    return ok(res, { uid: req.params.uid, reviewed: req.body.reviewed });
  }),
);

router.post(
  "/check-duplicates",
  validate({ body: duplicateSchema }),
  asyncHandler(async (req, res) => {
    const existing = await findExistingEmails(req.body.emails);
    return ok(res, { existing });
  }),
);

router.post(
  "/invite",
  validate({ body: inviteSchema }),
  asyncHandler(async (req, res) => {
    const result = await sendInvites(req.body.userIds);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "INVITE_SENT",
      metadata: { count: result.sent, failed: result.failed },
      requestId: req.id,
    });
    return ok(res, result);
  }),
);

export default router;
