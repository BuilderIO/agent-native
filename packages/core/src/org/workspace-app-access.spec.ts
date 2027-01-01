import { createHmac } from "node:crypto";

import { jwtVerify } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyA2AToken } from "../a2a/server.js";
import { createTestPglite } from "../a2a/test-pglite.js";
import { resetAppConfigForTests } from "../app-config/index.js";
import {
  clearRegisteredAppPermissionsForTests,
  defineAppPermissions,
} from "../authorization/manifest.js";
import { runWithRequestContext } from "../server/request-context.js";
import {
  __resetProcessMemberOrgCacheForTests,
  invalidateMemberOrgCaches,
} from "./request-org-cache.js";
import { unbuiltWorkspaceAppIds } from "./workspace-app-access.js";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  includeUser: vi.fn(),
  validateFederatedOrganizationMembershipForCurrentRequest: vi.fn(),
  checkAuthz: vi.fn(),
  batchCheckAuthz: vi.fn(),
  passthroughEntitlements: false,
}));

vi.mock("../authorization/postgres-provider.js", () => ({
  checkAuthz: (...args: unknown[]) => mocks.checkAuthz(...args),
  batchCheckAuthz: (...args: unknown[]) => mocks.batchCheckAuthz(...args),
}));

// raw-sql-ok: test mock delegates query object to vitest spy
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({
    execute: (input: string | { sql: string; args?: unknown[] }) => {
      const sql = typeof input === "string" ? input : input.sql;
      if (
        !mocks.passthroughEntitlements &&
        sql.includes("FROM org_app_entitlements")
      ) {
        return Promise.resolve({ rows: [], rowsAffected: 0 });
      }
      return mocks.execute(input);
    },
  }),
}));

vi.mock("../workspace-connections/groups.js", () => ({
  workspaceUserGroupsIncludeUser: (...args: unknown[]) =>
    mocks.includeUser(...args),
}));

vi.mock("./federation.js", () => ({
  validateFederatedOrganizationMembershipForCurrentRequest:
    mocks.validateFederatedOrganizationMembershipForCurrentRequest,
}));

import {
  checkWorkspaceAppAccess,
  checkWorkspaceAppAccessFromRows,
  isWorkspaceAppAccessAllowed,
  WORKSPACE_APP_ACCESS_UNAVAILABLE,
} from "./workspace-app-access.js";

const CALLER = { email: "member@example.com", orgId: null } as const;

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

