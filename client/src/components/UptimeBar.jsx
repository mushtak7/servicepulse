import { formatDateTime, formatLatency, formatUptime } from "../utils/formatters.js";

export default function UptimeBar({ checks = [], uptimePct = null, maxSlices = 48 }) {
  const recent = checks.slice(-maxSlices);
  const paddedCount = Math.max(0, maxSlices - recent.length);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 12.5,
        }}
      >
        <span style={{ color: "var(--text-secondary)" }}>
          Recent {recent.length} checks
        </span>
        <strong className="mono" style={{ color: "var(--text-primary)" }}>
          {formatUptime(uptimePct)} uptime
        </strong>
      </div>

      <div className="uptime-slices" role="img" aria-label="Recent check uptime bars">
        {Array.from({ length: paddedCount }).map((_, idx) => (
          <div key={`pad-${idx}`} className="uptime-slice" title="No check data" />
        ))}
        {recent.map((check) => (
          <div
            key={check._id || check.checkedAt}
            className={`uptime-slice ${check.isUp ? "up" : "down"}`}
            title={`${check.isUp ? "UP" : "DOWN"} · HTTP ${check.statusCode ?? "ERR"} · ${formatLatency(check.latencyMs)} · ${formatDateTime(check.checkedAt)}`}
          />
        ))}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11.5,
          color: "var(--text-muted)",
        }}
      >
        <span>Older</span>
        <span>Latest</span>
      </div>
    </div>
  );
}
