import { getDbStatus } from "../config/db.js";
import { getPollerStatus } from "../jobs/poller.js";
import * as serviceService from "../services/serviceService.js";
import { asyncHandler, sendSuccess } from "../utils/apiResponse.js";

export const getHealth = asyncHandler(async (_req, res) => {
  const db = getDbStatus();
  const status = db.connected ? "ok" : "degraded";

  return sendSuccess(res, {
    status,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: db,
    poller: getPollerStatus(),
  });
});

export const getDashboardSummary = asyncHandler(async (_req, res) => {
  const summary = await serviceService.getDashboardSummary();
  return sendSuccess(res, summary);
});
