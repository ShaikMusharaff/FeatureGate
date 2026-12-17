import { CalendarDays, ChevronRight, Code2, MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";

const environments = [
  { key: "development", label: "Development", color: "bg-cyan-400" },
  { key: "staging", label: "Staging", color: "bg-amber-400" },
  { key: "production", label: "Production", color: "bg-emerald-400" },
];

export default function ProjectCard({ project, onEdit, onDelete }) {
  const availableKeys = new Set((project.environments ?? []).map(({ key }) => key));

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-indigo-300">
            <Code2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">{project.name}</h2>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-400">{project.key}</p>
          </div>
        </div>
        <details className="relative">
          <summary
            aria-label={`Actions for ${project.name}`}
            className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <MoreHorizontal className="h-5 w-5" />
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl">
            <button type="button" onClick={onEdit} className="w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800">Edit project</button>
            <button type="button" onClick={onDelete} className="w-full rounded px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10">Delete project</button>
          </div>
        </details>
      </div>

      <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-slate-400">
        {project.description || "No description provided."}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {environments.map((environment) => (
          <span
            key={environment.key}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
              availableKeys.has(environment.key)
                ? "border-slate-700 bg-slate-950 text-slate-300"
                : "border-slate-800 bg-slate-950/50 text-slate-600"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${availableKeys.has(environment.key) ? environment.color : "bg-slate-700"}`} />
            {environment.label}
          </span>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" />
          {new Date(project.createdAt).toLocaleDateString()}
        </span>
        <Link to={`/projects/${project._id}`} className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200">
          Open project <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
