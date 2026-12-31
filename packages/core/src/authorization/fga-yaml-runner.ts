import { parse as parseYaml } from "yaml";

import {
  DEFAULT_OPENFGA_MAX_DEPTH,
  InvalidAuthorizationModelError,
  parseOpenFgaRef,
  validateBoundedOpenFgaModel,
  type OpenFgaAuthorizationModel,
  type OpenFgaTupleKey,
  type OpenFgaTypeDefinition,
  type OpenFgaUserset,
} from "./openfga-model.js";

export interface BoundedCheckQuery {
  user: string;
  relation: string;
  object: string;
}

export interface BoundedCheckResult {
  allowed: boolean;
  trace: string[];
}

export type OpenFgaExpandNode =
  | {
      kind: "direct";
      relation: string;
      object: string;
      users: string[];
    }
  | {
      kind: "computed";
      relation: string;
      object: string;
      child: OpenFgaExpandNode;
    }
  | {
      kind: "tuple_to_userset";
      tuplesetRelation: string;
      computedRelation: string;
      object: string;
      children: OpenFgaExpandNode[];
    }
  | {
      kind: "union" | "intersection";
      relation: string;
      object: string;
      children: OpenFgaExpandNode[];
    };

function buildTypeMap(
  model: OpenFgaAuthorizationModel,
): Map<string, OpenFgaTypeDefinition> {
  return new Map(model.type_definitions.map((t) => [t.type, t]));
}

function indexTuplesByObjectRelation(
  tuples: readonly OpenFgaTupleKey[],
): Map<string, string[]> {
  const index = new Map<string, string[]>();
  for (const tuple of tuples) {
    const key = `${tuple.object}#${tuple.relation}`;
    let list = index.get(key);
    if (!list) {
      list = [];
      index.set(key, list);
    }
    list.push(tuple.user);
  }
  return index;
}

function assertPlainObjectRef(
  value: string,
  label: string,
): ReturnType<typeof parseOpenFgaRef> {
  const ref = parseOpenFgaRef(value);
  if (ref.relation || ref.wildcard) {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `Expected a plain object reference for ${label}, got "${value}".`,
    );
  }
  return ref;
}

function validateTuplesAgainstModel(
  typeMap: Map<string, OpenFgaTypeDefinition>,
  tuples: readonly OpenFgaTupleKey[],
): void {
  for (const tuple of tuples) {
    const objRef = assertPlainObjectRef(tuple.object, "tuple.object");
    const userRef = parseOpenFgaRef(tuple.user);
    const typeDef = typeMap.get(objRef.type);
    const allowed =
      typeDef?.metadata?.relations?.[tuple.relation]
        ?.directly_related_user_types;
    if (!allowed || allowed.length === 0) {
      throw new InvalidAuthorizationModelError(
        "invalid_ref",
        `Relation "${objRef.type}.${tuple.relation}" does not accept direct tuple grants.`,
      );
    }
    const matches = allowed.some((ref) => {
      if (ref.type !== userRef.type) return false;
      if (userRef.wildcard) return ref.wildcard !== undefined;
      if (ref.wildcard !== undefined) return false;
      return (ref.relation ?? undefined) === (userRef.relation ?? undefined);
    });
    if (!matches) {
      throw new InvalidAuthorizationModelError(
        "invalid_ref",
        `Subject "${tuple.user}" is not allowed for relation "${objRef.type}.${tuple.relation}".`,
      );
    }
  }
}

