import { z } from "zod";

import {
  assertOpenFgaIdentifier,
  checkAdditiveModelEvolution,
  CORE_OPENFGA_TYPE_DEFINITIONS,
  CORE_OPENFGA_TYPES,
  hashAuthorizationModel,
  InvalidAuthorizationModelError,
  OPENFGA_SCHEMA_VERSION,
  renderOpenFgaDsl,
  validateBoundedOpenFgaModel,
  type OpenFgaAuthorizationModel,
  type OpenFgaRelationMetadata,
  type OpenFgaTypeDefinition,
  type OpenFgaUserset,
} from "./openfga-model.js";

const APP_ID_RE = /^[a-z][a-z0-9_-]*$/;

export const appPermissionRoleSchema = z
  .object({
    label: z.string().trim().min(1),
    labelKey: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    descriptionKey: z.string().trim().min(1).optional(),
    implies: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const appPermissionDefinitionSchema = z
  .object({
    roles: z.array(z.string().trim().min(1)).min(1),
    label: z.string().trim().min(1),
    labelKey: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    descriptionKey: z.string().trim().min(1).optional(),
  })
  .strict();

export const appPermissionResourceSchema = z
  .object({
    label: z.string().trim().min(1),
    labelKey: z.string().trim().min(1).optional(),
    levels: z
      .array(z.enum(["viewer", "commenter", "editor", "admin"]))
      .optional(),
    allowPublic: z.boolean().optional(),
  })
  .strict();

export const appPermissionManifestSchema = z
  .object({
    appId: z.string().trim().regex(APP_ID_RE),
    version: z.literal(1).default(1),
    label: z.string().trim().min(1),
    labelKey: z.string().trim().min(1).optional(),
    defaultOrgAccess: z
      .enum(["admins-only", "all-members"])
      .default("admins-only"),
    allowOrgAdmins: z.boolean().default(true),
    roles: z
      .record(z.string().trim().min(1), appPermissionRoleSchema)
      .refine((r) => Object.keys(r).length > 0, {
        message: "At least one role must be declared.",
      }),
    permissions: z
      .record(z.string().trim().min(1), appPermissionDefinitionSchema)
      .default({}),
    resources: z
      .record(z.string().trim().min(1), appPermissionResourceSchema)
      .optional(),
    legacyRoleAliases: z
      .record(z.string().trim().min(1), z.string().trim().min(1))
      .optional(),
  })
  .strict();

export type AppPermissionManifestInput = z.input<
  typeof appPermissionManifestSchema
>;
export type AppPermissionManifest = z.output<
  typeof appPermissionManifestSchema
>;

export type RelationClassification =
  | "assignable_role"
  | "structural_link"
  | "computed_permission";

export interface CatalogRelationEntry {
  relation: string;
  classification: RelationClassification;
  key: string;
  label: string;
  labelKey?: string;
  description?: string;
  descriptionKey?: string;
  implies?: string[];
  roles?: string[];
}

export interface AppPermissionCatalogEntry {
  appId: string;
  typeName: string;
  label: string;
  labelKey?: string;
  defaultOrgAccess: "admins-only" | "all-members";
  allowOrgAdmins: boolean;
  relations: CatalogRelationEntry[];
  resources: Record<
    string,
    {
      label: string;
      labelKey?: string;
      levels: ("viewer" | "commenter" | "editor" | "admin")[];
      allowPublic: boolean;
    }
  >;
  legacyRoleAliases: Record<string, string>;
}

export interface CompiledAppPermissionFragment {
  appId: string;
  typeName: string;
  contentHash: string;
  manifest: AppPermissionManifest;
  typeDefinition: OpenFgaTypeDefinition;
  catalog: AppPermissionCatalogEntry;
}

export interface CompiledWorkspaceAuthorizationModel {
  modelId: string;
  model: OpenFgaAuthorizationModel;
  dsl: string;
  catalog: AppPermissionCatalogEntry[];
  fragments: CompiledAppPermissionFragment[];
}

export function normalizeOpenFgaIdentifier(raw: string): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  assertOpenFgaIdentifier(normalized, "normalized identifier");
  return normalized;
}

export function appTypeName(appId: string): string {
  return `app_${normalizeOpenFgaIdentifier(appId)}`;
}

export function appRoleRelation(roleKey: string): string {
  return `role_${normalizeOpenFgaIdentifier(roleKey)}`;
}

export function appPermissionRelation(permissionKey: string): string {
  return `perm_${normalizeOpenFgaIdentifier(permissionKey)}`;
}

export function appObjectId(orgId: string, appId: string): string {
  const trimmedOrg = orgId.trim();
  const trimmedApp = appId.trim();
  if (!trimmedOrg || !trimmedApp) {
    throw new InvalidAuthorizationModelError(
      "invalid_ref",
      "Both orgId and appId are required to build an app object id.",
    );
  }
  return `${trimmedOrg}/${trimmedApp}`;
}

function isCompiledFragment(
  input: AppPermissionManifestInput | CompiledAppPermissionFragment,
): input is CompiledAppPermissionFragment {
  return (
    "typeDefinition" in input && "catalog" in input && "contentHash" in input
  );
}

const APP_DIRECT_SUBJECT_TYPES = [
  { type: "user" },
  { type: "service_principal" },
  { type: "group", relation: "member" },
  { type: "org", relation: "member" },
];

export function compileAppPermissionManifest(
  input: AppPermissionManifestInput,
): CompiledAppPermissionFragment {
  const parsed = appPermissionManifestSchema.safeParse(input);
  if (!parsed.success) {
    throw new InvalidAuthorizationModelError(
      "invalid_manifest",
      `Invalid permission manifest: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
    );
  }
  const manifest = parsed.data;
  const typeName = appTypeName(manifest.appId);
  if (CORE_OPENFGA_TYPES.has(typeName)) {
    throw new InvalidAuthorizationModelError(
      "manifest_collision",
      `App "${manifest.appId}" type name "${typeName}" collides with a core type.`,
    );
  }

  const roleKeys = Object.keys(manifest.roles).sort();
  const roleRelationMap = new Map<string, string>();
  const seenRoleRelations = new Map<string, string>();
  for (const roleKey of roleKeys) {
    const rel = appRoleRelation(roleKey);
    const existing = seenRoleRelations.get(rel);
    if (existing) {
      throw new InvalidAuthorizationModelError(
        "manifest_collision",
        `App "${manifest.appId}" roles "${existing}" and "${roleKey}" normalize to the same relation "${rel}".`,
      );
    }
    seenRoleRelations.set(rel, roleKey);
    roleRelationMap.set(roleKey, rel);
  }

  const permKeys = Object.keys(manifest.permissions).sort();
  const permRelationMap = new Map<string, string>();
  const seenPermRelations = new Map<string, string>();
  for (const permKey of permKeys) {
    const rel = appPermissionRelation(permKey);
    const existing = seenPermRelations.get(rel);
    if (existing) {
      throw new InvalidAuthorizationModelError(
        "manifest_collision",
        `App "${manifest.appId}" permissions "${existing}" and "${permKey}" normalize to the same relation "${rel}".`,
      );
    }
    seenPermRelations.set(rel, permKey);
    permRelationMap.set(permKey, rel);
  }

  // Validate role `implies` references and collect reverse edges:
  // If role A `implies` role B, then B's userset includes `computedUserset: A`.
  const impliedBy = new Map<string, string[]>();
  for (const roleKey of roleKeys) {
    impliedBy.set(roleKey, []);
  }
  for (const roleKey of roleKeys) {
    const implies = manifest.roles[roleKey]?.implies ?? [];
    for (const target of implies) {
      if (!roleRelationMap.has(target)) {
        throw new InvalidAuthorizationModelError(
          "unknown_relation",
          `App "${manifest.appId}" role "${roleKey}" implies unknown role "${target}".`,
        );
      }
      if (target === roleKey) {
        throw new InvalidAuthorizationModelError(
          "cycle_detected",
          `App "${manifest.appId}" role "${roleKey}" cannot imply itself.`,
        );
      }
      const list = impliedBy.get(target);
      if (list) list.push(roleKey);
    }
  }

  // Cycle detection on `roles.*.implies`.
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visitRole = (roleKey: string): void => {
    if (visiting.has(roleKey)) {
      throw new InvalidAuthorizationModelError(
        "cycle_detected",
        `Cycle detected in role implies for app "${manifest.appId}" at role "${roleKey}".`,
      );
    }
    if (visited.has(roleKey)) return;
    visiting.add(roleKey);
    for (const target of manifest.roles[roleKey]?.implies ?? []) {
      visitRole(target);
    }
    visiting.delete(roleKey);
    visited.add(roleKey);
  };
  for (const roleKey of roleKeys) {
    visitRole(roleKey);
  }

  // Validate permission role references.
  const permEntries = new Map(Object.entries(manifest.permissions));
  const roleEntries = new Map(Object.entries(manifest.roles));
  for (const permKey of permKeys) {
    const permDef = permEntries.get(permKey);
    if (!permDef) continue;
    for (const roleKey of permDef.roles) {
      if (!roleRelationMap.has(roleKey)) {
        throw new InvalidAuthorizationModelError(
          "unknown_relation",
          `App "${manifest.appId}" permission "${permKey}" references unknown role "${roleKey}".`,
        );
      }
    }
  }

  // Validate legacy role aliases.
  const legacyRoleAliases: Record<string, string> = {};
  for (const [alias, target] of Object.entries(
    manifest.legacyRoleAliases ?? {},
  ).sort(([a], [b]) => a.localeCompare(b))) {
    if (!roleRelationMap.has(target)) {
      throw new InvalidAuthorizationModelError(
        "unknown_relation",
        `App "${manifest.appId}" legacyRoleAlias "${alias}" points to unknown role "${target}".`,
      );
    }
    legacyRoleAliases[alias] = target;
  }

  const relations: Record<string, OpenFgaUserset> = {
    org: { this: {} },
    creator: { this: {} },
  };
  const metaRelations: Record<string, OpenFgaRelationMetadata> = {
    org: { directly_related_user_types: [{ type: "org" }] },
    creator: { directly_related_user_types: [{ type: "user" }] },
  };

  const catalogRelations: CatalogRelationEntry[] = [
    {
      relation: "org",
      classification: "structural_link",
      key: "org",
      label: "Organization",
    },
    {
      relation: "creator",
      classification: "structural_link",
      key: "creator",
      label: "Creator",
    },
  ];

  for (const roleKey of roleKeys) {
    const roleDef = roleEntries.get(roleKey);
    const rel = roleRelationMap.get(roleKey);
    if (!roleDef || !rel) continue;
    const superiors = (impliedBy.get(roleKey) ?? [])
      .slice()
      .sort()
      .flatMap((r) => {
        const superiorRel = roleRelationMap.get(r);
        return superiorRel ? [superiorRel] : [];
      });

    relations[rel] =
      superiors.length > 0
        ? {
            union: {
              child: [
                { this: {} },
                ...superiors.map((superiorRel) => ({
                  computedUserset: { relation: superiorRel },
                })),
              ],
            },
          }
        : { this: {} };
    metaRelations[rel] = {
      directly_related_user_types: [...APP_DIRECT_SUBJECT_TYPES],
    };

    catalogRelations.push({
      relation: rel,
      classification: "assignable_role",
      key: roleKey,
      label: roleDef.label,
      ...(roleDef.labelKey ? { labelKey: roleDef.labelKey } : {}),
      ...(roleDef.description ? { description: roleDef.description } : {}),
      ...(roleDef.descriptionKey
        ? { descriptionKey: roleDef.descriptionKey }
        : {}),
      ...(roleDef.implies?.length ? { implies: [...roleDef.implies] } : {}),
    });
  }

  for (const permKey of permKeys) {
    const permDef = permEntries.get(permKey);
    const rel = permRelationMap.get(permKey);
    if (!permDef || !rel) continue;
    const uniqueRoleRels = [
      ...new Set(
        permDef.roles.flatMap((r) => {
          const roleRel = roleRelationMap.get(r);
          return roleRel ? [roleRel] : [];
        }),
      ),
    ].sort();
    const children: OpenFgaUserset[] = uniqueRoleRels.map((roleRel) => ({
      computedUserset: { relation: roleRel },
    }));
    children.push({ computedUserset: { relation: "creator" } });
    if (manifest.allowOrgAdmins) {
      children.push({
        tupleToUserset: {
          tupleset: { relation: "org" },
          computedUserset: { relation: "admin" },
        },
      });
    }
    const singleChild = children.at(0);
    relations[rel] =
      children.length === 1 && singleChild
        ? singleChild
        : { union: { child: children } };

    catalogRelations.push({
      relation: rel,
      classification: "computed_permission",
      key: permKey,
      label: permDef.label,
      ...(permDef.labelKey ? { labelKey: permDef.labelKey } : {}),
      ...(permDef.description ? { description: permDef.description } : {}),
      ...(permDef.descriptionKey
        ? { descriptionKey: permDef.descriptionKey }
        : {}),
      roles: [...permDef.roles],
    });
  }

  // `can_access` collapses entitlement and roles: creator, org admin, optional org member, or any app role.
  const canAccessChildren: OpenFgaUserset[] = [
    { computedUserset: { relation: "creator" } },
    {
      tupleToUserset: {
        tupleset: { relation: "org" },
        computedUserset: { relation: "admin" },
      },
    },
    ...(manifest.defaultOrgAccess === "all-members"
      ? [
          {
            tupleToUserset: {
              tupleset: { relation: "org" },
              computedUserset: { relation: "member" },
            },
          },
        ]
      : []),
    ...roleKeys.flatMap((r) => {
      const roleRel = roleRelationMap.get(r);
      return roleRel ? [{ computedUserset: { relation: roleRel } }] : [];
    }),
  ];
  relations.can_access = { union: { child: canAccessChildren } };
  catalogRelations.push({
    relation: "can_access",
    classification: "computed_permission",
    key: "can_access",
    label: "Access app",
  });

  const typeDefinition: OpenFgaTypeDefinition = {
    type: typeName,
    relations,
    metadata: { relations: metaRelations },
  };

  const resources: AppPermissionCatalogEntry["resources"] = {};
  for (const [resType, resDef] of Object.entries(manifest.resources ?? {}).sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    resources[resType] = {
      label: resDef.label,
      ...(resDef.labelKey ? { labelKey: resDef.labelKey } : {}),
      levels: resDef.levels
        ? [...resDef.levels]
        : ["viewer", "commenter", "editor", "admin"],
      allowPublic: resDef.allowPublic ?? true,
    };
  }

  const catalog: AppPermissionCatalogEntry = {
    appId: manifest.appId,
    typeName,
    label: manifest.label,
    ...(manifest.labelKey ? { labelKey: manifest.labelKey } : {}),
    defaultOrgAccess: manifest.defaultOrgAccess,
    allowOrgAdmins: manifest.allowOrgAdmins,
    relations: catalogRelations,
    resources,
    legacyRoleAliases,
  };

  const contentHash = hashAuthorizationModel({ typeDefinition, catalog });

  return {
    appId: manifest.appId,
    typeName,
    contentHash,
    manifest,
    typeDefinition,
    catalog,
  };
}

export function compileWorkspaceAuthorizationModel(
  inputs: readonly (
    | AppPermissionManifestInput
    | CompiledAppPermissionFragment
  )[],
  options?: {
    previousModel?: OpenFgaAuthorizationModel;
    maxDepth?: number;
  },
): CompiledWorkspaceAuthorizationModel {
  const compiled = inputs.map((item) =>
    isCompiledFragment(item) ? item : compileAppPermissionManifest(item),
  );
  compiled.sort((a, b) => a.appId.localeCompare(b.appId));

  const seenAppIds = new Set<string>();
  const seenTypeNames = new Map<string, string>();
  for (const fragment of compiled) {
    if (seenAppIds.has(fragment.appId)) {
      throw new InvalidAuthorizationModelError(
        "manifest_collision",
        `Duplicate permission manifest for appId "${fragment.appId}".`,
      );
    }
    seenAppIds.add(fragment.appId);
    const existingApp = seenTypeNames.get(fragment.typeName);
    if (existingApp) {
      throw new InvalidAuthorizationModelError(
        "manifest_collision",
        `Apps "${existingApp}" and "${fragment.appId}" collide on OpenFGA type "${fragment.typeName}".`,
      );
    }
    seenTypeNames.set(fragment.typeName, fragment.appId);
  }

  const typeDefinitions: OpenFgaTypeDefinition[] = [
    ...CORE_OPENFGA_TYPE_DEFINITIONS,
    ...compiled.map((f) => f.typeDefinition),
  ];

  const model: OpenFgaAuthorizationModel = {
    schema_version: OPENFGA_SCHEMA_VERSION,
    type_definitions: typeDefinitions,
  };

  validateBoundedOpenFgaModel(
    model,
    options?.maxDepth !== undefined
      ? { maxDepth: options.maxDepth }
      : undefined,
  );

  if (options?.previousModel) {
    const evolution = checkAdditiveModelEvolution(options.previousModel, model);
    if (!evolution.compatible) {
      throw new InvalidAuthorizationModelError(
        "breaking_evolution",
        `Authorization model update contains breaking changes: ${evolution.breakingChanges.join(" ")}`,
      );
    }
  }

  const modelId = hashAuthorizationModel(model);
  model.id = modelId;

  return {
    modelId,
    model,
    dsl: renderOpenFgaDsl(model),
    catalog: compiled.map((f) => f.catalog),
    fragments: compiled,
  };
}

const REGISTRY_KEY = Symbol.for("@agent-native/core/app-permission-manifests");

interface AppPermissionRegistryState {
  fragments: Map<string, CompiledAppPermissionFragment>;
  cachedKey?: string | undefined;
  cachedModel?: CompiledWorkspaceAuthorizationModel | undefined;
}

function getRegistryState(): AppPermissionRegistryState {
  const g = globalThis as typeof globalThis & {
    [REGISTRY_KEY]?: AppPermissionRegistryState;
  };
  return (g[REGISTRY_KEY] ??= {
    fragments: new Map(),
  });
}

export interface DefinedAppPermissions<
  TManifest extends AppPermissionManifestInput = AppPermissionManifestInput,
> {
  appId: TManifest["appId"];
  manifest: AppPermissionManifest;
  fragment: CompiledAppPermissionFragment;
  roles: readonly (keyof TManifest["roles"] & string)[];
  permissions: readonly (keyof NonNullable<TManifest["permissions"]> &
    string)[];
  roleRelation: (roleKey: keyof TManifest["roles"] & string) => string;
  permissionRelation: (
    permissionKey: keyof NonNullable<TManifest["permissions"]> & string,
  ) => string;
}

export function defineAppPermissions<
  const TManifest extends AppPermissionManifestInput,
>(manifest: TManifest): DefinedAppPermissions<TManifest> {
  const fragment = compileAppPermissionManifest(manifest);
  const state = getRegistryState();
  const existing = state.fragments.get(fragment.appId);
  if (!existing || existing.contentHash !== fragment.contentHash) {
    state.fragments.set(fragment.appId, fragment);
    state.cachedKey = undefined;
    state.cachedModel = undefined;
  }

  return {
    appId: fragment.appId as TManifest["appId"],
    manifest: fragment.manifest,
    fragment,
    roles: Object.keys(fragment.manifest.roles) as (keyof TManifest["roles"] &
      string)[],
    permissions: Object.keys(
      fragment.manifest.permissions,
    ) as (keyof NonNullable<TManifest["permissions"]> & string)[],
    roleRelation: (roleKey: string) => {
      if (!(roleKey in fragment.manifest.roles)) {
        throw new InvalidAuthorizationModelError(
          "unknown_relation",
          `Role "${roleKey}" is not declared by app "${fragment.appId}".`,
        );
      }
      return appRoleRelation(roleKey);
    },
    permissionRelation: (permissionKey: string) => {
      if (!(permissionKey in fragment.manifest.permissions)) {
        throw new InvalidAuthorizationModelError(
          "unknown_relation",
          `Permission "${permissionKey}" is not declared by app "${fragment.appId}".`,
        );
      }
      return appPermissionRelation(permissionKey);
    },
  };
}

export function getRegisteredAppPermissions(
  appId: string,
): CompiledAppPermissionFragment | undefined {
  return getRegistryState().fragments.get(appId.trim());
}

export function listRegisteredAppPermissions(): CompiledAppPermissionFragment[] {
  return [...getRegistryState().fragments.values()].sort((a, b) =>
    a.appId.localeCompare(b.appId),
  );
}

export function clearRegisteredAppPermissionsForTests(): void {
  const state = getRegistryState();
  state.fragments.clear();
  state.cachedKey = undefined;
  state.cachedModel = undefined;
}

export function getCompiledWorkspaceAuthorizationModel(): CompiledWorkspaceAuthorizationModel {
  const state = getRegistryState();
  const fragments = listRegisteredAppPermissions();
  const cacheKey = fragments
    .map((f) => `${f.appId}:${f.contentHash}`)
    .join("|");
  if (state.cachedModel && state.cachedKey === cacheKey) {
    return state.cachedModel;
  }
  const compiled = compileWorkspaceAuthorizationModel(fragments);
  state.cachedKey = cacheKey;
  state.cachedModel = compiled;
  return compiled;
}
