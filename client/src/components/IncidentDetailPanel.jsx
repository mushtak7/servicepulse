import { Link } from "react-router-dom";
import { CheckCircle2, ExternalLink, Eye } from "lucide-react";
import { formatDateTime, formatDuration } from "../utils/formatters.js";
import IncidentNotesTimeline from "./IncidentNotesTimeline.jsx";
import SeverityBadge from "./SeverityBadge.jsx";

export default function IncidentDetailPanel({
  incident,
  updating = false,
  addingNote = false,
  onUpdateStatus,
  onAddNote,
}) {
  if (!incident) return null;

  const service =
    typeof incident.serviceId === "object" ? incident.serviceId : null;
  const isResolved = incident.status === "resolved";
  const isOpen = incident.status === "open";

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <SeverityBadge status={incident.status} severity={incident.severity} />
          </div>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
            {incident.title}
          </h2>
          {service && (
            <Link
              to={`/services/${service._id}`}
              style={{
                fontSize: 13,
                color: "var(--accent)",
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <span>{service.name}</span>
              <span className="mono" style={{ color: "var(--text-muted)", fontSize: 12 }}>
                ({service.url})
              </span>
              <ExternalLink size={12} />
            </Link>
          )}
        </div>

        <div className="header-actions">
          <select
            className="select select-compact"
            value={incident.severity}
            disabled={updating}
            aria-label="Update incident severity"
            onChange={(e) =>
              onUpdateStatus(incident._id, {
                status: incident.status,
                severity: e.target.value,
              })
            }
          >
            <option value="minor">Minor</option>
            <option value="major">Major</option>
            <option value="critical">Critical</option>
          </select>

          {isOpen && (
            <button
              type="button"
              className="btn btn-warning btn-sm"
              disabled={updating}
              onClick={() =>
                onUpdateStatus(incident._id, { status: "acknowledged" })
              }
            >
              <Eye size={14} />
              Acknowledge
            </button>
          )}

          {!isResolved && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={updating}
              onClick={() =>
                onUpdateStatus(incident._id, { status: "resolved" })
              }
            >
              <CheckCircle2 size={14} />
              Resolve
            </button>
          )}
        </div>
      </div>

      <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "var(--radius-md)",
            background: "var(--status-down-soft)",
            border: "1px solid var(--status-down-border)",
            fontSize: 13,
          }}
        >
          <strong style={{ display: "block", marginBottom: 2, fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.05em", color: "#fda4af" }}>
            Trigger Reason
          </strong>
          <span className="mono">{incident.triggerReason}</span>
        </div>

        <div className="detail-meta-grid">
          <div className="meta-item">
            <span className="meta-label">Started</span>
            <span className="meta-value mono" style={{ fontSize: 12.5 }}>
              {formatDateTime(incident.startedAt)}
            </span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Acknowledged</span>
            <span className="meta-value mono" style={{ fontSize: 12.5 }}>
              {incident.acknowledgedAt ? formatDateTime(incident.acknowledgedAt) : "—"}
            </span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Resolved</span>
            <span className="meta-value mono" style={{ fontSize: 12.5 }}>
              {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : "—"}
            </span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Duration</span>
            <span className="meta-value mono">
              {formatDuration(incident.durationSec)}
            </span>
          </div>
        </div>

        <div>
          <h3 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 600 }}>
            Timeline &amp; Investigation Notes
          </h3>
          <IncidentNotesTimeline
            incident={incident}
            submitting={addingNote}
            onAddNote={(payload) => onAddNote(incident._id, payload)}
          />
        </div>
      </div>
    </div>
  );
}
