import { beforeEach, describe, expect, it } from "vitest";

import {
  evaluateBoundedOpenFgaCheck,
  evaluateBoundedOpenFgaExpand,
  parseFgaYamlSuite,
  runFgaYamlSuite,
} from "./fga-yaml-runner.js";
import {
  appObjectId,
  clearRegisteredAppPermissionsForTests,
  compileAppPermissionManifest,
  compileWorkspaceAuthorizationModel,
  defineAppPermissions,
  getCompiledWorkspaceAuthorizationModel,
  getRegisteredAppPermissions,
  InvalidAuthorizationModelError,
  listRegisteredAppPermissions,
} from "./index.js";

const formsManifest = {
  appId: "forms",
  label: "Forms",
  labelKey: "apps.forms.label",
  roles: {
    editor: {
      label: "Editor",
      labelKey: "apps.forms.roles.editor",
      implies: ["reviewer"],
    },
    reviewer: {
      label: "Reviewer",
      labelKey: "apps.forms.roles.reviewer",
    },
  },
  permissions: {
    "forms.edit": {
      roles: ["editor"],
      label: "Edit forms",
      labelKey: "apps.forms.permissions.edit",
    },
    "forms.review": {
      roles: ["reviewer"],
      label: "Review responses",
      labelKey: "apps.forms.permissions.review",
    },
  },
  resources: {
    form: {
      label: "Form",
      levels: ["viewer", "commenter", "editor", "admin"] as const,
      allowPublic: true,
    },
  },
  legacyRoleAliases: {
    writer: "editor",
  },
};

const dispatchManifest = {
  appId: "dispatch",
  label: "Dispatch",
  allowOrgAdmins: false,
  roles: {
    operator: { label: "Operator" },
  },
  permissions: {
    "dispatch.admin": {
      roles: ["operator"],
      label: "Administer Dispatch",
    },
  },
};

