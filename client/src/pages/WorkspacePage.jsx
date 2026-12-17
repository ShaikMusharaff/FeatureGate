import { useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Layers,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext.jsx";
import { extractApiError } from "../lib/api.js";

export default function WorkspacePage() {
  const { user, refreshUser, clearSession } = useAuth();
  const [verifying, setVerifying] = useState(false);

  async function handleVerifySession() {
    setVerifying(true);
    try {
      await refreshUser();
      toast.success("JWT session verified via /api/auth/me");
    } catch (error) {
      const parsed = extractApiError(error, "Session is no longer valid");
      toast.error(parsed.message);
      if (parsed.status === 401) {
        clearSession();
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Authenticated Session Active
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
            Developer Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Signed in as <span className="text-slate-200">{user?.email}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleVerifySession()}
          disabled={verifying}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${verifying ? "animate-spin" : ""}`} />
          {verifying ? "Verifying..." : "Verify Session"}
        </button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            Developer Profile
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="inline-flex items-center gap-2 text-slate-400">
                <UserIcon className="h-3.5 w-3.5" />
                Name
              </dt>
              <dd className="font-medium text-slate-100">{user?.name}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <dt className="inline-flex items-center gap-2 text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                Email
              </dt>
              <dd className="font-medium text-slate-100">{user?.email}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="inline-flex items-center gap-2 text-slate-400">
                <KeyRound className="h-3.5 w-3.5" />
                Developer ID
              </dt>
              <dd className="font-mono text-xs text-slate-300">{user?.id}</dd>
            </div>
          </dl>
        </article>

        <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Layers className="h-4 w-4 text-cyan-400" />
            Upcoming Phases
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Phase 2 authentication is complete. Project management, environment
            configuration, feature flag toggles, SDK API keys, and evaluation
            endpoints will be implemented in the next phases.
          </p>
        </article>
      </div>
    </section>
  );
}
