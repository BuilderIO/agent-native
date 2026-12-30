import {
  AgentSqlSyntaxError,
  lexAgentSql,
  readAgentSqlQuery,
  readAgentPostgresStatement,
  rewriteAgentSqlQuerySources,
  verifyAgentPostgresExpressions,
  type AgentSqlQuery,
  type AgentPostgresStatement,
} from "@agent-native/core/agent-sql";
import {
  getDbExec,
  type DbExec,
  type DbExecStatement,
} from "@agent-native/core/db";
import {
  isTestIdentity,
  runWithRequestContext,
  testIdentitySql,
} from "@agent-native/core/server";
import {
  legacyStoredTestIdentityEmailSql,
  testIdentityEmailSql,
} from "@agent-native/core/shared";
import { accessFilter } from "@agent-native/core/sharing";
import { and, eq, getTableName, isNull, lt, or, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";

import { FIRST_PARTY_ANALYTICS_QUERY_TIMEOUT_MS } from "../../shared/dashboard-report-timeouts.js";
import type { SqlQueryExecutionMetadata } from "../../shared/sql-query-contract.js";
import type { TrafficEnvironment } from "../../shared/traffic-environment.js";
import { getDb, schema } from "../db/index.js";
import { scrubEventUrlFields } from "./analytics-url-scrub.js";
import { OutsideAgentBigQueryRefusalError } from "./bigquery-agent-context.js";
import {
  BigQueryJobNotClaimedError,
  type BigQueryQueryTrace,
} from "./bigquery.js";
import {
  EXCEPTION_EVENT_NAME,
  ingestAnalyticsExceptionEvents,
  recordErrorIngestFailure,
  type DerivedExceptionFields,
} from "./error-capture.js";
import {
  assertFirstPartyAnalyticsBigQuerySql,
  ONBOARDING_JOURNEY_EVENT_SOURCE_COLUMNS,
  ONBOARDING_JOURNEY_RESPONSE_IDENTITY_SOURCE_COLUMNS,
  type FirstPartyAnalyticsSink,
  type FirstPartyAnalyticsEventSourceProjection,
  type FirstPartyAnalyticsEventsProjection,
  getFirstPartyAnalyticsBackend,
  getFirstPartyAnalyticsTable,
  insertFirstPartyAnalyticsRows,
  insertFirstPartyAnalyticsRowsWithResults,
  planFirstPartyEventsSource,
  queryFirstPartyAnalyticsInBigQuery,
  renderFirstPartyAnalyticsBigQueryRequestSql,
  settleFirstPartyEventsSource,
} from "./first-party-analytics-backend.js";
import {
  firstPartyCacheKey,
  withFirstPartyCache,
} from "./first-party-analytics-cache.js";
import {
  firstPartyAnalyticsDeliveryFallbackKey,
  isFirstPartyAnalyticsDeliveryQueueMissingError,
} from "./first-party-analytics-delivery.js";
import { FirstPartyAnalyticsValidationError } from "./first-party-analytics-errors.js";
import {
  classifyFirstPartyAnalyticsQuery,
  queryOutcomeFromError,
  recordFirstPartyAnalyticsQueryPressure,
} from "./first-party-analytics-health.js";
import { firstPartyEventPushdownPredicates } from "./first-party-analytics-pushdown.js";
import { upsertFirstPartyAnalyticsRollups } from "./first-party-analytics-rollups.js";
import { validateAnalyticsSqlFunctions } from "./first-party-analytics-sql-policy.js";
import { reserveFirstPartyPostgresEventVolume } from "./first-party-analytics-volume.js";
import { raceWithAbort } from "./gcloud.js";
import {
  MAX_APP_LENGTH,
  MAX_EVENT_NAME_LENGTH,
  MAX_PATH_LENGTH,
  MAX_USER_KEY_LENGTH,
  boundedIdentity,
  boundedText,
} from "./indexed-text.js";
import {
  recordLostOutputBatch,
  recordOutputOutcomes,
} from "./output-outcomes.js";
import { parseIngestBody, requestError } from "./request-errors.js";
import {
  recordEventCatalog,
  recordSessionEventIndex,
  type SessionEventIndexInputRow,
} from "./session-event-index.js";
import {
  recordRoutePerformance,
  recordSessionPerformance,
} from "./session-performance.js";
import {
  ANALYTICS_EVENT_TRAFFIC_COLUMNS,
  SESSION_RECORDING_TRAFFIC_COLUMNS,
  trafficConditionText,
  trafficEnvironmentCondition,
} from "./traffic-environment.js";

export interface AnalyticsScope {
  userEmail: string;
  orgId: string | null;
  credentialScope?: "org";
}

export interface IncomingAnalyticsEvent {
  event: string;
  properties?: Record<string, unknown>;
  context?: Record<string, unknown>;
  userId?: string | null;
  anonymousId?: string | null;
  sessionId?: string | null;
  timestamp?: string | number | Date | null;
}

export interface AnalyticsQueryResult extends SqlQueryExecutionMetadata {
  rows: Record<string, unknown>[];
  schema: { name: string; type: string }[];
}

export type FirstPartyAnalyticsQueryBackend = "postgres" | "bigquery";

export interface FirstPartyAnalyticsQueryResultWithBackend extends AnalyticsQueryResult {
  backend: FirstPartyAnalyticsQueryBackend;
}

export interface AnalyticsQueryOptions {
  /** Fail before running anything when the query would read another backend. */
  requireBackend?: "postgres";
  cache?: boolean;
  timeoutMs?: number;
  maxBytesBilled?: number;
  signal?: AbortSignal;
  eventDateRange?: { startDate: string; endDate: string };
  scopedEventsSingleScan?: boolean;
  scopedEventsProjection?: FirstPartyAnalyticsEventsProjection;
  scopedEventsSourceProjections?: Record<
    string,
    FirstPartyAnalyticsEventSourceProjection
  >;
  /** Debugging only: metrics exclude test identities by default. */
  includeTestIdentities?: boolean;
  /** Read only this traffic. Unset reads all of it. */
  trafficEnvironment?: TrafficEnvironment;
  /**
   * Read the raw event table even when an events model is configured, for
   * callers that need events newer than the model's last build.
   */
  eventsSource?: "raw";
  /**
   * Lets a later identical call collect this query's BigQuery job: stopped by
   * this call's timeout or by `deadline`, the job keeps running instead of
   * being cancelled. See RunQueryOptions.resumeAfter.
   */
  resumable?: { deadline?: AbortSignal };
  claimJob?: () => Promise<boolean>;
  onUncachedResult?: () => void;
  trace?: BigQueryQueryTrace;
}

export class FirstPartyAnalyticsQueryTimeoutError extends Error {
  constructor() {
    super("First-party analytics query timed out");
    this.name = "FirstPartyAnalyticsQueryTimeoutError";
  }
}

export class FirstPartyAnalyticsBackendNotPostgresError extends Error {
  readonly code = "first_party_backend_not_postgres";
  readonly bigQueryTables: string[];

  constructor(bigQueryTables: string[]) {
    super(
      `Not run: this scope reads ${bigQueryTables.join(", ")} from BigQuery, not Postgres. Only session_recordings is read from Postgres. Tell the user, and rerun without backend: "postgres" only if they accept a BigQuery query.`,
    );
    this.name = "FirstPartyAnalyticsBackendNotPostgresError";
    this.bigQueryTables = bigQueryTables;
  }
}

function isFirstPartyAnalyticsTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: unknown }).code;
  return (
    error instanceof FirstPartyAnalyticsQueryTimeoutError ||
    error.name === "DbTimeoutError" ||
    code === "CONNECT_TIMEOUT" ||
    /^First-party analytics query timed out after \d+ms$/.test(error.message)
  );
}

const MAX_EVENTS_PER_REQUEST = 100;
const MAX_QUERY_ROWS = 5_000;
const MAX_ANALYTICS_TIMESTAMP_AGE_MS = (3_650 - 7) * 24 * 60 * 60 * 1_000;
const FIRST_PARTY_QUERY_TABLE_NAMES = [
  "analytics_events",
  "analytics_event_daily_rollups",
  "analytics_user_days",
  "session_recordings",
  "analytics_content_items",
  "analytics_content_metric_snapshots",
  "analytics_content_collection_runs",
  "analytics_content_search_queries",
] as const;
const FIRST_PARTY_QUERY_TABLES = new Set<string>(FIRST_PARTY_QUERY_TABLE_NAMES);
const FIRST_PARTY_ROLLUP_TABLES = new Set([
  "analytics_event_daily_rollups",
  "analytics_user_days",
]);
// The Content view's daily snapshots. They live only in the Analytics SQL
// store, so a query that reads them never routes to BigQuery, even for an
// organization whose events sink is BigQuery.
const FIRST_PARTY_CONTENT_TABLES = new Set([
  "analytics_content_items",
  "analytics_content_metric_snapshots",
  "analytics_content_collection_runs",
  "analytics_content_search_queries",
]);
const FIRST_PARTY_SQL_STORE_ONLY_TABLES = new Set([
  "session_recordings",
  ...FIRST_PARTY_CONTENT_TABLES,
]);
const FIRST_PARTY_QUERY_TABLE_LIST = FIRST_PARTY_QUERY_TABLE_NAMES.join(", ");

function nowIso(): string {
  return new Date().toISOString();
}

function todayIsoDate(): string {
  return nowIso().slice(0, 10);
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("Secure random generation is unavailable");
  }
  globalThis.crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function id(prefix: string): string {
  return `${prefix}_${randomHex(12)}`;
}

