import { describe, it, expect, vi, beforeEach } from "vitest";

const mockExecute = vi.fn();
const mockGetRequestUserEmail = vi.fn();
const mockGetRequestOrgId = vi.fn();
const mockValidateMembership = vi.hoisted(() => vi.fn());
const mockEnsureAuthorizationTables = vi.hoisted(() => vi.fn());

vi.mock("../authorization/store.js", () => ({
  ensureAuthorizationTables: mockEnsureAuthorizationTables,
}));

vi.mock("./federation.js", () => ({
  validateFederatedOrganizationMembershipForCurrentRequest:
    mockValidateMembership,
}));

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: mockExecute,
    transaction: (fn: any) => fn({ execute: mockExecute }),
  }),
  isLocalDatabase: () => true,
}));
vi.mock("../server/request-context.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/request-context.js")>()),
  getRequestUserEmail: () => mockGetRequestUserEmail(),
  getRequestOrgId: () => mockGetRequestOrgId(),
}));

import { runWithRequestContext } from "../server/request-context.js";
import { ForbiddenError } from "../sharing/access.js";
import {
  defineAppRoles,
  getAppPermissionOverrides,
  resolveAppRole,
  listAppMemberRoles,
  setAppMemberRole,
  setAppMemberRoles,
  setAppPermissionRoles,
  getRegisteredAppRoles,
  listRegisteredAppRoles,
} from "./app-roles.js";
import { invalidateMemberOrgCaches } from "./request-org-cache.js";

const CALLER = { userEmail: "ae@acme.com", orgId: "org1" };

let idSeq = 0;
const uniqueAppId = (label: string) => `${label}-${++idSeq}`;

function defineTestRoles(overrides: Partial<{ defaultRole: "member" }> = {}) {
  return defineAppRoles({
    appId: uniqueAppId("coach"),
    roles: ["member", "coach-admin"] as const,
    ...overrides,
  });
}

const joinRow = (...roles: string[]) => ({ rows: [{ roles }] });

