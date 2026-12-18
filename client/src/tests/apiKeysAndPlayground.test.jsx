import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ApiKeyDialog from "../components/evaluation/ApiKeyDialog.jsx";
import EvaluationPlayground from "../components/evaluation/EvaluationPlayground.jsx";
import * as evaluationService from "../services/evaluationService.js";
import * as featureFlagService from "../services/featureFlagService.js";

const prodEnv = { _id: "env-prod", name: "Production", key: "production" };

describe("ApiKeyDialog and EvaluationPlayground", () => {
  it("shows API key secret once, clears it on close, and does not rebind keydown listener on typing", async () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const createSpy = vi
      .spyOn(evaluationService, "createEnvironmentApiKey")
      .mockResolvedValue({
        id: "key-1",
        name: "JobNest backend",
        apiKey: "fg_live_secret_value_123456",
      });
    const onClose = vi.fn();
    const onCreated = vi.fn().mockResolvedValue(undefined);

    render(
      <ApiKeyDialog
        projectId="proj-1"
        environment={prodEnv}
        onClose={onClose}
        onCreated={onCreated}
      />,
    );

    const keydownCallsBeforeTyping = addSpy.mock.calls.filter(
      ([type]) => type === "keydown",
    ).length;

    const input = screen.getByLabelText("Key name");
    fireEvent.change(input, { target: { value: "JobNest" } });
    fireEvent.change(input, { target: { value: "JobNest backend" } });

    const keydownCallsAfterTyping = addSpy.mock.calls.filter(
      ([type]) => type === "keydown",
    ).length;
    expect(keydownCallsAfterTyping).toBe(keydownCallsBeforeTyping);

    fireEvent.click(screen.getByRole("button", { name: /Generate key/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue("fg_live_secret_value_123456")).toBeInTheDocument();
    });
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: /Done and clear secret/i }));
    expect(onClose).toHaveBeenCalledOnce();

    addSpy.mockRestore();
    createSpy.mockRestore();
  });

  it("renders deterministic bucket explanation and locks controls while evaluating", async () => {
    vi.spyOn(featureFlagService, "fetchFeatureFlags").mockResolvedValue([
      { _id: "flag-1", name: "AI Chatbot", key: "ai_chatbot", configurations: [] },
    ]);

    let resolveEval;
    vi.spyOn(evaluationService, "evaluateInPlayground").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEval = resolve;
        }),
    );

    render(
      <MemoryRouter>
        <EvaluationPlayground projectId="proj-1" environment={prodEnv} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Feature flag")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Dummy user ID"), {
      target: { value: "user-42" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Evaluate/i }));

    expect(screen.getByLabelText("Feature flag")).toBeDisabled();
    expect(screen.getByLabelText("Dummy user ID")).toBeDisabled();

    resolveEval({
      flagKey: "ai_chatbot",
      enabled: true,
      reason: "INCLUDED_IN_ROLLOUT",
      configuredEnabled: true,
      rolloutPercentage: 25,
      bucket: 18,
    });

    await waitFor(() => {
      expect(
        screen.getByText(
          "User belongs to bucket 18. The configured rollout is 25%, so this user is included.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText("Feature flag")).not.toBeDisabled();
  });
});
