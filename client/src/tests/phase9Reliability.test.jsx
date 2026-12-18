import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuditHistory from "../components/audit/AuditHistory.jsx";
import ErrorBoundary from "../components/common/ErrorBoundary.jsx";
import Header from "../components/layout/Header.jsx";
import ProjectDialog from "../components/projects/ProjectDialog.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { ProjectProvider } from "../context/ProjectContext.jsx";
import { ThemeProvider } from "../context/ThemeContext.jsx";
import { apiClient, extractApiError, onUnauthorizedResponse } from "../lib/api.js";
import LoginPage from "../pages/LoginPage.jsx";
import * as auditService from "../services/auditService.js";

describe("Phase 9 frontend reliability, security, and accessibility regressions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = "featuregate_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("extracts timeout and network errors cleanly and injects X-CSRF-Token only on mutations", async () => {
    expect(extractApiError({ code: "ECONNABORTED", message: "timeout of 8000ms exceeded" }).message)
      .toContain("Request timed out");
    expect(extractApiError({ code: "ERR_NETWORK" }).message)
      .toContain("Cannot connect to the FeatureGate server");

    document.cookie = "featuregate_csrf=csrf%2Btoken%3D1; path=/";
    const [requestHandler] = apiClient.interceptors.request.handlers;
    const getConfig = await requestHandler.fulfilled({ method: "get", headers: {} });
    expect(getConfig.headers["X-CSRF-Token"]).toBeUndefined();

    const postConfig = await requestHandler.fulfilled({ method: "post", headers: {} });
    expect(postConfig.headers["X-CSRF-Token"]).toBe("csrf+token=1");

    const listener = vi.fn();
    const unsubscribe = onUnauthorizedResponse(listener);
    const [responseHandler] = apiClient.interceptors.response.handlers;
    await expect(
      responseHandler.rejected({ response: { status: 401 }, config: { url: "/v1/auth/me" } }),
    ).rejects.toBeDefined();
    expect(listener).not.toHaveBeenCalled();

    await expect(
      responseHandler.rejected({ response: { status: 401 }, config: { url: "/v1/projects" } }),
    ).rejects.toBeDefined();
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it("catches child render errors cleanly inside ErrorBoundary", () => {
    const spyError = vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;

    function Bomb() {
      if (shouldThrow) throw new Error("Render crash");
      return <div>Recovered view</div>;
    }

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(screen.getByText("Recovered view")).toBeInTheDocument();
    spyError.mockRestore();
  });

  it("restores trigger focus when closing ProjectDialog", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            New project
          </button>
          {open ? (
            <ProjectDialog
              mode="create"
              onClose={() => setOpen(false)}
              onSaved={vi.fn()}
            />
          ) : null}
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "New project" });
    trigger.focus();
    fireEvent.click(trigger);

    expect(screen.getByLabelText("Project name")).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("validates AuditHistory date range on the client without hitting the API", async () => {
    const fetchSpy = vi
      .spyOn(auditService, "fetchProjectAuditLogs")
      .mockResolvedValue({
        logs: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      });

    render(<AuditHistory projectId="proj-1" environments={[]} />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-20" } });
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-10" } });

    expect(await screen.findByText(/cannot be later than/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("preserves redirect query parameters in LoginPage and prevents duplicate logout clicks in Header", async () => {
    let resolveLogout;
    vi.spyOn(apiClient, "get").mockResolvedValueOnce({
      data: { data: { user: null } },
    });
    const postSpy = vi.spyOn(apiClient, "post").mockImplementation((url) => {
      if (url === "/v1/auth/login") {
        return Promise.resolve({
          data: { data: { user: { id: "u1", name: "Musharaff", email: "dev@example.com" } } },
        });
      }
      if (url === "/v1/auth/logout") {
        return new Promise((resolve) => {
          resolveLogout = () => resolve({ data: { success: true } });
        });
      }
      return Promise.resolve({ data: {} });
    });

    function LocationEcho() {
      const loc = useLocation();
      return <div>Dest: {loc.pathname}{loc.search}</div>;
    }

    render(
      <MemoryRouter
        initialEntries={[
          { pathname: "/login", state: { from: { pathname: "/projects/p1/flags", search: "?environment=production" } } },
        ]}
      >
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/projects/:projectId/flags" element={<LocationEcho />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "dev@example.com" } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "Secret123!" } });
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Dest: /projects/p1/flags?environment=production")).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <ThemeProvider>
          <AuthProvider>
            <ProjectProvider>
              <Header onOpenSidebar={vi.fn()} />
            </ProjectProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>,
    );

    const signOutBtn = await screen.findByRole("button", { name: /sign out/i });
    fireEvent.click(signOutBtn);
    fireEvent.click(signOutBtn);

    const logoutCalls = postSpy.mock.calls.filter(([url]) => url === "/v1/auth/logout");
    expect(logoutCalls).toHaveLength(1);
    expect(signOutBtn).toBeDisabled();
    resolveLogout();
  });
});
