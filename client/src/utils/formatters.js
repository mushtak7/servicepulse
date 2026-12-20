export function formatRelativeTime(dateValue) {
  if (!dateValue) return "Never";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";

  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 5) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatDateTime(dateValue) {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatTimeShort(dateValue, range = "24h") {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  if (range === "7d") {
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "Ongoing";
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;

  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;

  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;

  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function formatLatency(ms) {
  if (ms === null || ms === undefined) return "—";
  return `${Math.round(ms)} ms`;
}

export function formatUptime(value) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toFixed(2)}%`;
}

export function getStatusMeta(status) {
  const map = {
    up: { label: "Operational", badgeClass: "badge-up", dotClass: "dot-up" },
    degraded: {
      label: "Degraded",
      badgeClass: "badge-degraded",
      dotClass: "dot-degraded",
    },
    down: { label: "Down", badgeClass: "badge-down", dotClass: "dot-down" },
    pending: {
      label: "Pending",
      badgeClass: "badge-pending",
      dotClass: "dot-pending",
    },
    paused: {
      label: "Paused",
      badgeClass: "badge-paused",
      dotClass: "dot-pending",
    },
  };
  return map[status] || map.pending;
}

export function getSeverityMeta(severity) {
  const map = {
    critical: { label: "Critical", badgeClass: "badge-down" },
    major: { label: "Major", badgeClass: "badge-degraded" },
    minor: { label: "Minor", badgeClass: "badge-info" },
  };
  return map[severity] || map.major;
}

export function getIncidentStatusMeta(status) {
  const map = {
    open: { label: "Open", badgeClass: "badge-down", dotClass: "dot-down" },
    acknowledged: {
      label: "Acknowledged",
      badgeClass: "badge-degraded",
      dotClass: "dot-degraded",
    },
    resolved: {
      label: "Resolved",
      badgeClass: "badge-up",
      dotClass: "dot-up",
    },
  };
  return map[status] || map.open;
}

export function parseTagsInput(raw) {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
}

export function getUptimeColor(uptimePct) {
  if (uptimePct === null || uptimePct === undefined) return "var(--text-muted)";
  if (uptimePct >= 99) return "var(--status-up)";
  if (uptimePct >= 95) return "var(--status-degraded)";
  return "var(--status-down)";
}
