import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appStateGet: vi.fn(),
  appStateGetMany: vi.fn(),
  appStateDelete: vi.fn(),
  resolveCredential: vi.fn(),
  saveCredential: vi.fn(),
  deleteCredential: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@agent-native/core/application-state", () => ({
  appStateGet: mocks.appStateGet,
  appStateGetMany: mocks.appStateGetMany,
  appStateDelete: mocks.appStateDelete,
}));
vi.mock("@agent-native/core/credentials", () => ({
  resolveCredential: mocks.resolveCredential,
  saveCredential: mocks.saveCredential,
  deleteCredential: mocks.deleteCredential,
}));
vi.mock("@agent-native/core/server", () => ({
  getSession: mocks.getSession,
}));

import {
  integrationContextFor,
  readIntegrationKey,
  readIntegrationStatuses,
  saveIntegrationKey,
  deleteIntegrationKey,
} from "./integration-keys";

const ctx = { userEmail: "user@example.com", orgId: "org-1" };

describe("integration keys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveCredential.mockResolvedValue(undefined);
    mocks.appStateGet.mockResolvedValue(null);
  });

  it("saves to the credential store at user scope and never writes application state", async () => {
    await saveIntegrationKey("apollo", "example-apollo-key", ctx);

    expect(mocks.saveCredential).toHaveBeenCalledWith(
      "APOLLO_API_KEY",
      "example-apollo-key",
      { ...ctx, scope: "user" },
    );
    expect(mocks.appStateGet).not.toHaveBeenCalled();
  });

  it("saves HubSpot under the token HubSpot's provider API runtime resolves", async () => {
    await saveIntegrationKey("hubspot", "example-hubspot-key", ctx);

    expect(mocks.saveCredential).toHaveBeenCalledWith(
      "HUBSPOT_PRIVATE_APP_TOKEN",
      "example-hubspot-key",
      { ...ctx, scope: "user" },
    );
  });

  it("deletes only the user-scope credential row", async () => {
    await deleteIntegrationKey("pylon", ctx);

    expect(mocks.deleteCredential).toHaveBeenCalledWith("PYLON_API_KEY", {
      ...ctx,
      scope: "user",
    });
  });

  it("reads the credential store with the caller's org context", async () => {
    mocks.resolveCredential.mockResolvedValue("stored-key");

    await expect(readIntegrationKey("gong", ctx)).resolves.toBe("stored-key");

    expect(mocks.resolveCredential).toHaveBeenCalledWith("GONG_API_KEY", ctx);
    expect(mocks.appStateGet).not.toHaveBeenCalled();
  });

  it("never reads a legacy application-state row, which carries no organization", async () => {
    // Where an older version kept these keys: a bare email, in no org.
    const legacy = new Map([["user@example.com:apollo", { apiKey: "legacy" }]]);
    mocks.appStateGet.mockImplementation(
      async (sessionId: string, key: string) =>
        legacy.get(`${sessionId}:${key}`) ?? null,
    );
    mocks.appStateGetMany.mockResolvedValue({ apollo: { apiKey: "legacy" } });

    for (const orgId of ["org-1", "org-2", null]) {
      const other = { userEmail: "user@example.com", orgId };
      await expect(
        readIntegrationKey("apollo", other),
      ).resolves.toBeUndefined();
      await expect(readIntegrationStatuses(other)).resolves.toEqual({
        apollo: false,
        hubspot: false,
        gong: false,
        pylon: false,
      });
    }
    expect(mocks.appStateGet).not.toHaveBeenCalled();
    expect(mocks.appStateGetMany).not.toHaveBeenCalled();
  });

  it("keeps a credential saved in one org out of another org for the same email", async () => {
    mocks.resolveCredential.mockImplementation(
      async (_key: string, c: { orgId: string | null }) =>
        c.orgId === "org-1" ? "org-1-key" : undefined,
    );

    await expect(readIntegrationKey("gong", ctx)).resolves.toBe("org-1-key");
    await expect(
      readIntegrationKey("gong", { ...ctx, orgId: "org-2" }),
    ).resolves.toBeUndefined();
    await expect(
      readIntegrationKey("gong", { ...ctx, orgId: null }),
    ).resolves.toBeUndefined();
  });

  it("reports no key when nobody is signed in", async () => {
    await expect(readIntegrationKey("gong", null)).resolves.toBeUndefined();

    expect(mocks.resolveCredential).not.toHaveBeenCalled();
    expect(mocks.appStateGet).not.toHaveBeenCalled();
  });

  it("does not hide a credential store failure as a missing key", async () => {
    mocks.resolveCredential.mockRejectedValue(new Error("store unreadable"));

    await expect(readIntegrationKey("apollo", ctx)).rejects.toThrow(
      "store unreadable",
    );
  });

  it("reports a provider connected from the credential store without returning a key", async () => {
    mocks.resolveCredential.mockImplementation(async (key: string) =>
      key === "HUBSPOT_PRIVATE_APP_TOKEN" ? "stored-hubspot-key" : undefined,
    );

    const statuses = await readIntegrationStatuses(ctx);

    expect(statuses).toEqual({
      apollo: false,
      hubspot: true,
      gong: false,
      pylon: false,
    });
    expect(JSON.stringify(statuses)).not.toContain("key");
  });

  it("resolves the credential context from the session", async () => {
    mocks.getSession.mockResolvedValue({
      email: "user@example.com",
      orgId: "org-1",
    });
    await expect(integrationContextFor({} as never)).resolves.toEqual(ctx);

    mocks.getSession.mockResolvedValue(null);
    await expect(integrationContextFor({} as never)).resolves.toBeNull();
  });
});
