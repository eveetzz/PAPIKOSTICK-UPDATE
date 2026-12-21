import { FieldValue } from "firebase-admin/firestore";
import { AppError } from "./errors.js";
import {
  calculateScore,
  generateReport,
  getTopTraits,
  getDuration,
} from "./lib/scoring.js";
import scoringRules from "./data/scoringRules.json" with { type: "json" };
import traits from "./data/traits.json" with { type: "json" };
import analysisRules from "./data/analysisRules.json" with { type: "json" };
import {
  db,
  auth,
  requireAdmin,
  ensureNotLastAdmin,
  deleteResultsForUid,
} from "./lib/admin.js";
import { sendPasswordEmail } from "./lib/mailer.js";

const EXTRA_MS = 5 * 60 * 1000;
const QUESTION_COUNT = 90;

function requireUser(context) {
  if (!context.auth) {
    throw new AppError("unauthenticated", "Harus login untuk memanggil fungsi ini");
  }
  if (context.auth.token.role === "admin") {
    throw new AppError("permission-denied", "Admin tidak mengikuti ujian");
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

function validateAnswers(answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    throw new AppError("invalid-argument", "Jawaban tidak valid");
  }

  const keys = Object.keys(answers);
  if (keys.length !== QUESTION_COUNT) {
    throw new AppError("invalid-argument", `Harus ada ${QUESTION_COUNT} jawaban`);
  }

  for (const key of keys) {
    const num = Number(key);
    const value = String(answers[key]).toLowerCase();
    if (!Number.isInteger(num) || num < 1 || num > QUESTION_COUNT) {
      throw new AppError("invalid-argument", `Nomor soal tidak valid: ${key}`);
    }
    if (value !== "a" && value !== "b") {
      throw new AppError("invalid-argument", `Jawaban harus A atau B: ${key}`);
    }
  }
}

export const setAdminRole = async (data, context) => {
  if (!context.auth || context.auth.token.role !== "admin") {
    throw new AppError("permission-denied", "Hanya admin yang dapat mengubah role");
  }

  const uid = data && data.uid;
  const role = data && data.role;

  if (!uid || typeof uid !== "string") {
    throw new AppError("invalid-argument", "uid wajib diisi");
  }
  if (role !== "admin" && role !== "user") {
    throw new AppError("invalid-argument", "role harus admin atau user");
  }

  if (role === "user" && context.auth.uid === uid) {
    const admins = (await auth.listUsers(1000)).users.filter(
      (u) => u.customClaims?.role === "admin",
    );
    if (admins.length <= 1) {
      throw new AppError("failed-precondition", "Tidak boleh menurunkan admin terakhir");
    }
  }

  await auth.setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ role });

  return { message: `Role ${role} untuk ${uid} berhasil` };
};

export const requestExtraTime = async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);

  const snap = await userRef.get();
  const user = snap.data();

  if (!user) throw new AppError("not-found", "Data user tidak ada");
  if (user.examStatus !== "in_progress") {
    throw new AppError("failed-precondition", "Tes tidak sedang berlangsung");
  }
  if (user.extraDeadline) {
    throw new AppError("failed-precondition", "Waktu tambahan sudah pernah diambil");
  }

  const endMs = toMillis(user.examEndTime);
  const now = Date.now();
  if (endMs === null || now >= endMs) {
    throw new AppError("failed-precondition", "Waktu utama sudah habis");
  }

  const extraDeadline = now + EXTRA_MS;
  await userRef.update({ extraDeadline });

  return { extraDeadline };
};

