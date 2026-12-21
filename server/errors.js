export class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export const HTTP_STATUS = {
  unauthenticated: 401,
  "permission-denied": 403,
  "invalid-argument": 400,
  "failed-precondition": 412,
  "not-found": 404,
  "already-exists": 409,
  internal: 500,
};

export function statusFor(code) {
  return HTTP_STATUS[code] || 500;
}
