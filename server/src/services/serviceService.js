import mongoose from "mongoose";
import { HealthCheck } from "../models/HealthCheck.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { AppError } from "../utils/apiResponse.js";

const RANGE_TO_MS = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function calculatePercentile(sortedValues, percentile) {
  if (sortedValues.length === 0) return null;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.ceil((percentile / 100) * sortedValues.length) - 1
  );
  return Math.round(sortedValues[Math.max(0, idx)]);
}

async function get24hMetricsMap(serviceIds) {
  if (serviceIds.length === 0) return new Map();

  const since = new Date(Date.now() - RANGE_TO_MS["24h"]);
  const rows = await HealthCheck.aggregate([
    {
      $match: {
        serviceId: { $in: serviceIds },
        checkedAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: "$serviceId",
        totalChecks: { $sum: 1 },
        upChecks: { $sum: { $cond: ["$isUp", 1, 0] } },
        avgLatencyMs: { $avg: "$latencyMs" },
      },
    },
  ]);

  const map = new Map();
  for (const row of rows) {
    map.set(row._id.toString(), {
      uptime24h:
        row.totalChecks > 0
          ? roundTo((row.upChecks / row.totalChecks) * 100, 2)
          : null,
      checks24h: row.totalChecks,
      avgLatency24h:
        row.avgLatencyMs !== null ? Math.round(row.avgLatencyMs) : null,
    });
  }
  return map;
}

export async function getDashboardSummary() {
  const since24h = new Date(Date.now() - RANGE_TO_MS["24h"]);

  const [statusAgg, incidentAgg, uptimeAgg, pausedCount] = await Promise.all([
    Service.aggregate([
      {
        $group: {
          _id: "$currentStatus",
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      {
        $match: { status: { $in: ["open", "acknowledged"] } },
      },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]),
    HealthCheck.aggregate([
      {
        $match: { checkedAt: { $gte: since24h } },
      },
      {
        $group: {
          _id: "$serviceId",
          totalChecks: { $sum: 1 },
          upChecks: { $sum: { $cond: ["$isUp", 1, 0] } },
          avgLatencyMs: { $avg: "$latencyMs" },
        },
      },
      {
        $project: {
          uptimePct: {
            $cond: [
              { $gt: ["$totalChecks", 0] },
              { $multiply: [{ $divide: ["$upChecks", "$totalChecks"] }, 100] },
              null,
            ],
          },
          totalChecks: 1,
          avgLatencyMs: 1,
        },
      },
      {
        $group: {
          _id: null,
          avgUptime24h: { $avg: "$uptimePct" },
          avgLatency24h: { $avg: "$avgLatencyMs" },
          totalChecks24h: { $sum: "$totalChecks" },
        },
      },
    ]),
    Service.countDocuments({ isActive: false }),
  ]);

  const counts = {
    up: 0,
    degraded: 0,
    down: 0,
    pending: 0,
  };
  let total = 0;

  for (const row of statusAgg) {
    if (row._id in counts) {
      counts[row._id] = row.count;
    }
    total += row.count;
  }

  let openCount = 0;
  let acknowledgedCount = 0;
  for (const row of incidentAgg) {
    if (row._id === "open") openCount = row.count;
    if (row._id === "acknowledged") acknowledgedCount = row.count;
  }

  const telemetry = uptimeAgg[0];

  return {
    total,
    up: counts.up,
    degraded: counts.degraded,
    down: counts.down,
    pending: counts.pending,
    paused: pausedCount,
    openIncidents: openCount,
    acknowledgedIncidents: acknowledgedCount,
    activeIncidents: openCount + acknowledgedCount,
    avgUptime24h:
      telemetry?.avgUptime24h !== undefined && telemetry?.avgUptime24h !== null
        ? roundTo(telemetry.avgUptime24h, 2)
        : null,
    avgLatency24h:
      telemetry?.avgLatency24h !== undefined && telemetry?.avgLatency24h !== null
        ? Math.round(telemetry.avgLatency24h)
        : null,
    totalChecks24h: telemetry?.totalChecks24h || 0,
  };
}

export async function listServices(filters = {}) {
  const query = {};

  if (filters.status) {
    query.currentStatus = filters.status;
  }

  if (filters.tag) {
    query.tags = filters.tag.toLowerCase();
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [{ name: regex }, { url: regex }, { tags: regex }];
  }

  const services = await Service.find(query).sort({ createdAt: -1 }).lean();
  const serviceIds = services.map((service) => service._id);
  const metricsMap = await get24hMetricsMap(serviceIds);

  const enriched = services.map((service) => {
    const metrics = metricsMap.get(service._id.toString()) || {
      uptime24h: null,
      checks24h: 0,
      avgLatency24h: null,
    };
    return {
      ...service,
      ...metrics,
    };
  });

  return enriched;
}

export async function createService(payload) {
  const service = await Service.create({
    ...payload,
    currentStatus: "pending",
    consecutiveFailures: 0,
    nextCheckAt: new Date(),
  });

  return {
    ...service.toObject(),
    uptime24h: null,
    checks24h: 0,
    avgLatency24h: null,
  };
}

export async function getServiceById(id) {
  const service = await Service.findById(id).lean();
  if (!service) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found");
  }

  const [metricsMap, activeIncident] = await Promise.all([
    get24hMetricsMap([service._id]),
    Incident.findOne({
      serviceId: service._id,
      status: { $in: ["open", "acknowledged"] },
    })
      .sort({ startedAt: -1 })
      .lean(),
  ]);

  const metrics = metricsMap.get(service._id.toString()) || {
    uptime24h: null,
    checks24h: 0,
    avgLatency24h: null,
  };

  return {
    ...service,
    ...metrics,
    activeIncident: activeIncident || null,
  };
}

export async function updateService(id, payload) {
  const existing = await Service.findById(id);
  if (!existing) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found");
  }

  const updateFields = { ...payload };

  // When resuming a paused service, schedule the next check immediately
  if (payload.isActive === true && existing.isActive === false) {
    updateFields.nextCheckAt = new Date();
  }

  const updated = await Service.findByIdAndUpdate(id, updateFields, {
    new: true,
    runValidators: true,
  }).lean();

  const metricsMap = await get24hMetricsMap([updated._id]);
  const metrics = metricsMap.get(updated._id.toString()) || {
    uptime24h: null,
    checks24h: 0,
    avgLatency24h: null,
  };

  return {
    ...updated,
    ...metrics,
  };
}

