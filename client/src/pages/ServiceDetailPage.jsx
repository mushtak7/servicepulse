import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Gauge,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import * as servicesApi from "../api/servicesApi.js";
import CheckHistoryTable from "../components/CheckHistoryTable.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import IncidentCard from "../components/IncidentCard.jsx";
import KpiCard from "../components/KpiCard.jsx";
import LatencyChart from "../components/LatencyChart.jsx";
import ServiceFormModal from "../components/ServiceFormModal.jsx";
import SeverityBadge from "../components/SeverityBadge.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { useToast } from "../components/ToastProvider.jsx";
import UptimeBar from "../components/UptimeBar.jsx";
import { useIncidents } from "../hooks/useIncidents.js";
import { usePolling } from "../hooks/usePolling.js";
import {
  formatLatency,
  formatRelativeTime,
  formatUptime,
} from "../utils/formatters.js";

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [service, setService] = useState(null);
  const [checks, setChecks] = useState([]);
  const [checksMeta, setChecksMeta] = useState(null);
  const [range, setRange] = useState("24h");
  const [loading, setLoading] = useState(true);
  const [checksLoading, setChecksLoading] = useState(false);
  const [error, setError] = useState(null);

  const [checking, setChecking] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    incidents,
    loading: incidentsLoading,
    refresh: refreshIncidents,
  } = useIncidents({ serviceId: id, limit: 20 });

  const fetchServiceAndChecks = useCallback(
    async ({ signal, silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [serviceRes, checksRes] = await Promise.all([
          servicesApi.getService(id, { signal }),
          servicesApi.getServiceChecks(id, { range, limit: 100 }, { signal }),
        ]);
        setService(serviceRes.data);
        setChecks(checksRes.data || []);
        setChecksMeta(checksRes.meta || null);
        setError(null);
      } catch (err) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load service details");
        }
      } finally {
        setLoading(false);
        setChecksLoading(false);
      }
    },
    [id, range]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchServiceAndChecks({ signal: controller.signal, silent: false });
    return () => controller.abort();
  }, [fetchServiceAndChecks]);

  usePolling(
    ({ signal }) => fetchServiceAndChecks({ signal, silent: true }),
    20000,
    true
  );

  const handleRangeChange = (nextRange) => {
    setChecksLoading(true);
    setRange(nextRange);
  };

  const handleManualCheck = async () => {
    if (!service) return;
    setChecking(true);
    try {
      const res = await servicesApi.triggerManualCheck(service._id);
      const hc = res.data.healthCheck;
      if (hc.isUp) {
        toast.success("Check passed", `HTTP ${hc.statusCode} in ${hc.latencyMs}ms`);
      } else {
        toast.warning(
          "Check failed",
          hc.errorMessage || `HTTP ${hc.statusCode ?? "ERR"}`
        );
      }
      await fetchServiceAndChecks({ silent: true });
      refreshIncidents();
    } catch (err) {
      toast.error("Manual check failed", err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleToggleActive = async () => {
    if (!service) return;
    setToggling(true);
    try {
      const nextActive = !service.isActive;
      await servicesApi.updateService(service._id, { isActive: nextActive });
      toast.info(
        nextActive ? "Monitoring resumed" : "Monitoring paused",
        `${service.name} is now ${nextActive ? "active" : "paused"}.`
      );
      await fetchServiceAndChecks({ silent: true });
    } catch (err) {
      toast.error("Update failed", err.message);
    } finally {
      setToggling(false);
    }
  };

  const handleEditSubmit = async (payload) => {
    setSaving(true);
    try {
      await servicesApi.updateService(service._id, payload);
      toast.success("Service updated", "Configuration saved.");
      setEditOpen(false);
      await fetchServiceAndChecks({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!service) return;
    setDeleting(true);
    try {
      await servicesApi.deleteService(service._id);
      toast.success("Service deleted", `${service.name} has been removed.`);
      navigate("/");
    } catch (err) {
      toast.error("Delete failed", err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !service) {
    return (
      <div style={{ display: "grid", gap: 18 }}>
        <div className="skeleton" style={{ height: 42, width: "45%" }} />
        <div className="kpi-grid kpi-grid-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 108 }} />
          ))}
        </div>
        <div className="skeleton" style={{ height: 340 }} />
      </div>
    );
  }

  if (error && !service) {
    return (
      <>
        <div className="breadcrumb">
          <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </div>
        <ErrorBanner message={error} onRetry={() => fetchServiceAndChecks()} />
      </>
    );
  }

  if (!service) return null;

  return (
    <>
      <div>
        <div className="breadcrumb">
          <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} />
            Dashboard
          </Link>
          <span>/</span>
          <span style={{ color: "var(--text-primary)" }}>{service.name}</span>
        </div>

        <div className="page-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <h1>{service.name}</h1>
              <StatusBadge status={service.currentStatus} isActive={service.isActive} />
            </div>
            <p className="page-subtitle mono">
              {service.method} {service.url} · Expects HTTP {service.expectedStatus} · Every {service.intervalSec}s
            </p>
            {service.tags?.length > 0 && (
              <div className="tag-row" style={{ marginTop: 8 }}>
                {service.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleManualCheck}
              disabled={checking}
            >
              <RefreshCw size={14} className={checking ? "spin" : ""} />
              {checking ? "Checking..." : "Run Check Now"}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleToggleActive}
              disabled={toggling}
            >
              {service.isActive ? <Pause size={14} /> : <Play size={14} />}
              {service.isActive ? "Pause" : "Resume"}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil size={14} />
              Edit
            </button>

            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => fetchServiceAndChecks({ silent: true })} />

      {service.activeIncident && (
        <div className="alert-banner" role="alert">
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <AlertOctagon size={20} style={{ color: "var(--status-down)" }} />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong>{service.activeIncident.title}</strong>
                <SeverityBadge
                  status={service.activeIncident.status}
                  severity={service.activeIncident.severity}
                />
              </div>
              <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                {service.activeIncident.triggerReason}
              </span>
            </div>
          </div>

          <Link
            to={`/incidents/${service.activeIncident._id}`}
            className="btn btn-danger btn-sm"
          >
            Open Incident
          </Link>
        </div>
      )}

      <section className="kpi-grid kpi-grid-4">
        <KpiCard
          label="24h Uptime"
          value={formatUptime(service.uptime24h)}
          subtext={`${service.checks24h ?? 0} checks recorded`}
          icon={Activity}
          tone="up"
        />
        <KpiCard
          label="Last Latency"
          value={formatLatency(service.lastLatencyMs)}
          subtext={`Avg 24h: ${formatLatency(service.avgLatency24h)}`}
          icon={Gauge}
          tone="accent"
        />
        <KpiCard
          label="Last HTTP Code"
          value={service.lastStatusCode ?? "—"}
          subtext={`Expected ${service.expectedStatus} · Checked ${formatRelativeTime(service.lastCheckedAt)}`}
          icon={Clock}
          tone={
            service.lastStatusCode === service.expectedStatus
              ? "up"
              : service.lastStatusCode
                ? "down"
                : "default"
          }
        />
        <KpiCard
          label="Consecutive Failures"
          value={`${service.consecutiveFailures} / ${service.failureThreshold}`}
          subtext={`Timeout ${service.timeoutMs} ms`}
          icon={ShieldAlert}
          tone={
            service.consecutiveFailures >= service.failureThreshold
              ? "down"
              : service.consecutiveFailures > 0
                ? "degraded"
                : "default"
          }
        />
      </section>

      <div className="card">
        <div className="card-body">
          <UptimeBar checks={checks} uptimePct={checksMeta?.stats?.uptimePct} />
        </div>
      </div>

      <LatencyChart
        checks={checks}
        stats={checksMeta?.stats}
        range={range}
        loading={checksLoading}
        onRangeChange={handleRangeChange}
      />

      <div className="dashboard-grid">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Check Log</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Latest {Math.min(30, checks.length)} of {checks.length} ({range})
            </span>
          </div>
          <CheckHistoryTable checks={checks} />
        </section>

        <aside className="card">
          <div className="card-header">
            <h2 className="card-title">Incident History</h2>
          </div>
          <div className="card-body">
            {incidentsLoading && incidents.length === 0 ? (
              <div className="skeleton" style={{ height: 100 }} />
            ) : incidents.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No incidents recorded"
                message="This endpoint has no logged downtime events."
              />
            ) : (
              <div className="incident-list">
                {incidents.map((incident) => (
                  <IncidentCard
                    key={incident._id}
                    incident={incident}
                    showServiceName={false}
                    onClick={() => navigate(`/incidents/${incident._id}`)}
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <ServiceFormModal
        open={editOpen}
        initialService={service}
        submitting={saving}
        onSubmit={handleEditSubmit}
        onClose={() => setEditOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Service"
        message={`Permanently delete "${service.name}" along with all of its health checks and incident history?`}
        confirmLabel="Delete Service"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
}