export function evaluateBoundedOpenFgaCheck(
  model: OpenFgaAuthorizationModel,
  tuples: readonly OpenFgaTupleKey[],
  query: BoundedCheckQuery,
  options?: {
    contextualTuples?: readonly OpenFgaTupleKey[];
    maxDepth?: number;
  },
): BoundedCheckResult {
  const typeMap = buildTypeMap(model);
  const parsedObj = assertPlainObjectRef(query.object, "query.object");
  const parsedUser = parseOpenFgaRef(query.user);
  const normalizedUser = parsedUser.relation
    ? `${parsedUser.type}:${parsedUser.id}#${parsedUser.relation}`
    : `${parsedUser.type}:${parsedUser.id}`;

  const rootTypeDef = typeMap.get(parsedObj.type);
  if (!rootTypeDef?.relations?.[query.relation]) {
    throw new InvalidAuthorizationModelError(
      "unknown_relation",
      `Relation "${parsedObj.type}.${query.relation}" is not declared in model "${model.id ?? "unnamed"}".`,
    );
  }

  const allTuples = options?.contextualTuples?.length
    ? [...tuples, ...options.contextualTuples]
    : tuples;
  validateTuplesAgainstModel(typeMap, allTuples);
  const tupleIndex = indexTuplesByObjectRelation(allTuples);
  const maxDepth = options?.maxDepth ?? DEFAULT_OPENFGA_MAX_DEPTH;
  const visiting = new Set<string>();

  const evalCheck = (
    object: string,
    relation: string,
    depth: number,
  ): BoundedCheckResult => {
    if (depth > maxDepth) {
      throw new InvalidAuthorizationModelError(
        "max_depth_exceeded",
        `Evaluation depth exceeded ${maxDepth} checking "${object}#${relation}".`,
      );
    }
    const objRef = parseOpenFgaRef(object);
    const typeDef = typeMap.get(objRef.type);
    const userset = typeDef?.relations?.[relation];
    if (!userset) {
      throw new InvalidAuthorizationModelError(
        "unknown_relation",
        `Relation "${objRef.type}.${relation}" is not declared in model.`,
      );
    }

    const visitKey = `${object}#${relation}`;
    if (visiting.has(visitKey)) {
      return { allowed: false, trace: [] };
    }
    visiting.add(visitKey);
    try {
      return evalUserset(object, relation, userset, depth);
    } finally {
      visiting.delete(visitKey);
    }
  };

  const evalUserset = (
    object: string,
    relation: string,
    userset: OpenFgaUserset,
    depth: number,
  ): BoundedCheckResult => {
    if ("this" in userset) {
      const directUsers = tupleIndex.get(`${object}#${relation}`) ?? [];
      for (const candidate of directUsers) {
        if (candidate === normalizedUser) {
          return {
            allowed: true,
            trace: [`${normalizedUser} -> ${object}#${relation} (direct)`],
          };
        }
        const candRef = parseOpenFgaRef(candidate);
        if (
          candRef.wildcard &&
          !parsedUser.relation &&
          candRef.type === parsedUser.type
        ) {
          return {
            allowed: true,
            trace: [
              `${normalizedUser} -> ${candRef.type}:* -> ${object}#${relation} (wildcard)`,
            ],
          };
        }
        if (candRef.relation) {
          const usersetObj = `${candRef.type}:${candRef.id}`;
          const nested = evalCheck(usersetObj, candRef.relation, depth + 1);
          if (nested.allowed) {
            return {
              allowed: true,
              trace: [
                ...nested.trace,
                `${usersetObj}#${candRef.relation} -> ${object}#${relation} (userset)`,
              ],
            };
          }
        }
      }
      return { allowed: false, trace: [] };
    }

    if ("computedUserset" in userset) {
      const nested = evalCheck(
        object,
        userset.computedUserset.relation,
        depth + 1,
      );
      if (nested.allowed) {
        return {
          allowed: true,
          trace: [
            ...nested.trace,
            `${object}#${userset.computedUserset.relation} -> ${object}#${relation} (computed)`,
          ],
        };
      }
      return { allowed: false, trace: [] };
    }

    if ("tupleToUserset" in userset) {
      const tuplesetRel = userset.tupleToUserset.tupleset.relation;
      const computedRel = userset.tupleToUserset.computedUserset.relation;
      const parents = tupleIndex.get(`${object}#${tuplesetRel}`) ?? [];
      for (const parentObj of parents) {
        const parentRef = parseOpenFgaRef(parentObj);
        if (parentRef.relation || parentRef.wildcard) continue;
        const parentTypeDef = typeMap.get(parentRef.type);
        if (!parentTypeDef?.relations?.[computedRel]) continue;
        const nested = evalCheck(parentObj, computedRel, depth + 1);
        if (nested.allowed) {
          return {
            allowed: true,
            trace: [
              ...nested.trace,
              `${parentObj}#${computedRel} via ${object}#${tuplesetRel} -> ${object}#${relation} (ttu)`,
            ],
          };
        }
      }
      return { allowed: false, trace: [] };
    }

    if ("union" in userset) {
      for (const child of userset.union.child) {
        const res = evalUserset(object, relation, child, depth);
        if (res.allowed) return res;
      }
      return { allowed: false, trace: [] };
    }

    const traces: string[] = [];
    for (const child of userset.intersection.child) {
      const res = evalUserset(object, relation, child, depth);
      if (!res.allowed) return { allowed: false, trace: [] };
      traces.push(...res.trace);
    }
    return { allowed: true, trace: traces };
  };

  return evalCheck(query.object, query.relation, 0);
}

