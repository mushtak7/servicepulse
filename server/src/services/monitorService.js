import dns from "node:dns/promises";
import net from "node:net";
import { env } from "../config/env.js";
import { HealthCheck } from "../models/HealthCheck.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { assertSafeUrl, isBlockedIp } from "../validators/serviceValidator.js";

const MAX_REDIRECTS = 5;
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const MAX_ERROR_LENGTH = 300;

function truncate(value, max = MAX_ERROR_LENGTH) {
  if (!value) return null;
  const text = String(value);
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function determineSeverity(statusCode) {
  if (statusCode === null || statusCode >= 500) {
    return "critical";
  }
  return "major";
}

async function assertResolvedHostIsPublic(hostname, lookupImpl = dns.lookup) {
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      const error = new Error(`IP address "${hostname}" is blocked by SSRF policy`);
      error.code = "SSRF_BLOCKED";
      throw error;
    }
    return;
  }

  const records = await lookupImpl(hostname, { all: true, verbatim: true });
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      const error = new Error(
        `Resolved IP "${record.address}" for host "${hostname}" is blocked by SSRF policy`
      );
      error.code = "SSRF_BLOCKED";
      throw error;
    }
  }
}

async function executeSafeFetch(service, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const checkDns =
    options.checkDns !== undefined
      ? options.checkDns
      : !options.fetchImpl && env.NODE_ENV !== "test";
  const lookupImpl = options.lookupImpl || dns.lookup;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), service.timeoutMs);

  let currentUrl = service.url;
  let method = service.method || "GET";

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const validated = assertSafeUrl(currentUrl);
      if (checkDns) {
        await assertResolvedHostIsPublic(validated.hostname, lookupImpl);
      }

      const response = await fetchImpl(validated.url, {
        method,
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "ServicePulse-Monitor/1.0",
          Accept: "*/*",
        },
      });

      const location = response.headers?.get?.("location");
      const shouldFollowRedirect =
        REDIRECT_STATUS_CODES.has(response.status) &&
        response.status !== service.expectedStatus &&
        Boolean(location);

      if (shouldFollowRedirect) {
        await response.body?.cancel?.().catch(() => {});
        if (hop === MAX_REDIRECTS) {
          throw new Error(`Exceeded maximum redirect depth (${MAX_REDIRECTS})`);
        }
        currentUrl = new URL(location, validated.url).toString();
        if (response.status === 303) {
          method = "GET";
        }
        continue;
      }

      await response.body?.cancel?.().catch(() => {});
      return response;
    }

    throw new Error(`Exceeded maximum redirect depth (${MAX_REDIRECTS})`);
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Executes a single HTTP health check for a service, persists telemetry,
 * and applies the flap-protected incident state machine.
 */
export async function runCheck(serviceDoc, options = {}) {
  const service =
    typeof serviceDoc?.toObject === "function"
      ? serviceDoc.toObject()
      : serviceDoc;

  const now = options.now ? new Date(options.now) : new Date();
  const startTime = performance.now();

  let statusCode = null;
  let isUp = false;
  let errorMessage = null;

  try {
    const response = await executeSafeFetch(service, options);
    statusCode = response.status;
    isUp = statusCode === service.expectedStatus;

    if (!isUp) {
      errorMessage = `Expected HTTP ${service.expectedStatus}, received ${statusCode}`;
    }
  } catch (err) {
    isUp = false;
    statusCode = null;

    if (err?.name === "AbortError") {
      errorMessage = `Request timed out after ${service.timeoutMs}ms`;
    } else if (err?.code === "SSRF_BLOCKED") {
      errorMessage = err.message;
    } else {
      errorMessage = err?.cause?.message || err?.message || "Network request failed";
    }
  }

  const latencyMs = Math.max(0, Math.round(performance.now() - startTime));
  errorMessage = truncate(errorMessage);

  const healthCheck = await HealthCheck.create({
    serviceId: service._id,
    isUp,
    statusCode,
    latencyMs,
    errorMessage,
    checkedAt: now,
  });

  // Incident & status state machine
  let nextStatus = service.currentStatus;
  let consecutiveFailures = service.consecutiveFailures || 0;
  let incidentAction = "none";
  let affectedIncident = null;

  if (isUp) {
    consecutiveFailures = 0;
    nextStatus = "up";

    const activeIncidents = await Incident.find({
      serviceId: service._id,
      status: { $in: ["open", "acknowledged"] },
    }).sort({ startedAt: -1 });

    if (activeIncidents.length > 0) {
      for (const incident of activeIncidents) {
        const durationSec = Math.max(
          0,
          Math.round((now.getTime() - incident.startedAt.getTime()) / 1000)
        );
        incident.status = "resolved";
        incident.resolvedAt = now;
        incident.durationSec = durationSec;
        incident.notes.push({
          author: "ServicePulse Bot",
          message: `Auto-resolved after successful check (HTTP ${statusCode}, ${latencyMs}ms).`,
          createdAt: now,
        });
        await incident.save();
      }
      affectedIncident = activeIncidents[0];
      incidentAction = "resolved";
    }
  } else {
    consecutiveFailures += 1;

    if (consecutiveFailures >= service.failureThreshold) {
      nextStatus = "down";

      const existingActive = await Incident.findOne({
        serviceId: service._id,
        status: { $in: ["open", "acknowledged"] },
      }).sort({ startedAt: -1 });

      if (!existingActive) {
        const triggerReason = truncate(
          errorMessage ||
            `Service failed ${consecutiveFailures} consecutive checks`
        );
        affectedIncident = await Incident.create({
          serviceId: service._id,
          title: truncate(`${service.name} is down`, 140),
          status: "open",
          severity: determineSeverity(statusCode),
          triggerReason,
          startedAt: now,
        });
        incidentAction = "opened";
      } else {
        affectedIncident = existingActive;
      }
    } else {
      // Flap protection: single/sub-threshold failure marks degraded without opening an incident
      nextStatus = "degraded";
    }
  }

  const nextCheckAt = new Date(now.getTime() + service.intervalSec * 1000);

  const updatedService = await Service.findByIdAndUpdate(
    service._id,
    {
      currentStatus: nextStatus,
      consecutiveFailures,
      lastLatencyMs: latencyMs,
      lastStatusCode: statusCode,
      lastCheckedAt: now,
      nextCheckAt,
    },
    { new: true }
  ).lean();

  return {
    service: updatedService,
    healthCheck: healthCheck.toObject(),
    incident: affectedIncident
      ? typeof affectedIncident.toObject === "function"
        ? affectedIncident.toObject()
        : affectedIncident
      : null,
    incidentAction,
  };
}
