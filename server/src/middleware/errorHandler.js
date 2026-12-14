import { AppError } from "../utils/AppError.js";

/**
 * Handler galat terakhir. Semua galat dikembalikan dalam bentuk seragam.
 */
export const errorHandler = (error, req, res, _next) => {
  const status = error instanceof AppError ? error.status : 500;
  const code = error instanceof AppError ? error.code : "INTERNAL_ERROR";
  const message =
    error instanceof AppError
      ? error.message
      : "Terjadi kesalahan pada server.";

  if (status >= 500) {
    console.error(`[${req.id}] ${req.method} ${req.originalUrl}`, error);
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      details: error instanceof AppError ? error.details : undefined,
      requestId: req.id,
    },
  });
};

/**
 * Penangan rute yang tidak dikenal.
 */
export const notFoundHandler = (req, _res, next) => {
  next(AppError.notFound(`Rute tidak ditemukan: ${req.method} ${req.originalUrl}`));
};
