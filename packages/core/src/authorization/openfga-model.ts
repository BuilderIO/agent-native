import { createHash } from "node:crypto";

export const OPENFGA_SCHEMA_VERSION = "1.1" as const;
export const OPENFGA_IDENT_RE = /^[a-z][a-z0-9_]*$/;
export const DEFAULT_OPENFGA_MAX_DEPTH = 6;

export interface OpenFgaRelationReference {
  type: string;
  relation?: string;
  wildcard?: Record<string, never>;
}

export interface OpenFgaRelationMetadata {
  directly_related_user_types?: OpenFgaRelationReference[];
}

export type OpenFgaUserset =
  | { this: Record<string, never> }
  | { computedUserset: { relation: string } }
  | {
      tupleToUserset: {
        tupleset: { relation: string };
        computedUserset: { relation: string };
      };
    }
  | { union: { child: OpenFgaUserset[] } }
  | { intersection: { child: OpenFgaUserset[] } };

export interface OpenFgaTypeDefinition {
  type: string;
  relations?: Record<string, OpenFgaUserset>;
  metadata?: {
    relations?: Record<string, OpenFgaRelationMetadata>;
  };
}

export interface OpenFgaAuthorizationModel {
  id?: string;
  schema_version: "1.1";
  type_definitions: OpenFgaTypeDefinition[];
}

export interface OpenFgaTupleKey {
  user: string;
  relation: string;
  object: string;
}

export interface ParsedOpenFgaRef {
  type: string;
  id: string;
  relation?: string;
  wildcard?: boolean;
}

export type InvalidAuthorizationModelCode =
  | "invalid_schema_version"
  | "invalid_identifier"
  | "duplicate_type"
  | "unknown_type"
  | "unknown_relation"
  | "invalid_userset"
  | "cycle_detected"
  | "max_depth_exceeded"
  | "manifest_collision"
  | "invalid_manifest"
  | "breaking_evolution"
  | "invalid_ref";

export class InvalidAuthorizationModelError extends Error {
  readonly code: InvalidAuthorizationModelCode;

  constructor(code: InvalidAuthorizationModelCode, message: string) {
    super(message);
    this.name = "InvalidAuthorizationModelError";
    this.code = code;
  }
}

export function assertOpenFgaIdentifier(value: string, label: string): void {
  if (!OPENFGA_IDENT_RE.test(value)) {
    throw new InvalidAuthorizationModelError(
      "invalid_identifier",
      `Invalid OpenFGA ${label} "${value}". Must match ${OPENFGA_IDENT_RE}.`,
    );
  }
}

function assertValidRefId(id: string, label: string): void {
  if (!id || id !== id.trim() || /\s/.test(id) || id.includes("#")) {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `Invalid OpenFGA ${label} id "${id}".`,
    );
  }
}

export function formatOpenFgaObject(type: string, id: string): string {
  assertOpenFgaIdentifier(type, "type");
  assertValidRefId(id, "object");
  if (id === "*") {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `OpenFGA object id cannot be wildcard "*" for type "${type}".`,
    );
  }
  return `${type}:${id}`;
}

export function formatOpenFgaSubject(
  type: string,
  id: string,
  relation?: string,
): string {
  assertOpenFgaIdentifier(type, "type");
  assertValidRefId(id, "subject");
  if (relation !== undefined) {
    if (id === "*") {
      throw new InvalidAuthorizationModelError(
        "invalid_ref",
        `OpenFGA wildcard subject "${type}:*" cannot include relation "${relation}".`,
      );
    }
    assertOpenFgaIdentifier(relation, "relation");
    return `${type}:${id}#${relation}`;
  }
  return `${type}:${id}`;
}

export function parseOpenFgaRef(ref: string): ParsedOpenFgaRef {
  if (typeof ref !== "string" || !ref || ref !== ref.trim() || /\s/.test(ref)) {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `Invalid OpenFGA reference "${String(ref)}".`,
    );
  }
  const colonIdx = ref.indexOf(":");
  if (colonIdx <= 0) {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `OpenFGA reference "${ref}" is missing "<type>:<id>".`,
    );
  }
  const type = ref.slice(0, colonIdx);
  assertOpenFgaIdentifier(type, "type");

  const remainder = ref.slice(colonIdx + 1);
  const hashIdx = remainder.indexOf("#");
  if (hashIdx === -1) {
    assertValidRefId(remainder, "object/subject");
    if (remainder === "*") {
      return { type, id: "*", wildcard: true };
    }
    return { type, id: remainder };
  }

  const id = remainder.slice(0, hashIdx);
  const relation = remainder.slice(hashIdx + 1);
  if (id === "*") {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      `OpenFGA wildcard reference "${ref}" cannot include a relation.`,
    );
  }
  assertValidRefId(id, "subject");
  assertOpenFgaIdentifier(relation, "relation");
  return { type, id, relation };
}

