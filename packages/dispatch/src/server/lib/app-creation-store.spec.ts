import { createHmac } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { ActionContractError } from "@agent-native/core/action";
import type { WorkspaceAppAccessCheck } from "@agent-native/core/org";
import {
  CredentialStoreUnavailableError,
  runWithRequestContext,
} from "@agent-native/core/server";
import { workspaceAppAddressProblem } from "@agent-native/core/shared/workspace-links";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../../../../core/src/app-config/index.js";
import { __resetProcessMemberOrgCacheForTests } from "../../../../core/src/org/request-org-cache.js";
import { mountActionRoutes } from "../../../../core/src/server/action-routes.js";
import claimWorkspaceAppOrganization from "../../actions/claim-workspace-app-organization.js";
import listWorkspaceAppsAction from "../../actions/list-workspace-apps.js";
import {
  archiveWorkspaceApp,
  generateWorkspaceAppDescription,
  getAppCreationSettings,
  listAvailableWorkspaceTemplates,
  listOrganizationVisibleWorkspaceApps,
  listWorkspaceApps,
  getWorkspaceInfo,
  resolveBuilderAppOrigin,
  resolvedBuilderWorkspaceUrl,
  scaffoldWorkspaceAppFromTemplate,
  setAppCreationSettings,
  startWorkspaceAppCreation,
  updateWorkspaceAppMetadata,
} from "./app-creation-store.js";
import {
  orgAppsDirectoryAccessCache,
  orgAppsDirectoryCache,
} from "./org-apps-directory-cache.js";

const coreRequire = createRequire(
  new URL("../../../../core/package.json", import.meta.url),
);
const { createApp } = await import(coreRequire.resolve("h3/node"));

const originalFetch = globalThis.fetch;
const settingsKey = "dispatch-app-creation-settings:user:dev@example.test";

function verifyJwtWithSecret(
  token: string,
  secret: string,
): Record<string, unknown> {
  const [header, payload, signature] = token.split(".");
  const expected = createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  if (signature !== expected || !payload) {
    throw new Error("JWT signature did not match the provided secret.");
  }
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}

const mocks = vi.hoisted(() => {
  const settings = new Map<string, unknown>();
  const state = {
    orgRole: "admin" as string | null,
    workspaceApps: [] as Record<string, unknown>[],
  };
  const executedSql: string[] = [];
  return {
    settings,
    state,
    executedSql,
    getSetting: vi.fn(async (key: string) => settings.get(key) ?? null),
    mutateSetting: vi.fn(
      async (key: string, updater: (current: any) => any) => {
        const next = await updater(settings.get(key) ?? null);
        settings.set(key, next);
        return next;
      },
    ),
    putSetting: vi.fn(async (key: string, value: unknown) => {
      settings.set(key, value);
    }),
    getOrgSetting: vi.fn(async () => null),
    getOrgDomain: vi.fn(async (orgId: string) =>
      orgId ? "example.test" : null,
    ),
    getOrgA2ASecret: vi.fn(async () => null as string | null),
    signA2AToken: vi.fn(),
    checkWorkspaceAppAccess: vi.fn(
      async (..._args: unknown[]): Promise<WorkspaceAppAccessCheck> => true,
    ),
    checkWorkspaceAppAccessFromRowsOutcome: vi.fn(
      async (..._args: unknown[]): Promise<WorkspaceAppAccessCheck> => false,
    ),
    resolveAccess: vi.fn(async () => ({
      role: "viewer",
      resource: {},
    })),
    readOrgMemberRole: vi.fn(async () => state.orgRole),
    getDbExec: vi.fn(() => ({
      execute: vi.fn(async (statement: unknown) => {
        const sql =
          typeof statement === "string"
            ? statement
            : String((statement as { sql?: unknown })?.sql ?? "");
        executedSql.push(sql);
        if (sql.includes("SELECT id, org_id, visibility, org_enabled")) {
          const args = (statement as { args?: unknown[] }).args ?? [];
          return {
            rows: state.workspaceApps.filter((app) => args.includes(app.id)),
            rowsAffected: 0,
          };
        }
        if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
          const args = (statement as { args?: unknown[] }).args ?? [];
          return {
            rows: state.workspaceApps.filter((app) => args.includes(app.id)),
            rowsAffected: 0,
          };
        }
        if (sql.includes("INSERT INTO workspace_apps"))
          return { rows: [], rowsAffected: 1 };
        if (sql.includes("SELECT id FROM workspace_apps")) {
          return { rows: [], rowsAffected: 0 };
        }
        return {
          rows: state.orgRole ? [{ role: state.orgRole }] : [],
          rowsAffected: 0,
        };
      }),
    })),
    getDb: vi.fn(() => ({
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () =>
            state.workspaceApps
              .filter(
                (app) =>
                  app.org_id === "org-123" &&
                  app.visibility === "org" &&
                  app.org_enabled === 1,
              )
              .map((app) => ({ id: String(app.id) })),
          ),
        })),
      })),
    })),
    resolveBuilderRequestAuthorization: vi.fn(),
    isBuilderApiTimeoutError: vi.fn((_error: unknown) => false),
    resolveBuilderCredentialsDetailed: vi.fn(async () => ({
      privateKey: null as string | null,
      publicKey: null as string | null,
      userId: null as string | null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed: false,
    })),
    createBuilderProject: vi.fn(),
    runBuilderAgent: vi.fn(),
    getBuilderBranchProjectId: vi.fn(() => ""),
    readConfiguredWorkspaceAppHomePath: vi.fn(async () => undefined),
    writeAppSecret: vi.fn(async () => "secret-id"),
    deleteAppSecret: vi.fn(async () => true),
    listSecretOptions: vi.fn(
      async (): Promise<Array<{ id: string; credentialKey: string }>> => [],
    ),
    createVaultRequest: vi.fn(async () => ({})),
    listWorkspaceResourceOptions: vi.fn(
      async (): Promise<
        Array<{ id: string; name: string; kind: string; path: string }>
      > => [],
    ),
    grantWorkspaceResourcesToApp: vi.fn(async () => ({})),
  };
});

vi.mock("@agent-native/core/a2a", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/a2a")>();
  mocks.signA2AToken.mockImplementation((...args: any[]) =>
    actual.signA2AToken(...args),
  );
  return {
    ...actual,
    signA2AToken: (...args: any[]) => mocks.signA2AToken(...args),
  };
});

vi.mock("../../db/index.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../db/index.js")>();
  return { ...actual, getDb: mocks.getDb };
});

vi.mock("@agent-native/core/secrets", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/secrets")>();
  return {
    ...actual,
    writeAppSecret: (...args: any[]) => mocks.writeAppSecret(...args),
    deleteAppSecret: (...args: any[]) => mocks.deleteAppSecret(...args),
  };
});

vi.mock(
  "../../../../core/src/server/framework-request-handler.js",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../../../core/src/server/framework-request-handler.js")
      >();
    return {
      ...actual,
      getH3App: (nitroApp: { app: unknown }) => nitroApp.app,
    };
  },
);

vi.mock("../../../../core/src/db/client.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../../core/src/db/client.js")>();
  return { ...actual, getDbExec: () => mocks.getDbExec() };
});

vi.mock("@agent-native/core/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@agent-native/core/db")>();
  return {
    ...actual,
    getDbExec: () => mocks.getDbExec(),
  };
});

vi.mock("@agent-native/core/settings", () => ({
  getSetting: (...args: any[]) => mocks.getSetting(...args),
  mutateSetting: (...args: any[]) => mocks.mutateSetting(...args),
  putSetting: (...args: any[]) => mocks.putSetting(...args),
  getOrgSetting: (...args: any[]) => mocks.getOrgSetting(...args),
}));

vi.mock("@agent-native/core/org", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/org")>();
  return {
    ...actual,
    ...(await import("../../../../core/src/org/workspace-app-access-outcome.js")),
    getOrgA2ASecret: (...args: any[]) => mocks.getOrgA2ASecret(...args),
    getOrgDomain: (...args: any[]) => mocks.getOrgDomain(...args),
    claimWorkspaceAppForOrganization: (
      await import("../../../../core/src/org/workspace-app-access.js")
    ).claimWorkspaceAppForOrganization,
    checkWorkspaceAppAccess: (...args: unknown[]) =>
      mocks.checkWorkspaceAppAccess(...args),
    checkWorkspaceAppAccessFromRowsOutcome: (...args: unknown[]) =>
      mocks.checkWorkspaceAppAccessFromRowsOutcome(...args),
  };
});

vi.mock("@agent-native/core/sharing", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/sharing")>();
  return {
    ...actual,
    resolveAccess: (...args: any[]) => mocks.resolveAccess(...args),
    // core's own tests prove resolveAccessMany agrees with resolveAccess, so
    // this double answers through the same per-app mock the cases configure.
    resolveAccessMany: async (
      resourceType: string,
      resourceIds: string[],
      ...rest: any[]
    ) => {
      const access = new Map<string, unknown>();
      for (const id of resourceIds) {
        const resolved = await mocks.resolveAccess(resourceType, id, ...rest);
        if (resolved) access.set(id, resolved);
      }
      return access;
    },
  };
});

vi.mock("@agent-native/core/server", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/server")>();
  return {
    ...actual,
    readOrgMemberRole: (...args: any[]) => mocks.readOrgMemberRole(...args),
    isBuilderApiTimeoutError: (error: unknown) =>
      mocks.isBuilderApiTimeoutError(error),
    resolveBuilderRequestAuthorization: (...args: unknown[]) =>
      mocks.resolveBuilderRequestAuthorization(...args),
    resolveBuilderCredentialsDetailed: (...args: any[]) =>
      mocks.resolveBuilderCredentialsDetailed(...args),
    createBuilderProject: (...args: any[]) =>
      mocks.createBuilderProject(...args),
    runBuilderAgent: (...args: any[]) => mocks.runBuilderAgent(...args),
    getBuilderBranchProjectId: (...args: any[]) =>
      mocks.getBuilderBranchProjectId(...args),
    readConfiguredWorkspaceAppHomePath: (...args: any[]) =>
      mocks.readConfiguredWorkspaceAppHomePath(...args),
    resolveAppRuntimeUrl: (...args: any[]) =>
      actual.resolveAppRuntimeUrl(...args),
    resolveVercelDeploymentProtectionHeaders: (...args: any[]) =>
      actual.resolveVercelDeploymentProtectionHeaders(...args),
  };
});

vi.mock("./dispatch-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./dispatch-store.js")>();
  return {
    ...actual,
    recordAudit: vi.fn(async () => {}),
  };
});

vi.mock("./vault-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./vault-store.js")>();
  return {
    ...actual,
    listSecretOptions: () => mocks.listSecretOptions(),
    createRequest: (input: unknown) => mocks.createVaultRequest(input),
  };
});

vi.mock("./workspace-resources-store.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./workspace-resources-store.js")>();
  return {
    ...actual,
    listWorkspaceResourceOptions: () => mocks.listWorkspaceResourceOptions(),
    grantWorkspaceResourcesToApp: (input: unknown) =>
      mocks.grantWorkspaceResourcesToApp(input),
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mocks.executedSql.length = 0;
  mocks.settings.clear();
  mocks.getOrgSetting.mockReset();
  mocks.getOrgSetting.mockResolvedValue(null);
  mocks.getOrgA2ASecret.mockReset();
  mocks.getOrgA2ASecret.mockResolvedValue(null);
  mocks.checkWorkspaceAppAccess.mockReset();
  mocks.checkWorkspaceAppAccess.mockResolvedValue(true);
  mocks.checkWorkspaceAppAccessFromRowsOutcome.mockReset();
  mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue(false);
  mocks.mutateSetting.mockReset();
  mocks.mutateSetting.mockImplementation(
    async (key: string, updater: (current: any) => any) => {
      const next = await updater(mocks.settings.get(key) ?? null);
      mocks.settings.set(key, next);
      return next;
    },
  );
  mocks.state.orgRole = "admin";
  mocks.readOrgMemberRole.mockReset();
  mocks.readOrgMemberRole.mockImplementation(async () => mocks.state.orgRole);
  mocks.state.workspaceApps = [];
  orgAppsDirectoryCache.clear();
  orgAppsDirectoryAccessCache.clear();
  mocks.getDbExec.mockReset();
  mocks.getDbExec.mockImplementation(() => ({
    execute: vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      mocks.executedSql.push(sql);
      if (sql.includes("SELECT id, org_id, visibility, org_enabled")) {
        const args = (statement as { args?: unknown[] }).args ?? [];
        return {
          rows: mocks.state.workspaceApps.filter((app) =>
            args.includes(app.id),
          ),
          rowsAffected: 0,
        };
      }
      if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
        const args = (statement as { args?: unknown[] }).args ?? [];
        return {
          rows: mocks.state.workspaceApps.filter((app) =>
            args.includes(app.id),
          ),
          rowsAffected: 0,
        };
      }
      if (sql.includes("INSERT INTO workspace_apps"))
        return { rows: [], rowsAffected: 1 };
      if (sql.includes("SELECT id FROM workspace_apps")) {
        return { rows: [], rowsAffected: 0 };
      }
      return {
        rows: mocks.state.orgRole ? [{ role: mocks.state.orgRole }] : [],
        rowsAffected: 0,
      };
    }),
  }));
  mocks.resolveAccess.mockReset();
  mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });
  mocks.resolveBuilderRequestAuthorization.mockReset();
  mocks.isBuilderApiTimeoutError.mockReset();
  mocks.isBuilderApiTimeoutError.mockReturnValue(false);
  mocks.resolveBuilderCredentialsDetailed.mockResolvedValue({
    privateKey: null,
    publicKey: null,
    userId: null,
    orgName: null,
    orgKind: null,
    subscription: null,
    subscriptionLevel: null,
    subscriptionName: null,
    isEnterprise: null,
    isFreeAccount: null,
    source: null,
    lookupFailed: false,
  });
  mocks.getBuilderBranchProjectId.mockReturnValue("");
  mocks.readConfiguredWorkspaceAppHomePath.mockReset();
  mocks.readConfiguredWorkspaceAppHomePath.mockResolvedValue(undefined);
  mocks.createBuilderProject.mockReset();
  mocks.createBuilderProject.mockResolvedValue({
    projectId: "project-created",
    name: "Agent-Native Workspace",
    browserUrl: "https://builder.io/app/projects/project-created",
    created: true,
  });
  mocks.listSecretOptions.mockReset();
  mocks.listSecretOptions.mockResolvedValue([]);
  mocks.createVaultRequest.mockReset();
  mocks.createVaultRequest.mockResolvedValue({});
  mocks.listWorkspaceResourceOptions.mockReset();
  mocks.listWorkspaceResourceOptions.mockResolvedValue([]);
  mocks.grantWorkspaceResourcesToApp.mockReset();
  mocks.grantWorkspaceResourcesToApp.mockResolvedValue({});
  globalThis.fetch = originalFetch;
});

describe("getAppCreationSettings", () => {
  it("treats the Dispatch project as authoritative over the environment", async () => {
    mocks.settings.set("dispatch-app-creation-settings:org:builder_io", {
      builderProjectId: "dispatch-project",
    });
    vi.stubEnv("DISPATCH_BUILDER_PROJECT_ID", "stale-env-project");

    const result = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "builder_io" },
      () => getAppCreationSettings(),
    );

    expect(result).toMatchObject({
      builderProjectId: "dispatch-project",
      builderProjectIdSource: "dispatch",
      envBuilderProjectId: "stale-env-project",
    });
  });

  it("treats an explicit Dispatch null as disabled over the environment", async () => {
    mocks.settings.set("dispatch-app-creation-settings:org:builder_io", {
      builderProjectId: null,
    });
    vi.stubEnv("DISPATCH_BUILDER_PROJECT_ID", "stale-env-project");

    const result = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "builder_io" },
      () => getAppCreationSettings(),
    );

    expect(result).toMatchObject({
      builderProjectId: null,
      builderProjectIdSource: "dispatch",
      envBuilderProjectId: "stale-env-project",
      builderBranchingEnabled: false,
    });
  });
});

