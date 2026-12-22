"use strict";

const { db } = require("../lib/firebase");
const { HttpsError } = require("../lib/errors");
const { requireAdmin } = require("../lib/admin");
const { sendPasswordEmail } = require("../lib/mailer");

const sendExamEmail = async (data, context) => {
  requireAdmin(context);
  const uids = data && Array.isArray(data.uids) ? data.uids : [];
  if (uids.length === 0) {
    throw new HttpsError("invalid-argument", "Pilih minimal satu user");
  }
  if (uids.length > 50) {
    throw new HttpsError("invalid-argument", "Maksimal 50 user per pengiriman");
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

module.exports = { sendExamEmail };
