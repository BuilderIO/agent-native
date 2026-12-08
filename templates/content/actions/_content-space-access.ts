import { ActionContractError } from "@agent-native/core/action";
import { getDbExec, type DbExec } from "@agent-native/core/db";
import {
  verifiedChannelMemberOrgRole,
  type OrgRole,
} from "@agent-native/core/org";
import {
  canManageOrg,
  orgRoleAtLeast,
} from "@agent-native/core/org/permissions";
import { readOrgMemberRole } from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { and, eq, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";

export type ContentSpaceRole = "viewer" | "editor" | "owner";

export type ContentSpaceAccess = {
  space: typeof schema.contentSpaces.$inferSelect;
  authority: { userEmail: string; orgId: string | null };
  role: ContentSpaceRole;
};

function isDelegatedIdentityMismatch(orgId: string, email: string): boolean {
  const request = getRequestContext();
  return (
    request?.a2aIdentityAssurance === "org-member" &&
    (request.orgId?.trim() !== orgId.trim() ||
      request.userEmail?.trim().toLowerCase() !== email.trim().toLowerCase())
  );
}

function preserveDelegatedMemberRole(
  orgId: string,
  email: string,
  validatedRole: string,
  verifiedRole: string,
): string {
  const request = getRequestContext();
  return request?.a2aIdentityAssurance === "org-member" &&
    request.orgId?.trim() === orgId.trim() &&
    request.userEmail?.trim().toLowerCase() === email.trim().toLowerCase()
    ? verifiedRole
    : validatedRole;
}

type ContentOrganizationMembership = {
  role: string;
  name: string;
  createdBy: string;
  identityAuthority: unknown;
  identityId: unknown;
};

function asOrgRole(role: string): OrgRole | null {
  return role === "owner" || role === "admin" || role === "member"
    ? role
    : null;
}

export function contentSpaceRoleForOrgRole(role: string): ContentSpaceRole {
  const orgRole = asOrgRole(role);
  if (orgRole === "owner") return "owner";
  return canManageOrg(orgRole) ? "editor" : "viewer";
}

export function canContributeToOrgSpace(role: string): boolean {
  return orgRoleAtLeast(asOrgRole(role), "member");
}

export function normalizeContentSpaceEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!normalized)
    throw new ActionContractError("Sign in to select a Content space.", {
      errorCode: "UNAUTHORIZED",
      statusCode: 401,
    });
  return normalized;
}

async function revalidateFederatedMembership(
  orgId: string,
  email: string,
  membership: ContentOrganizationMembership,
): Promise<ContentOrganizationMembership | null> {
  const identityAuthority = String(membership.identityAuthority ?? "").trim();
  const identityId = String(membership.identityId ?? "").trim();
  if (!identityAuthority && !identityId) return membership;

  const { validateFederatedOrganizationMembershipForCurrentRequest } =
    await import("@agent-native/core/org");
  const validation =
    await validateFederatedOrganizationMembershipForCurrentRequest({
      orgId,
      email,
    });
  if (!validation.active) return null;
  return {
    ...membership,
    role: validation.role ?? membership.role,
  };
}

/**
 * A chat channel's shared account holds no membership rows. When the request
 * carries a verified channel grant for this org, it counts as a plain member.
 */
async function channelMemberOrganization(
  orgId: string,
  source: { db?: any; exec?: DbExec },
): Promise<ContentOrganizationMembership | null> {
  let row:
    | {
        name?: unknown;
        createdBy?: unknown;
        identityAuthority?: unknown;
        identityId?: unknown;
      }
    | undefined;
  if (source.db) {
    const { organizations } = await import("@agent-native/core/org");
    [row] = await source.db
      .select({
        name: organizations.name,
        createdBy: organizations.createdBy,
        identityAuthority: organizations.identityAuthority,
        identityId: organizations.identityId,
      })
      .from(organizations)
      .where(eq(organizations.id, orgId))
      .limit(1);
  } else {
    const result = await (source.exec ?? getDbExec()).execute({
      sql: `SELECT name, created_by AS "createdBy",
                   identity_authority AS "identityAuthority",
                   identity_id AS "identityId"
            FROM organizations WHERE id = $1 LIMIT 1`,
      args: [orgId],
    });
    row = result.rows[0] as typeof row;
  }
  if (
    !row ||
    typeof row.name !== "string" ||
    typeof row.createdBy !== "string"
  ) {
    return null;
  }
  return {
    role: "member",
    name: row.name,
    createdBy: row.createdBy,
    identityAuthority: row.identityAuthority,
    identityId: row.identityId,
  };
}

