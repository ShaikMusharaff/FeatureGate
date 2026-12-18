import { apiClient } from "../lib/api.js";

export async function fetchProjectAuditLogs(projectId, filters, signal) {
  const response = await apiClient.get(`/v1/projects/${projectId}/audit-logs`, {
    params: filters,
    signal,
  });
  return response.data.data;
}
