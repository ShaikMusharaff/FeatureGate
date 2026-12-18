import {
  Flag,
  FlaskConical,
  FolderKanban,
  History,
  KeyRound,
  LayoutDashboard,
  Layers3,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, NavLink, useParams } from "react-router-dom";
import { useProjectContext } from "../../context/ProjectContext.jsx";

function navItemClass(isActive) {
  return `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
  }`;
}

export default function Sidebar({ open, onClose }) {
  const { projectId } = useParams();
  const { activeProject } = useProjectContext();
  const project = activeProject?.project;
  const envQuery = activeProject?.selectedEnvironment
    ? `?environment=${encodeURIComponent(activeProject.selectedEnvironment)}`
    : "";

  const showProjectNav = Boolean(projectId && project && String(project._id) === String(projectId));

  const projectLinks = showProjectNav
    ? [
        { to: `/projects/${projectId}${envQuery}`, label: "Project Overview", icon: Layers3, end: true },
        { to: `/projects/${projectId}/flags${envQuery}`, label: "Feature Flags", icon: Flag },
        { to: `/projects/${projectId}/api-keys${envQuery}`, label: "API Keys", icon: KeyRound },
        { to: `/projects/${projectId}/playground${envQuery}`, label: "Playground", icon: FlaskConical },
        { to: `/projects/${projectId}/audit-logs${envQuery}`, label: "Audit Logs", icon: History },
        { to: `/projects/${projectId}/settings${envQuery}`, label: "Settings", icon: Settings },
      ]
    : [];

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-950 lg:static lg:translate-x-0 lg:visible ${
          open ? "translate-x-0 visible" : "-translate-x-full invisible"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link to="/dashboard" onClick={onClose} className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                FeatureGate
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Release Platform
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Workspace
            </p>
            <nav className="mt-2 space-y-1">
              <NavLink
                to="/dashboard"
                onClick={onClose}
                className={({ isActive }) => navItemClass(isActive)}
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Overview
              </NavLink>
              <NavLink
                to="/projects"
                end={!showProjectNav}
                onClick={onClose}
                className={({ isActive }) => navItemClass(isActive && !showProjectNav)}
              >
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                Projects
              </NavLink>
            </nav>
          </div>

          {showProjectNav ? (
            <div>
              <div className="px-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Project
                </p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {project.name}
                </p>
                <code className="block truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {project.key}
                </code>
              </div>

              <nav className="mt-3 space-y-1" aria-label="Project navigation">
                {projectLinks.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={label}
                    to={to}
                    end={end}
                    onClick={onClose}
                    className={({ isActive }) => navItemClass(isActive)}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}
