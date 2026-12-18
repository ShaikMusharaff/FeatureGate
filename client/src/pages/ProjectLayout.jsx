import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, Outlet, useParams, useSearchParams } from "react-router-dom";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingSkeleton from "../components/common/LoadingSkeleton.jsx";
import { useProjectContext } from "../context/ProjectContext.jsx";
import { extractApiError } from "../lib/api.js";
import { fetchProject } from "../services/projectService.js";

const ENVIRONMENT_ORDER = ["development", "staging", "production"];

export default function ProjectLayout() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setActiveProject, clearActiveProject } = useProjectContext();
  const [project, setProject] = useState(null);
  const [environments, setEnvironments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState(null);
  const activeControllerRef = useRef(null);

  const loadProject = useCallback(
    async ({ reset = false, signal: externalSignal } = {}) => {
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

      if (reset) {
        setLoading(true);
        setProject(null);
        setEnvironments([]);
      }
      setError("");
      setErrorStatus(null);

      try {
        const nextProject = await fetchProject(projectId, controller.signal);
        if (controller.signal.aborted) return;
        setProject(nextProject);
        setEnvironments(nextProject.environments ?? []);
      } catch (requestError) {
        if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") {
          return;
        }
        if (controller.signal.aborted) return;
        const parsed = extractApiError(requestError, "Unable to load this project.");
        setErrorStatus(parsed.status);
        setError(
          parsed.status === 404
            ? "Project not found or you do not have access to it."
            : parsed.status === 400
              ? "Invalid project ID."
              : parsed.message,
        );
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
    void loadProject({ reset: true, signal: controller.signal });
    return () => {
      controller.abort();
    };
  }, [loadProject]);

  const orderedEnvironments = useMemo(
    () =>
      [...environments].sort(
        (a, b) => ENVIRONMENT_ORDER.indexOf(a.key) - ENVIRONMENT_ORDER.indexOf(b.key),
      ),
    [environments],
  );

  const requestedEnvironment = searchParams.get("environment");
  const selectedEnvironment = orderedEnvironments.some(
    ({ key }) => key === requestedEnvironment,
  )
    ? requestedEnvironment
    : orderedEnvironments[0]?.key ?? "";

  useEffect(() => {
    if (orderedEnvironments.length > 0 && selectedEnvironment !== requestedEnvironment) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set("environment", selectedEnvironment);
          return next;
        },
        { replace: true },
      );
    }
  }, [orderedEnvironments, requestedEnvironment, selectedEnvironment, setSearchParams]);

  useEffect(() => {
    if (project && String(project._id) === String(projectId)) {
      setActiveProject({
        project,
        environments: orderedEnvironments,
        selectedEnvironment,
      });
    } else {
      clearActiveProject();
    }
  }, [
    project,
    projectId,
    orderedEnvironments,
    selectedEnvironment,
    setActiveProject,
    clearActiveProject,
  ]);

  useEffect(() => () => clearActiveProject(), [clearActiveProject]);

  const reloadProject = useCallback(() => loadProject({ reset: false }), [loadProject]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton count={1} columns="grid" height="h-24" label="Loading project header" />
        <LoadingSkeleton count={4} columns="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" height="h-28" label="Loading project metrics" />
      </div>
    );
  }

  if (error || !project) {
    const isClientError = errorStatus === 404 || errorStatus === 400;
    return (
      <div className="mx-auto max-w-2xl py-6">
        <ErrorState
          title={error || "Project not found."}
          message={
            isClientError
              ? "Check the project link or return to your projects list."
              : "Check your connection or backend availability and try again."
          }
          onRetry={isClientError ? undefined : () => void loadProject({ reset: true })}
          action={
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to projects
            </Link>
          }
        />
      </div>
    );
  }

  const selected = orderedEnvironments.find(({ key }) => key === selectedEnvironment) ?? null;

  return (
    <Outlet
      context={{
        project,
        environments: orderedEnvironments,
        selectedEnvironment: selected,
        selectedEnvironmentKey: selectedEnvironment,
        reloadProject,
      }}
    />
  );
}
