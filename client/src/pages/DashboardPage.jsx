import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ChevronRight,
  Flag,
  FolderKanban,
  KeyRound,
  Plus,
  ToggleRight,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingSkeleton from "../components/common/LoadingSkeleton.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import StatCard from "../components/common/StatCard.jsx";
import ProjectCard from "../components/projects/ProjectCard.jsx";
import ProjectDialog from "../components/projects/ProjectDialog.jsx";
import { formatAuditActionLabel } from "../lib/auditLabels.js";
import { extractApiError } from "../lib/api.js";
import { fetchDashboardSummary } from "../services/dashboardService.js";

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const navigate = useNavigate();
  const controllerRef = useRef(null);

  const loadSummary = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError("");
    try {
      const nextSummary = await fetchDashboardSummary(controller.signal);
      if (!controller.signal.aborted) {
        setSummary(nextSummary);
      }
    } catch (requestError) {
      if (requestError?.name !== "CanceledError" && requestError?.name !== "AbortError") {
        setError(extractApiError(requestError, "Unable to load workspace summary.").message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadSummary();
    return () => {
      controllerRef.current?.abort();
    };
  }, [loadSummary]);

  function openDialog(mode, project = null) {
    setActiveProject(project);
    setDialog(mode);
  }

  const stats = summary?.stats ?? {
    totalProjects: 0,
    totalFlags: 0,
    enabledConfigurations: 0,
    activeApiKeys: 0,
  };
  const projects = summary?.projects ?? [];
  const recentLogs = summary?.recentLogs ?? [];
  const projectNameById = new Map(projects.map((p) => [String(p._id), p.name]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Workspace"
        title="Overview"
        description="Monitor projects, feature flags, enabled environment configurations, and recent changes across your workspace."
        actions={
          <>
            <Link
              to="/projects"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              All projects
            </Link>
            <button
              type="button"
              onClick={() => openDialog("create")}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create project
            </button>
          </>
        }
      />

      {loading ? (
        <>
          <LoadingSkeleton count={4} columns="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" height="h-28" label="Loading workspace metrics" />
          <LoadingSkeleton count={3} height="h-52" label="Loading projects" />
        </>
      ) : error ? (
        <ErrorState title="Could not load workspace overview" message={error} onRetry={() => void loadSummary()} />
      ) : (
        <>
          <section aria-label="Workspace statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total projects"
              value={stats.totalProjects}
              scope="Workspace-wide"
              icon={FolderKanban}
              tone="indigo"
            />
            <StatCard
              label="Total feature flags"
              value={stats.totalFlags}
              scope="Across all projects"
              icon={Flag}
            />
            <StatCard
              label="Enabled configurations"
              value={stats.enabledConfigurations}
              scope="Environment states enabled"
              icon={ToggleRight}
              tone="success"
            />
            <StatCard
              label="Active API keys"
              value={stats.activeApiKeys}
              scope="Unrevoked environment keys"
              icon={KeyRound}
            />
          </section>

          <section aria-labelledby="recent-projects-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="recent-projects-heading" className="text-lg font-semibold text-slate-900 dark:text-white">
                Recent projects
              </h2>
              {projects.length > 0 ? (
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
                >
                  View all
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            {projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Create your first project to generate Development, Staging, and Production environments and start managing feature flags."
                action={
                  <button
                    type="button"
                    onClick={() => openDialog("create")}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create your first project
                  </button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {projects.slice(0, 6).map((project) => (
                  <ProjectCard
                    key={project._id}
                    project={project}
                    onEdit={() => openDialog("edit", project)}
                    onDelete={() => openDialog("delete", project)}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="recent-activity-heading" className="space-y-4">
            <h2 id="recent-activity-heading" className="text-lg font-semibold text-slate-900 dark:text-white">
              Recent workspace activity
            </h2>

            {recentLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No activity recorded yet"
                description="Project, feature flag, and API key management events will appear here."
              />
            ) : (
              <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/70">
                {recentLogs.map((log) => (
                  <li key={log.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {formatAuditActionLabel(log)}
                        <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                          {log.resourceName}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {projectNameById.get(log.projectId) ?? "Project"} ·{" "}
                        {log.environmentName ?? "Project-wide"} · {log.actorName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <time dateTime={log.createdAt} className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </time>
                      <Link
                        to={`/projects/${log.projectId}/audit-logs`}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300"
                      >
                        Inspect
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      {dialog ? (
        <ProjectDialog
          mode={dialog}
          project={activeProject}
          onClose={() => setDialog(null)}
          onSaved={loadSummary}
          onDeleted={loadSummary}
        />
      ) : null}
    </div>
  );
}