export const CORE_OPENFGA_TYPES: ReadonlySet<string> = new Set([
  "user",
  "service_principal",
  "group",
  "org",
  "connection",
  "app_installation",
]);

function direct(types: OpenFgaRelationReference[]): {
  userset: OpenFgaUserset;
  metadata: OpenFgaRelationMetadata;
} {
  return {
    userset: { this: {} },
    metadata: { directly_related_user_types: types },
  };
}

function buildType(
  type: string,
  specs: Record<
    string,
    {
      userset: OpenFgaUserset;
      metadata?: OpenFgaRelationMetadata;
    }
  >,
): OpenFgaTypeDefinition {
  const relations: Record<string, OpenFgaUserset> = {};
  const metaRelations: Record<string, OpenFgaRelationMetadata> = {};
  for (const [name, spec] of Object.entries(specs)) {
    relations[name] = spec.userset;
    if (spec.metadata) metaRelations[name] = spec.metadata;
  }
  return Object.keys(metaRelations).length > 0
    ? { type, relations, metadata: { relations: metaRelations } }
    : { type, relations };
}

export const CORE_OPENFGA_TYPE_DEFINITIONS: readonly OpenFgaTypeDefinition[] = [
  { type: "user" },
  { type: "service_principal" },
  buildType("group", {
    org: direct([{ type: "org" }]),
    member: direct([{ type: "user" }, { type: "service_principal" }]),
  }),
  buildType("org", {
    owner: direct([{ type: "user" }]),
    admin: {
      userset: {
        union: {
          child: [{ this: {} }, { computedUserset: { relation: "owner" } }],
        },
      },
      metadata: { directly_related_user_types: [{ type: "user" }] },
    },
    member: {
      userset: {
        union: {
          child: [{ this: {} }, { computedUserset: { relation: "admin" } }],
        },
      },
      metadata: {
        directly_related_user_types: [
          { type: "user" },
          { type: "service_principal" },
        ],
      },
    },
    can_manage_org: {
      userset: { computedUserset: { relation: "admin" } },
    },
    can_manage_a2a_secret: {
      userset: { computedUserset: { relation: "owner" } },
    },
    can_invite_members: {
      userset: { computedUserset: { relation: "admin" } },
    },
  }),
  buildType("connection", {
    org: direct([{ type: "org" }]),
    owner: direct([{ type: "user" }]),
    allowed_user: direct([
      { type: "user" },
      { type: "service_principal" },
      { type: "group", relation: "member" },
      { type: "org", relation: "member" },
    ]),
    allowed_app: direct([{ type: "app_installation" }]),
    can_use: {
      userset: {
        union: {
          child: [
            { computedUserset: { relation: "owner" } },
            { computedUserset: { relation: "allowed_user" } },
            { computedUserset: { relation: "allowed_app" } },
            {
              tupleToUserset: {
                tupleset: { relation: "org" },
                computedUserset: { relation: "admin" },
              },
            },
          ],
        },
      },
    },
  }),
  buildType("app_installation", {
    org: direct([{ type: "org" }]),
    creator: direct([{ type: "user" }]),
    app_admin: {
      userset: {
        union: {
          child: [
            { this: {} },
            { computedUserset: { relation: "creator" } },
            {
              tupleToUserset: {
                tupleset: { relation: "org" },
                computedUserset: { relation: "admin" },
              },
            },
          ],
        },
      },
      metadata: {
        directly_related_user_types: [
          { type: "user" },
          { type: "service_principal" },
          { type: "group", relation: "member" },
          { type: "org", relation: "member" },
        ],
      },
    },
    can_access: {
      userset: { computedUserset: { relation: "app_admin" } },
    },
  }),
];

