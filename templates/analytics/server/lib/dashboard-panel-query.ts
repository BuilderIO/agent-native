import { fail } from "@agent-native/core/action";
import type { CredentialContext } from "@agent-native/core/credentials";
import { resolveCredential } from "@agent-native/core/credentials";
import {
  getInitializedDataProgramsAppId,
  runDataProgram,
} from "@agent-native/core/data-programs";
import type { MissingKeyResponse } from "@agent-native/core/server";

import type { SqlQueryExecutionMetadata } from "../../shared/sql-query-contract";
import type { TrafficEnvironment } from "../../shared/traffic-environment.js";
import { getUserSegmentation, queryEvents } from "./amplitude";
import { runQuery } from "./bigquery";
import { runDemoPanel, serializeDemoDescriptorInput } from "./demo-source";
import { queryFirstPartyAnalytics } from "./first-party-analytics";
import { FirstPartyAnalyticsUnsupportedSqlError } from "./first-party-analytics-backend";
import { runReport } from "./google-analytics";
import { runQueryWithColumns as runPostgresQuery } from "./postgres";
import {
  runPrometheusPanel,
  serializePanelDescriptorInput,
} from "./prometheus";
import { ANALYTICS_APP_ID } from "./provider-credentials";

export const DASHBOARD_PANEL_SOURCES = [
  "bigquery",
  "ga4",
  "amplitude",
  "first-party",
  "demo",
  "prometheus",
  "program",
  "postgres",
] as const;

export type DashboardPanelSource = (typeof DASHBOARD_PANEL_SOURCES)[number];

export interface DashboardPanelQueryResult extends SqlQueryExecutionMetadata {
  rows: Record<string, unknown>[];
  schema: { name: string; type: string }[];
}

export interface UnsupportedBackendResponse {
  error: "unsupported_by_backend";
  backend: "bigquery";
  construct: string;
  message: string;
}

export function isDashboardPanelSource(
  value: unknown,
): value is DashboardPanelSource {
  return (
    typeof value === "string" &&
    DASHBOARD_PANEL_SOURCES.includes(value as DashboardPanelSource)
  );
}

export interface ProgramDescriptor {
  programId: string;
  params?: Record<string, unknown>;
}

const PROGRAM_ID_PATTERN = /^dp_[A-Za-z0-9]+$/;

export function coerceProgramDescriptor(raw: unknown): ProgramDescriptor {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) {
      throw new Error("program panel descriptor requires a 'programId' field");
    }
    if (PROGRAM_ID_PATTERN.test(trimmed)) return { programId: trimmed };
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: any) {
      throw new Error(
        `program panel sql must be a program id or a JSON object: ${err?.message ?? err}`,
      );
    }
    return coerceProgramDescriptor(parsed);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("program panel sql must be a program id or a JSON object");
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.programId !== "string" || !obj.programId.trim()) {
    throw new Error("program panel descriptor requires a 'programId' field");
  }
  const params =
    obj.params && typeof obj.params === "object" && !Array.isArray(obj.params)
      ? (obj.params as Record<string, unknown>)
      : undefined;
  return { programId: obj.programId.trim(), ...(params ? { params } : {}) };
}

export function serializeProgramDescriptorInput(raw: unknown): string {
  return JSON.stringify(coerceProgramDescriptor(raw));
}

function parseProgramDescriptor(raw: string): ProgramDescriptor {
  return coerceProgramDescriptor(raw);
}

export function normalizeDashboardPanelQuery(
  source: DashboardPanelSource,
  rawQuery: unknown,
): string {
  if (source === "prometheus" || source === "demo" || source === "program") {
    if (rawQuery === undefined || rawQuery === null || rawQuery === "") {
      throw new Error("Missing or invalid query");
    }
    if (source === "program") return serializeProgramDescriptorInput(rawQuery);
    return source === "demo"
      ? serializeDemoDescriptorInput(rawQuery)
      : serializePanelDescriptorInput(rawQuery);
  }

  if (!rawQuery || typeof rawQuery !== "string") {
    throw new Error("Missing or invalid query");
  }
  return rawQuery;
}

async function missingCredential(
  ctx: CredentialContext,
  key: string,
  label: string,
): Promise<MissingKeyResponse | null> {
  const value = await resolveCredential(key, ctx);
  if (value) return null;
  return {
    error: "missing_api_key",
    key,
    label,
    message: `Connect your ${label} account to see this data`,
    settingsPath: "/data-sources",
  };
}

const PG_STRING_NUMERIC_OIDS = new Set([20, 1700]);
const PG_NUMERIC_OIDS = new Set([20, 21, 23, 700, 701, 1700]);

