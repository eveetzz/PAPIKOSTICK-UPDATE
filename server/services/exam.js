"use strict";

// Exam services. uid selalu berasal dari context.auth.uid (token), bukan body.

const { admin, db } = require("../lib/firebase");
const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("../lib/errors");
const {
  calculateScore,
  generateReport,
  getTopTraits,
  getDuration,
} = require("../lib/scoring");

const scoringRules = require("../data/scoringRules.json");
const traits = require("../data/traits.json");
const analysisRules = require("../data/analysisRules.json");

const EXTRA_MS = 5 * 60 * 1000;
const QUESTION_COUNT = 90;

function requireUser(context) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Harus login untuk memanggil fungsi ini");
  }
  if (context.auth.token.role === "admin") {
    throw new HttpsError("permission-denied", "Admin tidak mengikuti ujian");
  }
  return context.auth.uid;
}

function toMillis(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  return null;
}

function validateAnswers(answers, force) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    throw new HttpsError("invalid-argument", "Jawaban tidak valid");
  }
  const keys = Object.keys(answers);
  if (!force && keys.length !== QUESTION_COUNT) {
    throw new HttpsError("invalid-argument", `Harus ada ${QUESTION_COUNT} jawaban`);
  }
  if (keys.length > QUESTION_COUNT) {
    throw new HttpsError("invalid-argument", `Jawaban melebihi ${QUESTION_COUNT} soal`);
  }
  for (const key of keys) {
    const num = Number(key);
    const value = String(answers[key]).toLowerCase();
    if (!Number.isInteger(num) || num < 1 || num > QUESTION_COUNT) {
      throw new HttpsError("invalid-argument", `Nomor soal tidak valid: ${key}`);
    }
    if (value !== "a" && value !== "b") {
      throw new HttpsError("invalid-argument", `Jawaban harus A atau B: ${key}`);
    }
  }
}

const requestExtraTime = async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);
  const snap = await userRef.get();
  const user = snap.data();
  if (!user) throw new HttpsError("not-found", "Data user tidak ada");
  if (user.examStatus !== "in_progress") {
    throw new HttpsError("failed-precondition", "Tes tidak sedang berlangsung");
  }
  if (user.extraDeadline) {
    throw new HttpsError("failed-precondition", "Waktu tambahan sudah pernah diambil");
  }
  const now = Date.now();
  const extraDeadline = now + EXTRA_MS;
  await userRef.update({ extraDeadline });
  return { extraDeadline };
};

const submitExam = async (data, context) => {
  const uid = requireUser(context);
  const answers = data && data.answers;
  const force = !!(data && data.force);
  validateAnswers(answers, force);

  const userRef = db.doc(`users/${uid}`);
  const now = Date.now();
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const user = snap.data();
    if (!user) throw new HttpsError("not-found", "Data user tidak ada");
    if (user.examStatus !== "in_progress") {
      throw new HttpsError(
        "failed-precondition",
        "Tes tidak sedang berlangsung atau sudah disubmit",
      );
    }
    const startMs = toMillis(user.examStartTime);
    const endMs = toMillis(user.examEndTime);
    const extraMs = toMillis(user.extraDeadline);
    const deadline = extraMs !== null ? extraMs : endMs;
    if (!force && deadline !== null && now > deadline) {
      throw new HttpsError("failed-precondition", "Waktu ujian sudah habis");
    }
    if (startMs === null) {
      throw new HttpsError("failed-precondition", "Waktu mulai tes tidak valid");
    }
    const scores = calculateScore(answers, scoringRules);
    const report = generateReport(scores, analysisRules, traits);
    const topTraits = getTopTraits(report);
    const duration = getDuration(startMs, now).durationFormatted;
    const resultId = `${uid}_${startMs}`;
    const resultRef = db.doc(`user_results/${resultId}`);
    const existing = await tx.get(resultRef);
    if (existing.exists) {
      throw new HttpsError("already-exists", "Tes sudah pernah disubmit");
    }
    const status = answers && Object.keys(answers).length === QUESTION_COUNT
      ? "completed"
      : "uncompleted";
    tx.set(resultRef, {
      uid,
      displayName: user.displayName || "Anonymous",
      email: user.email || "",
      duration,
      answers,
      submittedAt: FieldValue.serverTimestamp(),
      report,
      topTraits,
    });
    tx.update(userRef, { examStatus: status, hasReviewed: false });
    return { resultId, report, topTraits, duration, status };
  });
  return {
    resultId: result.resultId,
    submittedAt: now,
    report: result.report,
    topTraits: result.topTraits,
    duration: result.duration,
    status: result.status,
  };
};

const startExam = async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);
  const snap = await userRef.get();
  const user = snap.data();
  if (!user) throw new HttpsError("not-found", "Data user tidak ada");
  if (user.examStatus === "in_progress" || user.examStatus === "completed") {
    throw new HttpsError("failed-precondition", "Tes sudah dimulai atau selesai");
  }
  const examDuration = 15 * 60 * 1000;
  const now = Date.now();
  const startMs = now;
  const deadlineMs = now + examDuration;
  await userRef.update({
    examStatus: "in_progress",
    examStartTime: new Date(startMs),
    examEndTime: new Date(deadlineMs),
    hasReviewed: false,
    extraDeadline: null,
  });
  return { examStartTime: startMs, examEndTime: deadlineMs };
};

module.exports = { requestExtraTime, submitExam, startExam };
