"use strict";

const { admin } = require("./lib/firebase");
const { HttpsError } = require("./lib/errors");

/** Build a callable-like context from the request's Bearer token. */
async function buildContext(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    throw new HttpsError("unauthenticated", "Token tidak ditemukan");
  }

  const idToken = match[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    return { auth: { uid: decoded.uid, token: decoded } };
  } catch (e) {
    throw new HttpsError("unauthenticated", "Token tidak valid: " + e.message);
  }
}

module.exports = { buildContext };
