export default function App() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-20 text-slate-100">
      <section className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-400">
          FeatureGate
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          Safer releases, one flag at a time.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
          The application foundation is ready. Project and feature management
          will be added in the next development phases.
        </p>
        <div className="mt-10 inline-flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-300">
          <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
          Foundation phase
        </div>
      </section>
    </main>
  );
}
