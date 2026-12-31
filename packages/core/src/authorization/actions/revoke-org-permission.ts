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
import { deleteAuthzTuple, listAuthzPrincipals } from "../postgres-provider.js";

const revokeSchema = z.object({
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
  removed: z.boolean(),
});

function resolveAppRoleMeta(
  appId: string,
  roleInput: string,
): { role: string; roleLabel: string; allowOrgAdmins: boolean } {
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
      allowOrgAdmins: manifest.manifest.allowOrgAdmins,
    };
  }
  const legacy = getRegisteredAppRoles(appId);
  if (legacy && legacy.roles.includes(roleInput)) {
    return {
      role: roleInput,
      roleLabel: legacy.roleLabels?.[roleInput] ?? roleInput,
      allowOrgAdmins: false,
    };
  }
  throw new Error(`App "${appId}" does not declare role "${roleInput}".`);
}

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Revoke a predefined app role from a member, group, service principal, or all organization members.",
  access: { scope: "org" },
  schema: revokeSchema,
  outputSchema,
  audit: orgAdminAudit({
    targetType: "org-permission-binding",
    targetId: (args) =>
      `${args.appId}:${args.role}:${args.principalType}:${args.principalId}`,
    summary: (args) =>
      `Revoked ${args.appId} role ${args.role} from ${args.principalType}:${args.principalId}`,
  }),
  needsApproval: true,
  allowPersistentApproval: false,
  run: async (args, ctx) => {
    const caller = await requireOrgMember(ctx, true);
    const { role, roleLabel, allowOrgAdmins } = resolveAppRoleMeta(
      args.appId,
      args.role,
    );
    const db = getDbExec();
    const objectRef = formatOpenFgaObject(
      appTypeName(args.appId),
      appObjectId(caller.orgId, args.appId),
    );
    const relation = appRoleRelation(role);

    let normalizedPrincipalId = args.principalId.trim();
    let subjectRef: string;
    let affectedMemberCount = 1;

    if (args.principalType === "user") {
      normalizedPrincipalId = normalizedPrincipalId.toLowerCase();
      if (
        !allowOrgAdmins &&
        normalizedPrincipalId === caller.email.toLowerCase()
      ) {
        const holders = await listAuthzPrincipals(caller.orgId, {
          object: objectRef,
          relation,
          subjectTypes: ["user"],
        });
        if (holders.length <= 1) {
          throw new Error(
            `Cannot revoke your own "${roleLabel}" role on "${args.appId}" because no other member holds it.`,
          );
        }
      }
      subjectRef = formatOpenFgaSubject("user", normalizedPrincipalId);
    } else if (args.principalType === "group") {
      const groupRes = await db.execute({
        sql: `SELECT member_emails_json FROM workspace_user_groups
              WHERE org_id = ? AND id = ? LIMIT 1`,
        args: [caller.orgId, normalizedPrincipalId],
      });
      const row = groupRes.rows[0] as
        | { member_emails_json?: unknown }
        | undefined;
      affectedMemberCount = 0;
      if (row && typeof row.member_emails_json === "string") {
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
          "Organization-wide revocations must target the active organization.",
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
      normalizedPrincipalId = qualified;
      subjectRef = formatOpenFgaSubject("service_principal", qualified);
    }

    const deleted = await deleteAuthzTuple(caller.orgId, {
      object: objectRef,
      relation,
      user: subjectRef,
    });

    if (args.principalType === "user") {
      await db.execute({
        sql: `DELETE FROM app_member_roles
              WHERE org_id = ? AND app_id = ? AND LOWER(email) = ? AND role = ?`,
        args: [caller.orgId, args.appId, normalizedPrincipalId, role],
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
      removed: deleted > 0,
    };
  },
});
