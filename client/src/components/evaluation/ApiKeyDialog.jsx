import { useCallback, useRef, useState } from "react";
import { AlertCircle, Check, Clipboard, KeyRound, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useDialogAccessibility } from "../../hooks/useDialogAccessibility.js";
import { extractApiError } from "../../lib/api.js";
import { createEnvironmentApiKey } from "../../services/evaluationService.js";

export default function ApiKeyDialog({ projectId, environment, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [createdKey, setCreatedKey] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const handleClose = useCallback(() => {
    setCreatedKey(null);
    onClose();
  }, [onClose]);

  useDialogAccessibility({
    open: true,
    disabled: submitting,
    onClose: handleClose,
    dialogRef,
    initialFocusRef: inputRef,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Key name must be between 2 and 80 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const key = await createEnvironmentApiKey(projectId, environment._id, trimmedName);
      setCreatedKey(key);
      toast.success("API key generated. Copy the secret now; it cannot be shown again.");
      try {
        await onCreated();
      } catch {
        toast.warning("API key created, but the key list could not be refreshed automatically.");
      }
    } catch (requestError) {
      const parsed = extractApiError(requestError, "Unable to generate an API key.");
      setError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(createdKey.apiKey);
      setCopied(true);
      toast.success("API key copied.");
    } catch {
      toast.error("Could not copy the API key.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) handleClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-dialog-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="api-key-dialog-title" className="text-xl font-semibold text-slate-900 dark:text-white">
              {createdKey ? "Copy your API key" : "Generate API key"}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              This key grants evaluation access to{" "}
              <strong className="text-slate-900 dark:text-slate-200">{environment.name}</strong> only.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {createdKey ? (
          <div className="mt-6 space-y-4">
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
            >
              Copy this secret now. FeatureGate will not show it again. Store it in the external application&apos;s backend environment variables; never expose it in browser JavaScript or commit it to source control.
            </div>
            <div>
              <label htmlFor="generated-api-key" className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                One-time secret
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="generated-api-key"
                  readOnly
                  value={createdKey.apiKey}
                  onFocus={(event) => event.target.select()}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void copySecret()}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Clipboard className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Done and clear secret
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {error ? (
              <div
                role="alert"
                className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            ) : null}
            <div>
              <label htmlFor="api-key-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Key name
              </label>
              <input
                ref={inputRef}
                id="api-key-name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="JobNest backend"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
              This key can evaluate flags only for this project and {environment.name}. It cannot change flags or manage projects.
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {submitting ? "Generating..." : "Generate key"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
