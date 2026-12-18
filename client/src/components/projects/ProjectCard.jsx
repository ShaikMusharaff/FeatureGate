import { CalendarDays, ChevronRight, Code2, Flag, Pencil, Settings, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

const environments = [
  { key: "development", label: "Development", color: "bg-cyan-500 dark:bg-cyan-400" },
  { key: "staging", label: "Staging", color: "bg-amber-500 dark:bg-amber-400" },
  { key: "production", label: "Production", color: "bg-emerald-500 dark:bg-emerald-400" },
];

export default function ProjectCard({ project, onEdit, onDelete }) {
  const availableKeys = new Set((project.environments ?? []).map(({ key }) => key));

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-indigo-300">
              <Code2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                {project.name}
              </h2>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                {project.key}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${project.name}`}
              title="Edit project"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              to={`/projects/${project._id}/settings`}
              aria-label={`Settings for ${project.name}`}
              title="Project settings"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${project.name}`}
              title="Delete project"
              className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600 dark:text-slate-400">
          {project.description || "No description provided."}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {environments.map((environment) => {
            const active = availableKeys.has(environment.key);
            return (
              <span
                key={environment.key}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  active
                    ? "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    : "border-slate-200 bg-slate-50/50 text-slate-400 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-600"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? environment.color : "bg-slate-300 dark:bg-slate-700"
                  }`}
                />
                {environment.label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {new Date(project.createdAt).toLocaleDateString()}
          </span>
          {typeof project.flagCount === "number" ? (
            <span className="inline-flex items-center gap-1">
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              {project.flagCount} {project.flagCount === 1 ? "flag" : "flags"}
            </span>
          ) : null}
        </div>
        <Link
          to={`/projects/${project._id}`}
          className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
        >
          Open <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
