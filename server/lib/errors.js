"use strict";

// Drop-in replacement for firebase-functions HttpsError, used on the Node server.
const STATUS = {
  "invalid-argument": 400,
  unauthenticated: 401,
  "permission-denied": 403,
  "not-found": 404,
  "already-exists": 409,
  "failed-precondition": 409,
  "resource-exhausted": 429,
  internal: 500,
  unavailable: 503,
  "deadline-exceeded": 504,
};

class HttpsError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.status = STATUS[code] || 500;
  }
}

module.exports = { HttpsError, STATUS };
