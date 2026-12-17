import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-white">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        The route you requested does not exist.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-cyan-400"
      >
        Back to Status
      </Link>
    </section>
  );
}
