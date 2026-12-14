/**
 * Kelas galat aplikasi dengan kode dan status HTTP yang konsisten.
 */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }

  static unauthenticated(message = "Token tidak ada atau tidak valid.") {
    return new AppError(401, "UNAUTHENTICATED", message);
  }

  static forbidden(message = "Peran tidak diizinkan.") {
    return new AppError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Sumber daya tidak ditemukan.") {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(code, message) {
    return new AppError(409, code, message);
  }

  static unprocessable(code, message, details) {
    return new AppError(422, code, message, details);
  }

  static internal(message = "Terjadi kesalahan pada server.") {
    return new AppError(500, "INTERNAL_ERROR", message);
  }
}
