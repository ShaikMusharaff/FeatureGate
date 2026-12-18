import { useCallback, useEffect, useState } from "react";
import { FlaskConical, Loader2, Play, ServerCrash } from "lucide-react";
import { extractApiError } from "../../lib/api.js";
import { fetchFeatureFlags } from "../../services/featureFlagService.js";
import { evaluateInPlayground } from "../../services/evaluationService.js";

const REASON_TEXT = {
  FLAG_NOT_FOUND: "The flag does not exist in this project.",
  CONFIGURATION_NOT_FOUND: "This flag has no configuration for this environment.",
  FLAG_DISABLED: "The flag is disabled in this environment.",
  ZERO_ROLLOUT: "The flag is enabled, but its rollout is set to 0%.",
  FULL_ROLLOUT: "The flag is enabled for 100% of eligible users.",
  INCLUDED_IN_ROLLOUT: "The user's deterministic bucket is below the rollout threshold.",
  EXCLUDED_FROM_ROLLOUT: "The user's deterministic bucket is at or above the rollout threshold.",
};

export default function EvaluationPlayground({ projectId, environment }) {
  const [flags, setFlags] = useState([]);
  const [flagsLoading, setFlagsLoading] = useState(true);
  const [flagsError, setFlagsError] = useState("");
  const [flagKey, setFlagKey] = useState("");
  const [userId, setUserId] = useState("");
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadFlags = useCallback(async () => {
    setFlagsLoading(true);
    setFlagsError("");
    try {
      const data = await fetchFeatureFlags(projectId);
      setFlags(data);
      setFlagKey((current) => data.some((flag) => flag.key === current) ? current : data[0]?.key ?? "");
    } catch (requestError) {
      setFlagsError(extractApiError(requestError, "Unable to load feature flags.").message);
    } finally {
      setFlagsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadFlags();
  }, [loadFlags]);

  async function evaluate(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    if (!flagKey || !userId.trim() || userId !== userId.trim() || userId.length > 128) {
      setError("Choose a flag and enter a user ID with no leading/trailing whitespace (maximum 128 characters).");
      return;
    }
    setSubmitting(true);
    try {
      setResult(await evaluateInPlayground(projectId, environment._id, { flagKey, userId }));
    } catch (requestError) {
      setError(extractApiError(requestError, "Evaluation request failed.").message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-indigo-300"><FlaskConical className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-wide">Developer tool</span></div>
      <h2 className="mt-2 text-xl font-semibold text-white">Evaluation Playground</h2>
      <p className="mt-1 text-sm text-slate-400">Test a user against the same backend evaluator used by application API requests.</p>

      {flagsError ? (
        <div role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
          <p className="text-sm text-slate-300">{flagsError}</p>
          <button type="button" onClick={() => void loadFlags()} className="mt-2 text-sm text-indigo-300">Try again</button>
        </div>
      ) : flagsLoading ? (
        <div className="mt-5 h-32 animate-pulse rounded-lg border border-slate-800 bg-slate-950/60" aria-label="Loading playground flags" />
      ) : flags.length === 0 ? (
        <p className="mt-5 rounded-lg border border-dashed border-slate-700 p-5 text-sm text-slate-400">Create a feature flag before running an evaluation.</p>
      ) : (
        <>
          <form onSubmit={evaluate} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label htmlFor="playground-flag" className="block text-xs font-medium text-slate-300">Feature flag</label>
              <select id="playground-flag" value={flagKey} onChange={(event) => { setFlagKey(event.target.value); setResult(null); }} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none">
                {flags.map((flag) => <option key={flag._id} value={flag.key}>{flag.name} ({flag.key})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="playground-user-id" className="block text-xs font-medium text-slate-300">External user ID</label>
              <input id="playground-user-id" maxLength={128} value={userId} onChange={(event) => setUserId(event.target.value)} placeholder="jobnest-user-123" className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-600 focus:border-indigo-500 focus:outline-none" />
            </div>
            <button type="submit" disabled={submitting || flagsLoading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Evaluate
            </button>
          </form>

          {error && (
            <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <ServerCrash className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {result && (
            <div className={`mt-5 rounded-xl border p-5 ${result.enabled ? "border-emerald-500/30 bg-emerald-500/5" : "border-slate-700 bg-slate-950/60"}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Decision for {result.flagKey} in {environment.name}</p>
                  <p className={`mt-1 text-2xl font-semibold ${result.enabled ? "text-emerald-300" : "text-slate-200"}`}>{result.enabled ? "Enabled" : "Disabled"}</p>
                </div>
                {result.bucket !== null && <div className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right"><p className="text-[10px] uppercase tracking-wide text-slate-500">User bucket</p><p className="font-mono text-lg text-white">{result.bucket}</p></div>}
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-slate-500">Environment</dt><dd className="mt-1 text-slate-200">{environment.name}</dd></div>
                <div><dt className="text-xs text-slate-500">Configured enabled</dt><dd className="mt-1 text-slate-200">{result.configuredEnabled ? "Yes" : "No"}</dd></div>
                <div><dt className="text-xs text-slate-500">Configured rollout</dt><dd className="mt-1 text-slate-200">{result.rolloutPercentage}%</dd></div>
              </dl>
              <p className="mt-4 border-t border-slate-800 pt-3 text-sm text-slate-300">
                <span className="font-medium">Reason:</span> {REASON_TEXT[result.reason] ?? result.reason}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
