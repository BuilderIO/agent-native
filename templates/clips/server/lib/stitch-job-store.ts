/**
 * Durable state for server stitches. `stitch-recordings` inserts a `queued`
 * row next to the destination recording and dispatches the post-finalize
 * worker; the worker takes the job's lease (`stitch:<recordingId>` in
 * `clips_backfill_leases`) and renews it while it works. When a worker dies (a
 * serverless invocation ending, a deploy, a crash) its lease runs out and the
 * recovery sweep dispatches the job again, up to STITCH_MAX_ATTEMPTS times.
 * Every write that settles a job, and the recording with it, goes through
 * `writeUnderLease`, so a worker that lost its lease can never overwrite the
 * outcome of the one that took over.
 */
import {
  and,
  asc,
  eq,
  inArray,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  claimLease,
  leaseHeld,
  releaseLease,
  renewLease,
  writeUnderLease,
  type RecordingLease,
} from "./recording-leases.js";

const jobs = schema.stitchJobs;

export type StitchJobRow = typeof jobs.$inferSelect;
export type StitchLease = RecordingLease;

const STITCH_LEASE_PREFIX = "stitch:";

export function stitchLeaseKey(recordingId: string): string {
  return `${STITCH_LEASE_PREFIX}${recordingId}`;
}

/** A worker renews its lease well before this runs out. */
export const STITCH_LEASE_MS = 5 * 60_000;
export const STITCH_LEASE_RENEW_MS = 45_000;
/** Times a stitch may be started before it is marked failed. */
export const STITCH_MAX_ATTEMPTS = 3;
/** Stitches running at once across every instance. */
export const STITCH_MAX_RUNNING = 2;
/** Queued plus running stitches one person may have. */
export const STITCH_MAX_ACTIVE_PER_OWNER = 3;
/** Queued plus running stitches on the whole deployment. */
export const STITCH_MAX_ACTIVE_TOTAL = 25;
/** The action dispatches its own job; the sweep leaves it alone this long. */
export const STITCH_DISPATCH_GRACE_MS = 30_000;
/** Settled job rows are kept this long for debugging. */
export const STITCH_JOB_RETENTION_MS = 7 * 24 * 60 * 60_000;

const ACTIVE_STATES = ["queued", "running"] as const;

type Db = ReturnType<typeof getDb>;
export type StitchTransaction = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Pick<Db, "select" | "insert" | "update" | "delete" | "execute">;

const SLOTS_LOCK = "clips-stitch-slots";

