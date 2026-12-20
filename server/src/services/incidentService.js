import { Incident } from "../models/Incident.js";
import { AppError } from "../utils/apiResponse.js";

const SERVICE_POPULATE_FIELDS = "name url currentStatus lastStatusCode lastLatencyMs";

export async function listIncidents(filters = {}) {
  const query = {};

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.severity) {
    query.severity = filters.severity;
  }

  if (filters.serviceId) {
    query.serviceId = filters.serviceId;
  }

  const limit = filters.limit || 50;

  const incidents = await Incident.find(query)
    .populate("serviceId", SERVICE_POPULATE_FIELDS)
    .sort({ startedAt: -1 })
    .limit(limit)
    .lean();

  return incidents;
}

export async function getIncidentById(id) {
  const incident = await Incident.findById(id)
    .populate("serviceId", SERVICE_POPULATE_FIELDS)
    .lean();

  if (!incident) {
    throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found");
  }

  return incident;
}

export async function updateIncidentStatus(id, { status, severity }) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found");
  }

  const currentStatus = incident.status;
  const now = new Date();

  if (currentStatus === "resolved" && status !== "resolved") {
    throw new AppError(
      409,
      "INVALID_TRANSITION",
      `Cannot transition a resolved incident back to "${status}"`
    );
  }

  if (status === "acknowledged") {
    incident.status = "acknowledged";
    if (!incident.acknowledgedAt) {
      incident.acknowledgedAt = now;
    }
  } else if (status === "resolved") {
    incident.status = "resolved";
    if (!incident.resolvedAt) {
      incident.resolvedAt = now;
    }
    if (incident.durationSec === null || currentStatus !== "resolved") {
      incident.durationSec = Math.max(
        0,
        Math.round((incident.resolvedAt.getTime() - incident.startedAt.getTime()) / 1000)
      );
    }
  } else if (status === "open") {
    incident.status = "open";
    incident.acknowledgedAt = null;
  }

  if (severity) {
    incident.severity = severity;
  }

  await incident.save();
  await incident.populate("serviceId", SERVICE_POPULATE_FIELDS);
  return incident.toObject();
}

export async function addIncidentNote(id, { author, message }) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found");
  }

  incident.notes.push({
    author,
    message,
    createdAt: new Date(),
  });

  await incident.save();
  await incident.populate("serviceId", SERVICE_POPULATE_FIELDS);
  return incident.toObject();
}
