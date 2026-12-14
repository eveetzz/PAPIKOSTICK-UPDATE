import { getDb } from "../config/firebase.js";
import { AppError } from "../utils/AppError.js";

const RESULTS = "user_results";

const toIso = (value) => {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return null;
};

const toResult = (doc) => {
  const data = doc.data() || {};
  return {
    resultId: doc.id,
    uid: data.uid,
    displayName: data.displayName,
    email: data.email,
    duration: data.duration,
    submittedAt: toIso(data.submittedAt),
    topTraits: data.topTraits || [],
    status: data.status || null,
    scoringVersion: data.scoringVersion || null,
    hasReviewed: Boolean(data.hasReviewed),
  };
};

/**
 * Daftar hasil dengan filter dan paginasi di server.
 */
export const listResults = async ({ page = 1, limit = 20, search, status }) => {
  const snapshot = await getDb()
    .collection(RESULTS)
    .orderBy("submittedAt", "desc")
    .get();

  let items = snapshot.docs.map(toResult);

  if (search) {
    const needle = String(search).toLowerCase();
    items = items.filter(
      (item) =>
        String(item.displayName || "").toLowerCase().includes(needle) ||
        String(item.email || "").toLowerCase().includes(needle),
    );
  }

  if (status) items = items.filter((item) => item.status === status);

  const total = items.length;
  const start = (page - 1) * limit;

  return { items: items.slice(start, start + limit), total, page, limit };
};

export const getResult = async (resultId, auth) => {
  const snapshot = await getDb().collection(RESULTS).doc(resultId).get();
  if (!snapshot.exists) throw AppError.notFound("Hasil tidak ditemukan.");

  const data = snapshot.data();
  if (auth.role !== "admin" && data.uid !== auth.uid) {
    throw AppError.forbidden("Hasil ini bukan milik Anda.");
  }

  return {
    resultId,
    uid: data.uid,
    displayName: data.displayName,
    email: data.email,
    duration: data.duration,
    submittedAt: toIso(data.submittedAt),
    answers: data.answers || {},
    report: data.report || [],
    topTraits: data.topTraits || [],
    status: data.status || null,
    scoringVersion: data.scoringVersion || null,
  };
};

/**
 * Membandingkan dua sampai lima hasil berdasarkan kode dimensi tertentu.
 */
export const compareResults = async (resultIds, traits) => {
  if (!Array.isArray(resultIds) || resultIds.length < 2 || resultIds.length > 5) {
    throw AppError.badRequest("Pilih dua sampai lima hasil untuk dibandingkan.");
  }

  const db = getDb();
  const documents = await Promise.all(
    resultIds.map((id) => db.collection(RESULTS).doc(id).get()),
  );

  const missing = documents
    .map((doc, index) => (doc.exists ? null : resultIds[index]))
    .filter(Boolean);
  if (missing.length > 0) {
    throw AppError.notFound(`Hasil tidak ditemukan: ${missing.join(", ")}`);
  }

  const selectedTraits = Array.isArray(traits) && traits.length > 0 ? traits : null;

  const candidates = documents.map((doc) => {
    const data = doc.data();
    const report = data.report || [];
    const scores = {};

    for (const item of report) {
      if (selectedTraits && !selectedTraits.includes(item.trait)) continue;
      scores[item.trait] = item.score;
    }

    return {
      resultId: doc.id,
      displayName: data.displayName,
      submittedAt: toIso(data.submittedAt),
      scores,
    };
  });

  const keys = new Set();
  candidates.forEach((candidate) =>
    Object.keys(candidate.scores).forEach((key) => keys.add(key)),
  );

  const differences = {};
  for (const key of keys) {
    const values = candidates.map((candidate) => candidate.scores[key] ?? 0);
    differences[key] = Math.max(...values) - Math.min(...values);
  }

  return { candidates, differences };
};
