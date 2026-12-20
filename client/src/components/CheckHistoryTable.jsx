import { Clock } from "lucide-react";
import { formatDateTime, formatLatency } from "../utils/formatters.js";
import EmptyState from "./EmptyState.jsx";

export default function CheckHistoryTable({ checks = [] }) {
  const rows = [...checks].reverse().slice(0, 30);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="No check logs recorded"
        message="Individual health check probes will appear here chronologically."
      />
    );
  }

  return (
    <div className="table-wrap check-log-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Result</th>
            <th>HTTP Code</th>
            <th>Latency</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((check) => (
            <tr key={check._id || check.checkedAt}>
              <td className="mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                {formatDateTime(check.checkedAt)}
              </td>
              <td>
                <span className={`badge ${check.isUp ? "badge-up" : "badge-down"}`}>
                  <span className={`dot ${check.isUp ? "dot-up" : "dot-down"}`} />
                  {check.isUp ? "Up" : "Failed"}
                </span>
              </td>
              <td
                className="mono"
                style={{
                  fontSize: 12.5,
                  color: check.isUp ? "var(--status-up)" : "var(--status-down)",
                }}
              >
                {check.statusCode ?? "ERR"}
              </td>
              <td className="mono" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
                {formatLatency(check.latencyMs)}
              </td>
              <td
                style={{
                  fontSize: 12.5,
                  color: check.errorMessage ? "#fda4af" : "var(--text-muted)",
                }}
              >
                {check.errorMessage || "Healthy response"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
