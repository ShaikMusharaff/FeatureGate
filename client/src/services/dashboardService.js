import { apiClient } from "../lib/api.js";

export async function fetchDashboardSummary() {
  const response = await apiClient.get("/v1/dashboard/summary");
  return response.data.data;
}
