import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, ServerCrash, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { extractApiError } from "../../lib/api.js";
import { fetchEnvironmentApiKeys, revokeEnvironmentApiKey } from "../../services/evaluationService.js";
import ApiKeyDialog from "./ApiKeyDialog.jsx";

export default function ApiKeysPanel({ projectId, environment }) {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revokingId, setRevokingId] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setApiKeys(await fetchEnvironmentApiKeys(projectId, environment._id));
    } catch (requestError) {
      setError(extractApiError(requestError, "Unable to load API keys.").message);
    } finally {
      setLoading(false);
    }
  }, [environment._id, projectId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function revoke(key) {
    if (!window.confirm(
      `Revoke "${key.name}" for ${environment.name}? Applications using this key will no longer authenticate.`,
    )) return;
    setRevokingId(key.id);
    try {
      await revokeEnvironmentApiKey(projectId, environment._id, key.id);
      toast.success("API key revoked.");
      await refresh();
    } catch (requestError) {
      toast.error(extractApiError(requestError, "Unable to revoke API key.").message);
    } finally {
      setRevokingId("");
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300"><KeyRound className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-wide">Server integration</span></div>
          <h2 className="mt-2 text-xl font-semibold text-white">API Keys</h2>
          <p className="mt-1 text-sm text-slate-400">Keys are scoped to this project and {environment.name} environment.</p>
        </div>
        <button type="button" onClick={() => setDialogOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400">
          <KeyRound className="h-4 w-4" /> Generate API key
        </button>
      </div>

      {loading ? (
        <div className="mt-5 space-y-3" aria-label="Loading API keys">
          <div className="h-16 animate-pulse rounded-lg border border-slate-800 bg-slate-950/60" />
          <div className="h-16 animate-pulse rounded-lg border border-slate-800 bg-slate-950/60" />
        </div>
      ) : error ? (
        <div role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
          <ServerCrash className="h-4 w-4 text-rose-300" />
          <p className="mt-2 text-sm text-slate-300">{error}</p>
          <button type="button" onClick={() => void refresh()} className="mt-2 text-sm text-indigo-300 hover:text-indigo-200">Try again</button>
        </div>
      ) : apiKeys.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-slate-700 bg-slate-950/30 px-5 py-8 text-center">
          <KeyRound className="mx-auto h-6 w-6 text-slate-500" />
          <p className="mt-3 text-sm font-medium text-slate-200">No API keys for this environment</p>
          <p className="mt-1 text-xs text-slate-500">Generate a key for a trusted application backend to evaluate feature flags.</p>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {apiKeys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium text-white">{key.name}</p>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${key.status === "active" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-slate-700 bg-slate-800 text-slate-400"}`}>
                    {key.status === "active" ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
                    {key.status}
                  </span>
                </div>
                <code className="mt-1 block font-mono text-xs text-slate-400">{key.prefix}…</code>
                <p className="mt-1 text-[11px] text-slate-500">
                  Created {new Date(key.createdAt).toLocaleString()}
                  {key.revokedAt && ` · Revoked ${new Date(key.revokedAt).toLocaleString()}`}
                </p>
              </div>
              {key.status === "active" && (
                <button type="button" disabled={Boolean(revokingId)} onClick={() => void revoke(key)} className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/10 disabled:opacity-50">
                  {revokingId === key.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {dialogOpen && (
        <ApiKeyDialog
          key={environment._id}
          projectId={projectId}
          environment={environment}
          onClose={() => setDialogOpen(false)}
          onCreated={refresh}
        />
      )}
    </section>
  );
}
