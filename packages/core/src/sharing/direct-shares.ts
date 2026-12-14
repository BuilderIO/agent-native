import { sql, type SQL } from "drizzle-orm";

import { getDbExec } from "../db/client.js";
import { defineStore } from "../db/store-registry.js";
import { ROLE_RANK, type ShareRole } from "./schema.js";

const SHARE_IDS_PER_QUERY = 200;
const SHARE_ROLES = (
  Object.keys(ROLE_RANK) as Array<ShareRole | "owner">
).filter((role): role is ShareRole => role !== "owner");

/**
 * Share rows given on a resource itself, through `grantResourceAccess`, with
 * the role given there. A share row of a type with `shareFollowers` that has
 * no entry here came from the resource's parent: copied when the resource was
 * made, or carried along by the parent's share. It follows the parent's share,
 * and goes when that share goes. One with an entry keeps at least its role.
 * A share row made before the first share or unshare that used this store has
 * no entry and counts as given directly, with its own role.
 */
export const resourceDirectSharesStore = defineStore({
  id: "resource_direct_shares",
  migrations: [
    {
      name: "baseline",
      sql: [
        `CREATE TABLE IF NOT EXISTS resource_direct_shares (
          resource_type TEXT NOT NULL,
          share_id TEXT NOT NULL,
          role TEXT NOT NULL,
          PRIMARY KEY (resource_type, share_id)
        )`,
        `CREATE TABLE IF NOT EXISTS resource_direct_shares_since (
          id INTEGER PRIMARY KEY,
          since BIGINT NOT NULL
        )`,
      ],
    },
  ],
});

async function readSince(): Promise<number | null> {
  const { rows } = await getDbExec().execute({
    sql: "SELECT since FROM resource_direct_shares_since WHERE id = 1",
    args: [],
  });
  return rows.length > 0 ? Number(rows[0].since) : null;
}

/**
 * When direct shares started being recorded, in epoch ms: the first time
 * anything asked, which this call sets when nothing has yet. A share row made
 * before it, with no entry, counts as given directly.
 */
export async function directSharesSince(): Promise<number> {
  await resourceDirectSharesStore.ready();
  const known = await readSince();
  if (known !== null) return known;
  await getDbExec().execute({
    sql: "INSERT INTO resource_direct_shares_since (id, since) VALUES (1, ?) ON CONFLICT (id) DO NOTHING",
    args: [Date.now()],
  });
  const since = await readSince();
  if (since === null) {
    throw new Error("Could not record when direct shares started.");
  }
  return since;
}

/**
 * Whether a share row's `created_at` is from before {@link directSharesSince}.
 * A time with no zone is UTC, as SQLite writes it. A time that can't be read
 * counts as before, so the row is kept as direct.
 */
export function shareRowPredates(createdAt: unknown, since: number): boolean {
  if (typeof createdAt !== "string") return true;
  let iso = createdAt
    .trim()
    .replace(" ", "T")
    .replace(/(\.\d{3})\d+/, "$1")
    .replace(/([+-]\d\d)$/, "$1:00");
  if (!/(Z|[+-]\d\d:?\d\d)$/i.test(iso)) iso = `${iso}Z`;
  const time = Date.parse(iso);
  return !Number.isFinite(time) || time < since;
}

/** Records that share row `shareId` gives `role` directly. */
export async function recordDirectShare(
  resourceType: string,
  shareId: string,
  role: ShareRole,
): Promise<void> {
  await recordDirectShares(resourceType, [{ id: shareId, role }]);
}

/**
 * Records that each of these share rows gives its role directly. With
 * `keepExisting`, a row that already has an entry keeps it.
 */