describe("listWorkspaceApps", () => {
  let isolatedCwd: string | null = null;
  let isolatedCwdSpy: ReturnType<typeof vi.spyOn> | null = null;

  beforeEach(() => {
    isolatedCwd = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-list-workspace-apps-"),
    );
    isolatedCwdSpy = vi.spyOn(process, "cwd").mockReturnValue(isolatedCwd);
  });

  afterEach(() => {
    isolatedCwdSpy?.mockRestore();
    isolatedCwdSpy = null;
    if (isolatedCwd) {
      fs.rmSync(isolatedCwd, { recursive: true, force: true });
      isolatedCwd = null;
    }
  });

  function stubNoPendingContext() {
    for (const key of [
      "BRANCH",
      "HEAD",
      "VERCEL_GIT_COMMIT_REF",
      "CF_PAGES_BRANCH",
      "RENDER_GIT_BRANCH",
      "FLY_BRANCH",
      "WORKSPACE_GATEWAY_URL",
      "DEPLOY_PRIME_URL",
      "DEPLOY_URL",
      "URL",
      "APP_URL",
      "BETTER_AUTH_URL",
      "VERCEL",
      "VERCEL_ENV",
      "VERCEL_URL",
      "VERCEL_BRANCH_URL",
      "VERCEL_PROJECT_PRODUCTION_URL",
    ]) {
      vi.stubEnv(key, "");
    }
  }

  function stubManifest(
    apps = [{ id: "dispatch", name: "Dispatch", path: "/dispatch" }],
  ) {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", JSON.stringify(apps));
  }

  function pendingApp(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      description: `${id} is being created`,
      path: `/${id}`,
      builderUrl: `https://builder.io/app/projects/project-123/branch/${id}`,
      branchName: id,
      projectId: "project-123",
      createdAt: "2026-05-20T18:00:00.000Z",
      updatedAt: "2026-05-20T18:00:00.000Z",
      expiresAt: "2999-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  describe("registry authorization failures", () => {
    async function exerciseRegistryAccess(
      mode: "throw" | "permanent" | "deny",
    ) {
      stubNoPendingContext();
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "analytics", name: "Analytics", path: "/analytics" },
        { id: "board", name: "Board", path: "/board" },
      ]);
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://dispatch.example.test",
      );
      vi.stubEnv("AGENT_NATIVE_APP_ID", "analytics");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "analytics");
      resetAppConfigForTests();
      __resetProcessMemberOrgCacheForTests();
      mocks.state.orgRole = "member";
      mocks.state.workspaceApps = ["analytics", "board"].map((id) => ({
        id,
        owner_email: "owner@example.test",
        org_id: "org-123",
        visibility: "private",
        org_enabled: mode === "deny" && id === "analytics" ? 0 : 1,
      }));
      mocks.getDbExec.mockImplementation(() => ({
        execute: vi.fn(async (statement: unknown) => {
          const query = statement as { sql?: string; args?: unknown[] };
          if (typeof query.sql !== "string")
            return { rows: [], rowsAffected: 0 };
          mocks.executedSql.push(query.sql);
          if (query.sql.includes("INSERT INTO workspace_apps"))
            return { rows: [], rowsAffected: 1 };
          if (query.sql.includes("SELECT allowed_domain"))
            return {
              rows: [{ allowed_domain: "example.test" }],
              rowsAffected: 0,
            };
          if (query.sql.includes("SELECT a2a_secret"))
            return { rows: [], rowsAffected: 0 };
          if (query.sql.includes("SELECT org_enabled"))
            return { rows: [], rowsAffected: 0 };
          if (query.sql.includes("SELECT id, owner_email, org_id, visibility"))
            return {
              rows: mocks.state.workspaceApps.filter((app) =>
                query.args?.includes(app.id),
              ),
              rowsAffected: 0,
            };
          if (query.sql.includes("FROM org_members m"))
            return { rows: [{ role: "member" }], rowsAffected: 0 };
          return { rows: [], rowsAffected: 0 };
        }),
      }));
      if (mode !== "deny")
        mocks.resolveAccess.mockRejectedValue(
          Object.assign(new Error("secret provider payload"), {
            code: mode === "throw" ? "08006" : "42P01",
          }),
        );
      else
        mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });
      const registryCalls: string[] = [];
      const registryResults: { status: number; body: unknown }[] = [];
      const registry = createApp();
      mountActionRoutes(
        { app: registry },
        {
          "list-workspace-apps": listWorkspaceAppsAction,
          "claim-workspace-app-organization": claimWorkspaceAppOrganization,
        },
        {
          actionRouteAuth: {
            resolveCaller: async (event) => {
              const token = event.req.headers
                .get("authorization")
                ?.replace(/^Bearer /, "");
              if (!token) throw new Error("Missing bearer token");
              verifyJwtWithSecret(token, "test-a2a-secret");
              return {
                owner: "dev@example.test",
                anonymous: false,
                orgId: "org-123",
              };
            },
          },
        },
      );
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = new URL(String(input));
          registryCalls.push(url.pathname);
          const response = await registry.fetch(new Request(url, init));
          registryResults.push({
            status: response.status,
            body: await response.clone().json(),
          });
          return response;
        }),
      );
      const run = vi.fn(async () => ({ ok: true }));
      const request = (appId = "analytics") => {
        vi.stubEnv("AGENT_NATIVE_APP_ID", appId);
        vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", appId);
        resetAppConfigForTests();
        const app = createApp();
        mountActionRoutes(
          { app },
          {
            "list-resource-shares": {
              http: { method: "GET" },
              readOnly: false,
              requiresAuth: true,
              run,
            },
          },
          {
            appId,
            mcpDirectoryWidgetAppId: appId,
            mcpDirectoryWidgetResourceUri: `ui://${appId}/shell`,
            mcpDirectoryWidgetReadActionArguments: {
              "list-resource-shares": ["resourceType", "resourceId"],
            },
            mcpDirectoryWidgetReadOnlyActions: ["list-resource-shares"],
            getOwnerContextFromEvent: async () => ({
              owner: "dev@example.test",
              anonymous: false,
            }),
            resolveOrgId: async () => "org-123",
          },
        );
        return app.fetch(
          new Request(
            `http://${appId}.example.test/_agent-native/actions/list-resource-shares?resourceType=board&resourceId=board-1`,
            { headers: { "x-agent-native-frontend": "1" } },
          ),
        );
      };
      return { request, registryCalls, registryResults, run };
    }

    afterEach(() => {
      vi.useRealTimers();
      __resetProcessMemberOrgCacheForTests();
      resetAppConfigForTests();
      vi.restoreAllMocks();
    });

    it("reports a batch authorization failure as unavailable rather than denied", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      const { request, registryCalls, registryResults, run } =
        await exerciseRegistryAccess("throw");
      for (const appId of ["analytics", "board"]) {
        const response = await request(appId);
        expect(response.status).toBe(503);
        expect(await response.json()).toMatchObject({
          code: "registry-http-error",
          upstreamStatus: 503,
        });
      }
      expect(registryResults).toEqual(
        Array(6).fill({
          status: 503,
          body: {
            error: "Workspace app access is temporarily unavailable.",
            errorCode: "workspace_app_access_unavailable",
          },
        }),
      );
      expect(run).not.toHaveBeenCalled();
      expect(errorLog).toHaveBeenCalledWith(
        "[dispatch] workspace app batch access lookup failed",
        { kind: "Error", databaseCode: "08006" },
      );
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
        "secret provider payload",
      );
      mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });
      expect((await request()).status).toBe(200);
      expect((await request("board")).status).toBe(200);
      expect(registryCalls).toEqual(
        Array(8).fill("/_agent-native/actions/list-workspace-apps"),
      );
      expect(registryResults.slice(6)).toEqual(
        ["analytics", "board"].map((id) => ({
          status: 200,
          body: [expect.objectContaining({ id })],
        })),
      );
      expect(run).toHaveBeenCalledTimes(2);
    });

    it("propagates a schema failure through the registry once without a retry or a grant", async () => {
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      const { request, registryResults, run } =
        await exerciseRegistryAccess("permanent");
      const response = await request();
      expect(response.status).toBe(500);
      expect(await response.json()).toMatchObject({
        code: "access-record-failed",
        upstreamStatus: 500,
        error: "Workspace app access records require administrator attention.",
      });
      expect(registryResults).toEqual([
        {
          status: 500,
          body: {
            error:
              "Workspace app access records require administrator attention.",
            errorCode: "workspace_app_access_record_failed",
          },
        },
      ]);
      expect(run).not.toHaveBeenCalled();
      expect(errorLog).toHaveBeenCalledWith(
        "[dispatch] workspace app batch access lookup failed (operator action required)",
        { kind: "Error", databaseCode: "42P01" },
      );
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
        "secret provider payload",
      );
    });

    it.each(["membership", "claim"])(
      "reports claim %s failures as unavailable",
      async (step) => {
        const errorLog = vi
          .spyOn(console, "error")
          .mockImplementation(() => {});
        const execute = vi.fn();
        if (step === "claim")
          execute.mockResolvedValueOnce({ rows: [{ role: "admin" }] });
        execute.mockRejectedValue(
          Object.assign(new Error("sensitive database detail"), {
            code: "ECONNRESET",
          }),
        );
        mocks.getDbExec.mockImplementation(() => ({ execute }));

        await expect(
          runWithRequestContext(
            { userEmail: "dev@example.test", orgId: "org-123" },
            () =>
              claimWorkspaceAppOrganization.run(
                { appId: "analytics" },
                undefined,
              ),
          ),
        ).rejects.toMatchObject({
          statusCode: 503,
          errorCode: "workspace_app_access_unavailable",
          message: "Workspace app access is temporarily unavailable.",
        });
        expect(errorLog).toHaveBeenCalledWith(
          "[workspace-app-access] claim failed",
          { stage: step, kind: "Error" },
        );
        expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
          "sensitive database detail",
        );
      },
    );

    it.each([
      ["membership", "42501"],
      ["claim", "23505"],
    ])("reports permanent %s failures without a retry", async (step, code) => {
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      const execute = vi.fn();
      if (step === "claim")
        execute.mockResolvedValueOnce({ rows: [{ role: "admin" }] });
      execute.mockRejectedValue(
        Object.assign(new Error("private claim detail"), { code }),
      );
      mocks.getDbExec.mockImplementation(() => ({ execute }));
      await expect(
        runWithRequestContext(
          { userEmail: "dev@example.test", orgId: "org-123" },
          () =>
            claimWorkspaceAppOrganization.run(
              { appId: "analytics" },
              undefined,
            ),
        ),
      ).rejects.toMatchObject({
        statusCode: 500,
        errorCode: "workspace_app_access_record_failed",
        message:
          "Workspace app access records require administrator attention.",
      });
      expect(errorLog).toHaveBeenCalledWith(
        "[workspace-app-access] claim failed",
        { stage: step, kind: "Error", databaseCode: code },
      );
      expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
        "private claim detail",
      );
    });

    it("reports a genuinely disabled app as denied", async () => {
      const { request, registryCalls, registryResults, run } =
        await exerciseRegistryAccess("deny");
      const response = await request();
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({
        error: "You do not have access to this workspace app.",
      });
      expect(registryCalls).toEqual([
        "/_agent-native/actions/list-workspace-apps",
        "/_agent-native/actions/claim-workspace-app-organization",
      ]);
      expect(registryResults[0]).toEqual({ status: 200, body: [] });
      expect(registryResults[1]).toEqual({
        status: 200,
        body: { allowed: false },
      });
      expect(
        mocks.executedSql.some((sql) => sql.includes("FROM org_members m")),
      ).toBe(true);
      expect(run).not.toHaveBeenCalled();
    });
  });

  it("prefers the live workspace gateway manifest when available", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          apps: [
            {
              id: "dispatch",
              name: "Dispatch",
              path: "/dispatch",
            },
            {
              id: "todo",
              name: "Todo",
              description: "Tracks personal tasks and follow-ups",
              path: "/todo",
              audience: "public",
              publicPaths: ["/"],
              protectedPaths: ["/admin"],
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]),
    );

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    const [urlArg, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(urlArg)).toBe("http://127.0.0.1:8080/_workspace/apps");
    expect(init).toEqual(
      expect.objectContaining({
        headers: { accept: "application/json" },
      }),
    );
    expect(apps.map((app) => app.id)).toEqual(["dispatch", "todo"]);
    expect(apps.find((app) => app.id === "todo")?.description).toBe(
      "Tracks personal tasks and follow-ups",
    );
    expect(apps.find((app) => app.id === "todo")?.audience).toBe("public");
    expect(apps.find((app) => app.id === "todo")?.publicPaths).toEqual(["/"]);
    expect(apps.find((app) => app.id === "todo")?.protectedPaths).toEqual([
      "/admin",
    ]);
  });

  it("keeps healthy gateway registry apps when one app URL is malformed", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          apps: [
            {
              id: "invalid-url",
              name: "Invalid URL",
              path: "/invalid-url",
              url: "not-a-url",
            },
            {
              id: "healthy-app",
              name: "Healthy App",
              path: "/healthy-app",
              url: "https://agent-workspace.builder.io/healthy-app",
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

      const apps = await runWithRequestContext(
        {
          userEmail: "dev@example.test",
          requestOrigin: "https://beta.dispatch.agent-native.com",
        },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toEqual(["healthy-app"]);
      expect(warnSpy).toHaveBeenCalledWith(
        "[dispatch] Could not resolve Workspace app invalid-url; skipping app",
        expect.any(Error),
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("rejects a gateway registry when every app URL is invalid", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          apps: [
            {
              id: "invalid-url",
              name: "Invalid URL",
              path: "/invalid-url",
              url: "not-a-url",
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

      await expect(
        runWithRequestContext(
          {
            userEmail: "dev@example.test",
            requestOrigin: "https://beta.dispatch.agent-native.com",
          },
          () => listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "workspace_gateway_invalid_response",
      });
      expect(warnSpy).toHaveBeenCalledWith(
        "[dispatch] Could not resolve Workspace app invalid-url; skipping app",
        expect.any(Error),
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("accepts a genuinely empty gateway registry", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ apps: [] }), {
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    const apps = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        requestOrigin: "https://beta.dispatch.agent-native.com",
      },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "gateway mount path",
      "https://beta.agent-workspace.builder.io/dispatch",
      "",
    ],
    ["APP_BASE_PATH", "https://beta.agent-workspace.builder.io", "/dispatch"],
  ] as const)(
    "passes manifest app addresses through unchanged with %s",
    async (_mountConfig, gatewayUrl, appBasePath) => {
      const fetchMock = vi.fn(async () => {
        return new Response(
          JSON.stringify({
            apps: [
              {
                id: "customer-ticket-triage",
                name: "Customer Ticket Triage",
                path: "/customer-ticket-triage",
                url: "https://beta.agent-workspace.builder.io/customer-ticket-triage",
              },
            ],
          }),
          { headers: { "content-type": "application/json" } },
        );
      });
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", gatewayUrl);
      vi.stubEnv("APP_BASE_PATH", appBasePath);
      vi.stubEnv("VITE_APP_BASE_PATH", "");

      const apps = await runWithRequestContext(
        {
          userEmail: "dev@example.test",
          requestOrigin: "https://beta.dispatch.agent-native.com",
        },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.find((app) => app.id === "customer-ticket-triage")?.url).toBe(
        "https://beta.agent-workspace.builder.io/customer-ticket-triage",
      );
    },
  );

  it("writes only app addresses into the registry for every manifest shape", async () => {
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "notes", name: "Notes", path: "/notes", url: "/notes" },
      {
        id: "atlas",
        name: "Atlas",
        path: "/atlas",
        url: "https://beta.agent-workspace.builder.io/atlas/",
      },
      {
        id: "mail",
        name: "Mail",
        path: "/mail",
        url: "https://mail.example.test",
      },
    ]);
    mocks.settings.set(settingsKey, { pendingApps: [pendingApp("drafts")] });
    vi.stubEnv(
      "WORKSPACE_GATEWAY_URL",
      "https://beta.agent-workspace.builder.io/dispatch",
    );
    vi.stubEnv("APP_BASE_PATH", "");
    vi.stubEnv("VITE_APP_BASE_PATH", "");

    const apps = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        requestOrigin: "https://beta.agent-workspace.builder.io",
      },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    const urls = Object.fromEntries(apps.map((app) => [app.id, app.url]));
    expect(urls).toEqual({
      dispatch: "https://beta.agent-workspace.builder.io/dispatch",
      notes: "https://beta.agent-workspace.builder.io/notes",
      atlas: "https://beta.agent-workspace.builder.io/atlas",
      mail: "https://mail.example.test",
      drafts: null,
    });
    for (const app of apps) {
      expect(workspaceAppAddressProblem(app)).toBeNull();
    }
  });

  it("keeps Dispatch's APP_BASE_PATH out of locally resolved workspace app URLs", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "customer-ticket-triage",
        name: "Customer Ticket Triage",
        path: "/customer-ticket-triage",
      },
    ]);
    vi.stubEnv("APP_URL", "https://beta.agent-workspace.builder.io");
    vi.stubEnv("APP_BASE_PATH", "/dispatch");
    vi.stubEnv("VITE_APP_BASE_PATH", "");
    vi.stubEnv(
      "WORKSPACE_GATEWAY_URL",
      "https://beta.agent-workspace.builder.io",
    );

    const apps = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        requestOrigin: "https://beta.agent-workspace.builder.io",
      },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "customer-ticket-triage")?.url).toBe(
      "https://beta.agent-workspace.builder.io/customer-ticket-triage",
    );
  });

  it("lists only ready org-visible apps for an organization principal", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "qr", name: "QR", path: "/qr" },
      { id: "private-app", name: "Private", path: "/private-app" },
      { id: "disabled-app", name: "Disabled", path: "/disabled-app" },
      { id: "foreign-app", name: "Foreign", path: "/foreign-app" },
    ]);
    mocks.settings.set("dispatch-app-creation-settings:org:org-123", {
      pendingApps: [pendingApp("pending-app")],
    });
    mocks.state.workspaceApps = [
      {
        id: "dispatch",
        owner_email: "owner@example.test",
        org_id: "org-123",
        visibility: "org",
        org_enabled: 1,
      },
      {
        id: "qr",
        owner_email: "owner@example.test",
        org_id: "org-123",
        visibility: "org",
        org_enabled: 1,
      },
      {
        id: "private-app",
        owner_email: "dev@example.test",
        org_id: "org-123",
        visibility: "private",
        org_enabled: 1,
      },
      {
        id: "disabled-app",
        owner_email: "owner@example.test",
        org_id: "org-123",
        visibility: "org",
        org_enabled: 0,
      },
      {
        id: "foreign-app",
        owner_email: "owner@example.test",
        org_id: "another-org",
        visibility: "org",
        org_enabled: 1,
      },
    ];

    const apps = await runWithRequestContext({ orgId: "org-123" }, () =>
      listOrganizationVisibleWorkspaceApps(),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "qr"]);
    expect(mocks.executedSql.some((sql) => sql.includes("INSERT INTO"))).toBe(
      false,
    );
    expect(
      mocks.executedSql.some((sql) =>
        sql.includes("INSERT INTO workspace_apps"),
      ),
    ).toBe(false);
  });

  it.each([401, 403])(
    "keeps a local gateway denial on the unverified fallback path (%i)",
    async (status) => {
      const fetchMock = vi.fn(async () => new Response("denied", { status }));
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "clips", name: "Clips", path: "/clips" },
      ]);

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toEqual(["dispatch", "clips"]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          `workspace apps gateway denied the registry read with HTTP ${status}`,
        ),
      );
      warn.mockRestore();
    },
  );

  it("derives manifest app URLs from the Vercel preview when no workspace origin is configured", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "todo", name: "Todo", path: "/todo" },
    ]);
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "workspace-preview.vercel.app");

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "todo")?.url).toBe(
      "https://workspace-preview.vercel.app/todo",
    );
  });

  it("uses the authenticated workspace action for hosted gateways", async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url).includes("/_workspace/apps")) {
        return new Response(
          JSON.stringify([
            {
              id: "private-app",
              name: "Private app",
              path: "/private-app",
            },
          ]),
          { headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify([
          {
            id: "atlas",
            name: "Atlas",
            path: "/atlas",
            url: "https://agent-workspace.builder.io/atlas",
          },
          {
            id: "other",
            name: "Other",
            path: "/other",
            url: "https://agent-workspace.builder.io/other",
          },
        ]),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false, appId: "atlas" }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://agent-workspace.builder.io/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all&appId=atlas",
    );
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          accept: "application/json",
          Authorization: expect.stringMatching(/^Bearer /),
        }),
      }),
    );
    expect(apps.map((app) => app.id)).toEqual(["atlas"]);
    expect(apps[0]?.url).toBe("https://agent-workspace.builder.io/atlas");
  });

  it("signs the hosted registry request as the member with the deployment secret", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([]), {
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "dispatch-deployment-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    mocks.getOrgA2ASecret.mockResolvedValueOnce("workspace-org-secret");

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-1" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const token = authorization.slice("Bearer ".length);
    const payload = verifyJwtWithSecret(token, "dispatch-deployment-secret");
    expect(payload).toMatchObject({
      sub: "dev@example.test",
      org_domain: "example.test",
      aud: "https://agent-workspace.builder.io",
    });
    expect(() => verifyJwtWithSecret(token, "workspace-org-secret")).toThrow();
  });

  it("reports a missing deployment secret instead of signing a member's request with the organization secret", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    mocks.getOrgA2ASecret.mockResolvedValueOnce("workspace-org-secret");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-1" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_a2a_secret_missing",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports missing hosted gateway signing credentials instead of sending anonymously", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    mocks.getOrgA2ASecret.mockResolvedValueOnce(null);
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-1" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_a2a_secret_missing",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports organization A2A secret lookup failures before using manifest apps", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "dispatch-deployment-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);
    mocks.getOrgA2ASecret.mockRejectedValueOnce(
      new Error("database unavailable"),
    );

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-1" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_org_a2a_secret_unavailable",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports token signing failures before using manifest apps", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "dispatch-deployment-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);
    mocks.signA2AToken.mockRejectedValueOnce(new Error("signing unavailable"));

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-1" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_token_signing_failed",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not hide an organization lookup failure behind manifest apps", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);
    mocks.getOrgDomain.mockRejectedValueOnce(new Error("database unavailable"));

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-1" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_org_domain_unavailable",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("binds hosted registry tokens to the mounted Dispatch path", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify([
          {
            id: "atlas",
            name: "Atlas",
            path: "/atlas",
          },
        ]),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("APP_BASE_PATH", "/dispatch");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    await runWithRequestContext({ userEmail: "dev@example.test" }, () =>
      listWorkspaceApps({ includeAgentCards: false }),
    );

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const tokenPayload = JSON.parse(
      Buffer.from(
        authorization.slice("Bearer ".length).split(".")[1]!,
        "base64url",
      ).toString(),
    ) as { aud?: string };
    expect(tokenPayload.aud).toBe(
      "https://agent-workspace.builder.io/dispatch",
    );
  });

  it("preserves a path-prefixed gateway audience when Dispatch is unmounted", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify([
          {
            id: "atlas",
            name: "Atlas",
            path: "/atlas",
          },
        ]),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("APP_BASE_PATH", "");
    vi.stubEnv(
      "WORKSPACE_GATEWAY_URL",
      "https://agent-workspace.builder.io/workspace",
    );

    await runWithRequestContext({ userEmail: "dev@example.test" }, () =>
      listWorkspaceApps({ includeAgentCards: false }),
    );

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const tokenPayload = JSON.parse(
      Buffer.from(
        authorization.slice("Bearer ".length).split(".")[1]!,
        "base64url",
      ).toString(),
    ) as { aud?: string };
    expect(tokenPayload.aud).toBe(
      "https://agent-workspace.builder.io/workspace",
    );
  });

  it.each([401, 403])(
    "does not expose manifest apps without ACL rows when the hosted registry denies the read (%i)",
    async (status) => {
      const fetchMock = vi.fn(async () => new Response("denied", { status }));
      vi.stubGlobal("fetch", fetchMock);
      mocks.resolveAccess.mockResolvedValue(null);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "clips", name: "Clips", path: "/clips" },
      ]);

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toEqual(["dispatch"]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          `workspace apps gateway denied the registry read with HTTP ${status}`,
        ),
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("hidden from this response"),
      );
      warn.mockRestore();
    },
  );

  it("never mutates registry state from the unverified fallback manifest", async () => {
    const fetchMock = vi.fn(
      async () => new Response("denied", { status: 403 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "builder_io" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(
      mocks.executedSql.filter((sql) =>
        /\b(INSERT|UPDATE|DELETE)\b/i.test(sql),
      ),
    ).toEqual([]);
    warn.mockRestore();
  });

  it("still rejects a registry read denied for this deployment's credentials when no manifest can answer (401)", async () => {
    const fetchMock = vi.fn(
      async () => new Response("denied", { status: 401 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");

    await expect(
      runWithRequestContext({ userEmail: "dev@example.test" }, () =>
        listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toThrow(
      "Workspace apps gateway rejected the request with HTTP 401.",
    );
  });

  it("serves the deployment's own app list when the registry refuses this reader (403)", async () => {
    const fetchMock = vi.fn(
      async () => new Response("denied", { status: 403 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch"]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("denied the registry read with HTTP 403"),
    );
    warn.mockRestore();
  });

  it("falls back to local manifests when the hosted registry route is missing", async () => {
    const fetchMock = vi.fn(
      async () => new Response("not found", { status: 404 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "clips", name: "Clips", path: "/clips" },
    ]);

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(apps.map((app) => app.id)).toEqual(["dispatch", "clips"]);
  });

  it("treats an empty hosted registry response as a successful empty list", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([]), {
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { status: 206, attempts: 1 },
    { status: 500, attempts: 1 },
    { status: 502, attempts: 2 },
    { status: 503, attempts: 2 },
  ])(
    "surfaces hosted registry HTTP $status failures instead of using manifest apps",
    async ({ status, attempts }) => {
      const fetchMock = vi.fn(
        async () => new Response("gateway unavailable", { status }),
      );
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
      stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: `workspace_gateway_http_${status}`,
      });
      // A gateway error may be a cold start and is asked once more.
      expect(fetchMock).toHaveBeenCalledTimes(attempts);
    },
  );

  it("surfaces hosted registry transport failures instead of using manifest apps", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Network connection failed");
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    await expect(
      runWithRequestContext({ userEmail: "dev@example.test" }, () =>
        listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_unavailable",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  describe("gateway failure trail", () => {
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
      stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);
    });

    afterEach(() => {
      warn.mockRestore();
    });

    function gatewayFailureLog(): Record<string, unknown> | undefined {
      return warn.mock.calls.find(
        (call) => call[0] === "[dispatch] workspace apps gateway read failed:",
      )?.[1] as Record<string, unknown> | undefined;
    }

    it("names a gateway that did not answer in time, apart from one that was unreachable", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url: unknown, init?: RequestInit) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(new DOMException("aborted", "AbortError")),
              );
            }),
        ),
      );

      await expect(
        runWithRequestContext(
          { userEmail: "dev@example.test", requestId: "req-dispatch-1" },
          () => listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "workspace_gateway_timeout",
      });

      expect(gatewayFailureLog()).toMatchObject({
        errorCode: "workspace_gateway_timeout",
        status: 503,
        requestId: "req-dispatch-1",
        gateway: "https://agent-workspace.builder.io",
        cause: expect.stringContaining("aborted"),
      });
    }, 10_000);

    it("keeps the cause of a transport failure in the log, not on the screen", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw new TypeError("fetch failed", {
            cause: Object.assign(new Error("getaddrinfo ENOTFOUND"), {
              code: "ENOTFOUND",
            }),
          });
        }),
      );

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({ errorCode: "workspace_gateway_unavailable" });

      expect(gatewayFailureLog()?.cause).toContain("ENOTFOUND");
    });

    it.each([
      {
        gateway: "https://agent-workspace.builder.io",
        body: { errorCode: "workspace_app_access_record_failed" },
      },
      {
        gateway: "http://127.0.0.1:8080",
        body: { code: "access-record-failed" },
      },
    ])(
      "preserves a permanent gateway failure %j without relaying its text",
      async ({ gateway, body }) => {
        vi.stubEnv("WORKSPACE_GATEWAY_URL", gateway);
        const request = vi.fn(async () =>
          Response.json(
            { ...body, error: "private workspace detail" },
            { status: 500 },
          ),
        );
        vi.stubGlobal("fetch", request);
        const result = runWithRequestContext(
          { userEmail: "dev@example.test" },
          () => listWorkspaceApps({ includeAgentCards: false }),
        );
        await expect(result).rejects.toMatchObject({
          statusCode: 500,
          errorCode: "workspace_app_access_record_failed",
          message:
            "Workspace app access records require administrator attention.",
        });
        expect(JSON.stringify(gatewayFailureLog())).not.toContain(
          "private workspace detail",
        );
        expect(request).toHaveBeenCalledOnce();
      },
    );

    it.each([
      "private workspace detail",
      JSON.stringify({ code: "unknown", error: "private workspace detail" }),
    ])("keeps an unrecognized HTTP 500 generic (%#)", async (body) => {
      const request = vi.fn(async () => new Response(body, { status: 500 }));
      vi.stubGlobal("fetch", request);
      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "workspace_gateway_http_500",
        message: "Workspace apps gateway returned HTTP 500.",
      });
      expect(request).toHaveBeenCalledOnce();
      expect(gatewayFailureLog()).toMatchObject({
        upstreamStatus: 500,
        errorCode: "workspace_gateway_http_500",
      });
      expect(JSON.stringify(gatewayFailureLog())).not.toContain(
        "private workspace detail",
      );
    });

    it("logs the workspace's own request id when it answered with an error", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response("down", {
              status: 503,
              headers: { "x-agent-native-request-id": "req-workspace-9" },
            }),
        ),
      );

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({ errorCode: "workspace_gateway_http_503" });
      expect(fetch).toHaveBeenCalledTimes(2);

      expect(gatewayFailureLog()).toMatchObject({
        errorCode: "workspace_gateway_http_503",
        upstreamStatus: 503,
        upstreamRequestId: "req-workspace-9",
      });
      expect(gatewayFailureLog()).not.toHaveProperty("cause");
    });

    it("lists the gateway's apps when a cold gateway answers on the second try", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response("cold start", { status: 503 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              apps: [
                { id: "dispatch", name: "Dispatch", path: "/dispatch" },
                { id: "triage", name: "Triage", path: "/triage" },
              ],
            }),
            { headers: { "content-type": "application/json" } },
          ),
        );
      vi.stubGlobal("fetch", fetchMock);

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toContain("triage");
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  it("surfaces malformed hosted registry responses instead of using manifest apps", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("not json", {
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    await expect(
      runWithRequestContext({ userEmail: "dev@example.test" }, () =>
        listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_invalid_response",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ id: "dispatch", name: "Dispatch", path: "/dispatch" }, null],
    [
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "DISPATCH", name: "Duplicate Dispatch", path: "/other" },
    ],
  ])("rejects incomplete hosted registry lists: %j", async (apps) => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(apps), {
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    await expect(
      runWithRequestContext({ userEmail: "dev@example.test" }, () =>
        listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_gateway_invalid_response",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("passes the Vercel protection bypass to the hosted workspace registry", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify([
          {
            id: "private-app",
            name: "Private app",
            path: "/private-app",
          },
        ]),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "agent-workspace.builder.io");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    await runWithRequestContext({ userEmail: "dev@example.test" }, () =>
      listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-vercel-protection-bypass": "test-vercel-bypass",
        }),
      }),
    );
  });

  it("projects hosted workspace discovery onto the beta request lane", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify([
          {
            id: "private-app",
            name: "Private app",
            path: "/private-app",
          },
        ]),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    const apps = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        requestOrigin: "https://beta.dispatch.agent-native.com",
      },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://beta.agent-workspace.builder.io/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
    expect(apps[0]?.url).toBe(
      "https://beta.agent-workspace.builder.io/private-app",
    );
  });

  it("skips a same-origin hosted registry without credentials", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");

    const apps = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        requestOrigin: "https://agent-workspace.builder.io",
      },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(apps.map((app) => app.id)).toEqual(["dispatch"]);
  });

  it.each(["http://localhost:3000", "https://agent-workspace.builder.io"])(
    "lists domainless deployment apps read-only with access checks (%s)",
    async (gatewayUrl) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", gatewayUrl);
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "clips", name: "Clips", path: "/clips" },
        { id: "unknown", name: "Unknown", path: "/unknown" },
      ]);
      mocks.getOrgDomain.mockResolvedValueOnce(null);
      mocks.state.workspaceApps = [
        {
          id: "clips",
          owner_email: "owner@example.test",
          org_id: "org-without-domain",
          visibility: "org",
          org_enabled: 1,
          name: "Old name",
          path: "/old-path",
        },
      ];
      mocks.resolveAccess.mockImplementation(async (_type, id) =>
        id === "clips" ? { role: "viewer", resource: {} } : null,
      );

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-without-domain" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(fetchMock).not.toHaveBeenCalled();
      expect(
        mocks.executedSql.filter((sql) =>
          /\b(INSERT|UPDATE|DELETE)\b/i.test(sql),
        ),
      ).toEqual([]);
      expect(apps.map((app) => app.id)).toEqual(["dispatch", "clips"]);
      expect(mocks.resolveAccess).toHaveBeenCalledWith(
        "workspace-app",
        "unknown",
        { userEmail: "dev@example.test", orgId: "org-without-domain" },
        { skipResourceBody: true },
      );
    },
  );

  it("binds hosted registry tokens to the workspace domain, not its local org id", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("not found", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
    mocks.getOrgDomain.mockResolvedValueOnce("example.test");

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-exact" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const tokenPayload = JSON.parse(
      Buffer.from(
        authorization.slice("Bearer ".length).split(".")[1]!,
        "base64url",
      ).toString(),
    ) as { org_domain?: string; org_id?: string };
    expect(tokenPayload.org_domain).toBe("example.test");
    expect(tokenPayload).not.toHaveProperty("org_id");
  });

  it("surfaces malformed gateway config while resolving manifest app URLs", async () => {
    stubManifest();
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
    const fetchMock = vi.fn(async () => {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "not-a-url");
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runWithRequestContext(
        {
          userEmail: "dev@example.test",
          requestOrigin: "http://127.0.0.1:8080",
        },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({ name: "WorkspaceGatewayConfigurationError" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects unsupported gateway schemes before beta environment rewriting", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "WORKSPACE_GATEWAY_URL",
      "ftp://agent-workspace.builder.io/dispatch",
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runWithRequestContext(
        {
          userEmail: "dev@example.test",
          requestOrigin: "https://beta.dispatch.agent-native.com",
        },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({ name: "WorkspaceGatewayConfigurationError" });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces malformed gateway config when normalizing absolute app URLs", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
      const fetchMock = vi.fn(async () => {
        vi.stubEnv("WORKSPACE_GATEWAY_URL", "not-a-url");
        return new Response("not found", { status: 404 });
      });
      vi.stubGlobal("fetch", fetchMock);
      const manifestDirectory = path.join(workspaceRoot, ".agent-native");
      fs.mkdirSync(manifestDirectory, { recursive: true });
      fs.writeFileSync(
        path.join(manifestDirectory, "workspace-apps.json"),
        JSON.stringify([
          {
            id: "customer-ticket-triage",
            name: "Customer Ticket Triage",
            path: "/customer-ticket-triage",
            url: "https://beta.agent-workspace.builder.io/customer-ticket-triage",
          },
        ]),
      );

      await expect(
        runWithRequestContext(
          {
            userEmail: "dev@example.test",
            requestOrigin: "http://127.0.0.1:8080",
          },
          () => listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({ name: "WorkspaceGatewayConfigurationError" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("surfaces malformed gateway config for filesystem-discovered apps", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      stubNoPendingContext();
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
      const fetchMock = vi.fn(async () => {
        vi.stubEnv("WORKSPACE_GATEWAY_URL", "not-a-url");
        return new Response("not found", { status: 404 });
      });
      vi.stubGlobal("fetch", fetchMock);
      fs.writeFileSync(
        path.join(workspaceRoot, "package.json"),
        JSON.stringify({
          name: "test-workspace",
          "agent-native": { workspaceCore: "workspace-core" },
        }),
      );
      const appDir = path.join(workspaceRoot, "apps", "healthy");
      fs.mkdirSync(appDir, { recursive: true });
      fs.writeFileSync(
        path.join(appDir, "package.json"),
        JSON.stringify({ name: "healthy", displayName: "Healthy" }),
      );

      await expect(
        runWithRequestContext(
          {
            userEmail: "dev@example.test",
            requestOrigin: "http://127.0.0.1:8080",
          },
          () => listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({ name: "WorkspaceGatewayConfigurationError" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("skips an invalid absolute app URL without discarding healthy manifest apps", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      vi.stubEnv(
        "WORKSPACE_GATEWAY_URL",
        "https://beta.agent-workspace.builder.io",
      );
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response("not found", { status: 404 })),
      );
      const manifestDirectory = path.join(workspaceRoot, ".agent-native");
      fs.mkdirSync(manifestDirectory, { recursive: true });
      fs.writeFileSync(
        path.join(manifestDirectory, "workspace-apps.json"),
        JSON.stringify([
          {
            id: "invalid-url",
            name: "Invalid URL",
            path: "/invalid-url",
            url: "not-a-url",
          },
          {
            id: "healthy-app",
            name: "Healthy App",
            path: "/healthy-app",
            url: "https://apps.example.test/healthy-app",
          },
        ]),
      );

      const apps = await runWithRequestContext(
        {
          userEmail: "dev@example.test",
          requestOrigin: "https://beta.dispatch.agent-native.com",
        },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toContain("healthy-app");
      expect(apps.map((app) => app.id)).not.toContain("invalid-url");
      expect(warnSpy).toHaveBeenCalledWith(
        "[dispatch] Could not resolve Workspace app invalid-url; skipping app",
        expect.any(Error),
      );
    } finally {
      warnSpy.mockRestore();
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("reports a malformed env manifest and continues to a file manifest", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "{");
      const manifestPath = path.join(
        workspaceRoot,
        ".agent-native",
        "workspace-apps.json",
      );
      fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
      fs.writeFileSync(
        manifestPath,
        JSON.stringify([
          {
            id: "healthy-app",
            name: "Healthy App",
            path: "/healthy-app",
          },
        ]),
      );

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toContain("healthy-app");
      expect(warnSpy).toHaveBeenCalledWith(
        "[dispatch] Could not read Workspace app manifest from AGENT_NATIVE_WORKSPACE_APPS_JSON; skipping source",
      );
    } finally {
      warnSpy.mockRestore();
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("skips a malformed manifest file and continues to the next candidate", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const malformedManifest = path.join(
      workspaceRoot,
      ".agent-native",
      "workspace-apps.json",
    );
    try {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
      fs.mkdirSync(path.dirname(malformedManifest), { recursive: true });
      fs.writeFileSync(malformedManifest, "{");
      fs.writeFileSync(
        path.join(workspaceRoot, "workspace-apps.json"),
        JSON.stringify([
          {
            id: "healthy-app",
            name: "Healthy App",
            path: "/healthy-app",
          },
        ]),
      );

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toContain("healthy-app");
      expect(warnSpy).toHaveBeenCalledWith(
        `[dispatch] Could not read Workspace app manifest ${malformedManifest}; skipping source`,
      );
    } finally {
      warnSpy.mockRestore();
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("reads an app icon from the deployment manifest", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "notes", name: "Notes", path: "/notes", icon: " users " },
    ]);

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "notes")?.icon).toBe("users");
    expect(apps.find((app) => app.id === "dispatch")).not.toHaveProperty(
      "icon",
    );
  });

  function writeFilesystemWorkspace(
    workspaceRoot: string,
    appDirs: string[],
    files: Record<string, unknown> = {},
  ) {
    fs.writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({
        name: "test-workspace",
        "agent-native": { workspaceCore: "workspace-core" },
      }),
    );
    for (const dir of appDirs) {
      const appDir = path.join(workspaceRoot, dir);
      fs.mkdirSync(appDir, { recursive: true });
      const id = path.basename(dir);
      fs.writeFileSync(
        path.join(appDir, "package.json"),
        JSON.stringify({ name: id, displayName: id }),
      );
    }
    for (const [file, value] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(workspaceRoot, file)), {
        recursive: true,
      });
      fs.writeFileSync(path.join(workspaceRoot, file), JSON.stringify(value));
    }
  }

  async function listFilesystemWorkspaceApps(workspaceRoot: string) {
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      stubNoPendingContext();
      vi.stubEnv("NODE_ENV", "test");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "");
      mocks.readConfiguredWorkspaceAppHomePath.mockResolvedValue(undefined);
      return await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );
    } finally {
      cwdSpy.mockRestore();
    }
  }

  it("discovers every app under apps/ without icons by default", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    try {
      writeFilesystemWorkspace(workspaceRoot, [
        "apps/dispatch",
        "apps/notes",
        "templates/elsewhere",
      ]);

      const apps = await listFilesystemWorkspaceApps(workspaceRoot);

      expect(apps.map((app) => app.id)).toEqual(["dispatch", "notes"]);
      for (const app of apps) expect(app).not.toHaveProperty("icon");
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("honors the workspace app directory, include patterns, and icon overrides", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    try {
      writeFilesystemWorkspace(
        workspaceRoot,
        ["apps/notes", "templates/notes-next", "templates/excluded"],
        {
          "agent-native.json": {
            deployment: {
              workspace: {
                appsDirectory: "templates",
                appInclude: ["*-next"],
              },
            },
          },
          ".agent-native/workspace-apps.json": {
            apps: [{ id: "notes-next", path: "/notes-next", icon: "users" }],
          },
        },
      );

      const apps = await listFilesystemWorkspaceApps(workspaceRoot);

      expect(apps.map((app) => app.id)).toEqual(["notes-next"]);
      expect(apps[0]?.icon).toBe("users");
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("keeps healthy filesystem apps discoverable when config or routes cannot load", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      fs.writeFileSync(
        path.join(workspaceRoot, "package.json"),
        JSON.stringify({
          name: "test-workspace",
          "agent-native": { workspaceCore: "workspace-core" },
        }),
      );
      for (const app of [
        "dispatch",
        "healthy",
        "config-broken",
        "routes-broken",
        "package-broken",
      ]) {
        const appDir = path.join(workspaceRoot, "apps", app);
        fs.mkdirSync(appDir, { recursive: true });
        fs.writeFileSync(
          path.join(appDir, "package.json"),
          app === "package-broken"
            ? "{"
            : JSON.stringify({ name: app, displayName: app }),
        );
        if (app === "routes-broken") {
          const brokenRoutes = path.join(appDir, "app", "routes");
          fs.mkdirSync(path.dirname(brokenRoutes), { recursive: true });
          fs.writeFileSync(brokenRoutes, "not a directory");
        }
      }
      stubNoPendingContext();
      vi.stubEnv("NODE_ENV", "test");
      mocks.readConfiguredWorkspaceAppHomePath.mockImplementation(
        async (appDir: string) => {
          if (appDir.endsWith(path.join("apps", "config-broken"))) {
            throw new Error("missing app-only dependency");
          }
          return undefined;
        },
      );

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toEqual(["dispatch", "healthy"]);
      expect(mocks.readConfiguredWorkspaceAppHomePath).toHaveBeenCalledTimes(4);
    } finally {
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("names an unloadable workspace config instead of listing a guessed apps directory", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      writeFilesystemWorkspace(workspaceRoot, ["apps/healthy"]);
      fs.writeFileSync(
        path.join(workspaceRoot, "agent-native.config.ts"),
        "export default {\n",
      );
      stubNoPendingContext();
      vi.stubEnv("NODE_ENV", "test");

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        ),
      ).rejects.toMatchObject({
        name: "WorkspaceAppLayoutUnreadableError",
        message: expect.stringContaining(
          "The workspace config could not be loaded",
        ),
      });
      await expect(getWorkspaceInfo()).rejects.toMatchObject({
        name: "WorkspaceAppLayoutUnreadableError",
      });
    } finally {
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("continues workspace root discovery past malformed ancestor package metadata", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwd = path.join(workspaceRoot, "worker");
    fs.mkdirSync(cwd);
    const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      stubNoPendingContext();
      fs.writeFileSync(
        path.join(workspaceRoot, "package.json"),
        JSON.stringify({
          name: "test-workspace",
          "agent-native": { workspaceCore: "workspace-core" },
        }),
      );
      fs.writeFileSync(path.join(cwd, "package.json"), "{");
      const appDir = path.join(workspaceRoot, "apps", "healthy");
      fs.mkdirSync(appDir, { recursive: true });
      fs.writeFileSync(
        path.join(appDir, "package.json"),
        JSON.stringify({ name: "healthy", displayName: "Healthy" }),
      );

      const apps = await runWithRequestContext(
        { userEmail: "dev@example.test" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(apps.map((app) => app.id)).toContain("healthy");
      expect(warnSpy).toHaveBeenCalledWith(
        `[dispatch] Could not read workspace package metadata in ${cwd}; continuing parent search`,
        expect.any(Error),
      );
    } finally {
      warnSpy.mockRestore();
      cwdSpy.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("keeps legacy apps organization-visible when the org default cannot be read", async () => {
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "private-app", name: "Private app", path: "/private-app" },
    ]);
    mocks.getOrgSetting.mockRejectedValueOnce(
      new Error("settings store unavailable"),
    );

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "private-app"]);
  });

  it("fails closed when the workspace-app access schema is unavailable", async () => {
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "private-app", name: "Private app", path: "/private-app" },
    ]);
    mocks.resolveAccess.mockRejectedValueOnce(
      new Error('relation "workspace_app_shares" does not exist'),
    );

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 500,
      errorCode: "workspace_app_access_record_failed",
      message: "Workspace app access records require administrator attention.",
    });
  });

  it("does not expose Dispatch after federated membership is revoked", async () => {
    stubManifest();
    mocks.checkWorkspaceAppAccess.mockResolvedValueOnce(false);

    const apps = await runWithRequestContext(
      { userEmail: "member@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps).toEqual([]);
    expect(mocks.checkWorkspaceAppAccess).toHaveBeenCalledWith("dispatch", {
      email: "member@example.test",
      orgId: "org-123",
    });
  });

  it("reports an unavailable Dispatch access check without returning a list", async () => {
    stubManifest();
    mocks.checkWorkspaceAppAccess.mockResolvedValueOnce({
      status: "unavailable",
      reason: "local-access-lookup-failed",
    });

    await expect(
      runWithRequestContext(
        { userEmail: "member@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
    });
  });

  it("logs a safe diagnostic when the Dispatch access check throws", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    stubManifest();
    mocks.checkWorkspaceAppAccess.mockRejectedValueOnce(
      Object.assign(new TypeError("private identity"), { code: "ECONNRESET" }),
    );
    await expect(
      runWithRequestContext(
        { userEmail: "member@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
    });
    expect(errorLog).toHaveBeenCalledWith(
      "[dispatch] workspace app Dispatch access check failed",
      { kind: "TypeError" },
    );
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
      "private identity",
    );
    errorLog.mockRestore();
  });

  it.each([
    [1, "[dispatch] workspace app metadata lookup failed"],
    [2, "[dispatch] workspace app access record lookup failed"],
  ])(
    "reports metadata read %i failures as unavailable",
    async (failedRead, logMessage) => {
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      stubManifest([
        { id: "private-app", name: "Private app", path: "/private-app" },
      ]);
      const getSetting = mocks.getSetting.getMockImplementation();
      let metadataReads = 0;
      mocks.getSetting.mockImplementation(async (key) => {
        if (
          key.includes("workspace-app-metadata") &&
          ++metadataReads === failedRead
        ) {
          throw Object.assign(new Error("sensitive settings detail"), {
            code: "ECONNRESET",
          });
        }
        return getSetting?.(key);
      });
      try {
        await expect(
          runWithRequestContext(
            { userEmail: "member@example.test", orgId: "org-123" },
            () => listWorkspaceApps({ includeAgentCards: false }),
          ),
        ).rejects.toMatchObject({
          statusCode: 503,
          errorCode: "workspace_app_access_unavailable",
        });
        expect(errorLog).toHaveBeenCalledWith(logMessage, { kind: "Error" });
        expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
          "sensitive settings detail",
        );
      } finally {
        if (getSetting) mocks.getSetting.mockImplementation(getSetting);
        errorLog.mockRestore();
      }
    },
  );

  it("does not return registry apps when access records cannot be read", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    stubManifest([
      { id: "private-app", name: "Private app", path: "/private-app" },
    ]);
    mocks.getDbExec.mockImplementation(() => ({
      execute: vi.fn().mockRejectedValue(
        Object.assign(new Error("sensitive database detail"), {
          code: "ECONNRESET",
        }),
      ),
    }));

    await expect(
      runWithRequestContext(
        { userEmail: "member@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
      message: "Workspace app access is temporarily unavailable.",
    });
    expect(errorLog).toHaveBeenCalledWith(
      "[dispatch] workspace app access record lookup failed",
      { kind: "Error" },
    );
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
      "sensitive database detail",
    );
    errorLog.mockRestore();
  });

  it("does not expose the workspace app registry without an authenticated user", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "private-app", name: "Private app", path: "/private-app" },
    ]);

    const apps = await runWithRequestContext({ orgId: "org-123" }, () =>
      listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps).toEqual([]);
    expect(mocks.resolveAccess).not.toHaveBeenCalled();
  });

  it("does not apply the current default retroactively to legacy apps", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "legacy-app",
        name: "Legacy app",
        path: "/legacy-app",
      },
      {
        id: "new-app",
        name: "New app",
        path: "/new-app",
        createdBy: "creator@example.test",
      },
    ]);
    mocks.getOrgSetting.mockResolvedValueOnce({ visibility: "private" });
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
        return { rows: [], rowsAffected: 0 };
      }
      return { rows: [], rowsAffected: 1 };
    });
    mocks.getDbExec.mockReturnValue({ execute });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "legacy-app")?.visibility).toBe("org");
    expect(apps.find((app) => app.id === "new-app")?.visibility).toBe("org");
    expect(mocks.getOrgSetting).not.toHaveBeenCalled();
    const inserts = execute.mock.calls.filter(([statement]) =>
      String((statement as { sql?: unknown })?.sql ?? "").includes(
        "INSERT INTO workspace_apps",
      ),
    );
    expect(inserts.map(([statement]) => (statement as any).args?.[3])).toEqual([
      "org",
      "org",
    ]);
  });

  describe("workspace app org scope", () => {
    function stubDb(existing: Record<string, unknown>[] = []) {
      const execute = vi.fn(async (statement: unknown) => {
        const sql = String((statement as { sql?: unknown })?.sql ?? statement);
        if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
          return { rows: existing, rowsAffected: 0 };
        }
        return { rows: [], rowsAffected: 1 };
      });
      mocks.getDbExec.mockReturnValue({ execute });
      return execute;
    }
    const writesTo = (
      execute: ReturnType<typeof vi.fn>,
      verb: "INSERT INTO" | "UPDATE",
    ) =>
      execute.mock.calls.filter(([statement]) =>
        String((statement as { sql?: unknown })?.sql ?? "").includes(
          `${verb} workspace_apps`,
        ),
      );

    it("materializes listed apps with the request org id", async () => {
      stubNoPendingContext();
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "new-app", name: "New app", path: "/new-app" },
      ]);
      const execute = stubDb();

      await runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      const inserts = writesTo(execute, "INSERT INTO");
      expect(inserts).toHaveLength(1);
      expect((inserts[0][0] as any).args[2]).toBe("org-123");
    });

    it("lists without writing when the request has no org", async () => {
      stubNoPendingContext();
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "new-app", name: "New app", path: "/new-app" },
      ]);
      const execute = stubDb();

      await runWithRequestContext({ userEmail: "dev@example.test" }, () =>
        listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
      expect(writesTo(execute, "UPDATE")).toHaveLength(0);
    });

    it("does not assign an existing null-org row to the listing org", async () => {
      stubNoPendingContext();
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "legacy-app", name: "Renamed", path: "/legacy-app" },
      ]);
      const execute = stubDb([
        {
          id: "legacy-app",
          owner_email: "",
          org_id: null,
          visibility: "org",
          name: "Legacy",
          path: "/legacy-app",
        },
      ]);

      await runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      );

      expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
      for (const [statement] of writesTo(execute, "UPDATE")) {
        const { sql, args } = statement as { sql: string; args: unknown[] };
        expect(sql).toContain("org_id IS NULL");
        expect(args).toEqual(expect.not.arrayContaining(["org-123"]));
      }
    });

    describe("an app whose access record belongs to another organization", () => {
      const firstOrgRecord = (overrides: Record<string, unknown> = {}) => ({
        id: "clips",
        owner_email: "",
        org_id: "org-first",
        visibility: "org",
        org_enabled: 1,
        name: "Clips",
        path: "/clips",
        ...overrides,
      });
      const listAs = (context: { userEmail: string; orgId?: string }) =>
        runWithRequestContext(context, () =>
          listWorkspaceApps({ includeAgentCards: false }),
        );
      const listIdsAs = async (context: {
        userEmail: string;
        orgId?: string;
      }) => (await listAs(context)).map((app) => app.id);
      const rowsAskedAbout = (appId: string) =>
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mock.calls.some(
          ([id]) => (id as unknown) === appId,
        );

      beforeEach(() => {
        stubNoPendingContext();
        stubManifest([
          { id: "dispatch", name: "Dispatch", path: "/dispatch" },
          { id: "clips", name: "Clips", path: "/clips" },
        ]);
        mocks.resolveAccess.mockResolvedValue(null);
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue(true);
      });

      const outage = {
        statusCode: 503,
        errorCode: "workspace_app_access_unavailable",
        message: "Workspace app access is temporarily unavailable.",
      };
      const operatorFailure = {
        statusCode: 500,
        errorCode: "workspace_app_access_record_failed",
        message:
          "Workspace app access records require administrator attention.",
      };
      it.each([
        ["unrelated constraint", operatorFailure],
        ["outage", outage],
        ["missing winner", outage],
        ["wrong winner", operatorFailure],
      ] as const)(
        "fails closed with the correct disposition after %s during registration",
        async (failure, expected) => {
          const execute = stubDb();
          let attempted = false;
          execute.mockImplementation(async (statement) => {
            const sql = String((statement as { sql?: string }).sql);
            if (sql.includes("INSERT INTO workspace_apps")) {
              attempted = true;
              if (failure === "unrelated constraint" || failure === "outage")
                throw Object.assign(new Error("fixture-private-detail"), {
                  code: failure === "outage" ? "08006" : "23505",
                });
            }
            return {
              rows:
                attempted &&
                sql.includes("FROM workspace_apps") &&
                failure === "wrong winner"
                  ? [firstOrgRecord({ id: "unrelated" })]
                  : [],
              rowsAffected: 0,
            };
          });
          const diagnostic = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});
          try {
            await expect(
              listAs({
                userEmail: "outside@example.test",
                orgId: "org-second",
              }),
            ).rejects.toMatchObject(expected);
            expect(JSON.stringify(diagnostic.mock.calls)).not.toContain(
              "fixture-private-detail",
            );
            expect(writesTo(execute, "INSERT INTO")).toHaveLength(1);
            expect(writesTo(execute, "UPDATE")).toHaveLength(0);
            expect(rowsAskedAbout("clips")).toBe(false);
          } finally {
            diagnostic.mockRestore();
          }
        },
      );

      it.each(["42P01", "42703", "42501", "unknown"])(
        "does not advertise a retry for access record read failure %s",
        async (code) => {
          const execute = stubDb();
          execute.mockRejectedValueOnce(
            Object.assign(new Error("private fixture detail"), { code }),
          );
          const diagnostic = vi
            .spyOn(console, "error")
            .mockImplementation(() => {});
          try {
            await expect(
              listAs({
                userEmail: "outside@example.test",
                orgId: "org-second",
              }),
            ).rejects.toMatchObject(operatorFailure);
            expect(diagnostic).toHaveBeenCalledWith(
              "[dispatch] workspace app access record lookup failed (operator action required)",
              code === "unknown"
                ? { kind: "Error" }
                : { kind: "Error", databaseCode: code },
            );
            expect(JSON.stringify(diagnostic.mock.calls)).not.toContain(
              "private fixture detail",
            );
            expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
            expect(writesTo(execute, "UPDATE")).toHaveLength(0);
            expect(rowsAskedAbout("clips")).toBe(false);
          } finally {
            diagnostic.mockRestore();
          }
        },
      );

      it("converges when two listings both see the same missing access row", async () => {
        const execute = stubDb();
        const bothRead = Promise.withResolvers<void>();
        let reads = 0;
        let inserts = 0;
        execute.mockImplementation(async (statement) => {
          const { sql, args } = statement as { sql: string; args: unknown[] };
          if (sql.includes("WHERE id IN")) {
            if (++reads === 2) bothRead.resolve();
            await bothRead.promise;
            return { rows: [], rowsAffected: 0 };
          }
          if (sql.includes("INSERT INTO workspace_apps")) {
            if (++inserts === 2 && !sql.includes("ON CONFLICT (id) DO NOTHING"))
              throw new Error("duplicate");
            return { rows: [], rowsAffected: inserts === 1 ? 1 : 0 };
          }
          if (sql.includes("WHERE id = ?") && args[0] === "clips")
            return { rows: [firstOrgRecord()], rowsAffected: 0 };
          throw new Error("unexpected statement");
        });
        mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });
        const context = {
          userEmail: "reader@example.test",
          orgId: "org-first",
        };
        const listings = await Promise.all([
          listIdsAs(context),
          listIdsAs(context),
        ]);
        expect(listings).toEqual([
          ["dispatch", "clips"],
          ["dispatch", "clips"],
        ]);
        expect(inserts).toBe(2);
        expect(rowsAskedAbout("clips")).toBe(false);
        expect(writesTo(execute, "UPDATE")).toHaveLength(0);
      });

      it.each([true, false])(
        "uses the winning row after concurrent first registration (allowed %s)",
        async (allowed) => {
          const execute = stubDb();
          let registered = false;
          execute.mockImplementation(async (statement) => {
            const sql = String((statement as { sql?: string }).sql);
            if (sql.includes("INSERT INTO workspace_apps")) {
              registered = true;
              if (!sql.includes("ON CONFLICT (id) DO NOTHING"))
                throw Object.assign(new Error("duplicate"), { code: "23505" });
            }
            return {
              rows:
                registered && sql.includes("FROM workspace_apps")
                  ? [
                      firstOrgRecord({
                        owner_email: "winner@example.test",
                        visibility: "private",
                      }),
                    ]
                  : [],
              rowsAffected: 0,
            };
          });
          mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue(
            allowed,
          );
          const listed = await listAs({
            userEmail: "outside@example.test",
            orgId: "org-second",
          });
          expect(rowsAskedAbout("clips")).toBe(true);
          expect(listed.filter((app) => app.id === "clips")).toMatchObject(
            allowed
              ? [{ owner: null, createdBy: null, visibility: "private" }]
              : [],
          );
          expect(writesTo(execute, "INSERT INTO")).toHaveLength(1);
          expect(writesTo(execute, "UPDATE")).toHaveLength(0);
        },
      );

      it("lists it when the access rows admit the caller", async () => {
        const execute = stubDb([firstOrgRecord()]);

        const ids = await listIdsAs({
          userEmail: "outside@example.test",
          orgId: "org-second",
        });

        expect(ids).toEqual(["dispatch", "clips"]);
        expect(
          mocks.checkWorkspaceAppAccessFromRowsOutcome,
        ).toHaveBeenCalledWith("clips", {
          email: "outside@example.test",
          orgId: "org-second",
        });
        expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
        expect(writesTo(execute, "UPDATE")).toHaveLength(0);
      });

      it("does not show the first organization's owner or creator to the caller", async () => {
        stubManifest([
          { id: "dispatch", name: "Dispatch", path: "/dispatch" },
          {
            id: "clips",
            name: "Clips",
            path: "/clips",
            createdBy: "first-creator@example.test",
          } as { id: string; name: string; path: string },
        ]);
        stubDb([firstOrgRecord({ owner_email: "first-owner@example.test" })]);

        const apps = await listAs({
          userEmail: "outside@example.test",
          orgId: "org-second",
        });

        const clips = apps.find((app) => app.id === "clips");
        expect(clips).toBeDefined();
        expect(clips?.owner ?? null).toBeNull();
        expect(clips?.createdBy ?? null).toBeNull();
      });

      it("still shows the creator to the first organization", async () => {
        stubManifest([
          { id: "dispatch", name: "Dispatch", path: "/dispatch" },
          {
            id: "clips",
            name: "Clips",
            path: "/clips",
            createdBy: "first-creator@example.test",
          } as { id: string; name: string; path: string },
        ]);
        stubDb([firstOrgRecord()]);
        mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });

        const apps = await listAs({
          userEmail: "member@example.test",
          orgId: "org-first",
        });

        expect(apps.find((app) => app.id === "clips")?.createdBy).toBe(
          "first-creator@example.test",
        );
      });

      it("lists it for a caller whose organization does not exist yet", async () => {
        const execute = stubDb([firstOrgRecord()]);

        const ids = await listIdsAs({ userEmail: "new@example.test" });

        expect(ids).toEqual(["dispatch", "clips"]);
        expect(
          mocks.checkWorkspaceAppAccessFromRowsOutcome,
        ).toHaveBeenCalledWith("clips", { email: "new@example.test" });
        expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
        expect(writesTo(execute, "UPDATE")).toHaveLength(0);
      });

      it("hides it when the access rows deny the caller", async () => {
        stubDb([firstOrgRecord()]);
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue(false);

        const ids = await listIdsAs({
          userEmail: "outside@example.test",
          orgId: "org-second",
        });

        expect(ids).toEqual(["dispatch"]);
      });

      it("decides it from the access rows even when sharing grants it", async () => {
        stubDb([firstOrgRecord({ org_enabled: 0 })]);
        mocks.resolveAccess.mockResolvedValue({ role: "viewer", resource: {} });
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue(false);

        const ids = await listIdsAs({
          userEmail: "outside@example.test",
          orgId: "org-second",
        });

        expect(ids).toEqual(["dispatch"]);
        expect(mocks.resolveAccess).not.toHaveBeenCalledWith(
          "workspace-app",
          "clips",
          expect.anything(),
          expect.anything(),
        );
      });

      it("reports unavailable row access instead of returning an incomplete list", async () => {
        stubDb([firstOrgRecord()]);
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue({
          status: "unavailable",
          reason: "local-access-lookup-failed",
        });
        await expect(
          listIdsAs({ userEmail: "outside@example.test", orgId: "org-second" }),
        ).rejects.toMatchObject({
          statusCode: 503,
          errorCode: "workspace_app_access_unavailable",
        });
      });

      it("keeps a permanent row failure distinct from a denial or outage", async () => {
        stubDb([firstOrgRecord()]);
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockResolvedValue({
          status: "unavailable",
          reason: "access-record-failed",
        });
        await expect(
          listIdsAs({ userEmail: "outside@example.test", orgId: "org-second" }),
        ).rejects.toMatchObject({
          statusCode: 500,
          errorCode: "workspace_app_access_record_failed",
        });
      });

      it("reports a thrown row lookup as unavailable with sanitized diagnostics", async () => {
        stubDb([firstOrgRecord()]);
        mocks.checkWorkspaceAppAccessFromRowsOutcome.mockRejectedValue(
          Object.assign(new Error("group store unavailable"), {
            code: "ECONNRESET",
          }),
        );
        const errorLog = vi
          .spyOn(console, "error")
          .mockImplementation(() => {});

        await expect(
          listIdsAs({
            userEmail: "outside@example.test",
            orgId: "org-second",
          }),
        ).rejects.toMatchObject({
          statusCode: 503,
          errorCode: "workspace_app_access_unavailable",
        });
        expect(errorLog).toHaveBeenCalledWith(
          "[dispatch] workspace app row access check failed",
          { kind: "Error" },
        );
        errorLog.mockRestore();
      });

      it("ignores the first organization's switch that turns the app off for itself", async () => {
        stubDb([firstOrgRecord({ org_enabled: 0 })]);

        const apps = await listAs({
          userEmail: "outside@example.test",
          orgId: "org-second",
        });

        expect(apps.map((app) => app.id)).toEqual(["dispatch", "clips"]);
        expect(apps.find((app) => app.id === "clips")?.orgEnabled).toBe(true);
      });

      it("keeps the sharing verdict for a record in the caller's own organization", async () => {
        stubDb([
          firstOrgRecord({
            owner_email: "owner@example.test",
            visibility: "private",
          }),
        ]);

        const ids = await listIdsAs({
          userEmail: "member@example.test",
          orgId: "org-first",
        });

        expect(ids).toEqual(["dispatch"]);
        expect(rowsAskedAbout("clips")).toBe(false);
      });

      it("does not check the access rows for an app with no access record", async () => {
        const execute = stubDb([]);

        const ids = await listIdsAs({ userEmail: "new@example.test" });

        expect(ids).toEqual(["dispatch"]);
        expect(rowsAskedAbout("clips")).toBe(false);
        expect(writesTo(execute, "INSERT INTO")).toHaveLength(0);
      });
    });

    it("rejects scaffolding without an org before any side effect", async () => {
      const execute = stubDb();
      const existsSync = vi.spyOn(fs, "existsSync");

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          scaffoldWorkspaceAppFromTemplate({ template: "mail" }),
        ),
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(execute).not.toHaveBeenCalled();
      expect(existsSync).not.toHaveBeenCalled();
      existsSync.mockRestore();
    });

    it("rejects a metadata update without an org before writing anything", async () => {
      stubNoPendingContext();
      stubManifest([
        { id: "dispatch", name: "Dispatch", path: "/dispatch" },
        { id: "tracker-app", name: "Tracker app", path: "/tracker-app" },
      ]);
      const execute = stubDb();
      const settingsBefore = new Map(mocks.settings);

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          updateWorkspaceAppMetadata({ appId: "tracker-app", name: "Renamed" }),
        ),
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(execute).not.toHaveBeenCalled();
      expect(mocks.settings).toEqual(settingsBefore);
    });

    it("rejects app creation without an org before reserving anything", async () => {
      const execute = stubDb();

      await expect(
        runWithRequestContext({ userEmail: "dev@example.test" }, () =>
          startWorkspaceAppCreation({ prompt: "Track tasks", appId: "tasks" }),
        ),
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(execute).not.toHaveBeenCalled();
    });
  });

  it("refreshes renamed manifest records and keeps rows absent from the manifest", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      {
        id: "brand-assets",
        name: "Brand Assets",
        description: "Current description",
        path: "/brand-assets",
      },
    ]);
    mocks.settings.set("workspace-app-metadata:org:org-123", {
      apps: {
        "brand-assets": { createdBy: "creator@example.test" },
      },
    });

    const records = [
      {
        id: "assets",
        owner_email: "creator@example.test",
        org_id: "org-123",
        visibility: "org",
        name: "Assets",
        description: "Removed app",
        path: "/assets",
      },
      {
        id: "brand-assets",
        owner_email: "wrong@example.test",
        org_id: null,
        visibility: "private",
        name: "Assets",
        description: "Old description",
        path: "/assets",
      },
    ];
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      const args =
        typeof statement === "string"
          ? []
          : ((statement as { args?: unknown[] })?.args ?? []);
      if (sql.startsWith("SELECT id, owner_email, org_id, visibility")) {
        const ids = new Set(args as string[]);
        return {
          rows: records.filter((record) => ids.has(record.id)),
          rowsAffected: 0,
        };
      }
      return { rows: [], rowsAffected: 1 };
    });
    mocks.getDbExec.mockReturnValue({ execute });

    const apps = await runWithRequestContext(
      { userEmail: "viewer@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "brand-assets"]);
    expect(apps.find((app) => app.id === "brand-assets")).toMatchObject({
      name: "Brand Assets",
      description: "Current description",
      path: "/brand-assets",
      owner: "creator@example.test",
      visibility: "private",
    });

    const update = execute.mock.calls.find(([statement]) =>
      String((statement as { sql?: unknown })?.sql ?? "").startsWith(
        "UPDATE workspace_apps",
      ),
    );
    expect(update?.[0]).toMatchObject({
      args: [
        "creator@example.test",
        null,
        "Brand Assets",
        "Current description",
        "/brand-assets",
        expect.any(Number),
        "brand-assets",
      ],
    });
    expect(String((update?.[0] as { sql?: unknown })?.sql ?? "")).toContain(
      "WHERE id = ? AND org_id IS NULL",
    );

    expect(
      execute.mock.calls.some(([statement]) =>
        /\bDELETE\b/i.test(String((statement as { sql?: unknown })?.sql ?? "")),
      ),
    ).toBe(false);
  });

  it("does not project manifest ownership over an empty SQL owner record", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "legacy-app",
        name: "Legacy app",
        path: "/legacy-app",
        owner: "attacker@example.test",
        createdBy: "attacker@example.test",
      },
    ]);
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
        return {
          rows: [
            {
              id: "legacy-app",
              owner_email: "",
              org_id: "org-123",
              visibility: "org",
            },
          ],
          rowsAffected: 0,
        };
      }
      return { rows: [], rowsAffected: 0 };
    });
    mocks.getDbExec.mockReturnValue({ execute });

    const apps = await runWithRequestContext(
      { userEmail: "viewer@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "legacy-app")).toMatchObject({
      owner: null,
    });
  });

  it("projects exact custom SSO eligibility without exposing registry details", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      {
        id: "workspace-reports",
        name: "Workspace Reports",
        path: "/workspace-reports",
        url: "https://reports.example.com/workspace-reports",
      },
      {
        id: "unregistered",
        name: "Unregistered",
        path: "/unregistered",
        url: "https://unregistered.example.com",
      },
    ]);
    vi.stubEnv(
      "IDENTITY_SSO_APP_REGISTRY_JSON",
      JSON.stringify([
        {
          appId: "workspace-reports",
          clientId: "workspace-reports-client",
          origin: "https://reports.example.com",
          callbackPath: "/_agent-native/identity/callback",
          capabilities: ["identity-sso"],
        },
      ]),
    );

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "workspace-reports")).toMatchObject({
      workspaceSso: true,
    });
    expect(apps.find((app) => app.id === "unregistered")).toMatchObject({
      workspaceSso: false,
    });
  });

  it("limits access checks to the requested workspace app", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "analytics", name: "Analytics", path: "/analytics" },
      { id: "brain", name: "Brain", path: "/brain" },
    ]);
    mocks.settings.set(
      "dispatch-app-creation-settings:user:viewer@example.test",
      {
        pendingApps: [pendingApp("other-pending", { visibility: "org" })],
      },
    );

    const apps = await runWithRequestContext(
      { userEmail: "viewer@example.test" },
      () =>
        listWorkspaceApps({
          includeAgentCards: false,
          appId: "analytics",
        }),
    );

    expect(apps.map((app) => app.id)).toEqual(["analytics"]);
    expect(mocks.resolveAccess.mock.calls.map(([, appId]) => appId)).toEqual([
      "analytics",
    ]);
  });

  it("filters workspace apps by audience", async () => {
    stubNoPendingContext();
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "dispatch",
          name: "Dispatch",
          path: "/dispatch",
          audience: "internal",
        },
        {
          id: "portal",
          name: "Portal",
          path: "/portal",
          audience: "public",
        },
      ]),
    );

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () =>
        listWorkspaceApps({
          includeAgentCards: false,
          audience: "public",
        }),
    );

    expect(apps.map((app) => app.id)).toEqual(["portal"]);
  });

  it("preserves disabled app state for owners and hides it from other members", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "disabled-app", name: "Disabled app", path: "/disabled-app" },
    ]);
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      if (sql.startsWith("SELECT id, owner_email, org_id, visibility")) {
        return {
          rows: [
            {
              id: "disabled-app",
              owner_email: "owner@example.test",
              org_id: "org-123",
              visibility: "org",
              org_enabled: false,
              name: "Disabled app",
              description: null,
              path: "/disabled-app",
            },
          ],
          rowsAffected: 0,
        };
      }
      if (sql.startsWith("SELECT id FROM workspace_apps WHERE org_id = ?")) {
        return { rows: [{ id: "disabled-app" }], rowsAffected: 0 };
      }
      return { rows: [], rowsAffected: 0 };
    });
    mocks.getDbExec.mockReturnValue({ execute });

    const ownerApps = await runWithRequestContext(
      { userEmail: "owner@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );
    expect(ownerApps.find((app) => app.id === "disabled-app")).toMatchObject({
      orgEnabled: false,
      owner: "owner@example.test",
    });

    const memberApps = await runWithRequestContext(
      { userEmail: "member@example.test", orgId: "org-123" },
      () =>
        listWorkspaceApps({
          includeAgentCards: false,
          appId: "disabled-app",
        }),
    );
    expect(memberApps.map((app) => app.id)).toEqual([]);
  });

  it("does not reconcile audience-hidden manifest apps as stale", async () => {
    stubNoPendingContext();
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "internal-app",
          name: "Internal app",
          path: "/internal-app",
          audience: "internal",
        },
        {
          id: "portal",
          name: "Portal",
          path: "/portal",
          audience: "public",
        },
      ]),
    );
    const records = [
      {
        id: "internal-app",
        owner_email: "creator@example.test",
        org_id: "org-123",
        visibility: "org",
        name: "Internal app",
        description: null,
        path: "/internal-app",
      },
      {
        id: "portal",
        owner_email: "creator@example.test",
        org_id: "org-123",
        visibility: "org",
        name: "Portal",
        description: null,
        path: "/portal",
      },
    ];
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      const args =
        typeof statement === "string"
          ? []
          : ((statement as { args?: unknown[] })?.args ?? []);
      if (sql.startsWith("SELECT id, owner_email, org_id, visibility")) {
        const ids = new Set(args as string[]);
        return {
          rows: records.filter((record) => ids.has(record.id)),
          rowsAffected: 0,
        };
      }
      return { rows: [], rowsAffected: 1 };
    });
    mocks.getDbExec.mockReturnValue({ execute });

    const apps = await runWithRequestContext(
      { userEmail: "viewer@example.test", orgId: "org-123" },
      () =>
        listWorkspaceApps({
          includeAgentCards: false,
          audience: "public",
        }),
    );

    expect(apps.map((app) => app.id)).toEqual(["portal"]);
    expect(
      execute.mock.calls.some(([statement]) =>
        String((statement as { sql?: unknown })?.sql ?? "").includes(
          "WITH removed AS",
        ),
      ),
    ).toBe(false);
  });

  it("shows current branch and legacy pending Builder app rows", async () => {
    stubManifest();
    vi.stubEnv("BRANCH", "feature-a");
    mocks.settings.set(settingsKey, {
      pendingApps: [
        pendingApp("mail", {
          builderUrl: "https://builder.io/app/projects/project-123/branch/old",
        }),
        pendingApp("mail", {
          contextId: "branch:feature-a",
          contextLabel: "Branch: feature-a",
          builderUrl:
            "https://builder.io/app/projects/project-123/branch/feature-a",
        }),
        pendingApp("calendar", {
          contextId: "branch:feature-b",
          contextLabel: "Branch: feature-b",
        }),
        pendingApp("legacy"),
      ],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "legacy", "mail"]);
    expect(apps.find((app) => app.id === "mail")?.statusLabel).toBe(
      "Pending Builder branch",
    );
    expect(apps.filter((app) => app.id === "mail")).toHaveLength(1);
    expect(apps.find((app) => app.id === "mail")?.builderUrl).toContain(
      "feature-a",
    );
    expect(apps.find((app) => app.id === "mail")?.url).toBeNull();
  });

  it("keeps the curated source id on a pending app summary", async () => {
    stubNoPendingContext();
    stubManifest();
    mocks.settings.set(settingsKey, {
      pendingApps: [
        pendingApp("community-qr", {
          communitySourceId: "community-qr",
        }),
      ],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "community-qr")).toMatchObject({
      status: "pending",
      communitySourceId: "community-qr",
    });
  });

  it("keeps the curated source id on ready app metadata", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "community-qr", name: "QR", path: "/community-qr" },
    ]);
    mocks.settings.set("workspace-app-metadata:user:dev@example.test", {
      apps: {
        "community-qr": { communitySourceId: "community-qr" },
      },
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.find((app) => app.id === "community-qr")).toMatchObject({
      status: "ready",
      communitySourceId: "community-qr",
    });
  });

  it("keeps unscoped legacy pending rows visible when there is no deploy context", async () => {
    stubNoPendingContext();
    stubManifest();
    mocks.settings.set(settingsKey, {
      pendingApps: [pendingApp("legacy")],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "legacy"]);
  });

  it("hides private pending apps from non-creators", async () => {
    stubNoPendingContext();
    stubManifest();
    mocks.settings.set(settingsKey, {
      pendingApps: [
        pendingApp("private-pending", {
          visibility: "private",
          createdBy: "creator@example.test",
          owner: "creator@example.test",
        }),
      ],
    });

    const apps = await runWithRequestContext(
      { userEmail: "viewer@example.test", orgId: "org-123" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch"]);
  });

  it("fails closed when a private app access record cannot be inserted", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "scaffolded", name: "Scaffolded", path: "/scaffolded" },
    ]);
    mocks.settings.set("workspace-app-metadata:org:org-123", {
      apps: {
        scaffolded: {
          visibility: "private",
          createdBy: "creator@example.test",
        },
      },
    });
    const execute = vi.fn(async (statement: unknown) => {
      const sql =
        typeof statement === "string"
          ? statement
          : String((statement as { sql?: unknown })?.sql ?? "");
      if (sql.includes("SELECT id, owner_email, org_id, visibility")) {
        return { rows: [], rowsAffected: 0 };
      }
      throw Object.assign(new Error("workspace app access insert failed"), {
        code: "57014",
      });
    });
    mocks.getDbExec.mockReturnValue({ execute });
    mocks.resolveAccess.mockResolvedValue(null);

    await expect(
      runWithRequestContext(
        { userEmail: "viewer@example.test", orgId: "org-123" },
        () => listWorkspaceApps({ includeAgentCards: false }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
    });
  });

  it("hides expired pending Builder app rows", async () => {
    stubManifest();
    vi.stubEnv("BRANCH", "feature-a");
    mocks.settings.set(settingsKey, {
      pendingApps: [
        pendingApp("old-app", {
          contextId: "branch:feature-a",
          expiresAt: "2000-01-01T00:00:00.000Z",
        }),
        pendingApp("fresh-app", {
          contextId: "branch:feature-a",
        }),
      ],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "fresh-app"]);
  });

  it("extends existing pending Builder app rows to the current TTL", async () => {
    stubManifest();
    vi.stubEnv("BRANCH", "feature-a");
    const dayMs = 24 * 60 * 60 * 1_000;
    const now = Date.now();
    mocks.settings.set(settingsKey, {
      pendingApps: [
        pendingApp("legacy-app", {
          contextId: "branch:feature-a",
          createdAt: new Date(now - 8 * dayMs).toISOString(),
          expiresAt: new Date(now - dayMs).toISOString(),
        }),
      ],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "legacy-app"]);
  });

  it("does not show a pending row after the app is present in the manifest", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      { id: "mail", name: "Mail", path: "/mail" },
    ]);
    mocks.settings.set(settingsKey, {
      pendingApps: [pendingApp("mail")],
    });

    const apps = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listWorkspaceApps({ includeAgentCards: false }),
    );

    expect(apps.map((app) => app.id)).toEqual(["dispatch", "mail"]);
    expect(apps.find((app) => app.id === "mail")?.status).toBe("ready");
  });

  it("lets workspace admins update app profile metadata", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "dispatch", name: "Dispatch", path: "/dispatch" },
      {
        id: "todo",
        name: "Todo",
        description: "Original description",
        path: "/todo",
      },
    ]);

    const updated = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        updateWorkspaceAppMetadata({
          appId: "todo",
          name: "Todo Board",
          description: "Tracks team work.",
          whenToUse: ["Create a task from a meeting note"],
        }),
    );

    expect(updated.name).toBe("Todo Board");
    expect(updated.description).toBe("Tracks team work.");
    expect(updated.whenToUse).toEqual(["Create a task from a meeting note"]);
    expect(mocks.settings.get("workspace-app-metadata:org:org-123")).toEqual({
      apps: {
        todo: expect.objectContaining({
          name: "Todo Board",
          description: "Tracks team work.",
          whenToUse: ["Create a task from a meeting note"],
          updatedBy: "dev@example.test",
        }),
      },
    });
  });

  it("returns the committed edit once even if a subsequent access read fails", async () => {
    stubNoPendingContext();
    stubManifest([{ id: "todo", name: "Todo", path: "/todo" }]);
    const { recordAudit } = await import("./dispatch-store.js");
    vi.mocked(recordAudit).mockImplementationOnce(async () => {
      mocks.resolveAccess.mockRejectedValueOnce(
        Object.assign(new Error("store unavailable"), { code: "08006" }),
      );
    });
    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      async () => {
        await expect(
          updateWorkspaceAppMetadata({ appId: "todo", name: " Board " }),
        ).resolves.toMatchObject({ id: "todo", name: "Board" });
        await expect(
          listWorkspaceApps({
            includeAgentCards: false,
            includeArchived: true,
          }),
        ).rejects.toMatchObject({ statusCode: 503 });
      },
    );
    expect(mocks.putSetting).toHaveBeenCalledTimes(1);
    expect(mocks.putSetting.mock.calls[0]?.[0]).toBe(
      "workspace-app-metadata:org:org-123",
    );
    expect(recordAudit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        action: "workspace-app.metadata-updated",
        targetId: "todo",
      }),
    );
  });

  it("does not overwrite app profile metadata when its settings are unreadable", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "todo",
        name: "Todo",
        description: "Original description",
        path: "/todo",
      },
    ]);
    const key = "workspace-app-metadata:org:org-123";
    const existing = { apps: { other: { name: "Preserve me" } } };
    mocks.settings.set(key, existing);
    let metadataReads = 0;
    mocks.getSetting.mockImplementation(async (settingKey: string) => {
      if (settingKey === key && ++metadataReads === 2) {
        throw Object.assign(new Error("metadata settings unavailable"), {
          code: "08006",
        });
      }
      return mocks.settings.get(settingKey) ?? null;
    });

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => updateWorkspaceAppMetadata({ appId: "todo", name: "Updated" }),
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
    });

    expect(metadataReads).toBe(2);
    expect(mocks.putSetting).not.toHaveBeenCalled();
    expect(mocks.settings.get(key)).toEqual(existing);
  });

  it("does not overwrite workspace settings when archiving after a read failure", async () => {
    const key = "dispatch-app-creation-settings:org:org-123";
    const existing = {
      builderProjectId: "project-123",
      pendingCommunityReservations: ["community-qr"],
      archivedAppIds: [],
    };
    mocks.settings.set(key, existing);
    mocks.getSetting.mockRejectedValueOnce(
      new Error("workspace settings unavailable"),
    );

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => archiveWorkspaceApp({ appId: "todo" }),
      ),
    ).rejects.toThrow("workspace settings unavailable");

    expect(mocks.putSetting).not.toHaveBeenCalled();
    expect(mocks.settings.get(key)).toEqual(existing);
  });

  it("preserves generated name and description when only examples change", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "todo",
        name: "Todo",
        description: "Manifest description",
        path: "/todo",
      },
    ]);
    mocks.settings.set("workspace-app-metadata:org:org-123", {
      apps: {
        todo: {
          description: "Generated description",
          generated: true,
        },
      },
    });

    const updated = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        updateWorkspaceAppMetadata({
          appId: "todo",
          whenToUse: ["Create a task from a meeting note"],
        }),
    );

    expect(updated.name).toBe("Todo");
    expect(updated.description).toBe("Manifest description");
    expect(updated.whenToUse).toEqual(["Create a task from a meeting note"]);
    expect(mocks.settings.get("workspace-app-metadata:org:org-123")).toEqual({
      apps: {
        todo: expect.objectContaining({
          description: "Generated description",
          generated: true,
          whenToUse: ["Create a task from a meeting note"],
          updatedBy: "dev@example.test",
        }),
      },
    });
    expect(
      (mocks.settings.get("workspace-app-metadata:org:org-123") as any).apps
        .todo,
    ).not.toHaveProperty("name");
  });

  it("invalidates org directory discovery after a profile edit", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "todo", name: "Todo", description: "Tasks", path: "/todo" },
    ]);
    const load = vi.fn(async () => [
      {
        id: "todo",
        name: "Old profile",
        url: "https://todo.example.test",
      },
    ]);
    await orgAppsDirectoryCache.get("org-123|organization", load);
    const loadAccess = vi.fn(async () => new Set(["todo"]));
    await orgAppsDirectoryAccessCache.get("org-123|organization", loadAccess);

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        updateWorkspaceAppMetadata({
          appId: "todo",
          description: "Updated profile",
        }),
    );

    const refreshedLoad = vi.fn(async () => [
      {
        id: "todo",
        name: "Updated profile",
        url: "https://todo.example.test",
      },
    ]);
    await expect(
      orgAppsDirectoryCache.get("org-123|organization", refreshedLoad),
    ).resolves.toEqual([
      {
        id: "todo",
        name: "Updated profile",
        url: "https://todo.example.test",
      },
    ]);
    expect(refreshedLoad).toHaveBeenCalledOnce();

    const refreshedAccess = vi.fn(async () => new Set(["todo"]));
    await expect(
      orgAppsDirectoryAccessCache.get("org-123|organization", refreshedAccess),
    ).resolves.toEqual(new Set(["todo"]));
    expect(refreshedAccess).toHaveBeenCalledOnce();
  });

  it("clears explicit null metadata and preserves an empty when-to-use list", async () => {
    stubNoPendingContext();
    stubManifest([
      {
        id: "todo",
        name: "Manifest name",
        description: "Manifest description",
        path: "/todo",
      },
    ]);
    mocks.settings.set("workspace-app-metadata:org:org-123", {
      apps: {
        todo: {
          name: "Override name",
          description: "Override description",
          whenToUse: ["Old example"],
        },
      },
    });

    const updated = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        updateWorkspaceAppMetadata({
          appId: "todo",
          name: null,
          description: null,
          whenToUse: [],
        }),
    );

    expect(updated).toMatchObject({
      name: "Manifest name",
      description: "Manifest description",
      whenToUse: [],
    });
    expect(mocks.settings.get("workspace-app-metadata:org:org-123")).toEqual({
      apps: {
        todo: expect.objectContaining({ whenToUse: [] }),
      },
    });
  });

  it("reports owner-role lookup failures as unavailable instead of unauthorized", async () => {
    stubNoPendingContext();
    stubManifest([{ id: "todo", name: "Todo", path: "/todo" }]);
    mocks.readOrgMemberRole.mockRejectedValue(
      new Error("database unavailable"),
    );

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () => updateWorkspaceAppMetadata({ appId: "todo", name: "Updated" }),
      ),
    ).rejects.toMatchObject({
      name: "AppCreationOwnerRoleUnavailableError",
      statusCode: 503,
    });
    expect(mocks.settings.has("workspace-app-metadata:org:org-123")).toBe(
      false,
    );
  });

  it("rejects malformed profile examples before writing", async () => {
    stubNoPendingContext();
    stubManifest([
      { id: "todo", name: "Todo", description: "Tasks", path: "/todo" },
    ]);
    const tooManyExamples = Array.from(
      { length: 7 },
      (_, index) => `Example ${index}`,
    );

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () =>
          updateWorkspaceAppMetadata({
            appId: "todo",
            whenToUse: tooManyExamples,
          }),
      ),
    ).rejects.toThrow(/up to 6 non-empty examples/);
    expect(mocks.settings.has("workspace-app-metadata:org:org-123")).toBe(
      false,
    );
  });

  it("rejects workspace member updates to app profile metadata", async () => {
    mocks.state.orgRole = "member";
    stubNoPendingContext();
    stubManifest([
      {
        id: "todo",
        name: "Todo",
        description: "Original description",
        path: "/todo",
      },
    ]);

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () =>
          updateWorkspaceAppMetadata({
            appId: "todo",
            name: "Todo Board",
            description: "Tracks team work.",
            whenToUse: ["Create a task from a meeting note"],
          }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.settings.has("workspace-app-metadata:org:org-123")).toBe(
      false,
    );
  });

  it("generates a concise seed description from an app prompt", () => {
    expect(
      generateWorkspaceAppDescription(
        "Build me an app that tracks customer onboarding risks and handoffs",
        "customer-onboarding",
      ),
    ).toBe("Tracks customer onboarding risks and handoffs.");
  });

  it("offers Brain and Assets as workspace template tiles and excludes retired Videos", async () => {
    stubNoPendingContext();
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    const templates = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listAvailableWorkspaceTemplates(),
    );

    expect(templates.map((template) => template.name)).toEqual(
      expect.arrayContaining(["brain", "assets"]),
    );
    expect(templates.map((template) => template.name)).not.toContain("videos");
  });

  it("hides local scaffold templates in hosted runtimes", async () => {
    stubNoPendingContext();
    vi.stubEnv("NETLIFY", "1");
    stubManifest([{ id: "dispatch", name: "Dispatch", path: "/dispatch" }]);

    const templates = await runWithRequestContext(
      { userEmail: "dev@example.test" },
      () => listAvailableWorkspaceTemplates(),
    );

    expect(templates).toEqual([]);
  });
});

