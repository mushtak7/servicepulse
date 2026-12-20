import { formatDuration, formatRelativeTime } from "../utils/formatters.js";
import SeverityBadge from "./SeverityBadge.jsx";

export default function IncidentCard({
  incident,
  selected = false,
  showServiceName = true,
  onClick,
}) {
  const serviceName =
    typeof incident.serviceId === "object" ? incident.serviceId?.name : null;

  return (
    <button
      type="button"
      className={`incident-card ${selected ? "selected" : ""}`}
      onClick={onClick}
    >
      <div className="incident-card-head">
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <SeverityBadge status={incident.status} severity={incident.severity} />
        </div>
        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
          {formatRelativeTime(incident.startedAt)}
        </span>
      </div>

      <div className="incident-card-title">{incident.title}</div>

      <div className="incident-card-reason truncate" title={incident.triggerReason}>
        {incident.triggerReason}
      </div>

      <div className="incident-card-meta">
        <span>{showServiceName && serviceName ? serviceName : "Incident"}</span>
        <span className="mono">
          {incident.status === "resolved"
            ? `Duration: ${formatDuration(incident.durationSec)}`
            : `${incident.notes?.length || 0} note${incident.notes?.length === 1 ? "" : "s"}`}
        </span>
      </div>
    </button>
  );
}