function containsThis(node: OpenFgaUserset): boolean {
  if ("this" in node) return true;
  if ("union" in node) return node.union.child.some(containsThis);
  if ("intersection" in node) return node.intersection.child.some(containsThis);
  return false;
}

interface RelationEdge {
  targetType: string;
  targetRelation: string;
}

function collectRelationEdges(
  ownerType: string,
  node: OpenFgaUserset,
  typeMap: Map<string, OpenFgaTypeDefinition>,
  out: RelationEdge[],
): void {
  if ("this" in node) return;
  if ("computedUserset" in node) {
    const targetRel = node.computedUserset.relation;
    assertOpenFgaIdentifier(targetRel, "relation");
    const ownerDef = typeMap.get(ownerType);
    if (!ownerDef?.relations?.[targetRel]) {
      throw new InvalidAuthorizationModelError(
        "unknown_relation",
        `Type "${ownerType}" references unknown computed relation "${targetRel}".`,
      );
    }
    out.push({ targetType: ownerType, targetRelation: targetRel });
    return;
  }
  if ("tupleToUserset" in node) {
    const tuplesetRel = node.tupleToUserset.tupleset.relation;
    const computedRel = node.tupleToUserset.computedUserset.relation;
    assertOpenFgaIdentifier(tuplesetRel, "tupleset relation");
    assertOpenFgaIdentifier(computedRel, "computed relation");
    const ownerDef = typeMap.get(ownerType);
    const ownerRels = new Map(Object.entries(ownerDef?.relations ?? {}));
    const tuplesetDef = ownerRels.get(tuplesetRel);
    if (!ownerDef || !tuplesetDef) {
      throw new InvalidAuthorizationModelError(
        "unknown_relation",
        `Type "${ownerType}" tupleToUserset references unknown tupleset relation "${tuplesetRel}".`,
      );
    }
    if (!("this" in tuplesetDef)) {
      throw new InvalidAuthorizationModelError(
        "invalid_userset",
        `Type "${ownerType}.${tuplesetRel}" must be a direct relation for tupleToUserset.`,
      );
    }
    const tuplesetMeta =
      ownerDef.metadata?.relations?.[tuplesetRel]?.directly_related_user_types;
    if (!tuplesetMeta || tuplesetMeta.length === 0) {
      throw new InvalidAuthorizationModelError(
        "invalid_userset",
        `Type "${ownerType}.${tuplesetRel}" must declare directly_related_user_types for tupleToUserset.`,
      );
    }
    for (const ref of tuplesetMeta) {
      if (ref.wildcard || ref.relation) {
        throw new InvalidAuthorizationModelError(
          "invalid_userset",
          `Type "${ownerType}.${tuplesetRel}" cannot use wildcard or userset reference for tupleToUserset.`,
        );
      }
      const targetDef = typeMap.get(ref.type);
      if (!targetDef?.relations?.[computedRel]) {
        throw new InvalidAuthorizationModelError(
          "unknown_relation",
          `tupleToUserset "${computedRel} from ${tuplesetRel}" on "${ownerType}" references missing relation "${ref.type}.${computedRel}".`,
        );
      }
      out.push({ targetType: ref.type, targetRelation: computedRel });
    }
    return;
  }
  if ("union" in node) {
    if (!Array.isArray(node.union.child) || node.union.child.length === 0) {
      throw new InvalidAuthorizationModelError(
        "invalid_userset",
        `Union userset on "${ownerType}" must have at least one child.`,
      );
    }
    for (const child of node.union.child) {
      collectRelationEdges(ownerType, child, typeMap, out);
    }
    return;
  }
  if ("intersection" in node) {
    if (
      !Array.isArray(node.intersection.child) ||
      node.intersection.child.length === 0
    ) {
      throw new InvalidAuthorizationModelError(
        "invalid_userset",
        `Intersection userset on "${ownerType}" must have at least one child.`,
      );
    }
    for (const child of node.intersection.child) {
      collectRelationEdges(ownerType, child, typeMap, out);
    }
    return;
  }
  throw new InvalidAuthorizationModelError(
    "invalid_userset",
    `Unsupported OpenFGA userset node on type "${ownerType}".`,
  );
}

