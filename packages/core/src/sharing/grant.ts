import { and, eq, sql, type SQL } from "drizzle-orm";
import { drizzle as drizzleProxy } from "drizzle-orm/pg-proxy";

import { fail } from "../action.js";
import { getDbExec, getScopedDbExec } from "../db/client.js";
import type { ExtensionChangeTarget } from "../extensions/change-marker.js";
import { isOrgMember } from "../org/membership.js";
import { invalidateCollabAccessCache } from "../server/poll.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import { assertWorkspaceUserGroupIds } from "../workspace-connections/groups.js";
import { assertAccess, ForbiddenError } from "./access.js";
import {
  getExtensionShareChangeTargets,
  notifyExtensionShareChanged,
} from "./actions/extension-change.js";
import {
  isAnyOrgAgent,
  isShareableAgent,
  orgAgentName,
} from "./agent-principals.js";
import {
  directShareRoles,
  directSharesSince,
  recordDirectShare,
  restoreDirectShare,
  shareRowPredates,
} from "./direct-shares.js";
import {
  requireShareableResource,
  type ShareableResourceRegistration,
} from "./registry.js";
import { ROLE_RANK, type PrincipalType, type ShareRole } from "./schema.js";

export function normalizePrincipalId(
  principalType: PrincipalType,
  principalId: string,
): string {
  return principalType === "user"
    ? principalId.trim().toLowerCase()
    : principalId;
}

export function isEmailPrincipalId(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value.trim());
}

export function principalIdMatches(
  sharesTable: any,
  principalType: PrincipalType,
  principalId: string,
): SQL {
  return principalType === "user"
    ? sql`lower(${sharesTable.principalId}) = ${principalId}`
    : eq(sharesTable.principalId, principalId);
}

export async function isOrgMemberOrInvited(
  orgId: string,
  email: string,
): Promise<boolean> {
  const lower = email.trim().toLowerCase();
  if (!lower || !orgId) return false;
  const client = getDbExec();
  if (await isOrgMember(orgId, lower)) return true;
  const invited = await client.execute({
    sql: `SELECT 1 FROM org_invitations WHERE org_id = ? AND LOWER(email) = ? AND status = 'pending' LIMIT 1`,
    args: [orgId, lower],
  });
  return invited.rows.length > 0;
}

/** A person in the org (or invited to it), or one of the org's agents. */
// raw-sql-ok: only bound args; the flagged flow is the constant column list in listServicePrincipalPolicies.
export async function isOrgPrincipal(
  orgId: string,
  email: string,
): Promise<boolean> {
  if (await isOrgMemberOrInvited(orgId, email)) return true;
  return isShareableAgent(orgId, email);
}

export { sharesDb };

