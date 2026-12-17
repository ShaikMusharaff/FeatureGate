import { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { extractApiError } from "../../lib/api.js";

function keyFromName(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64)
    .replace(/_+$/g, "");
}

const KEY_PATTERN = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;

export default function FeatureFlagDialog({ mode, flag, onClose, onCreate, onSave, onDelete }) {
  const [name, setName] = useState(flag?.name ?? "");
  const [key, setKey] = useState(flag?.key ?? "");
  const [customKey, setCustomKey] = useState(false);
  const [description, setDescription] = useState(flag?.description ?? "");
  const [confirmationKey, setConfirmationKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const isDelete = mode === "delete";

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  function changeName(value) {
    setName(value);
    if (mode === "create" && !customKey) setKey(keyFromName(value));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!isDelete && (name.trim().length < 2 || name.trim().length > 80)) {
      setError("Feature name must be between 2 and 80 characters.");
      return;
    }
    if (description.trim().length > 500) {
      setError("Description must be 500 characters or fewer.");
      return;
    }
    if (mode === "create" && (key.length < 2 || key.length > 64 || !KEY_PATTERN.test(key))) {
      setError("Key must be 2–64 lowercase letters, numbers, or underscore-separated words.");
      return;
    }
    if (isDelete && confirmationKey !== flag.key) {
      setError("Enter the feature key exactly to confirm deletion.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        await onCreate({ name: name.trim(), key, description: description.trim() });
      } else if (mode === "edit") {
        await onSave({ name: name.trim(), description: description.trim() });
      } else {
        await onDelete();
      }
      onClose();
    } catch (requestError) {
      setError(extractApiError(requestError, "The feature flag request failed.").message);
    } finally {
      setSubmitting(false);
    }
  }

  const title = mode === "create" ? "Create feature flag" : mode === "edit" ? "Edit feature flag" : "Delete feature flag";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="flag-dialog-title" className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="flag-dialog-title" className="text-xl font-semibold text-white">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">
              {isDelete
                ? "Deleting this flag permanently removes its configuration from every environment."
                : "Flag keys are immutable after creation."}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Close dialog" className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="flex gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {isDelete ? (
            <div>
              <p className="mb-3 text-sm text-slate-300">Type <code className="rounded bg-slate-950 px-1.5 py-1 font-mono text-rose-200">{flag.key}</code> to confirm.</p>
              <label htmlFor="delete-flag-key" className="block text-sm font-medium text-slate-200">Feature key</label>
              <input id="delete-flag-key" autoFocus value={confirmationKey} onChange={(event) => setConfirmationKey(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500" />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="flag-name" className="block text-sm font-medium text-slate-200">Feature name</label>
                <input id="flag-name" autoFocus required minLength={2} maxLength={80} value={name} onChange={(event) => changeName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              <div>
                <label htmlFor="flag-key" className="block text-sm font-medium text-slate-200">Feature key</label>
                <input id="flag-key" required minLength={2} maxLength={64} readOnly={mode === "edit"} value={key} onChange={(event) => {
                  setCustomKey(true);
                  setKey(event.target.value.toLowerCase());
                }} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white read-only:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
                <p className="mt-1 text-xs text-slate-500">{mode === "create" ? "Generated from the name; you can customize it before creating." : "This key cannot be changed."}</p>
              </div>
              <div>
                <label htmlFor="flag-description" className="block text-sm font-medium text-slate-200">Description <span className="font-normal text-slate-500">(optional)</span></label>
                <textarea id="flag-description" maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              </div>
              {mode === "create" && (
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-400">
                  The flag starts disabled with 0% rollout in Development, Staging, and Production. You can enable and configure each environment separately.
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <button type="button" onClick={onClose} disabled={submitting} className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={submitting || (isDelete && confirmationKey !== flag.key)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${isDelete ? "bg-rose-500 hover:bg-rose-400" : "bg-indigo-500 hover:bg-indigo-400"}`}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Please wait..." : isDelete ? "Delete permanently" : mode === "edit" ? "Save changes" : "Create flag"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
