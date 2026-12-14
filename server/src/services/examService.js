import { getDb, getFieldValue, getTimestamp } from "../config/firebase.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import {
  calculateScore,
  countAnswers,
  generateReport,
  getTopTraits,
} from "../../../shared/scoring/index.js";
import { scoringData, scoringVersion } from "../config/scoring.js";

const SESSIONS = "exam_sessions";
const USERS = "users";
const RESULTS = "user_results";

const toMillis = (value) => {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  return null;
};

const toIso = (value) => {
  const millis = toMillis(value);
  return millis === null ? null : new Date(millis).toISOString();
};

const formatDuration = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
};

const findActiveSession = async (uid) => {
  const snapshot = await getDb()
    .collection(SESSIONS)
    .where("uid", "==", uid)
    .where("status", "==", "in_progress")
    .limit(1)
    .get();
  return snapshot.empty ? null : snapshot.docs[0];
};

/**
 * Menutup sesi yang deadlinenya sudah lewat. Tanpa ini, kandidat yang membuka
 * ulang halaman akan menerima sesi kedaluwarsa dan langsung kehabisan waktu.
 */
const closeExpiredSession = async (doc) => {
  await doc.ref.update({
    status: "expired",
    submittedAt: getFieldValue().serverTimestamp(),
  });
  await getDb()
    .collection(USERS)
    .doc(doc.data().uid)
    .update({ examStatus: "-", examStartTime: null, examEndTime: null });
};

/**
 * Membuat sesi ujian baru dengan deadline yang ditetapkan server.
 */
export const createSession = async (uid) => {
  const db = getDb();
  const userRef = db.collection(USERS).doc(uid);
  const userSnapshot = await userRef.get();
  if (!userSnapshot.exists) throw AppError.notFound("Profil pengguna tidak ditemukan.");

  const profile = userSnapshot.data();
  if (profile.examStatus === "completed") {
    throw AppError.conflict("EXAM_ALREADY_COMPLETED", "Ujian sudah diselesaikan.");
  }

  let active = await findActiveSession(uid);

  if (active) {
    const data = active.data();
    const deadlineMillis = toMillis(data.deadline);

    if (deadlineMillis !== null && Date.now() > deadlineMillis) {
      await closeExpiredSession(active);
      active = null;
    } else {
      return {
        sessionId: active.id,
        startedAt: toIso(data.startedAt),
        deadline: toIso(data.deadline),
        questionVersion: data.questionVersion,
        scoringVersion: data.scoringVersion,
        totalQuestions: scoringData.questions.length,
        resumed: true,
      };
    }
  }

  const now = new Date();
  const deadline = new Date(
    now.getTime() + env.exam.durationMinutes * 60 * 1000,
  );

  const ref = db.collection(SESSIONS).doc();
  await ref.set({
    uid,
    status: "in_progress",
    startedAt: getTimestamp().fromDate(now),
    deadline: getTimestamp().fromDate(deadline),
    submittedAt: null,
    answers: {},
    questionVersion: scoringVersion,
    scoringVersion,
    lastAnsweredAt: null,
    extraGranted: false,
  });

  await userRef.update({
    examStatus: "in_progress",
    examStartTime: getTimestamp().fromDate(now),
    examEndTime: getTimestamp().fromDate(deadline),
    hasReviewed: false,
  });

  return {
    sessionId: ref.id,
    startedAt: now.toISOString(),
    deadline: deadline.toISOString(),
    questionVersion: scoringVersion,
    scoringVersion,
    totalQuestions: scoringData.questions.length,
    resumed: false,
  };
};

const loadOwnedSession = async (sessionId, auth) => {
  const ref = getDb().collection(SESSIONS).doc(sessionId);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw AppError.notFound("Sesi ujian tidak ditemukan.");

  const data = snapshot.data();
  if (auth.role !== "admin" && data.uid !== auth.uid) {
    throw AppError.forbidden("Sesi ini bukan milik Anda.");
  }

  return { ref, data };
};

