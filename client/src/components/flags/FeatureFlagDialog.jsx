import { useRef, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { useDialogAccessibility } from "../../hooks/useDialogAccessibility.js";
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
  const dialogRef = useRef(null);
  const initialFocusRef = useRef(null);

  useDialogAccessibility({
    open: true,
    disabled: submitting,
    onClose,
    dialogRef,
    initialFocusRef,
  });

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="flag-dialog-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="flag-dialog-title" className="text-xl font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {isDelete
                ? "Deleting this flag removes its configuration from every environment while preserving historical audit records."
                : "Flag keys are immutable after creation."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          ) : null}

          {isDelete ? (
            <div>
              <p className="mb-3 text-sm text-slate-700 dark:text-slate-300">
                Type{" "}
                <code className="rounded bg-slate-100 px-1.5 py-1 font-mono text-rose-700 dark:bg-slate-950 dark:text-rose-200">
                  {flag.key}
                </code>{" "}
                to confirm.
              </p>
              <label htmlFor="delete-flag-key" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Feature key
              </label>
              <input
                ref={initialFocusRef}
                id="delete-flag-key"
                value={confirmationKey}
                onChange={(event) => setConfirmationKey(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="flag-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Feature name
                </label>
                <input
                  ref={initialFocusRef}
                  id="flag-name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => changeName(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="flag-key" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Feature key
                </label>
                <input
                  id="flag-key"
                  required
                  minLength={2}
                  maxLength={64}
                  readOnly={mode === "edit"}
                  value={key}
                  onChange={(event) => {
                    setCustomKey(true);
                    setKey(event.target.value.toLowerCase());
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 read-only:bg-slate-100 read-only:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:read-only:bg-slate-950/70 dark:read-only:text-slate-400"
                />
                <p className="mt-1 text-xs text-slate-500">
                  {mode === "create"
                    ? "Generated from the name; you can customize it before creating."
                    : "This key cannot be changed."}
                </p>
              </div>
              <div>
                <label htmlFor="flag-description" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Description <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="flag-description"
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              {mode === "create" ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                  The flag starts disabled with 0% rollout in Development, Staging, and Production. You can enable and configure each environment separately.
                </div>
              ) : null}
            </>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (isDelete && confirmationKey !== flag.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                isDelete ? "bg-rose-600 hover:bg-rose-500" : "bg-indigo-600 hover:bg-indigo-500"
              }`}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {submitting ? "Please wait..." : isDelete ? "Delete permanently" : mode === "edit" ? "Save changes" : "Create flag"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
