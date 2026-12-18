import { useState } from "react";
import { LogOut, Menu, Moon, Sun, User as UserIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext.jsx";
import { useProjectContext } from "../../context/ProjectContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import EnvironmentSelector from "../common/EnvironmentSelector.jsx";
import Breadcrumbs from "./Breadcrumbs.jsx";

export default function Header({ onOpenSidebar }) {
  const { user, logout } = useAuth();
  const { activeProject } = useProjectContext();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const environments = activeProject?.environments ?? [];
  const selectedEnvironment = activeProject?.selectedEnvironment ?? "";

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      toast.success("Signed out");
      navigate("/login", { replace: true });
    } catch {
      toast.error("Unable to end your session. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Breadcrumbs />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {environments.length > 0 && selectedEnvironment ? (
            <EnvironmentSelector
              environments={environments}
              selectedKey={selectedEnvironment}
              compact
            />
          ) : null}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Switch to light theme" : "Switch to dark theme"}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <UserIcon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="max-w-32 truncate font-medium">{user?.name}</span>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
