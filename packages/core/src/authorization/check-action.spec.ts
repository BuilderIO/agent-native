import { beforeEach, describe, expect, it, vi } from "vitest";

import { defineAction } from "../action.js";
import { defineAppRoles } from "../org/app-roles.js";
import { invalidateMemberOrgCaches } from "../org/request-org-cache.js";
import { runWithRequestContext } from "../server/request-context.js";
import { ForbiddenError } from "../sharing/errors.js";

const mocks = vi.hoisted(() => ({
  checkWorkspaceAppAccess: vi.fn(),
  validateFederated: vi.fn(),
  resolveAccess: vi.fn(),
  readOrgAuthzTuples: vi.fn(),
  checkAuthz: vi.fn(),
  batchCheckAuthz: vi.fn(),
  dbExecute: vi.fn(),
}));

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: mocks.dbExecute,
    transaction: <T>(
      fn: (tx: { execute: typeof mocks.dbExecute }) => Promise<T>,
    ) => fn({ execute: mocks.dbExecute }),
  }),
  isLocalDatabase: () => true,
}));

vi.mock("../org/workspace-app-access.js", () => ({
  checkWorkspaceAppAccess: mocks.checkWorkspaceAppAccess,
  WORKSPACE_APP_ACCESS_UNAVAILABLE: "unavailable",
  WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE:
    "Workspace app access is temporarily unavailable.",
}));

vi.mock("../org/federation.js", () => ({
  validateFederatedOrganizationMembershipForCurrentRequest:
    mocks.validateFederated,
}));

vi.mock("../sharing/access.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../sharing/access.js")>()),
  resolveAccess: mocks.resolveAccess,
}));

vi.mock("./postgres-provider.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./postgres-provider.js")>()),
  readOrgAuthzTuples: mocks.readOrgAuthzTuples,
  checkAuthz: mocks.checkAuthz,
  batchCheckAuthz: mocks.batchCheckAuthz,
}));

import {
  assertActionAccess,
  checkAction,
  type ActionAccessConfig,
} from "./check-action.js";
import { AuthorizationUnavailableError } from "./errors.js";
import {
  clearRegisteredAppPermissionsForTests,
  defineAppPermissions,
} from "./manifest.js";

let appSeq = 0;
const nextApp = (prefix: string) => `${prefix}-${++appSeq}`;

