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
      const message =
        error?.message || "Unable to reach the FeatureGate API server";
      setErrorMessage(message);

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
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            Phase 2 · Developer Authentication Ready
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Safer releases, one flag at a time.
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-300">
            FeatureGate provides authenticated developer access and real-time
            service telemetry. Sign in or create a developer account to verify
            your protected workspace session.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/workspace"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-cyan-400"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition hover:bg-cyan-400"
                >
                  Create Developer Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  Sign In
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadHealth(true)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-sm font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              {loading ? "Checking..." : "Refresh Status"}
            </button>
          </div>
        </div>
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-300">
              <Server className="h-4 w-4 text-cyan-400" />
              Backend API
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                <Activity className="h-3.5 w-3.5" />
                Checking
              </span>
            ) : apiReachable ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Reachable (HTTP {health.httpStatus})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unreachable
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Endpoint:{" "}
            <code className="rounded bg-slate-950 px-1.5 py-0.5 text-slate-200">
              {apiBaseUrl}/health
            </code>
          </p>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-300">
              <Database className="h-4 w-4 text-cyan-400" />
              MongoDB Database
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                <Activity className="h-3.5 w-3.5" />
                Checking
              </span>
            ) : dbConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                {apiReachable ? "Disconnected" : "Unknown"}
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            {health?.timestamp
              ? `Last checked: ${new Date(health.timestamp).toLocaleString()}`
              : errorMessage || "Waiting for health response"}
          </p>
        </article>
      </section>
    </section>
  );
}
