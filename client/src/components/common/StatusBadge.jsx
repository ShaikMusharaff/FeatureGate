import { AlertTriangle, CheckCircle2, CircleSlash } from "lucide-react";

const TONES = {
  enabled: {
    classes:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  disabled: {
    classes:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
    Icon: CircleSlash,
  },
  warning: {
    classes:
      "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    Icon: AlertTriangle,
  },
};

export default function StatusBadge({ tone = "disabled", label, showIcon = true }) {
  const { classes, Icon } = TONES[tone] ?? TONES.disabled;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${classes}`}
    >
      {showIcon ? <Icon className="h-3 w-3" aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
}
