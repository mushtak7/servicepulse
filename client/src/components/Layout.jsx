import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  LayoutDashboard,
  Menu,
  X,
} from "lucide-react";
import { getDashboardSummary, getHealth } from "../api/servicesApi.js";
import { usePolling } from "../hooks/usePolling.js";

function getPageTitle(pathname) {
  if (pathname === "/") return "Service Overview";
  if (pathname.startsWith("/services/")) return "Service Telemetry";
  if (pathname.startsWith("/incidents")) return "Incident Console";
  return "ServicePulse";
}

export default function Layout({ children }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState(null);
  const [activeIncidentCount, setActiveIncidentCount] = useState(0);

  const fetchSystemMeta = useCallback(async ({ signal } = {}) => {
    try {
      const [healthRes, summaryRes] = await Promise.all([
        getHealth({ signal }),
        getDashboardSummary({ signal }),
      ]);
      setHealth(healthRes.data);
      setActiveIncidentCount(summaryRes.data?.activeIncidents || 0);
    } catch (err) {
      if (err?.name !== "AbortError") {
        setHealth({ status: "offline", database: { connected: false } });
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchSystemMeta({ signal: controller.signal });
    return () => controller.abort();
  }, [fetchSystemMeta, location.pathname]);

  usePolling(fetchSystemMeta, 25000, true);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const isHealthy = health?.status === "ok" && health?.database?.connected;
  const pollerRunning = Boolean(health?.poller?.running);

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Activity size={18} strokeWidth={2.4} />
          </div>
          <div className="brand-text">
            <span className="brand-name">ServicePulse</span>
            <span className="brand-tag">Uptime Monitor</span>
          </div>
        </div>

        <div className="nav-section-label">Observability</div>
        <nav className="nav-list" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            <span className="nav-link-left">
              <LayoutDashboard size={17} />
              <span>Dashboard</span>
            </span>
          </NavLink>

          <NavLink
            to="/incidents"
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            <span className="nav-link-left">
              <AlertOctagon size={17} />
              <span>Incidents</span>
            </span>
            {activeIncidentCount > 0 && (
              <span className="nav-count tabular">{activeIncidentCount}</span>
            )}
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="system-pill">
            <span>API &amp; MongoDB</span>
            <strong>
              <span
                className={`dot ${
                  health === null
                    ? "dot-pending"
                    : isHealthy
                      ? "dot-up"
                      : "dot-down"
                }`}
              />
              {health === null ? "Checking" : isHealthy ? "Online" : "Offline"}
            </strong>
          </div>
          <div className="system-pill">
            <span>Poller</span>
            <strong>
              <span
                className={`dot ${pollerRunning ? "dot-up" : "dot-pending"}`}
              />
              {pollerRunning
                ? `${Math.round((health?.poller?.intervalMs || 15000) / 1000)}s tick`
                : "Standby"}
            </strong>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label="Toggle navigation menu"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <span className="topbar-title">{getPageTitle(location.pathname)}</span>
          </div>

          <div className="topbar-right">
            <div className="live-indicator" title="Auto-refreshes every 20 seconds">
              <span className={`dot ${isHealthy ? "dot-live" : "dot-pending"}`} />
              <span>Auto-sync 20s</span>
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
