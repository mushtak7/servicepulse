import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertOctagon, CheckCircle2, RefreshCw } from "lucide-react";
import * as incidentsApi from "../api/incidentsApi.js";
import EmptyState from "../components/EmptyState.jsx";
import ErrorBanner from "../components/ErrorBanner.jsx";
import IncidentCard from "../components/IncidentCard.jsx";
import IncidentDetailPanel from "../components/IncidentDetailPanel.jsx";
import { useToast } from "../components/ToastProvider.jsx";
import { useIncidents } from "../hooks/useIncidents.js";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "resolved", label: "Resolved" },
];

export default function IncidentsPage() {
  const { id: routeIncidentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  const {
    incidents,
    loading,
    refreshing,
    error,
    refresh,
    updateStatus,
    addNote,
  } = useIncidents({
    status: statusFilter,
    severity: severityFilter,
    limit: 100,
  });

  const loadIncidentDetail = useCallback(async (incidentId) => {
    if (!incidentId) {
      setSelectedIncident(null);
      return;
    }

    setDetailLoading(true);
    try {
      const res = await incidentsApi.getIncident(incidentId);
      setSelectedIncident(res.data);
    } catch (err) {
      toast.error("Failed to load incident", err.message);
      setSelectedIncident(null);
    } finally {
      setDetailLoading(false);
    }
  }, [toast]);

  // Sync selected incident from route param or pick the first incident in list
  useEffect(() => {
    if (routeIncidentId) {
      const fromList = incidents.find((item) => item._id === routeIncidentId);
      if (fromList) {
        setSelectedIncident(fromList);
      } else if (!loading) {
        loadIncidentDetail(routeIncidentId);
      }
    } else if (incidents.length > 0) {
      setSelectedIncident((prev) => {
        if (prev && incidents.some((item) => item._id === prev._id)) {
          return incidents.find((item) => item._id === prev._id);
        }
        return incidents[0];
      });
    } else {
      setSelectedIncident(null);
    }
  }, [routeIncidentId, incidents, loading, loadIncidentDetail]);

  const handleSelectIncident = (incident) => {
    setSelectedIncident(incident);
    navigate(`/incidents/${incident._id}`, { replace: true });
  };

  const handleUpdateStatus = async (incidentId, payload) => {
    setUpdating(true);
    try {
      const updated = await updateStatus(incidentId, payload);
      setSelectedIncident(updated);
      toast.success(
        "Incident updated",
        `Status: ${updated.status} · Severity: ${updated.severity}`
      );
    } catch (err) {
      toast.error("Update failed", err.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleAddNote = async (incidentId, payload) => {
    setAddingNote(true);
    try {
      const updated = await addNote(incidentId, payload);
      setSelectedIncident(updated);
      toast.success("Note posted", "Timeline updated.");
    } finally {
      setAddingNote(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Incident Console</h1>
          <p className="page-subtitle">
            Investigate outages, acknowledge alerts, and document resolution timelines.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={refresh}
          disabled={refreshing}
        >
          <RefreshCw size={14} className={refreshing ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <ErrorBanner message={error} onRetry={refresh} />

      <div className="filter-bar">
        <div className="filter-group">
          <div className="segmented" role="group" aria-label="Filter incidents by status">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value || "all"}
                type="button"
                className={`segmented-btn ${statusFilter === tab.value ? "active" : ""}`}
                onClick={() => setStatusFilter(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            className="select select-compact"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter incidents by severity"
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="major">Major</option>
            <option value="minor">Minor</option>
          </select>
        </div>

        <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
          {incidents.length} incident{incidents.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="incidents-split">
        <section className="card" aria-label="Incident feed">
          <div className="card-header">
            <h2 className="card-title">
              <AlertOctagon size={16} style={{ color: "var(--status-down)" }} />
              Incidents
            </h2>
          </div>

          <div className="card-body">
            {loading && incidents.length === 0 ? (
              <div style={{ display: "grid", gap: 10 }}>
                <div className="skeleton" style={{ height: 92 }} />
                <div className="skeleton" style={{ height: 92 }} />
                <div className="skeleton" style={{ height: 92 }} />
              </div>
            ) : incidents.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No incidents found"
                message="Adjust your filters or wait for the monitor to detect an outage."
              />
            ) : (
              <div className="incident-list">
                {incidents.map((incident) => (
                  <IncidentCard
                    key={incident._id}
                    incident={incident}
                    selected={selectedIncident?._id === incident._id}
                    onClick={() => handleSelectIncident(incident)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <section aria-label="Incident details">
          {detailLoading && !selectedIncident ? (
            <div className="card">
              <div className="card-body">
                <div className="skeleton" style={{ height: 320 }} />
              </div>
            </div>
          ) : selectedIncident ? (
            <IncidentDetailPanel
              incident={selectedIncident}
              updating={updating}
              addingNote={addingNote}
              onUpdateStatus={handleUpdateStatus}
              onAddNote={handleAddNote}
            />
          ) : (
            <div className="card">
              <EmptyState
                icon={AlertOctagon}
                title="Select an incident"
                message="Choose an incident from the feed to inspect its trigger reason, acknowledge or resolve it, and post investigation notes."
              />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
