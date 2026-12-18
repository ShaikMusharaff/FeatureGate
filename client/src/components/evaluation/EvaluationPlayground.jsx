import { useCallback, useEffect, useRef, useState } from "react";
import { Info, Loader2, Play, ServerCrash } from "lucide-react";
import { extractApiError } from "../../lib/api.js";
import { evaluateInPlayground } from "../../services/evaluationService.js";
import { fetchFeatureFlags } from "../../services/featureFlagService.js";
import EnvironmentSelector from "../common/EnvironmentSelector.jsx";
import ErrorState from "../common/ErrorState.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";
import PageHeader from "../common/PageHeader.jsx";
import StatusBadge from "../common/StatusBadge.jsx";

const REASON_TEXT = {
  FLAG_NOT_FOUND: "The flag does not exist in this project.",
  CONFIGURATION_NOT_FOUND: "This flag has no configuration for this environment.",
  FLAG_DISABLED: "The flag is disabled in this environment.",
  ZERO_ROLLOUT: "The flag is enabled, but its rollout is set to 0%.",
  FULL_ROLLOUT: "The flag is enabled for 100% of eligible users.",
  INCLUDED_IN_ROLLOUT: "The user's deterministic bucket is below the rollout threshold.",
  EXCLUDED_FROM_ROLLOUT: "The user's deterministic bucket is at or above the rollout threshold.",
};

function bucketExplanation(result) {
  if (result.bucket === null || result.bucket === undefined) {
    return REASON_TEXT[result.reason] ?? result.reason;
  }
  const included = result.bucket < result.rolloutPercentage;
  return `User belongs to bucket ${result.bucket}. The configured rollout is ${result.rolloutPercentage}%, so this user is ${included ? "included" : "excluded"}.`;
}

export default function EvaluationPlayground({ projectId, environment, environments = [] }) {
  const [flags, setFlags] = useState([]);
  const [flagsLoading, setFlagsLoading] = useState(true);
  const [flagsError, setFlagsError] = useState("");
  const [flagKey, setFlagKey] = useState("");
  const [userId, setUserId] = useState("");
  const [result, setResult] = useState(null);
  const [evaluatedUserId, setEvaluatedUserId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const flagsControllerRef = useRef(null);

  const loadFlags = useCallback(async (externalSignal) => {
    flagsControllerRef.current?.abort();
    const controller = new AbortController();
    flagsControllerRef.current = controller;

    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

    setFlagsLoading(true);
    setFlagsError("");
    try {
      const data = await fetchFeatureFlags(projectId, controller.signal);
      if (controller.signal.aborted) return;
      setFlags(data);
      setFlagKey((current) => (data.some((flag) => flag.key === current) ? current : data[0]?.key ?? ""));
    } catch (requestError) {
      if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") {
        return;
      }
      if (!controller.signal.aborted) {
        setFlagsError(extractApiError(requestError, "Unable to load feature flags.").message);
      }
    } finally {
      externalSignal?.removeEventListener("abort", onExternalAbort);
      if (flagsControllerRef.current === controller && !controller.signal.aborted) {
        setFlagsLoading(false);
      }
    }
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadFlags(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadFlags]);

  useEffect(() => {
    setResult(null);
    setError("");
    setEvaluatedUserId("");
  }, [environment._id, projectId]);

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
      const evaluation = await evaluateInPlayground(projectId, environment._id, { flagKey, userId });
      setResult(evaluation);
      setEvaluatedUserId(userId);
    } catch (requestError) {
      setError(extractApiError(requestError, "Evaluation request failed.").message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Developer Tool"
        title="Evaluation Playground"
        description="Test a dummy user against the authenticated backend evaluator without exposing any environment API keys to the browser."
        actions={
          environments.length > 0 ? (
            <EnvironmentSelector environments={environments} selectedKey={environment.key} />
          ) : null
        }
      />

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/60">
        {flagsError ? (
          <ErrorState title="Could not load feature flags" message={flagsError} onRetry={() => void loadFlags()} />
        ) : flagsLoading ? (
          <LoadingSkeleton count={1} columns="grid" height="h-32" label="Loading playground flags" />
        ) : flags.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
            Create a feature flag before running an evaluation.
          </p>
        ) : (
          <>
            <form onSubmit={evaluate} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="playground-flag" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Feature flag
                </label>
                <select
                  id="playground-flag"
                  value={flagKey}
                  disabled={submitting}
                  onChange={(event) => {
                    setFlagKey(event.target.value);
                    setResult(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {flags.map((flag) => (
                    <option key={flag._id} value={flag.key}>
                      {flag.name} ({flag.key})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="playground-user-id" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dummy user ID
                </label>
                <input
                  id="playground-user-id"
                  maxLength={128}
                  value={userId}
                  disabled={submitting}
                  onChange={(event) => setUserId(event.target.value)}
                  placeholder="jobnest-user-123"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder-slate-600"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || flagsLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                Evaluate
              </button>
            </form>

            {error ? (
              <div
                role="alert"
                className="mt-4 flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              >
                <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            ) : null}

            {result ? (
              <div
                className={`mt-6 rounded-xl border p-5 ${
                  result.enabled
                    ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/5"
                    : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Decision for <code className="font-mono">{result.flagKey}</code> · user{" "}
                      <code className="font-mono">{evaluatedUserId}</code> · {environment.name}
                    </p>
                    <div className="mt-2 flex items-center gap-2.5">
                      <StatusBadge
                        tone={result.enabled ? "enabled" : "disabled"}
                        label={result.enabled ? "Enabled" : "Disabled"}
                      />
                      <code className="text-xs text-slate-600 dark:text-slate-400">{result.reason}</code>
                    </div>
                  </div>
                  {result.bucket !== null && result.bucket !== undefined ? (
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-right dark:border-slate-700 dark:bg-slate-950">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        User bucket
                      </p>
                      <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">
                        {result.bucket}
                      </p>
                    </div>
                  ) : null}
                </div>

                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-slate-500">Environment</dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-200">{environment.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Configured status</dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-200">
                      {result.configuredEnabled ? "Enabled" : "Disabled"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Configured rollout</dt>
                    <dd className="mt-1 font-medium text-slate-900 dark:text-slate-200">{result.rolloutPercentage}%</dd>
                  </div>
                </dl>

                <p className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  {bucketExplanation(result)}
                </p>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Info className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          How deterministic bucketing works
        </div>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-5 text-slate-600 dark:text-slate-400">
          <li>The same project, feature flag key, and external user ID always hash to the same bucket (0–99).</li>
          <li>Increasing rollout percentage keeps previously eligible users included when the flag stays enabled.</li>
          <li>Development, Staging, and Production maintain independent enabled and rollout configurations.</li>
          <li>Disabled flags always evaluate to false regardless of configured rollout percentage.</li>
        </ul>
      </section>
    </div>
  );
}