export function validateBoundedOpenFgaModel(
  model: OpenFgaAuthorizationModel,
  options?: { maxDepth?: number },
): void {
  const schemaVersion: string = model.schema_version;
  if (schemaVersion !== OPENFGA_SCHEMA_VERSION) {
    throw new InvalidAuthorizationModelError(
      "invalid_schema_version",
      `Unsupported OpenFGA schema_version "${schemaVersion}". Expected "1.1".`,
    );
  }

  const maxDepth = options?.maxDepth ?? DEFAULT_OPENFGA_MAX_DEPTH;
  const typeMap = new Map<string, OpenFgaTypeDefinition>();

  for (const def of model.type_definitions) {
    assertOpenFgaIdentifier(def.type, "type");
    if (typeMap.has(def.type)) {
      throw new InvalidAuthorizationModelError(
        "duplicate_type",
        `Duplicate OpenFGA type definition "${def.type}".`,
      );
    }
    typeMap.set(def.type, def);
  }

  const adjacency = new Map<string, RelationEdge[]>();

  for (const def of model.type_definitions) {
    const relations = def.relations ?? {};
    for (const [relName, userset] of Object.entries(relations)) {
      assertOpenFgaIdentifier(relName, "relation");
      const meta = def.metadata?.relations?.[relName];
      const directTypes = meta?.directly_related_user_types ?? [];

      for (const ref of directTypes) {
        assertOpenFgaIdentifier(ref.type, "type");
        const targetDef = typeMap.get(ref.type);
        if (!targetDef) {
          throw new InvalidAuthorizationModelError(
            "unknown_type",
            `Type "${def.type}.${relName}" references unknown type "${ref.type}".`,
          );
        }
        if (ref.relation) {
          assertOpenFgaIdentifier(ref.relation, "relation");
          if (!targetDef.relations?.[ref.relation]) {
            throw new InvalidAuthorizationModelError(
              "unknown_relation",
              `Type "${def.type}.${relName}" references unknown relation "${ref.type}#${ref.relation}".`,
            );
          }
        }
      }

      if (containsThis(userset) && directTypes.length === 0) {
        throw new InvalidAuthorizationModelError(
          "invalid_userset",
          `Relation "${def.type}.${relName}" uses "this" without directly_related_user_types metadata.`,
        );
      }

      const edges: RelationEdge[] = [];
      collectRelationEdges(def.type, userset, typeMap, edges);
      adjacency.set(`${def.type}.${relName}`, edges);
    }
  }

  // DFS cycle detection and max-depth enforcement across (type, relation) nodes.
  const visiting = new Set<string>();
  const depthMemo = new Map<string, number>();

  const visit = (nodeKey: string): number => {
    if (visiting.has(nodeKey)) {
      throw new InvalidAuthorizationModelError(
        "cycle_detected",
        `Cycle detected in OpenFGA authorization model at "${nodeKey}".`,
      );
    }
    const cached = depthMemo.get(nodeKey);
    if (cached !== undefined) return cached;

    visiting.add(nodeKey);
    let maxChildDepth = 0;
    const edges = adjacency.get(nodeKey) ?? [];
    for (const edge of edges) {
      const childKey = `${edge.targetType}.${edge.targetRelation}`;
      const childDepth = 1 + visit(childKey);
      if (childDepth > maxChildDepth) maxChildDepth = childDepth;
    }
    visiting.delete(nodeKey);

    if (maxChildDepth > maxDepth) {
      throw new InvalidAuthorizationModelError(
        "max_depth_exceeded",
        `OpenFGA derivation depth ${maxChildDepth} at "${nodeKey}" exceeds bound ${maxDepth}.`,
      );
    }
    depthMemo.set(nodeKey, maxChildDepth);
    return maxChildDepth;
  };

  for (const nodeKey of adjacency.keys()) {
    visit(nodeKey);
  }
}

function formatRelationRef(ref: OpenFgaRelationReference): string {
  if (ref.wildcard) return `${ref.type}:*`;
  if (ref.relation) return `${ref.type}#${ref.relation}`;
  return ref.type;
}

function renderUserset(
  node: OpenFgaUserset,
  metadata?: OpenFgaRelationMetadata,
): string {
  if ("this" in node) {
    const types = (metadata?.directly_related_user_types ?? []).map(
      formatRelationRef,
    );
    return `[${types.join(", ")}]`;
  }
  if ("computedUserset" in node) {
    return node.computedUserset.relation;
  }
  if ("tupleToUserset" in node) {
    return `${node.tupleToUserset.computedUserset.relation} from ${node.tupleToUserset.tupleset.relation}`;
  }
  if ("union" in node) {
    return node.union.child
      .map((child) => renderUserset(child, metadata))
      .join(" or ");
  }
  return node.intersection.child
    .map((child) => {
      const rendered = renderUserset(child, metadata);
      return "union" in child && child.union.child.length > 1
        ? `(${rendered})`
        : rendered;
    })
    .join(" and ");
}

