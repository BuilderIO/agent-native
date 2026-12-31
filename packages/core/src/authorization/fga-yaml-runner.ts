import { parse as parseYaml } from "yaml";

import {
  DEFAULT_OPENFGA_MAX_DEPTH,
  InvalidAuthorizationModelError,
  parseOpenFgaRef,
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
  const parsedObj = parseOpenFgaRef(query.object);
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

export function parseFgaYamlSuite(yamlText: string): FgaYamlSuite {
  const parsed = parseYaml(yamlText) as Partial<FgaYamlSuite> | null;
  if (!parsed || !Array.isArray(parsed.tests)) {
    throw new InvalidAuthorizationModelError(
      "invalid_manifest",
      "Invalid .fga.yaml suite: expected a top-level tests array.",
    );
  }
  return {
    name: parsed.name,
    tuples: parsed.tuples ?? [],
    tests: parsed.tests,
  };
}

export async function runFgaYamlSuite(
  model: OpenFgaAuthorizationModel,
  yamlText: string,
  checkFn?: FgaCheckFn,
): Promise<FgaYamlRunResult> {
  const suite = parseFgaYamlSuite(yamlText);
  const runner: FgaCheckFn =
    checkFn ??
    ((tuples, query, contextualTuples) =>
      evaluateBoundedOpenFgaCheck(model, tuples, query, { contextualTuples })
        .allowed);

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
