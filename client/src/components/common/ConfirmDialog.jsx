import { useId, useRef } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { useDialogAccessibility } from "../../hooks/useDialogAccessibility.js";

/**
 * Accessible confirmation modal supporting optional before/after change rows.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  changes = [],
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "warning",
  pending = false,
  onConfirm,
  onClose,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);

  useDialogAccessibility({
    open,
    disabled: pending,
    onClose,
    dialogRef,
    initialFocusRef: cancelRef,
  });

  if (!open) return null;

  const isDanger = tone === "danger";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !pending) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isDanger
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="text-lg font-semibold text-slate-900 dark:text-white"
              >
                {title}
              </h2>
              {description ? (
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="Close dialog"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {changes.length > 0 ? (
          <dl className="mt-5 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
            {changes.map(({ label, previous, next }) => (
              <div key={label} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                <dt className="font-medium text-slate-600 dark:text-slate-400">{label}</dt>
                <dd className="flex items-center gap-2 font-mono text-slate-900 dark:text-white">
                  {previous !== undefined ? (
                    <>
                      <span className="text-slate-500 dark:text-slate-400">{previous}</span>
                      <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">→</span>
                    </>
                  ) : null}
                  <span className="font-semibold">{next}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
              isDanger
                ? "bg-rose-600 hover:bg-rose-500"
                : "bg-indigo-600 hover:bg-indigo-500"
            }`}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
