import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  roles: [] as string[],
  orgRole: "member",
  member: true,
  federated: false,
  overrides: [] as { permission: string; roles_json: string }[],
  execute: vi.fn(),
  getRequestOrgId: vi.fn(),
  getRequestUserEmail: vi.fn(),
  isStandaloneDispatchRuntime: vi.fn(),
  validateFederatedOrganizationMembershipForCurrentRequest: vi.fn(),
}));

vi.mock("../../../../core/src/db/client.js", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));
vi.mock("../../../../core/src/org/federation.js", () => ({
  validateFederatedOrganizationMembershipForCurrentRequest:
    mocks.validateFederatedOrganizationMembershipForCurrentRequest,
}));
vi.mock("@agent-native/core/org", async () => ({
  ...(await import("../../../../core/src/org/app-roles.js")),
  isMissingOrganizationTableError: (error: unknown) =>
    /(?:organizations|org_members).*does not exist/i.test(String(error)),
  isStandaloneDispatchRuntime: mocks.isStandaloneDispatchRuntime,
  validateFederatedOrganizationMembershipForCurrentRequest:
    mocks.validateFederatedOrganizationMembershipForCurrentRequest,
}));
vi.mock("@agent-native/core/server", () => ({
  getRequestOrgId: mocks.getRequestOrgId,
  getRequestUserEmail: mocks.getRequestUserEmail,
}));

import { ForbiddenError } from "@agent-native/core/sharing";

import { invalidateMemberOrgCaches } from "../../../../core/src/org/request-org-cache.js";
import {
  appObjectId,
  compileWorkspaceAuthorizationModel,
  runFgaYamlSuite,
} from "../../../../core/src/authorization/index.js";
import {
  authorizeDispatchAdmin,
  authorizeOrgOwnerOrAdmin,
  dispatchPermissions,
} from "./app-roles.js";

const context = {
  caller: "http" as const,
  orgId: "org-1",
  userEmail: "member@example.test",
};

