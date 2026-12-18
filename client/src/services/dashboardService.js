import { apiClient } from "../lib/api.js";

export async function fetchDashboardSummary(signal) {
  const response = await apiClient.get("/v1/dashboard/summary", { signal });
  return response.data.data;
}
