export default function LoadingSkeleton({
  count = 3,
  columns = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
  height = "h-40",
  label = "Loading content",
}) {
  return (
    <div className={columns} aria-label={label} role="status">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`${height} animate-pulse rounded-xl border border-slate-200 bg-slate-200/60 dark:border-slate-800 dark:bg-slate-900/70`}
        />
      ))}
    </div>
  );
}
