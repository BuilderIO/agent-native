import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";
import { __resetStoreLedgerSnapshotForTests } from "../../db/store-registry.js";
import { invalidateMemberOrgCaches } from "../../org/request-org-cache.js";
import {
  clearRegisteredAppPermissionsForTests,
  defineAppPermissions,
} from "../manifest.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

function makeExec() {
  const exec = {
    execute: vi.fn(
      async (input: string | { sql: string; args?: unknown[] }) => {
        if (typeof input === "string") {
          await pglite.exec(input);
          return { rows: [], rowsAffected: 0 };
        }
        const stmt = await pglite.prepare(input.sql);
        const args = input.args ?? [];
        if (/^\s*select/i.test(input.sql)) {
          return { rows: await stmt.all(...args), rowsAffected: 0 };
        }
        const info = await stmt.run(...args);
        return { rows: [], rowsAffected: info.changes };
      },
    ),
    transaction: async <T>(fn: (tx: typeof exec) => Promise<T>): Promise<T> =>
      fn(exec),
  };
  return exec;
}

let rawClient = makeExec();

vi.mock("../../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../db/client.js")>()),
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

const { ensureAuthorizationTables } = await import("../store.js");
const { invalidateAuthzCache } = await import("../postgres-provider.js");
const { syncOrgMemberTuple, syncGroupMembers } = await import("../sync.js");
const { applyInvitationAppRoles } = await import("../../org/app-roles.js");
const { checkWorkspaceAppAccessFromRows } =
  await import("../../org/workspace-app-access.js");
const { default: listOrgPermissions } =
  await import("./list-org-permissions.js");
const { default: grantOrgPermission } =
  await import("./grant-org-permission.js");
const { default: revokeOrgPermission } =
  await import("./revoke-org-permission.js");
const { default: setWorkspaceAppAccess } =
  await import("../../org/actions/set-workspace-app-access.js");
const { default: listWorkspaceAppAccess } =
  await import("../../org/actions/list-workspace-app-access.js");
const { default: explainAccess } =
  await import("../../org/actions/explain-access.js");

const formsManifest = {
  appId: "forms",
  label: "Forms",
  roles: {
    editor: { label: "Editor", implies: ["reviewer"] },
    reviewer: { label: "Reviewer" },
  },
  permissions: {
    "forms.edit": { roles: ["editor"], label: "Edit forms" },
    "forms.review": { roles: ["reviewer"], label: "Review responses" },
  },
  legacyRoleAliases: {
    writer: "editor",
  },
};

const strictManifest = {
  appId: "vault_admin",
  label: "Vault Admin",
  allowOrgAdmins: false,
  roles: {
    operator: { label: "Operator" },
  },
  permissions: {
    "vault.manage": { roles: ["operator"], label: "Manage vault" },
  },
};

