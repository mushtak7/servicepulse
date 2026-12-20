import mongoose from "mongoose";
import { AppError } from "../utils/apiResponse.js";

export function validateObjectId(paramName = "id") {
  return function objectIdMiddleware(req, _res, next) {
    const value = req.params[paramName];

    if (!mongoose.isValidObjectId(value)) {
      return next(
        new AppError(
          400,
          "INVALID_ID",
          `Invalid ${paramName} parameter: "${value}" is not a valid ObjectId`,
          [{ field: paramName, message: "Must be a 24-character hex ObjectId" }]
        )
      );
    }

    return next();
  };
}
