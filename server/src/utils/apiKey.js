import crypto from "node:crypto";

export function generateApiKey() {
  const secret = crypto.randomBytes(32).toString("hex");
  return `fg_live_${secret}`;
}

export function hashApiKey(apiKey) {
  return crypto.createHash("sha256").update(apiKey, "utf8").digest("hex");
}

export function getApiKeyPrefix(apiKey) {
  return apiKey.slice(0, "fg_live_".length + 8);
}
