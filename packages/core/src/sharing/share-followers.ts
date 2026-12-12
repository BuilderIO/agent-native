import { and, eq, inArray } from "drizzle-orm";

import { fail } from "../action.js";
import { invalidateCollabAccessCache } from "../server/poll.js";
import { getRequestUserEmail } from "../server/request-context.js";
import {
  assertAccess,
  resolveAccessMany,
  type AccessProjectedResource,
} from "./access.js";
import {
  newShareId,
  normalizePrincipalId,
  principalIdMatches,
  sharesDb,
} from "./grant.js";
import {
  MAX_SHARE_FOLLOWERS,
  requireShareableResource,
  type ShareableResourceRegistration,
} from "./registry.js";
import { ROLE_RANK, type PrincipalType, type ShareRole } from "./schema.js";

const FOLLOWERS_PER_QUERY = 200;
const FOLLOWER_CHECKS_AT_ONCE = 20;
const SHARE_ROLES: ShareRole[] = ["viewer", "commenter", "editor", "admin"];

interface ShareRow {
  id: string;
  role: ShareRole;
}

interface FollowerChange {
  resourceId: string;
  resource: AccessProjectedResource;
  /** The principal's share rows on the follower, all of which change. */
  rows: ShareRow[];
  /** The strongest of `rows`, or null when it has none. */
  from: ShareRole | null;
}

export interface FollowerGrantPlan {
  resourceType: string;
  principalType: PrincipalType;
  principalId: string;
  role: ShareRole;
  changes: FollowerChange[];
}

function strongest(rows: ShareRow[]): ShareRole | null {
  let role: ShareRole | null = null;
  for (const row of rows) {
    if (!role || ROLE_RANK[row.role] > ROLE_RANK[role]) role = row.role;
  }
  return role;
}

async function principalShares(
  reg: ShareableResourceRegistration,
  resourceIds: string[],
  principalType: PrincipalType,
  principalId: string,
): Promise<Map<string, ShareRow[]>> {
  const db = sharesDb(reg);
  const byResource = new Map<string, ShareRow[]>();
  for (
    let start = 0;
    start < resourceIds.length;
    start += FOLLOWERS_PER_QUERY
  ) {
    const rows: Array<ShareRow & { resourceId: string }> = await db
      .select({
        id: reg.sharesTable.id,
        resourceId: reg.sharesTable.resourceId,
        role: reg.sharesTable.role,
      })
      .from(reg.sharesTable)
      .where(
        and(
          inArray(
            reg.sharesTable.resourceId,
            resourceIds.slice(start, start + FOLLOWERS_PER_QUERY),
          ),
          eq(reg.sharesTable.principalType, principalType),
          principalIdMatches(reg.sharesTable, principalType, principalId),
        ),
      );
    for (const row of rows) {
      byResource.set(row.resourceId, [
        ...(byResource.get(row.resourceId) ?? []),
        { id: row.id, role: row.role },
      ]);
    }
  }
  return byResource;
}

/** The principal's strongest role on the resource itself, or null. */
export async function sharedRole(input: {
  resourceType: string;
  resourceId: string;
  principalType: PrincipalType;
  principalId: string;
}): Promise<ShareRole | null> {
  const reg = requireShareableResource(input.resourceType);
  const shares = await principalShares(
    reg,
    [input.resourceId],
    input.principalType,
    normalizePrincipalId(input.principalType, input.principalId),
  );
  return strongest(shares.get(input.resourceId) ?? []);
}

