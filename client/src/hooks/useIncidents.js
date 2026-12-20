import { useCallback, useEffect, useState } from "react";
import * as incidentsApi from "../api/incidentsApi.js";
import { usePolling } from "./usePolling.js";

const POLL_INTERVAL_MS = 20000;

export function useIncidents(filters = {}, { poll = true } = {}) {
  const { status = "", severity = "", serviceId = "", limit = 50 } = filters;

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchIncidents = useCallback(
    async ({ signal, silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await incidentsApi.listIncidents(
          { status, severity, serviceId, limit },
          { signal }
        );
        setIncidents(res.data || []);
        setError(null);
      } catch (err) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load incidents");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status, severity, serviceId, limit]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchIncidents({ signal: controller.signal, silent: false });
    return () => controller.abort();
  }, [fetchIncidents]);

  usePolling(
    ({ signal }) => fetchIncidents({ signal, silent: true }),
    POLL_INTERVAL_MS,
    poll
  );

  const updateStatus = useCallback(
    async (id, payload) => {
      const res = await incidentsApi.updateIncidentStatus(id, payload);
      await fetchIncidents({ silent: true });
      return res.data;
    },
    [fetchIncidents]
  );

  const addNote = useCallback(
    async (id, payload) => {
      const res = await incidentsApi.addIncidentNote(id, payload);
      await fetchIncidents({ silent: true });
      return res.data;
    },
    [fetchIncidents]
  );

  return {
    incidents,
    loading,
    refreshing,
    error,
    refresh: () => fetchIncidents({ silent: true }),
    updateStatus,
    addNote,
  };
}
