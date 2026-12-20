import { useCallback, useEffect, useState } from "react";
import * as servicesApi from "../api/servicesApi.js";
import { usePolling } from "./usePolling.js";

const POLL_INTERVAL_MS = 20000;

export function useServices(filters = {}) {
  const { status = "", search = "", tag = "" } = filters;

  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchAll = useCallback(
    async ({ signal, silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [servicesRes, summaryRes] = await Promise.all([
          servicesApi.listServices({ status, search, tag }, { signal }),
          servicesApi.getDashboardSummary({ signal }),
        ]);

        setServices(servicesRes.data || []);
        setSummary(summaryRes.data || null);
        setError(null);
        setLastUpdated(new Date());
      } catch (err) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load services");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status, search, tag]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAll({ signal: controller.signal, silent: false });
    return () => controller.abort();
  }, [fetchAll]);

  usePolling(
    ({ signal }) => fetchAll({ signal, silent: true }),
    POLL_INTERVAL_MS,
    true
  );

  const refresh = useCallback(() => fetchAll({ silent: true }), [fetchAll]);

  const createService = useCallback(
    async (payload) => {
      const res = await servicesApi.createService(payload);
      await fetchAll({ silent: true });
      return res.data;
    },
    [fetchAll]
  );

  const updateService = useCallback(
    async (id, payload) => {
      const res = await servicesApi.updateService(id, payload);
      await fetchAll({ silent: true });
      return res.data;
    },
    [fetchAll]
  );

  const deleteService = useCallback(
    async (id) => {
      const res = await servicesApi.deleteService(id);
      await fetchAll({ silent: true });
      return res.data;
    },
    [fetchAll]
  );

  const triggerCheck = useCallback(
    async (id) => {
      const res = await servicesApi.triggerManualCheck(id);
      await fetchAll({ silent: true });
      return res.data;
    },
    [fetchAll]
  );

  return {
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
  };
}
