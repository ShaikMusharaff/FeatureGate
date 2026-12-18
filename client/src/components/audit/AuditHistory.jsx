import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import {
  AUDIT_ACTIONS,
  AUDIT_RESOURCE_TYPES,
  formatAuditActionLabel,
  formatAuditFieldLabel,
  formatAuditValue,
} from "../../lib/auditLabels.js";
import { extractApiError } from "../../lib/api.js";
import { fetchProjectAuditLogs } from "../../services/auditService.js";
import EmptyState from "../common/EmptyState.jsx";
import ErrorState from "../common/ErrorState.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";
import PageHeader from "../common/PageHeader.jsx";

function changedRows(log) {
  return (log.changedFields ?? []).map((field) => ({
    field,
    previous: formatAuditValue(log.previousValue?.[field], field),
    next: formatAuditValue(log.newValue?.[field], field),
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

  const dateRangeError = useMemo(() => {
    if (!startDate || !endDate) return "";
    const startMs = new Date(`${startDate}T00:00:00`).getTime();
    const endMs = new Date(`${endDate}T23:59:59.999`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      return "Please select valid start and end dates.";
    }
    if (startMs > endMs) {
      return "The 'From' date cannot be later than the 'To' date.";
    }
    return "";
  }, [endDate, startDate]);

  const filters = useMemo(() => {
    const startObj = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const endObj = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
    return {
      ...(environmentId ? { environmentId } : {}),
      ...(action ? { action } : {}),
      ...(resourceType ? { resourceType } : {}),
      ...(resourceId ? { resourceId } : {}),
      ...(startObj && !Number.isNaN(startObj.getTime()) ? { startDate: startObj.toISOString() } : {}),
      ...(endObj && !Number.isNaN(endObj.getTime()) ? { endDate: endObj.toISOString() } : {}),
      page,
      limit: 20,
    };
  }, [action, endDate, environmentId, page, resourceId, resourceType, startDate]);

  useEffect(() => {
    if (dateRangeError) {
      setLoading(false);
      setError(dateRangeError);
      return undefined;
    }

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
  }, [dateRangeError, filters, projectId, refreshKey]);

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
    <section className="space-y-6">
      <PageHeader
        eyebrow="Management History"
        title="Audit Logs"
        description="Read-only, append-only record of project, feature flag, and API key changes, newest first."
        actions={
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Environment
            <select
              value={environmentId}
              onChange={updateFilter(setEnvironmentId)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">All environments</option>
              {environments.map((environment) => (
                <option key={environment._id} value={environment._id}>
                  {environment.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Action
            <select
              value={action}
              onChange={updateFilter(setAction)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {AUDIT_ACTIONS.map(([value, label]) => (
                <option key={value || "all"} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Resource
            <select
              value={resourceType}
              onChange={updateFilter(setResourceType)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              {AUDIT_RESOURCE_TYPES.map(([value, label]) => (
                <option key={value || "all"} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            From
            <input
              type="date"
              value={startDate}
              onChange={updateFilter(setStartDate)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            To
            <input
              type="date"
              value={endDate}
              onChange={updateFilter(setEndDate)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              Clear filters
            </button>
          ) : null}
          {resourceId ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing history filtered to selected resource (<code className="font-mono">{resourceId}</code>).
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          {loading ? (
            <LoadingSkeleton count={2} columns="space-y-3" height="h-24" label="Loading audit history" />
          ) : error ? (
            <ErrorState
              title="Could not load audit history"
              message={error}
              onRetry={() => setRefreshKey((key) => key + 1)}
            />
          ) : result.logs.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity recorded yet"
              description="Changes to feature flags and API keys will appear here."
            />
          ) : (
            <ol className="space-y-3">
              {result.logs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">
                        {formatAuditActionLabel(log)}
                      </p>
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                        {log.resourceName}
                        {log.resourceKey ? (
                          <code className="ml-2 font-mono text-xs text-indigo-700 dark:text-indigo-200">
                            {log.resourceKey}
                          </code>
                        ) : null}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {log.environmentName ?? "Project-wide"} · {log.actorName}
                      </p>
                    </div>
                    <time
                      dateTime={log.createdAt}
                      title={log.createdAt}
                      className="text-xs text-slate-500 dark:text-slate-400"
                    >
                      {new Date(log.createdAt).toLocaleString()}
                    </time>
                  </div>

                  {changedRows(log).length > 0 ? (
                    <dl className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
                      {changedRows(log).map(({ field, previous, next }) => (
                        <div
                          key={field}
                          className="grid gap-1 px-3 py-2 text-xs sm:grid-cols-[8rem_1fr_auto_1fr] sm:items-center"
                        >
                          <dt className="font-medium text-slate-500 dark:text-slate-400">
                            {formatAuditFieldLabel(field)}
                          </dt>
                          <dd className="break-words text-slate-600 dark:text-slate-300">{previous}</dd>
                          <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                            →
                          </span>
                          <dd className="break-words font-medium text-slate-900 dark:text-white">{next}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  {log.previousValue || log.newValue ? (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300">
                        Technical details
                      </summary>
                      <pre className="mt-2 overflow-auto rounded bg-slate-100 p-3 text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-400">
                        {JSON.stringify(
                          { previousValue: log.previousValue, newValue: log.newValue },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </div>

        {!loading && !error && pagination && pagination.total > 0 ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Page {page} of {totalPages} · {pagination.total} events
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