describe("org permissions actions & safe defaults", () => {
  beforeEach(async () => {
    pglite = await createTestPglite({ reuseEmptyBootstrap: true });
    rawClient = makeExec();
    __resetStoreLedgerSnapshotForTests();
    clearRegisteredAppPermissionsForTests();
    invalidateAuthzCache();
    invalidateMemberOrgCaches();
    await ensureAuthorizationTables();

    defineAppPermissions(formsManifest);
    defineAppPermissions(strictManifest);

    await pglite.exec(`
      INSERT INTO organizations (id, name, created_by, created_at) VALUES
        ('org-a', 'Org A', 'admin@a.com', 1),
        ('org-b', 'Org B', 'admin@b.com', 1);
      INSERT INTO org_members (id, org_id, email, role, joined_at, federation_removal_pending_at) VALUES
        ('m1', 'org-a', 'admin@a.com', 'admin', 1, NULL),
        ('m2', 'org-a', 'alice@a.com', 'member', 1, NULL),
        ('m3', 'org-a', 'bob@a.com', 'member', 1, NULL),
        ('m4', 'org-b', 'admin@b.com', 'admin', 1, NULL),
        ('m5', 'org-b', 'carol@b.com', 'member', 1, NULL);
      INSERT INTO workspace_user_groups (id, org_id, name, member_emails_json, created_by_email, created_at, updated_at) VALUES
        ('g-ops', 'org-a', 'Operations', '["alice@a.com"]', 'admin@a.com', 1, 1);
      INSERT INTO workspace_apps (id, org_id, owner_email, org_enabled, visibility, name, path, created_at, updated_at) VALUES
        ('forms', 'org-a', 'admin@a.com', TRUE, 'private', 'Forms', '/forms', 1, 1);
    `);
    await syncOrgMemberTuple("org-a", "admin@a.com", "admin");
    await syncOrgMemberTuple("org-a", "alice@a.com", "member");
    await syncOrgMemberTuple("org-a", "bob@a.com", "member");
    await syncGroupMembers("org-a", "g-ops", ["alice@a.com"]);
  });

  afterEach(async () => {
    await pglite.close();
    vi.clearAllMocks();
  });

  it("defaults new manifest apps to restricted and lets Org B manage an app claimed by Org A", async () => {
    const listedB = await listWorkspaceAppAccess.run(
      {},
      { caller: "frontend", userEmail: "admin@b.com", orgId: "org-b" },
    );
    expect(listedB.apps.find((a) => a.id === "forms")?.mode).toBe("restricted");

    // Org B can configure forms without "Workspace app not found."
    await expect(
      setWorkspaceAppAccess.run(
        { appId: "forms", mode: "all" },
        { caller: "frontend", userEmail: "admin@b.com", orgId: "org-b" },
      ),
    ).resolves.toEqual({ appId: "forms", mode: "all" });

    // Org A remains restricted while Org B is open to all members.
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "carol@b.com",
        orgId: "org-b",
      }),
    ).toBe(true);
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "bob@a.com",
        orgId: "org-a",
      }),
    ).toBe(false);

    // Org B disabling forms blocks carol immediately.
    await setWorkspaceAppAccess.run(
      { appId: "forms", mode: "disabled" },
      { caller: "frontend", userEmail: "admin@b.com", orgId: "org-b" },
    );
    expect(
      await checkWorkspaceAppAccessFromRows("forms", {
        email: "carol@b.com",
        orgId: "org-b",
      }),
    ).toBe(false);
  });

  it("grants and revokes bindings for user, group, org, and service principal, and scopes list-org-permissions", async () => {
    const adminCtx = {
      caller: "frontend" as const,
      userEmail: "admin@a.com",
      orgId: "org-a",
    };
    const bobCtx = {
      caller: "frontend" as const,
      userEmail: "bob@a.com",
      orgId: "org-a",
    };

    // Grant group editor access to forms.
    const gRes = await grantOrgPermission.run(
      {
        appId: "forms",
        role: "writer", // resolves via legacyRoleAliases -> editor
        principalType: "group",
        principalId: "g-ops",
      },
      adminCtx,
    );
    expect(gRes).toMatchObject({
      appId: "forms",
      role: "editor",
      principalType: "group",
      principalId: "g-ops",
      affectedMemberCount: 1,
      added: true,
    });

    // Alice (in g-ops) can edit & review; Bob cannot.
    const aliceList = await listOrgPermissions.run(
      {},
      { caller: "frontend", userEmail: "alice@a.com", orgId: "org-a" },
    );
    expect(aliceList.isAdmin).toBe(false);
    expect(aliceList.bindings).toEqual([]);
    expect(aliceList.caller.capabilitiesByApp.forms).toEqual({
      canAccess: true,
      roles: ["editor", "reviewer"],
      permissions: ["forms.edit", "forms.review"],
    });

    const bobExplain = await explainAccess.run(
      { appId: "forms", permission: "forms.edit" },
      bobCtx,
    );
    expect(bobExplain).toMatchObject({
      allowed: false,
      denialCode: "app_entitlement",
      approver: "org_admin",
    });

    // Grant All org members reviewer role; Bob gains review but not edit.
    await grantOrgPermission.run(
      {
        appId: "forms",
        role: "reviewer",
        principalType: "org",
        principalId: "org-a",
      },
      adminCtx,
    );
    // Grant service principal editor.
    await grantOrgPermission.run(
      {
        appId: "forms",
        role: "editor",
        principalType: "service_principal",
        principalId: "nightly",
      },
      adminCtx,
    );

    const adminList = await listOrgPermissions.run({}, adminCtx);
    expect(adminList.isAdmin).toBe(true);
    expect(adminList.bindings).toHaveLength(3);

    // Revoke org-wide reviewer grant.
    const revoked = await revokeOrgPermission.run(
      {
        appId: "forms",
        role: "reviewer",
        principalType: "org",
        principalId: "org-a",
      },
      adminCtx,
    );
    expect(revoked.removed).toBe(true);

    // Self-lockout guard on allowOrgAdmins: false app.
    await grantOrgPermission.run(
      {
        appId: "vault_admin",
        role: "operator",
        principalType: "user",
        principalId: "admin@a.com",
      },
      adminCtx,
    );
    await expect(
      revokeOrgPermission.run(
        {
          appId: "vault_admin",
          role: "operator",
          principalType: "user",
          principalId: "admin@a.com",
        },
        adminCtx,
      ),
    ).rejects.toThrow("no other member holds it");
  });

  it("accepts commenter in explain-access and resolves legacyRoleAliases on invitation accept", async () => {
    const res = await explainAccess.run(
      { appId: "forms", resourceLevel: "commenter" },
      { caller: "frontend", userEmail: "admin@a.com", orgId: "org-a" },
    );
    expect(res).toMatchObject({ allowed: true, appId: "forms" });

    await applyInvitationAppRoles({
      appRolesJson: JSON.stringify({ forms: ["writer"] }),
      orgId: "org-a",
      email: "bob@a.com",
      updatedBy: "admin@a.com",
    });
    const bobList = await listOrgPermissions.run(
      {},
      { caller: "frontend", userEmail: "bob@a.com", orgId: "org-a" },
    );
    expect(bobList.caller.capabilitiesByApp.forms.roles).toEqual([
      "editor",
      "reviewer",
    ]);
  });

  it("preserves existing entitlement state on grant, enforces missing admins-only default, and restricts legacy apps to user grants", async () => {
    const { defineAppRoles } = await import("../../org/app-roles.js");
    const adminCtx = {
      caller: "frontend" as const,
      userEmail: "admin@a.com",
      orgId: "org-a",
    };

    // Missing entitlement row for admins-only manifest app denies plain member.
    expect(
      await checkWorkspaceAppAccessFromRows("vault_admin", {
        email: "bob@a.com",
        orgId: "org-a",
      }),
    ).toBe(false);

    // Granting a role does not overwrite an existing entitlement's owner/status/access_mode.
    await pglite.exec(`
      INSERT INTO org_app_entitlements (org_id, app_id, owner_email, status, access_mode, created_at, updated_at, updated_by)
      VALUES ('org-a', 'forms', 'owner@a.com', 'disabled', 'all', 1, 1, 'owner@a.com');
    `);
    await grantOrgPermission.run(
      {
        appId: "forms",
        role: "reviewer",
        principalType: "user",
        principalId: "bob@a.com",
      },
      adminCtx,
    );
    const entCheck = await rawClient.execute({
      sql: `SELECT owner_email, status, access_mode FROM org_app_entitlements WHERE org_id = 'org-a' AND app_id = 'forms'`,
      args: [],
    });
    expect(entCheck.rows[0]).toEqual({
      owner_email: "owner@a.com",
      status: "disabled",
      access_mode: "all",
    });

    // Legacy-only app rejects non-user principal grants and resolves real caller capabilities.
    const legacyAppId = `legacy_${Date.now()}`;
    defineAppRoles({
      appId: legacyAppId,
      roles: ["editor"] as const,
      permissions: { "legacy.edit": ["editor"] as const },
    });
    await expect(
      grantOrgPermission.run(
        {
          appId: legacyAppId,
          role: "editor",
          principalType: "group",
          principalId: "g-ops",
        },
        adminCtx,
      ),
    ).rejects.toThrow("only supports user grants");

    await grantOrgPermission.run(
      {
        appId: legacyAppId,
        role: "editor",
        principalType: "user",
        principalId: "bob@a.com",
      },
      adminCtx,
    );
    const bobLegacyList = await listOrgPermissions.run(
      { appId: legacyAppId },
      { caller: "frontend", userEmail: "bob@a.com", orgId: "org-a" },
    );
    expect(bobLegacyList.caller.capabilitiesByApp[legacyAppId]).toEqual({
      canAccess: true,
      roles: ["editor"],
      permissions: ["legacy.edit"],
    });

    // Legacy user grant satisfies checkWorkspaceAppAccessFromRows without writing app_<id> tuples.
    const legacyTuples = await rawClient.execute({
      sql: `SELECT object_type FROM authz_tuples WHERE org_id = 'org-a' AND object_type = ?`,
      args: [`app_${legacyAppId}`],
    });
    expect(legacyTuples.rows).toEqual([]);
    expect(
      await checkWorkspaceAppAccessFromRows(legacyAppId, {
        email: "bob@a.com",
        orgId: "org-a",
      }),
    ).toBe(true);
    const revokedLegacy = await revokeOrgPermission.run(
      {
        appId: legacyAppId,
        role: "editor",
        principalType: "user",
        principalId: "bob@a.com",
      },
      adminCtx,
    );
    expect(revokedLegacy.removed).toBe(true);

    // Restricted entitlement overrides defaultOrgAccess: "all-members".
    defineAppPermissions({
      appId: "wiki_app",
      label: "Wiki",
      defaultOrgAccess: "all-members",
      roles: { editor: { label: "Editor" } },
    });
    await setWorkspaceAppAccess.run(
      { appId: "wiki_app", mode: "restricted" },
      adminCtx,
    );
    expect(
      await checkWorkspaceAppAccessFromRows("wiki_app", {
        email: "bob@a.com",
        orgId: "org-a",
      }),
    ).toBe(false);

    // First grant derives initial entitlement from existing workspace_apps row.
    await pglite.exec(`
      INSERT INTO workspace_apps (id, org_id, owner_email, org_enabled, visibility, name, path, created_at, updated_at)
      VALUES ('vault_admin', 'org-a', 'owner@a.com', FALSE, 'org', 'Vault', '/vault', 1, 1);
    `);
    await grantOrgPermission.run(
      {
        appId: "vault_admin",
        role: "operator",
        principalType: "user",
        principalId: "bob@a.com",
      },
      adminCtx,
    );
    const seededEnt = await rawClient.execute({
      sql: `SELECT owner_email, status, access_mode FROM org_app_entitlements WHERE org_id = 'org-a' AND app_id = 'vault_admin'`,
      args: [],
    });
    expect(seededEnt.rows[0]).toEqual({
      owner_email: "owner@a.com",
      status: "disabled",
      access_mode: "restricted",
    });

    // Missing-entitlement admins-only fallback denies disabled workspace_apps rows.
    defineAppPermissions({
      appId: "disabled_app",
      label: "Disabled",
      roles: { viewer: { label: "Viewer" } },
    });
    await pglite.exec(`
      INSERT INTO workspace_apps (id, org_id, owner_email, org_enabled, visibility, name, path, created_at, updated_at)
      VALUES ('disabled_app', 'org-a', 'admin@a.com', FALSE, 'private', 'Disabled', '/disabled', 1, 1);
    `);
    invalidateMemberOrgCaches();
    expect(
      await checkWorkspaceAppAccessFromRows("disabled_app", {
        email: "admin@a.com",
        orgId: "org-a",
      }),
    ).toBe(false);

    // capabilitiesOnly skips loading members, groups, bindings, and entitlements for admins.
    const capOnly = await listOrgPermissions.run(
      { appId: "forms", capabilitiesOnly: true },
      adminCtx,
    );
    expect(capOnly.isAdmin).toBe(true);
    expect(capOnly.caller.capabilitiesByApp.forms.canAccess).toBe(false);
    expect(capOnly.members).toEqual([]);
    expect(capOnly.groups).toEqual([]);
    expect(capOnly.bindings).toEqual([]);
    expect(capOnly.entitlements).toEqual([]);
  });
});
