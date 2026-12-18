/**
 * Minimal standalone Node.js example for calling FeatureGate's evaluation API.
 *
 * Usage (PowerShell):
 *   $env:FEATUREGATE_URL="http://localhost:5000"
 *   $env:FEATUREGATE_API_KEY="YOUR_ENVIRONMENT_API_KEY"
 *   node examples/evaluate-flag.mjs job_recommendations user_123
 */

const baseUrl = (process.env.FEATUREGATE_URL || "http://localhost:5000").replace(/\/+$/, "");
const apiKey = process.env.FEATUREGATE_API_KEY;
const flagKey = process.argv[2] || "job_recommendations";
const userId = process.argv[3] || "demo_user_1";

async function evaluateFlag(flag, user, fallback = false) {
  if (!apiKey) {
    console.warn("FEATUREGATE_API_KEY is not set; returning fallback:", fallback);
    return fallback;
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ flagKey: flag, userId: user }),
      signal: AbortSignal.timeout(2000),
    });

    if (!response.ok) {
      console.warn(`FeatureGate returned HTTP ${response.status}; returning fallback:`, fallback);
      return fallback;
    }

    const payload = await response.json();
    if (!payload?.success || typeof payload?.data?.enabled !== "boolean") {
      console.warn("Unexpected FeatureGate payload; returning fallback:", fallback);
      return fallback;
    }

    console.log("Evaluation result:", payload.data);
    return payload.data.enabled;
  } catch (error) {
    console.warn(`FeatureGate unavailable (${error.name}); returning fallback:`, fallback);
    return fallback;
  }
}

const enabled = await evaluateFlag(flagKey, userId, false);
console.log(`Flag "${flagKey}" for user "${userId}" =>`, enabled);
