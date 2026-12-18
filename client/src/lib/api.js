import axios from "axios";

export const apiBaseUrl =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 8000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const unauthorizedListeners = new Set();

export function onUnauthorizedResponse(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

apiClient.interceptors.request.use((requestConfig) => {
  const method = requestConfig.method?.toLowerCase();
  const csrfToken = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("featuregate_csrf="))
    ?.split("=")
    .slice(1)
    .join("=");

  if (csrfToken && ["post", "put", "patch", "delete"].includes(method)) {
    requestConfig.headers["X-CSRF-Token"] = decodeURIComponent(csrfToken);
  }
  return requestConfig;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || "";
    const isAuthProbe =
      url.includes("/v1/auth/me") ||
      url.includes("/v1/auth/login") ||
      url.includes("/v1/auth/register");

    if (status === 401 && !isAuthProbe) {
      for (const listener of unauthorizedListeners) {
        listener();
      }
    }
    return Promise.reject(error);
  },
);

/**
 * Extract a user-facing error message and field details from an Axios error.
 */
export function extractApiError(error, fallback = "Something went wrong") {
  const status = error?.response?.status ?? null;
  const payload = error?.response?.data?.error;
  if (payload?.message) {
    return {
      message: payload.message,
      details: Array.isArray(payload.details) ? payload.details : [],
      status,
    };
  }

  if (!error?.response && error?.code === "ECONNABORTED") {
    return {
      message: "Request timed out. Check that the FeatureGate server is responsive.",
      details: [],
      status: null,
    };
  }

  if (!error?.response && error?.code === "ERR_NETWORK") {
    return {
      message: "Cannot connect to the FeatureGate server. Check that the API is running.",
      details: [],
      status: null,
    };
  }

  return {
    message: error?.message || fallback,
    details: [],
    status,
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
  const response = await apiClient.post("/v1/auth/register", payload);
  return response.data.data;
}

export async function loginDeveloper(payload) {
  const response = await apiClient.post("/v1/auth/login", payload);
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get("/v1/auth/me");
  return response.data.data.user;
}

export async function logoutDeveloper() {
  await apiClient.post("/v1/auth/logout");
}
