import {
  appObjectId,
  getCompiledWorkspaceAuthorizationModel,
  runFgaYamlSuite,
} from "@agent-native/core/authorization";
import { describe, expect, it } from "vitest";

import { formsPermissions } from "./app-roles.js";

describe("formsPermissions manifest", () => {
  it("compiles and registers forms in the workspace authorization model", () => {
    expect(formsPermissions.appId).toBe("forms");
    const workspace = getCompiledWorkspaceAuthorizationModel();
    expect(
      workspace.model.type_definitions.some((t) => t.type === "app_forms"),
    ).toBe(true);
    expect(workspace.dsl).toContain("type app_forms");
    expect(workspace.dsl).toContain(
      "define role_reviewer: [user, service_principal, group#member, org#member] or role_editor",
    );
    expect(workspace.dsl).toContain(
      "define perm_forms_edit: role_editor or creator or admin from org",
    );
  });

  it("passes its OpenFGA .fga.yaml conformance suite", async () => {
    const workspace = getCompiledWorkspaceAuthorizationModel();
    const formsObj = `app_forms:${appObjectId("acme", "forms")}`;
    const yaml = `
name: forms-permissions
tuples:
  - user: user:org-admin@acme.com
    relation: admin
    object: org:acme
  - user: user:editor@acme.com
    relation: member
    object: org:acme
  - user: user:reviewer@acme.com
    relation: member
    object: org:acme
  - user: user:member@acme.com
    relation: member
    object: org:acme
  - user: org:acme
    relation: org
    object: ${formsObj}
  - user: user:editor@acme.com
    relation: role_editor
    object: ${formsObj}
  - user: user:reviewer@acme.com
    relation: role_reviewer
    object: ${formsObj}
tests:
  - name: editor implies reviewer and grants edit and review
    check:
      - user: user:editor@acme.com
        object: ${formsObj}
        assertions:
          role_editor: true
          role_reviewer: true
          perm_forms_edit: true
          perm_forms_review: true
  - name: reviewer grants review but denies edit
    check:
      - user: user:reviewer@acme.com
        object: ${formsObj}
        assertions:
          role_reviewer: true
          role_editor: false
          perm_forms_review: true
          perm_forms_edit: false
  - name: org admin bypasses app role via allowOrgAdmins
    check:
      - user: user:org-admin@acme.com
        object: ${formsObj}
        assertions:
          perm_forms_edit: true
          perm_forms_review: true
  - name: plain org member without binding is denied
    check:
      - user: user:member@acme.com
        object: ${formsObj}
        assertions:
          perm_forms_edit: false
          perm_forms_review: false
`;

    const result = await runFgaYamlSuite(workspace.model, yaml);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(12);
  });
});