describe("checkAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateMemberOrgCaches();
    clearRegisteredAppPermissionsForTests();
    mocks.checkWorkspaceAppAccess.mockResolvedValue(true);
    mocks.validateFederated.mockResolvedValue({ active: true, role: "member" });
    mocks.readOrgAuthzTuples.mockResolvedValue([]);
    mocks.checkAuthz.mockResolvedValue({ allowed: false, trace: [] });
    mocks.batchCheckAuthz.mockResolvedValue([]);
    mocks.dbExecute.mockResolvedValue({ rows: [] });
  });

  it("allows an action with no access contract or explicit public scope", async () => {
    await expect(
      checkAction(undefined, {}, { caller: "frontend" }),
    ).resolves.toEqual({
      allowed: true,
      reason: "No action access policy.",
    });

    await expect(
      checkAction({ scope: "public" }, {}, { caller: "http" }),
    ).resolves.toEqual({
      allowed: true,
      reason: "Public action.",
    });
  });

  it("enforces authenticated and scoped-in-handler scopes", async () => {
    await expect(
      checkAction({ scope: "authenticated" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "unauthenticated",
    });

    await expect(
      checkAction(
        { scope: "authenticated" },
        {},
        { caller: "frontend", userEmail: "a@acme.com" },
      ),
    ).resolves.toMatchObject({ allowed: true });

    await expect(
      checkAction({ scope: "scoped-in-handler" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "unauthenticated",
    });

    await expect(
      checkAction(
        { scope: "scoped-in-handler", allowUnauthenticated: true },
        {},
        { caller: "http" },
      ),
    ).resolves.toMatchObject({ allowed: true });
  });

  it("denies an app contract without a resolved app identity", async () => {
    await expect(
      checkAction({ scope: "app" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "missing_app_identity",
      reason: "This action has no resolved application identity.",
    });
  });

  it("denies an organization contract without an active member and honors federated removal", async () => {
    await expect(
      checkAction({ scope: "org" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "org_membership",
      approver: "org_admin",
    });

    mocks.dbExecute.mockResolvedValueOnce({
      rows: [
        {
          role: "admin",
          identityAuthority: "https://hub.example.test",
          identityId: "org_hub",
        },
      ],
    });
    mocks.validateFederated.mockResolvedValueOnce({
      active: false,
      role: null,
    });
    await expect(
      checkAction(
        { scope: "org" },
        {},
        { caller: "frontend", userEmail: "revoked@acme.com", orgId: "acme" },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "org_membership",
    });
  });

  it("admits synthetic service principals for org scope", async () => {
    await expect(
      runWithRequestContext(
        {
          userEmail: "svc-nightly@service.acme",
          orgId: "acme",
        },
        () =>
          checkAction(
            { scope: "org" },
            {},
            {
              caller: "a2a",
              userEmail: "svc-nightly@service.acme",
              orgId: "acme",
            },
          ),
      ),
    ).resolves.toMatchObject({ allowed: true });
  });

  it("denies a resource contract without a resource definition", async () => {
    await expect(
      checkAction(
        { scope: "resource" } as ActionAccessConfig,
        {},
        { caller: "frontend" },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "invalid_policy",
      reason: "This action has an invalid resource access policy.",
    });
  });

  it("enforces declarative contract and attaches structured errorCode/approver on ForbiddenError", async () => {
    const action = defineAction({
      description: "Needs an app identity.",
      access: { scope: "app" },
      run: () => "unreachable",
    });
    await expect(action.run({}, { caller: "frontend" })).rejects.toThrow(
      "resolved application identity",
    );

    mocks.checkWorkspaceAppAccess.mockResolvedValueOnce(false);
    await expect(
      assertActionAccess(
        { scope: "app" },
        {},
        { caller: "http", appId: "calendar", userEmail: "u@acme.com" },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ForbiddenError &&
        err.denialCode === "app_entitlement" &&
        err.approver === "org_admin",
    );
  });

  it("preserves workspace access outages as typed AuthorizationUnavailableError (503)", async () => {
    mocks.checkWorkspaceAppAccess.mockResolvedValue({
      status: "unavailable",
      reason: "a2a-secret-missing",
      upstreamStatus: 502,
      detail: "bad gateway",
    });

    await expect(
      checkAction(
        { scope: "app" },
        {},
        {
          caller: "http",
          appId: "calendar",
          userEmail: "member@example.com",
        },
      ),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AuthorizationUnavailableError &&
        err.reason === "a2a-secret-missing" &&
        err.provider === "workspace-directory" &&
        err.upstreamStatus === 502 &&
        err.message === "Workspace app access is temporarily unavailable.",
    );
  });

  it("evaluates manifest permissions via checkAuthz and blocks delegated A2A admin bypass", async () => {
    const appId = nextApp("forms");
    defineAppPermissions({
      appId,
      label: "Forms",
      allowOrgAdmins: true,
      roles: {
        editor: { label: "Editor" },
      },
      permissions: {
        "forms.edit": { roles: ["editor"], label: "Edit forms" },
      },
    });
    mocks.readOrgAuthzTuples.mockResolvedValue([
      {
        object: `app_${appId}:acme/${appId}`,
        relation: "org",
        user: "org:acme",
      },
    ]);
    mocks.dbExecute.mockImplementation(async (input: unknown) => {
      const sql =
        typeof input === "string" ? input : (input as { sql?: string }).sql;
      if (sql?.includes("app_permission_overrides")) return { rows: [] };
      return { rows: [{ role: "admin" }] };
    });
    mocks.validateFederated.mockResolvedValue({ active: true, role: "admin" });

    // Direct org admin succeeds via allowOrgAdmins.
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "admin@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, provider: "postgres-openfga" });

    // Delegated A2A org-member request caps role at member and cannot bypass via org admin.
    mocks.checkAuthz.mockResolvedValueOnce({
      allowed: true,
      trace: [
        `org:acme#admin via app_${appId}:acme/${appId}#org -> perm_forms_edit (ttu)`,
      ],
    });
    await expect(
      runWithRequestContext(
        {
          userEmail: "admin@acme.com",
          orgId: "acme",
          a2aIdentityAssurance: "org-member",
        },
        () =>
          checkAction(
            { scope: "app", permission: "forms.edit" },
            {},
            {
              caller: "a2a",
              appId,
              userEmail: "admin@acme.com",
              orgId: "acme",
            },
          ),
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "app_permission",
      approver: "org_admin",
    });
  });

  it("honors legacy defineAppRoles allowOrgAdmins, unassignedRole, and owner bypass", async () => {
    const appId = nextApp("legacy-forms");
    defineAppRoles(
      {
        appId,
        roles: ["editor", "reviewer"] as const,
        permissions: {
          "forms.edit": ["editor"] as const,
        },
      },
      { allowOrgAdmins: true, unassignedRole: "editor" },
    );

    // Owner bypasses missing app role when both permission + resource are set
    // and caller is an active org member.
    mocks.resolveAccess.mockResolvedValueOnce({
      role: "owner",
      resource: { id: "f1", orgId: "acme" },
    });
    mocks.dbExecute.mockResolvedValueOnce({ rows: [{ role: "member" }] });
    mocks.validateFederated.mockResolvedValueOnce({
      active: true,
      role: "member",
    });
    await expect(
      checkAction(
        {
          scope: "app",
          permission: "forms.edit",
          allowOwnerBypass: true,
          resource: { type: "form", idFrom: "id", level: "editor" },
        },
        { id: "f1" },
        {
          caller: "frontend",
          appId,
          userEmail: "owner@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, resourceRole: "owner" });

    // Org admin bypasses via policyRegistry.
    mocks.dbExecute.mockResolvedValueOnce({ rows: [{ role: "admin" }] });
    mocks.validateFederated.mockResolvedValueOnce({
      active: true,
      role: "admin",
    });
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "admin@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, provider: "legacy" });

    // Unassigned member with no assignments gets unassignedRole: "editor".
    mocks.dbExecute
      .mockResolvedValueOnce({ rows: [{ role: "member" }] }) // verifyOrgMembership
      .mockResolvedValueOnce({ rows: [{ roles: [], has_assignments: false }] }) // resolveAppRole
      .mockResolvedValueOnce({ rows: [] }); // getAppPermissionOverrides
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        { caller: "frontend", appId, userEmail: "new@acme.com", orgId: "acme" },
      ),
    ).resolves.toMatchObject({
      allowed: true,
      provider: "legacy",
      roles: ["editor"],
    });
  });

  it("reports resource_access denial with resource_owner approver when caller lacks resource role", async () => {
    mocks.resolveAccess.mockResolvedValueOnce({
      role: "viewer",
      resource: { id: "d1", orgId: "acme" },
    });
    await expect(
      checkAction(
        {
          scope: "resource",
          resource: { type: "deck", idFrom: "id", level: "editor" },
        },
        { id: "d1" },
        { caller: "frontend", userEmail: "v@acme.com", orgId: "acme" },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "resource_access",
      approver: "resource_owner",
      resourceRole: "viewer",
    });
  });

  it("enforces org membership before permission evaluation and honors resource checks on authenticated scope", async () => {
    const appId = nextApp("strict-forms");
    defineAppPermissions({
      appId,
      label: "Strict Forms",
      allowOrgAdmins: true,
      roles: { editor: { label: "Editor" } },
      permissions: {
        "forms.edit": { roles: ["editor"], label: "Edit forms" },
      },
    });
    mocks.dbExecute.mockResolvedValueOnce({ rows: [] });
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "ex@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "org_membership",
      approver: "org_admin",
    });

    mocks.resolveAccess.mockResolvedValueOnce({
      role: "viewer",
      resource: { id: "d2", orgId: "acme" },
    });
    await expect(
      checkAction(
        {
          scope: "authenticated",
          resource: { type: "deck", idFrom: "id", level: "editor" },
        },
        { id: "d2" },
        { caller: "frontend", userEmail: "v@acme.com", orgId: "acme" },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "resource_access",
    });

    // Service identity without verified ambient request org must not get implicit membership.
    mocks.dbExecute.mockResolvedValueOnce({ rows: [] });
    await expect(
      checkAction(
        { scope: "org" },
        {},
        {
          caller: "mcp",
          userEmail: "svc-nightly@service.acme",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "org_membership",
    });
  });

  it("rejects public scope with permission/resource, checks membership on owner bypass, and applies manifest permission overrides", async () => {
    await expect(
      checkAction(
        { scope: "public", permission: "forms.edit" },
        {},
        { caller: "http" },
      ),
    ).resolves.toMatchObject({ allowed: false, denialCode: "invalid_policy" });

    await expect(
      checkAction(
        {
          scope: "public",
          resource: { type: "form", idFrom: "id", level: "viewer" },
        },
        { id: "f1" },
        { caller: "http" },
      ),
    ).resolves.toMatchObject({ allowed: false, denialCode: "invalid_policy" });

    const appId = nextApp("override-forms");
    defineAppPermissions({
      appId,
      label: "Override Forms",
      allowOrgAdmins: false,
      roles: {
        editor: { label: "Editor" },
        reviewer: { label: "Reviewer" },
      },
      permissions: {
        "forms.edit": { roles: ["editor"], label: "Edit forms" },
      },
    });
    mocks.readOrgAuthzTuples.mockResolvedValue([
      {
        object: `app_${appId}:acme/${appId}`,
        relation: "org",
        user: "org:acme",
      },
    ]);

    // Revoked owner cannot bypass permission check.
    mocks.resolveAccess.mockResolvedValueOnce({
      role: "owner",
      resource: { id: "f1", orgId: "acme" },
    });
    mocks.dbExecute.mockResolvedValueOnce({ rows: [] });
    await expect(
      checkAction(
        {
          scope: "app",
          permission: "forms.edit",
          resource: { type: "form", idFrom: "id", level: "editor" },
        },
        { id: "f1" },
        {
          caller: "frontend",
          appId,
          userEmail: "ex-owner@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "org_membership",
    });

    // Empty admin override denies manifest grant.
    mocks.dbExecute
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({
        rows: [{ permission: "forms.edit", roles_json: "[]" }],
      });
    mocks.validateFederated.mockResolvedValueOnce({
      active: true,
      role: "member",
    });
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "editor@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({
      allowed: false,
      denialCode: "app_permission",
      provider: "postgres-openfga",
    });

    // Non-empty admin override allows via batchCheckAuthz.
    invalidateMemberOrgCaches();
    mocks.dbExecute
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({
        rows: [{ permission: "forms.edit", roles_json: '["reviewer"]' }],
      });
    mocks.validateFederated.mockResolvedValueOnce({
      active: true,
      role: "member",
    });
    mocks.batchCheckAuthz.mockResolvedValueOnce([
      { allowed: true, trace: ["role_reviewer"] },
    ]);
    await expect(
      checkAction(
        { scope: "app", permission: "forms.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "rev@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, provider: "postgres-openfga" });
  });

  it("caches org_members and app_permission_overrides across repeat manifest checks", async () => {
    const appId = nextApp("warm-cache");
    defineAppPermissions({
      appId,
      label: "Warm",
      roles: { editor: { label: "Editor" } },
      permissions: { "warm.edit": { label: "Edit", roles: ["editor"] } },
    });
    mocks.readOrgAuthzTuples.mockResolvedValue([
      {
        object: `app_${appId.replace(/-/g, "_")}:acme/${appId}`,
        relation: "role_editor",
        user: "user:member@acme.com",
      },
    ]);
    mocks.dbExecute
      .mockResolvedValueOnce({ rows: [{ role: "member" }] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.validateFederated.mockResolvedValue({ active: true, role: "member" });
    mocks.checkAuthz.mockResolvedValue({ allowed: true, trace: ["ok"] });

    await expect(
      checkAction(
        { scope: "app", permission: "warm.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "member@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, provider: "postgres-openfga" });
    expect(mocks.dbExecute).toHaveBeenCalledTimes(2);
    expect(mocks.validateFederated).not.toHaveBeenCalled();

    await expect(
      checkAction(
        { scope: "app", permission: "warm.edit" },
        {},
        {
          caller: "frontend",
          appId,
          userEmail: "member@acme.com",
          orgId: "acme",
        },
      ),
    ).resolves.toMatchObject({ allowed: true, provider: "postgres-openfga" });
    expect(mocks.dbExecute).toHaveBeenCalledTimes(2);
    expect(mocks.validateFederated).not.toHaveBeenCalled();
  });

  it("falls back to org_members when the organizations table does not exist", async () => {
    mocks.dbExecute
      .mockRejectedValueOnce(
        Object.assign(new Error('relation "organizations" does not exist'), {
          code: "42P01",
        }),
      )
      .mockResolvedValueOnce({ rows: [{ role: "member" }] });

    await expect(
      checkAction(
        { scope: "org" },
        {},
        {
          caller: "frontend",
          userEmail: "standalone@acme.com",
          orgId: "standalone",
        },
      ),
    ).resolves.toMatchObject({ allowed: true });
    expect(mocks.validateFederated).not.toHaveBeenCalled();
  });
});