export async function deleteService(id) {
  const service = await Service.findByIdAndDelete(id).lean();
  if (!service) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found");
  }

  const objectId = new mongoose.Types.ObjectId(id);
  const [checksResult, incidentsResult] = await Promise.all([
    HealthCheck.deleteMany({ serviceId: objectId }),
    Incident.deleteMany({ serviceId: objectId }),
  ]);

  return {
    deletedServiceId: id,
    deletedChecks: checksResult.deletedCount || 0,
    deletedIncidents: incidentsResult.deletedCount || 0,
  };
}

export async function getServiceChecks(id, { range = "24h", limit = 100 } = {}) {
  const exists = await Service.exists({ _id: id });
  if (!exists) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found");
  }

  const windowMs = RANGE_TO_MS[range] || RANGE_TO_MS["24h"];
  const since = new Date(Date.now() - windowMs);

  const checksDesc = await HealthCheck.find({
    serviceId: id,
    checkedAt: { $gte: since },
  })
    .sort({ checkedAt: -1 })
    .limit(limit)
    .lean();

  // Reverse so charts plot chronologically left-to-right
  const checks = checksDesc.reverse();

  const total = checks.length;
  const upCount = checks.filter((c) => c.isUp).length;
  const latencies = checks
    .map((c) => c.latencyMs)
    .sort((a, b) => a - b);

  const avgLatencyMs =
    total > 0
      ? Math.round(latencies.reduce((sum, val) => sum + val, 0) / total)
      : null;

  return {
    checks,
    meta: {
      range,
      limit,
      count: total,
      since: since.toISOString(),
      stats: {
        uptimePct: total > 0 ? roundTo((upCount / total) * 100, 2) : null,
        avgLatencyMs,
        minLatencyMs: total > 0 ? Math.round(latencies[0]) : null,
        maxLatencyMs: total > 0 ? Math.round(latencies[total - 1]) : null,
        p95LatencyMs: calculatePercentile(latencies, 95),
      },
    },
  };
}