export function evaluateBoundedOpenFgaExpand(
  model: OpenFgaAuthorizationModel,
  tuples: readonly OpenFgaTupleKey[],
  query: { relation: string; object: string },
  options?: { maxDepth?: number },
): OpenFgaExpandNode {
  assertPlainObjectRef(query.object, "query.object");
  const typeMap = buildTypeMap(model);
  const tupleIndex = indexTuplesByObjectRelation(tuples);
  const maxDepth = options?.maxDepth ?? DEFAULT_OPENFGA_MAX_DEPTH;
  const visiting = new Set<string>();

  const expand = (
    object: string,
    relation: string,
    depth: number,
  ): OpenFgaExpandNode => {
    if (depth > maxDepth) {
      throw new InvalidAuthorizationModelError(
        "max_depth_exceeded",
        `Expand depth exceeded ${maxDepth} at "${object}#${relation}".`,
      );
    }
    const objRef = parseOpenFgaRef(object);
    const typeDef = typeMap.get(objRef.type);
    const userset = typeDef?.relations?.[relation];
    if (!userset) {
      throw new InvalidAuthorizationModelError(
        "unknown_relation",
        `Relation "${objRef.type}.${relation}" is not declared in model.`,
      );
    }
    const key = `${object}#${relation}`;
    if (visiting.has(key)) {
      return { kind: "direct", relation, object, users: [] };
    }
    visiting.add(key);
    try {
      return expandUserset(object, relation, userset, depth);
    } finally {
      visiting.delete(key);
    }
  };

  const expandUserset = (
    object: string,
    relation: string,
    userset: OpenFgaUserset,
    depth: number,
  ): OpenFgaExpandNode => {
    if ("this" in userset) {
      return {
        kind: "direct",
        relation,
        object,
        users: [...(tupleIndex.get(`${object}#${relation}`) ?? [])],
      };
    }
    if ("computedUserset" in userset) {
      return {
        kind: "computed",
        relation,
        object,
        child: expand(object, userset.computedUserset.relation, depth + 1),
      };
    }
    if ("tupleToUserset" in userset) {
      const tuplesetRel = userset.tupleToUserset.tupleset.relation;
      const computedRel = userset.tupleToUserset.computedUserset.relation;
      const parents = tupleIndex.get(`${object}#${tuplesetRel}`) ?? [];
      const children: OpenFgaExpandNode[] = [];
      for (const parentObj of parents) {
        const parentRef = parseOpenFgaRef(parentObj);
        if (parentRef.relation || parentRef.wildcard) continue;
        if (!typeMap.get(parentRef.type)?.relations?.[computedRel]) continue;
        children.push(expand(parentObj, computedRel, depth + 1));
      }
      return {
        kind: "tuple_to_userset",
        tuplesetRelation: tuplesetRel,
        computedRelation: computedRel,
        object,
        children,
      };
    }
    if ("union" in userset) {
      return {
        kind: "union",
        relation,
        object,
        children: userset.union.child.map((c) =>
          expandUserset(object, relation, c, depth),
        ),
      };
    }
    return {
      kind: "intersection",
      relation,
      object,
      children: userset.intersection.child.map((c) =>
        expandUserset(object, relation, c, depth),
      ),
    };
  };

  return expand(query.object, query.relation, 0);
}

