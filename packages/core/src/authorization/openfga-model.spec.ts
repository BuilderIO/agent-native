import { describe, expect, it } from "vitest";

import {
  checkAdditiveModelEvolution,
  CORE_OPENFGA_TYPE_DEFINITIONS,
  formatOpenFgaObject,
  formatOpenFgaSubject,
  hashAuthorizationModel,
  InvalidAuthorizationModelError,
  parseOpenFgaRef,
  renderOpenFgaDsl,
  validateBoundedOpenFgaModel,
  type OpenFgaAuthorizationModel,
} from "./openfga-model.js";

describe("openfga-model", () => {
  it("formats and parses object, subject, userset, and wildcard refs", () => {
    expect(formatOpenFgaObject("app_forms", "acme/forms")).toBe(
      "app_forms:acme/forms",
    );
    expect(formatOpenFgaSubject("user", "alice@acme.com")).toBe(
      "user:alice@acme.com",
    );
    expect(formatOpenFgaSubject("group", "acme/sales", "member")).toBe(
      "group:acme/sales#member",
    );
    expect(formatOpenFgaSubject("user", "*")).toBe("user:*");

    expect(parseOpenFgaRef("group:acme/sales#member")).toEqual({
      type: "group",
      id: "acme/sales",
      relation: "member",
    });
    expect(parseOpenFgaRef("user:*")).toEqual({
      type: "user",
      id: "*",
      wildcard: true,
    });
    expect(parseOpenFgaRef("service_principal:acme/nightly")).toEqual({
      type: "service_principal",
      id: "acme/nightly",
    });

    expect(() => formatOpenFgaObject("BadType", "1")).toThrow(
      InvalidAuthorizationModelError,
    );
    expect(() => formatOpenFgaObject("org", "*")).toThrow(
      InvalidAuthorizationModelError,
    );
    expect(() => formatOpenFgaSubject("user", "*", "member")).toThrow(
      InvalidAuthorizationModelError,
    );
    expect(() => parseOpenFgaRef("user:alice with spaces")).toThrow(
      InvalidAuthorizationModelError,
    );
  });

  it("validates the core OpenFGA 1.1 definitions and renders deterministic DSL", () => {
    const model: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [...CORE_OPENFGA_TYPE_DEFINITIONS],
    };

    expect(() => validateBoundedOpenFgaModel(model)).not.toThrow();

    const dsl = renderOpenFgaDsl(model);
    expect(dsl).toContain("model\n  schema 1.1");
    expect(dsl).toContain("type org");
    expect(dsl).toContain("define admin: [user] or owner");
    expect(dsl).toContain("define member: [user, service_principal] or admin");
    expect(dsl).toContain("type app_installation");
    expect(dsl).toContain("admin from org");

    const hashA = hashAuthorizationModel(model);
    const hashB = hashAuthorizationModel({
      ...model,
      id: "fga_ignored_when_hashing",
    });
    expect(hashA).toMatch(/^fga_[0-9a-f]{24}$/);
    expect(hashA).toBe(hashB);
  });

  it("rejects cycles and unbounded depth", () => {
    const cyclic: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [
        { type: "user" },
        {
          type: "node",
          relations: {
            a: { computedUserset: { relation: "b" } },
            b: { computedUserset: { relation: "a" } },
          },
        },
      ],
    };
    expect(() => validateBoundedOpenFgaModel(cyclic)).toThrowError(
      expect.objectContaining({ code: "cycle_detected" }),
    );

    const deep: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [
        { type: "user" },
        {
          type: "chain",
          relations: {
            r0: { this: {} },
            r1: { computedUserset: { relation: "r0" } },
            r2: { computedUserset: { relation: "r1" } },
            r3: { computedUserset: { relation: "r2" } },
          },
          metadata: {
            relations: {
              r0: { directly_related_user_types: [{ type: "user" }] },
            },
          },
        },
      ],
    };
    expect(() =>
      validateBoundedOpenFgaModel(deep, { maxDepth: 2 }),
    ).toThrowError(expect.objectContaining({ code: "max_depth_exceeded" }));
    expect(() =>
      validateBoundedOpenFgaModel(deep, { maxDepth: 3 }),
    ).not.toThrow();
  });

  it("detects breaking non-additive model evolution", () => {
    const base: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [...CORE_OPENFGA_TYPE_DEFINITIONS],
    };
    const additive: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [
        ...CORE_OPENFGA_TYPE_DEFINITIONS,
        {
          type: "app_notes",
          relations: {
            org: { this: {} },
          },
          metadata: {
            relations: {
              org: { directly_related_user_types: [{ type: "org" }] },
            },
          },
        },
      ],
    };
    expect(checkAdditiveModelEvolution(base, additive)).toEqual({
      compatible: true,
      breakingChanges: [],
    });

    const removedType = checkAdditiveModelEvolution(additive, base);
    expect(removedType.compatible).toBe(false);
    expect(removedType.breakingChanges).toContain('Removed type "app_notes".');

    const droppedSubjectType: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: CORE_OPENFGA_TYPE_DEFINITIONS.map((t) =>
        t.type === "group"
          ? {
              ...t,
              metadata: {
                relations: {
                  ...t.metadata?.relations,
                  member: { directly_related_user_types: [{ type: "user" }] },
                },
              },
            }
          : t,
      ),
    };
    const subjectDiff = checkAdditiveModelEvolution(base, droppedSubjectType);
    expect(subjectDiff.compatible).toBe(false);
    expect(subjectDiff.breakingChanges).toContain(
      'Removed direct subject type "service_principal" from "group.member".',
    );

    const droppedBranch: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: CORE_OPENFGA_TYPE_DEFINITIONS.map((t) =>
        t.type === "connection"
          ? {
              ...t,
              relations: {
                ...t.relations,
                can_use: {
                  union: {
                    child: [
                      { computedUserset: { relation: "owner" } },
                      { computedUserset: { relation: "allowed_user" } },
                    ],
                  },
                },
              },
            }
          : t,
      ),
    };
    const branchDiff = checkAdditiveModelEvolution(base, droppedBranch);
    expect(branchDiff.compatible).toBe(false);
    expect(
      branchDiff.breakingChanges.some((c) => c.includes("allowed_app")),
    ).toBe(true);
  });

  it("includes allowed_app in connection.can_use and rejects non-direct TTU tuplesets", () => {
    const conn = CORE_OPENFGA_TYPE_DEFINITIONS.find(
      (t) => t.type === "connection",
    );
    const dsl = renderOpenFgaDsl({
      schema_version: "1.1",
      type_definitions: [...CORE_OPENFGA_TYPE_DEFINITIONS],
    });
    expect(conn).toBeDefined();
    expect(dsl).toContain(
      "define can_use: owner or allowed_user or allowed_app or admin from org",
    );

    const badTtu: OpenFgaAuthorizationModel = {
      schema_version: "1.1",
      type_definitions: [
        { type: "user" },
        {
          type: "org",
          relations: { admin: { this: {} } },
          metadata: {
            relations: {
              admin: { directly_related_user_types: [{ type: "user" }] },
            },
          },
        },
        {
          type: "bad",
          relations: {
            parent: { computedUserset: { relation: "indirect_parent" } },
            indirect_parent: { this: {} },
            can_admin: {
              tupleToUserset: {
                tupleset: { relation: "parent" },
                computedUserset: { relation: "admin" },
              },
            },
          },
          metadata: {
            relations: {
              parent: { directly_related_user_types: [{ type: "org" }] },
              indirect_parent: {
                directly_related_user_types: [{ type: "org" }],
              },
            },
          },
        },
      ],
    };
    expect(() => validateBoundedOpenFgaModel(badTtu)).toThrowError(
      expect.objectContaining({ code: "invalid_userset" }),
    );
  });
});
