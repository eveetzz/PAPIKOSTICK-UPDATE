import { getDb, getFieldValue } from "../config/firebase.js";

/**
 * Menulis catatan audit untuk operasi sensitif.
 * Kegagalan pencatatan tidak menggagalkan operasi utama.
 */
export const writeAuditLog = async ({
  actorUid,
  action,
  targetUid = null,
  metadata = {},
  requestId = null,
}) => {
  try {
    await getDb().collection("audit_logs").add({
      actorUid,
      action,
      targetUid,
      metadata,
      requestId,
      timestamp: getFieldValue().serverTimestamp(),
    });
  } catch (error) {
    console.error("Gagal menulis audit log:", error.message);
  }
};

/**
 * Daftar audit log dengan paginasi sederhana.
 */
export const listAuditLogs = async ({ page = 1, limit = 20, actorUid, action }) => {
  let query = getDb().collection("audit_logs");

  if (actorUid) query = query.where("actorUid", "==", actorUid);
  if (action) query = query.where("action", "==", action);

  const snapshot = await query.orderBy("timestamp", "desc").get();
  const all = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  const start = (page - 1) * limit;
  return {
    items: all.slice(start, start + limit),
    total: all.length,
  };
};
