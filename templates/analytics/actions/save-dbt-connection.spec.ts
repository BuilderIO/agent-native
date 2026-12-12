import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getRequestOrgId: vi.fn(() => "org_test"),
  getRequestUserEmail: vi.fn(() => "owner@example.test"),
  hasAppSecret: vi.fn(async () => true),
  listAppSecretSummaries: vi.fn(),
  clearUnusedDbtToken: vi.fn(async () => true),
  listWorkspaceConnectionsForApp: vi.fn(),
  listWorkspaceConnections: vi.fn(),
  listWorkspaceConnectionGrants: vi.fn(),
  upsertWorkspaceConnection: vi.fn(),
  requireAnalyticsAdminContext: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string, options?: { errorCode?: string }) => {
    throw Object.assign(new Error(message), options);
  },
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: mocks.getRequestOrgId,
  getRequestUserEmail: mocks.getRequestUserEmail,
}));

vi.mock("@agent-native/core/secrets", () => ({
  hasAppSecret: mocks.hasAppSecret,
  listAppSecretSummaries: mocks.listAppSecretSummaries,
}));

vi.mock("../server/lib/dbt-token-cleanup.js", () => ({
  clearUnusedDbtToken: mocks.clearUnusedDbtToken,
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  listWorkspaceConnections: mocks.listWorkspaceConnections,
  listWorkspaceConnectionGrants: mocks.listWorkspaceConnectionGrants,
  resolveWorkspaceConnectionsForApp: mocks.listWorkspaceConnectionsForApp,
  upsertWorkspaceConnection: mocks.upsertWorkspaceConnection,
}));

vi.mock("../server/lib/db-admin-connections.js", () => ({
  requireAnalyticsAdminContext: mocks.requireAnalyticsAdminContext,
}));

const { default: action } = await import("./save-dbt-connection");

const validInput = {
  environmentId: "123456",
  semanticLayerBaseUrl: "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
};

const existingRow = {
  id: "conn_dbt_1",
  provider: "dbt",
  label: "Finance dbt",
  accountId: "acct_1",
  accountLabel: "Builder dbt",
  status: "disabled",
  scopes: ["semantic-layer"],
  config: {
    // Same account as validInput: only the environment changes on re-save.
    semanticLayerBaseUrl:
      "https://ab123.semantic-layer.us1.dbt.com/api/graphql?old=1",
    semanticLayerEnvironmentId: "999",
  },
  allowedApps: ["analytics", "design"],
  allowedUsers: ["ops@example.test"],
  allowedUserGroups: ["group_finance"],
  credentialRefs: [],
};

