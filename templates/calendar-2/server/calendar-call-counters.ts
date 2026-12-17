/**
 * Provider call attribution for the calendar's Google reads.
 *
 * Row 572's last measurement on the served build was ~200 Events.List/min with ~124/min that nobody
 * could attribute: the reads were visible as Google traffic but not as *callers*, so a timer change
 * had nothing to aim at. This counter tags each provider call with the action that made it, a hashed
 * owner (connection) and a hashed range key, and aggregates counts so a 30-minute read can name the
 * top callers instead of guessing.
 *
 * Only counts and hashes leave this module. A raw account id, calendar id, email or token is never
 * logged, so the aggregate can be posted to the ledger as-is.
 */
import { createHash } from "node:crypto";

import { sql } from "drizzle-orm";

import { ensureCalendarStudioDatabase, getDb } from "./db/index.js";
import { calendarProviderCallCounts } from "./db/schema.js";

export type CalendarCallOutcome =
  | "ok"
  | "empty"
  | "rate-limited"
  | "forbidden"
  | "not-found"
  | "error";

export type CalendarCallSample = {
  action: string;
  owner: string;
  rangeKey: string;
};

type Counter = {
  action: string;
  ownerHash: string;
  rangeHash: string;
  outcome: CalendarCallOutcome;
  count: number;
};

/** A stable, non-reversible tag: the same owner always maps to the same short hash. */
export function calendarCallHash(value: string | undefined | null): string {
  if (!value) return "none";
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

const counters = new Map<string, Counter>();
let callsSinceLog = 0;
let loggedBatches = 0;
let lastLoggedAt = 0;
let totalCalls = 0;
// One line per action per instance: a function instance lives for a handful of calls, so "the first
// call" alone only ever reported whichever action happened to be first (in practice the calendar-list
// read), and the Events.List fan-out sat behind it. Each action's first call is logged instead.
const loggedActions = new Set<string>();

/**
 * How many calls accumulate before a summary line is written. It was 50, which never filled: a Labs
 * function instance handles a handful of provider calls before it is recycled, so the 30-minute
 * attribution read found zero counter lines. Ten fills even on a short-lived instance, and a
 * throttle is logged immediately because it is the call the attribution is looking for.
 */
export const CALENDAR_CALL_LOG_EVERY = 10;

/**
 * A time-based flush, because a count- or first-based flush is invisible on a warm instance: the
 * served read found ONE line in 40 minutes, since the module state (and its "first call of this
 * action" flag) survives for the whole life of a warm function. At most one line per instance per
 * interval keeps the stream steady enough for a 30-minute read without flooding the log.
 */
export const CALENDAR_CALL_LOG_INTERVAL_MS = 45_000;

export type CalendarCallLogger = (line: string) => void;

const defaultLogger: CalendarCallLogger = (line) => {
  // The Labs host reads function logs; a single JSON line per batch is what a 30-minute read greps.
  console.log(line);
};

export function recordCalendarCall(
  sample: CalendarCallSample,
  outcome: CalendarCallOutcome,
  logger: CalendarCallLogger = defaultLogger,
): void {
  const ownerHash = calendarCallHash(sample.owner);
  const rangeHash = calendarCallHash(sample.rangeKey);
  void (async () => {
    await ensureCalendarStudioDatabase();
    await getDb()
      .insert(calendarProviderCallCounts)
      .values({
        action: sample.action,
        ownerHash,
        rangeHash,
        outcome,
        count: 1,
      })
      .onConflictDoUpdate({
        target: [
          calendarProviderCallCounts.action,
          calendarProviderCallCounts.ownerHash,
          calendarProviderCallCounts.rangeHash,
          calendarProviderCallCounts.outcome,
        ],
        set: { count: sql`${calendarProviderCallCounts.count} + 1` },
      });
  })().catch((error: unknown) => {
    console.error(
      "[calendar-2] failed to persist provider call count",
      error instanceof Error ? error.message : String(error),
    );
  });
  const key = `${sample.action}|${ownerHash}|${rangeHash}|${outcome}`;
  const existing = counters.get(key);
  if (existing) existing.count += 1;
  else
    counters.set(key, {
      action: sample.action,
      ownerHash,
      rangeHash,
      outcome,
      count: 1,
    });
  totalCalls += 1;
  callsSinceLog += 1;
  const interesting = outcome !== "ok" && outcome !== "empty";
  const firstForAction = !loggedActions.has(sample.action);
  loggedActions.add(sample.action);
  const dueByTime = Date.now() - lastLoggedAt >= CALENDAR_CALL_LOG_INTERVAL_MS;
  if (
    interesting ||
    firstForAction ||
    dueByTime ||
    callsSinceLog >= CALENDAR_CALL_LOG_EVERY
  ) {
    callsSinceLog = 0;
    loggedBatches += 1;
    lastLoggedAt = Date.now();
    logger(
      JSON.stringify({
        tag: "calendar-provider-calls",
        batch: loggedBatches,
        calls: totalCalls,
        deploy: calendarCallHash(
          process.env.AGENT_NATIVE_BUILD_SHA ?? process.env.BUILD_SHA,
        ),
        callers: calendarCallSnapshot().slice(0, 10),
      }),
    );
  }
}

/** Every counter, highest first, so the summary names top callers without another sort at read time. */
export function calendarCallSnapshot(): Array<{
  action: string;
  ownerHash: string;
  rangeHash: string;
  outcome: CalendarCallOutcome;
  count: number;
}> {
  return [...counters.values()]
    .map((counter) => ({ ...counter }))
    .sort((left, right) => right.count - left.count);
}

/** Total calls recorded, which is the denominator the attribution read compares against. */
export function calendarCallTotal(): number {
  return [...counters.values()].reduce(
    (sum, counter) => sum + counter.count,
    0,
  );
}

/** Test-only: start from zero so a spec asserts its own calls rather than another test's. */
export function resetCalendarCallsForTests(): void {
  counters.clear();
  callsSinceLog = 0;
  loggedBatches = 0;
  totalCalls = 0;
  loggedActions.clear();
  lastLoggedAt = 0;
}
