import { useSearchParams } from "react-router-dom";

const ORDERED_KEYS = ["development", "staging", "production"];

export default function EnvironmentSelector({ environments, selectedKey }) {
  const [, setSearchParams] = useSearchParams();
  const orderedEnvironments = [...environments].sort(
    (a, b) => ORDERED_KEYS.indexOf(a.key) - ORDERED_KEYS.indexOf(b.key),
  );

  return (
    <div>
      <label htmlFor="environment-selector" className="block text-xs font-medium uppercase tracking-wide text-slate-500">Environment</label>
      <select
        id="environment-selector"
        value={selectedKey}
        onChange={(event) => setSearchParams({ environment: event.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 sm:w-auto sm:min-w-56"
      >
        {orderedEnvironments.map((environment) => (
          <option key={environment._id} value={environment.key}>{environment.name}</option>
        ))}
      </select>
    </div>
  );
}
