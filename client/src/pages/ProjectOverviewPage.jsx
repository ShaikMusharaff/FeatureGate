import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CircleSlash,
  Code2,
  Flag,
  FlaskConical,
  History,
  KeyRound,
  Settings,
  ToggleRight,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import CopyButton from "../components/common/CopyButton.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import EnvironmentSelector from "../components/common/EnvironmentSelector.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingSkeleton from "../components/common/LoadingSkeleton.jsx";
import PageHeader from "../components/common/PageHeader.jsx";
import StatCard from "../components/common/StatCard.jsx";
import { formatAuditActionLabel } from "../lib/auditLabels.js";
import { extractApiError } from "../lib/api.js";
import { fetchProjectAuditLogs } from "../services/auditService.js";
import { fetchEnvironmentApiKeys } from "../services/evaluationService.js";
import { fetchFeatureFlags } from "../services/featureFlagService.js";

export default function ProjectOverviewPage() {
  const { project, environments, selectedEnvironment, selectedEnvironmentKey } =
    useOutletContext();
  const [flags, setFlags] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const activeControllerRef = useRef(null);

  const envId = selectedEnvironment?._id;
  const envQuery = selectedEnvironmentKey
    ? `?environment=${encodeURIComponent(selectedEnvironmentKey)}`
    : "";

  const loadOverview = useCallback(
    async (externalSignal) => {
      if (!envId) return;
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

      setLoading(true);
      setError("");
      try {
        const [flagsData, keysData, auditData] = await Promise.all([
          fetchFeatureFlags(project._id, controller.signal),
          fetchEnvironmentApiKeys(project._id, envId, controller.signal),
          fetchProjectAuditLogs(project._id, { page: 1, limit: 5 }, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setFlags(flagsData);
        setApiKeys(keysData);
        setRecentLogs(auditData.logs ?? []);
      } catch (requestError) {
        if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setError(extractApiError(requestError, "Unable to load project overview.").message);
        }
      } finally {
        externalSignal?.removeEventListener("abort", onExternalAbort);
        if (activeControllerRef.current === controller && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [envId, project._id],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadOverview]);

  const { enabledCount, disabledCount } = useMemo(() => {
    if (!envId) return { enabledCount: 0, disabledCount: 0 };
    let enabled = 0;
    for (const flag of flags) {
      const cfg = flag.configurations?.find(
        ({ environmentId }) => String(environmentId) === String(envId),
      );
      if (cfg?.enabled) enabled += 1;
    }
    return { enabledCount: enabled, disabledCount: flags.length - enabled };
  }, [envId, flags]);

  const activeApiKeysCount = apiKeys.filter((key) => key.status === "active").length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Project Overview"
        title={project.name}
        description={project.description || "No project description provided."}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <Code2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <code className="font-mono text-slate-700 dark:text-slate-200">{project.key}</code>
              <CopyButton value={project.key} label="Copy project key" compact successMessage="Project key copied." />
            </div>
            <Link
              to={`/projects/${project._id}/settings${envQuery}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Settings
            </Link>
          </div>
        }
      />

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Active environment context
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Metrics below reflect{" "}
            <strong className="text-slate-800 dark:text-slate-200">
              {selectedEnvironment?.name}
            </strong>
            . Rollout percentages define deterministic eligibility thresholds, not live user traffic.
          </p>
        </div>
        <EnvironmentSelector
          environments={environments}
          selectedKey={selectedEnvironmentKey}
        />
      </section>

      {loading ? (
        <LoadingSkeleton count={4} columns="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" height="h-28" label="Loading project metrics" />
      ) : error ? (
        <ErrorState title="Could not load project metrics" message={error} onRetry={() => void loadOverview()} />
      ) : (
        <section aria-label="Project environment statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total feature flags"
            value={flags.length}
            scope="Project-wide"
            icon={Flag}
            tone="indigo"
          />
          <StatCard
            label="Enabled flags"
            value={enabledCount}
            scope={`In ${selectedEnvironment?.name}`}
            icon={ToggleRight}
            tone="success"
          />
          <StatCard
            label="Disabled flags"
            value={disabledCount}
            scope={`In ${selectedEnvironment?.name}`}
            icon={CircleSlash}
          />
          <StatCard
            label="Active API keys"
            value={activeApiKeysCount}
            scope={`In ${selectedEnvironment?.name}`}
            icon={KeyRound}
          />
        </section>
      )}

      <section aria-label="Quick navigation" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: "Feature Flags",
            desc: `Manage toggles and rollout thresholds for ${selectedEnvironment?.name}.`,
            to: `/projects/${project._id}/flags${envQuery}`,
            icon: Flag,
          },
          {
            title: "API Keys & Integration",
            desc: `Generate ${selectedEnvironment?.name} keys and copy Node.js integration snippets.`,
            to: `/projects/${project._id}/api-keys${envQuery}`,
            icon: KeyRound,
          },
          {
            title: "Evaluation Playground",
            desc: `Test deterministic user bucketing in ${selectedEnvironment?.name}.`,
            to: `/projects/${project._id}/playground${envQuery}`,
            icon: FlaskConical,
          },
        ].map(({ title, desc, to, icon: Icon }) => (
          <Link
            key={title}
            to={to}
            className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-indigo-500/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-300">Open →</span>
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">{desc}</p>
          </Link>
        ))}
      </section>

      <section aria-labelledby="project-recent-audit" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="project-recent-audit" className="text-lg font-semibold text-slate-900 dark:text-white">
            Recent project activity
          </h2>
          <Link
            to={`/projects/${project._id}/audit-logs${envQuery}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            Full audit log
          </Link>
        </div>

        {!loading && !error ? (
          recentLogs.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity recorded yet"
              description="Changes to feature flags, configurations, and API keys will appear here."
            />
          ) : (
            <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {formatAuditActionLabel(log)}
                      <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                        {log.resourceName}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {log.environmentName ?? "Project-wide"} · {log.actorName}
                    </p>
                  </div>
                  <time dateTime={log.createdAt} className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </section>
    </div>
  );
}
