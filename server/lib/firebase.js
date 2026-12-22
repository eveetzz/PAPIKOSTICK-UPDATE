"use strict";

// Single place that initializes Firebase Admin. Must be required before any
// module that touches auth()/firestore().
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { initializeApp, cert } = require("firebase-admin/app");

// Production (Render): FIREBASE_SERVICE_ACCOUNT JSON string.
// Local: fallback to server/newImportService.json (gitignored).
let raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) {
  const localPath = path.join(__dirname, "..", "newImportService.json");
  if (require("fs").existsSync(localPath)) {
    raw = require("fs").readFileSync(localPath, "utf8");
  }
}
if (!raw) {
  throw new Error(
    "FIREBASE_SERVICE_ACCOUNT tidak ditemukan. Set di server/.env atau environment variable (Render).",
  );
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(raw);
} catch (e) {
  throw new Error("FIREBASE_SERVICE_ACCOUNT bukan JSON valid: " + e.message);
}

initializeApp({ credential: cert(serviceAccount) });

const admin = require("firebase-admin");
const db = admin.firestore();

module.exports = { admin, db };
