import { apiClient } from "../lib/api.js";

export async function fetchEnvironmentApiKeys(projectId, environmentId, signal) {
  const response = await apiClient.get(
    `/v1/projects/${projectId}/environments/${environmentId}/api-keys`,
    { signal },
  );
  return response.data.data.apiKeys;
}

export async function createEnvironmentApiKey(projectId, environmentId, name) {
  const response = await apiClient.post(
    `/v1/projects/${projectId}/environments/${environmentId}/api-keys`,
    { name },
  );
  return response.data.data.apiKey;
}

export async function revokeEnvironmentApiKey(projectId, environmentId, keyId) {
  await apiClient.delete(
    `/v1/projects/${projectId}/environments/${environmentId}/api-keys/${keyId}`,
  );
}

export async function evaluateInPlayground(projectId, environmentId, payload) {
  const response = await apiClient.post(
    `/v1/projects/${projectId}/environments/${environmentId}/evaluate`,
    payload,
  );
  return response.data.data;
}
