import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Loader2, RefreshCw, ServerCrash } from "lucide-react";
import { extractApiError } from "../../lib/api.js";
import { fetchProjectAuditLogs } from "../../services/auditService.js";

const ACTIONS = [
  ["", "All actions"],
  ["PROJECT_CREATED", "Project created"],
  ["PROJECT_UPDATED", "Project updated"],
  ["FLAG_CREATED", "Feature flag created"],
  ["FLAG_UPDATED", "Feature flag updated"],
  ["FLAG_CONFIGURATION_UPDATED", "Feature configuration updated"],
  ["FLAG_DELETED", "Feature flag deleted"],
  ["API_KEY_CREATED", "API key generated"],
  ["API_KEY_REVOKED", "API key revoked"],
];

const RESOURCE_TYPES = [
  ["", "All resource types"],
  ["PROJECT", "Project"],
  ["FEATURE_FLAG", "Feature flag"],
  ["API_KEY", "API key"],
];

function actionLabel(log) {
  if (log.action === "FLAG_CONFIGURATION_UPDATED") {
    if (log.changedFields.length === 1 && log.changedFields[0] === "enabled") {
      return log.newValue.enabled ? "Feature enabled" : "Feature disabled";
    }
    if (log.changedFields.length === 1 && log.changedFields[0] === "rolloutPercentage") {
      return "Rollout percentage updated";
    }
    return "Feature configuration updated";
  }
  return ACTIONS.find(([action]) => action === log.action)?.[1] ?? log.action;
}

function fieldLabel(field) {
  return ({
    enabled: "Enabled",
    rolloutPercentage: "Rollout",
    name: "Name",
    description: "Description",
    key: "Key",
    status: "Status",
    prefix: "Key prefix",
    revokedAt: "Revoked at",
    configurations: "Configurations",
    environments: "Environments",
  })[field] ?? field;
}

