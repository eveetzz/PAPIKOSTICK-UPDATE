const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");
const { FieldValue } = require("firebase-admin/firestore");
const {
  calculateScore,
  generateReport,
  getTopTraits,
  getDuration,
} = require("./lib/scoring");

const scoringRules = require("./data/scoringRules.json");
const traits = require("./data/traits.json");
const analysisRules = require("./data/analysisRules.json");
const {
  requireAdmin,
  ensureNotLastAdmin,
  deleteResultsForUid,
} = require("./lib/admin");
const { sendPasswordEmail } = require("./lib/mailer");

admin.initializeApp();

const db = admin.firestore();
const REGION = "us-central1";
const EXTRA_MS = 5 * 60 * 1000;
const QUESTION_COUNT = 90;

const callable = (handler) =>
  functions
    .region(REGION)
    .runWith({ maxInstances: 10 })
    .https.onCall(handler);

function requireUser(context) {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Harus login untuk memanggil fungsi ini",
    );
  }
  if (context.auth.token.role === "admin") {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Admin tidak mengikuti ujian",
    );
  }
  return context.auth.uid;
}

// Firestore timestamp -> milliseconds. Accept Timestamp, Date, number or null.
function toMillis(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  return null;
}

function validateAnswers(answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Jawaban tidak valid",
    );
  }

  const keys = Object.keys(answers);
  if (keys.length !== QUESTION_COUNT) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      `Harus ada ${QUESTION_COUNT} jawaban`,
    );
  }

  for (const key of keys) {
    const num = Number(key);
    const value = String(answers[key]).toLowerCase();
    if (!Number.isInteger(num) || num < 1 || num > QUESTION_COUNT) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        `Nomor soal tidak valid: ${key}`,
      );
    }
    if (value !== "a" && value !== "b") {
      throw new functions.https.HttpsError(
        "invalid-argument",
        `Jawaban harus A atau B: ${key}`,
      );
    }
  }
}

/**
 * Set role (custom claim + Firestore field) for a user.
 * Only admins may call this.
 */
exports.setAdminRole = callable(async (data, context) => {
  if (!context.auth || context.auth.token.role !== "admin") {
    throw new functions.https.HttpsError(
      "permission-denied",
      "Hanya admin yang dapat mengubah role",
    );
  }

  const uid = data && data.uid;
  const role = data && data.role;

  if (!uid || typeof uid !== "string") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "uid wajib diisi",
    );
  }

  if (role !== "admin" && role !== "user") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "role harus admin atau user",
    );
  }

  // Jangan izinkan admin terakhir diturunkan.
  if (role === "user" && context.auth.uid === uid) {
    const admins = await admin
      .auth()
      .listUsers(1000)
      .then((result) =>
        result.users.filter((u) => u.customClaims?.role === "admin"),
      );

    if (admins.length <= 1) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Tidak boleh menurunkan admin terakhir",
      );
    }
  }

  await admin.auth().setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ role });

  return { message: `Role ${role} untuk ${uid} berhasil` };
});

/**
 * Request the extra 5 minutes. Persists extraDeadline to the server so the
 * client timer and submit validation use the same deadline.
 */
exports.requestExtraTime = callable(async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);

  const snap = await userRef.get();
  const user = snap.data();

  if (!user) {
    throw new functions.https.HttpsError("not-found", "Data user tidak ada");
  }
  if (user.examStatus !== "in_progress") {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Tes tidak sedang berlangsung",
    );
  }
  if (user.extraDeadline) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Waktu tambahan sudah pernah diambil",
    );
  }

  const endMs = toMillis(user.examEndTime);
  const now = Date.now();
  if (endMs === null || now >= endMs) {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Waktu utama sudah habis",
    );
  }

  const extraDeadline = now + EXTRA_MS;
  await userRef.update({ extraDeadline });

  return { extraDeadline };
});

/**
 * Submit exam. Answers are scored on the server; result and status are written
 * atomically. Uses uid + examStartTime as an idempotency key.
 */
