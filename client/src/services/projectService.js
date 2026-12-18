import { apiClient } from "../lib/api.js";

export async function fetchProjects() {
  const response = await apiClient.get("/v1/projects");
  return response.data.data.projects;
}

export async function fetchProject(projectId, signal) {
  const response = await apiClient.get(`/v1/projects/${projectId}`, { signal });
  return response.data.data.project;
}

export async function fetchProjectEnvironments(projectId) {
  const response = await apiClient.get(`/v1/projects/${projectId}/environments`);
  return response.data.data.environments;
}

export async function createProject(payload) {
  const response = await apiClient.post("/v1/projects", payload);
  return response.data.data.project;
}

export async function updateProject(projectId, payload) {
  const response = await apiClient.patch(`/v1/projects/${projectId}`, payload);
  return response.data.data.project;
}

export async function deleteProject(projectId) {
  await apiClient.delete(`/v1/projects/${projectId}`);
}
