import { AlertTriangle } from "lucide-react";
import { useSearchParams } from "react-router-dom";

const ORDERED_KEYS = ["development", "staging", "production"];

const DOT_COLOR = {
  development: "bg-cyan-500 dark:bg-cyan-400",
  staging: "bg-amber-500 dark:bg-amber-400",
  production: "bg-emerald-500 dark:bg-emerald-400",
};

export default function EnvironmentSelector({
  environments,
  selectedKey,
  compact = false,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const orderedEnvironments = [...environments].sort(
    (a, b) => ORDERED_KEYS.indexOf(a.key) - ORDERED_KEYS.indexOf(b.key),
  );
  const isProduction = selectedKey === "production";

  function handleChange(event) {
    const next = new URLSearchParams(searchParams);
    next.set("environment", event.target.value);
    setSearchParams(next);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label
        htmlFor={compact ? "header-environment-selector" : "environment-selector"}
        className={
          compact
            ? "sr-only"
            : "block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
        }
      >
        Environment
      </label>
      <div className="relative inline-flex items-center">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-3 h-2 w-2 rounded-full ${
            DOT_COLOR[selectedKey] ?? "bg-slate-400"
          }`}
        />
        <select
          id={compact ? "header-environment-selector" : "environment-selector"}
          value={selectedKey}
          onChange={handleChange}
          aria-label="Select environment"
          className={`rounded-lg border bg-white py-2 pl-7 pr-8 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:bg-slate-900 dark:text-white ${
            isProduction
              ? "border-emerald-400 dark:border-emerald-500/50"
              : "border-slate-300 dark:border-slate-700"
          }`}
        >
          {orderedEnvironments.map((environment) => (
            <option key={environment._id} value={environment.key}>
              {environment.name}
            </option>
          ))}
        </select>
      </div>

      {isProduction ? (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Live
        </span>
      ) : null}
    </div>
  );
}
