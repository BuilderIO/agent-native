import { ActionContractError } from "@agent-native/core/action";
import type { OnboardingStep } from "@agent-native/core/onboarding";
import { describe, expect, it, vi } from "vitest";

import { registerDispatchOnboardingSteps } from "./onboarding-steps.js";

const mocks = vi.hoisted(() => ({
  steps: new Map<string, OnboardingStep>(),
  list: vi.fn(),
}));
vi.mock("@agent-native/core/onboarding", () => ({
  registerOnboardingStep: (step: OnboardingStep) =>
    mocks.steps.set(step.id, step),
}));
vi.mock("@agent-native/core/integrations", () => ({
  listIntegrationInstallations: vi.fn(),
}));
vi.mock("./app-creation-store.js", () => ({ listWorkspaceApps: mocks.list }));

describe("first workspace app status", () => {
  registerDispatchOnboardingSteps();
  const step = mocks.steps.get("dispatch:create-first-app");
  if (!step) throw new Error("Missing first app step");
  it.each([
    "workspace_app_access_unavailable",
    "workspace_gateway_timeout",
    "workspace_gateway_unavailable",
  ])("propagates %s and checks again on recovery", async (errorCode) => {
    const outage = new ActionContractError(
      "Workspace app access is temporarily unavailable.",
      { statusCode: 503, errorCode },
    );
    mocks.list
      .mockRejectedValueOnce(outage)
      .mockResolvedValueOnce([{ isDispatch: false }]);
    await expect(step.isComplete()).rejects.toBe(outage);
    expect(await step.isComplete()).toBe(true);
  });
  it("surfaces a permanent access record failure without reporting an incomplete step", async () => {
    const failure = new ActionContractError("Access record failed", {
      statusCode: 500,
      errorCode: "workspace_app_access_record_failed",
    });
    mocks.list.mockRejectedValueOnce(failure);
    await expect(step.isComplete()).rejects.toBe(failure);
  });
  it("leaves denied and Dispatch-only accounts incomplete", async () => {
    mocks.list
      .mockRejectedValueOnce(
        new ActionContractError("Denied", {
          statusCode: 403,
          errorCode: "forbidden",
        }),
      )
      .mockResolvedValueOnce([{ isDispatch: true }]);
    expect(await step.isComplete()).toBe(false);
    expect(await step.isComplete()).toBe(false);
  });
});
