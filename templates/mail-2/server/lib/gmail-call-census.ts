import { and, desc, eq, gte, sql } from "drizzle-orm";

import { getDb } from "../db/index.js";
import { mailGmailCallCounts } from "../db/schema.js";

const HOUR_MS = 60 * 60_000;

/**
 * Gmail's quota method for a request path, e.g. `threads.get`. Ids are dropped
 * so the label set stays small; nothing from the query or body is kept.
 */
export function gmailEndpointLabel(path: string, method: string): string {
  if (/^https?:\/\//i.test(path)) {
    try {
      return `google:${new URL(path).hostname.split(".")[0] ?? "other"}`;
    } catch {
      return "google:other";
    }
  }
  const parts = path
    .replace(/^\/?users\/[^/]+\//, "")
    .split("/")
    .filter(Boolean);
  const resource = parts[0] ?? "unknown";
  const verb = method.toUpperCase();
  if (resource === "profile") return "getProfile";
  if (resource === "watch" || resource === "stop") return resource;
  if (resource === "settings") return `settings.${parts[1] ?? "get"}`;
  if (parts.length === 1) {
    if (verb === "GET") return `${resource}.list`;
    if (verb === "POST") return `${resource}.create`;
    return `${resource}.${verb.toLowerCase()}`;
  }
  if (
    parts[1] === "batchModify" ||
    parts[1] === "send" ||
    parts[1] === "import"
  )
    return `${resource}.${parts[1]}`;
  const sub = parts[2];
  if (sub === "attachments") return "attachments.get";
  if (sub) return `${resource}.${sub}`;
  if (verb === "GET") return `${resource}.get`;
  if (verb === "PUT") return `${resource}.update`;
  if (verb === "DELETE") return `${resource}.delete`;
  return `${resource}.${verb.toLowerCase()}`;
}

const OVERSIZE_ERROR_CODES = new Set([
  "gmail_response_truncated",
  "gmail_response_too_large",
]);

export function gmailCallOutcome(
  status: number | undefined,
  errorCode?: string,
): string {
  if (errorCode && OVERSIZE_ERROR_CODES.has(errorCode)) return "oversize";
  if (errorCode === "gmail_invalid_response") return "invalid";
  if (status === undefined) return "error";
  if (status === 404 || status === 429) return String(status);
  if (status >= 200 && status < 300) return "2xx";
  if (status >= 400 && status < 500) return "4xx";
  return "5xx";
}

export type GmailCallRecord = {
  ownerEmail: string;
  accountEmail: string;
  /** Census label from classifyGmailCall: `read:<action>`, `worker:sync`, ... */
  source: string;
  endpoint: string;
  outcome: string;
  at?: number;
};

/**
 * One durable increment per Gmail call, bucketed by hour, account, source,
 * endpoint and outcome. A failed write is logged and never changes the Gmail
 * result: the census must not become another way Mail fails.
 */
export async function recordGmailCall(record: GmailCallRecord): Promise<void> {
  const at = record.at ?? Date.now();
  const hourStart = at - (at % HOUR_MS);
  try {
    await getDb()
      .insert(mailGmailCallCounts)
      .values({
        hourStart,
        ownerEmail: record.ownerEmail.trim().toLowerCase().slice(0, 320),
        accountEmail: record.accountEmail.trim().toLowerCase().slice(0, 320),
        source: record.source.slice(0, 120),
        endpoint: record.endpoint.slice(0, 60),
        outcome: record.outcome.slice(0, 20),
        count: 1,
      })
      .onConflictDoUpdate({
        target: [
          mailGmailCallCounts.ownerEmail,
          mailGmailCallCounts.accountEmail,
          mailGmailCallCounts.hourStart,
          mailGmailCallCounts.source,
          mailGmailCallCounts.endpoint,
          mailGmailCallCounts.outcome,
        ],
        set: { count: sql`${mailGmailCallCounts.count} + 1` },
      });
  } catch (error) {
    console.warn("[gmail-call-census] count not recorded", {
      source: record.source,
      endpoint: record.endpoint,
      outcome: record.outcome,
      error: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
  }
}

export type GmailCallCensusRow = {
  hourStart: number;
  source: string;
  endpoint: string;
  outcome: string;
  count: number;
};

/** Per-source, per-endpoint hourly counts for one account since `sinceMs`. */
export async function readGmailCallCensus(input: {
  ownerEmail: string;
  accountEmail: string;
  sinceMs: number;
}): Promise<GmailCallCensusRow[]> {
  return getDb()
    .select({
      hourStart: mailGmailCallCounts.hourStart,
      source: mailGmailCallCounts.source,
      endpoint: mailGmailCallCounts.endpoint,
      outcome: mailGmailCallCounts.outcome,
      count: mailGmailCallCounts.count,
    })
    .from(mailGmailCallCounts)
    .where(
      and(
        eq(
          mailGmailCallCounts.ownerEmail,
          input.ownerEmail.trim().toLowerCase(),
        ),
        eq(
          mailGmailCallCounts.accountEmail,
          input.accountEmail.trim().toLowerCase(),
        ),
        gte(
          mailGmailCallCounts.hourStart,
          input.sinceMs - (input.sinceMs % HOUR_MS),
        ),
      ),
    )
    .orderBy(
      desc(mailGmailCallCounts.hourStart),
      desc(mailGmailCallCounts.count),
    );
}

export type GmailCallClassTotals = {
  requestPath: {
    sent: number;
    refused: number;
    byAction: Record<string, number>;
  };
  opened: number;
  writes: number;
  worker: number;
  unscoped: number;
  quotaRefused: number;
};

export type GmailCallCensusSummary = {
  total: number;
  classes: GmailCallClassTotals;
  workerPerHour: Array<{ hourStart: number; count: number }>;
  workerSpread: number | null;
};

export function summarizeGmailCallCensus(
  rows: readonly GmailCallCensusRow[],
): GmailCallCensusSummary {
  const classes: GmailCallClassTotals = {
    requestPath: { sent: 0, refused: 0, byAction: {} },
    opened: 0,
    writes: 0,
    worker: 0,
    unscoped: 0,
    quotaRefused: 0,
  };
  const workerHours = new Map<number, number>();
  let total = 0;
  for (const row of rows) {
    total += row.count;
    if (row.outcome === "429") classes.quotaRefused += row.count;
    if (row.source.startsWith("read:")) {
      if (row.outcome === "refused") {
        classes.requestPath.refused += row.count;
      } else {
        classes.requestPath.sent += row.count;
        const action = row.source.slice("read:".length);
        classes.requestPath.byAction[action] =
          (classes.requestPath.byAction[action] ?? 0) + row.count;
      }
    } else if (row.source.startsWith("worker:")) {
      classes.worker += row.count;
      workerHours.set(
        row.hourStart,
        (workerHours.get(row.hourStart) ?? 0) + row.count,
      );
    } else if (row.source.startsWith("write:")) {
      classes.writes += row.count;
    } else if (row.source === "background") {
      classes.unscoped += row.count;
    } else {
      classes.opened += row.count;
    }
  }
  const workerPerHour = [...workerHours.entries()]
    .sort(([a], [b]) => a - b)
    .map(([hourStart, count]) => ({ hourStart, count }));
  const counts = workerPerHour.map((hour) => hour.count);
  const workerSpread =
    counts.length < 2 ? null : Math.max(...counts) / Math.min(...counts);
  return { total, classes, workerPerHour, workerSpread };
}