async function runPostgresPanel(
  query: string,
  signal?: AbortSignal,
): Promise<DashboardPanelQueryResult> {
  signal?.throwIfAborted();
  const { rows, columns } = await runPostgresQuery(query);
  const convert = columns
    .filter((c) => PG_STRING_NUMERIC_OIDS.has(c.type))
    .map((c) => c.name);
  return {
    rows: rows.map((row) => {
      const out = { ...row };
      for (const name of convert) {
        const value = out[name];
        if (typeof value !== "string") continue;
        const n = Number(value);
        if (
          Number.isFinite(n) &&
          (!Number.isInteger(n) || Number.isSafeInteger(n))
        )
          out[name] = n;
      }
      return out;
    }),
    schema: columns.map((c) => ({
      name: c.name,
      type: PG_NUMERIC_OIDS.has(c.type) ? "number" : "string",
    })),
  };
}

async function runGa4Panel(raw: string): Promise<DashboardPanelQueryResult> {
  let parsed: {
    metrics?: unknown;
    dimensions?: unknown;
    days?: unknown;
    startDate?: unknown;
    endDate?: unknown;
    filter?: unknown;
  };
  try {
    parsed = JSON.parse(raw);
  } catch (err: any) {
    throw new Error(
      `ga4 panel sql must be a JSON object with metrics/dimensions/days: ${err?.message ?? err}`,
    );
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("ga4 panel sql must be a JSON object");
  }
  const metrics = Array.isArray(parsed.metrics)
    ? parsed.metrics.filter((m): m is string => typeof m === "string")
    : [];
  if (metrics.length === 0) {
    throw new Error("ga4 panel requires at least one metric");
  }
  const dimensions = Array.isArray(parsed.dimensions)
    ? parsed.dimensions.filter((d): d is string => typeof d === "string")
    : [];
  const days =
    typeof parsed.days === "number" ? parsed.days : Number(parsed.days);
  const startDate =
    typeof parsed.startDate === "string" && parsed.startDate
      ? parsed.startDate
      : Number.isFinite(days) && days > 0
        ? `${days}daysAgo`
        : "7daysAgo";
  const endDate =
    typeof parsed.endDate === "string" && parsed.endDate
      ? parsed.endDate
      : "today";

  const dimensionFilter =
    parsed.filter && typeof parsed.filter === "object"
      ? (parsed.filter as Record<string, unknown>)
      : undefined;

  const report = await runReport(
    dimensions,
    metrics,
    { startDate, endDate },
    dimensionFilter,
  );

  const rows: Record<string, unknown>[] = (report.rows ?? []).map((row) => {
    const out: Record<string, unknown> = {};
    dimensions.forEach((name, i) => {
      out[name] = row.dimensionValues?.[i]?.value ?? "";
    });
    metrics.forEach((name, i) => {
      const raw = row.metricValues?.[i]?.value ?? "0";
      const num = Number(raw);
      out[name] = Number.isFinite(num) ? num : raw;
    });
    return out;
  });

  const schema = [
    ...dimensions.map((name) => ({ name, type: "string" })),
    ...metrics.map((name) => ({ name, type: "number" })),
  ];
  // GA4 returns one page (10,000 rows by default); rowCount is the full total.
  return typeof report.rowCount === "number" && report.rowCount > rows.length
    ? { rows, schema, truncated: true }
    : { rows, schema };
}

async function runAmplitudePanel(
  raw: string,
): Promise<DashboardPanelQueryResult> {
  let parsed: {
    event?: unknown;
    metric?: unknown;
    groupBy?: unknown;
    days?: unknown;
    startDate?: unknown;
    endDate?: unknown;
  };
  try {
    parsed = JSON.parse(raw);
  } catch (err: any) {
    throw new Error(
      `amplitude panel sql must be a JSON object: ${err?.message ?? err}`,
    );
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("amplitude panel sql must be a JSON object");
  }
  if (typeof parsed.event !== "string" || !parsed.event.trim()) {
    throw new Error("amplitude panel requires an 'event' field");
  }

  const eventType = parsed.event.trim();
  const groupBy =
    typeof parsed.groupBy === "string" ? parsed.groupBy : undefined;

  const days =
    typeof parsed.days === "number" ? parsed.days : Number(parsed.days);
  const now = new Date();
  const startDate =
    Number.isFinite(days) && days > 0
      ? new Date(now.getTime() - days * 86_400_000)
      : new Date(now.getTime() - 30 * 86_400_000);

  const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  const startStr =
    typeof parsed.startDate === "string" && parsed.startDate
      ? parsed.startDate.replace(/-/g, "")
      : fmt(startDate);
  const endStr =
    typeof parsed.endDate === "string" && parsed.endDate
      ? parsed.endDate.replace(/-/g, "")
      : fmt(now);

  const response = groupBy
    ? await getUserSegmentation(eventType, startStr, endStr, groupBy)
    : await queryEvents(eventType, startStr, endStr);

  return flattenAmplitudeResponse(response, groupBy);
}

