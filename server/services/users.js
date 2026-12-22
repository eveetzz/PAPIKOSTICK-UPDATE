"use strict";

const { admin, db } = require("../lib/firebase");
const { HttpsError } = require("../lib/errors");
const {
  requireAdmin,
  ensureNotLastAdmin,
  deleteResultsForUid,
} = require("../lib/admin");

const setAdminRole = async (data, context) => {
  if (!context.auth || context.auth.token.role !== "admin") {
    throw new HttpsError("permission-denied", "Hanya admin yang dapat mengubah role");
  }
  const uid = data && data.uid;
  const role = data && data.role;
  if (!uid || typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid wajib diisi");
  }
  if (role !== "admin" && role !== "user") {
    throw new HttpsError("invalid-argument", "role harus admin atau user");
  }
  if (role === "user" && context.auth.uid === uid) {
    const admins = await admin
      .auth()
      .listUsers(1000)
      .then((result) =>
        result.users.filter((u) => u.customClaims?.role === "admin"),
      );
    if (admins.length <= 1) {
      throw new HttpsError("failed-precondition", "Tidak boleh menurunkan admin terakhir");
    }
  }
  await admin.auth().setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ role });
  return { message: `Role ${role} untuk ${uid} berhasil` };
};

const createUser = async (data, context) => {
  requireAdmin(context);
  const { name, email, password, role, position, company } = data || {};
  if (!name || typeof name !== "string") {
    throw new HttpsError("invalid-argument", "Nama wajib diisi");
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    throw new HttpsError("invalid-argument", "Email tidak valid");
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    throw new HttpsError("invalid-argument", "Password minimal 6 karakter");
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
      throw new HttpsError("already-exists", "Email sudah terdaftar");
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
};

const editUser = async (data, context) => {
  requireAdmin(context);
  const { uid, name, email, role } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid wajib diisi");
  }
  if (role !== "admin" && role !== "user") {
    throw new HttpsError("invalid-argument", "role harus admin atau user");
  }
  const current = await admin.auth().getUser(uid);
  if (current.customClaims?.role === "admin" && role === "user") {
    await ensureNotLastAdmin();
  }
  await admin.auth().updateUser(uid, { displayName: name, email });
  await admin.auth().setCustomUserClaims(uid, { role });
  await db.doc(`users/${uid}`).update({ displayName: name, email, role });
  return { uid };
};

const deleteUser = async (data, context) => {
  requireAdmin(context);
  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid wajib diisi");
  }
  const current = await admin.auth().getUser(uid);
  if (current.customClaims?.role === "admin") {
    await ensureNotLastAdmin();
  }
  await deleteResultsForUid(uid);
  await db.doc(`users/${uid}`).delete();
  await admin.auth().deleteUser(uid);
  return { uid };
};

const resetProgress = async (data, context) => {
  requireAdmin(context);
  const uid = data && data.uid;
  if (!uid || typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid wajib diisi");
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

const setReview = async (data, context) => {
  requireAdmin(context);
  const { uid, status } = data || {};
  if (!uid || typeof uid !== "string") {
    throw new HttpsError("invalid-argument", "uid wajib diisi");
  }
  if (typeof status !== "boolean") {
    throw new HttpsError("invalid-argument", "status harus boolean");
  }
  await db.doc(`users/${uid}`).update({ hasReviewed: status });
  return { uid, status };
};

module.exports = {
  setAdminRole,
  createUser,
  editUser,
  deleteUser,
  resetProgress,
  setReview,
};
