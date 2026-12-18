import { FileCode2, ShieldAlert } from "lucide-react";
import { apiBaseUrl } from "../../lib/api.js";
import CopyButton from "../common/CopyButton.jsx";

const API_ORIGIN = apiBaseUrl.replace(/\/api\/?$/, "");
const singleEndpoint = `${API_ORIGIN}/api/v1/evaluate`;
const bulkEndpoint = `${API_ORIGIN}/api/v1/evaluate/bulk`;

const ENV_EXAMPLE = `FEATUREGATE_URL=${API_ORIGIN}
FEATUREGATE_API_KEY=YOUR_API_KEY`;

const SINGLE_EXAMPLE = `export async function isFeatureEnabled(flagKey, userId, fallback = false) {
  try {
    const response = await fetch("${singleEndpoint}", {
      method: "POST",
      headers: {
        Authorization: \`Bearer \${process.env.FEATUREGATE_API_KEY}\`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        flagKey,
        userId: String(userId),
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!response.ok) {
      return fallback;
    }

    const result = await response.json();
    return typeof result?.data?.enabled === "boolean"
      ? result.data.enabled
      : fallback;
  } catch {
    return fallback;
  }
}`;

const BULK_EXAMPLE = `export async function evaluateFeatures(flagKeys, userId, fallbacks = {}) {
  try {
    const response = await fetch("${bulkEndpoint}", {
      method: "POST",
      headers: {
        Authorization: \`Bearer \${process.env.FEATUREGATE_API_KEY}\`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: String(userId),
        flagKeys,
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!response.ok) {
      return fallbacks;
    }

    const result = await response.json();
    return result?.data?.flags ?? fallbacks;
  } catch {
    return fallbacks;
  }
}`;

const CURL_EXAMPLE = `curl -X POST "${singleEndpoint}" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"flagKey":"ai_chatbot","userId":"external-user-123"}'`;

const POWERSHELL_EXAMPLE = `Invoke-RestMethod -Method Post -Uri "${singleEndpoint}" \`
  -Headers @{ Authorization = "Bearer YOUR_API_KEY" } \`
  -ContentType "application/json" \`
  -Body '{"flagKey":"ai_chatbot","userId":"external-user-123"}'`;

const SETUP_STEPS = [
  "Create a project in FeatureGate.",
  "Select the target environment (Development, Staging, or Production).",
  "Create your feature flags and configure rollout settings.",
  "Generate an environment-specific API key above and copy it once.",
  "Add FEATUREGATE_URL and FEATUREGATE_API_KEY to your external backend .env file.",
  "Create a reusable FeatureGate evaluation helper using the fetch service below.",
  "Check the returned boolean inside your application route or feature logic.",
];

function CodeBlock({ code, label }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</span>
        <CopyButton value={code} label="Copy" successMessage={`${label} copied.`} />
      </div>
      <pre className="overflow-x-auto p-4 text-[11px] leading-5 text-slate-800 dark:text-slate-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function IntegrationGuide() {
  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/60">
      <div>
        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-300">
          <FileCode2 className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wide">Integration Guide</span>
        </div>
        <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">
          Connect an external Node.js backend
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
          FeatureGate evaluates flags via server-to-server requests. Creating a flag does not
          automatically wire or implement the feature inside your application—your backend must
          call FeatureGate and branch on the returned decision.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Setup checklist
          </h3>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-5 text-slate-600 dark:text-slate-400">
            {SETUP_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="space-y-3">
          <CodeBlock label="Backend .env configuration" code={ENV_EXAMPLE} />
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Keep <code className="font-mono">FEATUREGATE_API_KEY</code> strictly on your backend
              server. Never embed environment API keys in browser JavaScript or commit them to Git.
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CodeBlock label="Node.js single evaluation" code={SINGLE_EXAMPLE} />
        <CodeBlock label="Node.js bulk evaluation" code={BULK_EXAMPLE} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CodeBlock label="cURL request" code={CURL_EXAMPLE} />
        <CodeBlock label="PowerShell request" code={POWERSHELL_EXAMPLE} />
      </div>
    </section>
  );
}
