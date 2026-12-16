import { describe, expect, it } from "vitest";

import { appSetupStep } from "./app-setup-progress";

describe("appSetupStep", () => {
  it("maps container messages to plain steps and hides unknown text", () => {
    expect(appSetupStep("Installing dependencies")).toBe(1);
    expect(appSetupStep("Starting the dev server")).toBe(2);
    expect(appSetupStep("Cloning repo")).toBe(0);
    expect(appSetupStep(undefined)).toBe(0);
  });
});
