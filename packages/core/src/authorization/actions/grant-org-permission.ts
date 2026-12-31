import { randomUUID } from "node:crypto";

import { z } from "zod";

import { defineAction } from "../../action.js";
import { orgAdminAudit } from "../../audit/org-admin.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../../org/actions.js";
import { getRegisteredAppRoles } from "../../org/app-roles.js";
import { invalidateMemberOrgCaches } from "../../org/request-org-cache.js";
import {
  appObjectId,
  appRoleRelation,
  appTypeName,
  getRegisteredAppPermissions,
} from "../manifest.js";
import { formatOpenFgaObject, formatOpenFgaSubject } from "../openfga-model.js";
import { writeAuthzTuple } from "../postgres-provider.js";
import { syncOrgAppEntitlement } from "../sync.js";

const grantSchema = z.object({
  appId: z.string().trim().min(1).max(200),
  role: z.string().trim().min(1).max(100),
  principalType: z.enum(["user", "service_principal", "group", "org"]),
  principalId: z.string().trim().min(1).max(320),
});

const outputSchema = z.object({
  appId: z.string(),
  role: z.string(),
  roleLabel: z.string(),
  principalType: z.enum(["user", "service_principal", "group", "org"]),
  principalId: z.string(),
  affectedMemberCount: z.number(),
  added: z.literal(true),
});

function resolveAppRoleMeta(
  appId: string,
  roleInput: string,
): { role: string; roleLabel: string; hasManifest: boolean } {
  const manifest = getRegisteredAppPermissions(appId);
  if (manifest) {
    const resolved = manifest.catalog.legacyRoleAliases[roleInput] ?? roleInput;
    const roleDef = new Map(Object.entries(manifest.manifest.roles)).get(
      resolved,
    );
    if (!roleDef) {
      throw new Error(`Role "${roleInput}" is not declared by app "${appId}".`);
    }
    return {
      role: resolved,
      roleLabel: roleDef.label,
      hasManifest: true,
    };
  }
  const legacy = getRegisteredAppRoles(appId);
  if (legacy && legacy.roles.includes(roleInput)) {
    return {
      role: roleInput,
      roleLabel: legacy.roleLabels?.[roleInput] ?? roleInput,
      hasManifest: false,
    };
  }
  throw new Error(`App "${appId}" does not declare role "${roleInput}".`);
}

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Grant a predefined app role to a member, group, service principal, or all organization members.",
  access: { scope: "org" },
  schema: grantSchema,
  outputSchema,
  audit: orgAdminAudit({
    targetType: "org-permission-binding",
    targetId: (args) =>
      `${args.appId}:${args.role}:${args.principalType}:${args.principalId}`,
    summary: (args) =>
      `Granted ${args.appId} role ${args.role} to ${args.principalType}:${args.principalId}`,
  }),
  needsApproval: true,
  allowPersistentApproval: false,
  run: async (args, ctx) => {
    const caller = await requireOrgMember(ctx, true);
    const { role, roleLabel, hasManifest } = resolveAppRoleMeta(
      args.appId,
      args.role,
    );
    if (!hasManifest && args.principalType !== "user") {
      throw new Error(
        `App "${args.appId}" uses legacy roles and only supports user grants. Declare a defineAppPermissions manifest to grant roles to groups, organizations, or service principals.`,
      );
    }
    const db = getDbExec();

    let subjectRef: string;
    let normalizedPrincipalId = args.principalId.trim();
    let affectedMemberCount = 1;

    if (args.principalType === "user") {
      normalizedPrincipalId = normalizedPrincipalId.toLowerCase();
      const memberRes = await db.execute({
        sql: `SELECT 1 FROM org_members
              WHERE org_id = ? AND LOWER(email) = ?
                AND federation_removal_pending_at IS NULL
              LIMIT 1`,
        args: [caller.orgId, normalizedPrincipalId],
      });
      if (memberRes.rows.length === 0) {
        throw new Error(
          `"${normalizedPrincipalId}" is not an active member of this organization.`,
        );
      }
      subjectRef = formatOpenFgaSubject("user", normalizedPrincipalId);
    } else if (args.principalType === "group") {
      const groupRes = await db.execute({
        sql: `SELECT id, member_emails_json FROM workspace_user_groups
              WHERE org_id = ? AND id = ? LIMIT 1`,
        args: [caller.orgId, normalizedPrincipalId],
      });
      const row = groupRes.rows[0] as
        | { member_emails_json?: unknown }
        | undefined;
      if (!row) {
        throw new Error(
          `Group "${normalizedPrincipalId}" was not found in this organization.`,
        );
      }
      affectedMemberCount = 0;
      if (typeof row.member_emails_json === "string") {
        try {
          const parsed: unknown = JSON.parse(row.member_emails_json);
          if (Array.isArray(parsed)) affectedMemberCount = parsed.length;
        } catch {
          affectedMemberCount = 0;
        }
      }
      subjectRef = formatOpenFgaSubject(
        "group",
        `${caller.orgId}/${normalizedPrincipalId}`,
        "member",
      );
    } else if (args.principalType === "org") {
      if (normalizedPrincipalId !== caller.orgId) {
        throw new Error(
          "Organization-wide grants must target the active organization.",
        );
      }
      const countRes = await db.execute({
        sql: `SELECT COUNT(*) AS cnt FROM org_members
              WHERE org_id = ? AND federation_removal_pending_at IS NULL`,
        args: [caller.orgId],
      });
      affectedMemberCount = Number(
        (countRes.rows[0] as { cnt?: unknown } | undefined)?.cnt ?? 0,
      );
      subjectRef = formatOpenFgaSubject("org", caller.orgId, "member");
    } else {
      const qualified = normalizedPrincipalId.includes("/")
        ? normalizedPrincipalId
        : `${caller.orgId}/${normalizedPrincipalId}`;
      if (!qualified.startsWith(`${caller.orgId}/`)) {
        throw new Error(
          "Service principal grants must belong to the active organization.",
        );
      }
      normalizedPrincipalId = qualified;
      subjectRef = formatOpenFgaSubject("service_principal", qualified);
    }

    const existingEnt = await db.execute({
      sql: `SELECT 1 FROM org_app_entitlements WHERE org_id = ? AND app_id = ? LIMIT 1`,
      args: [caller.orgId, args.appId],
    });
    if (existingEnt.rows.length === 0) {
      const manifest = getRegisteredAppPermissions(args.appId);
      await syncOrgAppEntitlement(caller.orgId, args.appId, {
        ownerEmail: caller.email,
        status: "active",
        accessMode:
          manifest?.catalog.defaultOrgAccess === "all-members"
            ? "all"
            : "restricted",
        updatedBy: caller.email,
      });
    }

    await writeAuthzTuple(
      caller.orgId,
      {
        object: formatOpenFgaObject(
          appTypeName(args.appId),
          appObjectId(caller.orgId, args.appId),
        ),
        relation: appRoleRelation(role),
        user: subjectRef,
      },
      { createdBy: caller.email },
    );

    if (args.principalType === "user") {
      await db.execute({
        sql: `INSERT INTO app_member_roles (id, org_id, app_id, email, role, updated_by, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT DO NOTHING`,
        args: [
          randomUUID(),
          caller.orgId,
          args.appId,
          normalizedPrincipalId,
          role,
          caller.email,
          Date.now(),
        ],
      });
    }

    invalidateMemberOrgCaches();

    return {
      appId: args.appId,
      role,
      roleLabel,
      principalType: args.principalType,
      principalId: normalizedPrincipalId,
      affectedMemberCount,
      added: true as const,
    };
  },
});
