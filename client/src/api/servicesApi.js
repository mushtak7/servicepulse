import { apiRequest } from "./client.js";

export function getHealth(options = {}) {
  return apiRequest("/health", options);
}

export function getDashboardSummary(options = {}) {
  return apiRequest("/dashboard/summary", options);
}

export function listServices(filters = {}, options = {}) {
  return apiRequest("/services", { query: filters, ...options });
}

export function getService(id, options = {}) {
  return apiRequest(`/services/${id}`, options);
}

export function createService(payload) {
  return apiRequest("/services", { method: "POST", body: payload });
}

export function updateService(id, payload) {
  return apiRequest(`/services/${id}`, { method: "PATCH", body: payload });
}

export function deleteService(id) {
  return apiRequest(`/services/${id}`, { method: "DELETE" });
}

export function triggerManualCheck(id) {
  return apiRequest(`/services/${id}/check`, { method: "POST" });
}

export function getServiceChecks(id, params = {}, options = {}) {
  return apiRequest(`/services/${id}/checks`, { query: params, ...options });
}
