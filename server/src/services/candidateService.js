import { getAuth, getDb, getFieldValue } from "../config/firebase.js";
import { AppError } from "../utils/AppError.js";

const USERS = "users";
const CREDENTIALS = "user_credentials";
const RESULTS = "user_results";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

/**
 * Mengubah dokumen Firestore menjadi objek biasa tanpa field kredensial.
 */
const toUser = (doc) => {
  const data = doc.data() || {};
  const { password, ...rest } = data;
  return { id: doc.id, ...rest };
};

export const listUsers = async () => {
  const snapshot = await getDb()
    .collection(USERS)
    .orderBy("createdAt", "desc")
    .get();
  return snapshot.docs.map(toUser);
};

export const getUser = async (uid) => {
  const snapshot = await getDb().collection(USERS).doc(uid).get();
  if (!snapshot.exists) throw AppError.notFound("Kandidat tidak ditemukan.");
  return toUser(snapshot);
};

/**
 * Membuat akun Firebase Auth, dokumen profil, dan menyimpan kredensial awal.
 *
 * Password hanya disimpan sementara pada koleksi `user_credentials` yang tidak
 * dapat dibaca klien. Kredensial dihapus setelah email undangan terkirim.
 */
export const createUser = async ({
  name,
  email,
  password,
  role = "user",
  position,
  company,
  actorUid,
}) => {
  const cleanEmail = normalizeEmail(email);
  const auth = getAuth();
  const db = getDb();

  let record;
  try {
    record = await auth.createUser({
      email: cleanEmail,
      password,
      displayName: name,
    });
  } catch (error) {
    if (error.code === "auth/email-already-exists") {
      throw AppError.conflict("EMAIL_EXISTS", "Email sudah terdaftar.");
    }
    if (error.code === "auth/invalid-password") {
      throw AppError.badRequest("Password minimal 6 karakter.");
    }
    throw error;
  }

  const uid = record.uid;
  const now = Date.now();

  try {
    await db.collection(USERS).doc(uid).set({
      email: cleanEmail,
      displayName: name,
      role,
      position: position || "-",
      company: company || "-",
      examStatus: "-",
      examStartTime: null,
      examEndTime: null,
      hasReviewed: false,
      emailSentAt: null,
      createdAt: now,
      createdBy: actorUid || null,
    });

    await db.collection(CREDENTIALS).doc(uid).set({
      password,
      createdAt: getFieldValue().serverTimestamp(),
    });
  } catch (error) {
    await auth.deleteUser(uid).catch(() => {});
    throw error;
  }

  return getUser(uid);
};

export const updateUser = async (uid, { name, email, role, position, company }) => {
  const db = getDb();
  const ref = db.collection(USERS).doc(uid);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw AppError.notFound("Kandidat tidak ditemukan.");

  const patch = {};
  if (name !== undefined) patch.displayName = name;
  if (email !== undefined) patch.email = normalizeEmail(email);
  if (role !== undefined) patch.role = role;
  if (position !== undefined) patch.position = position || "-";
  if (company !== undefined) patch.company = company || "-";
  patch.updatedAt = getFieldValue().serverTimestamp();

  if (email !== undefined) {
    try {
      await getAuth().updateUser(uid, { email: normalizeEmail(email) });
    } catch (error) {
      if (error.code === "auth/email-already-exists") {
        throw AppError.conflict("EMAIL_EXISTS", "Email sudah dipakai akun lain.");
      }
      throw error;
    }
  }

  await ref.update(patch);
  return getUser(uid);
};

/**
 * Menghapus dokumen profil, seluruh hasil, kredensial, dan akun Firebase Auth.
 */
export const deleteUser = async (uid) => {
  const db = getDb();

  const results = await db.collection(RESULTS).where("uid", "==", uid).get();
  const batch = db.batch();
  results.docs.forEach((doc) => batch.delete(doc.ref));
  batch.delete(db.collection(USERS).doc(uid));
  batch.delete(db.collection(CREDENTIALS).doc(uid));
  await batch.commit();

  try {
    await getAuth().deleteUser(uid);
  } catch (error) {
    if (error.code !== "auth/user-not-found") throw error;
  }
};

/**
 * Mereset status ujian dan menghapus seluruh hasil milik pengguna.
 */
export const resetUserProgress = async (uid) => {
  const db = getDb();
  const snapshot = await db.collection(USERS).doc(uid).get();
  if (!snapshot.exists) throw AppError.notFound("Kandidat tidak ditemukan.");

  const results = await db.collection(RESULTS).where("uid", "==", uid).get();
  const batch = db.batch();
  results.docs.forEach((doc) => batch.delete(doc.ref));
  batch.update(db.collection(USERS).doc(uid), {
    examStatus: "-",
    examStartTime: null,
    examEndTime: null,
    hasReviewed: false,
    // `emailSentAt` dipertahankan. Kredensial awal sudah dihapus setelah email
    // terkirim, sehingga mengosongkan penanda ini hanya membuat tombol kirim
    // email aktif kembali padahal password sudah tidak tersedia.
  });
  await batch.commit();
};

export const setReviewStatus = async (uid, reviewed, reviewedBy) => {
  const db = getDb();
  const ref = db.collection(USERS).doc(uid);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw AppError.notFound("Kandidat tidak ditemukan.");

  await ref.update({
    hasReviewed: Boolean(reviewed),
    reviewedBy: reviewedBy || null,
    reviewedAt: getFieldValue().serverTimestamp(),
  });
};

/**
 * Mencari email yang sudah terdaftar dari daftar email masukan.
 */
export const findExistingEmails = async (emails) => {
  const clean = [...new Set(emails.map(normalizeEmail).filter(Boolean))];
  const found = new Set();
  const db = getDb();

  for (let index = 0; index < clean.length; index += 30) {
    const chunk = clean.slice(index, index + 30);
    if (chunk.length === 0) continue;
    const snapshot = await db
      .collection(USERS)
      .where("email", "in", chunk)
      .get();
    snapshot.docs.forEach((doc) => found.add(doc.data().email));
  }

  return [...found];
};

export const getCredential = async (uid) => {
  const snapshot = await getDb().collection(CREDENTIALS).doc(uid).get();
  return snapshot.exists ? snapshot.data() : null;
};

export const clearCredential = async (uid) => {
  await getDb().collection(CREDENTIALS).doc(uid).delete();
};

export const markEmailSent = async (uid, formattedDate) => {
  await getDb().collection(USERS).doc(uid).update({ emailSentAt: formattedDate });
};
