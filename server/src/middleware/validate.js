import { AppError } from "../utils/AppError.js";

/**
 * Memvalidasi bagian request dengan skema Zod.
 * @param {{body?: import("zod").ZodTypeAny, query?: import("zod").ZodTypeAny, params?: import("zod").ZodTypeAny}} schemas
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    for (const key of ["body", "query", "params"]) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join(".") || key,
          message: issue.message,
        }));
        throw AppError.badRequest("Data permintaan tidak valid.", details);
      }
      req[key] = result.data;
    }
    next();
  } catch (error) {
    next(error);
  }
};