function formatValue(value, field) {
  if (value === null || value === undefined) return "—";
  if (field === "enabled") return value ? "Enabled" : "Disabled";
  if (field === "rolloutPercentage") return `${value}%`;
  if (field === "revokedAt" || field === "createdAt") return new Date(value).toLocaleString();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function changedRows(log) {
  return log.changedFields.map((field) => ({
    field,
    previous: formatValue(log.previousValue?.[field], field),
    next: formatValue(log.newValue?.[field], field),
  }));
}

export default function AuditHistory({
  projectId,
  environments,
  resourceId = "",
  onClearResourceFilter,
}) {
  const [environmentId, setEnvironmentId] = useState("");
  const [action, setAction] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ logs: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filters = useMemo(() => ({
    ...(environmentId ? { environmentId } : {}),
    ...(action ? { action } : {}),
    ...(resourceType ? { resourceType } : {}),
    ...(resourceId ? { resourceId } : {}),
    ...(startDate ? { startDate: `${startDate}T00:00:00.000Z` } : {}),
    ...(endDate ? { endDate: `${endDate}T23:59:59.999Z` } : {}),
    page,
    limit: 20,
  }), [action, endDate, environmentId, page, resourceId, resourceType, startDate]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchProjectAuditLogs(projectId, filters, controller.signal)
      .then((nextResult) => {
        if (!controller.signal.aborted) setResult(nextResult);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(extractApiError(requestError, "Unable to load audit history.").message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, projectId, refreshKey]);

  const clearFilters = useCallback(() => {
    setEnvironmentId("");
    setAction("");
    setResourceType("");
    setStartDate("");
    setEndDate("");
    setPage(1);
    onClearResourceFilter?.();
  }, [onClearResourceFilter]);

  function updateFilter(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  const pagination = result.pagination;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const hasFilters = Boolean(resourceId || environmentId || action || resourceType || startDate || endDate);

  return (
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300"><Activity className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-wide">Management history</span></div>
          <h2 className="mt-2 text-xl font-semibold text-white">Audit history</h2>
          <p className="mt-1 text-sm text-slate-400">Configuration and access changes, newest first.</p>
        </div>
        <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-slate-400">
          Environment
          <select value={environmentId} onChange={updateFilter(setEnvironmentId)} className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200">
            <option value="">All environments</option>
            {environments.map((environment) => <option key={environment._id} value={environment._id}>{environment.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Action
          <select value={action} onChange={updateFilter(setAction)} className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200">
            {ACTIONS.map(([value, label]) => <option key={value || "all"} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Resource
          <select value={resourceType} onChange={updateFilter(setResourceType)} className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200">
            {RESOURCE_TYPES.map(([value, label]) => <option key={value || "all"} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          From
          <input type="date" value={startDate} onChange={updateFilter(setStartDate)} className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200" />
        </label>
        <label className="text-xs text-slate-400">
          To
          <input type="date" value={endDate} onChange={updateFilter(setEndDate)} className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200" />
        </label>
      </div>
      {hasFilters && <button type="button" onClick={clearFilters} className="mt-3 text-xs font-medium text-indigo-300 hover:text-indigo-200">Clear filters</button>}
      {resourceId && <p className="mt-2 text-xs text-slate-500">Showing history for the selected resource.</p>}

      {loading ? (
        <div className="mt-5 space-y-3" aria-label="Loading audit history">
          <div className="h-24 animate-pulse rounded-lg border border-slate-800 bg-slate-950/60" />
          <div className="h-24 animate-pulse rounded-lg border border-slate-800 bg-slate-950/60" />
        </div>
      ) : error ? (
        <div role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
          <ServerCrash className="h-4 w-4 text-rose-300" />
          <p className="mt-2 text-sm text-slate-300">{error}</p>
          <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="mt-2 text-sm text-indigo-300 hover:text-indigo-200">Try again</button>
        </div>
      ) : result.logs.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-slate-700 bg-slate-950/30 px-5 py-10 text-center">
          <Activity className="mx-auto h-6 w-6 text-slate-500" />
          <p className="mt-3 text-sm font-medium text-slate-200">No activity recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">Changes to projects, feature flags, and API keys will appear here.</p>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {result.logs.map((log) => (
            <li key={log.id} className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-white">{actionLabel(log)}</p>
                  <p className="mt-1 text-sm text-slate-300">
                    {log.resourceName}
                    {log.resourceKey && <code className="ml-2 font-mono text-xs text-indigo-200">{log.resourceKey}</code>}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {log.environmentName ?? "Project-wide"} · {log.actorName}
                  </p>
                </div>
                <time dateTime={log.createdAt} className="text-xs text-slate-400">{new Date(log.createdAt).toLocaleString()}</time>
              </div>
              {changedRows(log).length > 0 && (
                <dl className="mt-3 divide-y divide-slate-800 rounded-md border border-slate-800">
                  {changedRows(log).map(({ field, previous, next }) => (
                    <div key={field} className="grid gap-1 px-3 py-2 text-xs sm:grid-cols-[8rem_1fr_auto_1fr] sm:items-center">
                      <dt className="text-slate-400">{fieldLabel(field)}</dt>
                      <dd className="break-words text-slate-300">{previous}</dd>
                      <span aria-hidden="true" className="text-slate-600">→</span>
                      <dd className="break-words text-white">{next}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {(log.previousValue || log.newValue) && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300">Technical details</summary>
                  <pre className="mt-2 overflow-auto rounded bg-slate-900 p-3 text-[11px] text-slate-400">{JSON.stringify({ previousValue: log.previousValue, newValue: log.newValue }, null, 2)}</pre>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}

      {!loading && !error && pagination && pagination.total > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <p className="text-xs text-slate-400">Page {page} of {totalPages} · {pagination.total} events</p>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="inline-flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40">
              {loading && <Loader2 className="h-3 w-3 animate-spin" />} Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
