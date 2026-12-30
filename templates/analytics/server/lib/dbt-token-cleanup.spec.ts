import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deleteAppSecretIfVersion: vi.fn(async () => true),
  hasAppSecret: vi.fn(async () => false),
  readAppSecretVersion: vi.fn(async (): Promise<string | null> => "v1"),
  listWorkspaceConnections: vi.fn(),
  listeners: [] as Array<(event: unknown) => Promise<void>>,
}));

vi.mock("@agent-native/core/secrets", () => ({
  deleteAppSecretIfVersion: mocks.deleteAppSecretIfVersion,
  hasAppSecret: mocks.hasAppSecret,
  readAppSecretVersion: mocks.readAppSecretVersion,
}));
vi.mock("@agent-native/core/workspace-connections", () => ({
  listWorkspaceConnections: mocks.listWorkspaceConnections,
  registerWorkspaceConnectionLifecycleListener: (
    listener: (event: unknown) => Promise<void>,
  ) => {
    mocks.listeners.push(listener);
    return () => undefined;
  },
}));

await import("./dbt-token-cleanup");

const tokenRef = {
  key: "DBT_SEMANTIC_LAYER_TOKEN",
  scope: "org",
  scopeId: "org_test",
};
const deleted = (provider: string | null) => ({
  type: "connection-deleted",
  connectionId: "conn_1",
  provider,
  ownerEmail: "owner@example.test",
  orgId: "org_test",
});

describe("dbt token cleanup on connection delete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listWorkspaceConnections.mockResolvedValue([]);
  });

  it("deletes the org token when any path removes the last dbt row", async () => {
    await mocks.listeners[0]?.(deleted("dbt"));
    expect(mocks.deleteAppSecretIfVersion).toHaveBeenCalledWith(tokenRef, "v1");
  });

  it("deletes only the token version it read before checking for dbt rows", async () => {
    const { clearUnusedDbtToken } = await import("./dbt-token-cleanup");
    // A setup saved a new token after the read, so the versioned delete keeps it.
    mocks.deleteAppSecretIfVersion.mockResolvedValueOnce(false);
    mocks.hasAppSecret.mockResolvedValueOnce(true);
    await expect(clearUnusedDbtToken("org_test")).resolves.toBe("kept");
    expect(mocks.readAppSecretVersion.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.listWorkspaceConnections.mock.invocationCallOrder[0] ?? 0,
    );

    mocks.readAppSecretVersion.mockResolvedValueOnce(null);
    await expect(clearUnusedDbtToken("org_test")).resolves.toBe("absent");
    expect(mocks.deleteAppSecretIfVersion).toHaveBeenCalledTimes(1);
  });

  it("keeps the token while another dbt row uses it, or for other providers", async () => {
    mocks.listWorkspaceConnections.mockResolvedValue([{ id: "conn_2" }]);
    await mocks.listeners[0]?.(deleted("dbt"));
    mocks.listWorkspaceConnections.mockResolvedValue([]);
    await mocks.listeners[0]?.(deleted("hubspot"));
    await mocks.listeners[0]?.(deleted(null));

    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });

  it("logs a cleanup failure instead of rejecting the committed delete", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteAppSecretIfVersion.mockRejectedValueOnce(
      new Error("vault down"),
    );

    await expect(mocks.listeners[0]?.(deleted("dbt"))).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("dbt token cleanup failed for org org_test"),
      "vault down",
    );
    error.mockRestore();
  });
});
