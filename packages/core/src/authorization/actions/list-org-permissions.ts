import { z } from "zod";

import { defineAction } from "../../action.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../../org/actions.js";
import {
  getAppPermissionOverrides,
  getRegisteredAppRolePolicy,
  getRegisteredAppRoles,
  listRegisteredAppRoles,
  resolveAppRole,
} from "../../org/app-roles.js";
import {
  appObjectId,
  appPermissionRelation,
  appRoleRelation,
  appTypeName,
  compileAppPermissionManifest,
  getCompiledWorkspaceAuthorizationModel,
  listRegisteredAppPermissions,
  type AppPermissionCatalogEntry,
} from "../manifest.js";
import {
  formatOpenFgaObject,
  formatOpenFgaSubject,
  parseOpenFgaRef,
} from "../openfga-model.js";
import { batchCheckAuthz, readOrgAuthzTuples } from "../postgres-provider.js";

const appCapabilitiesSchema = z.object({
  canAccess: z.boolean(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
});

const bindingSchema = z.object({
  appId: z.string(),
  role: z.string(),
  roleLabel: z.string(),
  principalType: z.enum(["user", "service_principal", "group", "org"]),
  principalId: z.string(),
  principalLabel: z.string(),
  affectedMemberCount: z.number(),
});

const outputSchema = z.object({
  orgId: z.string(),
  isAdmin: z.boolean(),
  caller: z.object({
    email: z.string(),
    orgRole: z.enum(["owner", "admin", "member"]),
    capabilitiesByApp: z.record(z.string(), appCapabilitiesSchema),
  }),
  catalog: z.array(z.unknown()),
  entitlements: z.array(
    z.object({
      appId: z.string(),
      ownerEmail: z.string(),
      status: z.enum(["active", "disabled"]),
      accessMode: z.enum(["restricted", "all"]),
    }),
  ),
  bindings: z.array(bindingSchema),
  members: z.array(
    z.object({
      email: z.string(),
      role: z.enum(["owner", "admin", "member"]),
    }),
  ),
  groups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      memberCount: z.number(),
    }),
  ),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function legacyCatalogEntries(
  existingAppIds: ReadonlySet<string>,
): AppPermissionCatalogEntry[] {
  const entries: AppPermissionCatalogEntry[] = [];
  for (const descriptor of listRegisteredAppRoles()) {
    if (existingAppIds.has(descriptor.appId)) continue;
    const roles: Record<string, { label: string }> = {};
    for (const role of descriptor.roles) {
      roles[role] = { label: descriptor.roleLabels?.[role] ?? role };
    }
    const permissions: Record<string, { roles: string[]; label: string }> = {};
    for (const [perm, permRoles] of Object.entries(
      descriptor.permissions ?? {},
    )) {
      if (!permRoles || permRoles.length === 0) continue;
      permissions[perm] = {
        roles: [...permRoles],
        label: descriptor.permissionLabels?.[perm] ?? perm,
      };
    }
    entries.push(
      compileAppPermissionManifest({
        appId: descriptor.appId,
        label: descriptor.label ?? descriptor.appId,
        roles,
        permissions,
      }).catalog,
    );
  }
  return entries;
}

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as {
    code?: unknown;
    cause?: { code?: unknown };
    message?: unknown;
  };
  const code = e.code ?? e.cause?.code;
  if (code === "42P01") return true;
  const msg = String(e.message ?? "").toLowerCase();
  return msg.includes("does not exist") || msg.includes("no such table");
}

