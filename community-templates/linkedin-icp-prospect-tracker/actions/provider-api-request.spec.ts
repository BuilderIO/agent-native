import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const executeRequest = vi.fn();

vi.mock("@agent-native/core/provider-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/provider-api")>()),
  createProviderApiRuntime: () => ({ executeRequest }),
  registerProviderApiActionRuntime: vi.fn(),
}));

const { default: action, requiresProviderApiApproval } =
  await import("./provider-api-request");

describe("provider-api-request", () => {
  beforeEach(() => {
    executeRequest.mockReset();
    vi.stubEnv("AGENT_USER_EMAIL", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses an anonymous read before calling the provider", async () => {
    await expect(
      action.run({ provider: "slack", method: "GET", path: "/auth.test" }),
    ).rejects.toMatchObject({ statusCode: 401, errorCode: "unauthorized" });
    expect(executeRequest).not.toHaveBeenCalled();
  });

  it("routes Slack reads through the shared provider runtime", async () => {
    executeRequest.mockResolvedValue({ ok: true, team: "Example" });

    await expect(
      runWithRequestContext(
        { userEmail: "reader@example.test", orgId: "org-fixture" },
        () =>
          action.run({ provider: "slack", method: "GET", path: "/auth.test" }),
      ),
    ).resolves.toEqual({ ok: true, team: "Example" });
    expect(executeRequest).toHaveBeenCalledWith({
      provider: "slack",
      method: "GET",
      path: "/auth.test",
    });
  });

  it("requires approval for provider writes", () => {
    expect(requiresProviderApiApproval({ method: "GET" })).toBe(false);
    expect(requiresProviderApiApproval({ method: "HEAD" })).toBe(false);
    expect(requiresProviderApiApproval({ method: "POST" })).toBe(true);
  });
});