describe("authorizeDispatchAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateMemberOrgCaches();
    mocks.roles = [];
    mocks.orgRole = "member";
    mocks.member = true;
    mocks.federated = false;
    mocks.overrides = [];
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => ({
      rows: sql.includes("app_permission_overrides")
        ? mocks.overrides
        : mocks.member
          ? [
              {
                roles: mocks.roles,
                orgRole: mocks.orgRole,
                identityAuthority: mocks.federated
                  ? "https://hub.example.test"
                  : null,
                identityId: mocks.federated ? "org_hub" : null,
              },
            ]
          : [],
    }));
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: true, role: "member" },
    );
    mocks.getRequestOrgId.mockReturnValue(undefined);
    mocks.getRequestUserEmail.mockReturnValue(undefined);
    mocks.isStandaloneDispatchRuntime.mockReturnValue(false);
  });

  it("denies an organization member without the Dispatch admin role", async () => {
    await expect(authorizeDispatchAdmin({}, context)).rejects.toThrow(
      "Requires dispatch permission administer",
    );
  });

  it.each(["owner", "admin"])(
    "allows an organization %s without app roles through the shared policy",
    async (role) => {
      mocks.orgRole = role;
      mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
        { active: true, role },
      );
      await expect(
        authorizeDispatchAdmin({}, context),
      ).resolves.toBeUndefined();
      expect(mocks.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          args: ["dispatch", "org-1", "member@example.test"],
        }),
      );
    },
  );

  it("uses the identity hub role over a stale local organization admin role", async () => {
    mocks.federated = true;
    mocks.orgRole = "admin";
    await expect(authorizeDispatchAdmin({}, context)).rejects.toThrow(
      "Requires dispatch permission administer",
    );
  });

  it("allows an organization admin granted by the identity hub", async () => {
    mocks.federated = true;
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: true, role: "admin" },
    );
    await expect(authorizeDispatchAdmin({}, context)).resolves.toBeUndefined();
    expect(
      mocks.validateFederatedOrganizationMembershipForCurrentRequest,
    ).toHaveBeenCalledTimes(2);
  });

  it("denies a stale linked organization admin", async () => {
    mocks.orgRole = "admin";
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: false, role: null },
    );
    await expect(authorizeDispatchAdmin({}, context)).rejects.toThrow(
      "active organization membership",
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("allows standalone administration when the org schema is absent", async () => {
    mocks.isStandaloneDispatchRuntime.mockReturnValue(true);
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockRejectedValue(
      new Error('relation "org_members" does not exist'),
    );
    await expect(authorizeDispatchAdmin({}, context)).resolves.toBeUndefined();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("allows a member with the Dispatch admin role", async () => {
    mocks.roles = ["admin"];
    await expect(authorizeDispatchAdmin({}, context)).resolves.toBeUndefined();
  });

  it("honors a permission override for an app admin", async () => {
    mocks.roles = ["admin"];
    mocks.overrides = [{ permission: "administer", roles_json: "[]" }];
    await expect(authorizeDispatchAdmin({}, context)).rejects.toThrow(
      "Requires dispatch permission administer",
    );
  });

  it("allows authenticated personal-mode administration", async () => {
    await expect(
      authorizeDispatchAdmin({}, { ...context, orgId: null }),
    ).resolves.toBeUndefined();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("denies an unauthenticated caller", async () => {
    await expect(
      authorizeDispatchAdmin({}, { ...context, userEmail: undefined }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("authorizeOrgOwnerOrAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateMemberOrgCaches();
    mocks.isStandaloneDispatchRuntime.mockReturnValue(false);
  });

  it("denies a Dispatch admin who is only an organization member", async () => {
    mocks.roles = ["admin"];
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: true, role: "member" },
    );
    await expect(authorizeOrgOwnerOrAdmin({}, context)).rejects.toThrow(
      "Only organization owners and admins",
    );
  });

  it.each(["owner", "admin"])("allows an organization %s", async (role) => {
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: true, role },
    );
    await expect(
      authorizeOrgOwnerOrAdmin({}, context),
    ).resolves.toBeUndefined();
  });

  it("denies an inactive membership", async () => {
    mocks.validateFederatedOrganizationMembershipForCurrentRequest.mockResolvedValue(
      { active: false, role: null },
    );
    await expect(authorizeOrgOwnerOrAdmin({}, context)).rejects.toThrow(
      "requires active organization membership",
    );
  });

  it("lets a signed-in user without an organization manage their own scope", async () => {
    await expect(
      authorizeOrgOwnerOrAdmin({}, { ...context, orgId: null } as never),
    ).resolves.toBeUndefined();
    await expect(
      authorizeOrgOwnerOrAdmin({}, { ...context, userEmail: "" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("dispatchPermissions manifest", () => {
  it("passes its OpenFGA .fga.yaml conformance suite", async () => {
    const workspace = compileWorkspaceAuthorizationModel([
      dispatchPermissions.fragment,
    ]);
    const dispatchObj = `app_dispatch:${appObjectId("org-1", "dispatch")}`;
    const yaml = `
name: dispatch-permissions
tuples:
  - user: user:org-admin@example.test
    relation: admin
    object: org:org-1
  - user: user:dispatch-admin@example.test
    relation: member
    object: org:org-1
  - user: user:member@example.test
    relation: member
    object: org:org-1
  - user: org:org-1
    relation: org
    object: ${dispatchObj}
  - user: user:dispatch-admin@example.test
    relation: role_admin
    object: ${dispatchObj}
tests:
  - name: dispatch admin grants administer
    check:
      - user: user:dispatch-admin@example.test
        object: ${dispatchObj}
        assertions:
          role_admin: true
          perm_administer: true
  - name: org admin bypasses app role via allowOrgAdmins
    check:
      - user: user:org-admin@example.test
        object: ${dispatchObj}
        assertions:
          perm_administer: true
  - name: plain member without role binding is denied
    check:
      - user: user:member@example.test
        object: ${dispatchObj}
        assertions:
          role_admin: false
          perm_administer: false
`;

    const result = await runFgaYamlSuite(workspace.model, yaml);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(5);
  });
});
