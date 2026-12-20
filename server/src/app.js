import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import systemRoutes from "./routes/systemRoutes.js";
import { AppError } from "./utils/apiResponse.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (curl, health probes, Supertest) and configured origins
      if (
        !origin ||
        env.CORS_ORIGINS.includes("*") ||
        env.CORS_ORIGINS.includes(origin)
      ) {
        return callback(null, true);
      }
      return callback(
        new AppError(
          403,
          "CORS_FORBIDDEN",
          `CORS origin "${origin}" is not allowed`
        )
      );
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

if (env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

app.use("/api", systemRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/incidents", incidentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
