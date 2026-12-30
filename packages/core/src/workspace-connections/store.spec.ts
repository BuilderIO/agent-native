import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { resetAppConfigForTests } from "../app-config/index.js";

vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return {
    ...actual,
    getDbExec: () => sharedClient,
    isProductionServerlessFunctionRuntime:
      actual.isProductionServerlessFunctionRuntime,
    retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
  };
});

interface FrameworkClient {
  execute(arg: string | { sql: string; args?: any[] }): Promise<{
    rows: any[];
    rowsAffected: number;
  }>;
}

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let sharedClient: FrameworkClient = {
  async execute() {
    return { rows: [], rowsAffected: 0 };
  },
};
let previousSecretsEncryptionKey: string | undefined;

beforeAll(async () => {
  previousSecretsEncryptionKey = process.env.SECRETS_ENCRYPTION_KEY;
  process.env.SECRETS_ENCRYPTION_KEY = "workspace-connections-test-key";
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  sharedClient = {
    async execute(arg) {
      const sql = typeof arg === "string" ? arg : arg.sql;
      const args = typeof arg === "string" ? [] : (arg.args ?? []);
      const stmt = await pglite.prepare(sql);
      if (/^\s*select/i.test(sql)) {
        const rows = (await stmt.all(...args)) as any[];
        return { rows, rowsAffected: 0 };
      }
      const result = await stmt.run(...args);
      return { rows: [], rowsAffected: Number(result.changes ?? 0) };
    },
  };
});

beforeEach(async () => {
  delete process.env.SLACK_BOT_TOKEN;
  try {
    await pglite.prepare("DELETE FROM workspace_connection_grants").run();
  } catch {
    // The first test creates the table through the store initializer.
  }
  try {
    await pglite.prepare("DELETE FROM workspace_connections").run();
  } catch {
    // The first test creates the table through the store initializer.
  }
  try {
    await pglite.prepare("DELETE FROM workspace_user_groups").run();
  } catch {
    // Group tests create the table on demand.
  }
  try {
    await pglite.prepare("DELETE FROM org_members").run();
  } catch {
    // Most store tests do not need organization membership rows.
  }
  try {
    await pglite.prepare("DELETE FROM app_secrets").run();
  } catch {
    // The first secret-backed test creates the table through the store.
  }
  try {
    await pglite.prepare("DELETE FROM settings").run();
  } catch {
    // Credential fallback tests create the settings table on demand.
  }
});

afterAll(async () => {
  if (previousSecretsEncryptionKey === undefined) {
    delete process.env.SECRETS_ENCRYPTION_KEY;
  } else {
    process.env.SECRETS_ENCRYPTION_KEY = previousSecretsEncryptionKey;
  }
  await pglite.close();
});

describe("calendar connection across workspaces", () => {
  async function seedCalendar() {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { upsertWorkspaceConnection, upsertWorkspaceConnectionGrant } =
      await import("./store.js");
    const scopes = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ];
    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-a" },
      async () => {
        await upsertWorkspaceConnection({
          id: "alice-calendar",
          provider: "google_calendar",
          accountId: "alice-account",
          config: { credentialMode: "oauth", workspaceConnectionScope: "user" },
          scopes,
          allowedUsers: ["alice@example.com"],
          allowedApps: ["meeting-notes-2"],
        });
        await upsertWorkspaceConnectionGrant({
          connectionId: "alice-calendar",
          appId: "meeting-notes-2",
          provider: "google_calendar",
          scopes,
        });
      },
    );
    return runWithRequestContext;
  }

  it("resolves the owner's calendar after switching workspaces", async () => {
    const run = await seedCalendar();
    const {
      listWorkspaceConnectionsForUser,
      resolveWorkspaceConnectionForApp,
    } = await import("./store.js");
    await run({ userEmail: "alice@example.com", orgId: "org-b" }, async () => {
      expect(
        (
          await listWorkspaceConnectionsForUser({ provider: "google_calendar" })
        ).map((c) => c.id),
      ).toContain("alice-calendar");
      expect(
        (
          await resolveWorkspaceConnectionForApp({
            appId: "meeting-notes-2",
            provider: "google_calendar",
            connectionId: "alice-calendar",
            requireConnected: true,
          })
        ).available,
      ).toBe(true);
      expect(
        (
          await resolveWorkspaceConnectionForApp({
            appId: "other-app",
            provider: "google_calendar",
            connectionId: "alice-calendar",
          })
        ).available,
      ).toBe(false);
    });
  });

  it("uses the owner's OAuth token for the calendar after the switch", async () => {
    const run = await seedCalendar();
    const { saveOAuthTokens } = await import("../oauth-tokens/store.js");
    const { createProviderApiRuntime, resolveProviderApiOAuthAccessToken } =
      await import("../provider-api/index.js");
    const { getCredentialContext } =
      await import("../server/request-context.js");
    await saveOAuthTokens(
      "google",
      "alice-account",
      { access_token: "fake-access-token" },
      "alice@example.com",
    );
    await run({ userEmail: "alice@example.com", orgId: "org-b" }, async () => {
      const token = await resolveProviderApiOAuthAccessToken(
        { provider: "google_calendar", connectionId: "alice-calendar" },
        {
          appId: "meeting-notes-2",
          providerIds: ["google_calendar"],
          getCredentialContext,
        },
      );
      expect(token).toMatchObject({
        accountId: "alice-account",
        connectionId: "alice-calendar",
        accessToken: "fake-access-token",
      });
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ items: [{ id: "fresh-event" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);
      try {
        const runtime = createProviderApiRuntime({
          appId: "meeting-notes-2",
          providerIds: ["google_calendar"],
          getCredentialContext,
        });
        const result = await runtime.executeRequest({
          provider: "google_calendar",
          method: "GET",
          connectionId: "alice-calendar",
          path: "/calendars/primary/events",
        });
        expect(result).toMatchObject({
          response: { status: 200, json: { items: [{ id: "fresh-event" }] } },
        });
        expect(fetchMock).toHaveBeenCalledOnce();
      } finally {
        vi.unstubAllGlobals();
      }
    });
    await run(
      { userEmail: "charlie@example.com", orgId: "org-b" },
      async () => {
        await expect(
          resolveProviderApiOAuthAccessToken(
            { provider: "google_calendar", connectionId: "alice-calendar" },
            {
              appId: "meeting-notes-2",
              providerIds: ["google_calendar"],
              getCredentialContext,
            },
          ),
        ).rejects.toThrow();
      },
    );
  });

  it("lists the personal calendar alongside a calendar in the active workspace", async () => {
    const run = await seedCalendar();
    const { listWorkspaceConnectionsForUser, upsertWorkspaceConnection } =
      await import("./store.js");
    await run({ userEmail: "alice@example.com", orgId: "org-b" }, async () => {
      await upsertWorkspaceConnection({
        id: "alice-org-b-calendar",
        provider: "google_calendar",
        accountId: "alice-org-b-account",
        config: { credentialMode: "oauth", workspaceConnectionScope: "user" },
        allowedUsers: ["alice@example.com"],
      });
      const ids = (
        await listWorkspaceConnectionsForUser({ provider: "google_calendar" })
      ).map((c) => c.id);
      expect(ids).toContain("alice-org-b-calendar");
      expect(ids).toContain("alice-calendar");
      expect(new Set(ids).size).toBe(ids.length);
      expect(
        (
          await listWorkspaceConnectionsForUser({
            provider: "google_calendar",
            appId: "other-app",
          })
        ).map((c) => c.id),
      ).not.toContain("alice-calendar");
    });
  });

  it("hides a disabled personal calendar unless disabled ones are requested", async () => {
    const run = await seedCalendar();
    const { listWorkspaceConnectionsForUser, upsertWorkspaceConnection } =
      await import("./store.js");
    await run({ userEmail: "alice@example.com", orgId: "org-a" }, async () => {
      await upsertWorkspaceConnection({
        id: "alice-calendar",
        provider: "google_calendar",
        accountId: "alice-account",
        status: "disabled",
        config: { credentialMode: "oauth", workspaceConnectionScope: "user" },
        allowedUsers: ["alice@example.com"],
        allowedApps: ["meeting-notes-2"],
      });
    });
    await run({ userEmail: "alice@example.com", orgId: "org-b" }, async () => {
      expect(
        (
          await listWorkspaceConnectionsForUser({ provider: "google_calendar" })
        ).map((c) => c.id),
      ).not.toContain("alice-calendar");
      expect(
        (
          await listWorkspaceConnectionsForUser({
            provider: "google_calendar",
            includeDisabled: true,
          })
        ).map((c) => c.id),
      ).toContain("alice-calendar");
    });
  });

  it("withholds the personal calendar from non-user credential contexts", async () => {
    const run = await seedCalendar();
    const {
      listWorkspaceConnectionsForUser,
      resolveWorkspaceConnectionForApp,
    } = await import("./store.js");
    const contexts = [
      {
        userEmail: "alice@example.com",
        orgId: "org-b",
        credentialScope: "org",
      },
      {
        userEmail: "alice@example.com",
        orgId: "org-b",
        a2aIdentityAssurance: "organization",
      },
      {
        userEmail: "alice@example.com",
        orgId: "org-b",
        a2aIdentityAssurance: "org-member",
      },
      {
        userEmail: "alice@example.com",
        orgId: "org-b",
        verifiedServiceIdentity: {
          userEmail: "alice@example.com",
          orgId: "org-b",
        },
      },
      { orgId: "org-b" },
      { userEmail: "   ", orgId: "org-b" },
    ] as const;
    for (const context of contexts) {
      await run({ ...context } as never, async () => {
        const ids = await listWorkspaceConnectionsForUser({
          provider: "google_calendar",
        }).catch(() => []);
        expect(ids.map((c) => c.id)).not.toContain("alice-calendar");
        const resolved = await resolveWorkspaceConnectionForApp({
          appId: "meeting-notes-2",
          provider: "google_calendar",
          connectionId: "alice-calendar",
        }).catch(() => ({ available: false }));
        expect(resolved.available).toBe(false);
      });
    }
    await run(
      {
        userEmail: "alice@example.com",
        orgId: "org-b",
        a2aIdentityAssurance: "user",
      },
      async () => {
        expect(
          (
            await listWorkspaceConnectionsForUser({
              provider: "google_calendar",
            })
          ).map((c) => c.id),
        ).toContain("alice-calendar");
      },
    );
  });

  it("ignores owned calendars that are not personal OAuth connections", async () => {
    const run = await seedCalendar();
    const { listWorkspaceConnectionsForUser, upsertWorkspaceConnection } =
      await import("./store.js");
    await run({ userEmail: "alice@example.com", orgId: "org-a" }, async () => {
      for (const [id, config] of [
        [
          "alice-shared-calendar",
          { credentialMode: "oauth", workspaceConnectionScope: "org" },
        ],
        [
          "alice-key-calendar",
          { credentialMode: "api_key", workspaceConnectionScope: "user" },
        ],
      ] as const) {
        await upsertWorkspaceConnection({
          id,
          provider: "google_calendar",
          accountId: `${id}-account`,
          config: { ...config },
          allowedUsers: ["alice@example.com"],
          allowedApps: ["meeting-notes-2"],
        });
      }
    });
    await run({ userEmail: "alice@example.com", orgId: "org-b" }, async () => {
      const ids = (
        await listWorkspaceConnectionsForUser({
          provider: "google_calendar",
          appId: "meeting-notes-2",
        })
      ).map((c) => c.id);
      expect(ids).toContain("alice-calendar");
      expect(ids).not.toContain("alice-shared-calendar");
      expect(ids).not.toContain("alice-key-calendar");
    });
  });

  it("resolves a calendar in its own workspace once", async () => {
    const run = await seedCalendar();
    const { resolveWorkspaceConnectionForApp } = await import("./store.js");
    await run({ userEmail: "alice@example.com", orgId: "org-a" }, async () => {
      const resolved = await resolveWorkspaceConnectionForApp({
        appId: "meeting-notes-2",
        provider: "google_calendar",
        connectionId: "alice-calendar",
      });
      expect(resolved.available).toBe(true);
      expect(resolved.connection?.id).toBe("alice-calendar");
    });
  });

  it("does not expose the owner's calendar to another member", async () => {
    const run = await seedCalendar();
    const {
      listWorkspaceConnectionsForUser,
      resolveWorkspaceConnectionForApp,
    } = await import("./store.js");
    await run(
      { userEmail: "charlie@example.com", orgId: "org-b" },
      async () => {
        expect(
          await listWorkspaceConnectionsForUser({
            provider: "google_calendar",
          }),
        ).toEqual([]);
        expect(
          (
            await resolveWorkspaceConnectionForApp({
              appId: "meeting-notes-2",
              provider: "google_calendar",
              connectionId: "alice-calendar",
            })
          ).available,
        ).toBe(false);
      },
    );
  });
});