export async function getContentOrganizationMembership(
  orgId: string,
  userEmail: string,
  options: { db?: any } = {},
): Promise<{ role: string; name: string; createdBy: string } | null> {
  if (isDelegatedIdentityMismatch(orgId, userEmail)) return null;
  if (verifiedChannelMemberOrgRole(userEmail, orgId)) {
    return channelMemberOrganization(orgId, { db: options.db });
  }

  const verifiedRole = await readOrgMemberRole(orgId, userEmail);
  if (!verifiedRole) return null;

  if (options.db) {
    const { organizations, orgMembers } =
      await import("@agent-native/core/org");
    const [row] = await options.db
      .select({
        role: orgMembers.role,
        name: organizations.name,
        createdBy: organizations.createdBy,
        identityAuthority: organizations.identityAuthority,
        identityId: organizations.identityId,
      })
      .from(orgMembers)
      .innerJoin(organizations, eq(organizations.id, orgMembers.orgId))
      .where(
        and(
          eq(orgMembers.orgId, orgId),
          isNull(orgMembers.federationRemovalPendingAt),
          sql`LOWER(${orgMembers.email}) = ${normalizeContentSpaceEmail(userEmail)}`,
        ),
      )
      .limit(1);
    if (!row) return null;
    const validated = await revalidateFederatedMembership(orgId, userEmail, {
      role: (typeof row.role === "string"
        ? row.role
        : (JSON.stringify(row.role) ?? "member")
      ).toLowerCase(),
      name: row.name,
      createdBy: row.createdBy,
      identityAuthority: row.identityAuthority,
      identityId: row.identityId,
    });
    return validated
      ? {
          ...validated,
          role: preserveDelegatedMemberRole(
            orgId,
            userEmail,
            validated.role,
            verifiedRole,
          ),
        }
      : null;
  }
  const result = await getDbExec().execute({
    sql: `SELECT m.role AS role, o.name AS name, o.created_by AS "createdBy",
                 o.identity_authority AS "identityAuthority",
                 o.identity_id AS "identityId"
          FROM org_members m
          INNER JOIN organizations o ON o.id = m.org_id
          WHERE m.org_id = $1 AND LOWER(m.email) = $2
            AND m.federation_removal_pending_at IS NULL
          LIMIT 1`,
    args: [orgId, normalizeContentSpaceEmail(userEmail)],
  });
  const row = result.rows[0] as
    | {
        role?: unknown;
        name?: unknown;
        createdBy?: unknown;
        identityAuthority?: unknown;
        identityId?: unknown;
      }
    | undefined;
  if (
    !row ||
    typeof row.name !== "string" ||
    typeof row.createdBy !== "string"
  ) {
    return null;
  }
  const validated = await revalidateFederatedMembership(orgId, userEmail, {
    role: (typeof row.role === "string"
      ? row.role
      : (JSON.stringify(row.role) ?? "member")
    ).toLowerCase(),
    name: row.name,
    createdBy: row.createdBy,
    identityAuthority: row.identityAuthority,
    identityId: row.identityId,
  });
  return validated
    ? {
        ...validated,
        role: preserveDelegatedMemberRole(
          orgId,
          userEmail,
          validated.role,
          verifiedRole,
        ),
      }
    : null;
}