async function managedFollowers(
  reg: ShareableResourceRegistration,
  resourceType: string,
  resource: AccessProjectedResource,
  removing: boolean,
): Promise<Map<string, AccessProjectedResource>> {
  const managed = new Map<string, AccessProjectedResource>();
  if (!reg.shareFollowers) return managed;
  const ids = await reg.shareFollowers(resource, { removing });
  if (!removing && ids.length > MAX_SHARE_FOLLOWERS) {
    fail(
      `This would share more than ${MAX_SHARE_FOLLOWERS} sub-pages along with it, which is too many at once. Share a few sections on their own first.`,
      { errorCode: "too_many_followers", statusCode: 409 },
    );
  }
  if (ids.length === 0) return managed;
  const access = await resolveAccessMany(resourceType, ids, undefined, {
    skipResourceBody: true,
  });
  for (const [id, entry] of access) {
    if (ROLE_RANK[entry.role] < ROLE_RANK.admin) continue;
    if ((entry.resource.orgId ?? null) !== (resource.orgId ?? null)) continue;
    managed.set(id, entry.resource);
  }
  return managed;
}

async function checkEach(
  reg: ShareableResourceRegistration,
  changes: FollowerChange[],
  principalType: PrincipalType,
  principalId: string,
): Promise<void> {
  const change = { kind: "grant" as const, principalType, principalId };
  if (reg.assertSharingChanges) {
    for (let start = 0; start < changes.length; start += FOLLOWERS_PER_QUERY) {
      await reg.assertSharingChanges({
        resources: changes
          .slice(start, start + FOLLOWERS_PER_QUERY)
          .map((follower) => follower.resource),
        change,
      });
    }
    return;
  }
  const assert = reg.assertSharingChange;
  if (!assert) return;
  for (
    let start = 0;
    start < changes.length;
    start += FOLLOWER_CHECKS_AT_ONCE
  ) {
    await Promise.all(
      changes
        .slice(start, start + FOLLOWER_CHECKS_AT_ONCE)
        .map(async (follower) => {
          await assert({ resource: follower.resource, change });
        }),
    );
  }
}

/**
 * Works out which followers a grant on a resource carries to, and checks each
 * against the registration's sharing rule, before anything is written. Call
 * it before granting on the resource, so a refusal leaves everything as it
 * was, then pass the plan to {@link writeFollowerGrant} once the grant on the
 * resource is written. `previousRole` is the role the resource gave the
 * principal before this change, and `resource` the resource as an admin check
 * earlier in the same change loaded it, for a plan made after its grant is
 * written. `check: false` leaves out the sharing rule's checks, for a caller
 * that refuses any plan with changes.
 */
export async function planFollowerGrant(input: {
  resourceType: string;
  resourceId: string;
  principalType: PrincipalType;
  principalId: string;
  role: ShareRole;
  keepStrongerRole?: boolean;
  previousRole?: ShareRole | null;
  resource?: AccessProjectedResource;
  check?: boolean;
}): Promise<FollowerGrantPlan> {
  const reg = requireShareableResource(input.resourceType);
  const principalId = normalizePrincipalId(
    input.principalType,
    input.principalId,
  );
  const plan: FollowerGrantPlan = {
    resourceType: input.resourceType,
    principalType: input.principalType,
    principalId,
    role: input.role,
    changes: [],
  };
  if (!reg.shareFollowers) return plan;
  const resource =
    input.resource ??
    (
      await assertAccess(
        input.resourceType,
        input.resourceId,
        "admin",
        undefined,
        { skipResourceBody: true },
      )
    ).resource;
  const followers = await managedFollowers(
    reg,
    input.resourceType,
    resource,
    false,
  );
  if (followers.size === 0) return plan;
  const shares = await principalShares(
    reg,
    [input.resourceId, ...followers.keys()],
    input.principalType,
    principalId,
  );
  const previousRole =
    input.previousRole !== undefined
      ? input.previousRole
      : strongest(shares.get(input.resourceId) ?? []);
  for (const [resourceId, follower] of followers) {
    const rows = shares.get(resourceId) ?? [];
    const from = strongest(rows);
    if (from === input.role) continue;
    const follows =
      from === null ||
      ROLE_RANK[from] < ROLE_RANK[input.role] ||
      (!input.keepStrongerRole &&
        previousRole !== null &&
        ROLE_RANK[from] <= ROLE_RANK[previousRole]);
    if (!follows) continue;
    plan.changes.push({ resourceId, resource: follower, rows, from });
  }
  if (input.check !== false) {
    await checkEach(reg, plan.changes, input.principalType, principalId);
  }
  return plan;
}

