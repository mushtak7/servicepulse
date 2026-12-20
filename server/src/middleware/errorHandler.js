import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError, sendError } from "../utils/apiResponse.js";

export function notFoundHandler(req, res) {
  return sendError(
    res,
    404,
    "NOT_FOUND",
    `Route ${req.method} ${req.originalUrl} not found`
  );
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join(".") || "root",
      message: issue.message,
    }));
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      details[0]?.message || "Request validation failed",
      details
    );
  }

  // Malformed JSON request body
  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return sendError(res, 400, "INVALID_JSON", "Malformed JSON request body");
  }

  // Mongoose CastError (e.g., invalid ObjectId)
  if (err?.name === "CastError") {
    return sendError(
      res,
      400,
      "INVALID_ID",
      `Invalid value for ${err.path || "identifier"}`,
      [{ field: err.path || "id", message: err.message }]
    );
  }

  // Mongoose schema ValidationError
  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      details[0]?.message || "Document validation failed",
      details
    );
  }

  // MongoDB duplicate key error
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(
      res,
      409,
      "DUPLICATE_KEY",
      `Duplicate value for ${fields.join(", ") || "unique field"}`,
      fields.map((field) => ({ field, message: "Value already exists" }))
    );
  }

  if (env.NODE_ENV !== "test") {
    console.error("[errorHandler]", err);
  }

  return sendError(
    res,
    500,
    "INTERNAL_ERROR",
    env.NODE_ENV === "production"
      ? "An unexpected server error occurred"
      : err?.message || "Internal server error"
  );
}
