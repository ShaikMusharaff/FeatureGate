import crypto from "node:crypto";

export function getUserBucket(projectId, flagKey, userId) {
  const input = JSON.stringify([String(projectId), flagKey, userId]);
  const digest = crypto.createHash("sha256").update(input, "utf8").digest();
  return digest.readUInt32BE(0) % 100;
}
