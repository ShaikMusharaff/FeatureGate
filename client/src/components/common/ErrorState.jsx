import { ServerCrash } from "lucide-react";

export default function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  action,
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-300 bg-rose-50 p-6 dark:border-rose-500/30 dark:bg-rose-500/5"
    >
      <div className="flex items-start gap-3">
        <ServerCrash className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
          {message ? (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{message}</p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Try again
              </button>
            ) : null}
            {action}
          </div>
        </div>
      </div>
    </div>
  );
}
