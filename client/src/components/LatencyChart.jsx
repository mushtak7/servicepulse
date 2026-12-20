import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity } from "lucide-react";
import {
  formatDateTime,
  formatLatency,
  formatTimeShort,
} from "../utils/formatters.js";
import EmptyState from "./EmptyState.jsx";

const RANGE_OPTIONS = ["1h", "24h", "7d"];

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="chart-tooltip">
      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>
        {formatDateTime(point.checkedAt)}
      </div>
      <div className="chart-tooltip-row">
        <span>Latency</span>
        <strong className="mono">{formatLatency(point.latencyMs)}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>Status</span>
        <strong
          className="mono"
          style={{ color: point.isUp ? "var(--status-up)" : "var(--status-down)" }}
        >
          {point.isUp ? `UP (${point.statusCode})` : `DOWN (${point.statusCode ?? "ERR"})`}
        </strong>
      </div>
      {point.errorMessage && (
        <div style={{ marginTop: 6, color: "#fda4af", maxWidth: 220 }}>
          {point.errorMessage}
        </div>
      )}
    </div>
  );
}

function CustomDot({ cx, cy, payload }) {
  if (cx === undefined || cy === undefined || payload?.isUp) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill="#f43f5e"
      stroke="#0f1624"
      strokeWidth={1.5}
    />
  );
}

export default function LatencyChart({
  checks = [],
  stats = null,
  range = "24h",
  loading = false,
  onRangeChange,
}) {
  const chartData = checks.map((check) => ({
    ...check,
    label: formatTimeShort(check.checkedAt, range),
  }));

  return (
    <div className="card">
      <div className="card-header" style={{ flexWrap: "wrap" }}>
        <div>
          <h2 className="card-title">
            <Activity size={17} style={{ color: "var(--accent)" }} />
            Response Latency
          </h2>
          {stats && (
            <div className="chart-stats-strip" style={{ marginTop: 6 }}>
              <span>
                Avg <strong>{formatLatency(stats.avgLatencyMs)}</strong>
              </span>
              <span>
                P95 <strong>{formatLatency(stats.p95LatencyMs)}</strong>
              </span>
              <span>
                Min <strong>{formatLatency(stats.minLatencyMs)}</strong>
              </span>
              <span>
                Max <strong>{formatLatency(stats.maxLatencyMs)}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="segmented" role="group" aria-label="Select chart time range">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`segmented-btn ${range === opt ? "active" : ""}`}
              onClick={() => onRangeChange(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="card-body">
        {loading && chartData.length === 0 ? (
          <div className="skeleton" style={{ height: 280, width: "100%" }} />
        ) : chartData.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No telemetry in this window"
            message="Run a manual check or wait for the background poller to record response latency."
          />
        ) : (
          <div style={{ width: "100%", height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(148, 163, 184, 0.1)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tickFormatter={(val) => `${val}ms`}
                />
                <Tooltip content={<CustomTooltip />} />
                {stats?.avgLatencyMs !== null && stats?.avgLatencyMs !== undefined && (
                  <ReferenceLine
                    y={stats.avgLatencyMs}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeOpacity={0.7}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="latencyMs"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#latencyFill)"
                  dot={<CustomDot />}
                  activeDot={{ r: 5, stroke: "#0f1624", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
