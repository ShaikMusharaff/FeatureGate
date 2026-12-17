import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { extractApiError } from "../lib/api.js";
import {
  createFeatureFlag,
  deleteFeatureFlag,
  fetchFeatureFlags,
  updateFeatureFlag,
  updateFeatureFlagEnvironment,
} from "../services/featureFlagService.js";

export function useFeatureFlags(projectId) {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setFlags(await fetchFeatureFlags(projectId));
    } catch (requestError) {
      const parsed = extractApiError(requestError, "Unable to load feature flags.");
      setError(parsed.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void refresh().catch(() => {});
  }, [refresh]);

  const saveFlag = useCallback(async (flagId, payload) => {
    try {
      const updated = await updateFeatureFlag(projectId, flagId, payload);
      setFlags((current) => current.map((flag) => flag._id === updated._id ? updated : flag));
      toast.success("Feature flag updated.");
      return updated;
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to update feature flag.").message);
      throw requestError;
    }
  }, [projectId]);

  const saveEnvironment = useCallback(async (flagId, environmentId, payload) => {
    try {
      const updated = await updateFeatureFlagEnvironment(
        projectId,
        flagId,
        environmentId,
        payload,
      );
      setFlags((current) => current.map((flag) => flag._id === updated._id ? updated : flag));
      toast.success("Environment configuration updated.");
      return updated;
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to update this environment.").message);
      throw requestError;
    }
  }, [projectId]);

  const addFlag = useCallback(async (payload) => {
    try {
      await createFeatureFlag(projectId, payload);
      toast.success("Feature flag created with safe defaults in all environments.");
      await refresh();
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to create feature flag.").message);
      throw requestError;
    }
  }, [projectId, refresh]);

  const removeFlag = useCallback(async (flagId) => {
    try {
      await deleteFeatureFlag(projectId, flagId);
      setFlags((current) => current.filter((flag) => flag._id !== flagId));
      toast.success("Feature flag and all environment configurations deleted.");
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to delete feature flag.").message);
      throw requestError;
    }
  }, [projectId]);

  return {
    flags,
    loading,
    error,
    refresh,
    saveFlag,
    saveEnvironment,
    addFlag,
    removeFlag,
  };
}
