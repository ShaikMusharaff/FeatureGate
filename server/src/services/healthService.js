import { getDatabaseStatus } from "../config/database.js";

/**
 * Build the current API and database readiness payload.
 */
export function getHealthStatus() {
  const database = getDatabaseStatus();
  const ready = database === "connected";

  return {
    ready,
    payload: {
      status: ready ? "ok" : "not_ready",
      database,
      timestamp: new Date().toISOString(),
    },
  };
}
