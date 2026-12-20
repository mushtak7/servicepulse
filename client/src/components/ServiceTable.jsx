import { Link } from "react-router-dom";
import { Server } from "lucide-react";
import {
  formatLatency,
  formatRelativeTime,
  formatUptime,
  getUptimeColor,
} from "../utils/formatters.js";
import EmptyState from "./EmptyState.jsx";
import ServiceRowActions from "./ServiceRowActions.jsx";
import StatusBadge from "./StatusBadge.jsx";

export default function ServiceTable({
  services,
  loading,
  checkingId,
  togglingId,
  hasFilters = false,
  onAddClick,
  onCheck,
  onToggleActive,
  onEdit,
  onDelete,
}) {
  if (loading && services.length === 0) {
    return (
      <div className="card-body" style={{ display: "grid", gap: 12 }}>
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="skeleton" style={{ height: 48, width: "100%" }} />
        ))}
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <EmptyState
        icon={Server}
        title={hasFilters ? "No matching services" : "No monitored services yet"}
        message={
          hasFilters
            ? "Try adjusting your search query, status filter, or tag selection."
            : "Add your first HTTP/HTTPS endpoint to start tracking uptime, latency, and automated incidents."
        }
        actionLabel={hasFilters ? undefined : "Add Service"}
        onAction={hasFilters ? undefined : onAddClick}
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Service</th>
            <th>Status</th>
            <th>24h Uptime</th>
            <th>Latency</th>
            <th>HTTP</th>
            <th>Last Checked</th>
            <th style={{ textAlign: "right" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => {
            const uptimeColor = getUptimeColor(service.uptime24h);
            const uptimeWidth =
              service.uptime24h === null || service.uptime24h === undefined
                ? 0
                : Math.max(0, Math.min(100, service.uptime24h));

            return (
              <tr key={service._id}>
                <td>
                  <div className="service-cell">
                    <Link
                      to={`/services/${service._id}`}
                      className="service-name-link"
                    >
                      <span>{service.name}</span>
                    </Link>
                    <span className="service-url mono truncate" title={service.url}>
                      {service.method} · {service.url}
                    </span>
                    {service.tags?.length > 0 && (
                      <div className="tag-row">
                        {service.tags.map((tag) => (
                          <span key={tag} className="tag-chip">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </td>

                <td>
                  <StatusBadge
                    status={service.currentStatus}
                    isActive={service.isActive}
                  />
                </td>

                <td>
                  <div className="uptime-cell">
                    <span className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {formatUptime(service.uptime24h)}
                    </span>
                    <div className="uptime-track">
                      <div
                        className="uptime-fill"
                        style={{
                          width: `${uptimeWidth}%`,
                          background: uptimeColor,
                        }}
                      />
                    </div>
                  </div>
                </td>

                <td className="mono" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
                  {formatLatency(service.lastLatencyMs)}
                </td>

                <td
                  className="mono"
                  style={{
                    fontSize: 12.5,
                    color:
                      service.lastStatusCode === service.expectedStatus
                        ? "var(--status-up)"
                        : service.lastStatusCode
                          ? "var(--status-down)"
                          : "var(--text-muted)",
                  }}
                >
                  {service.lastStatusCode ?? "—"}
                </td>

                <td
                  style={{
                    fontSize: 12.5,
                    color: "var(--text-secondary)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {formatRelativeTime(service.lastCheckedAt)}
                </td>

                <td>
                  <ServiceRowActions
                    service={service}
                    checking={checkingId === service._id}
                    toggling={togglingId === service._id}
                    onCheck={onCheck}
                    onToggleActive={onToggleActive}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