describe("save-dbt-connection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRequestOrgId.mockReturnValue("org_test");
    mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
    mocks.requireAnalyticsAdminContext.mockResolvedValue({
      userEmail: "owner@example.test",
      orgId: "org_test",
      role: "owner",
    });
    mocks.hasAppSecret.mockResolvedValue(true);
    mocks.clearUnusedDbtToken.mockResolvedValue(true);
    mocks.listAppSecretSummaries.mockResolvedValue([
      { key: "DBT_SEMANTIC_LAYER_TOKEN", updatedAt: Date.now() },
    ]);
    mocks.listWorkspaceConnectionsForApp.mockResolvedValue([]);
    mocks.listWorkspaceConnections.mockResolvedValue([]);
    mocks.listWorkspaceConnectionGrants.mockResolvedValue([]);
    mocks.upsertWorkspaceConnection.mockImplementation(async (input) => ({
      ...input,
      id: input.id ?? "conn_new",
      status: input.status,
    }));
  });

  it("rejects a non-admin before validating or writing anything", async () => {
    mocks.requireAnalyticsAdminContext.mockRejectedValueOnce(
      new Error(
        "Only organization owners and admins can use Analytics admin tools.",
      ),
    );

    await expect(action.run(validInput, {} as never)).rejects.toThrow(
      "Only organization owners and admins",
    );
    expect(mocks.hasAppSecret).not.toHaveBeenCalled();
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("rejects a save when the org token secret has not been saved yet", async () => {
    mocks.hasAppSecret.mockResolvedValueOnce(false);

    await expect(action.run(validInput, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_token_required",
      statusCode: 409,
    });
    expect(mocks.hasAppSecret).toHaveBeenCalledWith({
      key: "DBT_SEMANTIC_LAYER_TOKEN",
      scope: "org",
      scopeId: "org_test",
    });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("rejects a non-digit environment ID", async () => {
    await expect(
      action.run({ ...validInput, environmentId: "12a" }, {} as never),
    ).rejects.toMatchObject({ errorCode: "dbt_environment_invalid" });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it.each([
    ["plain http", "http://semantic-layer.cloud.getdbt.com/api/graphql"],
    ["a non-dbt host", "https://api.example.test/api/graphql"],
    ["a lookalike suffix", "https://evilgetdbt.com/api/graphql"],
    [
      "a dbt name as a subdomain of another host",
      "https://dbt.com.example.test/api",
    ],
    [
      "embedded credentials",
      "https://user:pass@semantic-layer.cloud.getdbt.com/api/graphql",
    ],
    ["not a URL", "semantic-layer.cloud.getdbt.com"],
  ])("rejects a base URL with %s", async (_label, semanticLayerBaseUrl) => {
    await expect(
      action.run({ ...validInput, semanticLayerBaseUrl }, {} as never),
    ).rejects.toMatchObject({ errorCode: "dbt_base_url_invalid" });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("upserts the dbt connection with the expected config and credential ref", async () => {
    await expect(action.run(validInput, {} as never)).resolves.toEqual({
      connectionId: "conn_new",
      status: "connected",
      environmentId: "123456",
      semanticLayerBaseUrl:
        "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
    });
    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith({
      id: undefined,
      provider: "dbt",
      label: "dbt Cloud",
      accountId: null,
      accountLabel: null,
      status: "connected",
      scopes: [],
      config: {
        semanticLayerBaseUrl:
          "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
        semanticLayerEnvironmentId: "123456",
      },
      allowedApps: ["analytics"],
      allowedUsers: [],
      allowedUserGroups: [],
      credentialRefs: [
        { key: "DBT_SEMANTIC_LAYER_TOKEN", scope: "org", provider: "dbt" },
      ],
    });
  });

  it("refuses to save when several dbt connections are visible instead of overwriting the first", async () => {
    mocks.listWorkspaceConnectionsForApp.mockResolvedValueOnce([
      existingRow,
      { ...existingRow, id: "conn_dbt_2", label: "Staging dbt" },
    ]);

    await expect(action.run(validInput, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_ambiguous",
      statusCode: 409,
    });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("refuses to save when the org has a dbt row this caller cannot see, instead of creating a duplicate", async () => {
    mocks.listWorkspaceConnectionsForApp.mockResolvedValueOnce([]);
    mocks.listWorkspaceConnections.mockResolvedValueOnce([existingRow]);

    await expect(action.run(validInput, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_connection_restricted",
      statusCode: 409,
    });
    expect(mocks.listWorkspaceConnections).toHaveBeenCalledWith({
      provider: "dbt",
      includeDisabled: true,
    });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("saves a first Analytics connection when the org's only dbt row is granted to another app", async () => {
    mocks.listWorkspaceConnections.mockResolvedValueOnce([
      { ...existingRow, allowedApps: ["brain"] },
    ]);

    await expect(action.run(validInput, {} as never)).resolves.toMatchObject({
      status: "connected",
    });
    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({ allowedApps: ["analytics"] }),
    );
    // oracle-change: a new row now omits `id` instead of passing undefined
    // (exactOptionalPropertyTypes); either way no existing row is targeted.
    expect(
      mocks.upsertWorkspaceConnection.mock.calls.at(0)?.[0],
    ).not.toHaveProperty("id");
  });

  it("carries forward the existing row's id, label, app access, scopes, and groups on re-save", async () => {
    mocks.listWorkspaceConnectionsForApp.mockResolvedValueOnce([existingRow]);

    await action.run(validInput, {} as never);

    expect(mocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "conn_dbt_1",
        label: "Finance dbt",
        accountId: "acct_1",
        accountLabel: "Builder dbt",
        scopes: ["semantic-layer"],
        allowedApps: ["analytics", "design"],
        allowedUsers: ["ops@example.test"],
        allowedUserGroups: ["group_finance"],
        status: "connected",
        config: {
          semanticLayerBaseUrl:
            "https://ab123.semantic-layer.us1.dbt.com/api/graphql",
          semanticLayerEnvironmentId: "123456",
        },
      }),
    );
  });

  it("checks a save without the token or a write, and still refuses an ambiguous one", async () => {
    mocks.hasAppSecret.mockResolvedValue(false);

    await expect(
      action.run({ ...validInput, checkOnly: true }, {} as never),
    ).resolves.toEqual({ checked: true });
    expect(mocks.hasAppSecret).not.toHaveBeenCalled();

    mocks.listWorkspaceConnectionsForApp.mockResolvedValueOnce([
      existingRow,
      { ...existingRow, id: "conn_dbt_2", label: "Staging dbt" },
    ]);
    await expect(
      action.run({ ...validInput, checkOnly: true }, {} as never),
    ).rejects.toMatchObject({ errorCode: "dbt_connection_ambiguous" });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("removes a token no dbt row uses before a new setup, and refuses to reuse an old one", async () => {
    await expect(
      action.run({ ...validInput, checkOnly: true }, {} as never),
    ).resolves.toEqual({ checked: true });
    expect(mocks.clearUnusedDbtToken).toHaveBeenCalledWith("org_test");

    mocks.clearUnusedDbtToken.mockResolvedValueOnce(false);
    await expect(
      action.run({ ...validInput, checkOnly: true }, {} as never),
    ).rejects.toMatchObject({ errorCode: "dbt_token_cleanup_failed" });

    mocks.listAppSecretSummaries.mockResolvedValueOnce([
      {
        key: "DBT_SEMANTIC_LAYER_TOKEN",
        updatedAt: Date.now() - 24 * 60 * 60_000,
      },
    ]);
    await expect(action.run(validInput, {} as never)).rejects.toMatchObject({
      errorCode: "dbt_token_stale",
    });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("keeps the org token and skips the freshness check while a dbt row uses it", async () => {
    mocks.listWorkspaceConnections.mockResolvedValue([
      { ...existingRow, allowedApps: ["design"] },
    ]);
    mocks.listAppSecretSummaries.mockResolvedValue([
      {
        key: "DBT_SEMANTIC_LAYER_TOKEN",
        updatedAt: Date.now() - 24 * 60 * 60_000,
      },
    ]);
    mocks.upsertWorkspaceConnection.mockResolvedValue({
      id: "conn_new",
      status: "connected",
    });

    await expect(
      action.run({ ...validInput, checkOnly: true }, {} as never),
    ).resolves.toEqual({ checked: true });
    await expect(action.run(validInput, {} as never)).resolves.toMatchObject({
      connectionId: "conn_new",
    });
    expect(mocks.clearUnusedDbtToken).not.toHaveBeenCalled();
  });

  // oracle-change: a connection no longer moves to another dbt account after a token replacement; switching accounts means disconnecting first, so the parking and account-move tests are replaced by this lock.
  it("keeps a connection on its dbt account, even with a new token", async () => {
    mocks.listWorkspaceConnectionsForApp.mockResolvedValue([
      { ...existingRow, status: "connected" },
    ]);
    const otherAccount = {
      ...validInput,
      semanticLayerBaseUrl:
        "https://xy999.semantic-layer.us1.dbt.com/api/graphql",
    };

    for (const input of [otherAccount, { ...otherAccount, checkOnly: true }]) {
      await expect(action.run(input, {} as never)).rejects.toMatchObject({
        errorCode: "dbt_account_locked",
      });
    }
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("refuses a connection for a different account than another app's dbt row, disabled or not", async () => {
    mocks.listWorkspaceConnections.mockResolvedValue([
      {
        ...existingRow,
        id: "conn_other_app",
        label: "Design dbt",
        status: "disabled",
        allowedApps: ["design"],
        config: {
          semanticLayerBaseUrl:
            "https://xy999.semantic-layer.us1.dbt.com/api/graphql",
        },
      },
    ]);

    for (const input of [validInput, { ...validInput, checkOnly: true }]) {
      await expect(action.run(input, {} as never)).rejects.toMatchObject({
        errorCode: "dbt_token_shared",
      });
    }
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("keeps a connection on a shared dbt host on its environment, which names the account there", async () => {
    const shared = "https://semantic-layer.cloud.getdbt.com/api/graphql";
    mocks.listWorkspaceConnectionsForApp.mockResolvedValue([
      {
        ...existingRow,
        status: "connected",
        config: {
          semanticLayerBaseUrl: shared,
          semanticLayerEnvironmentId: "999",
        },
      },
    ]);

    await expect(
      action.run(
        { environmentId: "123456", semanticLayerBaseUrl: shared },
        {} as never,
      ),
    ).rejects.toMatchObject({ errorCode: "dbt_account_locked" });
    expect(mocks.upsertWorkspaceConnection).not.toHaveBeenCalled();

    await expect(
      action.run(
        { environmentId: "999", semanticLayerBaseUrl: shared },
        {} as never,
      ),
    ).resolves.toMatchObject({ connectionId: "conn_dbt_1" });
  });
});