describe("isWorkspaceAppAccessAllowed", () => {
  beforeEach(() => {
    // The app row, member row, and registry answers are process-level caches;
    // each case scripts its own database and registry, so none may carry over.
    __resetProcessMemberOrgCacheForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    __resetProcessMemberOrgCacheForTests();
    vi.unstubAllGlobals();
    mocks.execute.mockReset();
    mocks.includeUser.mockReset();
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockReset();
  });

  it.each([
    {
      name: "active member",
      enabled: true,
      visibility: "org",
      member: true,
      org: "org-1",
      allowed: true,
    },
    {
      name: "disabled app",
      enabled: false,
      visibility: "org",
      member: true,
      org: "org-1",
      allowed: false,
    },
    {
      name: "removed member",
      enabled: true,
      visibility: "org",
      member: false,
      org: "org-1",
      allowed: false,
    },
    {
      name: "other organization",
      enabled: true,
      visibility: "org",
      member: true,
      org: "org-2",
      allowed: false,
    },
    {
      name: "unshared private app",
      enabled: true,
      visibility: "private",
      member: true,
      org: "org-1",
      allowed: false,
    },
  ])(
    "uses authoritative shared-database access checks for $name without an HTTP hop",
    async ({ enabled, visibility, member, org, allowed }) => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_AUTH_MODE", "shared");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://directory.example.test/dispatch",
      );
      const fetchMock = vi
        .fn()
        .mockRejectedValue(new Error("No directory HTTP read expected"));
      vi.stubGlobal("fetch", fetchMock);
      mocks.execute
        .mockResolvedValue({ rows: [] })
        .mockResolvedValueOnce({
          rows: [
            {
              owner_email: "owner@example.com",
              org_id: "org-1",
              visibility,
              org_enabled: enabled,
            },
          ],
        })
        .mockResolvedValueOnce({ rows: member ? [{ role: "member" }] : [] });
      mocks.includeUser.mockResolvedValue(false);
      await expect(
        isWorkspaceAppAccessAllowed("analytics", {
          email: "member@example.com",
          orgId: org,
        }),
      ).resolves.toBe(allowed);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mocks.execute).toHaveBeenCalled();
    },
  );

  it.each([
    { workspace: "0", auth: "shared" },
    { workspace: "1", auth: "isolated" },
  ])(
    "refuses database app-access store outside a shared workspace ($workspace/$auth)",
    async ({ workspace, auth }) => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", workspace);
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_AUTH_MODE", auth);
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://directory.example.test/dispatch",
      );
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      await expect(
        isWorkspaceAppAccessAllowed("analytics", CALLER),
      ).rejects.toThrow("shared workspace");
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mocks.execute).not.toHaveBeenCalled();
    },
  );

  it("keeps the configured HTTP directory authoritative in auto mode", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "auto");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://directory.example.test/dispatch",
    );
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      isWorkspaceAppAccessAllowed("analytics", CALLER),
    ).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("denies database app access when its authoritative database fails", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_AUTH_MODE", "shared");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
    mocks.execute.mockRejectedValue(new Error("Database unavailable"));
    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
  });

  it("denies a removed federated member in database app-access mode", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_AUTH_MODE", "shared");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ACCESS_STORE", "database");
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "org",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            role: "member",
            identityAuthority: "https://identity.example.test",
            identityId: "org-1",
          },
        ],
      });
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: false, role: null },
    );
    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(
      mocks.validateFederatedOrganizationMembershipForCurrentRequest,
    ).toHaveBeenCalled();
  });

  it("allows the recorded owner in the app organization", async () => {
    mocks.execute.mockResolvedValueOnce({
      rows: [
        {
          owner_email: "Owner@Example.com",
          org_id: "org-1",
          visibility: "private",
        },
      ],
    });

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("denies the recorded owner when the organization disabled the app", async () => {
    mocks.execute.mockResolvedValueOnce({
      rows: [
        {
          owner_email: "Owner@Example.com",
          org_id: "org-1",
          visibility: "private",
          org_enabled: false,
        },
      ],
    });

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(mocks.execute).toHaveBeenCalledTimes(1);
  });

  it("allows active organization members to access Dispatch", async () => {
    mocks.execute.mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      isWorkspaceAppAccessAllowed("dispatch", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("denies Dispatch access when a linked member was removed upstream", async () => {
    mocks.execute.mockResolvedValueOnce({
      rows: [
        {
          role: "admin",
          identityAuthority: "https://identity.example.test",
          identityId: "org-1",
        },
      ],
    });
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: false, role: null },
    );

    await expect(
      isWorkspaceAppAccessAllowed("dispatch", {
        email: "admin@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(
      mocks.validateFederatedOrganizationMembershipForCurrentRequest,
    ).toHaveBeenCalledWith({
      orgId: "org-1",
      email: "admin@example.com",
    });
  });

  it("keeps standalone Dispatch available when its org schema is absent", async () => {
    vi.stubEnv("AGENT_NATIVE_APP_ID", "dispatch");
    resetAppConfigForTests();
    mocks.execute
      .mockRejectedValueOnce(new Error('relation "org_members" does not exist'))
      .mockRejectedValueOnce(
        new Error('relation "org_members" does not exist'),
      );

    await expect(
      isWorkspaceAppAccessAllowed("dispatch", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("fails closed for hosted Dispatch when its org schema is absent", async () => {
    vi.stubEnv("AGENT_NATIVE_APP_ID", "dispatch");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    resetAppConfigForTests();
    mocks.execute.mockRejectedValueOnce(
      new Error('relation "org_members" does not exist'),
    );

    await expect(
      isWorkspaceAppAccessAllowed("dispatch", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
  });

  it("allows organization members for org-visible apps", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "org",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("fails closed when an organization member role cannot be read", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "org",
          },
        ],
      })
      .mockRejectedValueOnce(new Error("org member query unavailable"));

    try {
      await expect(
        isWorkspaceAppAccessAllowed("analytics", {
          email: "member@example.com",
          orgId: "org-1",
        }),
      ).resolves.toBe(false);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("allows a non-owner member to access a migrated ownerless legacy app", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "",
            org_id: "org-1",
            visibility: "org",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      isWorkspaceAppAccessAllowed("legacy-app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("claims an ownerless org-visible app for the first active organization", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [{ owner_email: "", org_id: null, visibility: "org" }],
      })
      .mockResolvedValueOnce({ rows: [{ role: "owner" }] })
      .mockResolvedValueOnce({ rows: [{ org_id: "org-1" }] });

    await expect(
      isWorkspaceAppAccessAllowed("fresh-app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
    expect(mocks.execute).toHaveBeenLastCalledWith({
      sql: expect.stringContaining("UPDATE workspace_apps SET org_id = ?"),
      args: ["org-1", "fresh-app"],
    });
  });

  it("does not let a regular member claim an ownerless app", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [{ owner_email: "", org_id: null, visibility: "org" }],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      isWorkspaceAppAccessAllowed("fresh-app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
  });

  it("denies an ownerless app when another organization wins the claim", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [{ owner_email: "", org_id: null, visibility: "org" }],
      })
      .mockResolvedValueOnce({ rows: [{ role: "admin" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ org_id: "org-1" }] });

    await expect(
      isWorkspaceAppAccessAllowed("fresh-app", {
        email: "member@example.com",
        orgId: "org-2",
      }),
    ).resolves.toBe(false);
  });

  it("allows an ownerless app when the same organization wins the claim race", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [{ owner_email: "", org_id: null, visibility: "org" }],
      })
      .mockResolvedValueOnce({ rows: [{ role: "admin" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ org_id: "org-1" }] });

    await expect(
      isWorkspaceAppAccessAllowed("fresh-app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
  });

  it("honors a group share for a private app", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "private",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ principal_id: "gtm-team" }] });
    mocks.includeUser.mockResolvedValueOnce(true);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
    expect(mocks.includeUser).toHaveBeenCalledWith(
      "org-1",
      ["gtm-team"],
      "member@example.com",
    );
  });

  it("honors an explicit organization share for a private app", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "private",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] });

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
    expect(mocks.includeUser).not.toHaveBeenCalled();
  });

  it("denies private apps outside the organization or without a share", async () => {
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "private",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-2",
      }),
    ).resolves.toBe(false);

    mocks.execute.mockReset();
    // A second scripted database starts from an empty app-row cache, as a new
    // instance would; otherwise the first case's row answers this one.
    __resetProcessMemberOrgCacheForTests();
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "owner@example.com",
            org_id: "org-1",
            visibility: "private",
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.includeUser.mockResolvedValueOnce(false);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
  });

  it("denies access when the local ACL record is missing", async () => {
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      isWorkspaceAppAccessAllowed("unregistered", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
  });

  it("allows a configured app for a caller whose org does not exist yet", async () => {
    // On a hosted workspace, a brand-new account's first action was refused with
    // "You do not have access to this workspace app" while the deny line showed
    // sharedConfiguredApp=true with no org id — the app is the workspace's own app,
    // offered to that caller as mode all, and only the missing org id denied it.
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "account-expert",
          name: "Account Expert",
          description: "Account workspace",
          path: "/account-expert/",
        },
      ]),
    );
    resetAppConfigForTests();
    // The row belongs to another organization, which is the normal state once any
    // org has opened the app; the caller has no org yet.
    mocks.execute.mockResolvedValue({
      rows: [{ org_id: "org-other", visibility: "org", org_enabled: 1 }],
    });

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "fresh@example.com",
        orgId: undefined,
      }),
    ).resolves.toBe(true);
  });

  it("registers a configured workspace app when its organization owner opens it", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "account-expert",
          name: "Account Expert",
          description: "Account workspace",
          path: "/account-expert/",
        },
      ]),
    );
    resetAppConfigForTests();
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ role: "owner" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ org_id: "org-1" }] });

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
    expect(mocks.execute).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        sql: expect.stringContaining("INSERT INTO workspace_apps"),
        args: [
          "account-expert",
          "Account Expert",
          "Account workspace",
          "/account-expert/",
          expect.any(Number),
          expect.any(Number),
        ],
      }),
    );
  });

  describe("configured app first visits", () => {
    let database: Awaited<ReturnType<typeof createTestPglite>>;

    beforeEach(async () => {
      vi.stubEnv(
        "AGENT_NATIVE_WORKSPACE_APPS_JSON",
        JSON.stringify([
          {
            id: "account-expert",
            name: "Account Expert",
            path: "/account-expert/",
          },
        ]),
      );
      resetAppConfigForTests();
      database = await createTestPglite({ reuseEmptyBootstrap: true });
      await database.exec(`
        CREATE TABLE workspace_apps (
          id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, org_id TEXT,
          visibility TEXT NOT NULL, org_enabled BOOLEAN DEFAULT TRUE,
          name TEXT, description TEXT, path TEXT, created_at BIGINT, updated_at BIGINT
        );
        CREATE TABLE organizations (
          id TEXT PRIMARY KEY, identity_authority TEXT, identity_id TEXT
        );
        CREATE TABLE org_members (
          org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at BIGINT
        );
        INSERT INTO organizations (id) VALUES ('org-1');
        INSERT INTO org_members (org_id, email, role) VALUES
          ('org-1', 'member@example.com', 'member'),
          ('org-1', 'admin@example.com', 'admin');
      `);
      mocks.execute.mockImplementation((input) =>
        database.transaction((tx) => tx.execute(input)),
      );
    });

    afterEach(async () => {
      await database.close();
    });

    it("allows a member to register the configured app and a later admin to claim it", async () => {
      await expect(
        checkWorkspaceAppAccess("account-expert", {
          email: "member@example.com",
          orgId: "org-1",
        }),
      ).resolves.toBe(true);
      expect(
        (
          await database.query(
            "SELECT id, org_id, owner_email, visibility, name, path FROM workspace_apps",
          )
        ).rows,
      ).toEqual([
        {
          id: "account-expert",
          org_id: null,
          owner_email: "",
          visibility: "org",
          name: "Account Expert",
          path: "/account-expert/",
        },
      ]);

      await expect(
        checkWorkspaceAppAccess("account-expert", {
          email: "admin@example.com",
          orgId: "org-1",
        }),
      ).resolves.toBe(true);
      expect(
        (await database.query("SELECT org_id FROM workspace_apps")).rows,
      ).toEqual([{ org_id: "org-1" }]);
    });

    it.each([
      {
        name: "configured unclaimed app",
        appId: "account-expert",
        row: true,
        owner: "",
        visibility: "org",
        resourceOrg: null,
        email: "member@example.com",
        allowed: true,
      },
      {
        name: "non-configured missing app",
        appId: "unregistered",
        row: false,
        owner: "",
        visibility: "org",
        resourceOrg: null,
        email: "member@example.com",
        allowed: false,
      },
      {
        name: "non-configured unclaimed app",
        appId: "unregistered",
        row: true,
        owner: "",
        visibility: "org",
        resourceOrg: null,
        email: "member@example.com",
        allowed: false,
      },
      {
        name: "non-member with no row",
        appId: "account-expert",
        row: false,
        owner: "",
        visibility: "org",
        resourceOrg: null,
        email: "outsider@example.com",
        allowed: false,
      },
      {
        name: "non-member with an unclaimed row",
        appId: "account-expert",
        row: true,
        owner: "",
        visibility: "org",
        resourceOrg: null,
        email: "outsider@example.com",
        allowed: false,
      },
      {
        name: "private configured app",
        appId: "account-expert",
        row: true,
        owner: "",
        visibility: "private",
        resourceOrg: null,
        email: "member@example.com",
        allowed: false,
      },
      {
        name: "configured app with an owner",
        appId: "account-expert",
        row: true,
        owner: "owner@example.com",
        visibility: "org",
        resourceOrg: null,
        email: "member@example.com",
        allowed: false,
      },
      {
        name: "non-configured app owned by another org",
        appId: "unregistered",
        row: true,
        owner: "",
        visibility: "org",
        resourceOrg: "org-other",
        email: "member@example.com",
        allowed: false,
      },
    ])(
      "checks access for $name",
      async ({
        appId,
        row,
        owner,
        visibility,
        resourceOrg,
        email,
        allowed,
      }) => {
        if (row) {
          await database.query(
            "INSERT INTO workspace_apps (id, owner_email, visibility, org_id) VALUES (?, ?, ?, ?)",
            [appId, owner, visibility, resourceOrg],
          );
        }
        await expect(
          checkWorkspaceAppAccess(appId, { email, orgId: "org-1" }),
        ).resolves.toBe(allowed);
        expect(
          (await database.query("SELECT org_id FROM workspace_apps")).rows,
        ).toEqual(row ? [{ org_id: resourceOrg }] : []);
      },
    );
  });

  describe("checkWorkspaceAppAccessFromRows", () => {
    let database: Awaited<ReturnType<typeof createTestPglite>>;
    const appRows = async () =>
      (
        await database.query(
          "SELECT id, org_id, owner_email FROM workspace_apps ORDER BY id",
        )
      ).rows;
    const insertClips = (orgId: string | null) =>
      database.query(
        "INSERT INTO workspace_apps (id, owner_email, visibility, org_id) VALUES (?, ?, ?, ?)",
        ["clips", "", "org", orgId],
      );

    beforeEach(async () => {
      vi.stubEnv(
        "AGENT_NATIVE_WORKSPACE_APPS_JSON",
        JSON.stringify([{ id: "clips", name: "Clips", path: "/clips" }]),
      );
      resetAppConfigForTests();
      database = await createTestPglite({ reuseEmptyBootstrap: true });
      await database.exec(`
        CREATE TABLE workspace_apps (
          id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, org_id TEXT,
          visibility TEXT NOT NULL, org_enabled BOOLEAN DEFAULT TRUE,
          name TEXT, description TEXT, path TEXT, created_at BIGINT, updated_at BIGINT
        );
        CREATE TABLE organizations (
          id TEXT PRIMARY KEY, identity_authority TEXT, identity_id TEXT
        );
        CREATE TABLE org_members (
          org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at BIGINT
        );
        INSERT INTO organizations (id) VALUES ('org-first'), ('org-second');
        INSERT INTO org_members (org_id, email, role) VALUES
          ('org-first', 'first@example.com', 'member'),
          ('org-second', 'member@example.com', 'member'),
          ('org-second', 'admin@example.com', 'admin');
      `);
      mocks.execute.mockImplementation((input) =>
        database.transaction((tx) => tx.execute(input)),
      );
    });

    afterEach(async () => {
      await database.close();
    });

    it("admits another organization's member to a configured app the first organization owns", async () => {
      await insertClips("org-first");

      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "member@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(true);
      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "new@example.com",
          orgId: null,
        }),
      ).resolves.toBe(true);
      expect(await appRows()).toEqual([
        { id: "clips", org_id: "org-first", owner_email: "" },
      ]);
    });

    it("denies a caller who isn't a member of the organization they name", async () => {
      await insertClips("org-first");

      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "stranger@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(false);
    });

    it("decides from the rows without asking a hosted directory", async () => {
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://directory.example.test/dispatch",
      );
      resetAppConfigForTests();
      const fetchMock = vi.fn(
        async () => new Response("unexpected", { status: 500 }),
      );
      vi.stubGlobal("fetch", fetchMock);
      await insertClips("org-first");

      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "member@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("denies instead of registering an app that has no row", async () => {
      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "member@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(false);
      expect(await appRows()).toEqual([]);
    });

    it("denies an admin instead of claiming an unowned row for their organization", async () => {
      await insertClips(null);

      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "admin@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(false);
      expect(await appRows()).toEqual([
        { id: "clips", org_id: null, owner_email: "" },
      ]);
    });

    it("admits a member to an unowned configured row without claiming it", async () => {
      await insertClips(null);

      await expect(
        checkWorkspaceAppAccessFromRows("clips", {
          email: "member@example.com",
          orgId: "org-second",
        }),
      ).resolves.toBe(true);
      expect(await appRows()).toEqual([
        { id: "clips", org_id: null, owner_email: "" },
      ]);
    });
  });

  it("opens a registered configured workspace app for a member of another org", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "account-expert",
          name: "Account Expert",
          path: "/account-expert/",
        },
      ]),
    );
    resetAppConfigForTests();
    mocks.execute
      .mockResolvedValueOnce({
        rows: [
          {
            owner_email: "",
            org_id: "org-builder",
            visibility: "org",
            org_enabled: true,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    // A personal-org member can open a configured workspace app another org
    // claimed; app data stays scoped to the caller's org and user.
    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "member@example.com",
        orgId: "org-personal",
      }),
    ).resolves.toBe(true);
  });

  it("does not register an app missing from the workspace manifest", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([
        {
          id: "account-expert",
          name: "Account Expert",
          path: "/account-expert/",
        },
      ]),
    );
    resetAppConfigForTests();
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ role: "owner" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      isWorkspaceAppAccessAllowed("unregistered", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(mocks.execute).not.toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining("INSERT INTO workspace_apps"),
      }),
    );
  });

  it("uses the authoritative Dispatch registry when configured", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "dispatch.example.test");
    vi.stubEnv("APP_URL", "https://community.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "account-expert", isDispatch: false }]),
    );
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    // The second call for the same caller is answered by the registry read the
    // first call made, so the only other request is the ownerless-app claim.
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ id: "allowed-app" }, { id: "another-app" }]),
          { headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ allowed: false }), {
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("allowed-app", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);
    await expect(
      isWorkspaceAppAccessAllowed("private-app", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(false);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://dispatch.example.test/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          accept: "application/json",
          Authorization: expect.stringMatching(/^Bearer /),
          "x-vercel-protection-bypass": "test-vercel-bypass",
        }),
      }),
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "https://dispatch.example.test/_agent-native/actions/claim-workspace-app-organization",
    );
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ appId: "private-app" }),
      }),
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("signs user registry reads with the deployment secret when an org secret exists", async () => {
    vi.stubEnv("A2A_SECRET", "workspace-deployment-secret");
    vi.stubEnv("APP_URL", "https://dispatch.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async ({ sql }: { sql?: string }) => ({
      rows: sql?.includes("allowed_domain")
        ? [{ id: "org-1", allowed_domain: "example.test" }]
        : sql?.includes("a2a_secret")
          ? [{ a2a_secret: "dispatch-org-secret" }]
          : [],
    }));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "allowed-app" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("allowed-app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const token = authorization.slice("Bearer ".length);
    expect(
      mocks.execute.mock.calls.filter(([query]) =>
        query?.sql?.includes("SELECT a2a_secret"),
      ),
    ).toHaveLength(1);
    expect(
      verifyJwtWithSecret(token, "workspace-deployment-secret"),
    ).toMatchObject({
      sub: "member@example.com",
      org_domain: "example.test",
      aud: "https://dispatch.example.test",
    });
    expect(() => verifyJwtWithSecret(token, "dispatch-org-secret")).toThrow();
    await expect(verifyA2AToken(token)).resolves.toMatchObject({
      email: "member@example.com",
      orgDomain: "example.test",
      orgId: "org-1",
    });
  });

  it("fails closed when the organization secret matches the deployment secret", async () => {
    vi.stubEnv("A2A_SECRET", "test-shared-a2a-secret");
    vi.stubEnv("APP_URL", "https://dispatch.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async ({ sql }: { sql?: string }) => ({
      rows: sql?.includes("allowed_domain")
        ? [{ id: "org-1", allowed_domain: "example.test" }]
        : sql?.includes("a2a_secret")
          ? [{ a2a_secret: "test-shared-a2a-secret" }]
          : [],
    }));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await checkWorkspaceAppAccess("allowed-app", {
      email: "member@example.com",
      orgId: "org-1",
    });

    expect(outcome).toEqual({
      status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
      reason: "token-signing-failed",
      audience: "https://dispatch.example.test",
      detail:
        "Organization and deployment A2A secrets must differ for user identity.",
    });
    expect(JSON.stringify(outcome)).not.toContain("test-shared-a2a-secret");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the deployment secret when the active organization has no secret", async () => {
    vi.stubEnv("A2A_SECRET", "workspace-deployment-secret");
    vi.stubEnv("APP_URL", "https://dispatch.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async ({ sql }: { sql?: string }) => ({
      rows: sql?.includes("allowed_domain")
        ? [{ id: "org-without-secret", allowed_domain: "example.test" }]
        : sql?.includes("a2a_secret")
          ? [{ a2a_secret: null }]
          : [],
    }));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "allowed-app" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("allowed-app", {
        email: "member@example.com",
        orgId: "org-without-secret",
      }),
    ).resolves.toBe(true);

    const authorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const token = authorization.slice("Bearer ".length);
    expect(
      verifyJwtWithSecret(token, "workspace-deployment-secret"),
    ).toMatchObject({
      sub: "member@example.com",
      org_domain: "example.test",
      aud: "https://dispatch.example.test",
    });
    await expect(verifyA2AToken(token)).resolves.toMatchObject({
      email: "member@example.com",
      orgDomain: "example.test",
      orgId: "org-without-secret",
    });
  });

  it("uses a rotated organization secret after cache invalidation", async () => {
    vi.stubEnv("A2A_SECRET", "workspace-deployment-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    let orgSecret = "first-org-secret";
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : query?.sql?.includes("SELECT a2a_secret")
          ? [{ a2a_secret: orgSecret }]
          : [],
    }));
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify([{ id: "allowed-app" }]), {
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const check = () =>
      runWithRequestContext(
        {
          userEmail: "member@example.com",
          orgId: "org-1",
          a2aIdentityAssurance: "org-member",
        },
        () =>
          isWorkspaceAppAccessAllowed("allowed-app", {
            email: "member@example.com",
            orgId: "org-1",
          }),
      );

    await expect(check()).resolves.toBe(true);
    const firstAuthorization = fetchMock.mock.calls[0]?.[1]?.headers
      ?.Authorization as string;
    const firstToken = firstAuthorization.slice("Bearer ".length);
    expect(verifyJwtWithSecret(firstToken, "first-org-secret")).toMatchObject({
      org_domain: "example.test",
      aud: "https://dispatch.example.test",
    });

    orgSecret = "rotated-org-secret";
    invalidateMemberOrgCaches();

    await expect(check()).resolves.toBe(true);
    const secondAuthorization = fetchMock.mock.calls[1]?.[1]?.headers
      ?.Authorization as string;
    const secondToken = secondAuthorization.slice("Bearer ".length);
    expect(
      verifyJwtWithSecret(secondToken, "rotated-org-secret"),
    ).toMatchObject({
      org_domain: "example.test",
      aud: "https://dispatch.example.test",
    });
    expect(() =>
      verifyJwtWithSecret(firstToken, "rotated-org-secret"),
    ).toThrow();
    expect(
      mocks.execute.mock.calls.filter(([query]) =>
        query?.sql?.includes("SELECT a2a_secret"),
      ),
    ).toHaveLength(2);
  });

  it("omits the sender-local organization ID from registry auth tokens", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : query?.sql?.includes("SELECT a2a_secret")
          ? [{ a2a_secret: "test-org-a2a-secret" }]
          : [],
    }));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "sender-local-org",
      }),
    ).resolves.toBe(true);

    const authorization = (fetchMock.mock.calls[0]?.[1] as RequestInit)
      .headers as Record<string, string>;
    const token = authorization.Authorization.replace(/^Bearer /, "");
    const claims = JSON.parse(
      Buffer.from(token.split(".")[1]!, "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    expect(claims).toMatchObject({
      sub: "member@example.com",
      org_domain: "example.test",
      aud: "https://dispatch.example.test",
      jti: expect.any(String),
    });
    expect(claims).not.toHaveProperty("org_id");
  });

  it("preserves org-member assurance when signing for the hosted workspace registry", async () => {
    vi.stubEnv("A2A_SECRET", "deployment-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://delegation-registry.example.test",
    );
    mocks.execute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ allowed_domain: "example.test" }] })
      .mockResolvedValueOnce({ rows: [{ a2a_secret: "sender-org-secret" }] });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runWithRequestContext(
        {
          userEmail: "member@example.com",
          orgId: "delegated-org",
          a2aIdentityAssurance: "org-member",
        },
        () =>
          isWorkspaceAppAccessAllowed("analytics", {
            email: "member@example.com",
            orgId: "delegated-org",
          }),
      ),
    ).resolves.toBe(true);

    const authorization = (fetchMock.mock.calls[0]?.[1] as RequestInit)
      .headers as Record<string, string>;
    const token = authorization.Authorization.replace(/^Bearer /, "");
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode("sender-org-secret"),
      { audience: "https://delegation-registry.example.test" },
    );
    expect(payload).toMatchObject({
      typ: "agent-native-org-member-delegation",
      sub: "member@example.com",
      org_domain: "example.test",
      aud: "https://delegation-registry.example.test",
      jti: expect.any(String),
    });
    await expect(
      jwtVerify(token, new TextEncoder().encode("deployment-secret")),
    ).rejects.toThrow();
  });

  it("names the org by id in the registry token when the active org has no domain", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockResolvedValue({ rows: [] });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "shared-org",
      }),
    ).resolves.toBe(true);

    const authorization = (fetchMock.mock.calls[0]?.[1] as RequestInit)
      .headers as Record<string, string>;
    const claims = JSON.parse(
      Buffer.from(
        authorization.Authorization.replace(/^Bearer /, "").split(".")[1] ?? "",
        "base64url",
      ).toString("utf8"),
    ) as Record<string, unknown>;
    expect(claims).toMatchObject({
      sub: "member@example.com",
      org_id: "shared-org",
    });
    expect(claims).not.toHaveProperty("org_domain");
  });

  it("still refuses a delegated member when the active org has no domain", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockResolvedValue({ rows: [] });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runWithRequestContext(
        {
          userEmail: "member@example.com",
          orgId: "shared-org",
          a2aIdentityAssurance: "org-member",
        },
        () =>
          checkWorkspaceAppAccess("analytics", {
            email: "member@example.com",
            orgId: "shared-org",
          }),
      ),
    ).resolves.toMatchObject({
      status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
      reason: "org-domain-missing",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves a same-origin Dispatch registry mounted below the app path", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("APP_URL", "https://community.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "account-expert", isDispatch: false }]),
    );
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://community.example.test/dispatch",
    );
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://community.example.test");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "account-expert" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://community.example.test/dispatch/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("preserves an explicit root Dispatch registry for a mounted app", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("APP_URL", "https://community.example.test/account-expert");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "account-expert", isDispatch: false }]),
    );
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://community.example.test",
    );
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://community.example.test");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "account-expert" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://community.example.test/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("uses the local ACL when a workspace has no Dispatch registry", async () => {
    vi.stubEnv("APP_URL", "https://community.example.test");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "account-expert", isDispatch: false }]),
    );
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://community.example.test");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "account-expert");
    resetAppConfigForTests();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mocks.execute.mockResolvedValueOnce({
      rows: [
        {
          owner_email: "owner@example.com",
          org_id: "org-1",
          visibility: "private",
        },
      ],
    });

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.execute).toHaveBeenCalledOnce();
  });

  it("uses the local ACL when a mounted app has only a generated root gateway", async () => {
    vi.stubEnv("APP_URL", "https://community.example.test/account-expert");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "account-expert");
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "account-expert", isDispatch: false }]),
    );
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://community.example.test");
    resetAppConfigForTests();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mocks.execute.mockResolvedValueOnce({
      rows: [
        {
          owner_email: "owner@example.com",
          org_id: "org-1",
          visibility: "private",
        },
      ],
    });

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.execute).toHaveBeenCalledOnce();
  });

  it("rejects an invalid workspace manifest instead of guessing its directory", async () => {
    vi.stubEnv("APP_URL", "https://community.example.test");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "{ invalid json");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://community.example.test");
    resetAppConfigForTests();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).rejects.toThrow(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON must contain valid JSON.",
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("uses an explicit Dispatch directory when the workspace manifest is invalid", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("APP_URL", "https://community.example.test/account-expert");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APPS_JSON", "{ invalid json");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://community.example.test",
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "account-expert" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://community.example.test/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("rejects whitespace-only workspace app ids", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify([{ id: "   " }]),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("account-expert", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).rejects.toThrow(
      "AGENT_NATIVE_WORKSPACE_APPS_JSON must contain apps with non-empty string ids.",
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("uses Dispatch's mount path for a local gateway fallback", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv("AGENT_NATIVE_ORG_DIRECTORY_URL", "");
    vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics" }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "http://127.0.0.1:8080/dispatch/_agent-native/actions/list-workspace-apps?includeAgentCards=false&audience=all",
    );
  });

  it("shares pending registry lists across apps and rechecks after invalidation", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    const pendingResponses: Array<(response: Response) => void> = [];
    const responseFor = (apps: Array<{ id: string; orgEnabled?: boolean }>) =>
      new Response(JSON.stringify(apps), {
        headers: { "content-type": "application/json" },
      });
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          pendingResponses.push(resolve);
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const concurrent = Array.from({ length: 20 }, () =>
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: null,
      }),
    );
    const otherApp = isWorkspaceAppAccessAllowed("content", {
      email: "member@example.com",
      orgId: null,
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const otherUser = isWorkspaceAppAccessAllowed("analytics", {
      email: "another@example.com",
      orgId: null,
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    pendingResponses[0]?.(
      responseFor([{ id: "analytics" }, { id: "content", orgEnabled: false }]),
    );
    pendingResponses[1]?.(responseFor([{ id: "analytics" }]));

    await expect(
      Promise.all([...concurrent, otherApp, otherUser]),
    ).resolves.toEqual([...Array(20).fill(true), false, true]);

    // A settled registry answers this caller until it is invalidated.
    fetchMock.mockImplementation(() =>
      Promise.resolve(responseFor([{ id: "analytics", orgEnabled: false }])),
    );
    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    invalidateMemberOrgCaches();
    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("isolates pending registry lists by user, org, and signing credential", async () => {
    vi.stubEnv("A2A_SECRET", "first-test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : [],
    }));
    const pendingResponses: Array<(response: Response) => void> = [];
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          pendingResponses.push(resolve);
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const call = (email: string, orgId: string | null) =>
      isWorkspaceAppAccessAllowed("analytics", { email, orgId });

    const primary = call("member@example.com", null);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const otherUser = call("another@example.com", null);
    const otherOrg = call("member@example.com", "org-1");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3), {
      timeout: 5_000,
    });

    vi.stubEnv("A2A_SECRET", "second-test-a2a-secret");
    const otherCredential = call("member@example.com", null);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4), {
      timeout: 5_000,
    });

    pendingResponses.forEach((resolve) =>
      resolve(
        new Response(JSON.stringify([{ id: "analytics" }]), {
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(
      Promise.all([primary, otherUser, otherOrg, otherCredential]),
    ).resolves.toEqual([true, true, true, true]);
  });

  it("isolates registry cache entries by identity assurance", async () => {
    vi.stubEnv("A2A_SECRET", "deployment-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : query?.sql?.includes("SELECT a2a_secret")
          ? [{ a2a_secret: "sender-org-secret" }]
          : [],
    }));
    const pendingResponses: Array<(response: Response) => void> = [];
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          pendingResponses.push(resolve);
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const call = (assurance: "user" | "org-member") =>
      runWithRequestContext(
        {
          userEmail: "member@example.com",
          orgId: "org-1",
          a2aIdentityAssurance: assurance,
        },
        () =>
          isWorkspaceAppAccessAllowed("analytics", {
            email: "member@example.com",
            orgId: "org-1",
          }),
      );

    const user = call("user");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const delegatedMember = call("org-member");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), {
      timeout: 5_000,
    });

    pendingResponses.forEach((resolve) =>
      resolve(
        new Response(JSON.stringify([{ id: "analytics" }]), {
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(Promise.all([user, delegatedMember])).resolves.toEqual([
      true,
      true,
    ]);
    expect(fetchMock.mock.calls[0]?.[1]).not.toEqual(
      fetchMock.mock.calls[1]?.[1],
    );
  });

  it("returns unavailable when the hosted registry list times out", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    let resolveFetchStarted!: () => void;
    const fetchStarted = new Promise<void>((resolve) => {
      resolveFetchStarted = resolve;
    });
    const fetchMock = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
          resolveFetchStarted();
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();

    try {
      const access = checkWorkspaceAppAccess("analytics", {
        email: "member@example.com",
        orgId: null,
      });
      await fetchStarted;
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(access).resolves.toMatchObject({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "registry-timeout",
        audience: "https://dispatch.example.test",
      });
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks Dispatch to claim a fresh hosted app", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : [],
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ allowed: true }), {
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: "fresh-app" }]), {
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("fresh-app", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "https://dispatch.example.test/_agent-native/actions/claim-workspace-app-organization",
    );
  });

  it("denies a disabled app reported by the authoritative hosted registry", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    mocks.execute.mockImplementation(async (query: any) => ({
      rows: query?.sql?.includes("SELECT allowed_domain")
        ? [{ allowed_domain: "example.test" }]
        : [],
    }));
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "analytics", orgEnabled: false }]), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("honors a local organization disable before hosted registry access", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    resetAppConfigForTests();
    mocks.execute.mockResolvedValueOnce({ rows: [{ org_enabled: false }] });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      isWorkspaceAppAccessAllowed("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("unavailable outcome names its cause", () => {
    beforeEach(() => {
      invalidateMemberOrgCaches();
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
      invalidateMemberOrgCaches();
    });

    function stubDirectory(origin: string) {
      vi.stubEnv("A2A_SECRET", "test-a2a-secret");
      vi.stubEnv("AGENT_NATIVE_ORG_DIRECTORY_URL", origin);
    }

    it("reports a missing deploy secret without calling the registry", async () => {
      vi.stubEnv("A2A_SECRET", "");
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://no-secret.example.test/dispatch",
      );
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        checkWorkspaceAppAccess("analytics", CALLER),
      ).resolves.toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "a2a-secret-missing",
        audience: "https://no-secret.example.test/dispatch",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("does not use an organization secret as a user identity when the deploy secret is missing", async () => {
      vi.stubEnv("A2A_SECRET", "");
      vi.stubEnv(
        "AGENT_NATIVE_ORG_DIRECTORY_URL",
        "https://org-secret-only.example.test/dispatch",
      );
      mocks.execute.mockImplementation(async ({ sql }: { sql?: string }) => ({
        rows: sql?.includes("allowed_domain")
          ? [{ allowed_domain: "example.test" }]
          : sql?.includes("a2a_secret")
            ? [{ a2a_secret: "org-only-secret" }]
            : [],
      }));
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        checkWorkspaceAppAccess("analytics", {
          email: "member@example.com",
          orgId: "org-secret-only",
        }),
      ).resolves.toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "a2a-secret-missing",
        audience: "https://org-secret-only.example.test/dispatch",
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(
        mocks.execute.mock.calls.some(([query]) =>
          query?.sql?.includes("a2a_secret"),
        ),
      ).toBe(false);
    });

    it("reports an organization domain lookup failure without calling the registry", async () => {
      stubDirectory("https://domain-lookup.example.test/dispatch");
      mocks.execute.mockRejectedValue(
        new Error("organization store unavailable"),
      );
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        checkWorkspaceAppAccess("analytics", {
          email: "member@example.com",
          orgId: "org-domain-lookup-failure",
        }),
      ).resolves.toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "org-domain-lookup-failed",
        audience: "https://domain-lookup.example.test/dispatch",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each(["user", "org-member"] as const)(
      "reports an organization secret lookup failure for %s identity without calling the registry",
      async (identity) => {
        stubDirectory("https://secret-lookup.example.test/dispatch");
        mocks.execute.mockImplementation(async ({ sql }: { sql?: string }) => {
          if (sql?.includes("SELECT allowed_domain")) {
            return { rows: [{ allowed_domain: "example.test" }] };
          }
          if (sql?.includes("SELECT a2a_secret")) {
            throw new Error("org secret store unavailable");
          }
          throw new Error(`Unexpected org query: ${sql}`);
        });
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        const check = () =>
          checkWorkspaceAppAccess("analytics", {
            email: "member@example.com",
            orgId: "org-secret-lookup-failure",
          });
        const outcome =
          identity === "org-member"
            ? runWithRequestContext(
                {
                  userEmail: "member@example.com",
                  orgId: "org-secret-lookup-failure",
                  a2aIdentityAssurance: "org-member",
                },
                check,
              )
            : check();

        await expect(outcome).resolves.toEqual({
          status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
          reason: "org-a2a-secret-lookup-failed",
          audience: "https://secret-lookup.example.test/dispatch",
        });
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );

    it("reports the registry status, audience, and refusal text when Dispatch refuses the token", async () => {
      stubDirectory("https://refused.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          }),
        ),
      );

      await expect(
        checkWorkspaceAppAccess("analytics", CALLER),
      ).resolves.toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "registry-http-error",
        upstreamStatus: 401,
        audience: "https://refused.example.test/dispatch",
        detail: "Unauthorized",
      });
    });

    it("keeps the status when the registry error body is not JSON", async () => {
      stubDirectory("https://html-error.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response("<html>Bad gateway</html>", {
            status: 502,
            headers: { "content-type": "text/html" },
          }),
        ),
      );

      await expect(
        checkWorkspaceAppAccess("analytics", CALLER),
      ).resolves.toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "registry-http-error",
        upstreamStatus: 502,
        audience: "https://html-error.example.test/dispatch",
      });
    });

    it("reports a registry reply that is not a list of apps", async () => {
      stubDirectory("https://malformed.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ apps: "none" }), {
            headers: { "content-type": "application/json" },
          }),
        ),
      );

      await expect(
        checkWorkspaceAppAccess("analytics", CALLER),
      ).resolves.toMatchObject({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "registry-malformed-response",
        upstreamStatus: 200,
      });
    });

    it("names the error class and code of a network failure without echoing its message", async () => {
      stubDirectory("https://unreachable.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(
          Object.assign(new TypeError("fetch failed: db.internal:5432"), {
            cause: { code: "ECONNREFUSED" },
          }),
        ),
      );

      const outcome = await checkWorkspaceAppAccess("analytics", CALLER);

      expect(outcome).toEqual({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "registry-fetch-failed",
        audience: "https://unreachable.example.test/dispatch",
        detail: "TypeError:ECONNREFUSED",
      });
      expect(JSON.stringify(outcome)).not.toContain("db.internal");
    });

    it("reports a refused claim with the claim status", async () => {
      stubDirectory("https://claim.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            new Response(JSON.stringify([{ id: "other-app" }]), {
              headers: { "content-type": "application/json" },
            }),
          )
          .mockResolvedValueOnce(
            new Response(JSON.stringify({ error: "Unauthorized" }), {
              status: 401,
              headers: { "content-type": "application/json" },
            }),
          ),
      );

      await expect(
        checkWorkspaceAppAccess("analytics", CALLER),
      ).resolves.toMatchObject({
        status: WORKSPACE_APP_ACCESS_UNAVAILABLE,
        reason: "claim-http-error",
        upstreamStatus: 401,
        detail: "Unauthorized",
      });
    });

    it("keeps the legacy contract: isWorkspaceAppAccessAllowed still answers with the bare sentinel", async () => {
      stubDirectory("https://legacy.example.test/dispatch");
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          }),
        ),
      );

      await expect(
        isWorkspaceAppAccessAllowed("analytics", CALLER),
      ).resolves.toBe(WORKSPACE_APP_ACCESS_UNAVAILABLE);
    });

    it("logs one cause once per instance even when the upstream detail changes every request", async () => {
      stubDirectory("https://repeat.example.test/dispatch");
      let requestNumber = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn().mockImplementation(
          async () =>
            new Response(
              JSON.stringify({ error: `Unauthorized req-${++requestNumber}` }),
              {
                status: 401,
                headers: { "content-type": "application/json" },
              },
            ),
        ),
      );

      await checkWorkspaceAppAccess("analytics", CALLER);
      await checkWorkspaceAppAccess("analytics", CALLER);
      await checkWorkspaceAppAccess("analytics", CALLER);

      const reports = vi
        .mocked(console.error)
        .mock.calls.filter(
          ([message, detail]) =>
            message === "[workspace-app-access] unavailable" &&
            (detail as { audience?: string }).audience ===
              "https://repeat.example.test/dispatch",
        );
      expect(reports).toHaveLength(1);
      expect(reports[0]?.[1]).toMatchObject({
        reason: "registry-http-error",
        upstreamStatus: 401,
      });
    });
  });
});

