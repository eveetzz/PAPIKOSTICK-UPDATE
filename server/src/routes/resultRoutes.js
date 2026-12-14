import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok, okPage } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
import { requireRole } from "../middleware/auth.js";
import {
  compareResults,
  getResult,
  listResults,
} from "../services/resultService.js";
import { setReviewStatus } from "../services/candidateService.js";
import { writeAuditLog } from "../services/auditService.js";

const router = Router();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: z.enum(["completed", "uncompleted"]).optional(),
});

const compareBody = z.object({
  resultIds: z.array(z.string().min(1)).min(2).max(5),
  traits: z.array(z.string().min(1).max(2)).optional(),
});

const reviewBody = z.object({
  reviewed: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

router.get(
  "/",
  requireRole("admin"),
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { items, total, page, limit } = await listResults(req.query);
    return okPage(res, items, { page, limit, total });
  }),
);

router.post(
  "/compare",
  requireRole("admin"),
  validate({ body: compareBody }),
  asyncHandler(async (req, res) =>
    ok(res, await compareResults(req.body.resultIds, req.body.traits)),
  ),
);

router.get(
  "/:resultId",
  asyncHandler(async (req, res) =>
    ok(res, await getResult(req.params.resultId, req.auth)),
  ),
);

router.patch(
  "/:resultId/review",
  requireRole("admin"),
  validate({ body: reviewBody }),
  asyncHandler(async (req, res) => {
    const result = await getResult(req.params.resultId, req.auth);
    await setReviewStatus(result.uid, req.body.reviewed, req.auth.uid);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "RESULT_REVIEWED",
      targetUid: result.uid,
      metadata: {
        resultId: req.params.resultId,
        reviewed: req.body.reviewed,
        note: req.body.note || null,
      },
      requestId: req.id,
    });
    return ok(res, {
      resultId: req.params.resultId,
      reviewed: req.body.reviewed,
      reviewedBy: req.auth.uid,
    });
  }),
);

export default router;
