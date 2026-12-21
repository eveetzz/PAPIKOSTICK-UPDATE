import admin from "firebase-admin";
import { AppError } from "../errors.js";

export const db = admin.firestore();
export const auth = admin.auth();

export function requireAdmin(context) {
  if (!context.auth) {
    throw new AppError("unauthenticated", "Harus login");
  }
  if (context.auth.token.role !== "admin") {
    throw new AppError(
      "permission-denied",
      "Hanya admin yang dapat melakukan aksi ini",
    );
  }
  return context.auth.uid;
}

export async function countAdmins() {
  const result = await auth.listUsers(1000);
  return result.users.filter((u) => u.customClaims?.role === "admin").length;
}

export async function ensureNotLastAdmin() {
  if ((await countAdmins()) <= 1) {
    throw new AppError(
      "failed-precondition",
      "Tidak boleh menurunkan atau menghapus admin terakhir",
    );
  }
}

export async function deleteResultsForUid(uid) {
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