export default defineAction({
  description:
    "List organization permissions catalog, app entitlements, principal role bindings, and the caller's effective capabilities across workspace apps.",
  http: { method: "GET" },
  readOnly: true,
  access: { scope: "org" },
  schema: z.object({
    appId: z.string().trim().min(1).max(200).optional(),
    capabilitiesOnly: z.boolean().optional(),
  }),
  outputSchema,
  run: async (args, ctx) => {
    const caller = await requireOrgMember(ctx);
    const isAdmin = caller.role === "owner" || caller.role === "admin";
    const db = getDbExec();

    const manifests = listRegisteredAppPermissions();
    const manifestCatalog = manifests.map((m) => ({
      ...m.catalog,
      source: "manifest" as const,
    }));
    const catalogIds = new Set(manifestCatalog.map((c) => c.appId));
    const legacyCatalog = legacyCatalogEntries(catalogIds).map((c) => ({
      ...c,
      source: "legacy" as const,
    }));
    const fullCatalog = [...manifestCatalog, ...legacyCatalog].filter(
      (entry) => !args.appId || entry.appId === args.appId,
    );
    fullCatalog.sort((a, b) => a.appId.localeCompare(b.appId));

    const compiledModel = getCompiledWorkspaceAuthorizationModel().model;

    const entMap = new Map<
      string,
      {
        appId: string;
        ownerEmail: string;
        status: "active" | "disabled";
        accessMode: "restricted" | "all";
      }
    >();
    const [tuples] = await Promise.all([
      readOrgAuthzTuples(caller.orgId),
      (async () => {
        try {
          const entRes = await db.execute({
            sql: `SELECT app_id, owner_email, status, access_mode
                  FROM org_app_entitlements
                  WHERE org_id = ?`,
            args: [caller.orgId],
          });
          for (const row of entRes.rows.filter(isRecord)) {
            const appId = String(row.app_id ?? "").trim();
            if (!appId) continue;
            entMap.set(appId, {
              appId,
              ownerEmail: String(row.owner_email ?? "")
                .trim()
                .toLowerCase(),
              status: row.status === "disabled" ? "disabled" : "active",
              accessMode: row.access_mode === "all" ? "all" : "restricted",
            });
          }
        } catch (error) {
          if (!isMissingTableError(error)) throw error;
        }
      })(),
    ]);

    // Compute caller's effective capabilities per app in parallel.
    const callerRef = formatOpenFgaSubject("user", caller.email.toLowerCase());
    const capabilityEntries = await Promise.all(
      fullCatalog.map(async (entry) => {
        const ent = entMap.get(entry.appId);
        const isDisabled = ent?.status === "disabled";
        const isAllMembers =
          ent?.accessMode === "all" ||
          (!ent && entry.defaultOrgAccess === "all-members");

        if (isDisabled) {
          return [
            entry.appId,
            { canAccess: false, roles: [], permissions: [] },
          ] as const;
        }

        const typeName = appTypeName(entry.appId);
        const hasTypeInModel = compiledModel.type_definitions.some(
          (t) => t.type === typeName,
        );
        const roleRels = entry.relations.filter(
          (r) => r.classification === "assignable_role",
        );
        const permRels = entry.relations.filter(
          (r) =>
            r.classification === "computed_permission" &&
            r.key !== "can_access",
        );

        if (hasTypeInModel) {
          const appObj = formatOpenFgaObject(
            typeName,
            appObjectId(caller.orgId, entry.appId),
          );
          const queries = [
            { user: callerRef, relation: "can_access", object: appObj },
            ...roleRels.map((r) => ({
              user: callerRef,
              relation: appRoleRelation(r.key),
              object: appObj,
            })),
            ...permRels.map((p) => ({
              user: callerRef,
              relation: appPermissionRelation(p.key),
              object: appObj,
            })),
          ];
          const results = await batchCheckAuthz(caller.orgId, queries, {
            model: compiledModel,
          });
          const roles = roleRels
            .filter((_, idx) => results[1 + idx]?.allowed)
            .map((r) => r.key);
          const permissions = permRels
            .filter((_, idx) => results[1 + roleRels.length + idx]?.allowed)
            .map((p) => p.key);
          const canAccess =
            isAllMembers ||
            isAdmin ||
            ent?.ownerEmail === caller.email.toLowerCase() ||
            results[0]?.allowed === true;
          return [entry.appId, { canAccess, roles, permissions }] as const;
        }

        const descriptor = getRegisteredAppRoles(entry.appId);
        let roles: string[] = [];
        let permissions: string[] = [];
        if (descriptor) {
          const policy = getRegisteredAppRolePolicy(entry.appId);
          const allPermKeys = Object.keys(descriptor.permissions ?? {});
          if (policy?.allowOrgAdmins && isAdmin) {
            permissions = allPermKeys;
          } else {
            const [roleResult, overrides] = await Promise.all([
              resolveAppRole(descriptor, {
                userEmail: caller.email,
                orgId: caller.orgId,
              }),
              getAppPermissionOverrides(entry.appId, caller.orgId),
            ]);
            if (roleResult.status === "assigned") {
              roles = roleResult.roles;
            } else if (
              roleResult.status === "unassigned" &&
              policy?.unassignedRole &&
              !roleResult.hasAssignments
            ) {
              roles = [policy.unassignedRole];
            }
            const overrideMap = new Map(Object.entries(overrides));
            const descPermMap = new Map(
              Object.entries(descriptor.permissions ?? {}),
            );
            permissions = allPermKeys.filter((perm) => {
              const grants =
                overrideMap.get(perm) ?? descPermMap.get(perm) ?? [];
              return roles.some((role) => grants.includes(role));
            });
          }
        }
        const canAccess =
          isAllMembers ||
          isAdmin ||
          ent?.ownerEmail === caller.email.toLowerCase() ||
          roles.length > 0 ||
          permissions.length > 0;
        return [entry.appId, { canAccess, roles, permissions }] as const;
      }),
    );
    const capabilitiesByApp: Record<
      string,
      { canAccess: boolean; roles: string[]; permissions: string[] }
    > = Object.fromEntries(capabilityEntries);

    if (!isAdmin || args.capabilitiesOnly) {
      return {
        orgId: caller.orgId,
        isAdmin,
        caller: {
          email: caller.email,
          orgRole: caller.role,
          capabilitiesByApp,
        },
        catalog: fullCatalog,
        entitlements: [],
        bindings: [],
        members: [],
        groups: [],
      };
    }

    const groups: { id: string; name: string; memberCount: number }[] = [];
    const groupById = new Map<string, { name: string; memberCount: number }>();
    const [membersRes] = await Promise.all([
      db.execute({
        sql: `SELECT LOWER(email) AS email, role
              FROM org_members
              WHERE org_id = ? AND federation_removal_pending_at IS NULL
              ORDER BY LOWER(email) ASC`,
        args: [caller.orgId],
      }),
      (async () => {
        try {
          const groupsRes = await db.execute({
            sql: `SELECT id, name, member_emails_json
                  FROM workspace_user_groups
                  WHERE org_id = ?
                  ORDER BY LOWER(name) ASC`,
            args: [caller.orgId],
          });
          for (const row of groupsRes.rows.filter(isRecord)) {
            const id = String(row.id ?? "").trim();
            const name = String(row.name ?? id);
            if (!id) continue;
            let memberCount = 0;
            if (typeof row.member_emails_json === "string") {
              try {
                const parsed: unknown = JSON.parse(row.member_emails_json);
                if (Array.isArray(parsed)) memberCount = parsed.length;
              } catch {
                memberCount = 0;
              }
            }
            groups.push({ id, name, memberCount });
            groupById.set(id, { name, memberCount });
          }
        } catch (error) {
          if (!isMissingTableError(error)) throw error;
        }
      })(),
    ]);
    const members = membersRes.rows
      .filter(isRecord)
      .map((row) => {
        const rawRole = String(row.role ?? "member");
        const role: "owner" | "admin" | "member" =
          rawRole === "owner" || rawRole === "admin" ? rawRole : "member";
        return { email: String(row.email ?? ""), role };
      })
      .filter((m) => m.email.length > 0);

    const catalogByType = new Map(fullCatalog.map((c) => [c.typeName, c]));
    const bindings: z.infer<typeof bindingSchema>[] = [];
    for (const tuple of tuples) {
      const obj = parseOpenFgaRef(tuple.object);
      const entry = catalogByType.get(obj.type);
      if (!entry) continue;
      if (obj.id !== appObjectId(caller.orgId, entry.appId)) continue;
      const relMeta = entry.relations.find(
        (r) =>
          r.classification === "assignable_role" &&
          r.relation === tuple.relation,
      );
      if (!relMeta) continue;
      const sub = parseOpenFgaRef(tuple.user);
      if (
        sub.type !== "user" &&
        sub.type !== "service_principal" &&
        sub.type !== "group" &&
        sub.type !== "org"
      ) {
        continue;
      }

      if (sub.type === "org") {
        bindings.push({
          appId: entry.appId,
          role: relMeta.key,
          roleLabel: relMeta.label,
          principalType: "org",
          principalId: sub.id,
          principalLabel: "All organization members",
          affectedMemberCount: members.length,
        });
      } else if (sub.type === "group") {
        const rawGroupId = sub.id.startsWith(`${caller.orgId}/`)
          ? sub.id.slice(caller.orgId.length + 1)
          : sub.id;
        const g = groupById.get(rawGroupId);
        bindings.push({
          appId: entry.appId,
          role: relMeta.key,
          roleLabel: relMeta.label,
          principalType: "group",
          principalId: rawGroupId,
          principalLabel: g?.name ?? rawGroupId,
          affectedMemberCount: g?.memberCount ?? 0,
        });
      } else if (sub.type === "service_principal") {
        bindings.push({
          appId: entry.appId,
          role: relMeta.key,
          roleLabel: relMeta.label,
          principalType: "service_principal",
          principalId: sub.id,
          principalLabel: sub.id,
          affectedMemberCount: 1,
        });
      } else {
        bindings.push({
          appId: entry.appId,
          role: relMeta.key,
          roleLabel: relMeta.label,
          principalType: "user",
          principalId: sub.id,
          principalLabel: sub.id,
          affectedMemberCount: 1,
        });
      }
    }

    const entitlements = fullCatalog.map((entry) => {
      const existing = entMap.get(entry.appId);
      if (existing) return existing;
      return {
        appId: entry.appId,
        ownerEmail: "",
        status: "active" as const,
        accessMode:
          entry.defaultOrgAccess === "all-members"
            ? ("all" as const)
            : ("restricted" as const),
      };
    });

    return {
      orgId: caller.orgId,
      isAdmin: true,
      caller: {
        email: caller.email,
        orgRole: caller.role,
        capabilitiesByApp,
      },
      catalog: fullCatalog,
      entitlements,
      bindings,
      members,
      groups,
    };
  },
});
