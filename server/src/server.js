import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { startPoller, stopPoller } from "./jobs/poller.js";

let server;
let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.info(`\n[server] Received ${signal}. Shutting down gracefully...`);

  stopPoller();

  if (server) {
    await new Promise((resolve) => {
      server.close(() => {
        console.info("[server] HTTP server closed");
        resolve();
      });
    });
  }

  await disconnectDB();
  process.exit(0);
}

async function bootstrap() {
  try {
    await connectDB();

    server = app.listen(env.PORT, () => {
      console.info(
        `[server] ServicePulse API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
      startPoller();
    });

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (err) {
    console.error("[server] Failed to start:", err);
    process.exit(1);
  }
}

bootstrap();
