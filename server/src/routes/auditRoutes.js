import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok, okPage } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
import { requireRole } from "../middleware/auth.js";
import { listAuditLogs } from "../services/auditService.js";

const router = Router();

const query = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  actorUid: z.string().trim().optional(),
  action: z.string().trim().optional(),
});

router.get(
  "/",
  requireRole("admin"),
  validate({ query }),
  asyncHandler(async (req, res) => {
    const { page, limit, ...filters } = req.query;
    const { items, total } = await listAuditLogs({ page, limit, ...filters });
    return okPage(res, items, { page, limit, total });
  }),
);

export default router;
