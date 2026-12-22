"use strict";

/**
 * Send email via EmailJS REST API using the public key.
 * Key lives in server/.env (or host env vars), not in the client bundle.
 */

const SERVICE_ID = process.env.EMAILJS_SERVICE_ID;
const TEMPLATE_ID = process.env.EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY;
const PRIVATE_KEY = process.env.EMAILJS_PRIVATE_KEY;
const ENDPOINT = "https://api.emailjs.com/api/v1.0/email/send";

const LINK_TEST = process.env.LINK_TEST;

async function sendPasswordEmail({ toName, toEmail, toPassword }) {
  if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY || !PRIVATE_KEY) {
    throw new Error("EmailJS environment belum dikonfigurasi di server");
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: SERVICE_ID,
      template_id: TEMPLATE_ID,
      user_id: PUBLIC_KEY,
      accessToken: PRIVATE_KEY,
      template_params: {
        test_link: LINK_TEST || "",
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