async function persistBigQueryRowsWithMigrationFallback(
  db: any,
  rows: Array<
    SessionEventIndexInputRow & { id: string; [key: string]: unknown }
  >,
  table: string | null,
  scope: AnalyticsScope,
  receivedAt: string,
): Promise<void> {
  try {
    await db.transaction(async (tx: any) => {
      await tx.insert(schema.analyticsEvents).values(rows);
      await tx.insert(schema.analyticsBigQueryDeliveryQueue).values(
        rows.map((row) => ({
          eventId: row.id,
          ownerEmail: row.ownerEmail,
          orgId: row.orgId,
          tableRef: table,
          nextAttemptAt: receivedAt,
          createdAt: receivedAt,
          updatedAt: receivedAt,
        })),
      );
      await recordSessionEventIndex(tx, rows, receivedAt);
      await recordSessionPerformance(tx, rows, receivedAt);
      await recordOutputOutcomes(tx, rows, receivedAt);
    });
  } catch (error) {
    if (!isFirstPartyAnalyticsDeliveryQueueMissingError(error)) throw error;

    console.error(
      "[first-party-analytics] Delivery queue migration is pending; retaining event in Postgres and attempting direct BigQuery delivery:",
      error,
    );
    await db.transaction(async (tx: any) => {
      await tx.insert(schema.analyticsEvents).values(rows);
      const marker = JSON.stringify({
        deliveryState: "pending",
        ownerEmail: scope.userEmail,
        orgId: scope.orgId,
        tableRef: table,
        receivedAt,
      });
      for (const row of rows) {
        await tx.execute(
          sql`INSERT INTO settings (key, value, updated_at)
              VALUES (${firstPartyAnalyticsDeliveryFallbackKey(row.id)}, ${marker}, ${Date.now()})
              ON CONFLICT (key) DO NOTHING`,
        );
      }
      await recordSessionEventIndex(tx, rows, receivedAt);
      await recordSessionPerformance(tx, rows, receivedAt);
      await recordOutputOutcomes(tx, rows, receivedAt);
    });
    try {
      const result = await runWithRequestContext(
        {
          userEmail: scope.userEmail,
          orgId: scope.orgId ?? undefined,
        },
        () => insertFirstPartyAnalyticsRowsWithResults(rows, table),
      );
      const acceptedIds = new Set(result.acceptedIds);
      const rejectedIds = new Set(result.rejectedIds);
      const rowIds = new Set(rows.map((row) => row.id));
      if (
        acceptedIds.size + rejectedIds.size !== rows.length ||
        [...acceptedIds, ...rejectedIds].some((id) => !rowIds.has(id)) ||
        [...acceptedIds].some((id) => rejectedIds.has(id)) ||
        rows.some((row) => !acceptedIds.has(row.id) && !rejectedIds.has(row.id))
      ) {
        throw new Error(
          "BigQuery fallback delivery returned an incomplete row result",
        );
      }
      if (acceptedIds.size) {
        const deliveredAt = new Date().toISOString();
        await db.transaction(async (tx: any) => {
          for (const row of rows) {
            if (!acceptedIds.has(row.id)) continue;
            const deliveredMarker = JSON.stringify({
              deliveryState: "delivered",
              deliveredAt,
              ownerEmail: scope.userEmail,
              orgId: scope.orgId,
              tableRef: table,
              receivedAt,
            });
            const updated = await tx.execute(
              sql`UPDATE settings
                     SET value = ${deliveredMarker}, updated_at = ${Date.now()}
                   WHERE key = ${firstPartyAnalyticsDeliveryFallbackKey(row.id)}`,
            );
            if (Number(updated.rowsAffected) !== 1) {
              throw new Error(
                `BigQuery fallback marker for ${row.id} was not updated`,
              );
            }
          }
        });
      }
      if (rejectedIds.size) {
        console.error(
          "[first-party-analytics] BigQuery fallback rejected rows; retaining markers for retry:",
          result.error ?? `BigQuery rejected ${rejectedIds.size} event row(s)`,
        );
      }
    } catch (deliveryError) {
      console.error(
        "[first-party-analytics] BigQuery fallback delivery failed; Postgres event retained:",
        deliveryError,
      );
    }
  }
}

export function generateAnalyticsPublicKey(): string {
  return `anpk_${randomHex(24)}`;
}

export async function createAnalyticsPublicKey(
  scope: AnalyticsScope,
  name: string,
): Promise<Record<string, unknown>> {
  const db = getDb() as any;
  const publicKey = generateAnalyticsPublicKey();
  const createdAt = nowIso();
  const row = {
    id: id("apk"),
    name: name.trim() || "Default key",
    publicKey,
    publicKeyPrefix: publicKey.slice(0, 13),
    replayAllowedOrigins: "[]",
    replayMaxBytesPerDay: 100 * 1024 * 1024,
    replayMaxRequestsPerMinute: 120,
    createdAt,
    ownerEmail: scope.userEmail,
    orgId: scope.orgId,
  };
  await db.insert(schema.analyticsPublicKeys).values(row);
  return {
    id: row.id,
    name: row.name,
    publicKey,
    publicKeyPrefix: row.publicKeyPrefix,
    replayAllowedOrigins: [],
    replayMaxBytesPerDay: row.replayMaxBytesPerDay,
    replayMaxRequestsPerMinute: row.replayMaxRequestsPerMinute,
    createdAt,
    orgId: row.orgId,
    revokedAt: null,
    lastUsedAt: null,
  };
}

export async function listAnalyticsPublicKeys(
  scope: AnalyticsScope,
): Promise<Record<string, unknown>[]> {
  const db = getDb() as any;
  const where = scope.orgId
    ? or(
        eq(schema.analyticsPublicKeys.orgId, scope.orgId),
        and(
          eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
          isNull(schema.analyticsPublicKeys.orgId),
        ),
      )
    : and(
        eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
        isNull(schema.analyticsPublicKeys.orgId),
      );
  const rows = await db
    .select()
    .from(schema.analyticsPublicKeys)
    .where(where)
    .orderBy(schema.analyticsPublicKeys.createdAt);

  return rows.map((row: any) => ({
    id: row.id,
    name: row.name,
    publicKeyPrefix: row.publicKeyPrefix,
    replayAllowedOrigins: parseReplayAllowedOrigins(row.replayAllowedOrigins),
    replayMaxBytesPerDay: row.replayMaxBytesPerDay ?? 100 * 1024 * 1024,
    replayMaxRequestsPerMinute: row.replayMaxRequestsPerMinute ?? 120,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt ?? null,
    revokedAt: row.revokedAt ?? null,
    orgId: row.orgId ?? null,
  }));
}

export async function updateAnalyticsPublicKeyOrigins(
  scope: AnalyticsScope,
  keyId: string,
  originsToAdd: string[],
): Promise<{
  id: string;
  publicKeyPrefix: string;
  replayAllowedOrigins: string[];
  addedOrigins: string[];
  changed: boolean;
} | null> {
  const db = getDb() as any;
  const keyScope = scope.orgId
    ? or(
        eq(schema.analyticsPublicKeys.orgId, scope.orgId),
        and(
          eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
          isNull(schema.analyticsPublicKeys.orgId),
        ),
      )
    : and(
        eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
        isNull(schema.analyticsPublicKeys.orgId),
      );
  const where = and(eq(schema.analyticsPublicKeys.id, keyId), keyScope);

  return db.transaction(async (tx: any) => {
    const [row] = await tx
      .select({
        id: schema.analyticsPublicKeys.id,
        publicKeyPrefix: schema.analyticsPublicKeys.publicKeyPrefix,
        replayAllowedOrigins: schema.analyticsPublicKeys.replayAllowedOrigins,
      })
      .from(schema.analyticsPublicKeys)
      .where(where)
      .for("update");
    if (!row) return null;

    const currentOrigins = parseReplayAllowedOriginsForUpdate(
      row.replayAllowedOrigins,
    );
    const currentSet = new Set(currentOrigins);
    const addedOrigins = originsToAdd.filter((origin) => {
      if (currentSet.has(origin)) return false;
      currentSet.add(origin);
      return true;
    });
    if (addedOrigins.length === 0) {
      return {
        id: row.id,
        publicKeyPrefix: row.publicKeyPrefix,
        replayAllowedOrigins: currentOrigins,
        addedOrigins,
        changed: false,
      };
    }

    const nextOrigins = [...currentOrigins, ...addedOrigins];
    const [updated] = await tx
      .update(schema.analyticsPublicKeys)
      .set({ replayAllowedOrigins: JSON.stringify(nextOrigins) })
      .where(where)
      .returning({
        id: schema.analyticsPublicKeys.id,
        publicKeyPrefix: schema.analyticsPublicKeys.publicKeyPrefix,
        replayAllowedOrigins: schema.analyticsPublicKeys.replayAllowedOrigins,
      });
    if (!updated) return null;

    return {
      id: updated.id,
      publicKeyPrefix: updated.publicKeyPrefix,
      replayAllowedOrigins: parseReplayAllowedOriginsForUpdate(
        updated.replayAllowedOrigins,
      ),
      addedOrigins,
      changed: true,
    };
  });
}

const LAST_USED_AT_REFRESH_MS = 60_000;