export interface FollowerGrantWrite {
  /** The followers it changed. */
  changed: string[];
  /** Puts them back, for when a later step of the same change fails. */
  undo: () => Promise<void>;
}

function groupByRole<T extends { from: ShareRole }>(
  rows: T[],
): Map<ShareRole, T[]> {
  const byRole = new Map<ShareRole, T[]>();
  for (const row of rows) {
    byRole.set(row.from, [...(byRole.get(row.from) ?? []), row]);
  }
  return byRole;
}

/**
 * Writes a plan from {@link planFollowerGrant}, checks each follower against
 * the registration's rule again now that the share is saved, and puts every
 * follower back if anything fails. Announce the followers it changed with
 * {@link announceFollowerChange} once the write has committed.
 */
export async function writeFollowerGrant(
  plan: FollowerGrantPlan,
): Promise<FollowerGrantWrite> {
  if (plan.changes.length === 0) return { changed: [], undo: async () => {} };
  const reg = requireShareableResource(plan.resourceType);
  const db = sharesDb(reg);
  const actor = getRequestUserEmail() ?? "";
  const now = new Date().toISOString();
  const inserted: Array<{ id: string; change: FollowerChange }> = [];
  const updated: Array<{
    id: string;
    from: ShareRole;
    change: FollowerChange;
  }> = [];
  const undo = async () => {
    const steps: Array<() => PromiseLike<unknown>> = [];
    for (let start = 0; start < inserted.length; start += FOLLOWERS_PER_QUERY) {
      const ids = inserted
        .slice(start, start + FOLLOWERS_PER_QUERY)
        .map((write) => write.id);
      steps.push(() =>
        db
          .delete(reg.sharesTable)
          .where(
            and(
              inArray(reg.sharesTable.id, ids),
              eq(reg.sharesTable.role, plan.role),
            ),
          ),
      );
    }
    for (const [from, writes] of groupByRole(updated)) {
      for (let start = 0; start < writes.length; start += FOLLOWERS_PER_QUERY) {
        const ids = writes
          .slice(start, start + FOLLOWERS_PER_QUERY)
          .map((write) => write.id);
        steps.push(() =>
          db
            .update(reg.sharesTable)
            .set({ role: from })
            .where(
              and(
                inArray(reg.sharesTable.id, ids),
                eq(reg.sharesTable.role, plan.role),
              ),
            ),
        );
      }
    }
    const failures: unknown[] = [];
    for (const step of steps) {
      try {
        await step();
      } catch (error) {
        failures.push(error);
      }
    }
    announceFollowerChange(plan.resourceType, [
      ...inserted.map((write) => write.change.resourceId),
      ...updated.map((write) => write.change.resourceId),
    ]);
    if (failures.length > 0) throw failures[0];
  };
  try {
    const toInsert = plan.changes.filter((change) => change.rows.length === 0);
    for (let start = 0; start < toInsert.length; start += FOLLOWERS_PER_QUERY) {
      const rows = toInsert
        .slice(start, start + FOLLOWERS_PER_QUERY)
        .map((change) => ({ id: newShareId(), change }));
      const written: Array<{ id: string }> = await db
        .insert(reg.sharesTable)
        .values(
          rows.map(({ id, change }) => ({
            id,
            resourceId: change.resourceId,
            principalType: plan.principalType,
            principalId: plan.principalId,
            role: plan.role,
            createdBy: actor,
            createdAt: now,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: reg.sharesTable.id });
      const ids = new Set(written.map((row) => row.id));
      inserted.push(...rows.filter((row) => ids.has(row.id)));
    }
    const toUpdate = plan.changes.flatMap((change) =>
      change.rows
        .filter((row) => row.role !== plan.role)
        .map((row) => ({ id: row.id, from: row.role, change })),
    );
    for (const [from, rows] of groupByRole(toUpdate)) {
      for (let start = 0; start < rows.length; start += FOLLOWERS_PER_QUERY) {
        const batch = rows.slice(start, start + FOLLOWERS_PER_QUERY);
        const written: Array<{ id: string }> = await db
          .update(reg.sharesTable)
          .set({ role: plan.role })
          .where(
            and(
              inArray(
                reg.sharesTable.id,
                batch.map((row) => row.id),
              ),
              eq(reg.sharesTable.role, from),
            ),
          )
          .returning({ id: reg.sharesTable.id });
        const ids = new Set(written.map((row) => row.id));
        updated.push(...batch.filter((row) => ids.has(row.id)));
      }
    }
    await checkEach(
      reg,
      [...new Set([...inserted, ...updated].map((write) => write.change))],
      plan.principalType,
      plan.principalId,
    );
  } catch (error) {
    try {
      await undo();
    } catch (undoError) {
      console.error("[share-followers] undo failed", undoError);
    }
    throw error;
  }
  const changed = [
    ...new Set([
      ...inserted.map((write) => write.change.resourceId),
      ...updated.map((write) => write.change.resourceId),
    ]),
  ];
  announceFollowerChange(plan.resourceType, changed);
  return { changed, undo };
}

/**
 * Takes a principal off a resource's followers. Call it before taking the
 * principal off the resource itself, so a request that dies part-way leaves
 * the resource still shared and removing it again finishes the job, and once
 * more after, for a follower a concurrent share or a new sub-page gave the
 * principal meanwhile. `previousRole` is the role the resource gave the
 * principal; null carries nothing. Returns the followers it changed.
 */
export async function removeShareFromFollowers(input: {
  resourceType: string;
  resource: AccessProjectedResource;
  principalType: PrincipalType;
  principalId: string;
  previousRole: ShareRole | null;
}): Promise<string[]> {
  const reg = requireShareableResource(input.resourceType);
  if (!reg.shareFollowers || !input.previousRole) return [];
  const previousRank = ROLE_RANK[input.previousRole];
  const principalId = normalizePrincipalId(
    input.principalType,
    input.principalId,
  );
  const followers = await managedFollowers(
    reg,
    input.resourceType,
    input.resource,
    true,
  );
  if (followers.size === 0) return [];
  const roles = SHARE_ROLES.filter((role) => ROLE_RANK[role] <= previousRank);
  const db = sharesDb(reg);
  const removed: string[] = [];
  const resourceIds = [...followers.keys()];
  for (
    let start = 0;
    start < resourceIds.length;
    start += FOLLOWERS_PER_QUERY
  ) {
    const batch = resourceIds.slice(start, start + FOLLOWERS_PER_QUERY);
    const rows: Array<{ resourceId: string }> = await db
      .delete(reg.sharesTable)
      .where(
        and(
          inArray(reg.sharesTable.resourceId, batch),
          eq(reg.sharesTable.principalType, input.principalType),
          principalIdMatches(reg.sharesTable, input.principalType, principalId),
          inArray(reg.sharesTable.role, roles),
        ),
      )
      .returning({ resourceId: reg.sharesTable.resourceId });
    removed.push(...rows.map((row) => row.resourceId));
  }
  const changed = [...new Set(removed)];
  announceFollowerChange(input.resourceType, changed);
  return changed;
}

/** Tells open sessions that these followers' sharing changed. */
export function announceFollowerChange(
  resourceType: string,
  resourceIds: string[],
): void {
  for (const resourceId of resourceIds) {
    invalidateCollabAccessCache(resourceType, resourceId);
  }
}
