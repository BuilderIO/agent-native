import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deleteAppSecretIfVersion: vi.fn(async () => true),
  hasAppSecret: vi.fn(async () => false),
  readAppSecretVersion: vi.fn(async (): Promise<string | null> => "v1"),
  deleteWorkspaceConnection: vi.fn(async () => true),
  listWorkspaceConnectionGrants: vi.fn(),
  listWorkspaceConnections: vi.fn(),
  resolveWorkspaceConnectionsForApp: vi.fn(),
  requireAnalyticsAdminContext: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, options?: { errorCode?: string }) => {
    throw Object.assign(new Error(message), options);
  },
}));
vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: () => "org_test",
  getRequestUserEmail: () => "owner@example.test",
}));
vi.mock("@agent-native/core/secrets", () => ({
  deleteAppSecretIfVersion: mocks.deleteAppSecretIfVersion,
  hasAppSecret: mocks.hasAppSecret,
  readAppSecretVersion: mocks.readAppSecretVersion,
}));
vi.mock("@agent-native/core/workspace-connections", () => ({
  deleteWorkspaceConnection: mocks.deleteWorkspaceConnection,
  listWorkspaceConnectionGrants: mocks.listWorkspaceConnectionGrants,
  listWorkspaceConnections: mocks.listWorkspaceConnections,
  registerWorkspaceConnectionLifecycleListener: vi.fn(),
  resolveWorkspaceConnectionsForApp: mocks.resolveWorkspaceConnectionsForApp,
}));
vi.mock("../server/lib/db-admin-connections.js", () => ({
  requireAnalyticsAdminContext: mocks.requireAnalyticsAdminContext,
}));

const { default: action } = await import("./disconnect-dbt-connection");

const row = {
  id: "conn_dbt_1",
  provider: "dbt",
  label: "dbt Cloud",
  allowedApps: ["analytics"],
};

describe("disconnect-dbt-connection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAnalyticsAdminContext.mockResolvedValue({
      userEmail: "owner@example.test",
      orgId: "org_test",
      role: "owner",
    });
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([row]);
    mocks.listWorkspaceConnections.mockResolvedValue([]);
    mocks.listWorkspaceConnectionGrants.mockResolvedValue([]);
  });

  it("deletes the connection and the org token no other dbt row uses", async () => {
    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: true,
      tokenRemoved: true,
    });
    expect(mocks.deleteWorkspaceConnection).toHaveBeenCalledWith("conn_dbt_1", {
      exclusiveToApp: "analytics",
    });
  });

  // oracle-change: the delete's lifecycle listener does the token cleanup; Disconnect no longer runs a second one (which could delete a token a new setup just saved) and reports a token left with no dbt row as the cleanup failure.
  it("reports a token the cleanup left behind without deleting it again", async () => {
    mocks.hasAppSecret.mockResolvedValueOnce(true);

    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: true,
      tokenRemoved: false,
      tokenCleanupError:
        "The dbt token is still saved though no dbt connection uses it.",
    });
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();

    mocks.hasAppSecret.mockRejectedValueOnce(new Error("vault down"));
    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: true,
      tokenRemoved: false,
      tokenCleanupError: "vault down",
    });
    expect(mocks.deleteWorkspaceConnection).toHaveBeenCalledWith("conn_dbt_1", {
      exclusiveToApp: "analytics",
    });
  });

  it("keeps the org token while another app's dbt row still uses it", async () => {
    mocks.hasAppSecret.mockResolvedValueOnce(true);
    mocks.listWorkspaceConnections.mockResolvedValue([
      { ...row, id: "conn_other_app", allowedApps: ["content"] },
    ]);

    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: true,
      tokenRemoved: false,
    });
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });

  it("refuses a non-admin and several connections before deleting anything", async () => {
    mocks.requireAnalyticsAdminContext.mockRejectedValueOnce(
      Object.assign(new Error("Admins only"), { errorCode: "forbidden" }),
    );
    await expect(action.run({}, {} as never)).rejects.toThrow("Admins only");

    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
      row,
      { ...row, id: "conn_dbt_2" },
    ]);
    await expect(action.run({}, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_ambiguous",
    });
    expect(mocks.deleteWorkspaceConnection).not.toHaveBeenCalled();
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });

  it("refuses a connection other apps also use, keeping it and the token", async () => {
    for (const shared of [
      { allowedApps: [] },
      { allowedApps: ["analytics", "content"] },
    ]) {
      mocks.resolveWorkspaceConnectionsForApp.mockResolvedValueOnce([
        { ...row, ...shared },
      ]);
      await expect(action.run({}, {} as never)).rejects.toMatchObject({
        errorCode: "dbt_connection_shared",
      });
    }
    mocks.listWorkspaceConnectionGrants.mockImplementation(
      async (options: { connectionId?: string }) =>
        options.connectionId === "conn_dbt_1"
          ? [{ connectionId: "conn_dbt_1", appId: "content" }]
          : [],
    );
    await expect(action.run({}, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_shared",
    });
    expect(mocks.deleteWorkspaceConnection).not.toHaveBeenCalled();
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });

  it("refuses while a connection limited to other people remains, alone or beside a visible one", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([]);
    mocks.listWorkspaceConnections.mockResolvedValue([row]);

    await expect(action.run({}, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_restricted",
    });
    expect(mocks.deleteWorkspaceConnection).not.toHaveBeenCalled();

    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([row]);
    mocks.listWorkspaceConnections.mockResolvedValue([
      row,
      { ...row, id: "conn_hidden" },
    ]);
    await expect(action.run({}, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_restricted",
    });
    expect(mocks.deleteWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("removes a token an earlier disconnect left behind once no dbt row remains", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([]);

    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: false,
      tokenRemoved: true,
    });
    expect(mocks.deleteWorkspaceConnection).not.toHaveBeenCalled();
    expect(mocks.deleteAppSecretIfVersion).toHaveBeenCalledWith(
      { key: "DBT_SEMANTIC_LAYER_TOKEN", scope: "org", scopeId: "org_test" },
      "v1",
    );

    mocks.deleteAppSecretIfVersion.mockClear();
    mocks.listWorkspaceConnections.mockResolvedValue([
      { ...row, id: "conn_other_app", allowedApps: ["content"] },
    ]);
    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: false,
      tokenRemoved: false,
    });
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });

  it("reports no token removed when there was none to remove", async () => {
    mocks.resolveWorkspaceConnectionsForApp.mockResolvedValue([]);
    mocks.readAppSecretVersion.mockResolvedValueOnce(null);

    await expect(action.run({}, {} as never)).resolves.toEqual({
      disconnected: false,
      tokenRemoved: false,
    });
    expect(mocks.deleteAppSecretIfVersion).not.toHaveBeenCalled();
  });
});