/** A new share row id. */
export function newShareId(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

// Inside a transaction (see `withDbExec`), share rows are written through the
// transaction's handle so they commit or roll back with everything else.
function sharesDb(reg: ShareableResourceRegistration): any {
  const transaction = getScopedDbExec();
  if (!transaction) return reg.getDb();
  return drizzleProxy(async (query, params) => {
    const result = await transaction.execute({ sql: query, args: params });
    return { rows: result.rows.map((row) => Object.values(row)) };
  });
}

export interface GrantResourceAccessInput {
  resourceType: string;
  resourceId: string;
  principalType: PrincipalType;
  principalId: string;
  role: ShareRole;
  /**
   * Keep a stronger role the principal already holds instead of replacing it.
   * Share replaces roles in both directions; approving a request only raises.
   */
  keepStrongerRole?: boolean;
  /**
   * The role the acting user needs. Only server code can set it, so an
   * action that lets editors invite weaker roles passes `editor` and fixes
   * the granted role itself. Defaults to `admin`.
   */
  actorMinRole?: ShareRole;
}

export interface GrantResourceAccessResult {
  /** The principal's share row. */
  id: string;
  /** A new share row was inserted. */
  created: boolean;
  /** An existing share row's role changed. */
  updated: boolean;
  /** The role the share row holds now. */
  role: ShareRole;
  /** The role the principal held before, or null when it had no share. */
  previousRole: ShareRole | null;
  /**
   * The role the share row gave directly before, when the type records
   * direct shares (it has `shareFollowers`): null when it gave none.
   */
  previousDirectRole?: ShareRole | null;
  /** The direct role this grant recorded, when the type records them. */
  directRole?: ShareRole;
  principalId: string;
  /** The resource as the actor's admin access check loaded it. */
  resource: any;
  /** Pass to {@link announceResourceAccessChange} once the grant commits. */
  extensionTargetsBefore: ExtensionChangeTarget[];
}

/** What a grant's share write did, so a refused grant can undo exactly that. */
type ShareWrite = (
  | { kind: "created"; id: string; role: ShareRole }
  | { kind: "updated"; id: string; role: ShareRole; previousRole: ShareRole }
  | { kind: "unchanged"; id: string; role: ShareRole }
) & { createdAt?: unknown };

/**
 * Gives a principal a role on a resource, as the signed-in actor. The actor
 * needs admin on the resource, and every sharing rule applies: group support,
 * organization-only sharing, and the principal's form. Share and approving an
 * access request both grant through here, so neither can skip a rule.
 *
 * It writes the share row, and undoes that write if the registration refuses
 * it after the write. Call {@link announceResourceAccessChange} afterwards,
 * outside any transaction, so open sessions see the change.
 */
export async function grantResourceAccess(
  input: GrantResourceAccessInput,
): Promise<GrantResourceAccessResult> {
  const reg = requireShareableResource(input.resourceType);
  const access = await assertAccess(
    input.resourceType,
    input.resourceId,
    input.actorMinRole ?? "admin",
  );
  const actor = getRequestUserEmail();
  if (!actor) throw new ForbiddenError("Not signed in");
  const principalId = normalizePrincipalId(
    input.principalType,
    input.principalId,
  );
  if (input.principalType === "group" && reg.supportsGroupShares !== true) {
    throw new ForbiddenError(
      `${reg.displayName} does not support organization groups yet.`,
    );
  }
  if (input.principalType === "user" && !isEmailPrincipalId(principalId)) {
    fail("User shares must use an email address, not an internal user id.", {
      errorCode: "invalid_user_share_principal",
    });
  }
  const grantOrgId = access.resource?.orgId as string | undefined | null;
  if (
    input.principalType === "user" &&
    ((grantOrgId && orgAgentName(principalId, grantOrgId) !== null) ||
      (await isAnyOrgAgent(principalId)))
  ) {
    // Agents are suggested only to people acting inside the resource's org,
    // so an outside collaborator with admin access cannot grant one either.
    // Another org's agent, or any agent on a resource with no org, is refused.
    const actingOrgId = getRequestOrgId()?.toLowerCase();
    if (
      !grantOrgId ||
      orgAgentName(principalId, grantOrgId) === null ||
      actingOrgId !== grantOrgId.toLowerCase() ||
      !(await isShareableAgent(grantOrgId, principalId))
    ) {
      throw new ForbiddenError(
        `${principalId} can only be added by someone in its organization.`,
      );
    }
  }
  if (input.principalType === "group") {
    const resourceOrgId = access.resource?.orgId as string | undefined | null;
    if (!resourceOrgId) {
      throw new ForbiddenError(
        `${reg.displayName} can only be shared with a group from within an organization.`,
      );
    }
    try {
      await assertWorkspaceUserGroupIds([principalId], resourceOrgId);
    } catch {
      throw new ForbiddenError(
        `${reg.displayName} can only be shared with a group from its own organization.`,
      );
    }
  }
  // Runs for every grant, including approved access requests, so a
  // registration cannot be bypassed by a second entry point.
  await reg.assertSharingChange?.({
    resource: access.resource,
    change: {
      kind: "grant",
      principalType: input.principalType,
      principalId,
    },
  });
  const extensionTargetsBefore = await getExtensionShareChangeTargets(
    input.resourceType,
    input.resourceId,
  );

  if (reg.requireOrgMemberForUserShares) {
    const resourceOrgId = access.resource?.orgId as string | undefined | null;
    if (!resourceOrgId) {
      throw new ForbiddenError(
        `${reg.displayName} can only be shared from within an organization. Create or join an organization first.`,
      );
    }
    if (input.principalType === "user") {
      // raw-sql-ok: only bound args; the flagged flow is the constant column list in listServicePrincipalPolicies.
      const ok = await isOrgPrincipal(resourceOrgId, principalId);
      if (!ok) {
        throw new ForbiddenError(
          `${principalId} is not in your organization. Invite them to the organization first, then share.`,
        );
      }
    } else if (input.principalType === "org") {
      if (principalId !== resourceOrgId) {
        throw new ForbiddenError(
          `${reg.displayName} can only be shared with its own organization, not a different one.`,
        );
      }
    }
  }

  const db = sharesDb(reg);
  const findExisting = async () => {
    const [row] = await db
      .select({
        id: reg.sharesTable.id,
        role: reg.sharesTable.role,
        createdAt: reg.sharesTable.createdAt,
      })
      .from(reg.sharesTable)
      .where(
        and(
          eq(reg.sharesTable.resourceId, input.resourceId),
          eq(reg.sharesTable.principalType, input.principalType),
          principalIdMatches(reg.sharesTable, input.principalType, principalId),
        ),
      );
    return row as
      | { id: string; role: ShareRole; createdAt: unknown }
      | undefined;
  };
  const setRole = async (
    existing: { id: string; role: ShareRole; createdAt: unknown },
    retried = false,
  ): Promise<ShareWrite> => {
    const keep =
      input.keepStrongerRole === true &&
      ROLE_RANK[existing.role] >= ROLE_RANK[input.role];
    if (keep) {
      return {
        kind: "unchanged",
        id: existing.id,
        role: existing.role,
        createdAt: existing.createdAt,
      };
    }
    if (existing.role === input.role) {
      return {
        kind: "unchanged",
        id: existing.id,
        role: input.role,
        createdAt: existing.createdAt,
      };
    }
    // The role can change between the read above and this write, so keeping a
    // stronger role is checked by the write itself, not only by the read.
    const [updated] = await db
      .update(reg.sharesTable)
      .set({ role: input.role })
      .where(
        and(
          eq(reg.sharesTable.id, existing.id),
          eq(reg.sharesTable.role, existing.role),
        ),
      )
      .returning({ id: reg.sharesTable.id });
    if (updated) {
      return {
        kind: "updated",
        id: existing.id,
        role: input.role,
        previousRole: existing.role,
        createdAt: existing.createdAt,
      };
    }
    const current = await findExisting();
    if (!current || retried) {
      fail("Access changed while it was being granted. Try again.", {
        errorCode: "share_conflict",
        statusCode: 409,
      });
    }
    return setRole(current, true);
  };

  const writeShare = async (): Promise<ShareWrite> => {
    const existing = await findExisting();
    if (existing) return setRole(existing);

    const id = newShareId();
    const [inserted] = await db
      .insert(reg.sharesTable)
      .values({
        id,
        resourceId: input.resourceId,
        principalType: input.principalType,
        principalId,
        role: input.role,
        createdBy: actor,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing()
      .returning({ id: reg.sharesTable.id });
    if (inserted) return { kind: "created", id, role: input.role };
    const existingAfterConflict = await findExisting();
    if (!existingAfterConflict) {
      throw new Error("Share conflict could not be resolved.");
    }
    return setRole(existingAfterConflict);
  };

  // The check above runs before the write, so a context item that commits in
  // between is missed by it. This check runs after the write and sees such an
  // item. A refusal undoes only what this call wrote, then rethrows.
  const assertWrittenShare = async (
    write: Exclude<ShareWrite, { kind: "unchanged" }>,
  ) => {
    try {
      await reg.assertSharingChange?.({
        resource: access.resource,
        change: {
          kind: "grant",
          principalType: input.principalType,
          principalId,
        },
      });
    } catch (error) {
      if (write.kind === "created") {
        await db
          .delete(reg.sharesTable)
          .where(eq(reg.sharesTable.id, write.id));
      } else {
        await db
          .update(reg.sharesTable)
          .set({ role: write.previousRole })
          .where(
            and(
              eq(reg.sharesTable.id, write.id),
              eq(reg.sharesTable.role, write.role),
            ),
          );
      }
      invalidateCollabAccessCache(input.resourceType, input.resourceId);
      throw error;
    }
  };

  const write = await writeShare();
  if (write.kind !== "unchanged") await assertWrittenShare(write);
  const direct = reg.shareFollowers
    ? await recordGrantAsDirect(reg, input, write)
    : undefined;
  return {
    principalId,
    resource: access.resource,
    extensionTargetsBefore,
    id: write.id,
    created: write.kind === "created",
    updated: write.kind === "updated",
    role: write.role,
    previousRole:
      write.kind === "created"
        ? null
        : write.kind === "updated"
          ? write.previousRole
          : write.role,
    ...direct,
  };
}

async function recordGrantAsDirect(
  reg: ShareableResourceRegistration,
  input: {
    resourceType: string;
    resourceId: string;
    role: ShareRole;
    keepStrongerRole?: boolean;
  },
  write: ShareWrite,
): Promise<{ previousDirectRole: ShareRole | null; directRole: ShareRole }> {
  const undoWrite = async () => {
    if (write.kind !== "unchanged") {
      await undoShareWrite(reg, input.resourceType, input.resourceId, write);
    }
  };
  const recorded = await (async () => {
    const since = await directSharesSince();
    const roles = await directShareRoles(input.resourceType, [write.id]);
    const before =
      write.kind === "created"
        ? null
        : write.kind === "updated"
          ? write.previousRole
          : write.role;
    const previousDirectRole =
      roles.get(write.id) ??
      (before && shareRowPredates(write.createdAt, since) ? before : null);
    const directRole =
      input.keepStrongerRole &&
      previousDirectRole &&
      ROLE_RANK[previousDirectRole] > ROLE_RANK[input.role]
        ? previousDirectRole
        : input.role;
    await recordDirectShare(input.resourceType, write.id, directRole);
    return { previousDirectRole, directRole };
  })().catch(async (error: unknown) => {
    await undoWrite();
    throw error;
  });
  const db = sharesDb(reg);
  const current: Array<{ role: ShareRole }> = await db
    .select({ role: reg.sharesTable.role })
    .from(reg.sharesTable)
    .where(eq(reg.sharesTable.id, write.id));
  const row = current.at(0);
  if (row && ROLE_RANK[row.role] >= ROLE_RANK[recorded.directRole]) {
    return recorded;
  }
  if (row) {
    const raised: Array<{ id: string }> = await db
      .update(reg.sharesTable)
      .set({ role: recorded.directRole })
      .where(
        and(
          eq(reg.sharesTable.id, write.id),
          eq(reg.sharesTable.role, row.role),
        ),
      )
      .returning({ id: reg.sharesTable.id });
    if (raised.length > 0) {
      invalidateCollabAccessCache(input.resourceType, input.resourceId);
      return recorded;
    }
  }
  await restoreDirectShare(
    input.resourceType,
    write.id,
    recorded.previousDirectRole,
    recorded.directRole,
  );
  await undoWrite();
  invalidateCollabAccessCache(input.resourceType, input.resourceId);
  fail("Access changed while it was being granted. Try again.", {
    errorCode: "share_conflict",
    statusCode: 409,
  });
}

async function undoShareWrite(
  reg: ShareableResourceRegistration,
  resourceType: string,
  resourceId: string,
  write: Exclude<ShareWrite, { kind: "unchanged" }>,
): Promise<void> {
  const db = sharesDb(reg);
  const ours = and(
    eq(reg.sharesTable.id, write.id),
    eq(reg.sharesTable.role, write.role),
  );
  if (write.kind === "created") {
    await db.delete(reg.sharesTable).where(ours);
  } else {
    await db
      .update(reg.sharesTable)
      .set({ role: write.previousRole })
      .where(ours);
  }
  invalidateCollabAccessCache(resourceType, resourceId);
}

/**
 * Puts back what a {@link grantResourceAccess} call wrote, while the share row
 * still holds the role it wrote, so a newer change is kept.
 */
export async function undoResourceGrant(
  resourceType: string,
  resourceId: string,
  grant: GrantResourceAccessResult,
): Promise<void> {
  try {
    const { id, role, previousRole } = grant;
    const write = grant.created
      ? { kind: "created" as const, id, role }
      : grant.updated && previousRole
        ? { kind: "updated" as const, id, role, previousRole }
        : null;
    if (write) {
      const reg = requireShareableResource(resourceType);
      await undoShareWrite(reg, resourceType, resourceId, write);
    }
  } finally {
    if (grant.previousDirectRole !== undefined && grant.directRole) {
      await restoreDirectShare(
        resourceType,
        grant.id,
        grant.previousDirectRole,
        grant.directRole,
      );
    }
  }
}

/** Whether the share row `id` still exists and holds `role`. */
export async function shareRowHasRole(
  resourceType: string,
  id: string,
  role: ShareRole,
): Promise<boolean> {
  const reg = requireShareableResource(resourceType);
  const rows: Array<{ id: string }> = await sharesDb(reg)
    .select({ id: reg.sharesTable.id })
    .from(reg.sharesTable)
    .where(and(eq(reg.sharesTable.id, id), eq(reg.sharesTable.role, role)));
  return rows.length > 0;
}

/**
 * Tells open sessions that a resource's sharing changed, after the grant that
 * changed it has committed.
 */
export async function announceResourceAccessChange(
  resourceType: string,
  resourceId: string,
  extensionTargetsBefore: ExtensionChangeTarget[],
): Promise<void> {
  invalidateCollabAccessCache(resourceType, resourceId);
  await notifyExtensionShareChanged(
    resourceType,
    resourceId,
    extensionTargetsBefore,
  );
}