describe("authorization manifest & OpenFGA compiler", () => {
  beforeEach(() => {
    clearRegisteredAppPermissionsForTests();
  });

  it("compiles a manifest with admins-only default, role implies, and UI catalog", () => {
    const fragment = compileAppPermissionManifest(formsManifest);

    expect(fragment.typeName).toBe("app_forms");
    expect(fragment.catalog.defaultOrgAccess).toBe("admins-only");
    expect(fragment.catalog.allowOrgAdmins).toBe(true);
    expect(fragment.catalog.legacyRoleAliases).toEqual({ writer: "editor" });

    const roleEntries = fragment.catalog.relations.filter(
      (r) => r.classification === "assignable_role",
    );
    expect(roleEntries.map((r) => r.relation)).toEqual([
      "role_editor",
      "role_reviewer",
    ]);

    const workspace = compileWorkspaceAuthorizationModel([
      formsManifest,
      dispatchManifest,
    ]);
    expect(workspace.modelId).toMatch(/^fga_[0-9a-f]{24}$/);
    expect(workspace.dsl).toContain("type app_forms");
    expect(workspace.dsl).toContain("type app_dispatch");
    expect(workspace.dsl).toContain(
      "define role_reviewer: [user, service_principal, group#member, org#member] or role_editor",
    );
    expect(workspace.dsl).toContain(
      "define perm_forms_edit: role_editor or creator or admin from org",
    );
    expect(workspace.dsl).toContain(
      "define perm_dispatch_admin: role_operator or creator",
    );
  });

  it("rejects colliding normalized appIds, role cycles, and invalid references", () => {
    expect(() =>
      compileWorkspaceAuthorizationModel([
        {
          appId: "my-app",
          label: "My App",
          roles: { member: { label: "Member" } },
        },
        {
          appId: "my_app",
          label: "My App 2",
          roles: { member: { label: "Member" } },
        },
      ]),
    ).toThrowError(expect.objectContaining({ code: "manifest_collision" }));

    expect(() =>
      compileAppPermissionManifest({
        appId: "cyclic",
        label: "Cyclic",
        roles: {
          a: { label: "A", implies: ["b"] },
          b: { label: "B", implies: ["a"] },
        },
      }),
    ).toThrowError(expect.objectContaining({ code: "cycle_detected" }));

    expect(() =>
      compileAppPermissionManifest({
        appId: "bad-alias",
        label: "Bad Alias",
        roles: { viewer: { label: "Viewer" } },
        legacyRoleAliases: { old: "missing" },
      }),
    ).toThrowError(expect.objectContaining({ code: "unknown_relation" }));

    expect(() =>
      compileAppPermissionManifest({
        appId: "bad-roles",
        label: "Bad Roles",
        roles: {
          "team-lead": { label: "Team Lead" },
          team_lead: { label: "Team Lead 2" },
        },
      }),
    ).toThrowError(expect.objectContaining({ code: "manifest_collision" }));
  });

  it("enforces additive evolution when compiling against a previous model", () => {
    const v1 = compileWorkspaceAuthorizationModel([formsManifest]);
    expect(() =>
      compileWorkspaceAuthorizationModel([formsManifest, dispatchManifest], {
        previousModel: v1.model,
      }),
    ).not.toThrow();

    expect(() =>
      compileWorkspaceAuthorizationModel([dispatchManifest], {
        previousModel: v1.model,
      }),
    ).toThrowError(expect.objectContaining({ code: "breaking_evolution" }));
  });

  it("supports process registration and HMR replacement by content hash", () => {
    const forms = defineAppPermissions(formsManifest);
    expect(forms.roleRelation("editor")).toBe("role_editor");
    expect(forms.permissionRelation("forms.edit")).toBe("perm_forms_edit");
    expect(() => forms.roleRelation("missing" as "editor")).toThrow(
      InvalidAuthorizationModelError,
    );

    const model1 = getCompiledWorkspaceAuthorizationModel();
    expect(getRegisteredAppPermissions("forms")?.appId).toBe("forms");
    expect(listRegisteredAppPermissions()).toHaveLength(1);
    expect(getCompiledWorkspaceAuthorizationModel()).toBe(model1);

    defineAppPermissions({
      ...formsManifest,
      roles: {
        ...formsManifest.roles,
        approver: { label: "Approver" },
      },
    });
    const model2 = getCompiledWorkspaceAuthorizationModel();
    expect(model2.modelId).not.toBe(model1.modelId);
    expect(model2.dsl).toContain("role_approver");
  });

  it("passes an OpenFGA .fga.yaml conformance suite across org, groups, service principals, and apps", async () => {
    const compiled = compileWorkspaceAuthorizationModel([
      formsManifest,
      dispatchManifest,
    ]);
    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;
    const dispatchObj = `app_dispatch:${appObjectId("acme", "dispatch")}`;

    const yaml = `
name: agent-native-tier1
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
  - user: user:bob@acme.com
    relation: member
    object: org:acme
  - user: service_principal:acme/nightly
    relation: member
    object: org:acme
  - user: org:acme
    relation: org
    object: group:acme/ops
  - user: user:alice@acme.com
    relation: member
    object: group:acme/ops
  - user: service_principal:acme/nightly
    relation: member
    object: group:acme/ops
  - user: org:acme
    relation: org
    object: ${formsObj}
  - user: user:creator@acme.com
    relation: creator
    object: ${formsObj}
  - user: group:acme/ops#member
    relation: role_editor
    object: ${formsObj}
  - user: org:acme
    relation: org
    object: ${dispatchObj}
  - user: user:creator@acme.com
    relation: creator
    object: ${dispatchObj}
  - user: user:alice@acme.com
    relation: role_operator
    object: ${dispatchObj}
  - user: org:acme
    relation: org
    object: connection:acme/bq
  - user: group:acme/ops#member
    relation: allowed_user
    object: connection:acme/bq
tests:
  - name: org hierarchy and roles
    check:
      - user: user:owner@acme.com
        object: org:acme
        assertions:
          can_manage_a2a_secret: true
          can_manage_org: true
          member: true
      - user: user:admin@acme.com
        object: org:acme
        assertions:
          can_manage_a2a_secret: false
          can_manage_org: true
          member: true
      - user: user:bob@acme.com
        object: org:acme
        assertions:
          can_manage_org: false
          member: true
  - name: app permissions, implies, group, service principal, and creator
    check:
      - user: user:alice@acme.com
        object: ${formsObj}
        assertions:
          can_access: true
          role_editor: true
          role_reviewer: true
          perm_forms_edit: true
          perm_forms_review: true
      - user: service_principal:acme/nightly
        object: ${formsObj}
        assertions:
          can_access: true
          perm_forms_edit: true
      - user: user:bob@acme.com
        object: ${formsObj}
        assertions:
          can_access: false
          perm_forms_review: false
      - user: user:admin@acme.com
        object: ${formsObj}
        assertions:
          can_access: true
          perm_forms_edit: true
      - user: user:creator@acme.com
        object: ${formsObj}
        assertions:
          can_access: true
          perm_forms_edit: true
      - user: user:admin@acme.com
        object: ${dispatchObj}
        assertions:
          can_access: true
          perm_dispatch_admin: false
      - user: user:alice@acme.com
        object: ${dispatchObj}
        assertions:
          can_access: true
          perm_dispatch_admin: true
  - name: org-wide baseline grant via contextual tuple and connection access
    check:
      - user: user:bob@acme.com
        object: ${formsObj}
        contextual_tuples:
          - user: org:acme#member
            relation: role_reviewer
            object: ${formsObj}
        assertions:
          can_access: true
          role_reviewer: true
          perm_forms_review: true
          perm_forms_edit: false
      - user: user:alice@acme.com
        object: connection:acme/bq
        assertions:
          can_use: true
      - user: user:bob@acme.com
        object: connection:acme/bq
        assertions:
          can_use: false
`;

    const result = await runFgaYamlSuite(compiled.model, yaml);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(result.total);
    expect(result.total).toBeGreaterThan(20);

    const expand = evaluateBoundedOpenFgaExpand(
      compiled.model,
      [
        {
          user: "group:acme/ops#member",
          relation: "role_editor",
          object: formsObj,
        },
        {
          user: "user:creator@acme.com",
          relation: "creator",
          object: formsObj,
        },
      ],
      { relation: "perm_forms_edit", object: formsObj },
    );
    expect(expand.kind).toBe("union");
  });

  it("compiles defaultOrgAccess all-members and rejects invalid tuples or empty suites", async () => {
    const allMembers = compileWorkspaceAuthorizationModel([
      {
        appId: "wiki",
        label: "Wiki",
        defaultOrgAccess: "all-members",
        roles: { editor: { label: "Editor" } },
      },
    ]);
    expect(allMembers.dsl).toContain("member from org");

    await expect(
      runFgaYamlSuite(allMembers.model, "name: empty\ntests: []\n"),
    ).rejects.toThrowError(
      expect.objectContaining({ code: "invalid_manifest" }),
    );

    await expect(
      runFgaYamlSuite(
        allMembers.model,
        `
tuples:
  - user: user:a@acme.com
    relaton: org
    object: org:acme
tests:
  - name: bad key
    check:
      - user: user:a@acme.com
        object: org:acme
        assertions:
          member: true
`,
      ),
    ).rejects.toThrowError(
      expect.objectContaining({ code: "invalid_manifest" }),
    );

    await expect(
      runFgaYamlSuite(
        allMembers.model,
        `
tuples:
  - user: service_principal:acme/bot
    relation: owner
    object: org:acme
tests:
  - name: disallowed subject type
    check:
      - user: service_principal:acme/bot
        object: org:acme
        assertions:
          owner: true
`,
      ),
    ).rejects.toThrowError(expect.objectContaining({ code: "invalid_ref" }));
  });

  it("rejects unknown manifest keys, unknown YAML keys, userset objects, and invalid models", async () => {
    expect(() =>
      compileAppPermissionManifest({
        ...formsManifest,
        allowOrgAdmin: false,
      } as unknown as typeof formsManifest),
    ).toThrow();

    expect(() =>
      parseFgaYamlSuite(`
tests:
  - name: typo in check
    check:
      - user: user:a@acme.com
        object: org:acme
        contextual_tuple: []
        assertions:
          member: true
`),
    ).toThrowError(expect.objectContaining({ code: "invalid_manifest" }));

    const compiled = compileWorkspaceAuthorizationModel([formsManifest]);
    expect(() =>
      evaluateBoundedOpenFgaCheck(
        compiled.model,
        [
          {
            user: "user:a@acme.com",
            relation: "member",
            object: "org:acme#member",
          },
        ],
        {
          user: "user:a@acme.com",
          relation: "member",
          object: "org:acme",
        },
      ),
    ).toThrowError(expect.objectContaining({ code: "invalid_ref" }));

    expect(() =>
      evaluateBoundedOpenFgaCheck(compiled.model, [], {
        user: "user:a@acme.com",
        relation: "member",
        object: "org:*",
      }),
    ).toThrowError(expect.objectContaining({ code: "invalid_ref" }));

    expect(() =>
      evaluateBoundedOpenFgaExpand(compiled.model, [], {
        relation: "member",
        object: "org:acme#member",
      }),
    ).toThrowError(expect.objectContaining({ code: "invalid_ref" }));

    await expect(
      runFgaYamlSuite(
        { schema_version: "1.0" as "1.1", type_definitions: [] },
        `
tests:
  - name: bad model
    check:
      - user: user:a@acme.com
        object: org:acme
        assertions:
          member: true
`,
      ),
    ).rejects.toThrow();
  });
});
