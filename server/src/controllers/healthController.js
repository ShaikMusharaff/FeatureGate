import { getHealthStatus } from "../services/healthService.js";

/**
 * Respond with API and MongoDB readiness details.
 */
export function checkHealth(_req, res) {
  const { ready, payload } = getHealthStatus();
  return res.status(ready ? 200 : 503).json(payload);
}
