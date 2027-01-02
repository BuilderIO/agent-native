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
  directShareRoles,
  directSharesSince,
  noDirectRoleAbove,
  recordDirectShares,
  shareRowPredates,
} from "./direct-shares.js";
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

interface ShareRow {
  id: string;
  role: ShareRole;
  direct: ShareRole | null;
  unrecorded: boolean;
}

interface RoleChange {
  id: string;
  from: ShareRole;
  to: ShareRole;
}

interface FollowerChange {
  resourceId: string;
  resource: AccessProjectedResource;
  /** The follower has no share row for the principal, so one is added. */
  insert: boolean;
  updates: RoleChange[];
  record: Array<{ id: string; role: ShareRole }>;
}

export interface FollowerGrantPlan {
  resourceType: string;
  principalType: PrincipalType;
  principalId: string;
  role: ShareRole;
  changes: FollowerChange[];
}

function stronger(a: ShareRole | null, b: ShareRole | null): ShareRole | null {
  if (!a) return b;
  if (!b) return a;
  return ROLE_RANK[b] > ROLE_RANK[a] ? b : a;
}

function strongest(roles: Array<ShareRole | null>): ShareRole | null {
  let role: ShareRole | null = null;
  for (const each of roles) role = stronger(role, each);
  return role;
}

async function shareRowsOf(
  reg: ShareableResourceRegistration,
  resourceIds: string[],
  principalType: PrincipalType,
  principalId: string,
): Promise<
  Array<{ id: string; resourceId: string; role: ShareRole; createdAt: unknown }>