export interface FgaYamlCheckAssertion {
  user: string;
  object: string;
  assertions: Record<string, boolean>;
  contextual_tuples?: OpenFgaTupleKey[];
}

export interface FgaYamlTestCase {
  name: string;
  tuples?: OpenFgaTupleKey[];
  check: FgaYamlCheckAssertion[];
}

export interface FgaYamlSuite {
  name?: string;
  tuples?: OpenFgaTupleKey[];
  tests: FgaYamlTestCase[];
}

export interface FgaYamlFailure {
  testName: string;
  user: string;
  object: string;
  relation: string;
  expected: boolean;
  actual: boolean;
}

export interface FgaYamlRunResult {
  total: number;
  passed: number;
  failures: FgaYamlFailure[];
}

export type FgaCheckFn = (
  tuples: readonly OpenFgaTupleKey[],
  query: BoundedCheckQuery,
  contextualTuples?: readonly OpenFgaTupleKey[],
) => boolean | Promise<boolean>;

const ALLOWED_TUPLE_KEYS = new Set(["user", "relation", "object"]);
const ALLOWED_SUITE_KEYS = new Set([
  "name",
  "model",
  "model_file",
  "tuples",
  "tests",
]);
const ALLOWED_TEST_KEYS = new Set(["name", "tuples", "check"]);
const ALLOWED_CHECK_KEYS = new Set([
  "user",
  "object",
  "contextual_tuples",
  "assertions",
]);

function assertAllowedKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  label: string,
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw new InvalidAuthorizationModelError(
        "invalid_manifest",
        `Invalid .fga.yaml suite: unknown key "${key}" in ${label}.`,
      );
    }
  }
}

function validateTupleList(tuples: unknown, label: string): OpenFgaTupleKey[] {
  if (tuples === undefined) return [];
  if (!Array.isArray(tuples)) {
    throw new InvalidAuthorizationModelError(
      "invalid_manifest",
      `Invalid .fga.yaml suite: ${label} must be an array.`,
    );
  }
  return tuples.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new InvalidAuthorizationModelError(
        "invalid_manifest",
        `Invalid .fga.yaml suite: ${label}[${idx}] must be an object.`,
      );
    }
    const record = item as Record<string, unknown>;
    assertAllowedKeys(record, ALLOWED_TUPLE_KEYS, `${label}[${idx}]`);
    if (
      typeof record.user !== "string" ||
      !record.user.trim() ||
      typeof record.relation !== "string" ||
      !record.relation.trim() ||
      typeof record.object !== "string" ||
      !record.object.trim()
    ) {
      throw new InvalidAuthorizationModelError(
        "invalid_manifest",
        `Invalid .fga.yaml suite: ${label}[${idx}] must define non-empty string user, relation, and object.`,
      );
    }
    return {
      user: record.user,
      relation: record.relation,
      object: record.object,
    };
  });
}

