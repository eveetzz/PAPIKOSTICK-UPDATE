"use strict";

/**
 * Send email via EmailJS REST API using the public key.
 * Key lives in functions/.env (private), not in the client bundle.
 */

const SERVICE_ID = process.env.EMAILJS_SERVICE_ID;
const TEMPLATE_ID = process.env.EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY;
const ENDPOINT = "https://api.emailjs.com/api/v1.0/email/send";

async function sendPasswordEmail({ toName, toEmail, toPassword }) {
  if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY) {
    throw new Error("EmailJS environment belum dikonfigurasi di functions/.env");
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: SERVICE_ID,
      template_id: TEMPLATE_ID,
      user_id: PUBLIC_KEY,
      template_params: {
        to_name: toName || "",
        to_email: toEmail,
        to_password: toPassword || "",
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`EmailJS gagal (${res.status}): ${text}`);
  }

  return { ok: true };
}

module.exports = { sendPasswordEmail };
