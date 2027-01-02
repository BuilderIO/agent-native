import { expect, it } from "vitest";

import {
  isSelfScopedUsageRead,
  usageOrgPredicate,
  usageOrgScope,
} from "./org-scope.js";

it.each([
  [[" VIEWER@Example.test "], " viewer@EXAMPLE.TEST ", true],
  [["other@example.test"], "viewer@example.test", false],
  [["viewer@example.test", "other@example.test"], "viewer@example.test", false],
  [
    ["viewer@example.test", "viewer@example.test"],
    "viewer@example.test",
    false,
  ],
  [[], "viewer@example.test", false],
  [[" "], " ", false],
] as const)(
  "identifies self-only usage for %j and %s",
  (owners, viewer, expected) => {
    expect(isSelfScopedUsageRead(owners, viewer)).toBe(expected);
  },
);

it.each([null, undefined, "", "  "])(
  "omits a missing org predicate without adding a legacy exception (%s)",
  (orgId) => {
    const options = { orgId, selfScoped: true };
    expect(usageOrgPredicate(options)).toBeNull();
    expect(usageOrgScope(options)).toEqual({ where: "", args: [] });
  },
);

it.each([
  [false, "org_id = ?"],
  [true, "(org_id = ? OR org_id IS NULL)"],
] as const)(
  "binds the tenant and includes unattributed rows only for self reads (%s)",
  (selfScoped, where) => {
    const options = { orgId: "  org'one  ", selfScoped };
    const args = ["org'one"];
    const predicate = usageOrgPredicate(options);
    expect(predicate?.sql).toBe(where);
    expect(predicate?.args).toEqual(args);
    expect(usageOrgScope(options)).toEqual({ where, args });
  },
);
