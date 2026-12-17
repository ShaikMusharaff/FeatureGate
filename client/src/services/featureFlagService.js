import { apiClient } from "../lib/api.js";

export async function fetchFeatureFlags(projectId) {
  const response = await apiClient.get(`/v1/projects/${projectId}/flags`);
  return response.data.data.flags;
}

export async function createFeatureFlag(projectId, payload) {
  const response = await apiClient.post(`/v1/projects/${projectId}/flags`, payload);
  return response.data.data.flag;
}

export async function updateFeatureFlag(projectId, flagId, payload) {
  const response = await apiClient.patch(
    `/v1/projects/${projectId}/flags/${flagId}`,
    payload,
  );
  return response.data.data.flag;
}

export async function deleteFeatureFlag(projectId, flagId) {
  await apiClient.delete(`/v1/projects/${projectId}/flags/${flagId}`);
}

export async function updateFeatureFlagEnvironment(
  projectId,
  flagId,
  environmentId,
  payload,
) {
  const response = await apiClient.patch(
    `/v1/projects/${projectId}/flags/${flagId}/environments/${environmentId}`,
    payload,
  );
  return response.data.data.flag;
}
