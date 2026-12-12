import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deleteAppSecret: vi.fn(async () => true),
  hasAppSecret: vi.fn(async () => false),
  listWorkspaceConnections: vi.fn(),
  listeners: [] as Array<(event: unknown) => Promise<void>>,
}));

vi.mock("@agent-native/core/secrets", () => ({
  deleteAppSecret: mocks.deleteAppSecret,
  hasAppSecret: mocks.hasAppSecret,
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
    expect(mocks.deleteAppSecret).toHaveBeenCalledWith(tokenRef);
  });

  it("keeps the token while another dbt row uses it, or for other providers", async () => {
    mocks.listWorkspaceConnections.mockResolvedValue([{ id: "conn_2" }]);
    await mocks.listeners[0]?.(deleted("dbt"));
    mocks.listWorkspaceConnections.mockResolvedValue([]);
    await mocks.listeners[0]?.(deleted("hubspot"));
    await mocks.listeners[0]?.(deleted(null));

    expect(mocks.deleteAppSecret).not.toHaveBeenCalled();
  });

  it("logs a cleanup failure instead of rejecting the committed delete", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteAppSecret.mockRejectedValueOnce(new Error("vault down"));

    await expect(mocks.listeners[0]?.(deleted("dbt"))).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("dbt token cleanup failed for org org_test"),
      "vault down",
    );
    error.mockRestore();
  });
});
