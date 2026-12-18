import { ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useProjectContext } from "../../context/ProjectContext.jsx";

const PROJECT_SECTIONS = {
  flags: "Feature Flags",
  "api-keys": "API Keys",
  playground: "Playground",
  "audit-logs": "Audit Logs",
  settings: "Settings",
};

export default function Breadcrumbs() {
  const location = useLocation();
  const { activeProject } = useProjectContext();
  const segments = location.pathname.split("/").filter(Boolean);

  const crumbs = [{ label: "Workspace", to: "/dashboard" }];

  if (segments[0] === "dashboard") {
    crumbs.push({ label: "Overview", to: null });
  } else if (segments[0] === "projects") {
    crumbs.push({
      label: "Projects",
      to: segments.length > 1 ? "/projects" : null,
    });

    if (segments[1]) {
      const projectId = segments[1];
      const projectLabel = activeProject?.project?.name ?? "Project";
      const envParam = activeProject?.selectedEnvironment
        ? `?environment=${encodeURIComponent(activeProject.selectedEnvironment)}`
        : "";
      const section = segments[2];

      crumbs.push({
        label: projectLabel,
        to: section ? `/projects/${projectId}${envParam}` : null,
      });

      if (section) {
        crumbs.push({
          label: PROJECT_SECTIONS[section] ?? section,
          to: null,
        });
      }
    }
  }

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;
        return (
          <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
            {index > 0 ? (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" aria-hidden="true" />
            ) : null}
            {crumb.to && !isLast ? (
              <Link
                to={crumb.to}
                className="truncate text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="truncate font-medium text-slate-900 dark:text-white">
                {crumb.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
