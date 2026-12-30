import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveWorkspaceConnectionForApp = vi.fn();
const resolveWorkspaceConnectionCredentialForApp = vi.fn();
const resolveCredentialDetailed = vi.fn();
const describeCredentialScopeGap = vi.fn();
const credentialContext = { userEmail: "ada@example.test", orgId: "org-1" };

vi.mock("../credentials/index.js", () => ({
  assertCredentialCanReachEndpoint: vi.fn(),
  describeCredentialScopeGap,
  resolveCredentialDetailed,
}));

vi.mock("../extensions/url-safety.js", () => ({
  createSsrfSafeDispatcher: vi.fn(),
  isBlockedExtensionUrlWithDns: vi.fn(),
}));

vi.mock("../oauth-tokens/index.js", () => ({
  deleteOAuthTokens: vi.fn(),
  listOAuthAccountsByOwner: vi.fn(),
  resolveOAuthTokenBundleAccess: vi.fn(),
  saveOAuthTokens: vi.fn(),
}));

vi.mock("../server/credential-provider.js", () => ({
  resolveSecret: vi.fn(),
}));

vi.mock("../server/request-context.js", () => ({
  getCredentialContext: () => credentialContext,
}));

vi.mock("../workspace-connections/credentials.js", () => ({
  resolveWorkspaceConnectionCredentialForApp,
}));

vi.mock("../workspace-connections/store.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../workspace-connections/store.js")
  >()),
  resolveWorkspaceConnectionForApp,
}));

const { createProviderApiRuntime, listProviderApiIdsForTemplateUse } =
  await import("./index.js");

describe("Slides Notion connection requests", () => {
  it("includes Notion in the Slides provider API catalog", () => {
    expect(listProviderApiIdsForTemplateUse("slides")).toContain("notion");
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: false,
      connection: null,
      appAccess: null,
      reason: "No matching workspace connection.",
    });
    resolveWorkspaceConnectionCredentialForApp.mockResolvedValue({
      available: false,
      value: undefined,
      provenance: null,
    });
    resolveCredentialDetailed.mockResolvedValue(undefined);
    describeCredentialScopeGap.mockResolvedValue(null);
  });

  it("requests a Notion connection before reading page markdown", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const runtime = createProviderApiRuntime({
      appId: "slides",
      providerIds: ["notion"],
      getCredentialContext: () => credentialContext,
    });

    const failure = await runtime
      .executeRequest({
        provider: "notion",
        method: "GET",
        path: "/pages/page-id/markdown",
      })
      .catch((error) => error);

    expect(failure).toMatchObject({
      agentConnectionRequired: true,
      provider: "notion",
      reason: "connect",
      appId: "slides",
      source: {
        id: "notion",
        kind: "workspace_connection",
        label: "Notion",
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
