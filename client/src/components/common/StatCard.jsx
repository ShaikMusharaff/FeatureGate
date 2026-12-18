export default function StatCard({ label, value, scope, icon: Icon, tone = "neutral" }) {
  const valueTone = {
    neutral: "text-slate-900 dark:text-white",
    success: "text-emerald-700 dark:text-emerald-300",
    indigo: "text-indigo-700 dark:text-indigo-300",
    amber: "text-amber-700 dark:text-amber-300",
  }[tone] ?? "text-slate-900 dark:text-white";

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        {Icon ? <Icon className="h-4 w-4 text-slate-400 dark:text-slate-500" aria-hidden="true" /> : null}
      </div>
      <p className={`mt-2 text-2xl font-semibold tracking-tight ${valueTone}`}>{value}</p>
      {scope ? (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-500">{scope}</p>
      ) : null}
    </article>
  );
}
