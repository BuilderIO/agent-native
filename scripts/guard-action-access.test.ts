import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  findActionAccessProblems,
  isCheckedSourcePath,
} from "./guard-action-access.js";

const FILE = "templates/forms/actions/example.ts";

function allLines(source: string) {
  return new Set(source.split("\n").map((_, index) => index + 1));
}

function flagged(source: string, added = allLines(source)) {
  return findActionAccessProblems(FILE, source, added).map(
    (finding) => `${finding.line}: ${finding.problem}`,
  );
}

void describe("action access guard", () => {
  void it("flags a new action without an access policy", () => {
    const source = [
      "export default defineAction({",
      '  description: "Do something.",',
      "  run: async () => ({ ok: true }),",
      "});",
    ].join("\n");
    assert.deepEqual(flagged(source), ["1: missing-action-access"]);
  });

  void it("accepts all valid access scopes and resource config", () => {
    const source = [
      'export const a = defineAction({ access: { scope: "public" }, run });',
      'export const b = defineAction({ access: { scope: "authenticated" }, run });',
      'export const c = defineAction({ access: { scope: "app", permission: "forms.edit" }, run });',
      'export const d = defineAction({ access: { scope: "org" }, run });',
      'export const e = defineAction({ access: { scope: "scoped-in-handler" }, run });',
      'export const f = defineAction({ access: { scope: "resource", resource: { type: "form", idFrom: "id", level: "editor" } }, run });',
    ].join("\n");
    assert.deepEqual(flagged(source), []);
  });

  void it("flags invalid access.scope values and missing scope", () => {
    const source = [
      "export default defineAction({",
      '  access: { scope: "everyone" },',
      "  run,",
      "});",
      "export const empty = defineAction({",
      "  access: {},",
      "  run,",
      "});",
      "export const undef = defineAction({",
      "  access: { scope: undefined },",
      "  run,",
      "});",
    ].join("\n");
    assert.deepEqual(flagged(source), [
      "2: invalid-access-scope",
      "6: invalid-access-scope",
      "10: invalid-access-scope",
    ]);
  });

  void it("flags scope resource without a resource config", () => {
    const source = [
      "export default defineAction({",
      '  access: { scope: "resource" },',
      "  run,",
      "});",
    ].join("\n");
    assert.deepEqual(flagged(source), ["2: missing-resource-config"]);
  });

  void it("accepts the documented opt-out pragma", () => {
    const source = [
      "// guard:allow-no-action-access — internal fixture action",
      "export default defineAction({ run });",
    ].join("\n");
    assert.deepEqual(flagged(source), []);
  });

  void it("ignores edited existing actions whose opening line was not added", () => {
    const source = [
      "export default defineAction({",
      "  run: async () => ({ ok: true, extra: 1 }),",
      "});",
    ].join("\n");
    assert.deepEqual(flagged(source, new Set([2])), []);
  });

  void it("fails closed on uninspectable options and undefined access", () => {
    const source = [
      "export const a = defineAction(opts);",
      "export const b = defineAction({ ...shared, run });",
      "export const c = defineAction({ access: undefined, run });",
    ].join("\n");
    assert.deepEqual(flagged(source), [
      "1: missing-action-access",
      "2: missing-action-access",
      "3: missing-action-access",
    ]);
  });

  void it("tracks destructured defineAction aliases and resolves aliased access objects", () => {
    const source = [
      "const { defineAction: makeAction } = coreAction;",
      "const { defineAction } = coreAction;",
      "const noPolicy = {};",
      'const validPolicy = { scope: "org" };',
      "export const a = makeAction({ run });",
      "export const b = defineAction({ access: noPolicy, run });",
      "export const c = defineAction({ access: validPolicy, run });",
      "export const d = defineAction({ access: dynamicPolicy(), run });",
    ].join("\n");
    assert.deepEqual(flagged(source), [
      "5: missing-action-access",
      "6: invalid-access-scope",
      "8: missing-action-access",
    ]);
  });

  void it("fails closed when later spreads or computed keys can override access, scope, or resource", () => {
    const source = [
      'export const a = defineAction({ access: { scope: "org" }, ...sharedOptions, run });',
      'export const b = defineAction({ ...sharedOptions, access: { scope: "org" }, run });',
      'export const c = defineAction({ access: { scope: "org" }, [dynamicKey]: undefined, run });',
      'export const d = defineAction({ access: { scope: "org", ...overrides }, run });',
      'export const e = defineAction({ access: { scope: "resource", resource: { type: "form", idFrom: "id", level: "editor" }, ...overrides }, run });',
    ].join("\n");
    assert.deepEqual(flagged(source), [
      "1: invalid-access-scope",
      "3: invalid-access-scope",
      "4: invalid-access-scope",
      "5: invalid-access-scope",
    ]);
  });

  void it("scopes paths like other action guards", () => {
    assert.equal(isCheckedSourcePath("templates/forms/actions/x.ts"), true);
    assert.equal(
      isCheckedSourcePath("packages/core/src/authorization/actions/x.ts"),
      true,
    );
    assert.equal(
      isCheckedSourcePath("templates/forms/actions/x.spec.ts"),
      false,
    );
    assert.equal(isCheckedSourcePath("scripts/example.ts"), false);
  });
});
