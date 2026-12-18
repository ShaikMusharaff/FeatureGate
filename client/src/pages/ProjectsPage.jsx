import { useMemo, useState } from "react";
import { FolderKanban, Plus, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingSkeleton from "../components/common/LoadingSkeleton.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import ProjectCard from "../components/projects/ProjectCard.jsx";
import ProjectDialog from "../components/projects/ProjectDialog.jsx";
import { useProjects } from "../hooks/useProjects.js";

export default function ProjectsPage() {
  const { projects, loading, error, refresh } = useProjects();
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const navigate = useNavigate();

  const filteredProjects = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return projects;
    return projects.filter((project) =>
      `${project.name} ${project.key} ${project.description ?? ""}`.toLowerCase().includes(search),
    );
  }, [projects, query]);

  function openDialog(mode, project = null) {
    setActiveProject(project);
    setDialog(mode);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Release management"
        title="Projects"
        description="Manage the applications and environments where your feature releases live."
        actions={
          <button
            type="button"
            onClick={() => openDialog("create")}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Create project
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-[220px] flex-1 sm:max-w-sm">
          <label htmlFor="project-search" className="sr-only">
            Search projects
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="project-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects by name or key..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <FolderKanban className="h-4 w-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
          <span>
            <strong className="text-slate-900 dark:text-white">{projects.length}</strong>{" "}
            {projects.length === 1 ? "project" : "projects"}
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={3} height="h-56" label="Loading projects" />
      ) : error ? (
        <ErrorState title="Could not load projects" message={error} onRetry={() => void refresh()} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to start managing feature releases."
          action={
            <button
              type="button"
              onClick={() => openDialog("create")}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Create your first project
            </button>
          }
        />
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          No projects match “{query}”.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              onEdit={() => openDialog("edit", project)}
              onDelete={() => openDialog("delete", project)}
            />
          ))}
        </div>
      )}

      {dialog ? (
        <ProjectDialog
          mode={dialog}
          project={activeProject}
          onClose={() => setDialog(null)}
          onSaved={refresh}
          onDeleted={async () => {
            await refresh();
            if (activeProject?._id && window.location.pathname.startsWith(`/projects/${activeProject._id}`)) {
              navigate("/projects");
            }
          }}
        />
      ) : null}
    </div>
  );
}
