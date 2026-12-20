import { apiRequest } from "./client.js";

export function listIncidents(filters = {}, options = {}) {
  return apiRequest("/incidents", { query: filters, ...options });
}

export function getIncident(id, options = {}) {
  return apiRequest(`/incidents/${id}`, options);
}

export function updateIncidentStatus(id, payload) {
  return apiRequest(`/incidents/${id}/status`, {
    method: "PATCH",
    body: payload,
  });
}

export function addIncidentNote(id, payload) {
  return apiRequest(`/incidents/${id}/notes`, {
    method: "POST",
    body: payload,
  });
}