describe("startWorkspaceAppCreation", () => {
  const leakedProjectId = "940ebc5a83164aa6a37dde445e494f3a";
  const childAppProjectId = "child-app-proj-789";

  function stubHostedRuntime() {
    vi.stubEnv("NODE_ENV", "production");
  }

  function stubBuilderProjectConfigured() {
    vi.stubEnv("DISPATCH_BUILDER_PROJECT_ID", leakedProjectId);
  }

  function makeUnsignedJwt(payload: Record<string, unknown>): string {
    const header = Buffer.from(JSON.stringify({ alg: "none" })).toString(
      "base64url",
    );
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${header}.${body}.sig`;
  }

  function stubBuilderOAuth(
    overrides: Partial<{
      token: string;
      authorization: string;
      source: "oauth" | "legacy";
      legacyPublicKey: string;
    }> = {},
  ) {
    const token = overrides.token ?? "builder-oauth-token";
    mocks.resolveBuilderRequestAuthorization.mockResolvedValue({
      token,
      authorization: overrides.authorization ?? `Bearer ${token}`,
      source: overrides.source ?? "oauth",
      ...(overrides.legacyPublicKey
        ? { legacyPublicKey: overrides.legacyPublicKey }
        : {}),
    });
  }

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  function stubWorkspaceAppCreateFetch(
    handler?: (
      url: string,
      init: RequestInit | undefined,
      parsedBody: Record<string, unknown>,
    ) => Response | Promise<Response>,
  ) {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const parsedBody =
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as Record<string, unknown>)
            : {};
        if (handler) return handler(url, init, parsedBody);
        return jsonResponse({
          projectId: childAppProjectId,
          appId: parsedBody.appId ?? "onboarding",
          branchName: `${String(parsedBody.appId ?? "onboarding")}-branch-1`,
        });
      },
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  function stubStandaloneProjectFetch(
    agentsRunResponse?: (
      url: string,
      init: RequestInit | undefined,
      parsedBody: Record<string, unknown>,
    ) => Response | Promise<Response>,
  ) {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const parsedBody =
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as Record<string, unknown>)
            : {};
        if (url.includes("/projects/workspace/apps")) {
          return jsonResponse(
            { type: "error", message: "Project is not a Workspace" },
            400,
          );
        }
        if (agentsRunResponse) return agentsRunResponse(url, init, parsedBody);
        return jsonResponse(
          {
            projectId: String(parsedBody.projectId ?? leakedProjectId),
            branchName: "onboarding1",
            url: `https://builder.io/app/projects/${String(parsedBody.projectId ?? leakedProjectId)}/onboarding1`,
            status: "processing",
          },
          202,
        );
      },
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  function credentials(overrides: Record<string, unknown> = {}) {
    return {
      privateKey: null,
      publicKey: null,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
      source: null,
      lookupFailed: false,
      ...overrides,
    };
  }

  function create(
    appId = "onboarding",
    ctx: { userEmail: string; orgId?: string; requestOrigin?: string } = {
      userEmail: "dev@example.test",
      orgId: "org-123",
    },
  ) {
    return runWithRequestContext(ctx, () =>
      startWorkspaceAppCreation({ prompt: "Track onboarding tasks", appId }),
    );
  }

  describe("in a Builder-linked workspace", () => {
    beforeEach(() => {
      vi.stubEnv("BUILDER_WORKSPACE_PROJECT_ID", "ws-123");
      vi.stubEnv("BUILDER_APP_HOST", "https://builder.io");
    });

    it("links to Builder instead of creating the app", async () => {
      const settingsBefore = new Map(mocks.settings);
      const fetchMock = stubWorkspaceAppCreateFetch();

      const result = await create("onboarding");

      expect(result).toEqual({
        mode: "builder-managed",
        url: "https://builder.io/app/workspaces/ws-123",
        message: expect.stringContaining("built in Builder"),
      });
      expect(mocks.settings).toEqual(settingsBefore);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mocks.createBuilderProject).not.toHaveBeenCalled();
    });

    it("preserves non-builder.io BUILDER_APP_HOST values like localhost without throwing", async () => {
      vi.stubEnv("BUILDER_APP_HOST", "http://localhost:1234");

      expect(resolvedBuilderWorkspaceUrl()).toBe(
        "http://localhost:1234/app/workspaces/ws-123",
      );
      await expect(getWorkspaceInfo()).resolves.toMatchObject({
        builderWorkspaceUrl: "http://localhost:1234/app/workspaces/ws-123",
      });
      await expect(create("onboarding")).resolves.toEqual({
        mode: "builder-managed",
        url: "http://localhost:1234/app/workspaces/ws-123",
        message: expect.stringContaining("built in Builder"),
      });
    });

    it("refuses to scaffold a template", async () => {
      await expect(
        runWithRequestContext(
          { userEmail: "dev@example.test", orgId: "org-123" },
          () => scaffoldWorkspaceAppFromTemplate({ template: "mail" }),
        ),
      ).rejects.toThrow("built in Builder");
    });
  });

  it("persists the private default for local-agent app creation", async () => {
    mocks.getOrgSetting.mockResolvedValueOnce({ visibility: "private" });

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    })) as any;

    expect(result.mode).toBe("local-agent");
    expect(
      mocks.settings.get("workspace-app-metadata:org:org-123"),
    ).toMatchObject({
      apps: {
        onboarding: { visibility: "private" },
      },
    });
  });

  it("registers a child workspace app project via POST /projects/workspace/apps with a clean user prompt", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();

    const result = await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    });

    expect(result).toMatchObject({
      mode: "builder",
      appId: "onboarding",
      path: "/onboarding",
      projectId: childAppProjectId,
      branchName: "onboarding-branch-1",
      url: `https://builder.io/app/projects/${childAppProjectId}/onboarding-branch-1`,
      status: "processing",
    });
    // Must return the registered child app project ID, not the parent workspace ID.
    expect(result.mode === "builder" ? result.projectId : "").not.toBe(
      leakedProjectId,
    );
    expect(fetchMock).toHaveBeenCalledOnce();
    const [requestUrl, requestInit] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe(
      "https://api.builder.io/projects/workspace/apps",
    );
    expect(requestInit?.method).toBe("POST");
    expect(requestInit?.headers).toMatchObject({
      Authorization: "Bearer builder-oauth-token",
      "Content-Type": "application/json",
    });
    const sentBody = JSON.parse(String(requestInit?.body));
    expect(sentBody).toEqual({
      workspaceProjectId: leakedProjectId,
      appId: "onboarding",
      name: "Onboarding",
      description: "Track onboarding tasks.",
      prompt: "Track onboarding tasks",
    });
    expect(sentBody.prompt).not.toContain(
      "Autonomous Builder handoff contract",
    );
    expect(sentBody.prompt).not.toContain(
      "Create a new agent-native app in this workspace",
    );
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "onboarding",
          projectId: childAppProjectId,
          branchName: "onboarding-branch-1",
          builderUrl: `https://builder.io/app/projects/${childAppProjectId}/onboarding-branch-1`,
        }),
      ],
    });
  });

  it("includes user-selected template, vault keys, and workspace resources in the workspace app prompt without leaking handoff boilerplate", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    mocks.listSecretOptions.mockResolvedValue([
      { id: "sec-1", credentialKey: "STRIPE_API_KEY" },
      { id: "sec-2", credentialKey: "UNUSED_KEY" },
    ]);
    mocks.listWorkspaceResourceOptions.mockResolvedValue([
      {
        id: "res-1",
        name: "Brand Guide",
        kind: "skill",
        path: "/skills/brand-guide.md",
      },
      {
        id: "res-2",
        name: "Other Pack",
        kind: "reference",
        path: "/refs/other.md",
      },
    ]);
    const fetchMock = stubWorkspaceAppCreateFetch();

    const result = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Build a deal tracker",
          appId: "deals",
          template: "crm",
          secretIds: ["sec-1"],
          resourceIds: ["res-1"],
        }),
    );

    expect(result).toMatchObject({
      mode: "builder",
      appId: "deals",
      projectId: childAppProjectId,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(sentBody.prompt).toBe(
      [
        "Build a deal tracker",
        "",
        "Start from template: crm",
        "Selected vault keys: STRIPE_API_KEY",
        "Selected workspace resources: Brand Guide (skill, /skills/brand-guide.md)",
      ].join("\n"),
    );
    expect(sentBody.prompt).not.toContain(
      "Autonomous Builder handoff contract",
    );
    expect(sentBody.prompt).not.toContain(
      "Create a new agent-native app in this workspace",
    );
    expect(mocks.createVaultRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "deals",
        credentialKey: "STRIPE_API_KEY",
      }),
    );
    expect(mocks.grantWorkspaceResourcesToApp).toHaveBeenCalledWith({
      appId: "deals",
      resourceIds: ["res-1"],
    });
  });

  it("handles a pending child workspace app when branchName is null", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse({
        projectId: childAppProjectId,
        appId: "onboarding",
        branchName: null,
      }),
    );

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "builder",
      projectId: childAppProjectId,
      branchName: "",
      url: `https://builder.io/app/projects/${childAppProjectId}`,
      status: "processing",
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "onboarding",
          projectId: childAppProjectId,
          branchName: null,
          builderUrl: `https://builder.io/app/projects/${childAppProjectId}`,
        }),
      ],
    });
  });

  it("maps a 409 from POST /projects/workspace/apps to app-id-taken and releases the reservation", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse(
        {
          type: "error",
          message:
            'An app with id "onboarding" already exists in this Workspace',
        },
        409,
      ),
    );

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "app-id-taken",
      appId: "onboarding",
      conflict: "registered",
      owner: null,
      message: expect.stringContaining(
        'An app with id "onboarding" already exists in this Workspace',
      ),
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({ pendingApps: [] });
  });

  it("passes apiKey query param for legacy Builder private key auth on POST /projects/workspace/apps", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth({
      token: "bpk-secret",
      authorization: "Bearer bpk-secret",
      source: "legacy",
      legacyPublicKey: "space-pub-123",
    });
    const fetchMock = stubWorkspaceAppCreateFetch();

    const result = await create("onboarding");

    expect(result.mode).toBe("builder");
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://api.builder.io/projects/workspace/apps?apiKey=space-pub-123",
    );
  });

  it("preserves beta.builder.io and builder.io origins across env, API host, realtime URL, OAuth issuer, and beta lane", async () => {
    expect(resolveBuilderAppOrigin()).toBe("https://builder.io");

    vi.stubEnv("BUILDER_APP_HOST", "https://beta.builder.io/");
    expect(resolveBuilderAppOrigin()).toBe("https://beta.builder.io");

    vi.stubEnv("BUILDER_APP_HOST", "https://builder.io");
    vi.stubEnv("BUILDER_API_HOST", "https://api.beta.builder.io");
    expect(resolveBuilderAppOrigin()).toBe("https://builder.io");

    vi.unstubAllEnvs();
    vi.stubEnv("BUILDER_PUBLIC_APP_HOST", "https://beta.builder.io");
    expect(resolveBuilderAppOrigin()).toBe("https://beta.builder.io");

    vi.unstubAllEnvs();
    vi.stubEnv("BUILDER_API_HOST", "https://api.beta.builder.io");
    expect(resolveBuilderAppOrigin()).toBe("https://beta.builder.io");

    vi.unstubAllEnvs();
    vi.stubEnv(
      "AGENT_NATIVE_REALTIME_GATEWAY_URL",
      "https://api.beta.builder.io/agent-native/gateway/v1/realtime",
    );
    expect(resolveBuilderAppOrigin()).toBe("https://beta.builder.io");

    vi.unstubAllEnvs();
    expect(
      resolveBuilderAppOrigin({
        oauthToken: makeUnsignedJwt({ iss: "https://mcp.beta.builder.io" }),
      }),
    ).toBe("https://beta.builder.io");

    expect(
      resolveBuilderAppOrigin({
        apiReturnedUrl: "https://beta.builder.io/app/projects/p1/b1",
      }),
    ).toBe("https://beta.builder.io");

    const laneOrigin = await runWithRequestContext(
      {
        userEmail: "dev@example.test",
        orgId: "org-123",
        requestOrigin: "https://beta.agent-workspace.builder.io",
      },
      async () => resolveBuilderAppOrigin(),
    );
    expect(laneOrigin).toBe("https://beta.builder.io");
  });

  it("uses beta.builder.io in the Open in Builder URL for a beta workspace app", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    vi.stubEnv("BUILDER_APP_HOST", "https://beta.builder.io");
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch();

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "builder",
      projectId: childAppProjectId,
      branchName: "onboarding-branch-1",
      url: `https://beta.builder.io/app/projects/${childAppProjectId}/onboarding-branch-1`,
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          builderUrl: `https://beta.builder.io/app/projects/${childAppProjectId}/onboarding-branch-1`,
        }),
      ],
    });
  });

  it("rewrites hardcoded builder.io URLs to beta.builder.io on the standalone /agents/run fallback", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    vi.stubEnv("BUILDER_APP_HOST", "https://beta.builder.io");
    stubBuilderOAuth();
    stubStandaloneProjectFetch();

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "builder",
      projectId: leakedProjectId,
      branchName: "onboarding1",
      url: `https://beta.builder.io/app/projects/${leakedProjectId}/onboarding1`,
    });
  });

  it("gives local and hosted standalone builders the same mounted route and readiness gates without leaking boilerplate to displayPrompt", async () => {
    const local = await create();
    expect(local.mode).toBe("local-agent");
    if (local.mode !== "local-agent")
      throw new Error("Expected a local prompt");
    expect(local.prompt).toContain(
      "The default workspace mount is /onboarding",
    );
    expect(local.prompt).toContain("resolve the actual mount and home");
    expect(local.prompt).toContain("reuse the existing scoped connection");
    expect(local.prompt).toContain('navigate("/review")');
    expect(local.prompt).not.toContain("/apps/onboarding");
    for (const requirement of [
      "app-quality-bar/patterns/",
      "apps/onboarding/DESIGN.md",
      "apps/onboarding/app.manifest.ts",
      "screens, entities, viewPolicy, and suggestableCapabilities",
      "chosen and rejected UX options",
      "12-row rubric and automatic fails",
      "blind reviewer",
      "60-second automated Playwright",
      "empty, populated, narrow split pane at 520 px or less, and error",
      "every nav item",
      "three manifest-driven chat prompts",
      "visible Loading..., native alert/confirm/prompt, or unexpected full-page reloads",
    ]) {
      expect(local.prompt).toContain(requirement);
    }

    // oracle-change: hosted standalone fallback now calls POST /agents/run directly with displayPrompt separate from userPrompt.
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubStandaloneProjectFetch();
    await expect(create()).resolves.toMatchObject({ mode: "builder" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const agentsRunBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(agentsRunBody.userMessage.userPrompt).toBe(local.prompt);
    expect(agentsRunBody.userMessage.displayPrompt).toBe(
      "Track onboarding tasks",
    );
    expect(agentsRunBody.userMessage.displayPrompt).not.toContain(
      "Autonomous Builder handoff contract",
    );
  });

  it("persists the curated source id for local-agent app creation", async () => {
    const result = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Install the curated QR template",
          appId: "community-qr",
          communitySourceId: "community-qr",
          attachments: [
            {
              type: "upload",
              contentType: "text/plain",
              name: "community-qr/README.md",
              text: "Pinned template source",
              dataUrl: "",
              id: "community-qr:README.md",
            },
          ],
        }),
    );

    expect(result).toMatchObject({
      mode: "local-agent",
      attachments: [
        {
          type: "file",
          contentType: "text/plain",
          name: "community-qr/README.md",
          text: "Pinned template source",
        },
      ],
    });
    expect(
      mocks.settings.get("workspace-app-metadata:org:org-123"),
    ).toMatchObject({
      apps: {
        "community-qr": { communitySourceId: "community-qr" },
      },
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "community-qr",
          communitySourceId: "community-qr",
          createdBy: "dev@example.test",
        }),
      ],
    });
  });

  it("atomically reserves local community installs against duplicate requests", async () => {
    const input = {
      prompt: "Install the curated QR template",
      appId: "community-qr",
      communitySourceId: "community-qr",
    };
    const context = { userEmail: "dev@example.test", orgId: "org-123" };

    const first = await runWithRequestContext(context, () =>
      startWorkspaceAppCreation(input),
    );
    const duplicate = await runWithRequestContext(context, () =>
      startWorkspaceAppCreation(input),
    );

    expect(first.mode).toBe("local-agent");
    expect(duplicate).toMatchObject({
      mode: "app-id-taken",
      appId: "community-qr",
      conflict: "pending",
      owner: "dev@example.test",
    });
  });

  it("rejects a cross-member collision with an active pending app id", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();
    mocks.getOrgSetting.mockResolvedValueOnce({ visibility: "private" });
    mocks.settings.set("dispatch-app-creation-settings:org:org-123", {
      pendingApps: [
        {
          id: "onboarding",
          name: "Onboarding",
          description: "Already being created",
          path: "/onboarding",
          builderUrl:
            "https://builder.io/app/projects/project-1/branch/onboarding",
          branchName: "onboarding",
          projectId: "project-1",
          createdBy: "creator@example.test",
          owner: "creator@example.test",
          createdAt: "2026-08-19T21:00:00.000Z",
          updatedAt: "2026-08-19T21:00:00.000Z",
          expiresAt: "2999-01-01T00:00:00.000Z",
        },
      ],
    });

    const result = (await create("onboarding", {
      userEmail: "other@example.test",
      orgId: "org-123",
    })) as any;

    expect(result).toMatchObject({
      mode: "app-id-taken",
      appId: "onboarding",
      conflict: "pending",
      owner: "creator@example.test",
    });
    expect(result.message).toContain("already being created by another member");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({ createdBy: "creator@example.test" }),
      ],
    });
  });

  it("rejects a collision from another deployment context", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();
    mocks.settings.set("dispatch-app-creation-settings:org:org-123", {
      pendingApps: [
        {
          id: "onboarding",
          name: "Onboarding",
          description: "Already being created",
          path: "/onboarding",
          contextId: "branch:other-context",
          createdBy: "creator@example.test",
          owner: "creator@example.test",
          createdAt: "2026-08-19T21:00:00.000Z",
          updatedAt: "2026-08-19T21:00:00.000Z",
          expiresAt: "2999-01-01T00:00:00.000Z",
        },
      ],
    });

    const result = (await create("onboarding", {
      userEmail: "other@example.test",
      orgId: "org-123",
    })) as any;

    expect(result).toMatchObject({
      mode: "app-id-taken",
      conflict: "pending",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports the creator's own in-flight app id as app-id-taken", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();
    mocks.settings.set("dispatch-app-creation-settings:org:org-123", {
      pendingApps: [
        {
          id: "onboarding",
          name: "Onboarding",
          description: "Already being created",
          path: "/onboarding",
          projectId: "project-1",
          createdBy: "dev@example.test",
          owner: "dev@example.test",
          createdAt: "2026-08-19T21:00:00.000Z",
          updatedAt: "2026-08-19T21:00:00.000Z",
          expiresAt: "2999-01-01T00:00:00.000Z",
        },
      ],
    });

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    })) as any;

    expect(result).toMatchObject({
      mode: "app-id-taken",
      appId: "onboarding",
      conflict: "pending",
      owner: "dev@example.test",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("atomically reserves an app id before starting Builder", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(async () => {
      expect(
        mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
      ).toMatchObject({
        pendingApps: [
          expect.objectContaining({
            id: "onboarding",
            createdBy: "dev@example.test",
          }),
        ],
      });
      return jsonResponse({
        projectId: childAppProjectId,
        appId: "onboarding",
        branchName: "onboarding1",
      });
    });

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    })) as any;

    expect(result.mode).toBe("builder");
    expect(result.projectId).toBe(childAppProjectId);
    expect(mocks.mutateSetting).toHaveBeenCalled();
  });

  it("hands ordinary app creation data-scope and sample lifecycle guidance to Builder in userPrompt while keeping displayPrompt clean", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    // oracle-change: standalone fallback carries full handoff contract in userPrompt and clean user text in displayPrompt.
    const fetchMock = stubStandaloneProjectFetch();

    const result = await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Build a personal activity tracker",
          appId: "tracker",
        }),
    );

    expect(result.mode).toBe("builder");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const { userMessage } = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    const prompt: string = userMessage.userPrompt;
    expect(userMessage.displayPrompt).toBe("Build a personal activity tracker");
    expect(prompt).toMatch(
      /authenticated caller.*access scope.*all domain reads and writes/i,
    );
    expect(prompt).toMatch(/scope private user records to their owner/i);
    expect(prompt).toMatch(
      /scope organization records to the active organization/i,
    );
    expect(prompt).toMatch(/enforce access checks for shared records/i);
    expect(prompt).toMatch(/do not make all data private/i);
    expect(prompt).toMatch(/visibly identify.*samples.*UI/i);
    expect(prompt).toMatch(/mark.*stored records as samples/i);
    expect(prompt).toMatch(/seed samples per user/i);
    expect(prompt).toMatch(/scope sample reads and clearing to that user/i);
    expect(prompt).toMatch(
      /remember dismissal.*cleared samples do not return/i,
    );
    expect(prompt).toMatch(/never silently put samples in real accounts/i);
    expect(prompt).toMatch(
      /if any of these safeguards cannot be ensured, use an empty state/i,
    );
  });

  it("persists the curated source id with a hosted pending reservation", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch();

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Install the curated QR template",
          appId: "community-qr",
          communitySourceId: "community-qr",
        }),
    );

    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "community-qr",
          projectId: childAppProjectId,
          communitySourceId: "community-qr",
        }),
      ],
    });
    expect(
      mocks.settings.get("workspace-app-metadata:org:org-123"),
    ).toMatchObject({
      apps: {
        "community-qr": { communitySourceId: "community-qr" },
      },
    });
  });

  it("releases the reservation when Builder handoff fails", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() => {
      throw new Error("Builder unavailable");
    });

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    })) as any;

    expect(result).toMatchObject({ mode: "builder-unavailable" });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({ pendingApps: [] });
    expect(mocks.settings.get("workspace-app-metadata:org:org-123")).toBe(
      undefined,
    );
  });

  it("rejects a scaffold id already registered in the shared app registry", async () => {
    mocks.getDbExec.mockReturnValue({
      execute: vi.fn(async (statement: unknown) => {
        const sql = String((statement as { sql?: unknown })?.sql ?? "");
        if (sql.includes("INSERT INTO workspace_apps"))
          return { rows: [], rowsAffected: 1 };
        if (sql.includes("SELECT id FROM workspace_apps")) {
          return { rows: [{ id: "mail" }], rowsAffected: 0 };
        }
        return { rows: [], rowsAffected: 0 };
      }),
    });

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () =>
          scaffoldWorkspaceAppFromTemplate({
            template: "mail",
            appId: "mail",
          }),
      ),
    ).rejects.toThrow("already registered");
  });

  it("refuses to scaffold when only the TS config moves the apps directory", async () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-workspace-"),
    );
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(workspaceRoot);
    try {
      fs.writeFileSync(
        path.join(workspaceRoot, "package.json"),
        JSON.stringify({
          name: "test-workspace",
          "agent-native": { workspaceCore: "workspace-core" },
        }),
      );
      fs.writeFileSync(
        path.join(workspaceRoot, "agent-native.config.ts"),
        'export default { deployment: { workspace: { appsDirectory: "templates" } } };\n',
      );

      await expect(
        runWithRequestContext(
          { userEmail: "dev@example.test", orgId: "org-123" },
          () => scaffoldWorkspaceAppFromTemplate({ template: "mail" }),
        ),
      ).rejects.toThrow(/add-app cannot read/);
      expect(fs.existsSync(path.join(workspaceRoot, "apps"))).toBe(false);
      expect(fs.existsSync(path.join(workspaceRoot, "templates"))).toBe(false);
    } finally {
      cwd.mockRestore();
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("returns builder-error with the raw failure in detail when Builder creation throws", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() => {
      throw new Error("Builder keys are not configured");
    });

    const result = (await create()) as any;

    expect(result.mode).toBe("builder-unavailable");
    expect(result.reason).toBe("builder-error");
    expect(result.detail).toBe("Builder keys are not configured");
    expect(result.message).toBe(
      "Builder could not start the app branch. Try again, and if it keeps failing, ask a workspace admin to check the workspace's Builder connection.",
    );
  });

  it("reports Builder's identity rejection as deterministic, not temporary", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse(
        {
          error: "A signed-in caller can only run the agent as themselves",
        },
        403,
      ),
    );

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "org-123",
    })) as { mode: string; reason: string; message: string };

    // oracle-change: runs no longer name the requester, so the email-lookup fallback and its membership copy are gone.
    expect(result).toMatchObject({
      mode: "builder-unavailable",
      reason: "builder-rejected",
      message: expect.stringContaining(
        "A signed-in caller can only run the agent as themselves",
      ),
    });
    expect(result.message).not.toContain("temporary");
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({ pendingApps: [] });
  });

  it("treats Builder 403 insufficient_scope as reconnectable builder-not-connected", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse({ error: "insufficient_scope" }, 403),
    );

    const result = await create();

    expect(result).toMatchObject({
      mode: "builder-unavailable",
      reason: "builder-not-connected",
      connectRequired: {
        provider: "builder",
        providerLabel: "Builder.io",
      },
    });
  });

  it("calls a Builder outage temporary", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse({ error: "Service Unavailable" }, 503),
    );

    await expect(create()).resolves.toMatchObject({
      mode: "builder-unavailable",
      reason: "builder-error",
      message:
        "Builder could not start the app branch. This is usually temporary — try again.",
    });
  });

  it("calls a Builder timeout temporary without showing its text", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const timeout = Object.assign(new Error("The operation timed out"), {
      name: "TimeoutError",
    });
    stubWorkspaceAppCreateFetch(() => {
      throw timeout;
    });

    await expect(create()).resolves.toMatchObject({
      reason: "builder-error",
      detail: expect.stringContaining("timed out after 45000ms"),
      message:
        "Builder could not start the app branch. This is usually temporary — try again.",
    });
  });

  it("reconciles and adopts a committed pending child app when the create response times out", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    vi.stubEnv("BUILDER_APP_HOST", "https://beta.builder.io");
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch((url, init) => {
      if (init?.method === "POST" && url.includes("/projects/workspace/apps")) {
        throw Object.assign(new Error("The operation timed out"), {
          name: "TimeoutError",
        });
      }
      if (
        init?.method === "GET" &&
        url ===
          `https://api.builder.io/projects/workspace?projectId=${leakedProjectId}`
      ) {
        return jsonResponse({
          workspaceProjectId: leakedProjectId,
          apps: [
            {
              projectId: childAppProjectId,
              appId: "onboarding",
              name: "Onboarding",
              status: "pending",
            },
          ],
        });
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    });

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "builder",
      appId: "onboarding",
      projectId: childAppProjectId,
      branchName: "",
      url: `https://beta.builder.io/app/projects/${childAppProjectId}`,
      status: "processing",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "onboarding",
          projectId: childAppProjectId,
          branchName: null,
          builderUrl: `https://beta.builder.io/app/projects/${childAppProjectId}`,
        }),
      ],
    });
  });

  it("releases the reservation after a timeout when reconciliation confirms no pending child app exists", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch((url, init) => {
      if (init?.method === "POST" && url.includes("/projects/workspace/apps")) {
        throw Object.assign(new Error("The operation timed out"), {
          name: "TimeoutError",
        });
      }
      if (init?.method === "GET" && url.includes("/projects/workspace?")) {
        return jsonResponse({
          workspaceProjectId: leakedProjectId,
          apps: [],
        });
      }
      throw new Error(`Unexpected request: ${init?.method} ${url}`);
    });

    const result = await create("onboarding");

    expect(result).toMatchObject({
      mode: "builder-unavailable",
      reason: "builder-error",
      message:
        "Builder could not start the app branch. This is usually temporary — try again.",
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({ pendingApps: [] });
  });

  it("shows Builder's 404 reason without the project id", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse({ error: `Project "${leakedProjectId}" not found` }, 404),
    );

    const result = (await create()) as { reason: string; message: string };

    expect(result.reason).toBe("builder-rejected");
    expect(result.message).not.toContain(leakedProjectId);
    expect(result.message).toBe(
      'Builder refused to start the app branch: Project "the project" not found. Ask a workspace admin to check the workspace\'s Builder connection and space membership.',
    );
  });

  it("tells the user to fix a request Builder found invalid without falling back to /agents/run", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch(() =>
      jsonResponse({ error: "userMessage.userPrompt: Too big" }, 400),
    );

    await expect(create()).resolves.toMatchObject({
      reason: "builder-rejected",
      message:
        "Builder could not accept this request: userMessage.userPrompt: Too big. Check the prompt and attachments, then try again.",
    });
    // Non-workspace fallback must NOT run for ordinary 400 validation errors.
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("classifies a disconnected Builder as builder-not-connected with a connect action", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    mocks.resolveBuilderRequestAuthorization.mockResolvedValue(null);

    const result = (await create()) as any;

    expect(result.mode).toBe("builder-unavailable");
    expect(result.reason).toBe("builder-not-connected");
    expect(result.detail).toContain("Builder.io is not connected");
    expect(result.connectRequired).toMatchObject({
      provider: "builder",
      providerLabel: "Builder.io",
    });
    expect(result.message).toContain("Builder.io is not connected");
    expect(result.message).toContain("Use Builder.io");
    expect(result.message).not.toContain("try again");
  });

  it("classifies a disconnected Builder while provisioning the workspace project", async () => {
    stubHostedRuntime();
    mocks.resolveBuilderCredentialsDetailed.mockResolvedValue(credentials());
    mocks.createBuilderProject.mockRejectedValue(
      new ActionContractError("Builder.io is not connected.", {
        errorCode: "builder_not_connected",
        statusCode: 400,
      }),
    );
    const fetchMock = stubWorkspaceAppCreateFetch();

    const result = (await create()) as any;

    expect(result.reason).toBe("builder-not-connected");
    expect(result.connectRequired?.message).toBe(result.message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a Builder-rejected credential as reconnectable, not transient", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() =>
      jsonResponse({ error: "Unauthorized" }, 401),
    );

    const result = (await create()) as any;

    expect(result.reason).toBe("builder-not-connected");
    expect(result.connectRequired?.provider).toBe("builder");
    expect(result.detail).toBe("Unauthorized");
    expect(result.message).not.toContain("try again");
  });

  it("keeps an unreadable credential store separate from a missing connection", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    mocks.resolveBuilderRequestAuthorization.mockRejectedValue(
      new CredentialStoreUnavailableError(new Error("connection terminated")),
    );

    const result = (await create()) as any;

    expect(result.reason).toBe("credential-store-unavailable");
    expect(result.connectRequired).toBeUndefined();
    expect(result.message).toContain("try again");
  });

  it("attaches no connect prompt when Builder is connected", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch();

    const result = (await create()) as any;

    expect(result.mode).toBe("builder");
    expect(result.connectRequired).toBeUndefined();
    expect(result.message).not.toContain("Use Builder.io");
  });

  it("provisions and remembers the workspace Builder project when none is configured", async () => {
    stubHostedRuntime();
    stubBuilderOAuth();
    mocks.createBuilderProject.mockResolvedValue({
      projectId: "project-provisioned",
      name: "Agent-Native Workspace",
      browserUrl: "https://builder.io/app/projects/project-provisioned",
      created: true,
    });
    const fetchMock = stubStandaloneProjectFetch();

    const result = (await create()) as any;

    expect(result.mode).toBe("builder");
    expect(result.projectId).toBe("project-provisioned");
    expect(mocks.createBuilderProject).toHaveBeenCalledWith({
      name: "Agent-Native Workspace",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({ workspaceProjectId: "project-provisioned" });
    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({ projectId: "project-provisioned" });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      builderProjectId: "project-provisioned",
    });
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
    expect(mocks.deleteAppSecret).not.toHaveBeenCalled();
  });

  it("forwards Builder attachments without putting them in the prompt", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();

    await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Build an app from the attached notes",
          appId: "onboarding",
          attachments: [
            {
              type: "upload",
              contentType: "text/plain",
              name: "notes.txt",
              dataUrl: "",
              text: "Requirements",
              id: "file-notes",
            },
          ],
        }),
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(sentBody.prompt).toBe("Build an app from the attached notes");
    expect(sentBody.prompt).not.toContain("Requirements");
    expect(sentBody.attachments).toEqual([
      expect.objectContaining({
        name: "notes.txt",
        text: "Requirements",
        size: Buffer.byteLength("Requirements", "utf8"),
      }),
    ]);
  });

  it("rejects an invalid attachment before reserving the app or calling Builder", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    const fetchMock = stubWorkspaceAppCreateFetch();

    await expect(
      runWithRequestContext(
        { userEmail: "dev@example.test", orgId: "org-123" },
        () =>
          startWorkspaceAppCreation({
            prompt: "Build an app",
            appId: "onboarding",
            attachments: [
              {
                type: "upload",
                contentType: "text/plain",
                name: "notes.md",
                dataUrl: "",
                id: "file-notes",
              },
            ],
          }),
      ),
    ).rejects.toMatchObject({ errorCode: "invalid_attachment" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("starts a registered child workspace app for an organization member without naming them to Builder", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    mocks.state.orgRole = "member";
    const fetchMock = stubWorkspaceAppCreateFetch();

    const result = await create("onboarding", {
      userEmail: "member@example.test",
      orgId: "org-123",
    });

    expect(result).toMatchObject({
      mode: "builder",
      appId: "onboarding",
      projectId: childAppProjectId,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(sentBody).toMatchObject({
      workspaceProjectId: leakedProjectId,
      appId: "onboarding",
    });
    expect(sentBody).not.toHaveProperty("userEmail");
    expect(sentBody).not.toHaveProperty("userId");
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:org-123"),
    ).toMatchObject({
      pendingApps: [
        expect.objectContaining({
          id: "onboarding",
          projectId: childAppProjectId,
          createdBy: "member@example.test",
        }),
      ],
    });
  });

  it("logs why Builder could not start the branch", async () => {
    stubHostedRuntime();
    stubBuilderProjectConfigured();
    stubBuilderOAuth();
    stubWorkspaceAppCreateFetch(() => {
      throw new Error("Builder workspace app creation failed (500)", {
        cause: new Error("socket hang up"),
      });
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = (await runWithRequestContext(
      { userEmail: "dev@example.test", orgId: "org-123" },
      () =>
        startWorkspaceAppCreation({
          prompt: "Build an app",
          appId: "onboarding",
        }),
    )) as any;

    expect(result).toMatchObject({
      mode: "builder-unavailable",
      reason: "builder-error",
    });
    const logged = warn.mock.calls.find(
      ([message]) =>
        message === "[dispatch] workspace app creation unavailable",
    );
    expect(logged?.[1]).toMatchObject({
      appId: "onboarding",
      reason: "builder-error",
      error: expect.stringContaining("socket hang up"),
    });
  });

  it("does not let an organization member persist an auto-provisioned project", async () => {
    stubHostedRuntime();
    mocks.state.orgRole = "member";
    mocks.resolveBuilderCredentialsDetailed.mockResolvedValue(
      credentials({
        privateKey: "priv",
        publicKey: "pub",
        userId: "builder-user-42",
      }),
    );

    const result = (await create("onboarding", {
      userEmail: "dev@example.test",
      orgId: "builder_io",
    })) as any;

    expect(result).toMatchObject({
      mode: "builder-unavailable",
      reason: "settings-management-required",
    });
    expect(mocks.createBuilderProject).not.toHaveBeenCalled();
    expect(mocks.putSetting).not.toHaveBeenCalled();
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
  });
});

describe("setAppCreationSettings", () => {
  const projectId = "274d28fec94b48f2b2d68f2274d390eb";
  const orgId = "builder_io";

  function save(
    builderProjectId: string | null,
    ctx: { userEmail: string; orgId?: string } = {
      userEmail: "dev@example.test",
      orgId,
    },
  ) {
    return runWithRequestContext(ctx, () =>
      setAppCreationSettings({ builderProjectId }),
    );
  }

  it("stores the project id in the org-scoped Dispatch settings row", async () => {
    await save(projectId);

    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:builder_io"),
    ).toEqual({ builderProjectId: projectId });
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "dispatch-app-creation-settings:org:builder_io",
      { builderProjectId: projectId },
      { orgId },
    );
    expect(mocks.deleteAppSecret).not.toHaveBeenCalled();
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("scopes the settings row to one organization rather than every tenant", async () => {
    await save(projectId);

    expect(mocks.putSetting.mock.calls.at(-1)?.[0]).toBe(
      "dispatch-app-creation-settings:org:builder_io",
    );
    expect(mocks.putSetting.mock.calls.at(-1)?.[0]).not.toContain(":user:");
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("uses a user-scoped settings row when there is no active org", async () => {
    await save(projectId, { userEmail: "dev@example.test" });

    expect(mocks.settings.get(settingsKey)).toEqual({
      builderProjectId: projectId,
    });
    expect(mocks.putSetting).toHaveBeenCalledWith(
      settingsKey,
      { builderProjectId: projectId },
      { owner: "dev@example.test" },
    );
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("persists an explicit null when the project id is cleared", async () => {
    await save(null);

    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:builder_io"),
    ).toEqual({ builderProjectId: null });
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "dispatch-app-creation-settings:org:builder_io",
      { builderProjectId: null },
      { orgId },
    );
    expect(mocks.deleteAppSecret).not.toHaveBeenCalled();
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("never consults the project secret store when saving settings", async () => {
    mocks.writeAppSecret.mockRejectedValueOnce(
      new Error("credential store down"),
    );

    await expect(save(projectId)).resolves.toMatchObject({
      builderProjectId: projectId,
    });
    expect(
      mocks.settings.get("dispatch-app-creation-settings:org:builder_io"),
    ).toEqual({ builderProjectId: projectId });
    expect(mocks.writeAppSecret).not.toHaveBeenCalled();
    expect(mocks.deleteAppSecret).not.toHaveBeenCalled();
  });

  it("caps a delegated owner before changing the shared Builder project", async () => {
    mocks.readOrgMemberRole.mockResolvedValueOnce("member");

    await expect(
      runWithRequestContext(
        {
          userEmail: "dev@example.test",
          orgId,
          a2aIdentityAssurance: "org-member",
        },
        () => setAppCreationSettings({ builderProjectId: projectId }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.readOrgMemberRole).toHaveBeenCalledWith(
      orgId,
      "dev@example.test",
    );
    expect(mocks.putSetting).not.toHaveBeenCalled();
  });
});
