import { useState } from "react";
import { Check, Clipboard, FileCode2 } from "lucide-react";
import { toast } from "sonner";
import { apiBaseUrl } from "../../lib/api.js";

const API_ORIGIN = apiBaseUrl.replace(/\/api\/?$/, "");
const singleEndpoint = `${API_ORIGIN}/api/v1/evaluate`;
const bulkEndpoint = `${API_ORIGIN}/api/v1/evaluate/bulk`;

const SINGLE_EXAMPLE = `const response = await fetch("${singleEndpoint}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.FEATUREGATE_API_KEY}\`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    flagKey: "ai_chatbot",
    userId: String(user.id)
  }),
  signal: AbortSignal.timeout(2000)
});

if (!response.ok) {
  // Choose a fallback appropriate for this feature.
  return false;
}

const result = await response.json();
return typeof result.data?.enabled === "boolean"
  ? result.data.enabled
  : false;`;

const BULK_EXAMPLE = `const response = await fetch("${bulkEndpoint}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.FEATUREGATE_API_KEY}\`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    userId: String(user.id),
    flagKeys: ["ai_chatbot", "resume_analyzer"]
  }),
  signal: AbortSignal.timeout(2000)
});

const result = await response.json();
// result.data.flags contains the eligibility decisions.
// result.data.reasons explains each decision.`;

function CodeBlock({ code, label }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(`${label} example copied.`);
    } catch {
      toast.error("Could not copy the example.");
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-slate-300 hover:bg-slate-800">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[11px] leading-5 text-slate-300"><code>{code}</code></pre>
    </div>
  );
}

export default function IntegrationGuide() {
  return (
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-indigo-300"><FileCode2 className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-wide">Integration</span></div>
      <h2 className="mt-2 text-xl font-semibold text-white">Application backend setup</h2>
      <p className="mt-1 text-sm leading-6 text-slate-400">
        Send requests from your application's server using the API key for the matching environment. Keep the key in a server-side environment variable—never in browser code, source control, or a URL.
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <CodeBlock label="Evaluate one flag" code={SINGLE_EXAMPLE} />
        <CodeBlock label="Evaluate multiple flags" code={BULK_EXAMPLE} />
      </div>

      <div className="mt-5 grid gap-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-xs leading-5 text-slate-400 sm:grid-cols-2">
        <div>
          <p className="font-semibold text-slate-200">Authentication and responses</p>
          <p className="mt-1">Use <code className="text-indigo-200">Authorization: Bearer &lt;environment-key&gt;</code>. Decisions include a reason; missing flags return false with <code className="text-indigo-200">FLAG_NOT_FOUND</code>.</p>
          <p className="mt-1">Invalid keys return 401, invalid inputs 400, throttling 429, and infrastructure failures 503/500. Handle every non-2xx as an evaluation failure.</p>
        </div>
        <div>
          <p className="font-semibold text-slate-200">Timeout and fallback</p>
          <p className="mt-1">Use a short timeout and select a fallback per feature. New or sensitive functionality should generally default off; availability-critical existing behavior may need a different explicit choice.</p>
          <p className="mt-1">An HTTP timeout or service failure is not the same as a valid disabled decision. The sample's false fallback is illustrative, not a universal policy.</p>
        </div>
      </div>
    </section>
  );
}
