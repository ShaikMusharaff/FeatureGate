import { useEffect, useState } from "react";
import { History, Loader2, Pencil, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "../common/ConfirmDialog.jsx";
import CopyButton from "../common/CopyButton.jsx";
import StatusBadge from "../common/StatusBadge.jsx";

export default function FeatureFlagCard({
  flag,
  environment,
  onConfiguration,
  onViewHistory,
  onEdit,
  onDelete,
}) {
  const configuration = flag.configurations.find(
    ({ environmentId }) => String(environmentId) === String(environment._id),
  );
  const hasConfig = Boolean(configuration);
  const persistedEnabled = Boolean(configuration?.enabled);
  const persistedRollout = configuration?.rolloutPercentage ?? 0;

  const [rolloutDraft, setRolloutDraft] = useState(persistedRollout);
  const [pending, setPending] = useState("");
  const [confirmState, setConfirmState] = useState(null);
  const isProduction = environment.key === "production";

  useEffect(() => {
    setRolloutDraft(persistedRollout);
  }, [persistedEnabled, persistedRollout, environment._id]);

  const parsedDraft = Number(rolloutDraft);
  const hasUnsavedRollout =
    String(rolloutDraft).trim() !== String(persistedRollout);

  async function applyConfiguration(payload, actionType) {
    setPending(actionType);
    try {
      await onConfiguration(payload);
    } catch {
      if (actionType === "rollout") {
        setRolloutDraft(persistedRollout);
      }
    } finally {
      setPending("");
      setConfirmState(null);
    }
  }

  function handleToggleEnabled() {
    const nextEnabled = !persistedEnabled;
    if (isProduction) {
      setConfirmState({
        type: "toggle",
        title: `${nextEnabled ? "Enable" : "Disable"} flag in Production?`,
        description: `This updates the live Production configuration for "${flag.name}".`,
        changes: [
          { label: "Feature", next: `${flag.name} (${flag.key})` },
          { label: "Environment", next: environment.name },
          {
            label: "Status",
            previous: persistedEnabled ? "Enabled" : "Disabled",
            next: nextEnabled ? "Enabled" : "Disabled",
          },
          { label: "Rollout", next: `${persistedRollout}%` },
        ],
        confirmLabel: nextEnabled ? "Enable in Production" : "Disable in Production",
        payload: { enabled: nextEnabled },
      });
      return;
    }
    void applyConfiguration({ enabled: nextEnabled }, "toggle");
  }

  function handleSaveRollout() {
    const value = Number(rolloutDraft);
    if (
      String(rolloutDraft).trim() === "" ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 100
    ) {
      toast.error("Rollout must be a whole number between 0 and 100.");
      setRolloutDraft(persistedRollout);
      return;
    }

    if (isProduction) {
      setConfirmState({
        type: "rollout",
        title: "Update Production rollout?",
        description: `This changes the live Production eligibility threshold for "${flag.name}".`,
        changes: [
          { label: "Feature", next: `${flag.name} (${flag.key})` },
          { label: "Environment", next: environment.name },
          { label: "Status", next: persistedEnabled ? "Enabled" : "Disabled" },
          {
            label: "Rollout",
            previous: `${persistedRollout}%`,
            next: `${value}%`,
          },
        ],
        confirmLabel: `Save ${value}% rollout`,
        payload: { rolloutPercentage: value },
      });
      return;
    }

    void applyConfiguration({ rolloutPercentage: value }, "rollout");
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">
              {flag.name}
            </h3>
            <StatusBadge
              tone={persistedEnabled ? "enabled" : "disabled"}
              label={persistedEnabled ? "Enabled" : "Disabled"}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <code className="break-all font-mono text-xs text-indigo-700 dark:text-indigo-200">
              {flag.key}
            </code>
            <CopyButton
              value={flag.key}
              label={`Copy ${flag.key}`}
              successMessage="Feature key copied."
              compact
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onViewHistory}
            aria-label={`View history for ${flag.name}`}
            title="View audit history"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <History className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${flag.name}`}
            title="Edit flag details"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${flag.name}`}
            title="Delete flag"
            className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="mt-3 min-h-5 text-sm text-slate-600 dark:text-slate-400">
        {flag.description || "No description provided."}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Availability in {environment.name}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {!hasConfig
              ? "Configuration unavailable for this environment."
              : persistedEnabled
                ? "Active for deterministic evaluation."
                : "Disabled; evaluates to false regardless of rollout."}
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
          <span>{persistedEnabled ? "On" : "Off"}</span>
          <input
            type="checkbox"
            role="switch"
            aria-checked={persistedEnabled}
            aria-label={`Enable ${flag.name} in ${environment.name}`}
            checked={persistedEnabled}
            disabled={!hasConfig || Boolean(pending)}
            onChange={handleToggleEnabled}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`relative h-6 w-11 rounded-full transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-indigo-600 peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-indigo-400 ${
              persistedEnabled ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
            } ${pending ? "opacity-50" : ""}`}
          >
            {pending === "toggle" ? (
              <Loader2 className="absolute left-3.5 top-1.5 h-3 w-3 animate-spin text-white" />
            ) : null}
          </span>
        </label>
      </div>

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor={`rollout-${flag._id}-${environment.key}`}
              className="text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Rollout eligibility
            </label>
            {hasConfig && persistedEnabled && hasUnsavedRollout ? (
              <StatusBadge tone="warning" label="Unsaved" showIcon={false} />
            ) : null}
          </div>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            Saved: <strong className="text-slate-900 dark:text-white">{persistedRollout}%</strong>
          </span>
        </div>

        <input
          id={`rollout-${flag._id}-${environment.key}`}
          type="range"
          min="0"
          max="100"
          step="1"
          value={Number.isFinite(parsedDraft) ? Math.min(100, Math.max(0, parsedDraft)) : 0}
          disabled={!hasConfig || !persistedEnabled || Boolean(pending)}
          onChange={(event) => setRolloutDraft(Number(event.target.value))}
          className="mt-3 w-full accent-indigo-600 disabled:opacity-40"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <input
            aria-label={`${flag.name} rollout percentage in ${environment.name}`}
            type="number"
            min="0"
            max="100"
            step="1"
            value={rolloutDraft}
            disabled={!hasConfig || !persistedEnabled || Boolean(pending)}
            onChange={(event) => setRolloutDraft(event.target.value)}
            className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />

          <div className="flex items-center gap-2">
            {hasConfig && persistedEnabled && hasUnsavedRollout ? (
              <button
                type="button"
                disabled={Boolean(pending)}
                onClick={() => setRolloutDraft(persistedRollout)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleSaveRollout}
              disabled={!hasConfig || !persistedEnabled || Boolean(pending) || !hasUnsavedRollout}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending === "rollout" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {pending === "rollout" ? "Saving..." : "Save rollout"}
            </button>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
          {persistedEnabled
            ? "Deterministic eligibility target (0–100%)—not an exact percentage of active user traffic."
            : "Enable this flag to edit its rollout percentage. Your saved percentage is preserved while disabled."}
        </p>
      </div>

      <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-500">
        Updated {new Date(flag.updatedAt).toLocaleString()}
      </p>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        changes={confirmState?.changes ?? []}
        confirmLabel={confirmState?.confirmLabel ?? "Confirm"}
        tone="warning"
        pending={Boolean(pending)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState) {
            void applyConfiguration(confirmState.payload, confirmState.type);
          }
        }}
      />
    </article>
  );
}
