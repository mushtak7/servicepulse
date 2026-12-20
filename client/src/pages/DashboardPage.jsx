import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Plus,
} from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import FilterBar from "../components/FilterBar.jsx";
import IncidentCard from "../components/IncidentCard.jsx";
import ServiceFormModal from "../components/ServiceFormModal.jsx";
import ServiceTable from "../components/ServiceTable.jsx";
import SummaryBar from "../components/SummaryBar.jsx";
import { useToast } from "../components/ToastProvider.jsx";
import { useIncidents } from "../hooks/useIncidents.js";
import { useServices } from "../hooks/useServices.js";
import { formatRelativeTime } from "../utils/formatters.js";

export default function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [knownTags, setKnownTags] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingService, setDeletingService] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [checkingId, setCheckingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    services,
    summary,
    loading,
    refreshing,
    error,
    lastUpdated,
    refresh,
    createService,
    updateService,
    deleteService,
    triggerCheck,
  } = useServices({
    status: statusFilter,
    search: debouncedSearch,
    tag: tagFilter,
  });

  const {
    incidents: activeIncidents,
    loading: incidentsLoading,
    refresh: refreshIncidents,
  } = useIncidents({ limit: 8 });

  useEffect(() => {
    if (services.length === 0) return;
    setKnownTags((prev) => {
      const merged = new Set(prev);
      services.forEach((svc) => (svc.tags || []).forEach((t) => merged.add(t)));
      return [...merged].sort();
    });
  }, [services]);

  const recentOpenIncidents = useMemo(
    () => activeIncidents.filter((inc) => inc.status !== "resolved").slice(0, 5),
    [activeIncidents]
  );

  const hasFilters = Boolean(debouncedSearch || statusFilter || tagFilter);

  const handleOpenCreate = () => {
    setEditingService(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (service) => {
    setEditingService(service);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setSaving(true);
    try {
      if (editingService) {
        await updateService(editingService._id, payload);
        toast.success("Service updated", `${payload.name} configuration saved.`);
      } else {
        await createService(payload);
        toast.success("Service registered", `${payload.name} will be polled shortly.`);
      }
      setFormOpen(false);
      setEditingService(null);
    } finally {
      setSaving(false);
    }
  };

  const handleManualCheck = async (service) => {
    setCheckingId(service._id);
    try {
      const result = await triggerCheck(service._id);
      const hc = result.healthCheck;
      if (hc.isUp) {
        toast.success(
          `${service.name} is operational`,
          `HTTP ${hc.statusCode} in ${hc.latencyMs}ms`
        );
      } else {
        toast.warning(
          `${service.name} check failed`,
          hc.errorMessage || `HTTP ${hc.statusCode ?? "ERR"}`
        );
      }
      if (result.incidentAction === "opened" || result.incidentAction === "resolved") {
        refreshIncidents();
      }
    } catch (err) {
      toast.error("Manual check failed", err.message);
    } finally {
      setCheckingId(null);
    }
  };

  const handleToggleActive = async (service) => {
    setTogglingId(service._id);
    try {
      const nextActive = !service.isActive;
      await updateService(service._id, { isActive: nextActive });
      toast.info(
        nextActive ? "Monitoring resumed" : "Monitoring paused",
        `${service.name} is now ${nextActive ? "active" : "paused"}.`
      );
    } catch (err) {
      toast.error("Update failed", err.message);
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingService) return;
    setDeleting(true);
    try {
      const result = await deleteService(deletingService._id);
      toast.success(
        "Service deleted",
        `Removed ${deletingService.name} (${result.deletedChecks} checks, ${result.deletedIncidents} incidents).`
      );
      setDeletingService(null);
      refreshIncidents();
    } catch (err) {
      toast.error("Delete failed", err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Service Overview</h1>
          <p className="page-subtitle">
            Real-time endpoint health, 24-hour uptime telemetry, and automated incidents.
            {lastUpdated && (
              <span style={{ color: "var(--text-muted)" }}>
                {" "}
                · Updated {formatRelativeTime(lastUpdated)}
              </span>
            )}
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenCreate}
          >
            <Plus size={16} />
            Add Service
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={refresh} />

      <SummaryBar summary={summary} loading={loading} />

      <div className="dashboard-grid">
        <section className="card" aria-label="Monitored services inventory">
          <div className="card-header" style={{ display: "block" }}>
            <FilterBar
              search={searchInput}
              status={statusFilter}
              tag={tagFilter}
              availableTags={knownTags}
              refreshing={refreshing}
              onSearchChange={setSearchInput}
              onStatusChange={setStatusFilter}
              onTagChange={setTagFilter}
              onRefresh={() => {
                refresh();
                refreshIncidents();
              }}
            />
          </div>

          <ServiceTable
            services={services}
            loading={loading}
            checkingId={checkingId}
            togglingId={togglingId}
            hasFilters={hasFilters}
            onAddClick={handleOpenCreate}
            onCheck={handleManualCheck}
            onToggleActive={handleToggleActive}
            onEdit={handleOpenEdit}
            onDelete={setDeletingService}
          />
        </section>

        <aside className="card" aria-label="Active incidents panel">
          <div className="card-header">
            <h2 className="card-title">
              <AlertOctagon
                size={16}
                style={{
                  color:
                    recentOpenIncidents.length > 0
                      ? "var(--status-down)"
                      : "var(--text-muted)",
                }}
              />
              Active Incidents
            </h2>
            <Link
              to="/incidents"
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--accent)" }}
            >
              View all
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="card-body">
            {incidentsLoading && activeIncidents.length === 0 ? (
              <div style={{ display: "grid", gap: 10 }}>
                <div className="skeleton" style={{ height: 84 }} />
                <div className="skeleton" style={{ height: 84 }} />
              </div>
            ) : recentOpenIncidents.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="All systems clear"
                message="No open or acknowledged incidents right now."
              />
            ) : (
              <div className="incident-list">
                {recentOpenIncidents.map((incident) => (
                  <IncidentCard
                    key={incident._id}
                    incident={incident}
                    onClick={() => navigate(`/incidents/${incident._id}`)}
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <ServiceFormModal
        open={formOpen}
        initialService={editingService}
        submitting={saving}
        onSubmit={handleFormSubmit}
        onClose={() => {
          setFormOpen(false);
          setEditingService(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingService)}
        title="Delete Service"
        message={
          deletingService
            ? `Permanently delete "${deletingService.name}" along with all of its health checks and incident history? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Service"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingService(null)}
      />
    </>
  );
}
