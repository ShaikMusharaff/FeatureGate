import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext.jsx";
import { apiBaseUrl, fetchHealthStatus } from "../lib/api.js";

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadHealth = useCallback(async (showToast = false) => {
    setLoading(true);
    setErrorMessage("");

    try {
      const data = await fetchHealthStatus();
      setHealth(data);

      if (showToast) {
        if (data.status === "ok" && data.database === "connected") {
          toast.success("API and MongoDB are healthy");
        } else {
          toast.warning("API is reachable, but MongoDB is disconnected");
        }
      }
    } catch (error) {
      setHealth(null);
      setErrorMessage(error?.message || "Unable to reach the FeatureGate API server");

      if (showToast) {
        toast.error("Backend API is unreachable");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth(false);
  }, [loadHealth]);

  const apiReachable = Boolean(health?.reachable);
  const dbConnected = health?.database === "connected";

  return (
    <section className="mx-auto max-w-5xl px-6 py-14">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
          Dynamic Feature Flag &amp; Release Management
        </span>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Safer releases, one flag at a time.
        </h1>
        <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">
          Control environment rollouts, test deterministic user bucketing, manage scoped API keys,
          and inspect transactional audit history from a single developer dashboard.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                Create Developer Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Sign In
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => void loadHealth(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Checking..." : "Refresh Status"}
          </button>
        </div>
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              <Server className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Backend API
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Activity className="h-3.5 w-3.5" />
                Checking
              </span>
            ) : apiReachable ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Reachable (HTTP {health.httpStatus})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unreachable
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Endpoint:{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {apiBaseUrl}/health
            </code>
          </p>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              <Database className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              MongoDB Database
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Activity className="h-3.5 w-3.5" />
                Checking
              </span>
            ) : dbConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                {apiReachable ? "Disconnected" : "Unknown"}
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {health?.timestamp
              ? `Last checked: ${new Date(health.timestamp).toLocaleString()}`
              : errorMessage || "Waiting for health response"}
          </p>
        </article>
      </section>
    </section>
  );
}