> {
  const db = sharesDb(reg);
  const found: Array<{
    id: string;
    resourceId: string;
    role: ShareRole;
    createdAt: unknown;
  }> = [];
  for (
    let start = 0;
    start < resourceIds.length;
    start += FOLLOWERS_PER_QUERY
  ) {
    found.push(
      ...(await db
        .select({
          id: reg.sharesTable.id,
          resourceId: reg.sharesTable.resourceId,
          role: reg.sharesTable.role,
          createdAt: reg.sharesTable.createdAt,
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
        )),
    );
  }
  return found;
}

async function principalShares(
  reg: ShareableResourceRegistration,
  resourceType: string,
  resourceIds: string[],
  principalType: PrincipalType,
  principalId: string,
): Promise<Map<string, ShareRow[]>> {
  const since = await directSharesSince();
  const rows = await shareRowsOf(reg, resourceIds, principalType, principalId);
  const recorded = await directShareRoles(
    resourceType,
    rows.map((row) => row.id),
  );
  const byResource = new Map<string, ShareRow[]>();
  for (const row of rows) {
    const record = recorded.get(row.id);
    const unrecorded = !record && shareRowPredates(row.createdAt, since);
    const shareRow: ShareRow = {
      id: row.id,
      role: row.role,
      direct: record ?? (unrecorded ? row.role : null),
      unrecorded,
    };
    const list = byResource.get(row.resourceId);
    if (list) list.push(shareRow);
    else byResource.set(row.resourceId, [shareRow]);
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
  const rows = await shareRowsOf(
    reg,
    [input.resourceId],
    input.principalType,
    normalizePrincipalId(input.principalType, input.principalId),
  );
  return strongest(rows.map((row) => row.role));
}

interface Followers {
  managed: Map<string, AccessProjectedResource>;
  parents: Map<string, string>;
}

async function managedFollowers(
  reg: ShareableResourceRegistration,
  resourceType: string,
  resource: AccessProjectedResource,
  removing: boolean,
): Promise<Followers> {
  const managed = new Map<string, AccessProjectedResource>();
  const parents = new Map<string, string>();
  if (!reg.shareFollowers) return { managed, parents };
  const followers = await reg.shareFollowers(resource, { removing });
  if (!removing && followers.length > MAX_SHARE_FOLLOWERS) {
    fail(
      `This would share more than ${MAX_SHARE_FOLLOWERS} sub-pages along with it, which is too many at once. Share a few sections on their own first.`,
      { errorCode: "too_many_followers", statusCode: 409 },
    );
  }
  for (const follower of followers) {
    if (follower.id !== resource.id)
      parents.set(follower.id, follower.parentId);
  }
  if (parents.size === 0) return { managed, parents };
  const access = await resolveAccessMany(
    resourceType,
    [...parents.keys()],
    undefined,
    { skipResourceBody: true },
  );
  for (const [id, entry] of access) {
    if (ROLE_RANK[entry.role] < ROLE_RANK.admin) continue;
    if ((entry.resource.orgId ?? null) !== (resource.orgId ?? null)) continue;
    managed.set(id, entry.resource);
  }
  return { managed, parents };
}

function keptRole(row: ShareRow, rows: ShareRow[], floor: ShareRole | null) {
  if (row.direct) return row.direct;
  return rows.some((each) => each.direct) ? null : floor;
}

function mergeFollowers(a: Followers, b: Followers): Followers {
  return {
    managed: new Map([...a.managed, ...b.managed]),
    parents: new Map([...a.parents, ...b.parents]),
  };
}

function floorsUnder(
  rootId: string,
  parents: Map<string, string>,
  shares: Map<string, ShareRow[]>,
): Map<string, ShareRole | null> {
  const floors = new Map<string, ShareRole | null>();
  const ownDirect = (id: string) =>
    strongest((shares.get(id) ?? []).map((row) => row.direct));
  for (const start of parents.keys()) {
    const chain: string[] = [];
    const inChain = new Set<string>();
    let above: string | undefined = start;
    while (
      above !== undefined &&
      above !== rootId &&
      parents.has(above) &&
      !floors.has(above) &&
      !inChain.has(above)
    ) {
      chain.push(above);
      inChain.add(above);
      above = parents.get(above);
    }
    let floor: ShareRole | null =
      above !== undefined && floors.has(above)
        ? (ownDirect(above) ?? floors.get(above) ?? null)
        : null;
    for (const id of chain.reverse()) {
      floors.set(id, floor);
      floor = ownDirect(id) ?? floor;
    }
  }
  return floors;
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
 *
 * A follower with no share for the principal gets the role, and a weaker one
 * is raised to it. When the resource's role goes down, a follower that had
 * its old role or a weaker one goes down with it, trashed ones included, but
 * never below a role given directly on the follower, or, for a follower with
 * none, on the nearest follower above it that has one.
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
  const carried = await managedFollowers(
    reg,
    input.resourceType,
    resource,
    false,
  );
  const previousRole =
    input.previousRole !== undefined
      ? input.previousRole
      : strongest(
          (
            await shareRowsOf(
              reg,
              [input.resourceId],
              input.principalType,
              principalId,
            )
          ).map((row) => row.role),
        );
  const rank = ROLE_RANK[input.role];
  const lowerFrom =
    !input.keepStrongerRole &&
    previousRole !== null &&
    ROLE_RANK[previousRole] > rank
      ? previousRole
      : null;
  const { managed, parents } =
    lowerFrom === null
      ? carried
      : mergeFollowers(
          carried,
          await managedFollowers(reg, input.resourceType, resource, true),
        );
  if (managed.size === 0) return plan;
  const shares = await principalShares(
    reg,
    input.resourceType,
    [...managed.keys()],
    input.principalType,
    principalId,
  );
  const floors = floorsUnder(input.resourceId, parents, shares);
  for (const [resourceId, follower] of managed) {
    const rows = shares.get(resourceId) ?? [];
    const from = strongest(rows.map((row) => row.role));
    const carries = carried.managed.has(resourceId);
    if (from === null) {
      if (carries) {
        plan.changes.push({
          resourceId,
          resource: follower,
          insert: true,
          updates: [],
          record: [],
        });
      }
      continue;
    }
    if (ROLE_RANK[from] < rank) {
      if (!carries) continue;
      const raised = rows.filter((row) => ROLE_RANK[row.role] < rank);
      plan.changes.push({
        resourceId,
        resource: follower,
        insert: false,
        updates: raised.map((row) => ({
          id: row.id,
          from: row.role,
          to: input.role,
        })),
        record: raised
          .filter((row) => row.unrecorded)
          .map((row) => ({ id: row.id, role: row.role })),
      });
      continue;
    }
    if (
      lowerFrom === null ||
      ROLE_RANK[from] === rank ||
      ROLE_RANK[from] > ROLE_RANK[lowerFrom]
    ) {
      continue;
    }
    const floor = floors.get(resourceId) ?? null;
    const updates: RoleChange[] = [];
    for (const row of rows) {
      if (ROLE_RANK[row.role] <= rank) continue;
      const to =
        strongest([input.role, keptRole(row, rows, floor)]) ?? input.role;
      if (ROLE_RANK[to] < ROLE_RANK[row.role]) {
        updates.push({ id: row.id, from: row.role, to });
      }
    }
    if (updates.length > 0) {
      plan.changes.push({
        resourceId,
        resource: follower,
        insert: false,
        updates,
        record: [],
      });
    }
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

function groupByChange<T extends { from: ShareRole; to: ShareRole }>(
  rows: T[],
): Array<{ from: ShareRole; to: ShareRole; rows: T[] }> {
  const byChange = new Map<
    string,
    { from: ShareRole; to: ShareRole; rows: T[] }
  >();
  for (const row of rows) {
    const key = `${row.from}:${row.to}`;
    const group = byChange.get(key);
    if (group) group.rows.push(row);
    else byChange.set(key, { from: row.from, to: row.to, rows: [row] });
  }
  return [...byChange.values()];
}

function lowersOnly(
  resourceType: string,
  shareId: unknown,
  from: ShareRole,
  to: ShareRole,
) {
  return ROLE_RANK[to] < ROLE_RANK[from]
    ? noDirectRoleAbove(resourceType, shareId, to)
    : undefined;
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
  const updated: Array<RoleChange & { change: FollowerChange }> = [];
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
              noDirectRoleAbove(plan.resourceType, reg.sharesTable.id, null),
            ),
          ),
      );
    }
    for (const { from, to, rows: writes } of groupByChange(updated)) {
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
                eq(reg.sharesTable.role, to),
                lowersOnly(plan.resourceType, reg.sharesTable.id, to, from),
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
    await recordDirectShares(
      plan.resourceType,
      plan.changes.flatMap((change) => change.record),
      { keepExisting: true },
    );
    const toInsert = plan.changes.filter((change) => change.insert);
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
      change.updates.map((update) => ({ ...update, change })),
    );
    for (const { from, to, rows } of groupByChange(toUpdate)) {
      for (let start = 0; start < rows.length; start += FOLLOWERS_PER_QUERY) {
        const batch = rows.slice(start, start + FOLLOWERS_PER_QUERY);
        const written: Array<{ id: string }> = await db
          .update(reg.sharesTable)
          .set({ role: to })
          .where(
            and(
              inArray(
                reg.sharesTable.id,
                batch.map((row) => row.id),
              ),
              eq(reg.sharesTable.role, from),
              lowersOnly(plan.resourceType, reg.sharesTable.id, from, to),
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
 *
 * Only share rows no stronger than `previousRole` change. One given on the
 * follower directly keeps its own role. A follower with none keeps the role
 * given directly on the nearest follower above it that has one, if any, and
 * otherwise loses the share.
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
  const { managed, parents } = await managedFollowers(
    reg,
    input.resourceType,
    input.resource,
    true,
  );
  if (managed.size === 0) return [];
  const shares = await principalShares(
    reg,
    input.resourceType,
    [...managed.keys()],
    input.principalType,
    principalId,
  );
  const floors = floorsUnder(input.resource.id, parents, shares);
  const deletes: string[] = [];
  const lowers: RoleChange[] = [];
  for (const resourceId of managed.keys()) {
    const floor = floors.get(resourceId) ?? null;
    const rows = shares.get(resourceId) ?? [];
    for (const row of rows) {
      if (ROLE_RANK[row.role] > previousRank) continue;
      const keep = keptRole(row, rows, floor);
      if (!keep) {
        deletes.push(row.id);
      } else if (ROLE_RANK[keep] < ROLE_RANK[row.role]) {
        lowers.push({ id: row.id, from: row.role, to: keep });
      }
    }
  }
  const db = sharesDb(reg);
  const removed: string[] = [];
  for (let start = 0; start < deletes.length; start += FOLLOWERS_PER_QUERY) {
    const rows: Array<{ resourceId: string }> = await db
      .delete(reg.sharesTable)
      .where(
        and(
          inArray(
            reg.sharesTable.id,
            deletes.slice(start, start + FOLLOWERS_PER_QUERY),
          ),
          inArray(
            reg.sharesTable.role,
            (Object.keys(ROLE_RANK) as Array<ShareRole | "owner">).filter(
              (role): role is ShareRole =>
                role !== "owner" && ROLE_RANK[role] <= previousRank,
            ),
          ),
          noDirectRoleAbove(input.resourceType, reg.sharesTable.id, null),
        ),
      )
      .returning({ resourceId: reg.sharesTable.resourceId });
    removed.push(...rows.map((row) => row.resourceId));
  }
  for (const { from, to, rows } of groupByChange(lowers)) {
    for (let start = 0; start < rows.length; start += FOLLOWERS_PER_QUERY) {
      const batch = rows.slice(start, start + FOLLOWERS_PER_QUERY);
      const written: Array<{ resourceId: string }> = await db
        .update(reg.sharesTable)
        .set({ role: to })
        .where(
          and(
            inArray(
              reg.sharesTable.id,
              batch.map((row) => row.id),
            ),
            eq(reg.sharesTable.role, from),
            noDirectRoleAbove(input.resourceType, reg.sharesTable.id, to),
          ),
        )
        .returning({ resourceId: reg.sharesTable.resourceId });
      removed.push(...written.map((row) => row.resourceId));
    }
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
