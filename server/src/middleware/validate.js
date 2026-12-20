import { AppError } from "../utils/apiResponse.js";

function formatZodIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "root",
    message: issue.message,
  }));
}

export function validate(schema, source = "body") {
  return function validationMiddleware(req, _res, next) {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = formatZodIssues(result.error);
      const message = details[0]?.message || "Request validation failed";
      return next(new AppError(400, "VALIDATION_ERROR", message, details));
    }

    req[source] = result.data;
    return next();
  };
}