export const submitExam = async (data, context) => {
  const uid = requireUser(context);
  const answers = data && data.answers;
  const force = !!(data && data.force);

  validateAnswers(answers);

  const userRef = db.doc(`users/${uid}`);
  const now = Date.now();

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const user = snap.data();

    if (!user) throw new AppError("not-found", "Data user tidak ada");
    if (user.examStatus !== "in_progress") {
      throw new AppError(
        "failed-precondition",
        "Tes tidak sedang berlangsung atau sudah disubmit",
      );
    }

    const startMs = toMillis(user.examStartTime);
    const endMs = toMillis(user.examEndTime);
    const extraMs = toMillis(user.extraDeadline);
    const deadline = extraMs !== null ? extraMs : endMs;

    if (!force && deadline !== null && now > deadline) {
      throw new AppError("failed-precondition", "Waktu ujian sudah habis");
    }
    if (startMs === null) {
      throw new AppError("failed-precondition", "Waktu mulai tes tidak valid");
    }

    const scores = calculateScore(answers, scoringRules);
    const report = generateReport(scores, analysisRules, traits);
    const topTraits = getTopTraits(report);
    const duration = getDuration(startMs, now).durationFormatted;

    const resultId = `${uid}_${startMs}`;
    const resultRef = db.doc(`user_results/${resultId}`);

    const existing = await tx.get(resultRef);
    if (existing.exists) {
      throw new AppError("already-exists", "Tes sudah pernah disubmit");
    }

    const status = force ? "uncompleted" : "completed";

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

    tx.update(userRef, {
      examStatus: status,
      hasReviewed: false,
    });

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

export const startExam = async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);
  const snap = await userRef.get();
  const user = snap.data();

  if (!user) throw new AppError("not-found", "Data user tidak ada");
  if (user.examStatus === "in_progress" || user.examStatus === "completed") {
    throw new AppError("failed-precondition", "Tes sudah dimulai atau selesai");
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

export const createUser = async (data, context) => {
  requireAdmin(context);

  const { name, email, password, role, position, company } = data || {};

  if (!name || typeof name !== "string") {
    throw new AppError("invalid-argument", "Nama wajib diisi");
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    throw new AppError("invalid-argument", "Email tidak valid");
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    throw new AppError("invalid-argument", "Password minimal 6 karakter");
  }
  const safeRole = role === "admin" ? "admin" : "user";

  let userRecord;
  try {
    userRecord = await auth.createUser({
      email,
      emailVerified: false,
      password,
      displayName: name,
    });
  } catch (e) {
    if (e.code === "auth/email-already-exists") {
      throw new AppError("already-exists", "Email sudah terdaftar");
    }
    throw e;
  }

  await auth.setCustomUserClaims(userRecord.uid, { role: safeRole });
  await db.doc(`users/${userRecord.uid}`).set({
    email,
    displayName: name,
    password,
    role: safeRole,
    position: position || "-",
    company: company || "-",
    examStatus: "-",
    examStartTime: null,
    examEndTime: null,
    hasReviewed: false,
    createdAt: Date.now(),
  });

  return { uid: userRecord.uid };
};

export const editUser = async (data, context) => {
  requireAdmin(context);

  const { uid, name, email, role } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new AppError("invalid-argument", "uid wajib diisi");
  }
  if (role !== "admin" && role !== "user") {
    throw new AppError("invalid-argument", "role harus admin atau user");
  }

  const current = await auth.getUser(uid);
  if (current.customClaims?.role === "admin" && role === "user") {
    await ensureNotLastAdmin();
  }

  await auth.updateUser(uid, { displayName: name, email });
  await auth.setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ displayName: name, email, role });

  return { uid };
};

export const deleteUser = async (data, context) => {
  requireAdmin(context);

  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new AppError("invalid-argument", "uid wajib diisi");
  }

  const current = await auth.getUser(uid);
  if (current.customClaims?.role === "admin") {
    await ensureNotLastAdmin();
  }

  await deleteResultsForUid(uid);
  await db.doc(`users/${uid}`).delete();
  await auth.deleteUser(uid);

  return { uid };
};

export const resetProgress = async (data, context) => {
  requireAdmin(context);

  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new AppError("invalid-argument", "uid wajib diisi");
  }

  const batch = db.batch();
  batch.update(db.doc(`users/${uid}`), {
    examStatus: "-",
    examStartTime: null,
    examEndTime: null,
    extraDeadline: null,
    hasReviewed: false,
    emailSentAt: null,
  });
  await batch.commit();
  await deleteResultsForUid(uid);

  return { uid };
};

export const setReview = async (data, context) => {
  requireAdmin(context);

  const { uid, status } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new AppError("invalid-argument", "uid wajib diisi");
  }
  if (typeof status !== "boolean") {
    throw new AppError("invalid-argument", "status harus boolean");
  }

  await db.doc(`users/${uid}`).update({ hasReviewed: status });
  return { uid, status };
};

export const sendExamEmail = async (data, context) => {
  requireAdmin(context);

  const uids = data && Array.isArray(data.uids) ? data.uids : [];
  if (uids.length === 0) {
    throw new AppError("invalid-argument", "Pilih minimal satu user");
  }
  if (uids.length > 50) {
    throw new AppError("invalid-argument", "Maksimal 50 user per pengiriman");
  }

  const formattedDate = new Date().toLocaleString("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
  });

  let sent = 0;
  const failed = [];

  for (const uid of uids) {
    if (typeof uid !== "string") continue;
    const snap = await db.doc(`users/${uid}`).get();
    if (!snap.exists) {
      failed.push({ uid, reason: "user tidak ditemukan" });
      continue;
    }

    const user = snap.data();
    if (!user.email) {
      failed.push({ uid, reason: "email kosong" });
      continue;
    }

    try {
      await sendPasswordEmail({
        toName: user.displayName,
        toEmail: user.email,
        toPassword: user.password || "",
      });
      await db.doc(`users/${uid}`).update({ emailSentAt: formattedDate });
      sent += 1;
    } catch (e) {
      console.error(`Gagal kirim email ke ${uid}:`, e.message);
      failed.push({ uid, reason: e.message });
    }
  }

  return { sent, failed };
};
