import { Router } from "express";
import { z } from "zod";
import { asyncHandler, ok } from "../utils/http.js";
import { validate } from "../middleware/validate.js";
import { getDb } from "../config/firebase.js";
import {
  createSession,
  getSession,
  listQuestions,
  saveAnswer,
  submitSession,
} from "../services/examService.js";
import { writeAuditLog } from "../services/auditService.js";

export const examSessionRoutes = Router();

const idParams = z.object({ id: z.string().min(1) });

const answerParams = z.object({
  id: z.string().min(1),
  number: z.coerce.number().int().min(1).max(90),
});

const answerBody = z.object({
  choice: z.enum(["A", "B"]),
});

const submitBody = z.object({
  force: z.boolean().optional(),
  answers: z.record(z.string(), z.enum(["A", "B"])).optional(),
});

examSessionRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    const session = await createSession(req.auth.uid);
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: session.resumed ? "EXAM_RESUMED" : "EXAM_STARTED",
      targetUid: req.auth.uid,
      metadata: { sessionId: session.sessionId },
      requestId: req.id,
    });
    return ok(res, session, session.resumed ? 200 : 201);
  }),
);

examSessionRoutes.get(
  "/:id",
  validate({ params: idParams }),
  asyncHandler(async (req, res) =>
    ok(res, await getSession(req.params.id, req.auth)),
  ),
);

examSessionRoutes.put(
  "/:id/answers/:number",
  validate({ params: answerParams, body: answerBody }),
  asyncHandler(async (req, res) =>
    ok(
      res,
      await saveAnswer(
        req.params.id,
        req.auth,
        req.params.number,
        req.body.choice,
      ),
    ),
  ),
);

examSessionRoutes.post(
  "/:id/submit",
  validate({ params: idParams, body: submitBody }),
  asyncHandler(async (req, res) => {
    const result = await submitSession(req.params.id, req.auth, {
      force: Boolean(req.body.force),
      answers: req.body.answers || null,
    });
    await writeAuditLog({
      actorUid: req.auth.uid,
      action: "EXAM_SUBMITTED",
      targetUid: req.auth.uid,
      metadata: {
        sessionId: req.params.id,
        resultId: result.resultId,
        status: result.status,
      },
      requestId: req.id,
    });
    return ok(res, result);
  }),
);

export const configRoutes = Router();

/**
 * Soal versi aktif. Kandidat hanya boleh mengakses bila punya sesi berjalan.
 */
configRoutes.get(
  "/questions",
  asyncHandler(async (req, res) => {
    if (req.auth.role !== "admin") {
      const snapshot = await getDb()
        .collection("exam_sessions")
        .where("uid", "==", req.auth.uid)
        .where("status", "==", "in_progress")
        .limit(1)
        .get();

      if (snapshot.empty) {
        return res.status(403).json({
          success: false,
          error: {
            code: "NO_ACTIVE_SESSION",
            message: "Tidak ada sesi ujian aktif.",
            requestId: req.id,
          },
        });
      }
    }
    return ok(res, listQuestions());
  }),
);

export default examSessionRoutes;
