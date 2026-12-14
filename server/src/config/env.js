import "dotenv/config";

const splitList = (value, fallback) =>
  (value ?? fallback)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 3000),
  corsOrigins: splitList(
    process.env.CORS_ORIGIN,
    "http://localhost:5173,http://localhost:4173",
  ),
  serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || null,
  projectId: process.env.FIREBASE_PROJECT_ID || null,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL || null,
  privateKey: process.env.FIREBASE_PRIVATE_KEY || null,
  emailjs: {
    serviceId: process.env.EMAILJS_SERVICE_ID || null,
    templateId: process.env.EMAILJS_TEMPLATE_ID || null,
    publicKey: process.env.EMAILJS_PUBLIC_KEY || null,
    privateKey: process.env.EMAILJS_PRIVATE_KEY || null,
  },
  exam: {
    durationMinutes: Number(process.env.EXAM_DURATION_MINUTES || 15),
    extraMinutes: Number(process.env.EXAM_EXTRA_MINUTES || 5),
  },
};
