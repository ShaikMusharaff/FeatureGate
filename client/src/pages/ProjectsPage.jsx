import { useMemo, useState } from "react";
import { FolderKanban, Loader2, Plus, Search, ServerCrash } from "lucide-react";
import { useNavigate } from "react-router-dom";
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
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-sm font-medium text-indigo-300">Release management</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Your Projects</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
            Manage the applications and environments where your feature releases live.
          </p>
        </div>
        <button type="button" onClick={() => openDialog("create")} className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:ring-offset-2 focus:ring-offset-slate-950">
          <Plus className="h-4 w-4" /> Create project
        </button>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <div className="min-w-[220px] flex-1 sm:max-w-sm">
          <label htmlFor="project-search" className="sr-only">Search projects</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input id="project-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects..." className="w-full rounded-lg border border-slate-800 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-sm text-slate-300">
          <FolderKanban className="h-4 w-4 text-indigo-300" />
          <span><strong className="text-white">{projects.length}</strong> {projects.length === 1 ? "project" : "projects"}</span>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading projects">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-xl border border-slate-800 bg-slate-900/70" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/5 p-6">
          <ServerCrash className="h-5 w-5 text-rose-300" />
          <p className="mt-3 font-medium text-white">Could not load projects</p>
          <p className="mt-1 text-sm text-slate-400">{error}</p>
          <button type="button" onClick={() => void refresh()} className="mt-4 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">Try again</button>
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-8 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-indigo-300">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">No projects yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Create your first project to start managing feature releases.</p>
          <button type="button" onClick={() => openDialog("create")} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400">
            <Plus className="h-4 w-4" /> Create your first project
          </button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/50 px-6 py-12 text-center text-sm text-slate-400">
          No projects match “{query}”.
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

      {dialog && (
        <ProjectDialog
          mode={dialog}
          project={activeProject}
          onClose={() => setDialog(null)}
          onSaved={refresh}
          onDeleted={async () => {
            await refresh();
            if (window.location.pathname === `/projects/${activeProject?._id}`) {
              navigate("/projects");
            }
          }}
        />
      )}
      {loading && <Loader2 className="sr-only" aria-hidden="true" />}
    </section>
  );
}
