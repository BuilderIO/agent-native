import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveWorkspaceConnectionForApp = vi.fn();

vi.mock("../workspace-connections/store.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../workspace-connections/store.js")
  >()),
  resolveWorkspaceConnectionForApp,
}));

const { createProviderApiRuntime } = await import("./index.js");

describe("Google Sheets provider API connection ownership", () => {
  beforeEach(() => {
    resolveWorkspaceConnectionForApp.mockReset();
    resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: false,
      connection: null,
      appAccess: { available: false },
      reason: "No connection for this user.",
    });
  });

  it("owner-filters implicit and explicit connection lookups to the caller", async () => {
    const runtime = createProviderApiRuntime({
      appId: "analytics",
      providerIds: ["google_sheets"],
      getCredentialContext: () => ({
        userEmail: "ada@example.com",
        orgId: "org-1",
      }),
    });

    await runtime
      .executeRequest({ provider: "google_sheets", path: "/spreadsheets" })
      .catch(() => undefined);
    await runtime
      .executeRequest({
        provider: "google_sheets",
        path: "/spreadsheets",
        connectionId: "foreign-sheets-connection",
      })
      .catch(() => undefined);

    const tokenLookups = resolveWorkspaceConnectionForApp.mock.calls
      .map(([args]) => args)
      .filter((args) => args.requireConnected === true);
    expect(tokenLookups.map((args) => args.connectionId)).toEqual([
      undefined,
      "foreign-sheets-connection",
    ]);
    for (const args of tokenLookups) {
      expect(args).toMatchObject({
        provider: "google_sheets",
        connectionOwnerEmail: "ada@example.com",
      });
    }
  });
});