export function renderOpenFgaDsl(model: OpenFgaAuthorizationModel): string {
  const lines: string[] = ["model", `  schema ${model.schema_version}`];
  for (const def of model.type_definitions) {
    lines.push("", `type ${def.type}`);
    const relEntries = Object.entries(def.relations ?? {});
    if (relEntries.length > 0) {
      lines.push("  relations");
      for (const [relName, userset] of relEntries) {
        const meta = def.metadata?.relations?.[relName];
        lines.push(`    define ${relName}: ${renderUserset(userset, meta)}`);
      }
    }
  }
  return lines.join("\n") + "\n";
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

export function hashAuthorizationModel(
  model: OpenFgaAuthorizationModel | Record<string, unknown>,
): string {
  const normalized =
    "schema_version" in model && "type_definitions" in model
      ? {
          schema_version: model.schema_version,
          type_definitions: model.type_definitions,
        }
      : model;
  const digest = createHash("sha256")
    .update(canonicalJson(normalized))
    .digest("hex");
  return `fga_${digest.slice(0, 24)}`;
}

export interface AdditiveEvolutionResult {
  compatible: boolean;
  breakingChanges: string[];
}

function canonicalUsersetKey(node: OpenFgaUserset): string {
  if ("this" in node) return "this";
  if ("computedUserset" in node) {
    return `computed:${node.computedUserset.relation}`;
  }
  if ("tupleToUserset" in node) {
    return `ttu:${node.tupleToUserset.computedUserset.relation}@${node.tupleToUserset.tupleset.relation}`;
  }
  if ("union" in node) {
    const parts = node.union.child.map(canonicalUsersetKey).sort();
    return `union(${parts.join("|")})`;
  }
  const parts = node.intersection.child.map(canonicalUsersetKey).sort();
  return `intersection(${parts.join("&")})`;
}

function usersetBranchKeys(node: OpenFgaUserset): string[] {
  if ("union" in node) {
    return node.union.child.flatMap(usersetBranchKeys);
  }
  return [canonicalUsersetKey(node)];
}

export function checkAdditiveModelEvolution(
  previous: OpenFgaAuthorizationModel,
  next: OpenFgaAuthorizationModel,
): AdditiveEvolutionResult {
  const breakingChanges: string[] = [];
  const nextTypes = new Map(next.type_definitions.map((t) => [t.type, t]));

  for (const prevType of previous.type_definitions) {
    const nextType = nextTypes.get(prevType.type);
    if (!nextType) {
      breakingChanges.push(`Removed type "${prevType.type}".`);
      continue;
    }
    const prevRels = new Map(Object.entries(prevType.relations ?? {}));
    const nextRels = new Map(Object.entries(nextType.relations ?? {}));
    for (const [relName, prevUserset] of prevRels) {
      const nextUserset = nextRels.get(relName);
      if (!nextUserset) {
        breakingChanges.push(`Removed relation "${prevType.type}.${relName}".`);
        continue;
      }
      const nextBranches = new Set(usersetBranchKeys(nextUserset));
      for (const branch of usersetBranchKeys(prevUserset)) {
        if (!nextBranches.has(branch)) {
          breakingChanges.push(
            `Removed userset branch "${branch}" from "${prevType.type}.${relName}".`,
          );
        }
      }
      const prevDirect =
        prevType.metadata?.relations?.[relName]?.directly_related_user_types ??
        [];
      const nextDirect = new Set(
        (
          nextType.metadata?.relations?.[relName]
            ?.directly_related_user_types ?? []
        ).map(formatRelationRef),
      );
      for (const ref of prevDirect) {
        const key = formatRelationRef(ref);
        if (!nextDirect.has(key)) {
          breakingChanges.push(
            `Removed direct subject type "${key}" from "${prevType.type}.${relName}".`,
          );
        }
      }
    }
  }

  return {
    compatible: breakingChanges.length === 0,
    breakingChanges,
  };
}