describe("app roles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateMemberOrgCaches();
    mockExecute.mockResolvedValue({ rows: [] });
    mockGetRequestUserEmail.mockReturnValue(undefined);
    mockGetRequestOrgId.mockReturnValue(undefined);
  });

  describe("guards deny an unassigned member", () => {
    it("requireAny rejects an org member with no assignment even when a defaultRole is declared", async () => {
      const access = defineAppRoles({
        appId: uniqueAppId("coach-default"),
        roles: ["member", "coach-admin"] as const,
        defaultRole: "member",
      });
      mockExecute.mockResolvedValueOnce(joinRow());

      const guard = access.requireAny("member");
      await expect(guard({}, CALLER as any)).rejects.toThrow(ForbiddenError);
    });

    it("assertAny rejects the same caller and names the missing assignment", async () => {
      const appId = uniqueAppId("coach-default");
      const access = defineAppRoles({
        appId,
        roles: ["member", "coach-admin"] as const,
        defaultRole: "member",
      });
      mockExecute.mockResolvedValueOnce(joinRow());

      await expect(access.assertAny(["member"], CALLER)).rejects.toThrow(
        `no ${appId} role assigned`,
      );
    });

    it("still reports the default as the display value for that member", async () => {
      const access = defineAppRoles({
        appId: uniqueAppId("coach-default"),
        roles: ["member", "coach-admin"] as const,
        defaultRole: "member",
      });
      mockExecute.mockResolvedValueOnce(joinRow());

      expect(await access.resolve(CALLER)).toEqual({
        status: "unassigned",
        orgId: "org1",
      });
      expect(access.descriptor.defaultRole).toBe("member");
    });
  });

  describe("a stale assignment cannot authorize", () => {
    it("denies a caller who is not in org_members for the active org", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce({ rows: [] });

      expect(await access.resolve(CALLER)).toEqual({
        status: "not-a-member",
        orgId: "org1",
      });
      mockExecute.mockResolvedValueOnce({ rows: [] });
      await expect(
        access.requireAny("coach-admin")({}, CALLER as any),
      ).rejects.toThrow(ForbiddenError);
    });

    it("resolves membership and assignment in one statement driven by org_members", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("member"));

      await access.resolve(CALLER);

      expect(mockExecute).toHaveBeenCalledTimes(1);
      const { sql, args } = mockExecute.mock.calls[0][0];
      expect(sql).toContain("FROM org_members");
      expect(sql).toContain("LEFT JOIN app_member_roles");
      expect(args).toEqual([access.appId, "org1", "ae@acme.com"]);
    });

    it("lowercases the caller email in the membership lookup", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("member"));

      await access.resolve({ userEmail: "  AE@Acme.COM ", orgId: "org1" });

      expect(mockExecute.mock.calls[0][0].args[2]).toBe("ae@acme.com");
    });
  });

  describe("delegated org-member role", () => {
    it.each(["owner", "admin"] as const)(
      "reports stored %s as member to app permission policy",
      async (storedRole) => {
        const access = defineAppRoles(
          {
            appId: uniqueAppId("delegated-role"),
            roles: ["member", "coach-admin"] as const,
          },
          { allowOrgAdmins: true },
        );
        mockExecute.mockResolvedValueOnce({
          rows: [{ orgRole: storedRole, roles: [] }],
        });

        const lookup = await runWithRequestContext(
          {
            a2aIdentityAssurance: "org-member",
            userEmail: CALLER.userEmail,
            orgId: CALLER.orgId,
          },
          () => access.resolve(CALLER),
        );

        expect(lookup).toEqual({
          status: "unassigned",
          orgId: "org1",
          orgRole: "member",
        });
      },
    );

    it("does not resolve another email or organization from delegated context", async () => {
      const access = defineTestRoles();

      const lookup = await runWithRequestContext(
        {
          a2aIdentityAssurance: "org-member",
          userEmail: CALLER.userEmail,
          orgId: CALLER.orgId,
        },
        () =>
          access.resolve({ userEmail: "other@example.test", orgId: "org2" }),
      );

      expect(lookup).toEqual({ status: "not-a-member", orgId: "org2" });
      expect(mockExecute).not.toHaveBeenCalled();
    });
  });

  describe("an explicit assignment authorizes", () => {
    it("assertAny returns the matched role", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("coach-admin"));

      expect(await access.assertAny(["member", "coach-admin"], CALLER)).toBe(
        "coach-admin",
      );
    });

    it("requireAny passes and reads identity off the action context", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("member"));

      await expect(
        access.requireAny("member")({ some: "args" }, CALLER as any),
      ).resolves.toBeUndefined();
      expect(mockExecute.mock.calls[0][0].args[1]).toBe("org1");
    });

    it("denies a role outside the accepted list and says which one is held", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("member"));

      await expect(access.assertAny(["coach-admin"], CALLER)).rejects.toThrow(
        "have member",
      );
    });

    it("resolves multiple assignments and assertAny authorizes their intersection", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("member", "coach-admin"));

      expect(await access.resolve(CALLER)).toEqual({
        status: "assigned",
        roles: ["member", "coach-admin"],
        orgId: "org1",
      });
      mockExecute.mockResolvedValueOnce(joinRow("member", "coach-admin"));
      await expect(access.assertAny(["coach-admin"], CALLER)).resolves.toBe(
        "coach-admin",
      );
    });

    it("uses org permission overrides instead of code defaults", async () => {
      const access = defineAppRoles({
        appId: uniqueAppId("permission"),
        roles: ["member", "approver"] as const,
        permissions: { approve: ["approver"] as const },
      });
      mockExecute.mockResolvedValueOnce(joinRow("member"));
      mockExecute.mockResolvedValueOnce({
        rows: [{ permission: "approve", roles_json: '["member"]' }],
      });

      await expect(
        access.assertPermission(["approve"], CALLER),
      ).resolves.toBeUndefined();
      invalidateMemberOrgCaches();
      mockExecute.mockResolvedValueOnce(joinRow("member"));
      mockExecute.mockResolvedValueOnce({ rows: [] });
      await expect(
        access.assertPermission(["approve"], CALLER),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe("opt-in permission compatibility", () => {
    function compatibleAccess() {
      return defineAppRoles(
        {
          appId: uniqueAppId("compatible"),
          roles: ["editor", "reviewer"] as const,
          permissions: { edit: ["editor"], review: ["editor", "reviewer"] },
        },
        { unassignedRole: "editor", allowOrgAdmins: true },
      );
    }

    it("allows an unassigned member while keeping resolve unassigned", async () => {
      const access = compatibleAccess();
      mockExecute
        .mockResolvedValueOnce(joinRow())
        .mockResolvedValueOnce({ rows: [] });
      await expect(
        access.requirePermission("edit")({}, CALLER as any),
      ).resolves.toBeUndefined();
      mockExecute.mockResolvedValueOnce(joinRow());
      expect(await access.resolve(CALLER)).toEqual({
        status: "unassigned",
        orgId: "org1",
      });
    });

    it("does not apply the fallback to an explicit reviewer or a retired role", async () => {
      const access = compatibleAccess();
      for (const role of ["reviewer", "retired"]) {
        invalidateMemberOrgCaches();
        mockExecute
          .mockResolvedValueOnce(joinRow(role))
          .mockResolvedValueOnce({ rows: [] });
        await expect(access.assertPermission(["edit"], CALLER)).rejects.toThrow(
          ForbiddenError,
        );
      }
    });

    it.each(["owner", "admin"])(
      "preserves an active org %s's access",
      async (orgRole) => {
        const access = compatibleAccess();
        mockExecute.mockResolvedValueOnce({
          rows: [{ roles: ["reviewer"], orgRole }],
        });
        await expect(
          access.assertPermission(["edit"], CALLER),
        ).resolves.toBeUndefined();
      },
    );

    it("never bypasses removed membership or missing identity", async () => {
      const access = compatibleAccess();
      await expect(access.assertPermission(["edit"], CALLER)).rejects.toThrow(
        ForbiddenError,
      );
      await expect(
        access.assertPermission(["edit"], { userEmail: null, orgId: "org1" }),
      ).rejects.toThrow(ForbiddenError);
    });

    it("uses the authoritative federated role after an admin is demoted", async () => {
      const access = compatibleAccess();
      mockExecute
        .mockResolvedValueOnce({
          rows: [
            {
              roles: ["reviewer"],
              orgRole: "admin",
              identityAuthority: "https://identity.example.test",
              identityId: "identity-example",
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [] });
      mockValidateMembership.mockResolvedValue({
        active: true,
        role: "member",
      });
      await expect(access.assertPermission(["edit"], CALLER)).rejects.toThrow(
        ForbiddenError,
      );
      expect(mockValidateMembership).toHaveBeenCalledWith({
        orgId: CALLER.orgId,
        email: CALLER.userEmail,
      });
    });

    it("applies permission overrides to the fallback role", async () => {
      const access = compatibleAccess();
      mockExecute.mockResolvedValueOnce(joinRow()).mockResolvedValueOnce({
        rows: [{ permission: "edit", roles_json: "[]" }],
      });
      await expect(access.assertPermission(["edit"], CALLER)).rejects.toThrow(
        ForbiddenError,
      );
    });

    it("does not grant admins an exemption unless the app opts in", async () => {
      const access = defineAppRoles({
        appId: uniqueAppId("strict"),
        roles: ["editor", "reviewer"],
        permissions: { edit: ["editor"] },
      });
      mockExecute
        .mockResolvedValueOnce({
          rows: [{ roles: ["reviewer"], orgRole: "admin" }],
        })
        .mockResolvedValueOnce({ rows: [] });
      await expect(access.assertPermission(["edit"], CALLER)).rejects.toThrow(
        ForbiddenError,
      );
    });

    it("rejects an undeclared fallback role", () => {
      expect(() =>
        defineAppRoles(
          { appId: uniqueAppId("invalid"), roles: ["editor"] },
          { unassignedRole: "reviewer" as any },
        ),
      ).toThrow("unassignedRole is not in roles");
    });
  });

  describe("a retired role does not satisfy a guard", () => {
    it("resolves a stored role outside the declared vocabulary as unassigned", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("legacy-superuser"));

      expect(await access.resolve(CALLER)).toEqual({
        status: "unassigned",
        orgId: "org1",
        hasAssignments: true,
      });
    });

    it("denies even when the retired value is the role the caller asks for", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("legacy-superuser"));

      await expect(
        access.assertAny(["legacy-superuser" as any], CALLER),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe("a failed lookup is not an answer", () => {
    it("propagates the database error instead of resolving to a deny status", async () => {
      const access = defineTestRoles();
      const dbError = Object.assign(new Error("db query timed out"), {
        code: "57014",
      });
      mockExecute.mockRejectedValueOnce(dbError);

      await expect(access.resolve(CALLER)).rejects.toThrow(
        "db query timed out",
      );
    });

    it("does not disguise the failure as a permission denial", async () => {
      const access = defineTestRoles();
      mockExecute.mockRejectedValueOnce(new Error("db query timed out"));

      const thrown = await access.assertAny(["member"], CALLER).then(
        () => new Error("expected a rejection"),
        (e) => e,
      );
      expect(thrown).not.toBeInstanceOf(ForbiddenError);
      expect(String(thrown)).toContain("db query timed out");
    });
  });

  describe("resolve reports distinct statuses", () => {
    it("returns no-identity when there is no caller email anywhere", async () => {
      const access = defineTestRoles();
      expect(await access.resolve({ userEmail: null, orgId: "org1" })).toEqual({
        status: "no-identity",
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("returns no-identity for a whitespace-only email", async () => {
      const access = defineTestRoles();
      expect(await access.resolve({ userEmail: "   ", orgId: "org1" })).toEqual(
        {
          status: "no-identity",
        },
      );
    });

    it("returns no-org when the caller has an email but no active org", async () => {
      const access = defineTestRoles();
      expect(await access.resolve({ userEmail: "ae@acme.com" })).toEqual({
        status: "no-org",
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("returns not-a-member when the join produces no row", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce({ rows: [] });
      expect(await access.resolve(CALLER)).toEqual({
        status: "not-a-member",
        orgId: "org1",
      });
    });

    it("returns unassigned when the member has a row but a null role", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow());
      expect(await access.resolve(CALLER)).toEqual({
        status: "unassigned",
        orgId: "org1",
      });
    });

    it("returns assigned with the role and org", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce(joinRow("coach-admin"));
      expect(await access.resolve(CALLER)).toEqual({
        status: "assigned",
        roles: ["coach-admin"],
        orgId: "org1",
      });
    });

    it("reads a lowercased column alias from dialects that fold identifiers", async () => {
      const access = defineTestRoles();
      mockExecute.mockResolvedValueOnce({ rows: [{ roles: ["member"] }] });
      expect(await access.resolve(CALLER)).toMatchObject({
        status: "assigned",
        roles: ["member"],
      });
    });

    it("falls back to the ambient request context when no caller is passed", async () => {
      const access = defineTestRoles();
      mockGetRequestUserEmail.mockReturnValue("ambient@acme.com");
      mockGetRequestOrgId.mockReturnValue("org-ambient");
      mockExecute.mockResolvedValueOnce(joinRow("member"));

      expect(await access.resolve()).toEqual({
        status: "assigned",
        roles: ["member"],
        orgId: "org-ambient",
      });
    });

    it("is reachable through the standalone resolveAppRole for a raw descriptor", async () => {
      mockExecute.mockResolvedValueOnce(joinRow("member"));
      expect(
        await resolveAppRole(
          { appId: uniqueAppId("raw"), roles: ["member"] as const },
          CALLER,
        ),
      ).toEqual({ status: "assigned", roles: ["member"], orgId: "org1" });
    });
  });

  describe("defineAppRoles validation", () => {
    it("throws on an empty appId", () => {
      expect(() => defineAppRoles({ appId: "  ", roles: ["a"] })).toThrow(
        "appId is required",
      );
    });

    it("throws when roles is empty", () => {
      expect(() =>
        defineAppRoles({ appId: uniqueAppId("empty"), roles: [] }),
      ).toThrow("at least one role is required");
    });

    it("throws when defaultRole is not one of roles", () => {
      expect(() =>
        defineAppRoles({
          appId: uniqueAppId("bad-default"),
          roles: ["member"] as const,
          defaultRole: "admin" as any,
        }),
      ).toThrow('defaultRole "admin" is not in roles');
    });

    it("throws when the same appId is declared with a different descriptor", () => {
      const appId = uniqueAppId("dupe");
      defineAppRoles({ appId, roles: ["member"] as const });
      expect(() =>
        defineAppRoles({ appId, roles: ["member", "admin"] as const }),
      ).toThrow("already declared with a different descriptor");
    });

    it("allows re-declaring the exact same descriptor object", () => {
      const descriptor = {
        appId: uniqueAppId("same-object"),
        roles: ["member"],
      };
      defineAppRoles(descriptor);
      descriptor.roles.push("admin");
      expect(() => defineAppRoles(descriptor)).not.toThrow();
      expect(getRegisteredAppRoles(descriptor.appId)).toBe(descriptor);
    });

    it("rejects different non-enumerable permission grants on reload", async () => {
      const appId = uniqueAppId("hidden-grant");
      const first = {
        appId,
        roles: ["editor", "reviewer"] as const,
        permissions: Object.defineProperty({}, "edit", {
          value: ["editor"],
          enumerable: false,
        }),
      };
      const changed = {
        appId,
        roles: ["editor", "reviewer"] as const,
        permissions: Object.defineProperty({}, "edit", {
          value: ["reviewer"],
          enumerable: false,
        }),
      };

      const access = defineAppRoles(first);
      const guard = access.requirePermission("edit");
      mockExecute
        .mockResolvedValueOnce(joinRow("editor"))
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce(joinRow("reviewer"))
        .mockResolvedValueOnce({ rows: [] });
      await expect(
        guard({}, { ...CALLER, caller: "tool" }),
      ).resolves.toBeUndefined();
      await expect(guard({}, { ...CALLER, caller: "tool" })).rejects.toThrow(
        ForbiddenError,
      );
      expect(() => defineAppRoles(changed)).toThrow(
        `defineAppRoles: appId "${appId}" is already declared with a different descriptor`,
      );
      expect(getRegisteredAppRoles(appId)).toBe(first);
    });

    it("rejects the same getter when its receiver changes permission grants", () => {
      const appId = uniqueAppId("accessor-grant");
      const grants = new WeakMap<object, readonly string[]>();
      function getGrant(this: object) {
        return grants.get(this);
      }
      const permissions = () =>
        Object.defineProperty({}, "edit", { get: getGrant }) as Record<
          string,
          readonly string[]
        >;
      const firstPermissions = permissions();
      const changedPermissions = permissions();
      grants.set(firstPermissions, ["editor"]);
      grants.set(changedPermissions, ["reviewer"]);
      const first = {
        appId,
        roles: ["editor", "reviewer"] as const,
        permissions: firstPermissions,
      };
      const changed = { ...first, permissions: changedPermissions };

      expect(first.permissions.edit).toEqual(["editor"]);
      expect(changed.permissions.edit).toEqual(["reviewer"]);
      defineAppRoles(first);
      expect(() => defineAppRoles(first)).not.toThrow();
      expect(() => defineAppRoles(changed)).toThrow(
        `defineAppRoles: appId "${appId}" is already declared with a different descriptor`,
      );
      expect(getRegisteredAppRoles(appId)).toBe(first);
    });

    it("compares hidden properties without rejecting the same object", () => {
      const appId = uniqueAppId("hidden-equal");
      const makeDescriptor = () => ({
        appId,
        roles: ["editor"] as const,
        permissions: Object.defineProperty({}, "edit", {
          value: ["editor"],
          enumerable: false,
        }),
      });
      const first = makeDescriptor();
      defineAppRoles(first);
      expect(() => defineAppRoles(first)).not.toThrow();
      expect(() => defineAppRoles(makeDescriptor())).not.toThrow();

      const missing = { appId, roles: ["editor"] as const, permissions: {} };
      expect(() => defineAppRoles(missing)).toThrow(
        "already declared with a different descriptor",
      );
    });

    it("accepts an independently allocated equal descriptor on reload", () => {
      const appId = uniqueAppId("reload");
      const first = {
        appId,
        roles: ["editor", "reviewer"] as const,
        defaultRole: "editor" as const,
        roleLabels: { editor: "Editor", reviewer: "Reviewer" },
        permissions: { edit: ["editor"], review: ["editor", "reviewer"] },
        permissionLabels: { edit: "Edit", review: "Review" },
        label: "Roles",
      } as const;
      const reloaded = {
        label: "Roles",
        permissionLabels: { review: "Review", edit: "Edit" },
        permissions: { review: ["editor", "reviewer"], edit: ["editor"] },
        roleLabels: { reviewer: "Reviewer", editor: "Editor" },
        defaultRole: "editor" as const,
        roles: ["editor", "reviewer"] as const,
        appId,
      } as const;

      defineAppRoles(first);
      expect(getRegisteredAppRoles(appId)).toBe(first);
      expect(defineAppRoles(reloaded).descriptor).toBe(reloaded);
      expect(getRegisteredAppRoles(appId)).toBe(reloaded);
      expect(
        listRegisteredAppRoles().filter((entry) => entry.appId === appId),
      ).toEqual([reloaded]);
    });

    it.each([
      ["role addition", { roles: ["editor", "reviewer", "admin"] }],
      ["role order", { roles: ["reviewer", "editor"] }],
      ["default role", { defaultRole: "reviewer" }],
      [
        "role label",
        { roleLabels: { editor: "Writer", reviewer: "Reviewer" } },
      ],
      ["permission grant", { permissions: { review: ["reviewer"] } }],
      [
        "permission grant order",
        { permissions: { review: ["reviewer", "editor"] } },
      ],
      ["permission name", { permissions: { edit: ["editor", "reviewer"] } }],
      ["permission label", { permissionLabels: { review: "Read" } }],
      ["descriptor label", { label: "Different roles" }],
      ["undefined label", { label: undefined }],
      ["additional field", { extra: "different" }],
      ["appId whitespace", { appId: " APP_ID " }],
    ])(
      "rejects a changed %s without replacing the registry entry",
      (_change, override) => {
        const appId = uniqueAppId("changed");
        const descriptor = {
          appId,
          roles: ["editor", "reviewer"],
          defaultRole: "editor",
          roleLabels: { editor: "Editor", reviewer: "Reviewer" },
          permissions: { review: ["editor", "reviewer"] },
          permissionLabels: { review: "Review" },
          label: "Roles",
        };
        defineAppRoles(descriptor);
        const changed = {
          ...descriptor,
          ...override,
          appId: override.appId ? ` ${appId} ` : appId,
        };

        expect(() => defineAppRoles(changed)).toThrow(
          `defineAppRoles: appId "${appId}" is already declared with a different descriptor`,
        );
        expect(getRegisteredAppRoles(appId)).toBe(descriptor);
        expect(
          listRegisteredAppRoles().filter((entry) => entry.appId === appId),
        ).toEqual([descriptor]);
      },
    );

    it("distinguishes an absent field from an explicitly undefined field", () => {
      const descriptor = { appId: uniqueAppId("absent"), roles: ["editor"] };
      defineAppRoles(descriptor);
      expect(() => defineAppRoles({ ...descriptor, label: undefined })).toThrow(
        "already declared with a different descriptor",
      );
      expect(getRegisteredAppRoles(descriptor.appId)).toBe(descriptor);
    });

    it("keeps permission policies local when equal descriptors are re-declared", async () => {
      const descriptor = {
        appId: uniqueAppId("policy-reload"),
        roles: ["editor", "reviewer"],
        permissions: { edit: ["editor"] },
      };
      const strict = defineAppRoles(descriptor);
      const adminAccess = defineAppRoles(structuredClone(descriptor), {
        allowOrgAdmins: true,
      });
      mockExecute
        .mockResolvedValueOnce({
          rows: [{ roles: ["reviewer"], orgRole: "admin" }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({
          rows: [{ roles: ["reviewer"], orgRole: "admin" }],
        });

      await expect(strict.assertPermission(["edit"], CALLER)).rejects.toThrow(
        ForbiddenError,
      );
      await expect(
        adminAccess.assertPermission(["edit"], CALLER),
      ).resolves.toBeUndefined();
    });

    it("registers the descriptor for the REST layer to look up", () => {
      const access = defineTestRoles();
      expect(getRegisteredAppRoles(access.appId)).toBe(access.descriptor);
      expect(getRegisteredAppRoles("never-declared")).toBeUndefined();
    });
  });

  describe("setAppMemberRole", () => {
    const base = {
      appId: "coach",
      orgId: "org1",
      email: "AE@Acme.com",
      updatedBy: "owner@acme.com",
    };

    it("replaces the assignment set transactionally, including clearing it", async () => {
      mockEnsureAuthorizationTables.mockResolvedValueOnce(undefined);
      await setAppMemberRoles({ ...base, roles: [] });

      expect(mockEnsureAuthorizationTables).toHaveBeenCalledTimes(1);
      expect(
        mockEnsureAuthorizationTables.mock.invocationCallOrder[0],
      ).toBeLessThan(mockExecute.mock.invocationCallOrder[0]);

      const sqls = mockExecute.mock.calls.map(([c]) => String(c.sql));
      expect(sqls[0]).toContain("DELETE FROM app_member_roles");
      expect(mockExecute.mock.calls[0][0].args).toEqual([
        "org1",
        "coach",
        "ae@acme.com",
      ]);
      expect(
        sqls.filter((s) => s.includes("INSERT INTO app_member_roles")),
      ).toHaveLength(0);
      expect(sqls.some((s) => s.includes("DELETE FROM authz_tuples"))).toBe(
        true,
      );
    });

    it("atomically inserts multiple assignments", async () => {
      await setAppMemberRoles({ ...base, roles: ["member", "coach-admin"] });

      const inserts = mockExecute.mock.calls.filter(([c]) =>
        String(c.sql).includes("INSERT INTO app_member_roles"),
      );
      expect(inserts).toHaveLength(2);
      expect(inserts[0][0].args).toEqual(
        expect.arrayContaining(["org1", "coach", "ae@acme.com", "member"]),
      );
      expect(inserts[1][0].args).toEqual(
        expect.arrayContaining(["org1", "coach", "ae@acme.com", "coach-admin"]),
      );
      const tupleInserts = mockExecute.mock.calls.filter(([c]) =>
        String(c.sql).includes("INSERT INTO authz_tuples"),
      );
      expect(tupleInserts.length).toBeGreaterThanOrEqual(2);
    });

    it("keeps the singular setter as a compatibility alias", async () => {
      await setAppMemberRole({ ...base, role: "member" });

      const inserts = mockExecute.mock.calls.filter(([c]) =>
        String(c.sql).includes("INSERT INTO app_member_roles"),
      );
      expect(inserts).toHaveLength(1);
      expect(inserts[0][0].args).toEqual(
        expect.arrayContaining(["org1", "coach", "ae@acme.com", "member"]),
      );
    });
  });

  describe("listAppMemberRoles", () => {
    it("returns assignments only for current members of one app in one org", async () => {
      mockExecute.mockResolvedValueOnce({
        rows: [
          { email: "ae@acme.com", roles: ["member"] },
          { email: "boss@acme.com", roles: ["coach-admin"] },
        ],
      });

      expect(await listAppMemberRoles("coach", "org1")).toEqual([
        { email: "ae@acme.com", roles: ["member"] },
        { email: "boss@acme.com", roles: ["coach-admin"] },
      ]);
      const { sql, args } = mockExecute.mock.calls[0][0];
      expect(sql).toContain("INNER JOIN org_members");
      expect(sql).toContain("LOWER(m.email) = LOWER(r.email)");
      expect(args).toEqual(["org1", "coach"]);
    });
  });

  describe("an explicitly absent identity is not an unspecified one", () => {
    it("does not fall back to ambient identity when userEmail is null", async () => {
      mockGetRequestUserEmail.mockReturnValue("someone-else@acme.com");
      mockGetRequestOrgId.mockReturnValue("org1");
      const roles = defineTestRoles();

      expect(await roles.resolve({ userEmail: null, orgId: "org1" })).toEqual({
        status: "no-identity",
      });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("does not fall back to ambient org when orgId is null", async () => {
      mockGetRequestOrgId.mockReturnValue("org1");
      const roles = defineTestRoles();

      expect(
        await roles.resolve({ userEmail: "ae@acme.com", orgId: null }),
      ).toEqual({ status: "no-org" });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it("still falls back to ambient identity when the caller says nothing", async () => {
      mockGetRequestUserEmail.mockReturnValue("ae@acme.com");
      mockGetRequestOrgId.mockReturnValue("org1");
      mockExecute.mockResolvedValueOnce(joinRow("coach-admin"));
      const roles = defineTestRoles();

      expect(await roles.resolve()).toEqual({
        status: "assigned",
        roles: ["coach-admin"],
        orgId: "org1",
      });
    });
  });

  describe("permission override cache", () => {
    it("caches getAppPermissionOverrides and invalidates on setAppPermissionRoles", async () => {
      mockExecute
        .mockResolvedValueOnce({
          rows: [
            {
              permission: "forms.edit",
              roles_json: JSON.stringify(["editor"]),
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      expect(await getAppPermissionOverrides("forms", "org1")).toEqual({
        "forms.edit": ["editor"],
      });
      expect(await getAppPermissionOverrides("forms", "org1")).toEqual({
        "forms.edit": ["editor"],
      });
      expect(mockExecute).toHaveBeenCalledTimes(1);

      await setAppPermissionRoles({
        appId: "forms",
        orgId: "org1",
        permission: "forms.edit",
        roles: null,
        updatedBy: "admin@acme.com",
      });
      expect(await getAppPermissionOverrides("forms", "org1")).toEqual({});
      expect(mockExecute).toHaveBeenCalledTimes(3);
    });
  });

  describe("requireAny rejects a guard that can never match", () => {
    it("throws when no accepted role is given", () => {
      const roles = defineTestRoles();
      expect(() => roles.requireAny()).toThrow(/at least one accepted role/);
    });

    it("throws when an accepted role is not in the declared vocabulary", () => {
      const roles = defineTestRoles();
      const requireAny = roles.requireAny as (...r: string[]) => unknown;
      expect(() => requireAny("coach-admin", "nope")).toThrow(
        /undeclared role\(s\) nope/,
      );
    });
  });
});
