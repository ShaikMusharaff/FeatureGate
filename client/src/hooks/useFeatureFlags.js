import { useCallback, useEffect, useRef, useState } from "react";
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
  const activeControllerRef = useRef(null);

  const refresh = useCallback(
    async (externalSignal) => {
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

      setLoading(true);
      setError("");
      try {
        const data = await fetchFeatureFlags(projectId, controller.signal);
        if (!controller.signal.aborted) {
          setFlags(data);
        }
      } catch (requestError) {
        if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") {
          return;
        }
        const parsed = extractApiError(requestError, "Unable to load feature flags.");
        if (!controller.signal.aborted) {
          setError(parsed.message);
        }
        throw requestError;
      } finally {
        externalSignal?.removeEventListener("abort", onExternalAbort);
        if (activeControllerRef.current === controller && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [projectId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal).catch(() => {});
    return () => {
      controller.abort();
    };
  }, [refresh]);

  const saveFlag = useCallback(
    async (flagId, payload) => {
      try {
        const updated = await updateFeatureFlag(projectId, flagId, payload);
        setFlags((current) =>
          current.map((flag) => (flag._id === updated._id ? updated : flag)),
        );
        toast.success("Feature flag updated.");
        return updated;
      } catch (requestError) {
        toast.error(extractApiError(requestError, "Unable to update feature flag.").message);
        throw requestError;
      }
    },
    [projectId],
  );

  const saveEnvironment = useCallback(
    async (flagId, environmentId, payload) => {
      try {
        const updated = await updateFeatureFlagEnvironment(
          projectId,
          flagId,
          environmentId,
          payload,
        );
        setFlags((current) =>
          current.map((flag) => (flag._id === updated._id ? updated : flag)),
        );
        toast.success("Environment configuration updated.");
        return updated;
      } catch (requestError) {
        toast.error(extractApiError(requestError, "Unable to update this environment.").message);
        throw requestError;
      }
    },
    [projectId],
  );

  const addFlag = useCallback(
    async (payload) => {
      let created;
      try {
        created = await createFeatureFlag(projectId, payload);
        toast.success("Feature flag created with safe defaults in all environments.");
      } catch (requestError) {
        toast.error(extractApiError(requestError, "Unable to create feature flag.").message);
        throw requestError;
      }

      try {
        await refresh();
      } catch {
        if (created) {
          setFlags((current) => [created, ...current.filter((flag) => flag._id !== created._id)]);
        }
      }
    },
    [projectId, refresh],
  );

  const removeFlag = useCallback(
    async (flagId) => {
      try {
        await deleteFeatureFlag(projectId, flagId);
        setFlags((current) => current.filter((flag) => flag._id !== flagId));
        toast.success("Feature flag and all environment configurations deleted.");
      } catch (requestError) {
        toast.error(extractApiError(requestError, "Unable to delete feature flag.").message);
        throw requestError;
      }
    },
    [projectId],
  );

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
