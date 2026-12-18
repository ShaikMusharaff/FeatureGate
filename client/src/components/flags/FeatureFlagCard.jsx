import { useEffect, useState } from "react";
import { Clipboard, Loader2, MoreHorizontal, Settings2 } from "lucide-react";
import { toast } from "sonner";

export default function FeatureFlagCard({
  flag,
  environment,
  onConfiguration,
  onEdit,
  onDelete,
  onViewHistory,
}) {
  const configuration = flag.configurations.find(
    ({ environmentId }) => String(environmentId) === String(environment._id),
  );
  const [rolloutDraft, setRolloutDraft] = useState(configuration?.rolloutPercentage ?? 0);
  const [pending, setPending] = useState("");
  const isProduction = environment.key === "production";

  useEffect(() => {
    setRolloutDraft(configuration?.rolloutPercentage ?? 0);
  }, [configuration?.enabled, configuration?.rolloutPercentage]);

  async function toggleEnabled() {
    const nextEnabled = !configuration.enabled;
    if (isProduction && !window.confirm(
      `${nextEnabled ? "Enable" : "disable"} "${flag.name}" in Production? This changes the live environment configuration.`,
    )) return;
    setPending("toggle");
    try {
      await onConfiguration({ enabled: nextEnabled });
    } catch {
      // The UI uses server-confirmed state, so a failed request needs no rollback.
    } finally {
      setPending("");
    }
  }

  async function saveRollout() {
    const value = Number(rolloutDraft);
    if (String(rolloutDraft).trim() === "" || !Number.isInteger(value) || value < 0 || value > 100) {
      toast.error("Rollout must be a whole number between 0 and 100.");
      setRolloutDraft(configuration.rolloutPercentage);
      return;
    }
    if (isProduction && !window.confirm(
      `Save ${value}% rollout for "${flag.name}" in Production?`,
    )) return;
    setPending("rollout");
    try {
      await onConfiguration({ rolloutPercentage: value });
    } catch {
      setRolloutDraft(configuration.rolloutPercentage);
    } finally {
      setPending("");
    }
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(flag.key);
      toast.success("Feature key copied.");
    } catch {
      toast.error("Could not copy the feature key.");
    }
  }

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-white">{flag.name}</h3>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${configuration?.enabled ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-slate-700 bg-slate-800 text-slate-400"}`}>
              {configuration?.enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <code className="break-all font-mono text-xs text-indigo-200">{flag.key}</code>
            <button type="button" onClick={() => void copyKey()} aria-label={`Copy ${flag.key}`} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200">
              <Clipboard className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <details className="relative">
          <summary aria-label={`Actions for ${flag.name}`} className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white">
            <MoreHorizontal className="h-5 w-5" />
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl">
            <button type="button" onClick={onViewHistory} className="w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800">View history</button>
            <button type="button" onClick={onEdit} className="w-full rounded px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800">Edit details</button>
            <button type="button" onClick={onDelete} className="w-full rounded px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10">Delete flag</button>
          </div>
        </details>
      </div>

      <p className="mt-3 min-h-5 text-sm text-slate-400">{flag.description || "No description provided."}</p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
        <div>
          <p className="text-xs font-medium text-slate-300">Availability in {environment.name}</p>
          <p className="mt-1 text-xs text-slate-500">Configuration only; user evaluation comes in Phase 5.</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
          <span>{configuration?.enabled ? "On" : "Off"}</span>
          <input
            type="checkbox"
            role="switch"
            aria-label={`Enable ${flag.name} in ${environment.name}`}
            checked={Boolean(configuration?.enabled)}
            disabled={Boolean(pending)}
            onChange={() => void toggleEnabled()}
            className="peer sr-only"
          />
          <span aria-hidden="true" className={`relative h-6 w-11 rounded-full transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-indigo-500 peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-indigo-300 ${configuration?.enabled ? "bg-indigo-500" : "bg-slate-700"} ${pending ? "opacity-50" : ""}`}>
            {pending === "toggle" && <Loader2 className="absolute left-3 top-1.5 h-3 w-3 animate-spin text-white" />}
          </span>
        </label>
      </div>

      <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`rollout-${flag._id}-${environment.key}`} className="text-sm font-medium text-slate-200">Rollout eligibility</label>
          <span className="font-mono text-sm text-white">{configuration?.rolloutPercentage ?? 0}%</span>
        </div>
        <input
          id={`rollout-${flag._id}-${environment.key}`}
          type="range"
          min="0"
          max="100"
          step="1"
          value={rolloutDraft}
          disabled={!configuration?.enabled || Boolean(pending)}
          onChange={(event) => setRolloutDraft(Number(event.target.value))}
          className="mt-3 w-full accent-indigo-500 disabled:opacity-40"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <input
            aria-label={`${flag.name} rollout percentage in ${environment.name}`}
            type="number"
            min="0"
            max="100"
            step="1"
            value={rolloutDraft}
            disabled={!configuration?.enabled || Boolean(pending)}
            onChange={(event) => setRolloutDraft(event.target.value)}
            className="w-24 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white disabled:opacity-40"
          />
          <button
            type="button"
            onClick={() => void saveRollout()}
            disabled={!configuration?.enabled || Boolean(pending) || (String(rolloutDraft).trim() !== "" && Number(rolloutDraft) === configuration?.rolloutPercentage)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending === "rollout" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Settings2 className="h-3.5 w-3.5" />}
            Save rollout
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-4 text-slate-500">
          {configuration?.enabled
            ? "Eligibility target only—not an exact measured percentage of active users."
            : "Enable this flag to edit its stored rollout setting."}
        </p>
      </div>

      <p className="mt-4 text-[11px] text-slate-500">Updated {new Date(flag.updatedAt).toLocaleString()}</p>
    </article>
  );
}
