"use strict";

const admin = require("firebase-admin");
const { HttpsError } = require("firebase-functions/v1").https;

const db = admin.firestore();

function requireAdmin(context) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Harus login");
  }
  if (context.auth.token.role !== "admin") {
    throw new HttpsError(
      "permission-denied",
      "Hanya admin yang dapat melakukan aksi ini",
    );
  }
  return context.auth.uid;
}

async function countAdmins() {
  const result = await admin.auth().listUsers(1000);
  return result.users.filter((u) => u.customClaims?.role === "admin").length;
}

async function ensureNotLastAdmin() {
  if ((await countAdmins()) <= 1) {
    throw new HttpsError(
      "failed-precondition",
      "Tidak boleh menurunkan atau menghapus admin terakhir",
    );
  }
}

async function deleteResultsForUid(uid) {
  const snap = await db
    .collection("user_results")
    .where("uid", "==", uid)
    .get();
  if (snap.empty) return 0;
  const batch = db.batch();
  snap.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
  return snap.size;
}

module.exports = {
  requireAdmin,
  countAdmins,
  ensureNotLastAdmin,
  deleteResultsForUid,
};
