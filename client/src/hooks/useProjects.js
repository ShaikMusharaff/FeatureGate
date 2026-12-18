import { useCallback, useEffect, useRef, useState } from "react";
import { extractApiError } from "../lib/api.js";
import { fetchDashboardSummary } from "../services/dashboardService.js";

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const controllerRef = useRef(null);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const summary = await fetchDashboardSummary(controller.signal);
      if (!controller.signal.aborted) {
        setProjects(summary.projects ?? []);
      }
    } catch (requestError) {
      if (requestError?.name !== "CanceledError" && requestError?.name !== "AbortError") {
        setError(extractApiError(requestError, "Unable to load projects.").message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      controllerRef.current?.abort();
    };
  }, [refresh]);

  return { projects, loading, error, refresh };
}
