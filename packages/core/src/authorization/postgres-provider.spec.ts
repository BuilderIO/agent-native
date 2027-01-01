import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { __resetStoreLedgerSnapshotForTests } from "../db/store-registry.js";
import { invalidateMemberOrgCaches } from "../org/request-org-cache.js";
import { runFgaYamlSuite } from "./fga-yaml-runner.js";
import {
  appObjectId,
  clearRegisteredAppPermissionsForTests,
  compileWorkspaceAuthorizationModel,
  defineAppPermissions,
} from "./manifest.js";
import { InvalidAuthorizationModelError } from "./openfga-model.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let queryCount = 0;

function makeExec() {
  const exec = {
    execute: vi.fn(
      async (input: string | { sql: string; args?: unknown[] }) => {
        queryCount += 1;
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

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

const { ensureAuthorizationTables } = await import("./store.js");
const {
  batchCheckAuthz,
  checkAuthz,
  deleteAuthzTuple,
  expandAuthz,
  getActiveAuthorizationModel,
  invalidateAuthzCache,
  listAuthzObjects,
  listAuthzPrincipals,
  listOrgGroupIdsForPrincipal,
  publishWorkspaceAuthorizationModel,
  resolveCallerTier1Principals,
  writeAuthzTuple,
} = await import("./postgres-provider.js");
const {
  backfillOrgAuthorizationState,
  removeGroupTuples,
  syncGroupMembers,
  syncOrgAppEntitlement,
  syncOrgMemberTuple,
} = await import("./sync.js");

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
};

const slidesManifest = {
  appId: "slides",
  label: "Slides",
  roles: {
    viewer: { label: "Viewer" },
  },
  permissions: {
    "slides.view": { roles: ["viewer"], label: "View slides" },
  },
};

describe("authorization Postgres provider", () => {
  beforeEach(async () => {
    pglite = await createTestPglite({ reuseEmptyBootstrap: true });
    rawClient = makeExec();
    queryCount = 0;
    __resetStoreLedgerSnapshotForTests();
    clearRegisteredAppPermissionsForTests();
    invalidateAuthzCache();
    await ensureAuthorizationTables();
    queryCount = 0;
  });

  afterEach(async () => {
    await pglite.close();
    vi.clearAllMocks();
  });

  it("evaluates an OpenFGA .fga.yaml suite against PostgreSQL tuples", async () => {
    defineAppPermissions(formsManifest);
    const compiled = compileWorkspaceAuthorizationModel([formsManifest]);
    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;

    const yaml = `
name: postgres-parity
tuples:
  - user: user:owner@acme.com
    relation: owner
    object: org:acme
  - user: user:admin@acme.com
    relation: admin
    object: org:acme
  - user: user:alice@acme.com
    relation: member
    object: org:acme
  - user: org:acme
    relation: org
    object: group:acme/ops
  - user: user:alice@acme.com
    relation: member
    object: group:acme/ops
  - user: org:acme
    relation: org
    object: ${formsObj}
  - user: group:acme/ops#member
    relation: role_editor
    object: ${formsObj}
tests:
  - name: postgres matches in-memory OpenFGA evaluation
    check:
      - user: user:owner@acme.com
        object: org:acme
        assertions:
          can_manage_a2a_secret: true
          can_manage_org: true
      - user: user:alice@acme.com
        object: ${formsObj}
        assertions:
          can_access: true
          role_editor: true
          role_reviewer: true
          perm_forms_edit: true
          perm_forms_review: true
      - user: user:nobody@acme.com
        object: ${formsObj}
        assertions:
          can_access: false
          perm_forms_edit: false
`;

    const result = await runFgaYamlSuite(
      compiled.model,
      yaml,
      async (tuples, query, contextualTuples) => {
        await pglite.exec("DELETE FROM authz_tuples");
        invalidateAuthzCache("acme");
        for (const tuple of tuples) {
          await writeAuthzTuple("acme", tuple);
        }
        const decision = await checkAuthz("acme", query, {
          model: compiled.model,
          contextualTuples,
        });
        return decision.allowed;
      },
    );

    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(result.total);
    expect(result.total).toBe(9);
  });

  it("caches warm tuple and group lookups to zero DB queries and invalidates on write/member-org invalidation", async () => {
    defineAppPermissions(formsManifest);
    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;

    await syncOrgMemberTuple("acme", "alice@acme.com", "member");
    await syncGroupMembers("acme", "g-ops", ["alice@acme.com"]);
    await syncOrgAppEntitlement("acme", "forms", {
      ownerEmail: "creator@acme.com",
    });
    await writeAuthzTuple("acme", {
      object: formsObj,
      relation: "role_editor",
      user: "group:acme/g-ops#member",
    });

    // Cold read populates caches.
    const cold = await resolveCallerTier1Principals("acme", "alice@acme.com");
    expect(cold).toEqual({
      orgRole: "member",
      isOrgAdmin: false,
      groupIds: ["g-ops"],
    });

    // Warm checks must execute 0 DB queries.
    queryCount = 0;
    const warm = await resolveCallerTier1Principals("acme", "alice@acme.com");
    expect(warm).toEqual(cold);
    const batch = await batchCheckAuthz("acme", [
      { user: "user:alice@acme.com", relation: "can_access", object: formsObj },
      {
        user: "user:alice@acme.com",
        relation: "perm_forms_edit",
        object: formsObj,
      },
    ]);
    expect(batch.map((r) => r.allowed)).toEqual([true, true]);
    expect(queryCount).toBe(0);

    // Deleting the group tuple invalidates cache immediately.
    await deleteAuthzTuple("acme", {
      object: formsObj,
      relation: "role_editor",
      user: "group:acme/g-ops#member",
    });
    const afterDelete = await checkAuthz("acme", {
      user: "user:alice@acme.com",
      relation: "perm_forms_edit",
      object: formsObj,
    });
    expect(afterDelete.allowed).toBe(false);

    // Re-warming then clearing via org cache invalidator clears authz cache too.
    await listOrgGroupIdsForPrincipal("acme", "user", "alice@acme.com");
    queryCount = 0;
    await listOrgGroupIdsForPrincipal("acme", "user", "alice@acme.com");
    expect(queryCount).toBe(0);
    invalidateMemberOrgCaches();
    await listOrgGroupIdsForPrincipal("acme", "user", "alice@acme.com");
    expect(queryCount).toBe(1);

    await removeGroupTuples("acme", "g-ops");
    expect(
      await listOrgGroupIdsForPrincipal("acme", "user", "alice@acme.com"),
    ).toEqual([]);
  });

  it("supports listAuthzObjects, listAuthzPrincipals, expandAuthz, and additive model publishing", async () => {
    defineAppPermissions(formsManifest);
    defineAppPermissions(slidesManifest);

    const v1 = compileWorkspaceAuthorizationModel([formsManifest]);
    const v2 = compileWorkspaceAuthorizationModel([
      formsManifest,
      slidesManifest,
    ]);
    const onlySlides = compileWorkspaceAuthorizationModel([slidesManifest]);

    await publishWorkspaceAuthorizationModel(v1);
    expect((await getActiveAuthorizationModel()).id).toBe(v1.modelId);

    await publishWorkspaceAuthorizationModel(v2, { enforceAdditive: true });
    expect((await getActiveAuthorizationModel()).id).toBe(v2.modelId);

    await expect(
      publishWorkspaceAuthorizationModel(onlySlides, { enforceAdditive: true }),
    ).rejects.toThrow(InvalidAuthorizationModelError);

    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;
    await syncOrgMemberTuple("acme", "admin@acme.com", "admin");
    await syncOrgAppEntitlement("acme", "forms", {
      ownerEmail: "owner@acme.com",
    });
    await writeAuthzTuple("acme", {
      object: formsObj,
      relation: "role_editor",
      user: "user:alice@acme.com",
    });

    expect(
      await listAuthzObjects("acme", {
        user: "user:alice@acme.com",
        relation: "can_access",
        objectType: "app_forms",
      }),
    ).toEqual([formsObj]);

    expect(
      await listAuthzPrincipals("acme", {
        object: formsObj,
        relation: "perm_forms_edit",
      }),
    ).toEqual([
      "user:admin@acme.com",
      "user:alice@acme.com",
      "user:owner@acme.com",
    ]);

    const expanded = await expandAuthz("acme", {
      object: formsObj,
      relation: "perm_forms_edit",
    });
    expect(expanded.kind).toBe("union");

    await syncOrgAppEntitlement("acme", "forms", {
      ownerEmail: "newowner@acme.com",
    });
    expect(
      (
        await checkAuthz("acme", {
          user: "user:owner@acme.com",
          relation: "creator",
          object: formsObj,
        })
      ).allowed,
    ).toBe(false);
    expect(
      (
        await checkAuthz("acme", {
          user: "user:newowner@acme.com",
          relation: "creator",
          object: formsObj,
        })
      ).allowed,
    ).toBe(true);
  });

  it("backfills org_members, workspace_user_groups, workspace_apps, and app_member_roles idempotently", async () => {
    defineAppPermissions(formsManifest);
    await pglite.exec(`
      INSERT INTO org_members (id, org_id, email, role, joined_at, federation_removal_pending_at) VALUES
        ('m1', 'acme', 'owner@acme.com', 'owner', 1, NULL),
        ('m2', 'acme', 'alice@acme.com', 'member', 1, NULL),
        ('m3', 'acme', 'removed@acme.com', 'admin', 1, 12345);
      INSERT INTO workspace_user_groups (id, org_id, name, member_emails_json, created_by_email, created_at, updated_at) VALUES
        ('g1', 'acme', 'Ops', '["alice@acme.com"]', 'owner@acme.com', 1, 1);
      INSERT INTO workspace_apps (id, org_id, owner_email, org_enabled, visibility, name, path, created_at, updated_at) VALUES
        ('forms', 'acme', 'owner@acme.com', TRUE, 'private', 'Forms', '/forms', 1, 1);
      INSERT INTO app_member_roles (id, org_id, app_id, email, role, updated_by, updated_at) VALUES
        ('r1', 'acme', 'forms', 'alice@acme.com', 'editor', 'owner@acme.com', 1);
    `);

    const summary = await backfillOrgAuthorizationState("acme");
    expect(summary).toEqual({
      orgMembers: 2,
      groups: 1,
      appEntitlements: 1,
      appMemberRoles: 1,
    });

    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;
    expect(
      (
        await checkAuthz("acme", {
          user: "user:alice@acme.com",
          relation: "perm_forms_edit",
          object: formsObj,
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await checkAuthz("acme", {
          user: "user:removed@acme.com",
          relation: "admin",
          object: "org:acme",
        })
      ).allowed,
    ).toBe(false);
    expect(
      await listOrgGroupIdsForPrincipal("acme", "user", "alice@acme.com"),
    ).toEqual(["g1"]);
  });

  it("preserves omitted entitlement fields, publishes models across scopes, tolerates stale tuples, and skips inactive members in backfill", async () => {
    defineAppPermissions(formsManifest);
    const compiled = compileWorkspaceAuthorizationModel([formsManifest]);
    await publishWorkspaceAuthorizationModel(compiled, { scope: "workspace" });
    await publishWorkspaceAuthorizationModel(compiled, { scope: "staging" });
    expect((await getActiveAuthorizationModel({ scope: "workspace" })).id).toBe(
      compiled.modelId,
    );
    expect((await getActiveAuthorizationModel({ scope: "staging" })).id).toBe(
      compiled.modelId,
    );

    await syncOrgAppEntitlement("acme", "forms", {
      ownerEmail: "owner@acme.com",
      status: "disabled",
      accessMode: "all",
    });
    await syncOrgAppEntitlement("acme", "forms", {
      ownerEmail: "newowner@acme.com",
    });
    const entRow = await pglite
      .prepare(
        "SELECT owner_email, status, access_mode FROM org_app_entitlements WHERE org_id = 'acme' AND app_id = 'forms'",
      )
      .get();
    expect(entRow).toEqual({
      owner_email: "newowner@acme.com",
      status: "disabled",
      access_mode: "all",
    });

    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;
    await writeAuthzTuple("acme", {
      object: "app_removed:acme/removed",
      relation: "role_old",
      user: "user:alice@acme.com",
    });
    await writeAuthzTuple("acme", {
      object: formsObj,
      relation: "role_editor",
      user: "user:alice@acme.com",
    });
    expect(
      (
        await checkAuthz("acme", {
          user: "user:alice@acme.com",
          relation: "perm_forms_edit",
          object: formsObj,
        })
      ).allowed,
    ).toBe(true);

    await pglite.exec(`
      INSERT INTO org_members (id, org_id, email, role, joined_at, federation_removal_pending_at) VALUES
        ('m-active', 'acme-bf', 'active@acme.com', 'member', 1, NULL),
        ('m-gone', 'acme-bf', 'gone@acme.com', 'member', 1, 999);
      INSERT INTO workspace_user_groups (id, org_id, name, member_emails_json, created_by_email, created_at, updated_at) VALUES
        ('g-bf', 'acme-bf', 'Team', '["active@acme.com", "gone@acme.com"]', 'active@acme.com', 1, 1);
      INSERT INTO app_member_roles (id, org_id, app_id, email, role, updated_by, updated_at) VALUES
        ('r-active', 'acme-bf', 'forms', 'active@acme.com', 'editor', 'active@acme.com', 1),
        ('r-gone', 'acme-bf', 'forms', 'gone@acme.com', 'editor', 'active@acme.com', 1);
    `);
    const summary = await backfillOrgAuthorizationState("acme-bf");
    expect(summary.orgMembers).toBe(1);
    expect(summary.appMemberRoles).toBe(1);
    expect(
      await listOrgGroupIdsForPrincipal("acme-bf", "user", "gone@acme.com"),
    ).toEqual([]);
  });
});
