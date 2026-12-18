import { afterEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";

const mocks = vi.hoisted(() => ({ execute: vi.fn() }));

vi.mock("../db/client.js", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));

vi.mock(import("./request-org-cache.js"), async (importOriginal) => ({
  getCachedWorkspaceAccess: () => undefined,
  rememberWorkspaceAccess: vi.fn(),
  workspaceAccessGenerationNow: () => 0,
  ...(await importOriginal()),
}));

import { invalidateMemberOrgCaches } from "./request-org-cache.js";
import { checkWorkspaceAppAccess } from "./workspace-app-access.js";

const registryEntry = { id: "analytics", orgEnabled: false };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  invalidateMemberOrgCaches();
  resetAppConfigForTests();
  mocks.execute.mockReset();
});

describe("hosted workspace app registry target", () => {
  it("requests the caller's app and still denies it when disabled", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([registryEntry]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      checkWorkspaceAppAccess("analytics", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(false);

    const registryUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(registryUrl.pathname).toBe(
      "/_agent-native/actions/list-workspace-apps",
    );
    expect(registryUrl.searchParams.get("includeAgentCards")).toBe("false");
    expect(registryUrl.searchParams.get("audience")).toBe("all");
    expect(registryUrl.searchParams.get("appId")).toBe("analytics");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
