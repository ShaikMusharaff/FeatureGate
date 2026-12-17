import axios from "axios";
import { getStoredToken } from "./authStorage.js";

export const apiBaseUrl =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 8000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Extract a user-facing error message and field details from an Axios error.
 */
export function extractApiError(error, fallback = "Something went wrong") {
  const payload = error?.response?.data?.error;
  if (payload?.message) {
    return {
      message: payload.message,
      details: Array.isArray(payload.details) ? payload.details : [],
      status: error.response?.status ?? null,
    };
  }

  return {
    message: error?.message || fallback,
    details: [],
    status: error?.response?.status ?? null,
  };
}

/**
 * Fetch backend API and MongoDB readiness from GET /api/health.
 */
export async function fetchHealthStatus() {
  try {
    const response = await apiClient.get("/health");
    return {
      reachable: true,
      httpStatus: response.status,
      ...response.data,
    };
  } catch (error) {
    if (error.response) {
      return {
        reachable: true,
        httpStatus: error.response.status,
        ...error.response.data,
      };
    }

    throw error;
  }
}

export async function registerDeveloper(payload) {
  const response = await apiClient.post("/auth/register", payload);
  return response.data.data;
}

export async function loginDeveloper(payload) {
  const response = await apiClient.post("/auth/login", payload);
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get("/auth/me");
  return response.data.data.user;
}