describe("workspace connection store", () => {
  it("does not run schema DDL in hosted apps with release migrations", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "workspace-groups-test");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    resetAppConfigForTests();
    const execute = vi.spyOn(sharedClient, "execute");
    try {
      const { workspaceUserGroupsStore } = await import("./groups.js");
      workspaceUserGroupsStore.reset();
      await workspaceUserGroupsStore.ready();
      expect(execute).not.toHaveBeenCalled();
    } finally {
      execute.mockRestore();
      vi.unstubAllEnvs();
      resetAppConfigForTests();
    }
  });

  it("does not run runtime schema DDL in hosted function invocations", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousNetlifyFunctionName = process.env.NETLIFY_FUNCTION_NAME;
    process.env.NODE_ENV = "production";
    process.env.NETLIFY_FUNCTION_NAME = "workspace-groups-test";
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    resetAppConfigForTests();
    const execute = vi.spyOn(sharedClient, "execute");
    try {
      const { ensureWorkspaceUserGroupsTable } = await import("./groups.js");
      await ensureWorkspaceUserGroupsTable();
      expect(execute).not.toHaveBeenCalled();
    } finally {
      execute.mockRestore();
      vi.unstubAllEnvs();
      resetAppConfigForTests();
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousNetlifyFunctionName === undefined) {
        delete process.env.NETLIFY_FUNCTION_NAME;
      } else {
        process.env.NETLIFY_FUNCTION_NAME = previousNetlifyFunctionName;
      }
    }
  });

  it("describes app-level access semantics", async () => {
    const { getWorkspaceConnectionAppAccess } = await import("./store.js");
    const baseConnection = {
      id: "conn-1",
      label: "Team Slack",
      allowedApps: ["dispatch"],
    };

    expect(
      getWorkspaceConnectionAppAccess(
        { ...baseConnection, allowedApps: [] },
        "brain",
      ),
    ).toMatchObject({
      available: true,
      mode: "all-apps",
      grantId: null,
    });

    expect(
      getWorkspaceConnectionAppAccess(
        { ...baseConnection, allowedApps: ["brain"] },
        "brain",
      ),
    ).toMatchObject({
      available: true,
      mode: "allowed-app",
      grantId: null,
    });

    expect(
      getWorkspaceConnectionAppAccess(baseConnection, "brain", [
        { id: "grant-1", connectionId: "conn-1", appId: "brain" },
      ]),
    ).toMatchObject({
      available: true,
      mode: "explicit-grant",
      grantId: "grant-1",
    });

    expect(
      getWorkspaceConnectionAppAccess(baseConnection, "brain"),
    ).toMatchObject({
      available: false,
      mode: "unavailable",
      grantId: null,
    });
  });

  it("summarizes provider access for an app without exposing secret values", async () => {
    const { summarizeWorkspaceConnectionProviderForApp } =
      await import("./store.js");
    const summary = summarizeWorkspaceConnectionProviderForApp({
      providerId: "slack",
      appId: "brain",
      includeConnections: "all",
      connections: [
        {
          id: "conn-open",
          provider: "slack",
          label: "Open Slack",
          accountId: null,
          accountLabel: "Acme",
          status: "connected",
          scopes: [],
          config: {},
          allowedApps: [],
          allowedUsers: [],
          credentialRefs: [
            {
              key: "SLACK_BOT_TOKEN",
              scope: "org",
              value: "xoxb-should-not-leak",
            },
          ],
          ownerEmail: "alice@example.com",
          orgId: "org-1",
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
          lastCheckedAt: null,
          lastError: null,
        },
        {
          id: "conn-dispatch",
          provider: "slack",
          label: "Dispatch Slack",
          accountId: null,
          accountLabel: null,
          status: "needs_reauth",
          scopes: [],
          config: {},
          allowedApps: ["dispatch"],
          allowedUsers: [],
          credentialRefs: [],
          ownerEmail: "alice@example.com",
          orgId: "org-1",
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
          lastCheckedAt: null,
          lastError: "Expired token",
        },
      ],
      grants: [],
    });

    expect(summary).toMatchObject({
      appId: "brain",
      provider: "slack",
      grantState: "connected",
      grantAvailability: "available",
      connectionCount: 2,
      grantedConnectionCount: 1,
      activeConnectionCount: 1,
      ungrantedConnectionCount: 1,
      unhealthyGrantedConnectionCount: 0,
      hasWorkspaceConnection: true,
      hasGrantedWorkspaceConnection: true,
      hasActiveWorkspaceConnection: true,
    });
    expect(summary.connections).toHaveLength(2);
    expect(summary.connections[0].credentialRefs[0]).toEqual({
      key: "SLACK_BOT_TOKEN",
      scope: "org",
      provider: undefined,
      label: undefined,
      source: "connection",
    });
    expect(JSON.stringify(summary)).not.toContain("xoxb-should-not-leak");
  });

  it("summarizes provider readiness with required credential refs and app grants", async () => {
    const { summarizeWorkspaceConnectionProviderReadiness } =
      await import("./store.js");
    const readinessInput = {
      provider: {
        id: "github",
        credentialKeys: [
          { key: "GITHUB_TOKEN", required: true },
          { key: "GITHUB_WEBHOOK_SECRET", required: false },
        ],
      },
      appId: "analytics",
      connections: [
        {
          id: "conn-github",
          provider: "github",
          label: "GitHub",
          accountId: null,
          accountLabel: null,
          status: "connected",
          scopes: [],
          config: {},
          allowedApps: ["brain"],
          allowedUsers: [],
          credentialRefs: [],
          ownerEmail: "alice@example.com",
          orgId: "org-1",
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
          lastCheckedAt: null,
          lastError: null,
        },
      ],
      grants: [
        {
          id: "grant-analytics",
          connectionId: "conn-github",
          provider: "github",
          appId: "analytics",
          scopes: [],
          config: {},
          credentialRefs: [],
          grantedByEmail: "alice@example.com",
          ownerEmail: "alice@example.com",
          orgId: "org-1",
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
        },
      ],
    } satisfies Parameters<
      typeof summarizeWorkspaceConnectionProviderReadiness
    >[0];
    const readiness =
      summarizeWorkspaceConnectionProviderReadiness(readinessInput);

    expect(readiness).toMatchObject({
      status: "needs_credentials",
      connectionCount: 1,
      activeConnectionCount: 1,
      readyConnectionCount: 0,
      requiredCredentialKeys: ["GITHUB_TOKEN"],
      missingRequiredCredentialKeys: ["GITHUB_TOKEN"],
      appGrant: {
        grantState: "connected",
        grantAvailability: "available",
        grantedConnectionCount: 1,
        explicitGrantCount: 1,
      },
    });

    const grantScopedRefReadiness =
      summarizeWorkspaceConnectionProviderReadiness({
        ...readinessInput,
        grants: [
          {
            ...readinessInput.grants[0],
            credentialRefs: [{ key: "GITHUB_TOKEN", scope: "org" }],
          },
        ],
      });

    expect(grantScopedRefReadiness).toMatchObject({
      status: "ready",
      readyConnectionCount: 1,
      missingRequiredCredentialKeys: [],
    });
  });

  it("requires reauthorization when an OAuth summary omits its provider", async () => {
    const {
      summarizeWorkspaceConnectionProviderForApp,
      summarizeWorkspaceConnectionProviderReadiness,
    } = await import("./store.js");
    const { getWorkspaceConnectionProvider } =
      await import("../connections/catalog.js");
    const provider = getWorkspaceConnectionProvider("google_sheets");
    if (!provider) throw new Error("Google Sheets provider is missing.");
    const connection = {
      id: "conn-google-sheets-legacy",
      provider: "google_sheets",
      label: "Google Sheets: Alice",
      accountId: "alice-google-account",
      accountLabel: "Alice",
      status: "connected" as const,
      scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
      config: { credentialMode: "oauth" },
      allowedApps: [],
      allowedUsers: [],
      credentialRefs: [
        { key: "GOOGLE_CLIENT_ID", scope: "workspace" as const },
        { key: "GOOGLE_CLIENT_SECRET", scope: "workspace" as const },
      ],
      ownerEmail: "alice@example.com",
      orgId: "org-1",
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
      lastCheckedAt: null,
      lastError: null,
    };

    const appSummary = summarizeWorkspaceConnectionProviderForApp({
      providerId: provider.id,
      appId: "analytics",
      connections: [connection],
      includeConnections: "all",
    });
    const readiness = summarizeWorkspaceConnectionProviderReadiness({
      provider,
      appId: "analytics",
      connections: [connection],
    });

    expect(appSummary).toMatchObject({
      grantState: "granted",
      activeConnectionCount: 0,
      statuses: ["needs_reauth"],
      connections: [{ id: connection.id, status: "needs_reauth" }],
    });
    expect(readiness).toMatchObject({
      status: "needs_attention",
      readyConnectionCount: 0,
      appGrant: { statuses: ["needs_reauth"] },
    });
  });

  it("keeps an API-token connection with an account ID active without an OAuth marker", async () => {
    const {
      summarizeWorkspaceConnectionProviderForApp,
      summarizeWorkspaceConnectionProviderReadiness,
    } = await import("./store.js");
    const { getWorkspaceConnectionProvider } =
      await import("../connections/catalog.js");
    const catalogProvider = getWorkspaceConnectionProvider("hubspot");
    if (!catalogProvider) throw new Error("HubSpot provider is missing.");
    const provider = {
      ...catalogProvider,
      credentialKeys: [{ key: "HUBSPOT_PRIVATE_APP_TOKEN", required: true }],
    };
    const connection = {
      id: "conn-hubspot-api-token",
      provider: "hubspot",
      label: "HubSpot: Acme",
      accountId: "portal-42",
      accountLabel: "Acme",
      status: "connected" as const,
      scopes: [],
      config: {},
      allowedApps: [],
      allowedUsers: [],
      credentialRefs: [
        { key: "HUBSPOT_PRIVATE_APP_TOKEN", scope: "org" as const },
      ],
      ownerEmail: "alice@example.com",
      orgId: "org-1",
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
      lastCheckedAt: null,
      lastError: null,
    };

    const appSummary = summarizeWorkspaceConnectionProviderForApp({
      providerId: provider.id,
      provider,
      appId: "analytics",
      connections: [connection],
      includeConnections: "all",
    });
    const readiness = summarizeWorkspaceConnectionProviderReadiness({
      provider,
      appId: "analytics",
      connections: [connection],
    });

    expect(appSummary).toMatchObject({
      grantState: "connected",
      activeConnectionCount: 1,
      statuses: ["connected"],
    });
    expect(readiness).toMatchObject({
      status: "ready",
      readyConnectionCount: 1,
      missingRequiredCredentialKeys: [],
    });
  });

  it("accepts Google's URL aliases for the OpenID email and profile scopes", async () => {
    const {
      summarizeWorkspaceConnectionProviderForApp,
      summarizeWorkspaceConnectionProviderReadiness,
    } = await import("./store.js");
    const { getWorkspaceConnectionProvider } =
      await import("../connections/catalog.js");
    const provider = getWorkspaceConnectionProvider("google_sheets");
    if (!provider) throw new Error("Google Sheets provider is missing.");
    const connection = {
      id: "conn-google-sheets-oidc-aliases",
      provider: "google_sheets",
      label: "Google Sheets: Alice",
      accountId: "alice-google-account",
      accountLabel: "Alice",
      status: "connected" as const,
      scopes: [
        "openid",
        "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/drive.file",
      ],
      config: {},
      allowedApps: [],
      allowedUsers: [],
      credentialRefs: [
        { key: "GOOGLE_CLIENT_ID", scope: "workspace" as const },
        { key: "GOOGLE_CLIENT_SECRET", scope: "workspace" as const },
      ],
      ownerEmail: "alice@example.com",
      orgId: "org-1",
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
      lastCheckedAt: null,
      lastError: null,
    };

    const appSummary = summarizeWorkspaceConnectionProviderForApp({
      providerId: provider.id,
      provider,
      appId: "analytics",
      connections: [connection],
      includeConnections: "all",
    });
    const readiness = summarizeWorkspaceConnectionProviderReadiness({
      provider,
      appId: "analytics",
      connections: [connection],
    });

    expect(appSummary).toMatchObject({
      activeConnectionCount: 1,
      statuses: ["connected"],
      connections: [{ id: connection.id, status: "connected" }],
    });
    expect(readiness).toMatchObject({
      status: "ready",
      readyConnectionCount: 1,
      appGrant: { statuses: ["connected"] },
    });
  });

  it("resolves every connection a caller can use for an app in one pass", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionsForApp, upsertWorkspaceConnection } =
      await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-batch" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-batch-open",
          provider: "slack",
          label: "Open Slack",
          allowedApps: ["analytics"],
        });
        await upsertWorkspaceConnection({
          id: "conn-batch-alice",
          provider: "slack",
          label: "Alice Slack",
          allowedApps: ["analytics"],
          allowedUsers: ["alice@example.com"],
        });
        await upsertWorkspaceConnection({
          id: "conn-batch-bob",
          provider: "slack",
          label: "Bob Slack",
          allowedApps: ["analytics"],
          allowedUsers: ["bob@example.com"],
        });
        await upsertWorkspaceConnection({
          id: "conn-batch-other-app",
          provider: "slack",
          label: "Brain-only Slack",
          allowedApps: ["brain"],
        });
      },
    );

    const aliceVisible = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-batch" },
      () =>
        resolveWorkspaceConnectionsForApp({
          appId: "analytics",
          provider: "slack",
        }),
    );
    expect(aliceVisible.map((connection) => connection.id).sort()).toEqual([
      "conn-batch-alice",
      "conn-batch-open",
    ]);
    expect(
      aliceVisible.every((connection) => connection.appAccess.available),
    ).toBe(true);

    const bobVisible = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-batch" },
      () =>
        resolveWorkspaceConnectionsForApp({
          appId: "analytics",
          provider: "slack",
        }),
    );
    expect(bobVisible.map((connection) => connection.id).sort()).toEqual([
      "conn-batch-bob",
      "conn-batch-open",
    ]);
  });

  it("never resolves a personal (user-scoped) connection for another member", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionsForApp, upsertWorkspaceConnection } =
      await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-personal" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-personal-alice",
          provider: "gmail",
          label: "Alice Gmail",
          config: {
            credentialMode: "oauth",
            workspaceConnectionScope: "user",
          },
          allowedApps: ["mail-test-app"],
          // Empty audience is the org-wide marker for org resources; a
          // personal connection must stay owner-only anyway.
          allowedUsers: [],
        }),
    );

    const bobVisible = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-personal" },
      () =>
        resolveWorkspaceConnectionsForApp({
          appId: "mail-test-app",
          provider: "gmail",
        }),
    );
    expect(bobVisible).toEqual([]);

    const aliceVisible = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-personal" },
      () =>
        resolveWorkspaceConnectionsForApp({
          appId: "mail-test-app",
          provider: "gmail",
        }),
    );
    expect(aliceVisible.map((connection) => connection.id)).toEqual([
      "conn-personal-alice",
    ]);
  });

  it("scopes personal list, upsert, and delete to the request user", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      deleteWorkspaceConnection,
      listWorkspaceConnections,
      upsertWorkspaceConnection,
    } = await import("./store.js");
    const { registerWorkspaceConnectionLifecycleListener } =
      await import("./lifecycle.js");
    const lifecycle = vi.fn();
    const unregister = registerWorkspaceConnectionLifecycleListener(lifecycle);

    await runWithRequestContext({ userEmail: "alice@example.com" }, () =>
      upsertWorkspaceConnection({
        id: "conn-personal",
        provider: "google",
        label: "Alice Google",
      }),
    );

    const aliceList = await runWithRequestContext(
      { userEmail: "alice@example.com" },
      () => listWorkspaceConnections(),
    );
    expect(aliceList).toHaveLength(1);
    expect(aliceList[0]).toMatchObject({
      id: "conn-personal",
      ownerEmail: "alice@example.com",
      orgId: null,
    });

    await expect(
      runWithRequestContext({ userEmail: "bob@example.com" }, () =>
        upsertWorkspaceConnection({
          id: "conn-personal",
          provider: "google",
          label: "Bob Google",
        }),
      ),
    ).rejects.toThrow(/outside the current request scope/i);

    const bobList = await runWithRequestContext(
      { userEmail: "bob@example.com" },
      () => listWorkspaceConnections(),
    );
    expect(bobList).toEqual([]);

    const bobDeleted = await runWithRequestContext(
      { userEmail: "bob@example.com" },
      () => deleteWorkspaceConnection("conn-personal"),
    );
    expect(bobDeleted).toBe(false);
    expect(lifecycle).not.toHaveBeenCalled();

    const aliceDeleted = await runWithRequestContext(
      { userEmail: "alice@example.com" },
      () => deleteWorkspaceConnection("conn-personal"),
    );
    expect(aliceDeleted).toBe(true);
    expect(lifecycle).toHaveBeenCalledWith({
      type: "connection-deleted",
      connectionId: "conn-personal",
      provider: "google",
      ownerEmail: "alice@example.com",
      orgId: null,
    });
    unregister();
  });

  it("refuses an exclusive delete once another app has access", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      deleteWorkspaceConnection,
      listWorkspaceConnections,
      revokeWorkspaceConnectionGrant,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");
    const context = { userEmail: "alice@example.com", orgId: "org-a" };

    await runWithRequestContext(context, async () => {
      await upsertWorkspaceConnection({
        id: "conn-dbt",
        provider: "dbt",
        label: "dbt",
        allowedApps: ["analytics"],
      });
      await upsertWorkspaceConnectionGrant({
        connectionId: "conn-dbt",
        appId: "analytics",
      });
      await upsertWorkspaceConnectionGrant({
        connectionId: "conn-dbt",
        appId: "dispatch",
      });
      await expect(
        deleteWorkspaceConnection("conn-dbt", { exclusiveToApp: "analytics" }),
      ).resolves.toBe(false);

      await revokeWorkspaceConnectionGrant("conn-dbt", "dispatch");
      await upsertWorkspaceConnection({
        id: "conn-dbt",
        provider: "dbt",
        label: "dbt",
        allowedApps: ["analytics", "dispatch"],
      });
      await expect(
        deleteWorkspaceConnection("conn-dbt", { exclusiveToApp: "analytics" }),
      ).resolves.toBe(false);

      await upsertWorkspaceConnection({
        id: "conn-dbt",
        provider: "dbt",
        label: "dbt",
        allowedApps: ["analytics"],
      });
      await expect(
        deleteWorkspaceConnection("conn-dbt", { exclusiveToApp: "analytics" }),
      ).resolves.toBe(true);
      expect(await listWorkspaceConnections()).toEqual([]);
    });
  });

  it("uses active org scope when present", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      getWorkspaceConnection,
      listWorkspaceConnections,
      upsertWorkspaceConnection,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-org",
          provider: "slack",
          label: "Team Slack",
          allowedApps: ["dispatch"],
          scopes: ["channels:read"],
        }),
    );

    const bobList = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ appId: "dispatch" }),
    );
    expect(bobList).toHaveLength(1);
    expect(bobList[0]).toMatchObject({
      id: "conn-org",
      ownerEmail: "alice@example.com",
      orgId: "org-1",
    });

    const updated = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-org",
          provider: "slack",
          label: "Updated Team Slack",
        }),
    );
    expect(updated.label).toBe("Updated Team Slack");
    expect(updated.scopes).toEqual(["channels:read"]);

    const cleared = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-org",
          provider: "slack",
          label: "Updated Team Slack",
          scopes: [],
        }),
    );
    expect(cleared.scopes).toEqual([]);

    const otherOrg = await runWithRequestContext(
      { userEmail: "carol@example.com", orgId: "org-2" },
      () => getWorkspaceConnection("conn-org"),
    );
    expect(otherOrg).toBeNull();
  });

  it("clears OAuth scopes when a connection account changes without new scopes", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        const original = await upsertWorkspaceConnection({
          id: "conn-account-rebind",
          provider: "slack",
          label: "Slack workspace",
          accountId: "team-old",
          scopes: ["channels:read"],
        });
        const sameAccount = await upsertWorkspaceConnection({
          id: original.id,
          provider: "slack",
          label: "Renamed Slack workspace",
          accountId: "team-old",
        });

        expect(sameAccount.scopes).toEqual(["channels:read"]);

        const omittedAccount = await upsertWorkspaceConnection({
          id: original.id,
          provider: "slack",
          label: "Updated Slack workspace",
        });
        expect(omittedAccount.accountId).toBe("team-old");
        expect(omittedAccount.scopes).toEqual(["channels:read"]);

        const rebound = await upsertWorkspaceConnection({
          id: original.id,
          provider: "slack",
          label: "Other Slack workspace",
          accountId: "team-new",
        });
        expect(rebound.accountId).toBe("team-new");
        expect(rebound.scopes).toEqual([]);

        const cleared = await upsertWorkspaceConnection({
          id: original.id,
          provider: "slack",
          label: "No Slack workspace",
          accountId: null,
        });
        expect(cleared.accountId).toBeNull();
        expect(cleared.scopes).toEqual([]);
      },
    );
  });

  it("report RECONNECT-DUP-CONNECTION-1119 reconnecting the same account updates one row", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { upsertWorkspaceConnection, listWorkspaceConnections } =
      await import("./store.js");

    const connect = (
      email: string,
      orgId: string,
      accountId: string,
      extra: Record<string, unknown> = {},
    ) =>
      runWithRequestContext({ userEmail: email, orgId }, () =>
        upsertWorkspaceConnection({
          provider: "google",
          label: `Google: ${accountId}`,
          accountId,
          ...extra,
        }),
      );

    const first = await connect("alice@example.com", "org-1", "a@x.com", {
      status: "needs_reauth",
      scopes: ["openid"],
      credentialRefs: [{ key: "GOOGLE_TOKEN_OLD", scope: "user" }],
    });
    const second = await connect("alice@example.com", "org-1", "a@x.com", {
      status: "connected",
      scopes: ["openid", "email"],
      credentialRefs: [{ key: "GOOGLE_TOKEN_NEW", scope: "user" }],
    });
    const otherAccount = await connect("alice@example.com", "org-1", "b@x.com");
    const otherOwner = await connect("bob@example.com", "org-1", "a@x.com");
    const otherOrg = await connect("alice@example.com", "org-2", "a@x.com");

    expect(second.id).toBe(first.id);
    expect(second.status).toBe("connected");
    expect(second.scopes).toEqual(["openid", "email"]);
    expect(second.credentialRefs).toEqual([
      { key: "GOOGLE_TOKEN_NEW", scope: "user" },
    ]);
    expect(
      new Set([first.id, otherAccount.id, otherOwner.id, otherOrg.id]).size,
    ).toBe(4);

    const rows = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ provider: "google" }),
    );
    expect(rows.filter((row) => row.accountId === "a@x.com")).toHaveLength(2);
    expect(rows.filter((row) => row.id === first.id)).toHaveLength(1);
  });

  it("fails closed on malformed persisted connection restrictions", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      upsertWorkspaceConnection,
      resolveWorkspaceConnectionForApp,
      listWorkspaceConnectionsForApp,
    } = await import("./store.js");
    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "strict",
          provider: "slack",
          label: "Strict",
        });
        expect(
          (
            await resolveWorkspaceConnectionForApp({
              appId: "brain",
              provider: "slack",
              connectionId: "strict",
            })
          ).available,
        ).toBe(true);
        for (const column of [
          "allowed_apps_json",
          "allowed_users_json",
          "allowed_user_groups_json",
        ]) {
          for (const invalid of [
            "{",
            "{}",
            "null",
            "42",
            '["alice@example.com",42]',
            '[" "]',
            "[null]",
          ]) {
            await pglite
              .prepare(
                `UPDATE workspace_connections SET ${column} = ? WHERE id = ?`,
              )
              .run(invalid, "strict");
            await expect(
              resolveWorkspaceConnectionForApp({
                appId: "brain",
                provider: "slack",
                connectionId: "strict",
              }),
            ).rejects.toThrow(/invalid workspace connection restrictions/i);
            await expect(
              listWorkspaceConnectionsForApp({
                appId: "brain",
                provider: "slack",
              }),
            ).rejects.toThrow(/invalid workspace connection restrictions/i);
            await pglite
              .prepare(
                `UPDATE workspace_connections SET ${column} = ? WHERE id = ?`,
              )
              .run("[]", "strict");
          }
        }
        expect(
          (
            await resolveWorkspaceConnectionForApp({
              appId: "brain",
              provider: "slack",
              connectionId: "strict",
            })
          ).available,
        ).toBe(true);
      },
    );
  });

  it("normalizes and enforces connection-level user allowlists", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnections,
      listWorkspaceConnectionsForUser,
      listWorkspaceConnectionsForApp,
      normalizeWorkspaceConnectionAllowedUsers,
      resolveWorkspaceConnectionForApp,
      upsertWorkspaceConnection,
    } = await import("./store.js");

    expect(
      normalizeWorkspaceConnectionAllowedUsers([
        " Alice@Example.com ",
        "alice@example.com",
        "BOB@example.com",
        "",
      ]),
    ).toEqual(["alice@example.com", "bob@example.com"]);

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-user-open",
          provider: "slack",
          label: "Everyone Slack",
        });
        await upsertWorkspaceConnection({
          id: "conn-user-alice",
          provider: "slack",
          label: "Alice Slack",
          allowedUsers: [" Alice@Example.com ", "alice@example.com"],
        });
        await upsertWorkspaceConnection({
          id: "conn-user-bob",
          provider: "slack",
          label: "Bob Slack",
          allowedUsers: ["BOB@example.com"],
        });

        const updated = await upsertWorkspaceConnection({
          id: "conn-user-alice",
          provider: "slack",
          label: "Alice Slack renamed",
        });
        expect(updated.allowedUsers).toEqual(["alice@example.com"]);
      },
    );

    const managementConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ provider: "slack" }),
    );
    expect(
      managementConnections.map((connection) => connection.id).sort(),
    ).toEqual(["conn-user-alice", "conn-user-bob", "conn-user-open"]);

    const bobVisibleConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnectionsForUser({ provider: "slack" }),
    );
    expect(
      bobVisibleConnections.map((connection) => connection.id).sort(),
    ).toEqual(["conn-user-bob", "conn-user-open"]);

    const bobConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ provider: "slack", appId: "brain" }),
    );
    expect(bobConnections.map((connection) => connection.id).sort()).toEqual([
      "conn-user-bob",
      "conn-user-open",
    ]);

    const bobAppConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        listWorkspaceConnectionsForApp({ appId: "brain", provider: "slack" }),
    );
    expect(bobAppConnections.map((connection) => connection.id).sort()).toEqual(
      ["conn-user-bob", "conn-user-open"],
    );

    const bobCannotResolveAlice = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "slack",
          connectionId: "conn-user-alice",
        }),
    );
    expect(bobCannotResolveAlice).toMatchObject({
      available: false,
      connection: null,
      appAccess: null,
    });
    expect(bobCannotResolveAlice.reason).toMatch(/not found/i);

    const aliceCanResolve = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "slack",
          connectionId: "conn-user-alice",
        }),
    );
    expect(aliceCanResolve).toMatchObject({
      available: true,
      connection: {
        id: "conn-user-alice",
        allowedUsers: ["alice@example.com"],
      },
    });
  });

  it("resolves connection access through mutable workspace user groups", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { upsertWorkspaceUserGroup } = await import("./groups.js");
    const { upsertWorkspaceConnection, resolveWorkspaceConnectionForApp } =
      await import("./store.js");

    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        joined_at BIGINT NOT NULL DEFAULT 0,
        federation_removal_pending_at INTEGER
      )
    `);
    await pglite
      .prepare(
        "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("member-alice", "org-groups", "alice@example.com", "owner", 1);
    await pglite
      .prepare(
        "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("member-bob", "org-groups", "bob@example.com", "member", 2);

    const connectionId = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-groups" },
      async () => {
        const group = await upsertWorkspaceUserGroup({
          name: "Rev Ops",
          memberEmails: ["bob@example.com"],
        });
        const connection = await upsertWorkspaceConnection({
          id: "conn-rev-ops",
          provider: "hubspot",
          label: "Rev Ops HubSpot",
          allowedUserGroups: [group.id],
        });
        return connection.id;
      },
    );

    const bobCanResolve = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-groups" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "dispatch",
          provider: "hubspot",
          connectionId,
        }),
    );
    expect(bobCanResolve.available).toBe(true);

    await pglite
      .prepare("DELETE FROM org_members WHERE id = ?")
      .run("member-bob");
    const bobAfterOrgRemoval = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-groups" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "dispatch",
          provider: "hubspot",
          connectionId,
        }),
    );
    expect(bobAfterOrgRemoval.available).toBe(false);
    await pglite
      .prepare(
        "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("member-bob", "org-groups", "bob@example.com", "member", 2);

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-groups" },
      async () => {
        const groups = await import("./groups.js");
        const [group] = await groups.listWorkspaceUserGroups();
        await groups.upsertWorkspaceUserGroup({
          id: group.id,
          name: group.name,
          memberEmails: [],
        });
      },
    );

    const bobAfterRemoval = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-groups" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "dispatch",
          provider: "hubspot",
          connectionId,
        }),
    );
    expect(bobAfterRemoval.available).toBe(false);
  });

  it("rejects duplicate workspace user group names within an org", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { upsertWorkspaceUserGroup } = await import("./groups.js");

    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        joined_at BIGINT NOT NULL DEFAULT 0,
        federation_removal_pending_at INTEGER
      )
    `);
    await pglite
      .prepare(
        "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("member-owner", "org-groups", "owner@example.com", "owner", 1);

    await runWithRequestContext(
      { userEmail: "owner@example.com", orgId: "org-groups" },
      () =>
        upsertWorkspaceUserGroup({
          name: "Rev Ops",
          memberEmails: [],
        }),
    );

    await expect(
      runWithRequestContext(
        { userEmail: "owner@example.com", orgId: "org-groups" },
        () =>
          upsertWorkspaceUserGroup({
            name: " rev ops ",
            memberEmails: [],
          }),
      ),
    ).rejects.toThrow(/already exists/i);
  });

  it("rejects concurrent case-variant workspace group writes", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { listWorkspaceUserGroupsForOrg, upsertWorkspaceUserGroup } =
      await import("./groups.js");

    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        joined_at BIGINT NOT NULL DEFAULT 0,
        federation_removal_pending_at INTEGER
      )
    `);

    for (let attempt = 0; attempt < 10; attempt++) {
      const orgId = `org-groups-concurrent-${attempt}`;
      await pglite
        .prepare(
          "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)",
        )
        .run(
          `member-owner-${attempt}`,
          orgId,
          "owner@example.com",
          "owner",
          attempt,
        );

      const results = await Promise.allSettled(
        ["Finance", "finance"].map((name, index) =>
          runWithRequestContext({ userEmail: "owner@example.com", orgId }, () =>
            upsertWorkspaceUserGroup({
              id: `concurrent-group-${attempt}-${index}`,
              name,
              memberEmails: [],
            }),
          ),
        ),
      );
      const fulfilled = results.filter(
        (result): result is PromiseFulfilledResult<unknown> =>
          result.status === "fulfilled",
      );
      const rejected = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(
        String(rejected[0]?.reason?.message ?? rejected[0]?.reason),
      ).toMatch(/already exists/i);
      expect(await listWorkspaceUserGroupsForOrg(orgId)).toHaveLength(1);
    }
  });

  it("normalizes names for writers that do not know the derived column", async () => {
    const { ensureWorkspaceUserGroupsTable } = await import("./groups.js");
    const id = "legacy-writer-group";
    const orgId = "org-groups-legacy-writer";

    await ensureWorkspaceUserGroupsTable();
    await pglite
      .prepare(
        `INSERT INTO workspace_user_groups
          (id, org_id, name, member_emails_json, created_by_email, created_at, updated_at)
         VALUES (?, ?, ?, '[]', '', 0, 0)`,
      )
      .run(id, orgId, "Finance");

    const inserted = await pglite
      .prepare("SELECT normalized_name FROM workspace_user_groups WHERE id = ?")
      .all(id);
    expect(inserted[0]?.normalized_name).toBe("finance");

    await pglite
      .prepare(
        "UPDATE workspace_user_groups SET name = ?, normalized_name = NULL WHERE id = ?",
      )
      .run("Finance Team", id);
    const updated = await pglite
      .prepare("SELECT normalized_name FROM workspace_user_groups WHERE id = ?")
      .all(id);
    expect(updated[0]?.normalized_name).toBe("finance team");
  });

  it("scopes workspace connection grants to the active org", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      getWorkspaceConnectionGrant,
      listWorkspaceConnectionGrants,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-shared",
          provider: "github",
          label: "Team GitHub",
          allowedApps: ["brain"],
        });
        await upsertWorkspaceConnectionGrant({
          connectionId: "conn-shared",
          appId: "dispatch",
          scopes: ["repo:read"],
        });
      },
    );

    const bobGrants = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnectionGrants({ appId: "dispatch" }),
    );
    expect(bobGrants).toHaveLength(1);
    expect(bobGrants[0]).toMatchObject({
      connectionId: "conn-shared",
      provider: "github",
      appId: "dispatch",
      ownerEmail: "alice@example.com",
      grantedByEmail: "alice@example.com",
      orgId: "org-1",
      scopes: ["repo:read"],
    });

    const bobGrant = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => getWorkspaceConnectionGrant("conn-shared", "dispatch"),
    );
    expect(bobGrant?.id).toBe(bobGrants[0].id);

    const otherOrgGrants = await runWithRequestContext(
      { userEmail: "carol@example.com", orgId: "org-2" },
      () => listWorkspaceConnectionGrants({ appId: "dispatch" }),
    );
    expect(otherOrgGrants).toEqual([]);
  });

  it("marks scoped workspace connection and grant usage metadata", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnectionProviderCatalogForApp,
      listWorkspaceConnectionGrants,
      listWorkspaceConnections,
      markWorkspaceConnectionUsed,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-used",
          provider: "slack",
          label: "Team Slack",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnectionGrant({
          id: "grant-brain",
          connectionId: "conn-used",
          appId: "brain",
          credentialRefs: [{ key: "SLACK_BOT_TOKEN", scope: "org" }],
        });
      },
    );

    const usedAt = "2026-05-16T12:34:56.000Z";
    const marked = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        markWorkspaceConnectionUsed({
          connectionId: "conn-used",
          appId: "brain",
          usedAt,
        }),
    );
    expect(marked).toEqual({
      connectionUpdated: true,
      grantUpdated: true,
      lastUsedAt: usedAt,
    });

    const [connections, grants, catalog] = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        Promise.all([
          listWorkspaceConnections({ provider: "slack" }),
          listWorkspaceConnectionGrants({ connectionId: "conn-used" }),
          listWorkspaceConnectionProviderCatalogForApp({
            appId: "brain",
            provider: "slack",
          }),
        ]),
    );

    expect(connections[0]).toMatchObject({
      id: "conn-used",
      lastUsedAt: usedAt,
    });
    expect(grants[0]).toMatchObject({
      id: "grant-brain",
      lastUsedAt: usedAt,
    });
    expect(catalog.providers[0].workspaceConnection).toMatchObject({
      lastUsedAt: usedAt,
      connections: [
        expect.objectContaining({
          id: "conn-used",
          lastUsedAt: usedAt,
          explicitGrant: expect.objectContaining({
            id: "grant-brain",
            lastUsedAt: usedAt,
          }),
        }),
      ],
    });
  });

  it("filters connections by legacy allowed apps and explicit grants", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnections,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-open",
          provider: "slack",
          label: "Open Slack",
        });
        await upsertWorkspaceConnection({
          id: "conn-legacy-dispatch",
          provider: "gmail",
          label: "Legacy Dispatch Gmail",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnection({
          id: "conn-granted-dispatch",
          provider: "github",
          label: "Granted GitHub",
          allowedApps: ["brain"],
        });
        await upsertWorkspaceConnection({
          id: "conn-brain-only",
          provider: "notion",
          label: "Brain Notion",
          allowedApps: ["brain"],
        });
        await upsertWorkspaceConnectionGrant({
          connectionId: "conn-granted-dispatch",
          appId: "dispatch",
        });
      },
    );

    const dispatchConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ appId: "dispatch" }),
    );
    expect(
      dispatchConnections.map((connection) => connection.id).sort(),
    ).toEqual(["conn-granted-dispatch", "conn-legacy-dispatch", "conn-open"]);

    const brainConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ appId: "brain" }),
    );
    expect(brainConnections.map((connection) => connection.id).sort()).toEqual([
      "conn-brain-only",
      "conn-granted-dispatch",
      "conn-open",
    ]);
  });

  it("lists app-available workspace connections with access metadata", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnectionsForApp,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-open",
          provider: "slack",
          label: "Open Slack",
          config: { token: "xoxb-open-should-not-leak" },
          credentialRefs: [
            {
              key: "SLACK_BOT_TOKEN",
              scope: "org",
              value: "xoxb-ref-should-not-leak",
            },
          ],
        });
        await upsertWorkspaceConnection({
          id: "conn-allowed",
          provider: "slack",
          label: "Brain Slack",
          allowedApps: ["brain"],
        });
        await upsertWorkspaceConnection({
          id: "conn-granted",
          provider: "slack",
          label: "Granted Slack",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnection({
          id: "conn-not-granted",
          provider: "slack",
          label: "Dispatch Slack",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnectionGrant({
          id: "grant-brain",
          connectionId: "conn-granted",
          appId: "brain",
        });
      },
    );

    const connections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        listWorkspaceConnectionsForApp({ appId: "brain", provider: "slack" }),
    );

    expect(connections.map((connection) => connection.id).sort()).toEqual([
      "conn-allowed",
      "conn-granted",
      "conn-open",
    ]);
    expect(
      connections.map((connection) => ({
        id: connection.id,
        appAccess: connection.appAccess,
        explicitGrantId: connection.explicitGrant?.id ?? null,
      })),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "conn-open",
          appAccess: expect.objectContaining({
            available: true,
            mode: "all-apps",
          }),
          explicitGrantId: null,
        }),
        expect.objectContaining({
          id: "conn-allowed",
          appAccess: expect.objectContaining({
            available: true,
            mode: "allowed-app",
          }),
          explicitGrantId: null,
        }),
        expect.objectContaining({
          id: "conn-granted",
          appAccess: expect.objectContaining({
            available: true,
            mode: "explicit-grant",
            grantId: "grant-brain",
          }),
          explicitGrantId: "grant-brain",
        }),
      ]),
    );
    expect(JSON.stringify(connections)).not.toContain("xoxb-open");
    expect(JSON.stringify(connections)).not.toContain("xoxb-ref");
  });

  it("resolves requested app workspace connections with unavailable reasons", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionForApp, upsertWorkspaceConnection } =
      await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-open",
          provider: "github",
          label: "Open GitHub",
        });
        await upsertWorkspaceConnection({
          id: "conn-dispatch",
          provider: "github",
          label: "Dispatch GitHub",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnection({
          id: "conn-disabled",
          provider: "github",
          label: "Disabled GitHub",
          status: "disabled",
        });
        await upsertWorkspaceConnection({
          id: "conn-needs-reauth",
          provider: "github",
          label: "Expired GitHub",
          status: "needs_reauth",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "github",
          connectionId: "conn-open",
          requireConnected: true,
        }),
    );
    expect(resolved).toMatchObject({
      available: true,
      connection: {
        id: "conn-open",
        appAccess: {
          available: true,
          mode: "all-apps",
        },
      },
    });

    const notGranted = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "github",
          connectionId: "conn-dispatch",
        }),
    );
    expect(notGranted).toMatchObject({
      available: false,
      connection: {
        id: "conn-dispatch",
        appAccess: {
          available: false,
          mode: "unavailable",
        },
      },
    });
    expect(notGranted.reason).toMatch(/grant brain access/i);

    const disabled = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "github",
          connectionId: "conn-disabled",
        }),
    );
    expect(disabled).toMatchObject({
      available: false,
      connection: { id: "conn-disabled", status: "disabled" },
    });
    expect(disabled.reason).toMatch(/disabled/i);

    const needsConnected = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "github",
          connectionId: "conn-needs-reauth",
          requireConnected: true,
          includeDisabled: true,
        }),
    );
    expect(needsConnected).toMatchObject({
      available: false,
      connection: { id: "conn-needs-reauth", status: "needs_reauth" },
    });
    expect(needsConnected.reason).toMatch(/connected workspace connection/i);

    const missing = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "brain",
          provider: "github",
          connectionId: "conn-missing",
        }),
    );
    expect(missing).toMatchObject({
      available: false,
      connection: null,
      appAccess: null,
    });
    expect(missing.reason).toMatch(/not found/i);
  });

  it("can constrain implicit connection selection to the authenticated owner", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionForApp, upsertWorkspaceConnection } =
      await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "bigquery-alice",
          provider: "bigquery",
          label: "Alice Google",
        }),
    );
    await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "bigquery-bob",
          provider: "bigquery",
          label: "Bob Google",
        }),
    );

    const resolved = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "analytics",
          provider: "bigquery",
          connectionOwnerEmail: " ALICE@example.com ",
          requireConnected: true,
        }),
    );

    expect(resolved).toMatchObject({
      available: true,
      connection: {
        id: "bigquery-alice",
        ownerEmail: "alice@example.com",
      },
    });

    const otherOwnerConnection = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "analytics",
          provider: "bigquery",
          connectionId: "bigquery-bob",
          connectionOwnerEmail: "alice@example.com",
          requireConnected: true,
        }),
    );

    expect(otherOwnerConnection).toMatchObject({
      available: false,
      connection: null,
    });
    expect(otherOwnerConnection.reason).toMatch(/not found/i);
  });

  it("keeps an org-shared owner-bound OAuth grant to its owner, unlike other providers", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      resolveWorkspaceConnectionForApp,
      resolveWorkspaceConnectionsForApp,
      upsertWorkspaceConnection,
    } = await import("./store.js");

    const orgOAuth = {
      credentialMode: "oauth",
      workspaceConnectionScope: "organization",
    };
    const identity = ["openid", "email", "profile"];
    await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "sheets-bob",
          provider: "google_sheets",
          label: "Bob Sheets",
          config: orgOAuth,
          scopes: [...identity, "https://www.googleapis.com/auth/drive.file"],
        });
        await upsertWorkspaceConnection({
          id: "bigquery-service-account",
          provider: "bigquery",
          label: "Shared BigQuery",
          config: { workspaceConnectionScope: "organization" },
        });
        await upsertWorkspaceConnection({
          id: "drive-bob",
          provider: "google_drive",
          label: "Bob Drive",
          config: orgOAuth,
          scopes: [
            ...identity,
            "https://www.googleapis.com/auth/drive.file",
            "https://www.googleapis.com/auth/drive.readonly",
          ],
        });
      },
    );

    const asAlice = <T>(run: () => Promise<T>) =>
      runWithRequestContext(
        { userEmail: "alice@example.com", orgId: "org-1" },
        run,
      );

    const sheets = await asAlice(() =>
      resolveWorkspaceConnectionForApp({
        appId: "analytics",
        provider: "google_sheets",
        requireConnected: true,
      }),
    );
    expect(sheets).toMatchObject({ available: false, connection: null });
    expect(
      await asAlice(() =>
        resolveWorkspaceConnectionsForApp({
          appId: "analytics",
          provider: "google_sheets",
        }),
      ),
    ).toEqual([]);

    const drive = await asAlice(() =>
      resolveWorkspaceConnectionForApp({
        appId: "analytics",
        provider: "google_drive",
        requireConnected: true,
      }),
    );
    expect(drive).toMatchObject({
      available: true,
      connection: { id: "drive-bob" },
    });

    const serviceAccount = await asAlice(() =>
      resolveWorkspaceConnectionForApp({
        appId: "analytics",
        provider: "bigquery",
        requireConnected: true,
      }),
    );
    expect(serviceAccount).toMatchObject({
      available: true,
      connection: { id: "bigquery-service-account" },
    });

    const ownSheets = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "analytics",
          provider: "google_sheets",
          requireConnected: true,
        }),
    );
    expect(ownSheets).toMatchObject({
      available: true,
      connection: { id: "sheets-bob" },
    });
  });

  it("can select an owner's BigQuery connection by account id", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionForApp, upsertWorkspaceConnection } =
      await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "bigquery-alice-personal",
          provider: "bigquery",
          label: "Alice Personal Google",
          accountId: "alice-personal-account",
        }),
    );
    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "bigquery-alice-work",
          provider: "bigquery",
          label: "Alice Work Google",
          accountId: "alice-work-account",
        }),
    );

    const resolved = await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "analytics",
          provider: "bigquery",
          connectionOwnerEmail: "alice@example.com",
          accountId: "alice-personal-account",
          requireConnected: true,
        }),
    );

    expect(resolved).toMatchObject({
      available: true,
      connection: {
        id: "bigquery-alice-personal",
        ownerEmail: "alice@example.com",
        accountId: "alice-personal-account",
      },
    });
  });

  it("blocks connected OAuth grants that no longer meet provider scopes", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionForApp, upsertWorkspaceConnection } =
      await import("./store.js");
    const requestContext = {
      userEmail: "alice@example.com",
      orgId: "org-1",
    };

    await runWithRequestContext(requestContext, () =>
      upsertWorkspaceConnection({
        id: "conn-sheets-needs-reauth",
        provider: "google_sheets",
        label: "Google Sheets",
        accountId: "alice-google-account",
        status: "connected",
        scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
        config: { credentialMode: "oauth" },
      }),
    );

    const resolved = await runWithRequestContext(requestContext, () =>
      resolveWorkspaceConnectionForApp({
        appId: "analytics",
        provider: "google_sheets",
        connectionId: "conn-sheets-needs-reauth",
        requireConnected: true,
      }),
    );

    expect(resolved).toMatchObject({
      available: false,
      connection: {
        id: "conn-sheets-needs-reauth",
        status: "needs_reauth",
      },
    });
    expect(resolved.reason).toMatch(/needs_reauth/);
  });

  it("keeps a Google Calendar connection made before the calendar list scope connected", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionForApp, upsertWorkspaceConnection } =
      await import("./store.js");
    const requestContext = {
      userEmail: "alice@example.com",
      orgId: "org-1",
    };
    const connect = (id: string, scopes: string[]) =>
      runWithRequestContext(requestContext, () =>
        upsertWorkspaceConnection({
          id,
          provider: "google_calendar",
          label: `Google Calendar ${id}`,
          accountId: `account-${id}`,
          status: "connected",
          scopes,
          config: { credentialMode: "oauth" },
        }),
      );
    const resolve = (connectionId: string) =>
      runWithRequestContext(requestContext, () =>
        resolveWorkspaceConnectionForApp({
          appId: "calendar",
          provider: "google_calendar",
          connectionId,
          requireConnected: true,
        }),
      );
    const earlierScopes = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ];
    await connect("conn-calendar-before-list-scope", earlierScopes);
    await connect("conn-calendar-readonly-only", earlierScopes.slice(0, 4));

    await expect(
      resolve("conn-calendar-before-list-scope"),
    ).resolves.toMatchObject({
      available: true,
      connection: { status: "connected" },
    });
    await expect(resolve("conn-calendar-readonly-only")).resolves.toMatchObject(
      {
        available: false,
        connection: { status: "needs_reauth" },
      },
    );
  });

  it("accepts a connected Gmail app grant without the provider-wide scope superset", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      resolveWorkspaceConnectionForApp,
      listWorkspaceConnectionsForApp,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");
    const requestContext = {
      userEmail: "alice@example.com",
      orgId: "org-1",
    };
    const scopes = [
      "openid",
      "email",
      "https://www.googleapis.com/auth/gmail.modify",
    ];

    await runWithRequestContext(requestContext, async () => {
      await upsertWorkspaceConnection({
        id: "mail-test-app-gmail-modify",
        provider: "gmail",
        label: "Mail Gmail",
        accountId: "alice@example.com",
        status: "connected",
        scopes,
        config: { credentialMode: "oauth" },
        allowedApps: ["mail-test-app"],
      });
      await upsertWorkspaceConnectionGrant({
        connectionId: "mail-test-app-gmail-modify",
        appId: "mail-test-app",
        scopes,
        config: { credentialMode: "oauth" },
      });
    });

    const [listed] = await runWithRequestContext(requestContext, () =>
      listWorkspaceConnectionsForApp({
        appId: "mail-test-app",
        provider: "gmail",
      }),
    );
    expect(listed).toMatchObject({
      id: "mail-test-app-gmail-modify",
      status: "connected",
      explicitGrant: { scopes },
    });

    const resolved = await runWithRequestContext(requestContext, () =>
      resolveWorkspaceConnectionForApp({
        appId: "mail-test-app",
        provider: "gmail",
        connectionId: "mail-test-app-gmail-modify",
        requireConnected: true,
      }),
    );

    expect(resolved).toMatchObject({
      available: true,
      connection: {
        id: "mail-test-app-gmail-modify",
        status: "connected",
      },
      appAccess: { available: true },
    });

    const missingCapability = await runWithRequestContext(requestContext, () =>
      resolveWorkspaceConnectionForApp({
        appId: "mail-test-app",
        provider: "gmail",
        connectionId: "mail-test-app-gmail-modify",
        requireConnected: true,
        requiredScopeSets: [
          ["https://www.googleapis.com/auth/contacts.readonly"],
        ],
      }),
    );

    expect(missingCapability).toMatchObject({
      available: false,
      connection: {
        id: "mail-test-app-gmail-modify",
        status: "needs_reauth",
      },
    });
  });

  it("builds a reusable provider catalog for one app", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnectionProviderCatalogForApp,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-slack",
          provider: "slack",
          label: "Team Slack",
          allowedApps: ["dispatch"],
          credentialRefs: [{ key: "SLACK_BOT_TOKEN", scope: "org" }],
        });
        await upsertWorkspaceConnectionGrant({
          connectionId: "conn-slack",
          appId: "brain",
        });
      },
    );

    const catalog = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        listWorkspaceConnectionProviderCatalogForApp({
          appId: "brain",
          templateUse: "brain",
          provider: "slack",
        }),
    );

    expect(catalog).toMatchObject({
      appId: "brain",
      counts: {
        providers: 1,
        connections: 1,
        grants: 1,
        readyProviders: 1,
      },
    });
    expect(catalog.providers[0]).toMatchObject({
      id: "slack",
      workspaceConnection: {
        grantState: "connected",
        grantedConnectionCount: 1,
      },
      readiness: {
        status: "ready",
        missingRequiredCredentialKeys: [],
      },
    });
    expect(JSON.stringify(catalog)).not.toContain("xox");
  });

  it.each([
    ["notion", "connected"],
    ["gmail", "needs_reauth"],
  ])(
    "derives %s readiness from the provider's actual scope contract",
    async (provider, status) => {
      const { runWithRequestContext } =
        await import("../server/request-context.js");
      const {
        upsertWorkspaceConnection,
        upsertWorkspaceConnectionGrant,
        listWorkspaceConnectionsForApp,
      } = await import("./store.js");
      const connections = await runWithRequestContext(
        { userEmail: "owner@example.test", orgId: "org-1" },
        async () => {
          await upsertWorkspaceConnection({
            id: "scopeless-test",
            provider,
            label: "Synthetic account",
            status: "connected",
            scopes: [],
            config: { credentialMode: "oauth" },
          });
          await upsertWorkspaceConnectionGrant({
            connectionId: "scopeless-test",
            appId: "content",
            scopes: [],
          });
          return listWorkspaceConnectionsForApp({ appId: "content", provider });
        },
      );
      expect(connections).toHaveLength(1);
      expect(connections[0]?.status).toBe(status);
    },
  );

  it("revokes workspace connection grants without changing legacy allowed apps", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      listWorkspaceConnectionGrants,
      listWorkspaceConnections,
      resolveWorkspaceConnectionForApp,
      revokeWorkspaceConnectionGrant,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");
    const { registerWorkspaceConnectionLifecycleListener } =
      await import("./lifecycle.js");
    const lifecycle = vi.fn();
    const unregister = registerWorkspaceConnectionLifecycleListener(lifecycle);

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-granted",
          provider: "github",
          label: "Granted GitHub",
          allowedApps: ["brain"],
        });
        await upsertWorkspaceConnection({
          id: "conn-legacy",
          provider: "gmail",
          label: "Legacy Gmail",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnectionGrant({
          connectionId: "conn-granted",
          appId: "dispatch",
        });
      },
    );

    const beforeRevocation = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "dispatch",
          provider: "github",
          connectionId: "conn-granted",
          requireConnected: true,
        }),
    );
    expect(beforeRevocation).toMatchObject({
      available: true,
      connection: {
        id: "conn-granted",
        appAccess: { available: true, mode: "explicit-grant" },
      },
    });

    const otherOrgRevoked = await runWithRequestContext(
      { userEmail: "carol@example.com", orgId: "org-2" },
      () => revokeWorkspaceConnectionGrant("conn-granted", "dispatch"),
    );
    expect(otherOrgRevoked).toBe(false);

    const revoked = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => revokeWorkspaceConnectionGrant("conn-granted", "dispatch"),
    );
    expect(revoked).toBe(true);
    expect(lifecycle).toHaveBeenCalledWith({
      type: "grant-revoked",
      connectionId: "conn-granted",
      appId: "dispatch",
      ownerEmail: "bob@example.com",
      orgId: "org-1",
    });

    const afterRevocation = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionForApp({
          appId: "dispatch",
          provider: "github",
          connectionId: "conn-granted",
          requireConnected: true,
        }),
    );
    expect(afterRevocation).toMatchObject({
      available: false,
      connection: {
        id: "conn-granted",
        appAccess: { available: false, mode: "unavailable" },
      },
      appAccess: { available: false, mode: "unavailable" },
    });

    const grants = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnectionGrants({ appId: "dispatch" }),
    );
    expect(grants).toEqual([]);

    const dispatchConnections = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => listWorkspaceConnections({ appId: "dispatch" }),
    );
    expect(dispatchConnections.map((connection) => connection.id)).toEqual([
      "conn-legacy",
    ]);
    unregister();
  });

  it("redacts secret-shaped fields during serialization", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { serializeWorkspaceConnection, upsertWorkspaceConnection } =
      await import("./store.js");

    const saved = await runWithRequestContext(
      { userEmail: "alice@example.com" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-safe",
          provider: "openai",
          label: "OpenAI",
          config: {
            region: "us",
            apiKey: "sk-should-not-leak",
            nested: { accessToken: "token-should-not-leak" },
          },
          credentialRefs: [
            {
              key: "OPENAI_API_KEY",
              scope: "user",
              value: "raw-secret-should-not-leak",
            },
          ],
        }),
    );

    expect(JSON.stringify(saved)).not.toContain("sk-should-not-leak");
    expect(JSON.stringify(saved)).not.toContain("token-should-not-leak");
    expect(JSON.stringify(saved)).not.toContain("raw-secret-should-not-leak");
    expect(saved.config).toMatchObject({
      region: "us",
      apiKey: "[redacted]",
      nested: { accessToken: "[redacted]" },
    });
    expect(saved.credentialRefs[0]).toMatchObject({
      key: "OPENAI_API_KEY",
      scope: "user",
      value: "[redacted]",
    });

    const serialized = serializeWorkspaceConnection(saved);
    expect(JSON.stringify(serialized)).not.toContain("sk-should-not-leak");
    expect(JSON.stringify(serialized)).not.toContain("token-should-not-leak");
  });

  it("redacts secret-shaped grant fields during serialization", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const {
      serializeWorkspaceConnectionGrant,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    const grant = await runWithRequestContext(
      { userEmail: "alice@example.com" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-grant-safe",
          provider: "slack",
          label: "Slack",
        });
        return upsertWorkspaceConnectionGrant({
          connectionId: "conn-grant-safe",
          appId: "dispatch",
          config: {
            channel: "alerts",
            apiKey: "sk-should-not-leak",
            nested: { refreshToken: "refresh-should-not-leak" },
          },
          credentialRefs: [
            {
              key: "SLACK_BOT_TOKEN",
              scope: "org",
              value: "raw-secret-should-not-leak",
            },
          ],
        });
      },
    );

    expect(JSON.stringify(grant)).not.toContain("sk-should-not-leak");
    expect(JSON.stringify(grant)).not.toContain("refresh-should-not-leak");
    expect(JSON.stringify(grant)).not.toContain("raw-secret-should-not-leak");
    expect(grant.config).toMatchObject({
      channel: "alerts",
      apiKey: "[redacted]",
      nested: { refreshToken: "[redacted]" },
    });
    expect(grant.credentialRefs[0]).toMatchObject({
      key: "SLACK_BOT_TOKEN",
      scope: "org",
      value: "[redacted]",
    });

    const serialized = serializeWorkspaceConnectionGrant(grant);
    expect(JSON.stringify(serialized)).not.toContain("sk-should-not-leak");
    expect(JSON.stringify(serialized)).not.toContain("refresh-should-not-leak");
  });

  it("requires an exact owner-bound explicit grant and user vault reference even when all apps are allowed", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveExplicitUserConnectionCredential } =
      await import("./credentials.js");
    const {
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
      revokeWorkspaceConnectionGrant,
    } = await import("./store.js");
    const owner = { userEmail: "alice@example.com", orgId: "org-1" };
    const lookup = (key: string, connectionId = "conn-dav") =>
      resolveExplicitUserConnectionCredential({
        appId: "calendar-test-app",
        provider: "icloud",
        connectionId,
        key,
      });
    await runWithRequestContext(owner, async () => {
      await upsertWorkspaceConnection({
        id: "conn-dav",
        provider: "icloud",
        allowedApps: [],
        credentialRefs: [{ key: "DAV_UNRELATED", scope: "user" }],
      });
      await upsertWorkspaceConnection({
        id: "other-dav",
        provider: "icloud",
        allowedApps: ["calendar-test-app"],
      });
      await upsertWorkspaceConnectionGrant({
        id: "grant-dav",
        connectionId: "conn-dav",
        appId: "calendar-test-app",
        credentialRefs: [
          { key: "DAV_ONE", scope: "user" },
          { key: "DAV_WRONG_SCOPE", scope: "org" },
          { key: "DAV_MISSING", scope: "user" },
        ],
      });
      await upsertWorkspaceConnectionGrant({
        id: "grant-two",
        connectionId: "other-dav",
        appId: "calendar-test-app",
        credentialRefs: [{ key: "DAV_TWO", scope: "user" }],
      });
      await writeAppSecret({
        key: "DAV_ONE",
        value: "synthetic-value",
        scope: "user",
        scopeId: owner.userEmail,
      });
      await writeAppSecret({
        key: "DAV_TWO",
        value: "synthetic-second",
        scope: "user",
        scopeId: owner.userEmail,
      });
      await writeAppSecret({
        key: "DAV_UNRELATED",
        value: "synthetic-other",
        scope: "user",
        scopeId: owner.userEmail,
      });
      expect(await lookup("DAV_ONE")).toMatchObject({
        status: "resolved",
        value: "synthetic-value",
        provenance: {
          connectionId: "conn-dav",
          grantId: "grant-dav",
          credentialRef: { source: "grant" },
          secretScope: "user",
          backend: "secrets",
        },
      });
      expect(await lookup("DAV_UNRELATED")).toMatchObject({
        status: "missing_ref",
      });
      expect(await lookup("DAV_WRONG_SCOPE")).toMatchObject({
        status: "missing_ref",
      });
      vi.stubEnv("DAV_MISSING", "synthetic-fallback");
      expect(await lookup("DAV_MISSING")).toMatchObject({
        status: "missing_secret",
      });
      vi.unstubAllEnvs();
      expect(await lookup("DAV_ONE", "other-dav")).toMatchObject({
        status: "missing_ref",
      });
      expect(await lookup("DAV_TWO", "other-dav")).toMatchObject({
        status: "resolved",
        value: "synthetic-second",
        provenance: {
          connectionId: "other-dav",
          grantId: "grant-two",
          appAccessMode: "allowed-app",
        },
      });
    });
    await expect(
      runWithRequestContext(
        { userEmail: "bob@example.com", orgId: "org-1" },
        () => lookup("DAV_ONE"),
      ),
    ).resolves.toMatchObject({ status: "not_available" });
    await expect(
      runWithRequestContext(
        { userEmail: "alice@example.com", orgId: "other-org" },
        () => lookup("DAV_ONE"),
      ),
    ).resolves.toMatchObject({ status: "not_available" });
    await expect(
      runWithRequestContext(
        {
          userEmail: "alice@example.com",
          orgId: "org-1",
          credentialScope: "org",
        },
        () => lookup("DAV_ONE"),
      ),
    ).resolves.toMatchObject({ status: "not_available" });
    await runWithRequestContext(owner, async () => {
      const originalExecute = sharedClient.execute.bind(sharedClient);
      const execute = vi
        .spyOn(sharedClient, "execute")
        .mockImplementation(async (arg) => {
          const sql = typeof arg === "string" ? arg : arg.sql;
          if (/select[\s\S]*from app_secrets/i.test(sql))
            throw new Error("synthetic vault failure");
          return originalExecute(arg);
        });
      expect(await lookup("DAV_ONE")).toMatchObject({ status: "error" });
      execute.mockRestore();
      await revokeWorkspaceConnectionGrant("conn-dav", "calendar-test-app");
      expect(await lookup("DAV_ONE")).toMatchObject({
        status: "not_available",
      });
    });
  });

  it("resolves runtime credentials from granted workspace connection refs", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const {
      getWorkspaceConnection,
      getWorkspaceConnectionGrant,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-slack",
          provider: "slack",
          label: "Team Slack",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnectionGrant({
          id: "grant-brain",
          connectionId: "conn-slack",
          appId: "brain",
          credentialRefs: [{ key: "SLACK_BOT_TOKEN", scope: "org" }],
        });
        await writeAppSecret({
          key: "SLACK_BOT_TOKEN",
          value: "xoxb-runtime-token",
          scope: "org",
          scopeId: "org-1",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "brain",
          provider: "slack",
          key: "SLACK_BOT_TOKEN",
        }),
    );

    expect(resolved).toMatchObject({
      available: true,
      status: "resolved",
      value: "xoxb-runtime-token",
      provenance: {
        source: "workspace_connection",
        provider: "slack",
        requestedKey: "SLACK_BOT_TOKEN",
        resolvedKey: "SLACK_BOT_TOKEN",
        connectionId: "conn-slack",
        connectionLabel: "Team Slack",
        grantId: "grant-brain",
        appAccessMode: "explicit-grant",
        secretScope: "org",
        backend: "secrets",
        credentialRef: {
          key: "SLACK_BOT_TOKEN",
          source: "grant",
        },
      },
    });

    const [connection, grant] = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        Promise.all([
          getWorkspaceConnection("conn-slack"),
          getWorkspaceConnectionGrant("conn-slack", "brain"),
        ]),
    );
    expect(connection?.lastUsedAt).toEqual(expect.any(String));
    expect(grant?.lastUsedAt).toEqual(expect.any(String));
    expect(Date.parse(connection?.lastUsedAt ?? "")).toBeGreaterThan(0);
    expect(grant?.lastUsedAt).toBe(connection?.lastUsedAt);
  }, 15_000);

  it("does not use a reviewer credential for an org-scoped workspace connection read", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "customer@example.com", orgId: "customer-org" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-customer-bigquery",
          provider: "bigquery",
          label: "Customer BigQuery",
          allowedApps: ["analytics"],
          credentialRefs: [{ key: "BIGQUERY_PROJECT_ID" }],
        }),
    );
    await writeAppSecret({
      key: "BIGQUERY_PROJECT_ID",
      value: "reviewer-project",
      scope: "user",
      scopeId: "admin@example.com",
    });

    const result = await runWithRequestContext(
      {
        userEmail: "admin@example.com",
        orgId: "customer-org",
        credentialScope: "org",
      },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "analytics",
          provider: "bigquery",
          key: "BIGQUERY_PROJECT_ID",
        }),
    );

    expect(result.available).toBe(false);
    expect(result.value).toBeUndefined();
  });

  it("skips last-used recording when recordUsage is false", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const {
      getWorkspaceConnection,
      upsertWorkspaceConnection,
      upsertWorkspaceConnectionGrant,
    } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-slack-peek",
          provider: "slack",
          label: "Team Slack",
          allowedApps: ["dispatch"],
        });
        await upsertWorkspaceConnectionGrant({
          id: "grant-brain-peek",
          connectionId: "conn-slack-peek",
          appId: "brain",
          credentialRefs: [{ key: "SLACK_BOT_TOKEN", scope: "org" }],
        });
        await writeAppSecret({
          key: "SLACK_BOT_TOKEN",
          value: "xoxb-peek-token",
          scope: "org",
          scopeId: "org-1",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "brain",
          provider: "slack",
          key: "SLACK_BOT_TOKEN",
          recordUsage: false,
        }),
    );
    expect(resolved).toMatchObject({
      available: true,
      status: "resolved",
      value: "xoxb-peek-token",
    });

    const connection = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () => getWorkspaceConnection("conn-slack-peek"),
    );
    expect(connection?.lastUsedAt).toBeNull();
  }, 15_000);

  it("reports missing workspace connections and missing grants without reading env credentials", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    process.env.SLACK_BOT_TOKEN = "env-token-must-not-be-used";

    const missingConnection = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "brain",
          provider: "slack",
          key: "SLACK_BOT_TOKEN",
        }),
    );
    expect(missingConnection).toMatchObject({
      available: false,
      status: "not_available",
    });
    expect(missingConnection.value).toBeUndefined();

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      () =>
        upsertWorkspaceConnection({
          id: "conn-dispatch",
          provider: "slack",
          label: "Dispatch Slack",
          allowedApps: ["dispatch"],
          credentialRefs: [{ key: "SLACK_BOT_TOKEN", scope: "org" }],
        }),
    );

    const missingGrant = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "brain",
          provider: "slack",
          key: "SLACK_BOT_TOKEN",
          connectionId: "conn-dispatch",
        }),
    );
    expect(missingGrant).toMatchObject({
      available: false,
      status: "not_available",
      checked: [
        expect.objectContaining({
          status: "not_available",
          connectionId: "conn-dispatch",
          appAccessMode: "unavailable",
        }),
      ],
    });
    expect(missingGrant.reason).toMatch(/grant brain access/i);
    expect(missingGrant.value).toBeUndefined();
  });

  it("resolves provider credential key aliases for workspace connection refs", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-hubspot",
          provider: "hubspot",
          label: "Team HubSpot",
          credentialRefs: [{ key: "HUBSPOT_PRIVATE_APP_TOKEN", scope: "org" }],
        });
        await writeAppSecret({
          key: "HUBSPOT_ACCESS_TOKEN",
          value: "pat-alias-token",
          scope: "org",
          scopeId: "org-1",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "analytics",
          provider: "hubspot",
          key: "HUBSPOT_ACCESS_TOKEN",
        }),
    );

    expect(resolved).toMatchObject({
      available: true,
      status: "resolved",
      value: "pat-alias-token",
      provenance: {
        requestedKey: "HUBSPOT_ACCESS_TOKEN",
        resolvedKey: "HUBSPOT_ACCESS_TOKEN",
        credentialRef: {
          key: "HUBSPOT_PRIVATE_APP_TOKEN",
          source: "connection",
        },
      },
    });
  });

  it("resolves an explicitly registered legacy HubSpot secret ref", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { writeAppSecret } = await import("../secrets/index.js");
    const { resolveWorkspaceConnectionCredentialForApp } =
      await import("./credentials.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-hubspot-secret-ref",
          provider: "hubspot",
          label: "Team HubSpot (legacy ref)",
          credentialRefs: [{ key: "HUBSPOT_SECRET_KEY", scope: "org" }],
        });
        await writeAppSecret({
          key: "HUBSPOT_SECRET_KEY",
          value: "legacy-ref-token",
          scope: "org",
          scopeId: "org-1",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialForApp({
          appId: "analytics",
          provider: "hubspot",
          key: "HUBSPOT_PRIVATE_APP_TOKEN",
        }),
    );

    expect(resolved).toMatchObject({
      available: true,
      status: "resolved",
      value: "legacy-ref-token",
      provenance: {
        requestedKey: "HUBSPOT_PRIVATE_APP_TOKEN",
        resolvedKey: "HUBSPOT_SECRET_KEY",
        credentialRef: {
          key: "HUBSPOT_SECRET_KEY",
          source: "connection",
        },
      },
    });
  });

  it("falls back to legacy scoped credentials and reports multi-key misses", async () => {
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { saveCredential } = await import("../credentials/index.js");
    const { resolveWorkspaceConnectionCredentialsForApp } =
      await import("./credentials.js");
    const { upsertWorkspaceConnection } = await import("./store.js");

    await runWithRequestContext(
      { userEmail: "alice@example.com", orgId: "org-1" },
      async () => {
        await upsertWorkspaceConnection({
          id: "conn-github",
          provider: "github",
          label: "Team GitHub",
          credentialRefs: [
            { key: "GITHUB_TOKEN", scope: "org" },
            { key: "GITHUB_WEBHOOK_SECRET", scope: "org" },
          ],
        });
        await saveCredential("GITHUB_TOKEN", "legacy-github-token", {
          userEmail: "alice@example.com",
          orgId: "org-1",
          scope: "org",
        });
      },
    );

    const resolved = await runWithRequestContext(
      { userEmail: "bob@example.com", orgId: "org-1" },
      () =>
        resolveWorkspaceConnectionCredentialsForApp({
          appId: "brain",
          provider: "github",
          keys: ["GITHUB_TOKEN", "GITHUB_WEBHOOK_SECRET"],
        }),
    );

    expect(resolved).toMatchObject({
      available: false,
      values: { GITHUB_TOKEN: "legacy-github-token" },
      missingKeys: ["GITHUB_WEBHOOK_SECRET"],
      results: {
        GITHUB_TOKEN: {
          status: "resolved",
          provenance: {
            backend: "credentials",
            secretScope: "org",
          },
        },
        GITHUB_WEBHOOK_SECRET: {
          status: "missing_secret",
        },
      },
    });
  });
});
