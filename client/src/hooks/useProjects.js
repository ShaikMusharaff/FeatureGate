import { useCallback, useEffect, useState } from "react";
import { extractApiError } from "../lib/api.js";
import { fetchDashboardSummary } from "../services/dashboardService.js";

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const summary = await fetchDashboardSummary();
      setProjects(summary.projects ?? []);
    } catch (requestError) {
      setError(extractApiError(requestError, "Unable to load projects.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { projects, loading, error, refresh };
}
