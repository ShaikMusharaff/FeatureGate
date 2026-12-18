import { ShieldCheck } from "lucide-react";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-73px)] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900/75">
        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-[0.2em]">
            Developer Access
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>

        <div className="mt-6">{children}</div>

        {footer ? (
          <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
            {footer}
          </div>
        ) : null}
      </div>
    </section>
  );
}