exports.submitExam = callable(async (data, context) => {
  const uid = requireUser(context);
  const answers = data && data.answers;
  const force = !!(data && data.force);

  validateAnswers(answers);

  const userRef = db.doc(`users/${uid}`);
  const now = Date.now();

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const user = snap.data();

    if (!user) {
      throw new functions.https.HttpsError("not-found", "Data user tidak ada");
    }
    if (user.examStatus !== "in_progress") {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Tes tidak sedang berlangsung atau sudah disubmit",
      );
    }

    const startMs = toMillis(user.examStartTime);
    const endMs = toMillis(user.examEndTime);
    const extraMs = toMillis(user.extraDeadline);
    const deadline = extraMs !== null ? extraMs : endMs;

    // Force submit (extra time habis) bypasses deadline. Otherwise reject late.
    if (!force && deadline !== null && now > deadline) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Waktu ujian sudah habis",
      );
    }
    if (startMs === null) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "Waktu mulai tes tidak valid",
      );
    }

    const scores = calculateScore(answers, scoringRules);
    const report = generateReport(scores, analysisRules, traits);
    const topTraits = getTopTraits(report);
    const duration = getDuration(startMs, now).durationFormatted;

    const resultId = `${uid}_${startMs}`;
    const resultRef = db.doc(`user_results/${resultId}`);

    const existing = await tx.get(resultRef);
    if (existing.exists) {
      throw new functions.https.HttpsError(
        "already-exists",
        "Tes sudah pernah disubmit",
      );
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
});

/** Start exam. Server owns examStartTime / examEndTime. */
exports.startExam = callable(async (data, context) => {
  const uid = requireUser(context);
  const userRef = db.doc(`users/${uid}`);
  const snap = await userRef.get();
  const user = snap.data();

  if (!user) {
    throw new functions.https.HttpsError("not-found", "Data user tidak ada");
  }
  if (user.examStatus === "in_progress" || user.examStatus === "completed") {
    throw new functions.https.HttpsError(
      "failed-precondition",
      "Tes sudah dimulai atau selesai",
    );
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

  return {
    examStartTime: startMs,
    examEndTime: deadlineMs,
  };
});

/** Admin only: create auth user + Firestore doc (no plaintext password). */
exports.createUser = callable(async (data, context) => {
  requireAdmin(context);

  const { name, email, password, role, position, company } = data || {};

  if (!name || typeof name !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "Nama wajib diisi");
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    throw new functions.https.HttpsError("invalid-argument", "Email tidak valid");
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Password minimal 6 karakter",
    );
  }
  const safeRole = role === "admin" ? "admin" : "user";

  let userRecord;
  try {
    userRecord = await admin.auth().createUser({
      email,
      emailVerified: false,
      password,
      displayName: name,
    });
  } catch (e) {
    if (e.code === "auth/email-already-exists") {
      throw new functions.https.HttpsError(
        "already-exists",
        "Email sudah terdaftar",
      );
    }
    throw e;
  }

  await admin.auth().setCustomUserClaims(userRecord.uid, { role: safeRole });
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
});

/** Admin only: edit user + sync claim. */
exports.editUser = callable(async (data, context) => {
  requireAdmin(context);

  const { uid, name, email, role } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "uid wajib diisi");
  }
  if (role !== "admin" && role !== "user") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "role harus admin atau user",
    );
  }

  // Prevent demoting the last admin.
  const current = await admin.auth().getUser(uid);
  if (current.customClaims?.role === "admin" && role === "user") {
    await ensureNotLastAdmin();
  }

  const update = { displayName: name, email };
  await admin.auth().updateUser(uid, update);
  await admin.auth().setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ displayName: name, email, role });

  return { uid };
});

/** Admin only: delete auth user, Firestore doc and results. */
exports.deleteUser = callable(async (data, context) => {
  requireAdmin(context);

  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "uid wajib diisi");
  }

  const current = await admin.auth().getUser(uid);
  if (current.customClaims?.role === "admin") {
    await ensureNotLastAdmin();
  }

  await deleteResultsForUid(uid);
  await db.doc(`users/${uid}`).delete();
  await admin.auth().deleteUser(uid);

  return { uid };
});

/** Admin only: reset exam progress and delete results. */
exports.resetProgress = callable(async (data, context) => {
  requireAdmin(context);

  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "uid wajib diisi");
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
});

/** Admin only: set review status. */
exports.setReview = callable(async (data, context) => {
  requireAdmin(context);

  const { uid, status } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new functions.https.HttpsError("invalid-argument", "uid wajib diisi");
  }
  if (typeof status !== "boolean") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "status harus boolean",
    );
  }

  await db.doc(`users/${uid}`).update({ hasReviewed: status });
  return { uid, status };
});

/** Admin only: send login credentials email via EmailJS REST. */
exports.sendExamEmail = callable(async (data, context) => {
  requireAdmin(context);

  const uids = data && Array.isArray(data.uids) ? data.uids : [];
  if (uids.length === 0) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Pilih minimal satu user",
    );
  }
  if (uids.length > 50) {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "Maksimal 50 user per pengiriman",
    );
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
});
