import { ShieldCheck } from "lucide-react";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-73px)] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-7 shadow-xl">
        <div className="flex items-center gap-2.5 text-cyan-400">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-[0.2em]">
            Developer Access
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>

        <div className="mt-6">{children}</div>

        {footer ? (
          <div className="mt-6 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
            {footer}
          </div>
        ) : null}
      </div>
    </section>
  );
}