export async function recordDirectShares(
  resourceType: string,
  shares: Array<{ id: string; role: ShareRole }>,
  options: { keepExisting?: boolean } = {},
): Promise<void> {
  if (shares.length === 0) return;
  await resourceDirectSharesStore.ready();
  const unique = [
    ...new Map(shares.map((share) => [share.id, share])).values(),
  ];
  const onConflict = options.keepExisting
    ? "DO NOTHING"
    : "DO UPDATE SET role = excluded.role";
  for (let start = 0; start < unique.length; start += SHARE_IDS_PER_QUERY) {
    const batch = unique.slice(start, start + SHARE_IDS_PER_QUERY);
    // raw-sql-ok: the only interpolations are placeholder groups counted from the rows, whose values are all bound arguments, and one of two constant conflict clauses.
    await getDbExec().execute({
      sql: `INSERT INTO resource_direct_shares (resource_type, share_id, role) VALUES ${batch.map(() => "(?, ?, ?)").join(", ")} ON CONFLICT (resource_type, share_id) ${onConflict}`,
      args: batch.flatMap((share) => [resourceType, share.id, share.role]),
    });
  }
}

/**
 * Puts a share row's direct role back from `written` to `previous`, while
 * the entry still holds `written`, so a newer grant's entry is kept. A
 * `previous` of null takes the entry away.
 */
export async function restoreDirectShare(
  resourceType: string,
  shareId: string,
  previous: ShareRole | null,
  written: ShareRole,
): Promise<void> {
  await resourceDirectSharesStore.ready();
  await getDbExec().execute(
    previous
      ? {
          sql: "UPDATE resource_direct_shares SET role = ? WHERE resource_type = ? AND share_id = ? AND role = ?",
          args: [previous, resourceType, shareId, written],
        }
      : {
          sql: "DELETE FROM resource_direct_shares WHERE resource_type = ? AND share_id = ? AND role = ?",
          args: [resourceType, shareId, written],
        },
  );
}

/** The direct role recorded for each of these share rows that has one. */
export async function directShareRoles(
  resourceType: string,
  shareIds: string[],
): Promise<Map<string, ShareRole>> {
  const roles = new Map<string, ShareRole>();
  if (shareIds.length === 0) return roles;
  await resourceDirectSharesStore.ready();
  for (let start = 0; start < shareIds.length; start += SHARE_IDS_PER_QUERY) {
    const batch = shareIds.slice(start, start + SHARE_IDS_PER_QUERY);
    // raw-sql-ok: the only interpolations are numbered placeholders counted from the ids, each of which is a bound argument.
    const { rows } = await getDbExec().execute({
      sql: `SELECT share_id, role FROM resource_direct_shares WHERE resource_type = ? AND share_id IN (${batch.map(() => "?").join(", ")})`,
      args: [resourceType, ...batch],
    });
    for (const row of rows) {
      const role = SHARE_ROLES.find((each) => each === String(row.role));
      if (role) roles.set(String(row.share_id), role);
    }
  }
  return roles;
}

/** Takes away the entries of share rows that are gone. */
export async function forgetDirectShares(
  resourceType: string,
  shareIds: string[],
): Promise<void> {
  if (shareIds.length === 0) return;
  await resourceDirectSharesStore.ready();
  for (let start = 0; start < shareIds.length; start += SHARE_IDS_PER_QUERY) {
    const batch = shareIds.slice(start, start + SHARE_IDS_PER_QUERY);
    // raw-sql-ok: the only interpolations are numbered placeholders counted from the ids, each of which is a bound argument.
    await getDbExec().execute({
      sql: `DELETE FROM resource_direct_shares WHERE resource_type = ? AND share_id IN (${batch.map(() => "?").join(", ")})`,
      args: [resourceType, ...batch],
    });
  }
}

/**
 * A condition on a share table that holds while share row `shareId` gives no
 * direct role stronger than `role` (with `role` null, no direct role at all),
 * so a write that takes a row down to `role`, planned before a direct grant on
 * it, leaves that grant alone. Undefined when no role is stronger.
 */
export function noDirectRoleAbove(
  resourceType: string,
  shareId: unknown,
  role: ShareRole | null,
): SQL | undefined {
  const stronger = SHARE_ROLES.filter(
    (each) => role === null || ROLE_RANK[each] > ROLE_RANK[role],
  );
  if (stronger.length === 0) return undefined;
  return sql`not exists (select 1 from resource_direct_shares where resource_direct_shares.resource_type = ${resourceType} and resource_direct_shares.share_id = ${shareId} and resource_direct_shares.role in (${sql.join(
    stronger.map((each) => sql`${each}`),
    sql`, `,
  )}))`;
}
