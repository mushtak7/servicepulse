const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, query, signal } = options;
  const url = `${API_BASE_URL}${path}${buildQueryString(query)}`;

  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach ServicePulse API. Check that the backend server is running."
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      response.status,
      "INVALID_RESPONSE",
      `Unexpected non-JSON response (HTTP ${response.status})`
    );
  }

  if (!response.ok || payload?.success === false) {
    const err = payload?.error || {};
    throw new ApiError(
      response.status,
      err.code || "REQUEST_FAILED",
      err.message || `Request failed with status ${response.status}`,
      err.details || []
    );
  }

  return {
    data: payload.data,
    meta: payload.meta,
  };
}