export const getSession = async (sessionId, auth) => {
  const { data } = await loadOwnedSession(sessionId, auth);
  const deadlineMillis = toMillis(data.deadline);

  return {
    sessionId,
    uid: data.uid,
    status: data.status,
    startedAt: toIso(data.startedAt),
    deadline: toIso(data.deadline),
    submittedAt: toIso(data.submittedAt),
    answeredCount: countAnswers(data.answers),
    totalQuestions: scoringData.questions.length,
    remainingSeconds:
      deadlineMillis === null
        ? null
        : Math.max(0, Math.floor((deadlineMillis - Date.now()) / 1000)),
  };
};

export const saveAnswer = async (sessionId, auth, number, choice) => {
  const { ref, data } = await loadOwnedSession(sessionId, auth);

  if (data.status !== "in_progress") {
    throw AppError.conflict("SESSION_CLOSED", "Sesi ujian sudah ditutup.");
  }

  const deadlineMillis = toMillis(data.deadline);
  if (deadlineMillis !== null && Date.now() > deadlineMillis) {
    throw AppError.conflict("SESSION_EXPIRED", "Waktu ujian sudah habis.");
  }

  const answers = { ...(data.answers || {}), [String(number)]: choice };
  await ref.update({
    answers,
    lastAnsweredAt: getFieldValue().serverTimestamp(),
  });

  return {
    number,
    choice,
    answeredCount: countAnswers(answers),
    remainingSeconds: Math.max(
      0,
      Math.floor((deadlineMillis - Date.now()) / 1000),
    ),
  };
};

/**
 * Menutup sesi, menghitung skor di server, dan menyimpan hasil.
 */
export const submitSession = async (
  sessionId,
  auth,
  { force = false, answers: clientAnswers = null } = {},
) => {
  const { ref, data } = await loadOwnedSession(sessionId, auth);

  if (data.status === "submitted") {
    throw AppError.conflict("ALREADY_SUBMITTED", "Sesi sudah dikirim.");
  }

  // Jawaban dari klien dipakai bila dikirim, karena klien masih menyimpan
  // jawaban di localStorage selama ujian. Server tetap memvalidasi bentuknya.
  const answers = clientAnswers ? { ...(data.answers || {}), ...clientAnswers } : data.answers || {};
  const answeredCount = countAnswers(answers);
  const total = scoringData.questions.length;

  if (!force && answeredCount < total) {
    throw AppError.unprocessable(
      "INCOMPLETE_ANSWERS",
      `Jawaban belum lengkap: ${answeredCount} dari ${total}.`,
      { answeredCount, totalQuestions: total },
    );
  }

  const scores = calculateScore(answers, scoringData.scoringRules);
  const report = generateReport(
    scores,
    scoringData.analysisRules,
    scoringData.traits,
  );
  const topTraits = getTopTraits(report);

  const startedMillis = toMillis(data.startedAt) ?? Date.now();
  const durationSeconds = Math.max(
    0,
    Math.floor((Date.now() - startedMillis) / 1000),
  );

  const status = answeredCount < total ? "uncompleted" : "completed";
  const resultId = `${data.uid}_${Date.now()}`;
  const db = getDb();

  await db.collection(RESULTS).doc(resultId).set({
    uid: data.uid,
    displayName: auth.profile?.displayName || "Anonymous",
    email: auth.email || null,
    duration: formatDuration(durationSeconds),
    answers,
    submittedAt: getFieldValue().serverTimestamp(),
    report,
    topTraits,
    status,
    sessionId,
    scoringVersion,
    answeredCount,
    totalQuestions: total,
  });

  await ref.update({
    status: "submitted",
    submittedAt: getFieldValue().serverTimestamp(),
  });

  await db.collection(USERS).doc(data.uid).update({ examStatus: status });

  return {
    resultId,
    submittedAt: new Date().toISOString(),
    durationSeconds,
    status,
    scoringVersion,
    answeredCount,
    totalQuestions: total,
    report,
    topTraits,
  };
};

export const listQuestions = () => ({
  version: scoringVersion,
  totalQuestions: scoringData.questions.length,
  questions: scoringData.questions,
});
