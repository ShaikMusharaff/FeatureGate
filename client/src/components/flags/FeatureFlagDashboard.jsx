import { useMemo, useState } from "react";
import { Flag, Loader2, Plus, Search, ServerCrash } from "lucide-react";
import FeatureFlagCard from "./FeatureFlagCard.jsx";
import FeatureFlagDialog from "./FeatureFlagDialog.jsx";
import { useFeatureFlags } from "../../hooks/useFeatureFlags.js";

export default function FeatureFlagDashboard({ projectId, environment, onViewHistory }) {
  const { flags, loading, error, refresh, saveFlag, saveEnvironment, addFlag, removeFlag } =
    useFeatureFlags(projectId);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [dialog, setDialog] = useState(null);

  const environmentFlags = useMemo(() => flags.map((flag) => ({
    flag,
    configuration: flag.configurations.find(
      ({ environmentId }) => String(environmentId) === String(environment._id),
    ),
  })), [flags, environment]);

  const enabledCount = environmentFlags.filter(({ configuration }) => configuration?.enabled).length;
  const disabledCount = environmentFlags.length - enabledCount;
  const filteredFlags = environmentFlags.filter(({ flag, configuration }) => {
    const search = query.trim().toLowerCase();
    const matchesSearch = !search ||
      `${flag.name} ${flag.key} ${flag.description ?? ""}`.toLowerCase().includes(search);
    const matchesStatus = status === "all" ||
      (status === "enabled" ? configuration?.enabled : !configuration?.enabled);
    return matchesSearch && matchesStatus;
  });

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300">
            <Flag className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">Feature management</span>
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Feature Flags</h2>
          <p className="mt-1 text-sm text-slate-400">
            Configure availability for <span className={environment.key === "production" ? "font-medium text-emerald-300" : "font-medium text-slate-200"}>{environment.name}</span>. These settings do not evaluate users yet.
          </p>
        </div>
        <button type="button" onClick={() => setDialog({ mode: "create" })} className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-300">
          <Plus className="h-4 w-4" /> Create flag
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          ["Total flags", environmentFlags.length, "text-white"],
          ["Enabled", enabledCount, "text-emerald-300"],
          ["Disabled", disabledCount, "text-slate-300"],
        ].map(([label, count, color]) => (
          <div key={label} className="rounded-lg border border-slate-800 bg-slate-900/60 px-4 py-3">
            <p className="text-xs text-slate-500">{label} in {environment.name}</p>
            <p className={`mt-1 text-xl font-semibold ${color}`}>{count}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <label className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <span className="sr-only">Search feature flags</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Search flags..." className="w-full rounded-lg border border-slate-800 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" />
        </label>
        <label>
          <span className="sr-only">Filter flags by status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-indigo-500">
            <option value="all">All statuses</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </label>
      </div>

      {loading ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-2" aria-label="Loading feature flags">
          {Array.from({ length: 2 }, (_, index) => <div key={index} className="h-72 animate-pulse rounded-xl border border-slate-800 bg-slate-900/70" />)}
        </div>
      ) : error ? (
        <div role="alert" className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/5 p-6">
          <ServerCrash className="h-5 w-5 text-rose-300" />
          <p className="mt-3 font-medium text-white">Could not load feature flags</p>
          <p className="mt-1 text-sm text-slate-400">{error}</p>
          <button type="button" onClick={() => void refresh().catch(() => {})} className="mt-4 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">Try again</button>
        </div>
      ) : environmentFlags.length === 0 ? (
        <div className="mt-5 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-6 text-center">
          <Flag className="h-7 w-7 text-indigo-300" />
          <h3 className="mt-3 text-base font-semibold text-white">No feature flags yet</h3>
          <p className="mt-1 max-w-md text-sm leading-5 text-slate-400">Create a flag to manage this feature independently in Development, Staging, and Production.</p>
          <button type="button" onClick={() => setDialog({ mode: "create" })} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400">
            <Plus className="h-4 w-4" /> Create your first flag
          </button>
        </div>
      ) : filteredFlags.length === 0 ? (
        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/50 px-6 py-10 text-center">
          <p className="text-sm text-slate-300">No flags match your search or status filter.</p>
          <button type="button" onClick={() => { setQuery(""); setStatus("all"); }} className="mt-2 text-sm text-indigo-300 hover:text-indigo-200">Clear filters</button>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {filteredFlags.map(({ flag }) => (
            <FeatureFlagCard
              key={`${flag._id}-${environment.key}`}
              flag={flag}
              environment={environment}
              onConfiguration={(payload) => saveEnvironment(flag._id, environment._id, payload)}
              onEdit={() => setDialog({ mode: "edit", flag })}
              onDelete={() => setDialog({ mode: "delete", flag })}
              onViewHistory={() => onViewHistory?.(flag)}
            />
          ))}
        </div>
      )}

      {dialog && (
        <FeatureFlagDialog
          mode={dialog.mode}
          flag={dialog.flag}
          onClose={() => setDialog(null)}
          onCreate={addFlag}
          onSave={(payload) => saveFlag(dialog.flag._id, payload)}
          onDelete={() => removeFlag(dialog.flag._id)}
        />
      )}
      {loading && <Loader2 className="sr-only" aria-hidden="true" />}
    </section>
  );
}