export async function touchPublicKeyLastUsedAt(
  keyId: string,
  receivedAt: string,
): Promise<void> {
  const parsed = Date.parse(receivedAt);
  if (!Number.isFinite(parsed)) {
    console.warn(
      "[first-party-analytics] Skipping last-used stamp: unparseable receivedAt",
      receivedAt,
    );
    return;
  }
  const staleBefore = new Date(parsed - LAST_USED_AT_REFRESH_MS).toISOString();
  try {
    const db = getDb();
    await db
      .update(schema.analyticsPublicKeys)
      .set({ lastUsedAt: receivedAt })
      .where(
        and(
          eq(schema.analyticsPublicKeys.id, keyId),
          or(
            isNull(schema.analyticsPublicKeys.lastUsedAt),
            lt(schema.analyticsPublicKeys.lastUsedAt, staleBefore),
          ),
        ),
      );
  } catch (error) {
    console.warn(
      "[first-party-analytics] Failed to refresh key last-used stamp:",
      error,
    );
  }
}

function parseReplayAllowedOrigins(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    return value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function parseReplayAllowedOriginsForUpdate(value: unknown): string[] {
  if (typeof value !== "string") {
    throw invalidStoredReplayOriginsError();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw invalidStoredReplayOriginsError();
  }
  if (
    Array.isArray(parsed) &&
    parsed.every((origin) => typeof origin === "string")
  ) {
    return parsed;
  }
  throw invalidStoredReplayOriginsError();
}

function invalidStoredReplayOriginsError() {
  return Object.assign(
    new Error("Stored replay origins cannot be read safely."),
    { errorCode: "invalid_origin_allowlist", statusCode: 409 },
  );
}

export async function revokeAnalyticsPublicKey(
  scope: AnalyticsScope,
  keyId: string,
): Promise<{ id: string; revokedAt: string }> {
  const db = getDb() as any;
  const where = scope.orgId
    ? and(
        eq(schema.analyticsPublicKeys.id, keyId),
        or(
          eq(schema.analyticsPublicKeys.orgId, scope.orgId),
          and(
            eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
            isNull(schema.analyticsPublicKeys.orgId),
          ),
        ),
      )
    : and(
        eq(schema.analyticsPublicKeys.id, keyId),
        eq(schema.analyticsPublicKeys.ownerEmail, scope.userEmail),
        isNull(schema.analyticsPublicKeys.orgId),
      );
  const revokedAt = nowIso();
  const updated = await db
    .update(schema.analyticsPublicKeys)
    .set({ revokedAt })
    .where(where)
    .returning();
  if (!updated.length) {
    throw new Error("Analytics public key not found");
  }
  return { id: keyId, revokedAt };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

export function normalizeAnalyticsTimestamp(
  value: unknown,
  receivedAt = nowIso(),
): string {
  const fallback = (() => {
    const date = new Date(receivedAt);
    return Number.isNaN(date.getTime()) ? nowIso() : date.toISOString();
  })();
  const fallbackTime = new Date(fallback).getTime();
  const earliestAllowedTime = fallbackTime - MAX_ANALYTICS_TIMESTAMP_AGE_MS;
  const normalize = (date: Date) => {
    if (Number.isNaN(date.getTime())) return fallback;
    return date.getTime() > fallbackTime || date.getTime() < earliestAllowedTime
      ? fallback
      : date.toISOString();
  };

  if (value instanceof Date) return normalize(value);
  if (typeof value === "number") {
    const d = new Date(value);
    return normalize(d);
  }
  if (typeof value === "string" && value.trim()) {
    const d = new Date(value);
    return normalize(d);
  }
  return fallback;
}

function eventDateFromTimestamp(timestamp: string): string {
  return timestamp.slice(0, 10);
}

function urlParts(url: string | null): {
  url: string | null;
  path: string | null;
  hostname: string | null;
} {
  if (!url) return { url: null, path: null, hostname: null };
  try {
    const parsed = new URL(url, "https://placeholder.agent-native.local");
    const relative = !/^https?:\/\//i.test(url);
    return {
      url: relative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : url,
      path: parsed.pathname,
      hostname: relative ? null : parsed.hostname,
    };
  } catch {
    return { url, path: null, hostname: null };
  }
}

export function resolveAnalyticsEventDimensions({
  properties,
  context,
  hostname,
}: {
  properties: Record<string, unknown>;
  context: Record<string, unknown>;
  hostname: string | null;
}): { app: string | null; template: string | null } {
  const app = boundedDimension(
    asString(properties.app_name) ||
      asString(properties.app) ||
      asString((properties as any).agent_native_app) ||
      asString((properties as any).agentNativeApp) ||
      asString((context as any).app) ||
      asString((context as any).agent_native_app) ||
      asString((context as any).agentNativeApp) ||
      (hostname ? hostname.split(".")[0] : null),
  );
  const template =
    boundedDimension(
      asString(properties.template_name) ||
        asString(properties.template) ||
        asString((properties as any).templateId) ||
        asString((properties as any).agent_native_template) ||
        asString((properties as any).agentNativeTemplate) ||
        asString((context as any).template) ||
        asString((context as any).templateId) ||
        asString((context as any).agent_native_template) ||
        asString((context as any).agentNativeTemplate),
    ) || app;
  return { app, template };
}

function boundedDimension(value: string | null): string | null {
  return value && boundedText(value, MAX_APP_LENGTH);
}

export function isMarketingWebsiteSessionEvent({
  eventName,
  hostname,
  app,
  template,
}: {
  eventName: string;
  hostname: string | null;
  app: string | null;
  template: string | null;
}): boolean {
  if (eventName !== "session status" && eventName !== "session_status") {
    return false;
  }
  const normalizedHostname = hostname?.trim().toLowerCase().replace(/\.$/, "");
  if (
    normalizedHostname === "agent-native.com" ||
    normalizedHostname === "www.agent-native.com"
  ) {
    return true;
  }
  const normalizedApp = app?.trim().toLowerCase();
  const normalizedTemplate = template?.trim().toLowerCase();
  return (
    !normalizedHostname &&
    (normalizedApp === "www" || normalizedTemplate === "www")
  );
}

export function parseAnalyticsTrackPayload(
  raw: unknown,
  headerKey?: string | null,
): {
  publicKey: string;
  events: IncomingAnalyticsEvent[];
} {
  const body = asRecord(parseIngestBody(raw));
  const publicKey =
    asString(headerKey) ||
    asString((body as any).publicKey) ||
    asString((body as any).writeKey) ||
    asString((body as any).apiKey);
  if (!publicKey) {
    throw requestError("Missing publicKey", 400);
  }

  const rawEvents = Array.isArray((body as any).events)
    ? (body as any).events
    : [body];
  if (rawEvents.length === 0) {
    throw requestError("No events provided", 400);
  }
  if (rawEvents.length > MAX_EVENTS_PER_REQUEST) {
    throw requestError(
      `At most ${MAX_EVENTS_PER_REQUEST} events are accepted`,
      400,
    );
  }

  const events = rawEvents.map((rawEvent: unknown) => {
    const obj = asRecord(rawEvent);
    const eventName =
      asString((obj as any).event) || asString((obj as any).name);
    if (!eventName) {
      throw requestError("Each event requires an event name", 400);
    }
    return {
      event: eventName,
      properties: asRecord((obj as any).properties),
      context: asRecord((obj as any).context),
      userId: asString((obj as any).userId),
      anonymousId: asString((obj as any).anonymousId),
      sessionId: asString((obj as any).sessionId),
      timestamp: (obj as any).timestamp,
    };
  });

  return { publicKey, events };
}

export interface RecordAnalyticsEventsResult {
  accepted: number;
  /**
   * Test-identity events kept out of analytics tables. Their `$exception`
   * events still reach error issues, flagged as test-identity occurrences.
   */
  suppressedTestIdentity: number;
  keyId: string;
}

const IDENTITY_EMAIL_FIELDS = [
  "user_email",
  "userEmail",
  "email",
  "test_identity_email",
] as const;

// Senders drop most test-identity events, but a browser only knows the
// built-in rule, so ingest re-checks every identity an event carries, its
// context included, with the deployment's configured identities. Only an
// identity counts: anyone holding the public write key can set a
// `test_identity` flag on a real user's event to hide it and its alerts.
function isTestIdentityEvent(
  userId: string | null,
  properties: Record<string, unknown>,
  context: Record<string, unknown>,
): boolean {
  return [
    userId,
    ...IDENTITY_EMAIL_FIELDS.flatMap((field) => [
      properties[field],
      context[field],
    ]),
    asRecord(context.traits).email,
  ].some(isTestIdentity);
}

export async function recordAnalyticsEvents(
  publicKey: string,
  events: IncomingAnalyticsEvent[],
): Promise<RecordAnalyticsEventsResult> {
  const db = getDb() as any;
  // guard:allow-unscoped -- public ingestion must resolve the owning tenant from the submitted write key before it can scope inserts.
  const [key] = await db
    .select()
    .from(schema.analyticsPublicKeys)
    .where(
      and(
        eq(schema.analyticsPublicKeys.publicKey, publicKey),
        isNull(schema.analyticsPublicKeys.revokedAt),
      ),
    )
    .limit(1);
  if (!key) {
    throw requestError("Invalid analytics public key", 401);
  }

  const receivedAt = nowIso();
  const exceptionSources: Array<{
    properties: Record<string, unknown>;
    derived: DerivedExceptionFields;
  }> = [];
  let suppressedTestIdentity = 0;
  const rows = events.flatMap((event) => {
    const properties = scrubEventUrlFields(event.properties ?? {});
    const context = scrubEventUrlFields(event.context ?? {});
    const url =
      asString(properties.url) ||
      asString((context as any).url) ||
      asString((properties as any).href);
    const parts = urlParts(url);
    const hostname =
      parts.hostname ||
      asString(properties.hostname) ||
      asString((context as any).hostname);
    const { app, template } = resolveAnalyticsEventDimensions({
      properties,
      context,
      hostname,
    });
    const reportedSignedIn =
      asString((properties as any).signed_in) ||
      asString((properties as any).signedIn) ||
      asString((context as any).signed_in) ||
      asString((context as any).signedIn);
    const userId =
      event.userId ??
      asString((properties as any).user_id) ??
      asString((properties as any).userId);
    const anonymousId =
      event.anonymousId ??
      asString((properties as any).anonymousId) ??
      asString((properties as any).distinctId);
    const rawUserKey = userId || anonymousId;
    const userKey =
      rawUserKey && boundedIdentity(rawUserKey, MAX_USER_KEY_LENGTH);
    const timestamp = normalizeAnalyticsTimestamp(event.timestamp, receivedAt);
    const sessionId =
      event.sessionId ??
      asString((properties as any).session_id) ??
      asString((properties as any).sessionId);
    const signedIn = isMarketingWebsiteSessionEvent({
      eventName: event.event,
      hostname,
      app,
      template,
    })
      ? "false"
      : reportedSignedIn;
    const testIdentity = isTestIdentityEvent(userId, properties, context);

    if (event.event === EXCEPTION_EVENT_NAME) {
      exceptionSources.push({
        properties,
        derived: {
          app,
          template,
          url: parts.url,
          userId: userId && boundedIdentity(userId, MAX_USER_KEY_LENGTH),
          anonymousId,
          userKey,
          sessionId,
          timestamp,
          testIdentity,
        },
      });
    }
    if (testIdentity) {
      suppressedTestIdentity += 1;
      return [];
    }

    const path = parts.path ?? asString(properties.path);
    return {
      id: id("evt"),
      publicKeyId: key.id,
      eventName: boundedText(event.event, MAX_EVENT_NAME_LENGTH),
      userId,
      anonymousId,
      userKey,
      sessionId,
      timestamp,
      eventDate: eventDateFromTimestamp(timestamp),
      receivedAt,
      url: parts.url,
      path: path && boundedText(path, MAX_PATH_LENGTH),
      hostname,
      referrer:
        asString(properties.referrer) || asString((context as any).referrer),
      app,
      template,
      signedIn,
      properties: JSON.stringify(properties),
      context: JSON.stringify(context),
      ownerEmail: key.ownerEmail,
      orgId: key.orgId ?? null,
    };
  });

  let persistenceError: unknown = null;
  if (rows.length) {
    try {
      const backend = await getFirstPartyAnalyticsBackend({
        userEmail: key.ownerEmail,
        orgId: key.orgId ?? null,
      });
      if (backend.sink === "dual") {
        try {
          await runWithRequestContext(
            {
              userEmail: key.ownerEmail,
              orgId: key.orgId ?? undefined,
            },
            () => insertFirstPartyAnalyticsRows(rows, backend.table),
          );
        } catch (error) {
          console.error(
            "[first-party-analytics] BigQuery dual-write failed; retaining Postgres event:",
            error,
          );
        }
      }
      if (backend.sink === "bigquery") {
        await persistBigQueryRowsWithMigrationFallback(
          db,
          rows,
          backend.table,
          { userEmail: key.ownerEmail, orgId: key.orgId ?? null },
          receivedAt,
        );
      } else {
        await db.transaction(async (tx: any) => {
          if (backend.sink === "postgres" || backend.sink === "dual") {
            await reserveFirstPartyPostgresEventVolume(
              tx,
              {
                ownerEmail: key.ownerEmail,
                orgId: key.orgId ?? null,
                receivedAt,
              },
              rows.length,
            );
          }
          await tx.insert(schema.analyticsEvents).values(rows);
          await upsertFirstPartyAnalyticsRollups(rows, tx);
          await recordSessionEventIndex(tx, rows, receivedAt);
          await recordSessionPerformance(tx, rows, receivedAt);
          await recordOutputOutcomes(tx, rows, receivedAt);
        });
      }
    } catch (error) {
      persistenceError = error;
      await recordLostOutputBatch(db, rows, receivedAt);
    }
  }
  if (rows.length && !persistenceError) {
    await recordEventCatalog(rows);
    await recordRoutePerformance(rows, receivedAt);
  }
  if (rows.length) {
    await touchPublicKeyLastUsedAt(key.id, receivedAt);
  }

  if (exceptionSources.length) {
    try {
      await ingestAnalyticsExceptionEvents(
        {
          ownerEmail: key.ownerEmail,
          orgId: key.orgId ?? null,
          publicKeyId: key.id,
        },
        exceptionSources,
      );
    } catch (error) {
      // The raw `$exception` rows above are already stored, but none of these
      // reached `error_issues`: count them and log at error level.
      recordErrorIngestFailure(exceptionSources.length, error);
    }
  }

  if (persistenceError) throw persistenceError;

  return { accepted: rows.length, suppressedTestIdentity, keyId: key.id };
}

function validateFirstPartyAnalyticsSqlShape(sql: string): AgentSqlQuery {
  let tokens: ReturnType<typeof lexAgentSql>;
  try {
    tokens = lexAgentSql(sql, { dialect: "postgres" });
    assertNoSessionRecordingFilterTables(sql);
  } catch (error) {
    if (error instanceof FirstPartyAnalyticsValidationError) throw error;
    if (!(error instanceof AgentSqlSyntaxError)) throw error;
    throw new FirstPartyAnalyticsValidationError(
      "invalid_query",
      error.message || "First-party Analytics query validation failed",
    );
  }
  if (
    tokens[0]?.kind !== "word" ||
    !["select", "with"].includes(tokens[0].value)
  ) {
    throw new FirstPartyAnalyticsValidationError(
      "invalid_shape",
      "First-party analytics queries must start with SELECT or WITH",
    );
  }
  if (tokens.some((token) => token.text === ";")) {
    throw new FirstPartyAnalyticsValidationError(
      "invalid_shape",
      "Only a single SELECT statement is allowed",
    );
  }
  const mutations = new Set([
    "insert",
    "update",
    "delete",
    "drop",
    "alter",
    "truncate",
    "create",
    "replace",
    "grant",
    "revoke",
    "into",
  ]);
  if (
    tokens.some((token) => token.kind === "word" && mutations.has(token.value))
  ) {
    throw new FirstPartyAnalyticsValidationError(
      "invalid_shape",
      "Only read-only SELECT queries are allowed",
    );
  }
  if (tokens.some((token) => token.kind === "parameter")) {
    throw new FirstPartyAnalyticsValidationError(
      "invalid_shape",
      "Bind placeholders are not supported in dashboard SQL",
    );
  }
  if (tokens.some((token) => token.kind === "word" && token.value === "only")) {
    throw new FirstPartyAnalyticsValidationError(
      "invalid_shape",
      "ONLY-qualified table sources are not supported in first-party analytics queries",
    );
  }
  if (
    tokens.some(
      (token) =>
        ["word", "quoted-identifier"].includes(token.kind) &&
        token.value.toLowerCase() === "session_replay_chunks",
    )
  ) {
    throw new FirstPartyAnalyticsValidationError(
      "disallowed_source",
      "First-party analytics queries cannot read session replay chunks",
    );
  }
  let query: AgentSqlQuery;
  try {
    query = readAgentSqlQuery(sql, { dialect: "postgres" });
  } catch (error) {
    if (!(error instanceof AgentSqlSyntaxError)) throw error;
    throw new FirstPartyAnalyticsValidationError(
      "invalid_query",
      error.message || "First-party Analytics query validation failed",
    );
  }
  for (const cte of query.ctes) {
    if (FIRST_PARTY_QUERY_TABLES.has(cte.name.toLowerCase())) {
      throw new FirstPartyAnalyticsValidationError(
        "disallowed_source",
        `First-party analytics queries can only read ${FIRST_PARTY_QUERY_TABLE_LIST} (found CTE ${cte.name})`,
      );
    }
  }
  let usesAllowedTable = false;
  for (const source of query.sources) {
    if (source.commaSeparated) {
      throw new FirstPartyAnalyticsValidationError(
        "invalid_shape",
        "Comma-separated table sources are not supported in first-party analytics queries; use an explicit JOIN",
      );
    }
    if (source.cte) continue;
    const ref = [...source.qualifiers, source.name].join(".");
    if (
      source.qualifiers.length === 0 &&
      FIRST_PARTY_QUERY_TABLES.has(source.name)
    ) {
      if (source.quoted) {
        throw new FirstPartyAnalyticsValidationError(
          "invalid_shape",
          "Quoted table identifiers are not supported in first-party analytics queries",
        );
      }
      usesAllowedTable = true;
      continue;
    }
    throw new FirstPartyAnalyticsValidationError(
      "disallowed_source",
      `First-party analytics queries can only read ${FIRST_PARTY_QUERY_TABLE_LIST} (found ${ref})`,
    );
  }
  if (!usesAllowedTable) {
    throw new FirstPartyAnalyticsValidationError(
      "disallowed_source",
      `Query must read from ${FIRST_PARTY_QUERY_TABLE_LIST}`,
    );
  }
  return query;
}

export function validateFirstPartyAnalyticsSql(sql: string): void {
  try {
    validateAnalyticsSqlFunctions(validateFirstPartyAnalyticsSqlShape(sql));
  } catch (error) {
    if (error instanceof FirstPartyAnalyticsValidationError) throw error;
    throw new FirstPartyAnalyticsValidationError(
      "invalid_query",
      error instanceof Error
        ? error.message
        : "First-party Analytics query validation failed",
    );
  }
}

// The identity column each source can be filtered on. Daily event rollups
// carry no identity, so ingest keeps test identities out of them instead.
const TEST_IDENTITY_COLUMNS: Record<string, string> = {
  analytics_events: "user_id",
  analytics_user_days: "user_key",
  session_recordings: "user_id",
};

/** Tenant keys a scope may read in the tenant-keyed tables. */
function scopeTenantKeys(scope: AnalyticsScope): string[] {
  if (scope.orgId) {
    return [
      `org:${scope.orgId}`,
      ...(scope.credentialScope === "org" ? [] : [`user:${scope.userEmail}`]),
    ];
  }
  return scope.credentialScope === "org" ? [] : [`user:${scope.userEmail}`];
}

const TRAFFIC_COLUMNS: Partial<
  Record<string, Parameters<typeof trafficEnvironmentCondition>[1]>
> = {
  analytics_events: ANALYTICS_EVENT_TRAFFIC_COLUMNS,
  session_recordings: SESSION_RECORDING_TRAFFIC_COLUMNS,
};

const ROLLUP_TENANT_KEY_SQL =
  "CASE WHEN org_id IS NOT NULL AND org_id <> '' THEN 'org:' || org_id ELSE 'user:' || owner_email END";

/**
 * Rollups have no host, so a traffic filter rebuilds them from raw events in
 * the rollup's shape. The events stay in their own subquery: BigQuery adds its
 * deduplication to `SELECT * FROM <raw> WHERE ...`, ahead of this aggregate.
 */
function rollupFromEvents(tableName: string, eventsSql: string): string {
  if (tableName === "analytics_user_days") {
    // raw-sql-ok: reads the scoped events subquery, tenant values bound // guard:allow-unbounded-read — that subquery bounds it
    return `(SELECT MIN(id) AS id, tenant_key, MIN(owner_email) AS owner_email, MIN(org_id) AS org_id, event_date, user_key FROM (SELECT id, ${ROLLUP_TENANT_KEY_SQL} AS tenant_key, owner_email, org_id, event_date, COALESCE(NULLIF(user_key, ''), NULLIF(user_id, ''), NULLIF(anonymous_id, '')) AS user_key FROM ${eventsSql} AS traffic_events) AS traffic_user_days WHERE user_key IS NOT NULL GROUP BY tenant_key, event_date, user_key)`;
  }
  // raw-sql-ok: reads the scoped events subquery, tenant values bound // guard:allow-unbounded-read — that subquery bounds it
  return `(SELECT MIN(id) AS id, tenant_key, MIN(owner_email) AS owner_email, MIN(org_id) AS org_id, event_date, event_name, app, template, COUNT(*) AS event_count FROM (SELECT id, ${ROLLUP_TENANT_KEY_SQL} AS tenant_key, owner_email, org_id, event_date, event_name, COALESCE(app, '') AS app, COALESCE(template, '') AS template FROM ${eventsSql} AS traffic_events) AS traffic_rollup GROUP BY tenant_key, event_date, event_name, app, template)`;
}

const SCOPED_ANALYTICS_EVENTS_CTE = "agent_native_scoped_analytics_events";
const SCOPED_ANALYTICS_EVENT_SOURCE_CTE_PREFIX =
  "agent_native_scoped_analytics_event_source_";

const EVENT_DATE_START = /^event_date\s+(?:=|>=?|between)\s/i;

function startsEventDates(predicate: string): boolean {
  return EVENT_DATE_START.test(predicate);
}

function scopedTableSource(
  tableName: string,
  scope: AnalyticsScope,
  today: string,
  parameterOffset: number,
  includeTestIdentities: boolean,
  eventPushdownPredicates: string[] = [],
  scopedEventsSingleScan = false,
  scopedEventsProjection?: FirstPartyAnalyticsEventSourceProjection,
  trafficEnvironment?: TrafficEnvironment,
): {
  sql: string;
  args: Array<string | null>;
} {
  const identityColumn = TEST_IDENTITY_COLUMNS[tableName];
  const testIdentityFilter =
    identityColumn && !includeTestIdentities
      ? ` AND NOT ${testIdentitySql(identityColumn)}`
      : "";
  const trafficColumns = TRAFFIC_COLUMNS[tableName];
  const rowFilter =
    testIdentityFilter +
    (trafficEnvironment && trafficColumns
      ? ` AND ${trafficConditionText(trafficEnvironmentCondition(trafficEnvironment, trafficColumns))}`
      : "");
  const eventPushdownFilter =
    tableName === "analytics_events" && eventPushdownPredicates.length > 0
      ? ` AND (${eventPushdownPredicates.map((predicate) => `(${predicate})`).join(" OR ")})`
      : "";
  if (FIRST_PARTY_CONTENT_TABLES.has(tableName)) {
    const tenantKeys = scopeTenantKeys(scope);
    if (tenantKeys.length === 0) {
      return { sql: `(SELECT * FROM ${tableName} WHERE 1 = 0)`, args: [] };
    }
    const branches = tenantKeys.map(
      (_, index) =>
        `SELECT * FROM ${tableName} WHERE tenant_key = $${parameterOffset + index + 1}`,
    );
    return {
      sql: `(${branches.join(" UNION ALL ")})`,
      args: tenantKeys,
    };
  }
  if (FIRST_PARTY_ROLLUP_TABLES.has(tableName)) {
    if (trafficEnvironment) {
      // Rebuilt from raw events, a rollup with no start date would read every
      // event the tenant ever sent on each uncached refresh. An end date or an
      // event_name filter alone still reaches back to the first event.
      if (!eventPushdownPredicates.some(startsEventDates)) {
        throw new FirstPartyAnalyticsValidationError(
          "invalid_shape",
          `Reading ${trafficEnvironment} traffic from ${tableName} rebuilds it from raw events, so the query needs a start date on ${tableName} (event_date >=, = or BETWEEN) in the same query level. Add one, or read all traffic.`,
        );
      }
      const events = scopedTableSource(
        "analytics_events",
        scope,
        today,
        parameterOffset,
        includeTestIdentities,
        [
          eventPushdownPredicates
            .map((predicate) => `(${predicate})`)
            .join(" AND "),
        ],
        false,
        undefined,
        trafficEnvironment,
      );
      return {
        sql: rollupFromEvents(tableName, events.sql),
        args: events.args,
      };
    }
    const tenantKeys = scopeTenantKeys(scope);
    if (tenantKeys.length === 0) {
      return {
        sql: `(SELECT * FROM ${tableName} WHERE 1 = 0)`,
        args: [],
      };
    }
    const branches = tenantKeys.map((_, index) => {
      const tenantKeyParameter = parameterOffset + index * 2 + 1;
      return `SELECT * FROM ${tableName} WHERE tenant_key = $${tenantKeyParameter} AND event_date <= $${tenantKeyParameter + 1}${testIdentityFilter}`;
    });
    return {
      sql: `(${branches.join(" UNION ALL ")})`,
      args: tenantKeys.flatMap((tenantKey) => [tenantKey, today]),
    };
  }

  if (tableName === "session_recordings") {
    return scopedSessionRecordingSource(
      scope,
      today,
      parameterOffset,
      rowFilter,
    );
  }

  const eventSelection =
    tableName !== "analytics_events"
      ? "*"
      : scopedEventsProjection === "onboarding_journey"
        ? ONBOARDING_JOURNEY_EVENT_SOURCE_COLUMNS.join(", ")
        : scopedEventsProjection === "onboarding_journey_response_identity"
          ? ONBOARDING_JOURNEY_RESPONSE_IDENTITY_SOURCE_COLUMNS.join(", ")
          : "*";
  const select = `SELECT ${eventSelection}`;
  const ownerEmail = scope.userEmail.trim().toLowerCase();
  if (scope.orgId) {
    const orgParameter = parameterOffset + 1;
    if (scope.credentialScope === "org") {
      // raw-sql-ok: fixed table and condition text; tenant values stay bound
      return {
        sql: `(${select} FROM ${tableName} WHERE org_id = $${orgParameter} AND ${freshnessClause(tableName, orgParameter + 1)}${eventPushdownFilter}${rowFilter})`,
        args: [scope.orgId, today],
      };
    }
    const ownerParameter = parameterOffset + 3;
    if (tableName === "analytics_events" && scopedEventsSingleScan) {
      // raw-sql-ok: fixed table and condition text; tenant values stay bound
      return {
        sql: `(${select} FROM ${tableName} WHERE (org_id = $${orgParameter} OR (org_id IS NULL AND owner_email = $${ownerParameter})) AND ${freshnessClause(tableName, orgParameter + 1)}${eventPushdownFilter}${rowFilter})`,
        args: [scope.orgId, today, ownerEmail],
      };
    }
    // raw-sql-ok: fixed table and condition text; tenant values stay bound
    return {
      sql: `(${select} FROM ${tableName} WHERE org_id = $${orgParameter} AND ${freshnessClause(tableName, orgParameter + 1)}${eventPushdownFilter}${rowFilter} UNION ALL ${select} FROM ${tableName} WHERE org_id IS NULL AND owner_email = $${ownerParameter} AND ${freshnessClause(tableName, ownerParameter + 1)}${eventPushdownFilter}${rowFilter})`,
      args: [scope.orgId, today, ownerEmail, today],
    };
  }
  if (scope.credentialScope === "org") {
    return { sql: `(SELECT * FROM ${tableName} WHERE 1 = 0)`, args: [] };
  }
  // raw-sql-ok: fixed table and condition text; tenant values stay bound
  return {
    sql: `(${select} FROM ${tableName} WHERE org_id IS NULL AND owner_email = $${parameterOffset + 1} AND ${freshnessClause(tableName, parameterOffset + 2)}${eventPushdownFilter}${rowFilter})`,
    args: [ownerEmail, today],
  };
}

const pgDialect = new PgDialect();

/**
 * Tables the injected session-recording filter reads by bare name. A CTE with
 * one of these names would stand in for the real table inside the filter, so
 * SQL that reads recordings may not name them at all.
 */
export const SESSION_RECORDING_FILTER_TABLES: ReadonlySet<string> = new Set([
  getTableName(schema.sessionRecordingShares),
]);

function assertNoSessionRecordingFilterTables(sql: string): void {
  // The core lexer resolves quoted and unquoted names as Postgres does, and
  // refuses spellings it cannot read, such as U& escapes.
  for (const token of lexAgentSql(sql, { dialect: "postgres" })) {
    if (
      (token.kind === "word" || token.kind === "quoted-identifier") &&
      SESSION_RECORDING_FILTER_TABLES.has(token.value)
    ) {
      throw new FirstPartyAnalyticsValidationError(
        "disallowed_source",
        `First-party analytics queries cannot reference ${token.value}`,
      );
    }
  }
}

/**
 * Recordings are shareable resources, so agent SQL reads them through the
 * same rule as the app: the caller's own recordings, plus recordings in their
 * active org that are org-visible or shared with them or with that org. An
 * org credential additionally keeps the read on the organization's rows.
 */
function scopedSessionRecordingSource(
  scope: AnalyticsScope,
  today: string,
  parameterOffset: number,
  testIdentityFilter: string,
): { sql: string; args: Array<string | null> } {
  if (scope.credentialScope === "org" && !scope.orgId) {
    return { sql: "(SELECT * FROM session_recordings WHERE 1 = 0)", args: [] };
  }
  const access = pgDialect.sqlToQuery(
    accessFilter(schema.sessionRecordings, schema.sessionRecordingShares, {
      userEmail: scope.userEmail,
      orgId: scope.orgId ?? undefined,
    }),
  );
  const args: Array<string | null> = access.params.map((value) => {
    if (typeof value !== "string") {
      throw new Error("Session recording access filter has a non-text value");
    }
    return value;
  });
  // Re-emit the compiled filter token by token: binds move past the
  // parameters already used, and layout whitespace collapses to one space,
  // so the filter stays on one line even where the rewrite lands inside a
  // `--` comment.
  let accessSql = "";
  let previousEnd: number | null = null;
  for (const token of lexAgentSql(access.sql, { dialect: "postgres" })) {
    if (previousEnd !== null && token.start > previousEnd) accessSql += " ";
    previousEnd = token.end;
    if (token.kind !== "parameter") {
      accessSql += token.text;
      continue;
    }
    const index = Number(token.text.slice(1));
    if (!token.text.startsWith("$") || !Number.isInteger(index)) {
      throw new Error("Session recording access filter has an unexpected bind");
    }
    accessSql += `$${parameterOffset + index}`;
  }

  const conditions = [`(${accessSql})`];
  if (scope.credentialScope === "org") {
    args.push(scope.orgId);
    conditions.push(`org_id = $${parameterOffset + args.length}`);
  }
  args.push(today);
  conditions.push(
    freshnessClause("session_recordings", parameterOffset + args.length),
  );
  return {
    sql: `(SELECT * FROM session_recordings WHERE ${conditions.join(" AND ")}${testIdentityFilter})`,
    args,
  };
}

function freshnessClause(tableName: string, parameter: number): string {
  if (tableName === "analytics_events") {
    return `(COALESCE(NULLIF(event_date, ''), substr(timestamp, 1, 10)) <= $${parameter})`;
  }
  return `(substr(started_at, 1, 10) <= $${parameter})`;
}

/**
 * Dashboard SQL is stored and interpolated outside the server, so it can only
 * carry the built-in matcher (`testIdentityEmailSql`). Widen each one to this
 * deployment's configured identities, so a stored panel excludes the same
 * people as every other query.
 */
function withConfiguredTestIdentities(sql: string): string {
  const marker = "an_test_identity_column";
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const render of [
    testIdentityEmailSql,
    legacyStoredTestIdentityEmailSql,
  ]) {
    const [head = "", ...rest] = render(marker).split(marker);
    const builtIn = new RegExp(
      `${escape(head)}([A-Za-z_][\\w.]*)${rest.map(escape).join("\\1")}`,
      "g",
    );
    sql = sql.replace(builtIn, (_match, column: string) =>
      testIdentitySql(column),
    );
  }
  return sql;
}

export function scopedAnalyticsSql(
  sql: string,
  scope: AnalyticsScope,
  today = todayIsoDate(),
  {
    includeTestIdentities = false,
    scopedEventsNotMaterialized = false,
    scopedEventsSingleScan = false,
    scopedEventsProjection,
    scopedEventsSourceProjections,
    trafficEnvironment,
  }: {
    includeTestIdentities?: boolean;
    scopedEventsNotMaterialized?: boolean;
    scopedEventsSingleScan?: boolean;
    scopedEventsProjection?: FirstPartyAnalyticsEventsProjection;
    scopedEventsSourceProjections?: Record<
      string,
      FirstPartyAnalyticsEventSourceProjection
    >;
    trafficEnvironment?: TrafficEnvironment | undefined;
  } = {},
): { sql: string; args: Array<string | null> } {
  const args: Array<string | null> = [];
  const configuredSql = withConfiguredTestIdentities(sql);
  const query = validateFirstPartyAnalyticsSqlShape(configuredSql);
  const hasRawEvents = query.sources.some(
    (source) => !source.cte && source.name === "analytics_events",
  );
  if (
    hasRawEvents &&
    query.ctes.some(
      (cte) => cte.name.toLowerCase() === SCOPED_ANALYTICS_EVENTS_CTE,
    )
  ) {
    throw new Error("Query uses a reserved first-party analytics CTE name");
  }
  const rawEventSources = query.sources.filter(
    (source) => !source.cte && source.name === "analytics_events",
  );
  const sourcePredicates = rawEventSources.map((source) =>
    firstPartyEventPushdownPredicates(configuredSql, source.start, {
      allowDirectSource: true,
    }),
  );
  const sourceSpecificEventCtes = new Map<
    number,
    { name: string; sql: string }
  >();
  const sourceSpecificCteDefinitions: string[] = [];
  if (scopedEventsSourceProjections && rawEventSources.length > 0) {
    if (
      query.ctes.some((cte) =>
        cte.name
          .toLowerCase()
          .startsWith(SCOPED_ANALYTICS_EVENT_SOURCE_CTE_PREFIX),
      )
    ) {
      throw new Error("Query uses a reserved first-party analytics CTE name");
    }
    rawEventSources.forEach((source, index) => {
      const sourceKey = (source.alias?.name ?? source.name).toLowerCase();
      const projection = scopedEventsSourceProjections[sourceKey];
      if (!projection) {
        throw new Error(
          "Every raw analytics event source needs an explicit projection",
        );
      }
      const scopedSource = scopedTableSource(
        "analytics_events",
        scope,
        today,
        args.length,
        includeTestIdentities,
        sourcePredicates[index] ?? [],
        scopedEventsSingleScan,
        projection,
        trafficEnvironment,
      );
      args.push(...scopedSource.args);
      const name = `${SCOPED_ANALYTICS_EVENT_SOURCE_CTE_PREFIX}${index}`;
      sourceSpecificEventCtes.set(source.start, {
        name,
        sql: scopedSource.sql,
      });
      sourceSpecificCteDefinitions.push(
        `${name} AS ${scopedEventsNotMaterialized ? "NOT MATERIALIZED " : ""}${scopedSource.sql}`,
      );
    });
  }
  const eventPushdownPredicates =
    sourcePredicates.length > 0 &&
    sourcePredicates.every((predicates) => predicates.length > 0)
      ? sourcePredicates.map(
          (predicates) =>
            `(${predicates.map((predicate) => `(${predicate})`).join(" AND ")})`,
        )
      : [];
  const scopedEvents =
    hasRawEvents && !scopedEventsSourceProjections
      ? scopedTableSource(
          "analytics_events",
          scope,
          today,
          args.length,
          includeTestIdentities,
          eventPushdownPredicates,
          scopedEventsSingleScan,
          scopedEventsProjection,
          trafficEnvironment,
        )
      : null;
  if (scopedEvents) args.push(...scopedEvents.args);
  // raw-sql-ok: each source is a scoped subquery whose tenant values stay bound
  const rewritten = rewriteAgentSqlQuerySources(query, (source) => {
    if (source.cte) return configuredSql.slice(source.start, source.end);
    if (source.name === "analytics_events") {
      const sourceSpecific = sourceSpecificEventCtes.get(source.start);
      if (scopedEventsSourceProjections) {
        if (!sourceSpecific) {
          throw new Error(
            "Every raw analytics event source needs an explicit projection",
          );
        }
        return `${sourceSpecific.name}${source.alias ? "" : ` AS ${source.name}`}`;
      }
      return `${SCOPED_ANALYTICS_EVENTS_CTE}${source.alias ? "" : ` AS ${source.name}`}`;
    }
    // A rollup read as raw events still needs its date range, or the whole
    // event table is scanned before the query's own WHERE applies.
    const rollupPredicates =
      trafficEnvironment && FIRST_PARTY_ROLLUP_TABLES.has(source.name)
        ? firstPartyEventPushdownPredicates(configuredSql, source.start, {
            allowDirectSource: true,
          })
        : [];
    const scopedSource = scopedTableSource(
      source.name,
      scope,
      today,
      args.length,
      includeTestIdentities,
      rollupPredicates,
      false,
      undefined,
      trafficEnvironment,
    );
    args.push(...scopedSource.args);
    return scopedSource.sql + (source.alias ? "" : ` AS ${source.name}`);
  });
  if (!scopedEvents && sourceSpecificCteDefinitions.length === 0) {
    return { sql: rewritten, args };
  }

  const rewrittenQuery = readAgentSqlQuery(rewritten, { dialect: "postgres" });
  const firstToken = rewrittenQuery.tokens[0];
  if (!firstToken) throw new Error("First-party analytics query is empty");
  const withToken =
    firstToken.kind === "word" && firstToken.value === "with"
      ? firstToken
      : null;
  const recursiveToken =
    withToken &&
    rewrittenQuery.tokens[1]?.kind === "word" &&
    rewrittenQuery.tokens[1].value === "recursive"
      ? rewrittenQuery.tokens[1]
      : null;
  const prefixEnd = recursiveToken?.end ?? withToken?.end;
  const scopedCte = sourceSpecificCteDefinitions.length
    ? sourceSpecificCteDefinitions.join(", ")
    : `${SCOPED_ANALYTICS_EVENTS_CTE} AS ${scopedEventsNotMaterialized ? "NOT MATERIALIZED " : ""}${scopedEvents!.sql}`;
  const resultSql =
    prefixEnd !== undefined
      ? `${rewritten.slice(0, prefixEnd)} ${scopedCte},${rewritten.slice(prefixEnd)}`
      : `${rewritten.slice(0, firstToken.start)}WITH ${scopedCte} ${rewritten.slice(firstToken.start)}`;
  return { sql: resultSql, args };
}

function valueType(value: unknown): string {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

function inferSchema(rows: Record<string, unknown>[]): {
  name: string;
  type: string;
}[] {
  const first = rows.find((row) => row && typeof row === "object");
  if (!first) return [];
  return Object.entries(first).map(([name, value]) => ({
    name,
    type: valueType(value),
  }));
}

function firstPartyAnalyticsTableBackend(
  table: string,
  sink: FirstPartyAnalyticsSink,
): FirstPartyAnalyticsQueryBackend {
  return sink === "bigquery" && !FIRST_PARTY_SQL_STORE_ONLY_TABLES.has(table)
    ? "bigquery"
    : "postgres";
}

/** Where queries over each first-party table run for a scope's sink. */
export function firstPartyAnalyticsTableBackends(
  sink: FirstPartyAnalyticsSink,
): Record<
  (typeof FIRST_PARTY_QUERY_TABLE_NAMES)[number],
  FirstPartyAnalyticsQueryBackend
> {
  return Object.fromEntries(
    FIRST_PARTY_QUERY_TABLE_NAMES.map((table) => [
      table,
      firstPartyAnalyticsTableBackend(table, sink),
    ]),
  ) as Record<
    (typeof FIRST_PARTY_QUERY_TABLE_NAMES)[number],
    FirstPartyAnalyticsQueryBackend
  >;
}

function firstPartyAnalyticsQueryTarget(
  sql: string,
  sink: FirstPartyAnalyticsSink,
  requireBackend?: FirstPartyAnalyticsQueryBackend,
): FirstPartyAnalyticsQueryBackend {
  const sourceBackends = new Map<string, FirstPartyAnalyticsQueryBackend>();
  for (const source of readAgentSqlQuery(sql, { dialect: "postgres" })
    .sources) {
    if (source.cte) continue;
    sourceBackends.set(
      source.name,
      firstPartyAnalyticsTableBackend(source.name, sink),
    );
  }
  if (requireBackend) {
    const elsewhere = [...sourceBackends]
      .filter(([, backend]) => backend !== requireBackend)
      .map(([table]) => table);
    if (elsewhere.length > 0) {
      throw new FirstPartyAnalyticsBackendNotPostgresError(elsewhere);
    }
  }
  const backends = new Set(sourceBackends.values());
  if (backends.size > 1) {
    throw new FirstPartyAnalyticsValidationError(
      "cross_backend_join",
      "Cross-backend joins are not supported; query first-party event tables in BigQuery and session_recordings or the analytics_content_* tables in the Analytics SQL store separately.",
    );
  }
  return backends.has("bigquery") ? "bigquery" : "postgres";
}

async function withVerifiedPostgresQuery<T>(
  statement: AgentPostgresStatement,
  timeoutMs: number,
  read: (transaction: DbExec) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const exec = getDbExec();
  if (!exec.transaction) {
    throw new Error("This database does not support interactive transactions.");
  }
  const deadlineAt = Date.now() + timeoutMs;
  return raceWithAbort(
    exec.transaction(async (transaction) => {
      const checked: DbExec = {
        execute: (input: DbExecStatement) => {
          const remainingMs = deadlineAt - Date.now();
          if (remainingMs <= 0)
            throw new FirstPartyAnalyticsQueryTimeoutError();
          const query = typeof input === "string" ? { sql: input } : input;
          return transaction.execute({
            ...query,
            timeoutMs: remainingMs,
            maxAttempts: 1,
          });
        },
      };
      await checked.execute("SET TRANSACTION READ ONLY");
      await verifyAgentPostgresExpressions(
        {
          unsafe: async (sql, args) =>
            (await checked.execute({ sql, args })).rows,
        },
        statement,
      );
      return read(checked);
    }),
    signal,
  );
}

export async function validateFirstPartyAnalyticsSqlForScope(
  sql: string,
  scope: AnalyticsScope,
): Promise<void> {
  validateFirstPartyAnalyticsSqlShape(sql);
  const backend = await getFirstPartyAnalyticsBackend(scope);
  if (firstPartyAnalyticsQueryTarget(sql, backend.sink) !== "bigquery") {
    validateAnalyticsSqlFunctions(validateFirstPartyAnalyticsSqlShape(sql));
    await withVerifiedPostgresQuery(
      readAgentPostgresStatement(sql),
      FIRST_PARTY_ANALYTICS_QUERY_TIMEOUT_MS,
      async () => {},
    );
    return;
  }
  validateAnalyticsSqlFunctions(
    validateFirstPartyAnalyticsSqlShape(sql),
    "bigquery",
  );
  assertFirstPartyAnalyticsBigQuerySql(sql);
}

/**
 * The BigQuery request a first-party panel query would send, for a dry run.
 * Mirrors the BigQuery branch of `queryFirstPartyAnalyticsWithBackend` with a
 * dashboard panel's default options, including reading the events model when
 * it covers the query; `eventsSource: "raw"` keeps it on the raw table, as
 * alerts do. SQL the policy rejects comes back as `invalid`; a failure to load
 * the backend throws, since it says nothing about the query.
 */
export async function renderFirstPartyAnalyticsBigQueryEstimateSql(
  sql: string,
  scope: AnalyticsScope,
  signal?: AbortSignal,
  options: Pick<
    AnalyticsQueryOptions,
    "eventsSource" | "trafficEnvironment"
  > = {},
): Promise<
  | { target: "bigquery"; sql: string }
  | { target: "sql-store" }
  | { target: "invalid"; error: unknown }
> {
  let shaped: ReturnType<typeof validateFirstPartyAnalyticsSqlShape>;
  try {
    shaped = validateFirstPartyAnalyticsSqlShape(sql);
  } catch (error) {
    return { target: "invalid", error };
  }
  // Backend and table lookups stay outside the try blocks: their failures are
  // load errors, while everything that inspects the SQL means invalid SQL.
  const backend = await getFirstPartyAnalyticsBackend(scope, signal);
  let scoped: ReturnType<typeof scopedAnalyticsSql>;
  try {
    if (firstPartyAnalyticsQueryTarget(sql, backend.sink) !== "bigquery") {
      return { target: "sql-store" };
    }
    validateAnalyticsSqlFunctions(shaped, "bigquery");
    scoped = scopedAnalyticsSql(sql, scope, undefined, {
      trafficEnvironment: options.trafficEnvironment,
    });
  } catch (error) {
    return { target: "invalid", error };
  }
  const table = await getFirstPartyAnalyticsTable(backend.table, signal);
  let planned: ReturnType<typeof planFirstPartyEventsSource>;
  try {
    planned = planFirstPartyEventsSource(sql, backend.modelTable, {
      eventsSource: options.eventsSource,
    });
  } catch (error) {
    return { target: "invalid", error };
  }
  const { eventsSource } = await settleFirstPartyEventsSource(planned, signal);
  try {
    return {
      target: "bigquery",
      sql: renderFirstPartyAnalyticsBigQueryRequestSql(
        scoped.sql,
        scoped.args,
        table,
        eventsSource?.source === "model"
          ? { eventsModelTable: eventsSource.table }
          : {},
      ),
    };
  } catch (error) {
    return { target: "invalid", error };
  }
}

export async function queryFirstPartyAnalytics(
  sql: string,
  scope: AnalyticsScope,
  options: AnalyticsQueryOptions = {},
): Promise<AnalyticsQueryResult> {
  const { backend: _backend, ...result } =
    await queryFirstPartyAnalyticsWithBackend(sql, scope, options);
  return result;
}

export async function queryFirstPartyAnalyticsWithBackend(
  sql: string,
  scope: AnalyticsScope,
  options: AnalyticsQueryOptions = {},
): Promise<FirstPartyAnalyticsQueryResultWithBackend> {
  validateFirstPartyAnalyticsSqlShape(sql);
  const timeoutMs = options.timeoutMs ?? FIRST_PARTY_ANALYTICS_QUERY_TIMEOUT_MS;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 2_147_483_647
  ) {
    throw new Error("First-party analytics timeout must be a positive integer");
  }
  const scopeOptions = {
    includeTestIdentities: options.includeTestIdentities === true,
    scopedEventsSingleScan: options.scopedEventsSingleScan === true,
    scopedEventsProjection: options.scopedEventsProjection,
    scopedEventsSourceProjections: options.scopedEventsSourceProjections,
    trafficEnvironment: options.trafficEnvironment,
  };
  const queryClass = classifyFirstPartyAnalyticsQuery(sql);
  const startedAt = Date.now();
  const deadlineAt = Date.now() + timeoutMs;
  const timeoutController = new AbortController();
  const timeout = setTimeout(
    () => timeoutController.abort(new FirstPartyAnalyticsQueryTimeoutError()),
    timeoutMs,
  );
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutController.signal])
    : timeoutController.signal;
  const normalizeFailure = (error: unknown) => {
    if (
      timeoutController.signal.aborted ||
      isFirstPartyAnalyticsTimeoutError(error)
    ) {
      return new FirstPartyAnalyticsQueryTimeoutError();
    }
    if (options.signal?.aborted) {
      return error instanceof Error
        ? error
        : new DOMException("The operation was aborted", "AbortError");
    }
    return error;
  };
  const remainingTime = () => {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 0) throw new FirstPartyAnalyticsQueryTimeoutError();
    return remainingMs;
  };
  try {
    const backend = await raceWithAbort(
      getFirstPartyAnalyticsBackend(scope, signal),
      signal,
    );
    const queryTarget = firstPartyAnalyticsQueryTarget(
      sql,
      backend.sink,
      options.requireBackend,
    );
    if (queryTarget === "bigquery") {
      const recordBigQueryPressure = async (
        outcome: ReturnType<typeof queryOutcomeFromError> | "success",
      ) => {
        try {
          await recordFirstPartyAnalyticsQueryPressure(scope, {
            durationMs: Date.now() - startedAt,
            outcome,
            queryClass,
          });
        } catch (error) {
          console.warn(
            "[first-party-analytics] Query pressure recording failed:",
            { errorType: error instanceof Error ? error.name : "non_error" },
          );
        }
      };
      try {
        validateAnalyticsSqlFunctions(
          validateFirstPartyAnalyticsSqlShape(sql),
          "bigquery",
        );
        const table = await raceWithAbort(
          getFirstPartyAnalyticsTable(backend.table, signal),
          signal,
        );
        const scoped = scopedAnalyticsSql(sql, scope, undefined, scopeOptions);
        const renderOptions = {
          eventDateRange: options.eventDateRange,
          scopedEventsSingleScan: options.scopedEventsSingleScan === true,
          scopedEventsProjection: options.scopedEventsProjection,
          scopedEventsSourceProjections: options.scopedEventsSourceProjections,
        };
        const resumeAfter = options.resumable
          ? options.resumable.deadline
            ? AbortSignal.any([
                options.resumable.deadline,
                timeoutController.signal,
              ])
            : timeoutController.signal
          : undefined;
        const result = await raceWithAbort(
          queryFirstPartyAnalyticsInBigQuery(scoped.sql, scoped.args, table, {
            ...renderOptions,
            eventsSource: planFirstPartyEventsSource(sql, backend.modelTable, {
              ...renderOptions,
              eventsSource: options.eventsSource,
            }),
            maxBytesBilled: options.maxBytesBilled,
            timeoutMs: remainingTime(),
            signal,
            ...(resumeAfter ? { resumeAfter } : {}),
            ...(options.claimJob ? { claimJob: options.claimJob } : {}),
            ...(options.onUncachedResult
              ? { onUncachedResult: options.onUncachedResult }
              : {}),
            ...(options.trace ? { trace: options.trace } : {}),
          }),
          signal,
        );
        if (timeoutController.signal.aborted) {
          throw new FirstPartyAnalyticsQueryTimeoutError();
        }
        await recordBigQueryPressure("success");
        return { ...result, backend: "bigquery" };
      } catch (error) {
        const failure = normalizeFailure(error);
        if (
          !options.signal?.aborted &&
          !(failure instanceof OutsideAgentBigQueryRefusalError) &&
          !(failure instanceof BigQueryJobNotClaimedError)
        ) {
          await recordBigQueryPressure(queryOutcomeFromError(failure));
        }
        throw failure;
      }
    }

    validateAnalyticsSqlFunctions(validateFirstPartyAnalyticsSqlShape(sql));
    const scoped = scopedAnalyticsSql(sql, scope, undefined, {
      ...scopeOptions,
      scopedEventsNotMaterialized: true,
    });
    const wrappedSql = `SELECT * FROM (${scoped.sql}) AS first_party_analytics_query LIMIT ${MAX_QUERY_ROWS + 1}`;
    const statement = readAgentPostgresStatement(wrappedSql);
    const cacheKey = firstPartyCacheKey(wrappedSql, scoped.args, scope);
    const compute = async (
      queryTimeoutMs = remainingTime(),
      computeSignal: AbortSignal = signal,
    ): Promise<AnalyticsQueryResult> => {
      const queryStartedAt = Date.now();
      const queryDeadlineAt = queryStartedAt + queryTimeoutMs;
      const remainingQueryTime = () => {
        const remainingMs = queryDeadlineAt - Date.now();
        if (remainingMs <= 0) {
          throw new FirstPartyAnalyticsQueryTimeoutError();
        }
        return remainingMs;
      };
      const normalizeComputeFailure = (error: unknown) => {
        if (computeSignal === signal) return normalizeFailure(error);
        if (
          isFirstPartyAnalyticsTimeoutError(error) ||
          isFirstPartyAnalyticsTimeoutError(computeSignal.reason)
        ) {
          return new FirstPartyAnalyticsQueryTimeoutError();
        }
        if (computeSignal.aborted) {
          return error instanceof Error
            ? error
            : new DOMException("The operation was aborted", "AbortError");
        }
        return error;
      };
      try {
        const result = await withVerifiedPostgresQuery(
          statement,
          Math.min(queryTimeoutMs, remainingQueryTime()),
          (transaction) =>
            transaction.execute({ sql: wrappedSql, args: scoped.args }),
          computeSignal,
        );
        if (computeSignal.aborted) {
          throw computeSignal.reason instanceof Error
            ? computeSignal.reason
            : new DOMException("The operation was aborted", "AbortError");
        }
        void recordFirstPartyAnalyticsQueryPressure(scope, {
          durationMs: Date.now() - queryStartedAt,
          outcome: "success",
          queryClass,
        }).catch((error) => {
          console.warn(
            "[first-party-analytics] Query pressure recording failed:",
            { errorType: error instanceof Error ? error.name : "non_error" },
          );
        });
        const resultRows = result.rows as Record<string, unknown>[];
        const truncated = resultRows.length > MAX_QUERY_ROWS;
        const rows = truncated
          ? resultRows.slice(0, MAX_QUERY_ROWS)
          : resultRows;
        return {
          rows,
          schema: inferSchema(rows),
          cached: false,
          fetchedAt: new Date().toISOString(),
          ...(truncated ? { truncated: true } : {}),
        };
      } catch (error) {
        const failure = normalizeComputeFailure(error);
        const abandoned =
          computeSignal.aborted &&
          !isFirstPartyAnalyticsTimeoutError(computeSignal.reason) &&
          (computeSignal !== signal || !timeoutController.signal.aborted);
        if (!abandoned) {
          void recordFirstPartyAnalyticsQueryPressure(scope, {
            durationMs: Date.now() - queryStartedAt,
            outcome: queryOutcomeFromError(failure),
            queryClass,
          }).catch((recordingError) => {
            console.warn(
              "[first-party-analytics] Query pressure recording failed:",
              {
                errorType:
                  recordingError instanceof Error
                    ? recordingError.name
                    : "non_error",
              },
            );
          });
        }
        throw failure;
      }
    };
    if (!options.cache)
      return { ...(await compute()), backend: "postgres", bytesProcessed: 0 };
    await withVerifiedPostgresQuery(
      statement,
      remainingTime(),
      async () => {},
      signal,
    );
    remainingTime();
    const result = await raceWithAbort(
      withFirstPartyCache(cacheKey, wrappedSql, compute, {
        timeoutMs,
        deadlineAt,
        signal,
      }),
      signal,
    );
    return { ...result, backend: "postgres", bytesProcessed: 0 };
  } catch (error) {
    throw normalizeFailure(error);
  } finally {
    clearTimeout(timeout);
  }
}