async function lockStitchSlots(tx: Executor): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${SLOTS_LOCK}, 0::bigint))`,
  );
}

function liveLeaseOf(recordingId: SQL, now: number): SQL {
  return sql`EXISTS (SELECT 1 FROM clips_backfill_leases AS lease
    WHERE lease.lease_key = ${STITCH_LEASE_PREFIX} || ${recordingId}
      AND lease.expires_at > ${now})`;
}

function liveStitchesExcept(recordingId: string, now: number): SQL {
  return sql`(SELECT count(*) FROM clips_stitch_jobs AS live
    WHERE live.state = 'running'
      AND live.recording_id <> ${recordingId}
      AND ${liveLeaseOf(sql`live.recording_id`, now)})`;
}

const iso = (ms: number) => new Date(ms).toISOString();

export class StitchQueueFullError extends Error {
  constructor(readonly scope: "owner" | "total") {
    super(
      scope === "owner"
        ? `You already have ${STITCH_MAX_ACTIVE_PER_OWNER} stitches waiting or running. Try again when one of them is done.`
        : "Too many stitches are waiting on this server right now. Try again in a few minutes.",
    );
    this.name = "StitchQueueFullError";
  }
}

/**
 * Throws StitchQueueFullError when the owner or the server has too much
 * queued. Call it in the transaction that inserts the job: it holds the slots
 * lock until that commits, so two requests can't both take the last place.
 */
export async function assertStitchCapacity(
  ownerEmail: string,
  db: Executor = getDb(),
): Promise<void> {
  await lockStitchSlots(db);
  // guard:allow-unscoped — admission control counts every active stitch job.
  const rows = await db
    .select({
      total: sql<number>`count(*)`,
      owner: sql<number>`count(*) FILTER (WHERE lower(${jobs.ownerEmail}) = lower(${ownerEmail}))`,
    })
    .from(jobs)
    .where(inArray(jobs.state, [...ACTIVE_STATES]));
  let total = 0;
  let owner = 0;
  for (const row of rows) {
    total = Number(row.total);
    owner = Number(row.owner);
  }
  if (owner >= STITCH_MAX_ACTIVE_PER_OWNER) {
    throw new StitchQueueFullError("owner");
  }
  if (total >= STITCH_MAX_ACTIVE_TOTAL) {
    throw new StitchQueueFullError("total");
  }
}

export async function insertStitchJob(
  input: {
    recordingId: string;
    ownerEmail: string;
    orgId: string | null;
    sourceRecordingIds: readonly string[];
    storageProviderId: string | null;
    now?: number;
  },
  db: Executor = getDb(),
): Promise<void> {
  const now = iso(input.now ?? Date.now());
  await db.insert(jobs).values({
    recordingId: input.recordingId,
    ownerEmail: input.ownerEmail,
    orgId: input.orgId,
    sourceIdsJson: JSON.stringify(input.sourceRecordingIds),
    storageProviderId: input.storageProviderId,
    state: "queued",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  });
}

export function stitchJobSourceIds(
  job: Pick<StitchJobRow, "recordingId" | "sourceIdsJson">,
): string[] {
  const parsed: unknown = JSON.parse(job.sourceIdsJson);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((id): id is string => typeof id === "string" && id !== "")
  ) {
    throw new Error(
      `The stitch job for ${job.recordingId} has an unreadable source list.`,
    );
  }
  return parsed;
}

export type StitchClaim =
  | { claimed: true; lease: StitchLease; job: StitchJobRow }
  | {
      claimed: false;
      reason: "missing" | "settled" | "leased" | "busy" | "exhausted";
      job: StitchJobRow | null;
    };

/**
 * Takes the job for this worker: a queued job, or a running one whose
 * worker's lease ran out. Refuses when STITCH_MAX_RUNNING other stitches hold
 * live leases (the job stays queued for the sweep) or every attempt was used.
 */
export async function claimStitchJob(
  recordingId: string,
): Promise<StitchClaim> {
  const db = getDb();
  const lease = await claimLease(stitchLeaseKey(recordingId), STITCH_LEASE_MS);
  if (lease) {
    const now = Date.now();
    // guard:allow-unscoped — the job row is keyed by the recording id the signed worker token names.
    const claimed = await db.transaction(async (tx) => {
      await lockStitchSlots(tx);
      return tx
        .update(jobs)
        .set({
          state: "running",
          attempts: sql`${jobs.attempts} + 1`,
          updatedAt: iso(now),
        })
        .where(
          and(
            eq(jobs.recordingId, recordingId),
            lt(jobs.attempts, STITCH_MAX_ATTEMPTS),
            inArray(jobs.state, [...ACTIVE_STATES]),
            leaseHeld(lease),
            sql`${liveStitchesExcept(recordingId, now)} < ${STITCH_MAX_RUNNING}`,
          ),
        )
        .returning();
    });
    const first = claimed.values().next();
    if (!first.done) return { claimed: true, lease, job: first.value };
    await releaseLease(lease);
  }

  // guard:allow-unscoped — reads back the same job row to say why it was not claimed.
  const current = await db
    .select()
    .from(jobs)
    .where(eq(jobs.recordingId, recordingId))
    .limit(1);
  const found = current.values().next();
  if (found.done) return { claimed: false, reason: "missing", job: null };
  const job = found.value;
  if (job.state === "ready" || job.state === "failed") {
    return { claimed: false, reason: "settled", job };
  }
  if (!lease) return { claimed: false, reason: "leased", job };
  if (job.attempts >= STITCH_MAX_ATTEMPTS) {
    return { claimed: false, reason: "exhausted", job };
  }
  return { claimed: false, reason: "busy", job };
}

/** Extends the lease; false once it ran out and another worker may own the job. */
export function renewStitchLease(lease: StitchLease): Promise<boolean> {
  return renewLease(lease, STITCH_LEASE_MS);
}

export class StitchJobSettledError extends Error {
  constructor(recordingId: string) {
    super(`The stitch job for ${recordingId} was already settled.`);
    this.name = "StitchJobSettledError";
  }
}

/**
 * Settles the job and writes its recording in one transaction, both fenced by
 * the lease: once it ran out, nothing is written and LeaseLostError is thrown.
 * `writeRecording` may throw to leave the job unsettled. The lease is released
 * afterwards, and StitchJobSettledError is thrown when the job had already
 * settled.
 */
export async function settleStitchJob<Row>(
  lease: StitchLease,
  outcome: { state: "ready" | "failed"; error?: string | null | undefined },
  writeRecording: (tx: StitchTransaction, held: SQL) => Promise<Row[]>,
): Promise<Row[]> {
  const recordingId = lease.key.slice(STITCH_LEASE_PREFIX.length);
  const settled = await writeUnderLease(lease, (held) =>
    getDb().transaction(async (tx) => {
      // guard:allow-unscoped — settles one job row by key, fenced by its lease.
      const jobRows = await tx
        .update(jobs)
        .set({
          state: outcome.state,
          lastError: outcome.error ?? null,
          updatedAt: iso(Date.now()),
        })
        .where(
          and(
            eq(jobs.recordingId, recordingId),
            inArray(jobs.state, [...ACTIVE_STATES]),
            held,
          ),
        )
        .returning({ recordingId: jobs.recordingId });
      if (jobRows.length === 0) return [];
      return [{ recordingRows: await writeRecording(tx, held) }];
    }),
  );
  await releaseLease(lease).catch((error: unknown) => {
    console.warn("[stitch-job] could not release the lease", {
      recordingId,
      error: error instanceof Error ? error.message : String(error),
    });
  });
  if (settled.length === 0) throw new StitchJobSettledError(recordingId);
  return settled.flatMap((entry) => entry.recordingRows);
}

export interface StitchRecoveryPlan {
  /** Jobs to dispatch again, oldest first, at most the free slots. */
  dispatch: StitchJobRow[];
  /** Jobs whose lease ran out after the last attempt. */
  exhausted: StitchJobRow[];
  /** Jobs whose destination recording is gone or no longer processing. */
  orphaned: StitchJobRow[];
}

/** What the recovery sweep should do now; it changes nothing itself. */
export async function planStitchRecovery(
  now: number = Date.now(),
): Promise<StitchRecoveryPlan> {
  const db = getDb();
  // guard:allow-unscoped — system recovery sweep over unclaimed stitch jobs.
  const waiting = await db
    .select({ job: jobs, recordingStatus: schema.recordings.status })
    .from(jobs)
    .leftJoin(schema.recordings, eq(schema.recordings.id, jobs.recordingId))
    .where(
      or(
        and(
          eq(jobs.state, "queued"),
          lte(jobs.createdAt, iso(now - STITCH_DISPATCH_GRACE_MS)),
        ),
        and(
          eq(jobs.state, "running"),
          sql`NOT ${liveLeaseOf(sql`${jobs.recordingId}`, now)}`,
        ),
      ),
    )
    .orderBy(asc(jobs.createdAt))
    .limit(200);

  // guard:allow-unscoped — counts live leases across every instance.
  const live = await db
    .select({ running: sql<number>`count(*)` })
    .from(jobs)
    .where(
      and(
        eq(jobs.state, "running"),
        liveLeaseOf(sql`${jobs.recordingId}`, now),
      ),
    );
  let running = 0;
  for (const row of live) running = Number(row.running);
  let free = Math.max(0, STITCH_MAX_RUNNING - running);

  const plan: StitchRecoveryPlan = {
    dispatch: [],
    exhausted: [],
    orphaned: [],
  };
  for (const { job, recordingStatus } of waiting) {
    if (recordingStatus !== "processing") {
      plan.orphaned.push(job);
    } else if (job.attempts >= STITCH_MAX_ATTEMPTS) {
      plan.exhausted.push(job);
    } else if (free > 0) {
      plan.dispatch.push(job);
      free -= 1;
    }
  }
  return plan;
}

/** Drops settled job rows older than the retention window. */
export async function pruneSettledStitchJobs(
  now: number = Date.now(),
): Promise<number> {
  // guard:allow-unscoped — retention cleanup of settled stitch job rows.
  const pruned = await getDb()
    .delete(jobs)
    .where(
      and(
        ne(jobs.state, "queued"),
        ne(jobs.state, "running"),
        lt(jobs.updatedAt, iso(now - STITCH_JOB_RETENTION_MS)),
      ),
    )
    .returning({ recordingId: jobs.recordingId });
  return pruned.length;
}
