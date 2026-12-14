import emailjs from "@emailjs/nodejs";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import {
  clearCredential,
  getCredential,
  getUser,
  markEmailSent,
} from "./candidateService.js";

const assertConfigured = () => {
  const { serviceId, templateId, publicKey } = env.emailjs;
  if (!serviceId || !templateId || !publicKey) {
    throw AppError.internal(
      "EmailJS belum dikonfigurasi pada server. Periksa EMAILJS_* di .env.",
    );
  }
};

/**
 * Mengirim email undangan berisi kredensial awal.
 *
 * Password diambil dari koleksi `user_credentials` yang tidak dapat dibaca
 * klien, lalu dihapus setelah email berhasil dikirim.
 */
export const sendInvites = async (userIds) => {
  assertConfigured();

  const formattedDate = new Date().toLocaleString("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
  });

  const results = [];

  for (const uid of userIds) {
    const user = await getUser(uid);
    const credential = await getCredential(uid);

    if (!user.email) {
      results.push({ uid, success: false, error: "Email tidak tersedia." });
      continue;
    }

    if (!credential?.password) {
      results.push({
        uid,
        success: false,
        error: "Kredensial sudah tidak tersedia. Gunakan reset password.",
      });
      continue;
    }

    try {
      await emailjs.send(
        env.emailjs.serviceId,
        env.emailjs.templateId,
        {
          to_name: user.displayName,
          to_email: user.email,
          to_password: credential.password,
        },
        {
          publicKey: env.emailjs.publicKey,
          privateKey: env.emailjs.privateKey || undefined,
        },
      );

      await markEmailSent(uid, formattedDate);
      await clearCredential(uid);

      results.push({ uid, success: true, emailSentAt: formattedDate });
    } catch (error) {
      results.push({ uid, success: false, error: error.message });
    }
  }

  return {
    sent: results.filter((item) => item.success).length,
    failed: results.filter((item) => !item.success).length,
    results,
  };
};