function flattenAmplitudeResponse(
  response: unknown,
  groupBy?: string,
): DashboardPanelQueryResult {
  const data = (response as any)?.data;
  if (!data) return { rows: [], schema: [] };

  const xValues: string[] = Array.isArray(data.xValues) ? data.xValues : [];
  const series = data.series;

  if (!series || (Array.isArray(series) && series.length === 0)) {
    return { rows: [], schema: [] };
  }

  const normDate = (d: string) =>
    /^\d{8}$/.test(d)
      ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`
      : d;

  if (!groupBy) {
    const firstSeries = Array.isArray(series) ? series[0] : series;
    const rows: Record<string, unknown>[] = xValues.map((dateStr, i) => {
      let count = 0;
      if (Array.isArray(firstSeries)) {
        count = typeof firstSeries[i] === "number" ? firstSeries[i] : 0;
      } else if (firstSeries && typeof firstSeries === "object") {
        const entry = (firstSeries as Record<string, any>)[dateStr];
        count = entry?.value ?? 0;
      }
      return { date: normDate(dateStr), count };
    });
    return {
      rows,
      schema: [
        { name: "date", type: "string" },
        { name: "count", type: "number" },
      ],
    };
  }

  const seriesLabels: unknown[] = Array.isArray(data.seriesLabels)
    ? data.seriesLabels
    : [];
  const rows: Record<string, unknown>[] = [];

  if (Array.isArray(series)) {
    for (let i = 0; i < series.length; i++) {
      const s = series[i];
      let label = `Group ${i}`;
      if (seriesLabels[i]) {
        const entry = seriesLabels[i];
        if (Array.isArray(entry) && entry.length >= 2) {
          label = String(entry[entry.length - 1]);
        } else {
          label = String(entry);
        }
      }

      let total = 0;
      if (Array.isArray(s)) {
        for (const n of s) total += typeof n === "number" ? n : 0;
      } else if (s && typeof s === "object") {
        for (const val of Object.values(s as Record<string, any>)) {
          total += val?.value ?? (typeof val === "number" ? val : 0);
        }
      }

      rows.push({ [groupBy]: label, count: total });
    }
  }

  rows.sort((a, b) => (b.count as number) - (a.count as number));

  return {
    rows,
    schema: [
      { name: groupBy, type: "string" },
      { name: "count", type: "number" },
    ],
  };
}

/**
 * program panels run a stored data program server-side through the shared
 * data-programs runtime, with the acting VIEWER's credentials (never the
 * program author's) — the security-load-bearing choice for shared
 * dashboards. Errors carry a structured `code: message` shape so the
 * existing panel error card surfaces something actionable, and a stale
 * `lastGoodRun` is preferred over a broken panel whenever one exists. Rows
 * carry the time their run finished, so the panel's clock says how old a
 * cached or stale result is.
 */
async function runProgramPanel(
  raw: string,
  ctx: CredentialContext,
  forceRefresh?: boolean,
): Promise<DashboardPanelQueryResult> {
  const descriptor = parseProgramDescriptor(raw);
  const result = await runDataProgram({
    programId: descriptor.programId,
    appId: getInitializedDataProgramsAppId() ?? ANALYTICS_APP_ID,
    params: descriptor.params,
    ctx: {
      userEmail: ctx.userEmail,
      orgId: ctx.orgId ?? null,
      ...(ctx.credentialScope === "org"
        ? { credentialScope: "org" as const }
        : {}),
    },
    triggeredBy: "panel_view",
    ...(forceRefresh ? { forceRefresh: true } : {}),
  });

  if (result.ok) {
    return {
      rows: result.rows,
      schema: result.schema,
      truncated: result.truncated,
      cached: result.cacheHit,
      fetchedAt: new Date(result.asOfMs).toISOString(),
      ...(result.refreshPending ? { refreshPending: true } : {}),
    };
  }

  if (result.lastGoodRun) {
    return {
      rows: result.lastGoodRun.rows,
      schema: result.lastGoodRun.schema,
      truncated: result.lastGoodRun.truncated,
      cached: true,
      fetchedAt: new Date(result.lastGoodRun.asOfMs).toISOString(),
      ...(result.error.code === "background_pending"
        ? { refreshPending: true }
        : {}),
    };
  }

  // A sandbox_error message can carry server detail, so the panel gets a
  // fixed one. A program_error message is what the program's own code threw.
  const friendlyMessages: Partial<Record<string, string>> = {
    access_denied: "You don't have access to this data program",
    archived: "This data program was archived",
    background_pending:
      "This data program is still computing — check back shortly",
    sandbox_error: "This data program couldn't run. Try again.",
  };
  const panelMessage =
    friendlyMessages[result.error.code] ?? result.error.message;
  // Typed, so the panel shows the message instead of a bare server error.
  fail(`${result.error.code}: ${panelMessage}`, {
    errorCode: `data_program_${result.error.code}`,
    statusCode: 422,
    details: { panelMessage },
  });
}

export async function runDashboardPanelQuery(args: {
  source: DashboardPanelSource;
  query: string;
  ctx: CredentialContext;
  timeoutMs?: number;
  forceRefresh?: boolean;
  signal?: AbortSignal;
  /** Billed-byte cap for warehouse-backed sources; the others ignore it. */
  maxBytesBilled?: number;
  /** First-party panels only; the other sources have no traffic to filter. */
  trafficEnvironment?: TrafficEnvironment;
}): Promise<
  DashboardPanelQueryResult | MissingKeyResponse | UnsupportedBackendResponse
> {
  const {
    source,
    query,
    ctx,
    timeoutMs,
    forceRefresh,
    signal,
    maxBytesBilled,
    trafficEnvironment,
  } = args;

  if (source === "bigquery") {
    const missing = await missingCredential(
      ctx,
      "BIGQUERY_PROJECT_ID",
      "BigQuery",
    );
    if (missing) return missing;
    return await runQuery(query, {
      ...(forceRefresh ? { forceRefresh: true } : {}),
      ...(signal ? { signal } : {}),
      ...(maxBytesBilled !== undefined ? { maxBytesBilled } : {}),
    });
  }

  if (source === "ga4") {
    const missingProp = await missingCredential(
      ctx,
      "GA4_PROPERTY_ID",
      "Google Analytics",
    );
    if (missingProp) return missingProp;
    const missingCreds = await missingCredential(
      ctx,
      "GOOGLE_APPLICATION_CREDENTIALS_JSON",
      "Google Analytics",
    );
    if (missingCreds) return missingCreds;
    return await runGa4Panel(query);
  }

  if (source === "amplitude") {
    const missingKey = await missingCredential(
      ctx,
      "AMPLITUDE_API_KEY",
      "Amplitude",
    );
    if (missingKey) return missingKey;
    const missingSecret = await missingCredential(
      ctx,
      "AMPLITUDE_SECRET_KEY",
      "Amplitude",
    );
    if (missingSecret) return missingSecret;
    return await runAmplitudePanel(query);
  }

  if (source === "first-party") {
    try {
      return await queryFirstPartyAnalytics(
        query,
        {
          userEmail: ctx.userEmail,
          orgId: ctx.orgId ?? null,
          ...(ctx.credentialScope === "org"
            ? { credentialScope: "org" as const }
            : {}),
        },
        {
          cache: true,
          ...(signal ? { signal } : {}),
          ...(timeoutMs !== undefined ? { timeoutMs } : {}),
          ...(maxBytesBilled !== undefined ? { maxBytesBilled } : {}),
          ...(trafficEnvironment ? { trafficEnvironment } : {}),
        },
      );
    } catch (error) {
      // Only the "no BigQuery equivalent exists" failure becomes a rendered
      // state. Every other failure — timeout, permission, provider outage —
      // still throws, because those are retryable and must not read to the
      // user as a permanent property of the panel.
      if (!(error instanceof FirstPartyAnalyticsUnsupportedSqlError))
        throw error;
      console.error(
        "[first-party-analytics] Panel SQL has no BigQuery translation:",
        error,
      );
      return {
        error: "unsupported_by_backend",
        backend: "bigquery",
        construct: error.construct,
        message: `This panel can't run on your current data backend (BigQuery) because its SQL uses ${error.construct}. Edit the panel's SQL, or switch the backend back to PostgreSQL.`,
      };
    }
  }

  if (source === "demo") {
    return await runDemoPanel(query);
  }

  if (source === "prometheus") {
    const missingUrl = await missingCredential(
      ctx,
      "PROMETHEUS_URL",
      "Prometheus",
    );
    if (missingUrl) return missingUrl;
    return await runPrometheusPanel(query);
  }

  if (source === "postgres") {
    const missingUrl = await missingCredential(
      ctx,
      "POSTGRES_URL",
      "PostgreSQL",
    );
    if (missingUrl) return missingUrl;
    return await runPostgresPanel(query, signal);
  }

  if (source === "program") {
    return await runProgramPanel(query, ctx, forceRefresh);
  }

  throw new Error("Unsupported source");
}
