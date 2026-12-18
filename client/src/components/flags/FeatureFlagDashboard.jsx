import { useMemo, useState } from "react";
import { Flag, Plus, Search } from "lucide-react";
import { useFeatureFlags } from "../../hooks/useFeatureFlags.js";
import EmptyState from "../common/EmptyState.jsx";
import ErrorState from "../common/ErrorState.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";
import PageHeader from "../common/PageHeader.jsx";
import StatCard from "../common/StatCard.jsx";
import FeatureFlagCard from "./FeatureFlagCard.jsx";
import FeatureFlagDialog from "./FeatureFlagDialog.jsx";

export default function FeatureFlagDashboard({ projectId, environment, onViewHistory }) {
  const { flags, loading, error, refresh, saveFlag, saveEnvironment, addFlag, removeFlag } =
    useFeatureFlags(projectId);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [dialog, setDialog] = useState(null);

  const environmentFlags = useMemo(
    () =>
      flags.map((flag) => ({
        flag,
        configuration: flag.configurations.find(
          ({ environmentId }) => String(environmentId) === String(environment._id),
        ),
      })),
    [flags, environment],
  );

  const enabledCount = environmentFlags.filter(({ configuration }) => configuration?.enabled).length;
  const disabledCount = environmentFlags.length - enabledCount;
  const filteredFlags = environmentFlags.filter(({ flag, configuration }) => {
    const search = query.trim().toLowerCase();
    const matchesSearch =
      !search ||
      `${flag.name} ${flag.key} ${flag.description ?? ""}`.toLowerCase().includes(search);
    const matchesStatus =
      status === "all" ||
      (status === "enabled" ? configuration?.enabled : !configuration?.enabled);
    return matchesSearch && matchesStatus;
  });

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Feature Management"
        title="Feature Flags"
        description={
          <>
            Configure independent availability and rollout thresholds for{" "}
            <strong
              className={
                environment.key === "production"
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-slate-900 dark:text-white"
              }
            >
              {environment.name}
            </strong>
            .
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setDialog({ mode: "create" })}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Create flag
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total flags" value={environmentFlags.length} scope="Project-wide" />
        <StatCard label="Enabled" value={enabledCount} scope={`In ${environment.name}`} tone="success" />
        <StatCard label="Disabled" value={disabledCount} scope={`In ${environment.name}`} />
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <span className="sr-only">Search feature flags</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            placeholder="Search flags by name or key..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
          />
        </label>
        <label>
          <span className="sr-only">Filter flags by status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All statuses</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingSkeleton count={2} columns="grid gap-4 lg:grid-cols-2" height="h-72" label="Loading feature flags" />
      ) : error ? (
        <ErrorState
          title="Could not load feature flags"
          message={error}
          onRetry={() => void refresh().catch(() => {})}
        />
      ) : environmentFlags.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No feature flags yet"
          description="Create a flag to control this feature independently in Development, Staging, and Production."
          action={
            <button
              type="button"
              onClick={() => setDialog({ mode: "create" })}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Create your first flag
            </button>
          }
        />
      ) : filteredFlags.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No flags match your search or status filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
            className="mt-2 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredFlags.map(({ flag }) => (
            <FeatureFlagCard
              key={`${flag._id}-${environment.key}`}
              flag={flag}
              environment={environment}
              onConfiguration={(payload) => saveEnvironment(flag._id, environment._id, payload)}
              onViewHistory={() => onViewHistory?.(flag)}
              onEdit={() => setDialog({ mode: "edit", flag })}
              onDelete={() => setDialog({ mode: "delete", flag })}
            />
          ))}
        </div>
      )}

      {dialog ? (
        <FeatureFlagDialog
          mode={dialog.mode}
          flag={dialog.flag}
          onClose={() => setDialog(null)}
          onCreate={addFlag}
          onSave={(payload) => saveFlag(dialog.flag._id, payload)}
          onDelete={() => removeFlag(dialog.flag._id)}
        />
      ) : null}
    </section>
  );
}
