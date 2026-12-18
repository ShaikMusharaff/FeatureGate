import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { extractApiError } from "../../lib/api.js";
import { fetchEnvironmentApiKeys, revokeEnvironmentApiKey } from "../../services/evaluationService.js";
import ConfirmDialog from "../common/ConfirmDialog.jsx";
import EmptyState from "../common/EmptyState.jsx";
import ErrorState from "../common/ErrorState.jsx";
import LoadingSkeleton from "../common/LoadingSkeleton.jsx";
import PageHeader from "../common/PageHeader.jsx";
import ApiKeyDialog from "./ApiKeyDialog.jsx";

export default function ApiKeysPanel({ projectId, environment }) {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [keyToRevoke, setKeyToRevoke] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const activeControllerRef = useRef(null);

  const refresh = useCallback(
    async (externalSignal) => {
      activeControllerRef.current?.abort();
      const controller = new AbortController();
      activeControllerRef.current = controller;

      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

      setLoading(true);
      setError("");
      try {
        const data = await fetchEnvironmentApiKeys(
          projectId,
          environment._id,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setApiKeys(data);
        }
      } catch (requestError) {
        if (requestError?.name === "CanceledError" || requestError?.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setError(extractApiError(requestError, "Unable to load API keys.").message);
        }
      } finally {
        externalSignal?.removeEventListener("abort", onExternalAbort);
        if (activeControllerRef.current === controller && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [environment._id, projectId],
  );

  useEffect(() => {
    setDialogOpen(false);
    setKeyToRevoke(null);
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => {
      controller.abort();
    };
  }, [refresh]);

  async function confirmRevoke() {
    if (!keyToRevoke) return;
    setRevoking(true);
    try {
      await revokeEnvironmentApiKey(projectId, environment._id, keyToRevoke.id);
      toast.success("API key revoked.");
      setKeyToRevoke(null);
      await refresh();
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to revoke API key.").message);
    } finally {
      setRevoking(false);
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Server Integration"
        title="API Keys"
        description={
          <>
            Environment-scoped evaluation keys for{" "}
            <strong className="text-slate-900 dark:text-white">{environment.name}</strong>. Plaintext
            secrets are shown once upon creation and never stored in browser storage.
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" /> Generate API key
          </button>
        }
      />

      {loading ? (
        <LoadingSkeleton count={2} columns="space-y-3" height="h-20" label="Loading API keys" />
      ) : error ? (
        <ErrorState title="Could not load API keys" message={error} onRetry={() => void refresh()} />
      ) : apiKeys.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={`No API keys for ${environment.name}`}
          description="Generate an API key for a trusted backend service to evaluate feature flags in this environment."
          action={
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" /> Generate API key
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/60">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">Key name</th>
                <th scope="col" className="px-4 py-3">Prefix</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Created</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {apiKeys.map((key) => (
                <tr key={key.id}>
                  <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                    <div>{key.name}</div>
                    {key.revokedAt ? (
                      <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                        Revoked {new Date(key.revokedAt).toLocaleString()}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5">
                    <code className="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                      {key.prefix}…
                    </code>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        key.status === "active"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {key.status === "active" ? (
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ShieldOff className="h-3 w-3" aria-hidden="true" />
                      )}
                      {key.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                    {new Date(key.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {key.status === "active" ? (
                      <button
                        type="button"
                        onClick={() => setKeyToRevoke(key)}
                        className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-200 dark:hover:bg-rose-500/10"
                      >
                        Revoke
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500">Revoked</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialogOpen ? (
        <ApiKeyDialog
          key={`${projectId}-${environment._id}`}
          projectId={projectId}
          environment={environment}
          onClose={() => setDialogOpen(false)}
          onCreated={refresh}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(keyToRevoke)}
        title="Revoke API key?"
        description="Applications using this key will immediately fail evaluation authentication."
        changes={
          keyToRevoke
            ? [
                { label: "Key name", next: keyToRevoke.name },
                { label: "Prefix", next: `${keyToRevoke.prefix}…` },
                { label: "Environment", next: environment.name },
              ]
            : []
        }
        confirmLabel="Revoke key"
        tone="danger"
        pending={revoking}
        onClose={() => setKeyToRevoke(null)}
        onConfirm={() => void confirmRevoke()}
      />
    </section>
  );
}
