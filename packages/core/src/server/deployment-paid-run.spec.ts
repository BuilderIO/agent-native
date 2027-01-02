import { beforeEach, describe, expect, it, vi } from "vitest";

import { GATEWAY_UNAVAILABLE_VISITOR_MESSAGE } from "../agent/engine/credential-errors.js";
import { didDeploymentPayForRun } from "./deployment-paid-run.js";

const mocks = vi.hoisted(() => ({
  configured: true,
  getLastTerminalRunEvent: vi.fn(),
}));

vi.mock("./credential-provider.js", () => ({
  isBuilderGatewayDeployConfigured: () => mocks.configured,
}));
vi.mock("../agent/run-store.js", () => ({
  getLastTerminalRunEvent: mocks.getLastTerminalRunEvent,
}));

const unverified = {
  runId: "run-1",
  terminalReason: "error:email_verification_required",
};

describe("didDeploymentPayForRun", () => {
  beforeEach(() => {
    mocks.configured = true;
    mocks.getLastTerminalRunEvent.mockReset();
  });

  it.each([
    ["the site's key", GATEWAY_UNAVAILABLE_VISITOR_MESSAGE, true],
    ["the reader's own connection", "Verify an email in this space.", false],
  ])(
    "tells from the stored error that an unverified email came from %s",
    async (_payer, error, paid) => {
      mocks.getLastTerminalRunEvent.mockResolvedValue({
        seq: 3,
        event: { type: "error", error },
      });
      expect(await didDeploymentPayForRun(unverified)).toBe(paid);
    },
  );

  it("assumes the site paid when the error was not stored", async () => {
    mocks.getLastTerminalRunEvent.mockResolvedValue(null);
    expect(await didDeploymentPayForRun(unverified)).toBe(true);
  });

  it("is false without a site key and true for other endings, without a read", async () => {
    expect(
      await didDeploymentPayForRun({ runId: "run-1", terminalReason: "done" }),
    ).toBe(true);
    mocks.configured = false;
    expect(await didDeploymentPayForRun(unverified)).toBe(false);
    expect(mocks.getLastTerminalRunEvent).not.toHaveBeenCalled();
  });
});