describe("unbuiltWorkspaceAppIds", () => {
  const configured = [
    { id: "mail-app" },
    { id: "brain-app" },
    { id: "dispatch" },
  ];

  it("names org rows for apps this deployment does not build", () => {
    // A hosted workspace kept offering a removed app (a 404) in the switcher long after the app
    // was removed, because the org row outlived the build.
    expect(
      unbuiltWorkspaceAppIds(
        ["mail-app", "slides-app", "brain-app", "old-crm"],
        configured,
      ),
    ).toEqual(["slides-app", "old-crm"]);
  });

  it("keeps every configured app, row or no row", () => {
    expect(
      unbuiltWorkspaceAppIds(["mail-app", "brain-app", "dispatch"], configured),
    ).toEqual([]);
    // No row at all for dispatch: still nothing to hide.
    expect(unbuiltWorkspaceAppIds([], configured)).toEqual([]);
  });

  it("filters nothing without a configured catalog, so single-app deployments are untouched", () => {
    expect(unbuiltWorkspaceAppIds(["anything"], [])).toEqual([]);
  });
});

describe("org app entitlements and manifest defaults", () => {
  beforeEach(() => {
    __resetProcessMemberOrgCacheForTests();
    clearRegisteredAppPermissionsForTests();
    mocks.passthroughEntitlements = true;
    mocks.checkAuthz.mockReset();
    mocks.batchCheckAuthz.mockReset();
    mocks.checkAuthz.mockResolvedValue({ allowed: false });
    mocks.batchCheckAuthz.mockResolvedValue([]);
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { ok: true },
    );
  });

  afterEach(() => {
    mocks.passthroughEntitlements = false;
    clearRegisteredAppPermissionsForTests();
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    __resetProcessMemberOrgCacheForTests();
    vi.unstubAllGlobals();
    mocks.execute.mockReset();
    mocks.checkAuthz.mockReset();
    mocks.batchCheckAuthz.mockReset();
  });

  function mockDbForEntitlements(handlers: {
    entitlement?: Record<string, unknown> | null;
    member?: Record<string, unknown> | null;
    app?: Record<string, unknown> | null;
    hasAppRole?: boolean;
    entitlementError?: Error;
    appRoleError?: Error;
  }) {
    mocks.execute.mockImplementation(
      (input: string | { sql: string; args?: unknown[] }) => {
        const sql = typeof input === "string" ? input : input.sql;
        if (sql.includes("FROM org_app_entitlements")) {
          if (handlers.entitlementError) {
            return Promise.reject(handlers.entitlementError);
          }
          return Promise.resolve({
            rows: handlers.entitlement ? [handlers.entitlement] : [],
          });
        }
        if (sql.includes("FROM org_members")) {
          return Promise.resolve({
            rows: handlers.member ? [handlers.member] : [],
          });
        }
        if (sql.includes("FROM workspace_apps")) {
          return Promise.resolve({
            rows: handlers.app ? [handlers.app] : [],
          });
        }
        if (sql.includes("FROM app_member_roles")) {
          if (handlers.appRoleError) {
            return Promise.reject(handlers.appRoleError);
          }
          return Promise.resolve({
            rows: handlers.hasAppRole ? [{ "1": 1 }] : [],
          });
        }
        return Promise.resolve({ rows: [] });
      },
    );
  }

  it("denies members and admins when entitlement status is disabled", async () => {
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "disabled",
        access_mode: "all",
      },
      member: { role: "admin", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "admin@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);
  });

  it("allows active members and denies non-members when entitlement access_mode is all", async () => {
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "all",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);

    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "all",
      },
      member: null,
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "outsider@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);
  });

  it("allows owner and org admin on restricted entitlements and denies unassigned members", async () => {
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "owner@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);

    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "admin", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "admin@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
  });

  it("checks explicit relations via batchCheckAuthz for restricted all-members manifests", async () => {
    defineAppPermissions({
      appId: "wiki_ent",
      label: "Wiki",
      defaultOrgAccess: "all-members",
      roles: { editor: { label: "Editor" } },
    });
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    mocks.batchCheckAuthz.mockResolvedValueOnce([
      { allowed: false },
      { allowed: false },
    ]);
    expect(
      await checkWorkspaceAppAccessFromRows("wiki_ent", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);
    expect(mocks.batchCheckAuthz).toHaveBeenCalledTimes(1);

    mocks.batchCheckAuthz.mockResolvedValueOnce([
      { allowed: false },
      { allowed: true },
    ]);
    expect(
      await checkWorkspaceAppAccessFromRows("wiki_ent", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
  });

  it("falls back to app_member_roles for restricted legacy apps without manifests", async () => {
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "member", federation_removal_pending_at: null },
      hasAppRole: true,
    });
    expect(
      await checkWorkspaceAppAccessFromRows("legacy_no_manifest", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
    const appRoleQueries = () =>
      mocks.execute.mock.calls.filter(([input]) =>
        (typeof input === "string" ? input : input.sql).includes(
          "FROM app_member_roles",
        ),
      ).length;
    expect(appRoleQueries()).toBe(1);
    expect(
      await checkWorkspaceAppAccessFromRows("legacy_no_manifest", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
    expect(appRoleQueries()).toBe(1);

    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "member", federation_removal_pending_at: null },
      hasAppRole: false,
    });
    expect(
      await checkWorkspaceAppAccessFromRows("legacy_no_manifest", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);
  });

  it("enforces admins-only manifest defaults when entitlement row is missing", async () => {
    defineAppPermissions({
      appId: "secure_app",
      label: "Secure",
      roles: { operator: { label: "Operator" } },
    });

    // Disabled workspace_apps row denies even admin.
    mockDbForEntitlements({
      entitlement: null,
      member: { role: "admin", federation_removal_pending_at: null },
      app: { org_id: "org-1", org_enabled: false, visibility: "private" },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("secure_app", {
        email: "admin@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);

    // Non-member denied.
    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: null,
      member: null,
      app: null,
    });
    expect(
      await checkWorkspaceAppAccessFromRows("secure_app", {
        email: "outsider@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);

    // Active admin allowed.
    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: null,
      member: { role: "admin", federation_removal_pending_at: null },
      app: null,
    });
    expect(
      await checkWorkspaceAppAccessFromRows("secure_app", {
        email: "admin@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);

    // Unassigned member denied, granted member allowed via checkAuthz.
    __resetProcessMemberOrgCacheForTests();
    mockDbForEntitlements({
      entitlement: null,
      member: { role: "member", federation_removal_pending_at: null },
      app: null,
    });
    mocks.checkAuthz.mockResolvedValueOnce({ allowed: false });
    expect(
      await checkWorkspaceAppAccessFromRows("secure_app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);

    mocks.checkAuthz.mockResolvedValueOnce({ allowed: true });
    expect(
      await checkWorkspaceAppAccessFromRows("secure_app", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
  });

  it("overrides a hosted directory allow when an explicit org entitlement denies access", async () => {
    vi.stubEnv("A2A_SECRET", "test-a2a-secret");
    vi.stubEnv(
      "AGENT_NATIVE_ORG_DIRECTORY_URL",
      "https://dispatch.example.test",
    );
    resetAppConfigForTests();
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify([{ id: "analytics", orgEnabled: true }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const mockWithDomain = (handlers: {
      entitlement?: Record<string, unknown> | null;
      member?: Record<string, unknown> | null;
    }) => {
      mocks.execute.mockImplementation(
        (input: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof input === "string" ? input : input.sql;
          if (sql.includes("SELECT allowed_domain")) {
            return Promise.resolve({
              rows: [{ allowed_domain: "example.test" }],
            });
          }
          if (sql.includes("FROM org_app_entitlements")) {
            return Promise.resolve({
              rows: handlers.entitlement ? [handlers.entitlement] : [],
            });
          }
          if (sql.includes("FROM org_members")) {
            return Promise.resolve({
              rows: handlers.member ? [handlers.member] : [],
            });
          }
          return Promise.resolve({ rows: [] });
        },
      );
    };

    mockWithDomain({
      entitlement: {
        owner_email: "owner@example.com",
        status: "disabled",
        access_mode: "all",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccess("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    __resetProcessMemberOrgCacheForTests();
    mockWithDomain({
      entitlement: {
        owner_email: "owner@example.com",
        status: "active",
        access_mode: "restricted",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccess("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(false);

    __resetProcessMemberOrgCacheForTests();
    mockWithDomain({
      entitlement: null,
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccess("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
  });

  it("treats missing org_app_entitlements table (42P01) as no entitlement row", async () => {
    const missingTable = Object.assign(
      new Error('relation "org_app_entitlements" does not exist'),
      { code: "42P01" },
    );
    mockDbForEntitlements({
      entitlementError: missingTable,
      app: {
        org_id: "org-1",
        owner_email: "owner@example.com",
        org_enabled: true,
        visibility: "org",
      },
      member: { role: "member", federation_removal_pending_at: null },
    });
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).toBe(true);
  });
});