export async function listContentOrganizationMemberships(
  userEmail: string,
  transaction?: DbExec,
) {
  const request = getRequestContext();
  const normalizedEmail = normalizeContentSpaceEmail(userEmail);
  const channelOrgId = request?.verifiedChannelMember?.orgId;
  if (
    channelOrgId &&
    verifiedChannelMemberOrgRole(normalizedEmail, channelOrgId)
  ) {
    const membership = await channelMemberOrganization(channelOrgId, {
      exec: transaction,
    });
    return membership ? [{ orgId: channelOrgId, ...membership }] : [];
  }
  const delegated = request?.a2aIdentityAssurance === "org-member";
  if (
    delegated &&
    (!request.orgId?.trim() ||
      request.userEmail?.trim().toLowerCase() !== normalizedEmail)
  ) {
    return [];
  }

  if (transaction) {
    const relation = await transaction.execute({
      sql: "SELECT to_regclass('org_members') AS relation",
      args: [],
    });
    if (!relation.rows[0]?.relation) return [];
  }
  let result;
  try {
    result = await (transaction ?? getDbExec()).execute({
      sql: `SELECT m.org_id AS "orgId", m.role AS role, o.name AS name,
                 o.created_by AS "createdBy",
                 o.identity_authority AS "identityAuthority",
                 o.identity_id AS "identityId"
          FROM org_members m
          INNER JOIN organizations o ON o.id = m.org_id
          WHERE LOWER(m.email) = $1
            AND m.federation_removal_pending_at IS NULL
            ${delegated ? "AND m.org_id = $2" : ""}
          ORDER BY m.org_id ASC`,
      args: delegated
        ? [normalizedEmail, request!.orgId!.trim()]
        : [normalizedEmail],
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("does not exist")) {
      return [];
    }
    throw error;
  }
  const memberships = result.rows
    .map((row: any) => ({
      orgId: typeof row.orgId === "string" ? row.orgId : row.org_id,
      role: (typeof row.role === "string"
        ? row.role
        : (JSON.stringify(row.role) ?? "member")
      ).toLowerCase(),
      name: row.name,
      createdBy: row.createdBy ?? row.created_by,
      identityAuthority: row.identityAuthority ?? row.identity_authority,
      identityId: row.identityId ?? row.identity_id,
    }))
    .map((row: ContentOrganizationMembership & { orgId?: string }) => ({
      ...row,
      role:
        row.role === "owner" || row.role === "admin" || row.role === "member"
          ? delegated
            ? "member"
            : row.role
          : null,
    }))
    .filter(
      (row): row is ContentOrganizationMembership & { orgId: string } =>
        typeof row.orgId === "string" &&
        typeof row.name === "string" &&
        typeof row.createdBy === "string" &&
        row.role !== null,
    );
  return Promise.all(
    memberships.map(async ({ orgId, ...membership }) => {
      const validated = await revalidateFederatedMembership(
        orgId,
        userEmail,
        membership,
      );
      return validated
        ? {
            orgId,
            ...validated,
            role: preserveDelegatedMemberRole(
              orgId,
              normalizedEmail,
              validated.role,
              membership.role,
            ),
          }
        : null;
    }),
  ).then((validated) =>
    validated.filter(
      (row): row is ContentOrganizationMembership & { orgId: string } =>
        row !== null,
    ),
  );
}

export async function resolveContentSpaceAccess(
  spaceId: string,
  requiredRole: "viewer" | "contributor" | "editor" = "viewer",
  options: { db?: any } = {},
): Promise<ContentSpaceAccess> {
  const userEmail = getRequestUserEmail();
  if (!userEmail)
    throw new ActionContractError("Sign in to select a Content space.", {
      errorCode: "UNAUTHORIZED",
      statusCode: 401,
    });
  const normalizedUserEmail = normalizeContentSpaceEmail(userEmail);
  const [space] = await (options.db ?? getDb())
    .select()
    .from(schema.contentSpaces)
    .where(eq(schema.contentSpaces.id, spaceId));
  if (!space || space.archivedAt)
    throw new ActionContractError("Content space not found.", {
      errorCode: "SPACE_NOT_FOUND",
      statusCode: 404,
    });

  if (!space.orgId) {
    if (normalizeContentSpaceEmail(space.ownerEmail) !== normalizedUserEmail) {
      throw new ActionContractError("Content space not found.", {
        errorCode: "SPACE_NOT_FOUND",
        statusCode: 404,
      });
    }
    return {
      space,
      authority: { userEmail: normalizedUserEmail, orgId: null },
      role: "owner",
    };
  }

  const membership = await getContentOrganizationMembership(
    space.orgId,
    normalizedUserEmail,
    options,
  );
  if (!membership)
    throw new ActionContractError("Content space not found.", {
      errorCode: "SPACE_NOT_FOUND",
      statusCode: 404,
    });
  const role = contentSpaceRoleForOrgRole(membership.role);
  if (
    requiredRole === "contributor" &&
    !canContributeToOrgSpace(membership.role)
  ) {
    throw new ActionContractError(
      "Contributor access is required for this Content space.",
      { errorCode: "FORBIDDEN", statusCode: 403 },
    );
  }
  if (requiredRole === "editor" && role === "viewer") {
    throw new ActionContractError(
      "Editor access is required for this Content space.",
      { errorCode: "FORBIDDEN", statusCode: 403 },
    );
  }
  return {
    space,
    authority: { userEmail: normalizedUserEmail, orgId: space.orgId },
    role,
  };
}