export function parseFgaYamlSuite(yamlText: string): FgaYamlSuite {
  const raw = parseYaml(yamlText);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidAuthorizationModelError(
      "invalid_manifest",
      "Invalid .fga.yaml suite: expected a top-level mapping object.",
    );
  }
  assertAllowedKeys(
    raw as Record<string, unknown>,
    ALLOWED_SUITE_KEYS,
    "suite",
  );
  const parsed = raw as Partial<FgaYamlSuite>;
  if (!Array.isArray(parsed.tests) || parsed.tests.length === 0) {
    throw new InvalidAuthorizationModelError(
      "invalid_manifest",
      "Invalid .fga.yaml suite: expected a non-empty top-level tests array.",
    );
  }
  const suiteTuples = validateTupleList(parsed.tuples, "tuples");
  const tests: FgaYamlTestCase[] = (parsed.tests as unknown[]).map(
    (rawTestCase, idx) => {
      const label = `tests[${idx}]`;
      if (
        !rawTestCase ||
        typeof rawTestCase !== "object" ||
        Array.isArray(rawTestCase)
      ) {
        throw new InvalidAuthorizationModelError(
          "invalid_manifest",
          `Invalid .fga.yaml suite: ${label} must be an object.`,
        );
      }
      const testCaseRecord = rawTestCase as Record<string, unknown>;
      assertAllowedKeys(testCaseRecord, ALLOWED_TEST_KEYS, label);
      const testCase = rawTestCase as FgaYamlTestCase;
      const testTuples = validateTupleList(
        testCaseRecord.tuples,
        `${label}.tuples`,
      );
      if (
        !Array.isArray(testCaseRecord.check) ||
        testCaseRecord.check.length === 0
      ) {
        throw new InvalidAuthorizationModelError(
          "invalid_manifest",
          `Invalid .fga.yaml suite: ${label} must include at least one check.`,
        );
      }
      let assertionCount = 0;
      const checks = (testCaseRecord.check as unknown[]).map(
        (rawCheck, checkIdx) => {
          const checkLabel = `${label}.check[${checkIdx}]`;
          if (
            !rawCheck ||
            typeof rawCheck !== "object" ||
            Array.isArray(rawCheck)
          ) {
            throw new InvalidAuthorizationModelError(
              "invalid_manifest",
              `Invalid .fga.yaml suite: ${checkLabel} must be an object.`,
            );
          }
          const checkRecord = rawCheck as Record<string, unknown>;
          assertAllowedKeys(checkRecord, ALLOWED_CHECK_KEYS, checkLabel);
          const check = rawCheck as FgaYamlCheckAssertion;
          const contextualTuples = validateTupleList(
            checkRecord.contextual_tuples,
            `${checkLabel}.contextual_tuples`,
          );
          assertionCount += Object.keys(check.assertions).length;
          return {
            ...check,
            ...(contextualTuples.length > 0
              ? { contextual_tuples: contextualTuples }
              : {}),
          };
        },
      );
      if (assertionCount === 0) {
        throw new InvalidAuthorizationModelError(
          "invalid_manifest",
          `Invalid .fga.yaml suite: ${label} must include at least one assertion.`,
        );
      }
      return {
        ...testCase,
        ...(testTuples.length > 0 ? { tuples: testTuples } : {}),
        check: checks,
      };
    },
  );
  return {
    ...(parsed.name !== undefined ? { name: parsed.name } : {}),
    tuples: suiteTuples,
    tests,
  };
}

export async function runFgaYamlSuite(
  model: OpenFgaAuthorizationModel,
  yamlText: string,
  checkFn?: FgaCheckFn,
): Promise<FgaYamlRunResult> {
  validateBoundedOpenFgaModel(model);
  const suite = parseFgaYamlSuite(yamlText);
  const runner: FgaCheckFn =
    checkFn ??
    ((tuples, query, contextualTuples) =>
      evaluateBoundedOpenFgaCheck(
        model,
        tuples,
        query,
        contextualTuples !== undefined ? { contextualTuples } : undefined,
      ).allowed);

  let total = 0;
  let passed = 0;
  const failures: FgaYamlFailure[] = [];

  for (const testCase of suite.tests) {
    const tuples = [...(suite.tuples ?? []), ...(testCase.tuples ?? [])];
    for (const check of testCase.check) {
      for (const [relation, expected] of Object.entries(check.assertions)) {
        total += 1;
        const actual = await runner(
          tuples,
          { user: check.user, relation, object: check.object },
          check.contextual_tuples,
        );
        if (actual === expected) {
          passed += 1;
        } else {
          failures.push({
            testName: testCase.name,
            user: check.user,
            object: check.object,
            relation,
            expected,
            actual,
          });
        }
      }
    }
  }

  return { total, passed, failures };
}
