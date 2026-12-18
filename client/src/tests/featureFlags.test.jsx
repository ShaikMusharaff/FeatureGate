import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FeatureFlagCard from "../components/flags/FeatureFlagCard.jsx";
import { useFeatureFlags } from "../hooks/useFeatureFlags.js";
import * as featureFlagService from "../services/featureFlagService.js";

const devEnv = { _id: "env-dev", name: "Development", key: "development" };
const prodEnv = { _id: "env-prod", name: "Production", key: "production" };

function buildFlag(overrides = {}) {
  return {
    _id: "flag-1",
    name: "AI Chatbot",
    key: "ai_chatbot",
    description: "Career assistant",
    updatedAt: "2026-12-18T10:00:00.000Z",
    configurations: [
      { environmentId: "env-dev", enabled: true, rolloutPercentage: 25 },
      { environmentId: "env-prod", enabled: false, rolloutPercentage: 50 },
    ],
    ...overrides,
  };
}

describe("FeatureFlagCard and useFeatureFlags", () => {
  it("tracks unsaved rollout drafts, resets on Cancel, and does not call API on slider drag", () => {
    const onConfiguration = vi.fn();
    render(
      <FeatureFlagCard
        flag={buildFlag()}
        environment={devEnv}
        onConfiguration={onConfiguration}
        onViewHistory={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const numberInput = screen.getByLabelText(/AI Chatbot rollout percentage in Development/i);
    fireEvent.change(numberInput, { target: { value: "60" } });

    expect(screen.getByText("Unsaved")).toBeInTheDocument();
    expect(onConfiguration).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Unsaved")).not.toBeInTheDocument();
    expect(numberInput).toHaveValue(25);
    expect(onConfiguration).not.toHaveBeenCalled();
  });

  it("requires ConfirmDialog confirmation with before/after details for Production toggles", async () => {
    const onConfiguration = vi.fn().mockResolvedValue({});
    render(
      <FeatureFlagCard
        flag={buildFlag()}
        environment={prodEnv}
        onConfiguration={onConfiguration}
        onViewHistory={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const toggle = screen.getByRole("switch", {
      name: /Enable AI Chatbot in Production/i,
    });
    fireEvent.click(toggle);

    expect(onConfiguration).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("Enable flag in Production?");
    expect(screen.getByRole("dialog")).toHaveTextContent("Disabled");
    expect(screen.getByRole("dialog")).toHaveTextContent("Enabled");

    fireEvent.click(screen.getByRole("button", { name: "Enable in Production" }));
    await waitFor(() => {
      expect(onConfiguration).toHaveBeenCalledWith({ enabled: true });
    });
  });

  it("disables controls when flag lacks a configuration for the selected environment", () => {
    render(
      <FeatureFlagCard
        flag={buildFlag({ configurations: [] })}
        environment={devEnv}
        onConfiguration={vi.fn()}
        onViewHistory={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/Configuration unavailable for this environment/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: /Enable AI Chatbot in Development/i }),
    ).toBeDisabled();
  });

  it("aborts and ignores stale flag responses when switching projectId", async () => {
    let resolveProjectA;
    const projectAPromise = new Promise((resolve) => {
      resolveProjectA = resolve;
    });

    const spy = vi
      .spyOn(featureFlagService, "fetchFeatureFlags")
      .mockImplementation((projectId, signal) => {
        if (projectId === "proj-a") {
          return new Promise((resolve, reject) => {
            signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
            projectAPromise.then(resolve);
          });
        }
        return Promise.resolve([{ _id: "flag-b", name: "Project B Flag", configurations: [] }]);
      });

    function Probe({ projectId }) {
      const { flags } = useFeatureFlags(projectId);
      return <div>{flags.map((f) => f.name).join(",")}</div>;
    }

    const { rerender } = render(<Probe projectId="proj-a" />);
    rerender(<Probe projectId="proj-b" />);

    await waitFor(() => {
      expect(screen.getByText("Project B Flag")).toBeInTheDocument();
    });

    resolveProjectA([{ _id: "flag-a", name: "Project A Flag", configurations: [] }]);
    await waitFor(() => {
      expect(screen.getByText("Project B Flag")).toBeInTheDocument();
      expect(screen.queryByText("Project A Flag")).not.toBeInTheDocument();
    });

    spy.mockRestore();
  });
});
