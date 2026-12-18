import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Code2, History, Loader2, ServerCrash } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ProjectDialog from "../components/projects/ProjectDialog.jsx";
import EnvironmentSelector from "../components/projects/EnvironmentSelector.jsx";
import FeatureFlagDashboard from "../components/flags/FeatureFlagDashboard.jsx";
import ApiKeysPanel from "../components/evaluation/ApiKeysPanel.jsx";
import EvaluationPlayground from "../components/evaluation/EvaluationPlayground.jsx";
import IntegrationGuide from "../components/evaluation/IntegrationGuide.jsx";
import AuditHistory from "../components/audit/AuditHistory.jsx";
import { extractApiError } from "../lib/api.js";
import { fetchProject } from "../services/projectService.js";

const ENVIRONMENT_ORDER = ["development", "staging", "production"];

export default function ProjectDetailsPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [project, setProject] = useState(null);
  const [environments, setEnvironments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const navigate = useNavigate();

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const nextProject = await fetchProject(projectId);
      setProject(nextProject);
      setEnvironments(nextProject.environments ?? []);
    } catch (requestError) {
      const parsed = extractApiError(requestError, "Unable to load this project.");
      setError(parsed.status === 404 ? "Project not found." : parsed.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  const orderedEnvironments = useMemo(
    () => [...environments].sort((a, b) => ENVIRONMENT_ORDER.indexOf(a.key) - ENVIRONMENT_ORDER.indexOf(b.key)),
    [environments],
  );
  const requestedEnvironment = searchParams.get("environment");
  const selectedEnvironment = orderedEnvironments.some(({ key }) => key === requestedEnvironment)
    ? requestedEnvironment
    : orderedEnvironments[0]?.key ?? "";

  useEffect(() => {
    if (orderedEnvironments.length > 0 && selectedEnvironment !== requestedEnvironment) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.set("environment", selectedEnvironment);
        return next;
      }, { replace: true });
    }
  }, [orderedEnvironments, requestedEnvironment, selectedEnvironment, setSearchParams]);

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-slate-400"><Loader2 className="h-5 w-5 animate-spin text-indigo-300" /> Loading project...</div>;
  }

  if (error || !project) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-12">
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-6">
          <ServerCrash className="h-5 w-5 text-rose-300" />
          <h1 className="mt-3 text-lg font-semibold text-white">{error || "Project not found."}</h1>
          {error !== "Project not found." && <button type="button" onClick={() => void loadProject()} className="mt-4 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">Try again</button>}
          <Link to="/projects" className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-300 hover:text-indigo-200"><ArrowLeft className="h-4 w-4" /> Back to projects</Link>
        </div>
      </section>
    );
  }

  const selected = orderedEnvironments.find(({ key }) => key === selectedEnvironment);
  const activeTab = searchParams.get("view") === "activity" ? "activity" : "overview";

  function showActivity(resourceId = "") {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("view", "activity");
      if (resourceId) next.set("resourceId", String(resourceId));
      else next.delete("resourceId");
      return next;
    });
  }

  function showOverview() {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("view");
      next.delete("resourceId");
      return next;
    });
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-6 sm:py-12">
      <Link to="/projects" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> All projects</Link>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-indigo-300"><Code2 className="h-6 w-6" /></div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">Project</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-white">{project.name}</h1>
            <code className="mt-2 inline-block rounded bg-slate-900 px-2 py-1 font-mono text-xs text-slate-300">{project.key}</code>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setDialog("edit")} className="rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800">Edit</button>
          <button type="button" onClick={() => setDialog("delete")} className="rounded-lg border border-rose-500/40 px-3.5 py-2 text-sm font-medium text-rose-200 hover:bg-rose-500/10">Delete</button>
        </div>
      </div>

      <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-400">{project.description || "No description provided."}</p>
      <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" /> Created {new Date(project.createdAt).toLocaleDateString()}</p>

      <nav aria-label="Project sections" className="mt-7 flex gap-2 border-b border-slate-800">
        <button type="button" aria-current={activeTab === "overview" ? "page" : undefined} onClick={showOverview} className={`border-b-2 px-3 py-2 text-sm font-medium ${activeTab === "overview" ? "border-indigo-400 text-white" : "border-transparent text-slate-400 hover:text-white"}`}>Overview</button>
        <button type="button" aria-current={activeTab === "activity" ? "page" : undefined} onClick={() => showActivity()} className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium ${activeTab === "activity" ? "border-indigo-400 text-white" : "border-transparent text-slate-400 hover:text-white"}`}>
          <History className="h-4 w-4" /> Activity history
        </button>
      </nav>

      {activeTab === "activity" && (
        <AuditHistory
          key={`${projectId}-${searchParams.get("resourceId") ?? ""}`}
          projectId={projectId}
          environments={orderedEnvironments}
          resourceId={searchParams.get("resourceId") ?? ""}
          onClearResourceFilter={showActivity}
        />
      )}

      {activeTab === "overview" && (
      <>
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <h2 className="text-lg font-semibold text-white">Environment</h2>
              <p className="mt-1 text-sm text-slate-400">Each environment will have independent feature configurations.</p>
            </div>
            {environments.length > 0 && <EnvironmentSelector environments={environments} selectedKey={selectedEnvironment} />}
          </div>
        </div>

        <aside className="h-fit rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-sm font-semibold text-white">Project details</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Project key</dt>
              <dd className="mt-1 break-all font-mono text-slate-200">{project.key}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Environments</dt>
              <dd className="mt-1 text-slate-200">{environments.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Selected environment</dt>
              <dd className="mt-1 inline-flex items-center gap-2 text-slate-200"><span className="h-2 w-2 rounded-full bg-indigo-400" />{selected?.name ?? "Unavailable"}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {selected && (
        <>
          <FeatureFlagDashboard
            projectId={projectId}
            environment={selected}
            onViewHistory={(flag) => showActivity(flag._id)}
          />
          <ApiKeysPanel key={selected._id} projectId={projectId} environment={selected} />
          <EvaluationPlayground key={selected._id} projectId={projectId} environment={selected} />
          <IntegrationGuide />
        </>
      )}
      </>
      )}

      {dialog && (
        <ProjectDialog
          mode={dialog}
          project={project}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            await loadProject();
          }}
          onDeleted={async () => {
            navigate("/projects", { replace: true });
          }}
        />
      )}
    </section>
  );
}
