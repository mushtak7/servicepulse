import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Server,
} from "lucide-react";
import { formatLatency, formatUptime } from "../utils/formatters.js";
import KpiCard from "./KpiCard.jsx";

export default function SummaryBar({ summary, loading }) {
  if (loading && !summary) {
    return (
      <section className="kpi-grid" aria-label="Dashboard summary loading">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="kpi-card">
            <div className="skeleton" style={{ height: 14, width: "55%" }} />
            <div className="skeleton" style={{ height: 28, width: "40%" }} />
            <div className="skeleton" style={{ height: 12, width: "70%" }} />
          </div>
        ))}
      </section>
    );
  }

  const total = summary?.total ?? 0;
  const up = summary?.up ?? 0;
  const degraded = summary?.degraded ?? 0;
  const down = summary?.down ?? 0;
  const paused = summary?.paused ?? 0;
  const openIncidents = summary?.openIncidents ?? 0;
  const acknowledgedIncidents = summary?.acknowledgedIncidents ?? 0;
  const activeIncidents = summary?.activeIncidents ?? 0;

  return (
    <section className="kpi-grid" aria-label="Dashboard summary metrics">
      <KpiCard
        label="Total Services"
        value={total}
        subtext={paused > 0 ? `${paused} paused · ${summary?.pending ?? 0} pending` : `${summary?.pending ?? 0} pending check`}
        icon={Server}
        tone="accent"
      />
      <KpiCard
        label="Operational"
        value={up}
        subtext={total > 0 ? `${Math.round((up / total) * 100)}% of inventory` : "No services yet"}
        icon={CheckCircle2}
        tone="up"
      />
      <KpiCard
        label="Degraded / Down"
        value={degraded + down}
        subtext={`${degraded} degraded · ${down} down`}
        icon={AlertTriangle}
        tone={down > 0 ? "down" : degraded > 0 ? "degraded" : "default"}
      />
      <KpiCard
        label="Active Incidents"
        value={activeIncidents}
        subtext={`${openIncidents} open · ${acknowledgedIncidents} ack`}
        icon={AlertOctagon}
        tone={openIncidents > 0 ? "down" : activeIncidents > 0 ? "degraded" : "default"}
      />
      <KpiCard
        label="Avg 24h Uptime"
        value={formatUptime(summary?.avgUptime24h)}
        subtext={
          summary?.totalChecks24h
            ? `${summary.totalChecks24h} checks · avg ${formatLatency(summary.avgLatency24h)}`
            : "Awaiting telemetry"
        }
        icon={Activity}
        tone="up"
      />
    </section>
  );
}
