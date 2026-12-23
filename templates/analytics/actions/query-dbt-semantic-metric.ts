import { createHmac, timingSafeEqual } from "node:crypto";

import {
  AgentConnectionRequiredError,
  defineAction,
  fail,
  isAgentConnectionRequiredError,
} from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  resolveWorkspaceConnectionsForApp,
  resolveWorkspaceConnectionCredentialForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { safeDbtMessage } from "../server/lib/dbt-connection";
import { rowReadiness, tokenConfiguredFor } from "../server/lib/dbt-readiness";
import { executeProviderApiRequest } from "../server/lib/provider-api";
import { ANALYTICS_APP_ID } from "../server/lib/provider-credentials";

const LOOKUP_METRIC = `query AnalyticsMetricLookup($environmentId: BigInt!, $search: String!, $pageNum: Int!) {
  metricsPaginated(environmentId: $environmentId, search: $search, pageNum: $pageNum, pageSize: 100) {
    items { name description type dimensions { name description type queryableTimeGranularities } queryableTimeGranularities }
    totalItems
    totalPages
  }
}`;

const COUNT_METRICS = `query AnalyticsMetricCount($environmentId: BigInt!) {
  metricsPaginated(environmentId: $environmentId, pageNum: 1, pageSize: 1) {
    totalItems
  }
}`;

// No metric: MetricFlow answers a metric_time-only query from the time spine.
const CREATE_PERIOD_QUERY = `mutation AnalyticsPeriodQuery($environmentId: BigInt!, $groupBy: [GroupByInput!], $where: [WhereInput!], $queryRowCap: Int!) {
  createQuery(environmentId: $environmentId, groupBy: $groupBy, where: $where, limit: $queryRowCap) {
    queryId
  }
}`;

const CREATE_METRIC_QUERY = `mutation AnalyticsMetricQuery($environmentId: BigInt!, $metricName: String!, $groupBy: [GroupByInput!], $where: [WhereInput!], $queryRowCap: Int!) {
  createQuery(environmentId: $environmentId, metrics: [{ name: $metricName }], groupBy: $groupBy, where: $where, limit: $queryRowCap) {
    queryId
  }
}`;

const READ_METRIC_QUERY = `query AnalyticsMetricResult($environmentId: BigInt!, $queryId: String!, $pageNum: Int!) {
  query(environmentId: $environmentId, queryId: $queryId, pageNum: $pageNum) {
    status
    error
    totalPages
    jsonResult(orient: TABLE, encoded: false)
  }
}`;

const MAX_POLL_ATTEMPTS = 8;
const POLL_INTERVAL_MS = 400;
// dbt reports COMPILED while MetricFlow is still preparing the query.
const IN_PROGRESS_QUERY_STATUSES = new Set(["COMPILED", "PENDING", "RUNNING"]);
const MAX_METADATA_PAGES = 10;
const MAX_METRIC_QUERY_ROWS = 1_000;
const MAX_METRIC_QUERY_DAYS = 366;
const STANDARD_TIME_GRANULARITIES = ["DAY", "WEEK", "MONTH", "QUARTER", "YEAR"];
// One row per day: the current and previous period must both start inside this
// window, and it stays under the query row cap.
const PERIOD_LOOKUP_DAYS = 730;
const MAX_PERIOD_LOOKUP_PAGES = 10;
const DBT_ENVIRONMENT_FIELD = "semanticLayerEnvironmentId";
const metricConnectionSchema = z.object({ id: z.string(), label: z.string() });
const grainNameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/);
const metricGroupBySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .describe("Exact dimension name returned by dbt metric metadata"),
    grain: grainNameSchema
      .optional()
      .describe(
        "Required for time dimensions; use a returned queryable grain, including custom grains such as fiscal_quarter",
      ),
  })
  .strict();
const metricPeriodSchema = z
  .object({
    grain: grainNameSchema.describe(
      "A grain the metric lists, usually a custom one such as fiscal_quarter",
    ),
    which: z
      .enum(["current", "previous"])
      .describe(
        "current: from the period's first day through today; previous: the whole period before it",
      ),
  })
  .strict();
const metricTimeRangeSchema = z
  .object({
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Inclusive start date in YYYY-MM-DD format"),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Inclusive end date in YYYY-MM-DD format"),
  })
  .strict()
  .superRefine(({ startDate, endDate }, context) => {
    const startDay = dateDayNumber(startDate);
    const endDay = dateDayNumber(endDate);
    if (startDay === null) {
      context.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Use a real calendar date in YYYY-MM-DD format.",
      });
    }
    if (endDay === null) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Use a real calendar date in YYYY-MM-DD format.",
      });
    }
    if (startDay !== null && endDay !== null) {
      if (endDay < startDay) {
        context.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "The end date must be on or after the start date.",
        });
      } else if (endDay - startDay + 1 > MAX_METRIC_QUERY_DAYS) {
        context.addIssue({
          code: "custom",
          path: ["endDate"],
          message: `MetricFlow date ranges are limited to ${MAX_METRIC_QUERY_DAYS} inclusive days.`,
        });
      }
    }
  });
const metricQuerySpecSchema = z
  .object({
    groupBy: z.array(metricGroupBySchema).max(5),
    timeRange: metricTimeRangeSchema.optional(),
    allTime: z.literal(true).optional(),
    // With a timeRange, these are the dates dbt's time spine gave the period.
    period: metricPeriodSchema.optional(),
  })
  .strict()
  .superRefine(({ groupBy, timeRange, allTime, period }, context) => {
    if (period && allTime) {
      context.addIssue({
        code: "custom",
        path: ["period"],
        message: "Choose either a period or all time, not both.",
      });
    }
    if (timeRange && allTime) {
      context.addIssue({
        code: "custom",
        path: ["allTime"],
        message: "Choose either a bounded date range or all time, not both.",
      });
    }
    if (groupBy.length > 0 && !timeRange && !period) {
      context.addIssue({
        code: "custom",
        path: ["timeRange"],
        message:
          "Dimension-grouped MetricFlow queries require a bounded date range.",
      });
    }
    if (groupBy.length === 0 && !timeRange && !allTime && !period) {
      context.addIssue({
        code: "custom",
        path: ["allTime"],
        message:
          "Choose a bounded timeRange or explicitly set allTime to true for a scalar metric query.",
      });
    }
    const names = groupBy.map(({ name }) => name);
    if (new Set(names).size !== names.length) {
      context.addIssue({
        code: "custom",
        path: ["groupBy"],
        message: "Each dbt dimension can appear only once in groupBy.",
      });
    }
  });
type MetricQuerySpec = z.infer<typeof metricQuerySpecSchema>;
const metricDefinitionSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  type: z.string().optional(),
  dimensionsCount: z.number(),
  dimensionsTruncated: z.boolean(),
  dimensions: z.array(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      type: z.string().optional(),
      queryableGranularities: z.array(z.string()),
    }),
  ),
  queryableGranularities: z.array(z.string()),
  queryableGranularitiesCount: z.number(),
  queryableGranularitiesTruncated: z.boolean(),
});
type MetricDefinition = z.infer<typeof metricDefinitionSchema>;
const queryMetricOutputSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("connection_selection_required"),
    message: z.string(),
    connections: z.array(
      z.object({ id: z.string(), label: z.string(), status: z.string() }),
    ),
  }),
  z.object({
    status: z.enum(["connection_error", "provider_error"]),
    metricName: z.string(),
    connection: metricConnectionSchema.optional(),
    queryId: z.string().optional(),
    nextPage: z.string().optional(),
    querySpec: metricQuerySpecSchema.optional(),
    metric: metricDefinitionSchema.optional(),
    message: z.string(),
  }),
  z.object({
    status: z.literal("connection_unavailable"),
    metricName: z.string(),
    connection: metricConnectionSchema,
    message: z.string(),
  }),
  z.object({
    status: z.literal("metadata_truncated"),
    metricName: z.string(),
    searched: z.number(),
    of: z.number(),
    truncated: z.literal(true),
    nextPage: z.string(),
    message: z.string(),
  }),
  z.object({
    status: z.enum(["not_found", "ambiguous_metric"]),
    metricName: z.string(),
    searched: z.number(),
    of: z.number(),
  }),
  z.object({
    status: z.literal("no_metrics_available"),
    metricName: z.string(),
    message: z.string(),
  }),
  z.object({
    status: z.literal("success"),
    metricName: z.string(),
    metric: metricDefinitionSchema.optional(),
    querySpec: metricQuerySpecSchema,
    rows: z.array(z.unknown()),
    rowCount: z.number(),
    truncated: z.boolean(),
    truncationReason: z.literal("query_row_cap").optional(),
    nextPage: z.string().optional(),
    queryId: z.string(),
    connection: metricConnectionSchema,
    source: z.literal("dbt-semantic-layer"),
  }),
  z.object({
    status: z.literal("pending"),
    metricName: z.string(),
    queryId: z.string(),
    nextPage: z.string().optional(),
    querySpec: metricQuerySpecSchema,
    metric: metricDefinitionSchema.optional(),
    message: z.string(),
    connection: metricConnectionSchema,
    source: z.literal("dbt-semantic-layer"),
  }),
  z.object({
    status: z.enum([
      "deployment_not_ready",
      "empty_semantic_manifest",
      "permission_denied",
    ]),
    metricName: z.string(),
    queryId: z.string().optional(),
    nextPage: z.string().optional(),
    querySpec: metricQuerySpecSchema.optional(),
    metric: metricDefinitionSchema.optional(),
    message: z.string(),
  }),
]);

type GraphQlResult = {
  response?: {
    ok?: boolean;
    status?: number;
    truncated?: boolean;
    json?: unknown;
  };
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

type DbtFailureState =
  | "connection_error"
  | "provider_error"
  | "deployment_not_ready"
  | "empty_semantic_manifest"
  | "permission_denied";

const METRIC_RESULT_CURSOR_PREFIX = "metric-results-v5.";
const METRIC_RESULT_CURSOR_SIGNING_CONTEXT =
  "agent-native:analytics:dbt-semantic-layer:metric-results:v5:";
const METRIC_METADATA_CURSOR_PREFIX = "metric-metadata-v2.";
const METRIC_METADATA_CURSOR_SIGNING_CONTEXT =
  "agent-native:analytics:dbt-semantic-layer:metric-metadata:v2:";

type MetricResultCursor = {
  metricName: string;
  queryId: string;
  connectionId: string;
  environmentId: string;
  pageNum: number;
  rowOffset: number;
  rowsBeforePage: number;
  querySpec: MetricQuerySpec;
  metricDefinition?: MetricDefinition;
};

type DecodedMetricResultCursor = MetricResultCursor & {
  encodedPayload: string;
  signature: string;
};

type MetricMetadataCursor = {
  metricName: string;
  connectionId: string;
  environmentId: string;
  pageNum: number;
  searched: number;
  of: number;
  querySpec: MetricQuerySpec;
};

type DecodedMetricMetadataCursor = MetricMetadataCursor & {
  encodedPayload: string;
  signature: string;
};

function metricResultCursorSignature(payload: string, token: string): Buffer {
  return createHmac("sha256", token)
    .update(`${METRIC_RESULT_CURSOR_SIGNING_CONTEXT}${payload}`)
    .digest();
}

function encodeMetricResultCursor(
  cursor: MetricResultCursor,
  token: string,
): string {
  let cursorWithMetric = cursor;
  let payload = Buffer.from(JSON.stringify(cursorWithMetric)).toString(
    "base64url",
  );
  if (payload.length > 1_880 && cursor.metricDefinition) {
    cursorWithMetric = {
      ...cursor,
      metricDefinition: {
        name: cursor.metricDefinition.name,
        dimensionsCount: cursor.metricDefinition.dimensionsCount,
        dimensionsTruncated: true,
        dimensions: [],
        queryableGranularities: [],
        queryableGranularitiesCount:
          cursor.metricDefinition.queryableGranularitiesCount,
        queryableGranularitiesTruncated:
          cursor.metricDefinition.queryableGranularitiesCount > 0,
      },
    };
    payload = Buffer.from(JSON.stringify(cursorWithMetric)).toString(
      "base64url",
    );
  }
  const signature = metricResultCursorSignature(payload, token).toString(
    "base64url",
  );
  return `${METRIC_RESULT_CURSOR_PREFIX}${payload}.${signature}`;
}

function decodeMetricResultCursor(
  value: string,
): DecodedMetricResultCursor | null {
  if (!value.startsWith(METRIC_RESULT_CURSOR_PREFIX)) return null;
  try {
    const signedPayload = value.slice(METRIC_RESULT_CURSOR_PREFIX.length);
    const signatureSeparator = signedPayload.lastIndexOf(".");
    if (signatureSeparator < 1) return null;
    const payload = signedPayload.slice(0, signatureSeparator);
    const signature = signedPayload.slice(signatureSeparator + 1);
    if (
      !/^[A-Za-z0-9_-]{1,1880}$/.test(payload) ||
      !/^[A-Za-z0-9_-]{43}$/.test(signature)
    ) {
      return null;
    }
    const parsed = record(
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
    );
    if (
      typeof parsed.metricName !== "string" ||
      !parsed.metricName.trim() ||
      parsed.metricName.length > 128 ||
      typeof parsed.queryId !== "string" ||
      !/^[A-Za-z0-9_-]{1,120}$/.test(parsed.queryId) ||
      typeof parsed.connectionId !== "string" ||
      !parsed.connectionId.trim() ||
      typeof parsed.environmentId !== "string" ||
      !/^\d+$/.test(parsed.environmentId) ||
      !Number.isSafeInteger(parsed.pageNum) ||
      (parsed.pageNum as number) < 1 ||
      (parsed.pageNum as number) > 100_000 ||
      !Number.isSafeInteger(parsed.rowOffset) ||
      (parsed.rowOffset as number) < 0 ||
      (parsed.rowOffset as number) >= MAX_METRIC_QUERY_ROWS ||
      !Number.isSafeInteger(parsed.rowsBeforePage) ||
      (parsed.rowsBeforePage as number) < 0 ||
      (parsed.rowsBeforePage as number) >= MAX_METRIC_QUERY_ROWS
    ) {
      return null;
    }
    const parsedQuerySpec = metricQuerySpecSchema.safeParse(parsed.querySpec);
    if (!parsedQuerySpec.success) return null;
    const parsedMetricDefinition =
      parsed.metricDefinition === undefined
        ? undefined
        : metricDefinitionSchema.safeParse(parsed.metricDefinition);
    if (
      parsedMetricDefinition &&
      (!parsedMetricDefinition.success ||
        parsedMetricDefinition.data.name !== parsed.metricName)
    ) {
      return null;
    }
    const querySpec = parsedQuerySpec.data;
    return {
      ...(parsed as Omit<MetricResultCursor, "querySpec">),
      querySpec,
      ...(parsedMetricDefinition?.success
        ? { metricDefinition: parsedMetricDefinition.data }
        : {}),
      encodedPayload: payload,
      signature,
    };
  } catch {
    // coercion-ok: invalid cursor payloads are returned as absent and rejected by the action.
    return null;
  }
}

function verifyMetricResultCursor(
  cursor: DecodedMetricResultCursor,
  token: string,
): boolean {
  const actual = Buffer.from(cursor.signature, "base64url");
  const expected = metricResultCursorSignature(cursor.encodedPayload, token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function metricMetadataCursorSignature(payload: string, token: string): Buffer {
  return createHmac("sha256", token)
    .update(`${METRIC_METADATA_CURSOR_SIGNING_CONTEXT}${payload}`)
    .digest();
}

function encodeMetricMetadataCursor(
  cursor: MetricMetadataCursor,
  token: string,
): string {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  const signature = metricMetadataCursorSignature(payload, token).toString(
    "base64url",
  );
  return `${METRIC_METADATA_CURSOR_PREFIX}${payload}.${signature}`;
}

function decodeMetricMetadataCursor(
  value: string,
): DecodedMetricMetadataCursor | null {
  if (!value.startsWith(METRIC_METADATA_CURSOR_PREFIX)) return null;
  try {
    const signedPayload = value.slice(METRIC_METADATA_CURSOR_PREFIX.length);
    const signatureSeparator = signedPayload.lastIndexOf(".");
    if (signatureSeparator < 1) return null;
    const payload = signedPayload.slice(0, signatureSeparator);
    const signature = signedPayload.slice(signatureSeparator + 1);
    if (
      !/^[A-Za-z0-9_-]{1,1880}$/.test(payload) ||
      !/^[A-Za-z0-9_-]{43}$/.test(signature)
    ) {
      return null;
    }
    const parsed = record(
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
    );
    if (
      typeof parsed.metricName !== "string" ||
      !parsed.metricName.trim() ||
      parsed.metricName.length > 128 ||
      typeof parsed.connectionId !== "string" ||
      !parsed.connectionId.trim() ||
      parsed.connectionId.length > 200 ||
      typeof parsed.environmentId !== "string" ||
      !/^\d+$/.test(parsed.environmentId) ||
      !Number.isSafeInteger(parsed.pageNum) ||
      (parsed.pageNum as number) < 2 ||
      (parsed.pageNum as number) > 100_000 ||
      !Number.isSafeInteger(parsed.searched) ||
      (parsed.searched as number) < 0 ||
      !Number.isSafeInteger(parsed.of) ||
      (parsed.of as number) < 0 ||
      (parsed.searched as number) > (parsed.of as number)
    ) {
      return null;
    }
    const querySpec = metricQuerySpecSchema.safeParse(parsed.querySpec);
    if (!querySpec.success) return null;
    return {
      ...(parsed as Omit<MetricMetadataCursor, "querySpec">),
      querySpec: querySpec.data,
      encodedPayload: payload,
      signature,
    };
  } catch {
    // coercion-ok: invalid cursor payloads are returned as absent and rejected by the action.
    return null;
  }
}

function verifyMetricMetadataCursor(
  cursor: DecodedMetricMetadataCursor,
  token: string,
): boolean {
  const actual = Buffer.from(cursor.signature, "base64url");
  const expected = metricMetadataCursorSignature(cursor.encodedPayload, token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function normalizedMetricQuerySpec(
  groupBy: MetricQuerySpec["groupBy"] | undefined,
  timeRange: MetricQuerySpec["timeRange"],
  allTime: MetricQuerySpec["allTime"],
  period?: MetricQuerySpec["period"],
): MetricQuerySpec {
  const querySpec = metricQuerySpecSchema.parse({
    groupBy: groupBy ?? [],
    ...(timeRange ? { timeRange } : {}),
    ...(allTime ? { allTime } : {}),
    ...(period ? { period } : {}),
  });
  return {
    ...querySpec,
    groupBy: [...querySpec.groupBy].sort((left, right) =>
      `${left.name}:${left.grain ?? ""}`.localeCompare(
        `${right.name}:${right.grain ?? ""}`,
      ),
    ),
  };
}

function metricDefinitionSummary(
  metricName: string,
  metric: Record<string, unknown>,
): MetricDefinition {
  const dimensions = Array.isArray(metric.dimensions)
    ? metric.dimensions
        .map(record)
        .filter((dimension) => typeof dimension.name === "string")
    : [];
  const granularities = queryableGranularities(
    metric.queryableTimeGranularities,
  );
  return {
    name: metricName,
    ...(typeof metric.description === "string"
      ? { description: metric.description }
      : {}),
    ...(typeof metric.type === "string" ? { type: metric.type } : {}),
    dimensionsCount: dimensions.length,
    dimensionsTruncated: dimensions.length > 30,
    dimensions: dimensions.slice(0, 30).map((dimension) => ({
      name: dimension.name as string,
      ...(typeof dimension.description === "string"
        ? { description: dimension.description }
        : {}),
      ...(typeof dimension.type === "string" ? { type: dimension.type } : {}),
      queryableGranularities: queryableGranularities(
        dimension.queryableTimeGranularities,
      ),
    })),
    queryableGranularities: granularities.slice(0, 10),
    queryableGranularitiesCount: granularities.length,
    queryableGranularitiesTruncated: granularities.length > 10,
  };
}

class DbtSemanticLayerError extends Error {
  constructor(
    readonly status: DbtFailureState,
    message: string,
    readonly recoverable = true,
  ) {
    super(message);
    this.name = "DbtSemanticLayerError";
  }
}

// Type names only: dbt's values never go into an error message.
function shapeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

class DbtRequestTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DbtRequestTimeoutError";
  }
}

function isProviderRequestTimeout(error: unknown): boolean {
  const item = record(error);
  const cause = record(item.cause);
  return (
    (typeof item.message === "string" &&
      /^Provider API request timed out after \d+ms\b/i.test(item.message)) ||
    item.name === "TimeoutError" ||
    cause.name === "AbortError"
  );
}

function graphQlErrors(value: unknown): {
  messages: string[];
  codes: string[];
} {
  const body = record(value);
  const errors = Array.isArray(body.errors) ? body.errors : [];
  const messages: string[] = [];
  const codes: string[] = [];
  for (const error of errors.slice(0, 3)) {
    const item = record(error);
    if (typeof item.message === "string") messages.push(item.message);
    const code = record(item.extensions).code;
    if (typeof code === "string") codes.push(code);
  }
  return { messages, codes };
}

function classifyDbtFailure(
  value: unknown,
  httpStatus?: number,
): DbtSemanticLayerError | null {
  const { messages, codes } = graphQlErrors(value);
  const message = safeDbtMessage(messages.join("; "));
  if (/empty semantic manifest/i.test(message)) {
    return new DbtSemanticLayerError(
      "empty_semantic_manifest",
      "This dbt environment has no semantic models or metrics yet.",
    );
  }
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    codes.some((code) => /FORBIDDEN|UNAUTHENTICATED|PERMISSION/i.test(code)) ||
    /permission denied|not authorized|unauthorized|forbidden|insufficient (?:permission|scope)|missing(?: the)? [\w -]{1,60}permission/i.test(
      message,
    )
  ) {
    return new DbtSemanticLayerError(
      "permission_denied",
      message || `dbt refused the Semantic Layer request (HTTP ${httpStatus}).`,
    );
  }
  if (
    /environment.{0,80}(?:successful run|successful dbt run|deployment|deploy|compile)|(?:successful run|successful dbt run|deployment|deploy|compile).{0,80}environment|semantic layer.{0,80}(?:not available|not deployed|not configured)/i.test(
      message,
    )
  ) {
    return new DbtSemanticLayerError(
      "deployment_not_ready",
      message ||
        "This dbt environment needs a successful deployment run before its Semantic Layer can be queried.",
    );
  }
  return null;
}

function graphQlData(
  value: unknown,
  httpStatus?: number,
): Record<string, unknown> {
  const failure = classifyDbtFailure(value, httpStatus);
  if (failure) throw failure;
  const { messages } = graphQlErrors(value);
  if (messages.length > 0) {
    throw new DbtSemanticLayerError(
      "provider_error",
      `dbt Semantic Layer returned a GraphQL error: ${safeDbtMessage(messages.join("; "))}`,
    );
  }
  const body = record(value);
  const data = record(body.data);
  if (!Object.keys(data).length) {
    throw new DbtSemanticLayerError(
      "provider_error",
      "dbt Semantic Layer returned no data.",
      false,
    );
  }
  return data;
}

function dateDayNumber(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  const canonical = new Date(timestamp).toISOString().slice(0, 10);
  return canonical === value ? timestamp / 86_400_000 : null;
}

function fullCalendarMonthRange(
  timeRange: NonNullable<MetricQuerySpec["timeRange"]>,
): { startMonth: string; endMonth: string } | null {
  const [endYear, endMonth] = timeRange.endDate.split("-").map(Number);
  const lastDayOfEndMonth = new Date(Date.UTC(endYear!, endMonth!, 0))
    .toISOString()
    .slice(0, 10);
  if (
    timeRange.startDate !== `${timeRange.startDate.slice(0, 7)}-01` ||
    timeRange.endDate !== lastDayOfEndMonth
  ) {
    return null;
  }
  return {
    startMonth: timeRange.startDate,
    endMonth: `${timeRange.endDate.slice(0, 7)}-01`,
  };
}

// Keeps dbt's spelling: custom grain names go back to dbt as it listed them.
function queryableGranularities(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function listedGrain(granularities: string[], grain: string): string | null {
  return (
    granularities.find((item) => item.toUpperCase() === grain.toUpperCase()) ??
    null
  );
}

function withCumulativeMetricTime(
  metric: Record<string, unknown>,
  querySpec: MetricQuerySpec,
): MetricQuerySpec {
  if (
    typeof metric.type !== "string" ||
    metric.type.toUpperCase() !== "CUMULATIVE" ||
    !querySpec.timeRange ||
    querySpec.groupBy.length >= 5 ||
    querySpec.groupBy.some(({ name }) => name === "metric_time")
  ) {
    return querySpec;
  }
  const granularities = queryableGranularities(
    metric.queryableTimeGranularities,
  );
  const grain = STANDARD_TIME_GRANULARITIES.find((item) =>
    listedGrain(granularities, item),
  );
  if (!grain) return querySpec;
  return normalizedMetricQuerySpec(
    [...querySpec.groupBy, { name: "metric_time", grain }],
    querySpec.timeRange,
    querySpec.allTime,
    querySpec.period,
  );
}

function validateMetricQuerySpec(
  metric: Record<string, unknown>,
  querySpec: MetricQuerySpec,
): {
  groupBy: Array<{ name: string; timeGranularity?: string }>;
  where: Array<{ sql: string }>;
} {
  const metricGranularities = queryableGranularities(
    metric.queryableTimeGranularities,
  );
  const dimensions = Array.isArray(metric.dimensions)
    ? metric.dimensions.map(record)
    : [];
  const groupBy = querySpec.groupBy.map(({ name, grain }) => {
    if (name === "metric_time") {
      if (!grain) {
        fail(
          "Choose a grain for metric_time from the metric's queryable granularities.",
          {
            errorCode: "dbt_metric_dimension_invalid",
            statusCode: 400,
          },
        );
      }
      const timeGranularity = listedGrain(metricGranularities, grain);
      if (!timeGranularity) {
        fail(`The metric does not support the ${grain} metric_time grain.`, {
          errorCode: "dbt_metric_grain_unsupported",
          statusCode: 400,
        });
      }
      return { name, timeGranularity };
    }

    const dimension = dimensions.find((item) => item.name === name);
    if (!dimension) {
      fail(`The metric does not expose a dimension named ${name}.`, {
        errorCode: "dbt_metric_dimension_invalid",
        statusCode: 400,
      });
    }
    const dimensionType =
      typeof dimension.type === "string" ? dimension.type.toUpperCase() : "";
    const dimensionGranularities = queryableGranularities(
      dimension.queryableTimeGranularities,
    );
    const isTimeDimension =
      dimensionType === "TIME" || dimensionGranularities.length > 0;
    if (isTimeDimension && !grain) {
      fail(`Choose a grain for the time dimension ${name}.`, {
        errorCode: "dbt_metric_grain_required",
        statusCode: 400,
      });
    }
    const timeGranularity = grain
      ? listedGrain(dimensionGranularities, grain)
      : null;
    if (grain && !timeGranularity) {
      fail(`The dimension ${name} does not support the ${grain} grain.`, {
        errorCode: "dbt_metric_grain_unsupported",
        statusCode: 400,
      });
    }
    if (!isTimeDimension && grain) {
      fail(`The categorical dimension ${name} does not accept a time grain.`, {
        errorCode: "dbt_metric_grain_invalid",
        statusCode: 400,
      });
    }
    return timeGranularity ? { name, timeGranularity } : { name };
  });

  const where = querySpec.timeRange
    ? (() => {
        const monthRange = fullCalendarMonthRange(querySpec.timeRange);
        const filterGrain = listedGrain(metricGranularities, "DAY")
          ? "day"
          : listedGrain(metricGranularities, "MONTH") && monthRange
            ? "month"
            : null;
        if (!filterGrain) {
          fail(
            "This metric cannot apply the requested date range at a supported time grain. Use daily-capable metrics for partial-day ranges, or give month-only metrics complete calendar months.",
            {
              errorCode: "dbt_metric_grain_unsupported",
              statusCode: 400,
            },
          );
        }
        const { startDate, endDate } = querySpec.timeRange;
        const filterStart =
          filterGrain === "month" ? monthRange!.startMonth : startDate;
        const filterEnd =
          filterGrain === "month" ? monthRange!.endMonth : endDate;
        return [
          {
            sql: `{{ TimeDimension('metric_time', '${filterGrain}') }} >= '${filterStart}'`,
          },
          {
            sql: `{{ TimeDimension('metric_time', '${filterGrain}') }} <= '${filterEnd}'`,
          },
        ];
      })()
    : [];

  return { groupBy, where };
}

async function executeGraphQl(args: {
  connectionId: string;
  body: { query: string; variables: Record<string, unknown> };
  responseKind: "metadata" | "query" | "result";
  signal?: AbortSignal;
}): Promise<Record<string, unknown>> {
  let result: GraphQlResult;
  try {
    result = (await executeProviderApiRequest({
      provider: "dbt",
      method: "POST",
      path: "/api/graphql",
      body: args.body,
      connectionId: args.connectionId,
      timeoutMs: 3_000,
      maxBytes: 500_000,
      ...(args.signal ? { signal: args.signal } : {}),
    })) as GraphQlResult;
  } catch (error) {
    if (isAgentConnectionRequiredError(error)) throw error;
    if (args.signal?.aborted) throw error;
    if (isProviderRequestTimeout(error)) {
      throw new DbtRequestTimeoutError(
        error instanceof Error
          ? safeDbtMessage(error.message) ||
              "The dbt Semantic Layer request timed out."
          : "The dbt Semantic Layer request timed out.",
      );
    }
    throw new DbtSemanticLayerError(
      "connection_error",
      error instanceof Error
        ? safeDbtMessage(error.message) ||
            "The dbt workspace connection could not reach the Semantic Layer."
        : "The dbt workspace connection could not reach the Semantic Layer.",
    );
  }
  const response = result.response;
  if (response?.truncated === true && response.ok !== false) {
    const message = {
      metadata:
        "dbt Semantic Layer truncated the metric metadata response at 500 KB. No continuation cursor is safe because the current page may be incomplete. Refine the metric name or ask the dbt owner to reduce its exposed dimensions, then retry.",
      query:
        "dbt Semantic Layer truncated the metric query creation response at 500 KB, so no query ID can be resumed. Retry with narrower filters; if it repeats, ask the dbt owner to review the metric.",
      result:
        "dbt Semantic Layer truncated the metric result at 500 KB, so this page cannot be resumed safely. Narrow the date range or grouped dimensions and start a new metric query.",
    }[args.responseKind];
    throw new DbtSemanticLayerError("provider_error", message, false);
  }
  if (!response || response.ok === false) {
    if (response?.status === 408 || response?.status === 504) {
      throw new DbtRequestTimeoutError(
        `The dbt Semantic Layer request timed out with HTTP ${response.status}.`,
      );
    }
    const failure = classifyDbtFailure(response?.json, response?.status);
    if (failure) throw failure;
    throw new DbtSemanticLayerError(
      "connection_error",
      `The dbt Semantic Layer request failed${response?.status ? ` with HTTP ${response.status}` : ""}.`,
    );
  }
  return graphQlData(response.json, response.status);
}

function parseRows(value: unknown): unknown[] {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      throw new DbtSemanticLayerError(
        "provider_error",
        "dbt Semantic Layer returned unreadable metric results.",
        false,
      );
    }
  }
  if (Array.isArray(parsed)) return parsed;
  const result = record(parsed);
  if (Array.isArray(result.data)) return result.data;
  if (Array.isArray(result.rows)) return result.rows;
  throw new DbtSemanticLayerError(
    "provider_error",
    "dbt Semantic Layer did not return tabular metric results.",
    false,
  );
}

type TableRows = { fields: string[]; rows: unknown[] };

function parseTable(value: unknown): TableRows {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      throw new DbtSemanticLayerError(
        "provider_error",
        "dbt Semantic Layer returned unreadable period results.",
        false,
      );
    }
  }
  const schemaFields = record(record(parsed).schema).fields;
  const fields = Array.isArray(schemaFields)
    ? schemaFields
        .map((field) => record(field).name)
        .filter((name): name is string => typeof name === "string")
    : [];
  return { fields, rows: parseRows(parsed) };
}

function columnValue(row: unknown, fields: string[], column: string): unknown {
  const wanted = column.toLowerCase();
  if (Array.isArray(row)) {
    const index = fields.findIndex((field) => field.toLowerCase() === wanted);
    return index === -1 ? undefined : row[index];
  }
  return Object.entries(record(row)).find(
    ([key]) => key.toLowerCase() === wanted,
  )?.[1];
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function readPeriodRows(args: {
  connectionId: string;
  environmentId: string;
  queryId: string;
  signal: AbortSignal;
}): Promise<TableRows> {
  const readPage = async (pageNum: number) =>
    record(
      (
        await executeGraphQl({
          connectionId: args.connectionId,
          signal: args.signal,
          responseKind: "result",
          body: {
            query: READ_METRIC_QUERY,
            variables: {
              environmentId: args.environmentId,
              queryId: args.queryId,
              pageNum,
            },
          },
        })
      ).query,
    );
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    const first = await readPage(1);
    const status = typeof first.status === "string" ? first.status : "";
    if (status === "FAILED") {
      throw (
        classifyDbtFailure({ errors: [{ message: first.error }] }) ??
        new DbtSemanticLayerError(
          "provider_error",
          safeDbtMessage(first.error) ||
            "MetricFlow could not read the period's dates from dbt.",
          false,
        )
      );
    }
    if (status === "SUCCESSFUL") {
      const totalPages = first.totalPages;
      if (
        typeof totalPages !== "number" ||
        !Number.isSafeInteger(totalPages) ||
        totalPages < 0 ||
        totalPages > MAX_PERIOD_LOOKUP_PAGES
      ) {
        throw new DbtSemanticLayerError(
          "provider_error",
          `dbt returned the period's dates with missing or invalid pagination (totalPages ${shapeOf(totalPages)}).`,
          false,
        );
      }
      const table = parseTable(first.jsonResult);
      for (let pageNum = 2; pageNum <= totalPages; pageNum += 1) {
        const page = await readPage(pageNum);
        if (page.status !== "SUCCESSFUL") {
          throw new DbtSemanticLayerError(
            "provider_error",
            "dbt stopped returning the period's dates partway through.",
            false,
          );
        }
        table.rows.push(...parseTable(page.jsonResult).rows);
      }
      return table;
    }
    if (!IN_PROGRESS_QUERY_STATUSES.has(status)) {
      throw new DbtSemanticLayerError(
        "provider_error",
        status
          ? `dbt Semantic Layer returned an unsupported query status (${safeDbtMessage(status)}).`
          : "dbt Semantic Layer returned no query status.",
        false,
      );
    }
    if (attempt < MAX_POLL_ATTEMPTS - 1) {
      await sleep(POLL_INTERVAL_MS, args.signal);
    }
  }
  throw new DbtSemanticLayerError(
    "connection_error",
    "dbt did not finish reading the period's dates in time. Retry the request.",
    false,
  );
}

// dbt's time spine owns custom calendars such as fiscal quarters, so a period's
// dates come from grouping its days by the period grain, never from Analytics.
async function resolveMetricPeriod(args: {
  connectionId: string;
  environmentId: string;
  signal: AbortSignal;
  metric: Record<string, unknown>;
  period: NonNullable<MetricQuerySpec["period"]>;
  today: string;
}): Promise<NonNullable<MetricQuerySpec["timeRange"]>> {
  const granularities = queryableGranularities(
    args.metric.queryableTimeGranularities,
  );
  const grain = listedGrain(granularities, args.period.grain);
  if (!grain) {
    fail(`The metric does not list the ${args.period.grain} grain.`, {
      errorCode: "dbt_metric_grain_unsupported",
      statusCode: 400,
    });
  }
  const dayGrain = listedGrain(granularities, "DAY") ?? "DAY";
  const windowStart = addDays(args.today, -PERIOD_LOOKUP_DAYS);
  // raw-sql-ok: MetricFlow filters are Jinja SQL strings; both dates come from the clock here.
  const created = await executeGraphQl({
    connectionId: args.connectionId,
    signal: args.signal,
    responseKind: "query",
    body: {
      query: CREATE_PERIOD_QUERY,
      variables: {
        environmentId: args.environmentId,
        groupBy: [
          { name: "metric_time", timeGranularity: dayGrain },
          { name: "metric_time", timeGranularity: grain },
        ],
        where: [
          {
            sql: `{{ TimeDimension('metric_time', 'day') }} >= '${windowStart}'`,
          },
          {
            sql: `{{ TimeDimension('metric_time', 'day') }} <= '${args.today}'`,
          },
        ],
        queryRowCap: MAX_METRIC_QUERY_ROWS,
      },
    },
  });
  const queryId = record(created.createQuery).queryId;
  if (typeof queryId !== "string" || !queryId.trim()) {
    throw new DbtSemanticLayerError(
      "provider_error",
      "dbt Semantic Layer did not return a query ID for the period's dates.",
      false,
    );
  }
  const table = await readPeriodRows({
    connectionId: args.connectionId,
    environmentId: args.environmentId,
    queryId,
    signal: args.signal,
  });
  const dayColumn = `metric_time__${dayGrain}`;
  const grainColumn = `metric_time__${grain}`;
  const periodByDay = new Map<string, string>();
  for (const row of table.rows) {
    const day = columnValue(row, table.fields, dayColumn);
    const value = columnValue(row, table.fields, grainColumn);
    // A missing value would cut a period short without anyone seeing it.
    if (
      typeof day !== "string" ||
      !/^\d{4}-\d{2}-\d{2}/.test(day) ||
      value === undefined ||
      value === null
    ) {
      throw new DbtSemanticLayerError(
        "provider_error",
        `dbt returned a day without both ${dayColumn} and ${grainColumn}.`,
        false,
      );
    }
    periodByDay.set(day.slice(0, 10), JSON.stringify(value));
  }
  // A period is the unbroken run of days sharing one value, so a label that
  // repeats every year (Q1, Q2) still yields one period.
  const periodStart = (end: string) => {
    const value = periodByDay.get(end);
    if (value === undefined) {
      throw new DbtSemanticLayerError(
        "provider_error",
        `dbt's time spine has no ${grain} for ${end}.`,
        false,
      );
    }
    let start = end;
    while (periodByDay.get(addDays(start, -1)) === value) {
      start = addDays(start, -1);
    }
    if (start <= windowStart) {
      throw new DbtSemanticLayerError(
        "provider_error",
        `A ${grain} period reaches past the ${PERIOD_LOOKUP_DAYS}-day lookup window, so its dates cannot be read.`,
        false,
      );
    }
    return start;
  };
  const currentStart = periodStart(args.today);
  if (args.period.which === "current") {
    return { startDate: currentStart, endDate: args.today };
  }
  const previousEnd = addDays(currentStart, -1);
  return { startDate: periodStart(previousEnd), endDate: previousEnd };
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timeout);
      reject(new Error("aborted"));
    };
    const timeout = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export default defineAction({
  description:
    "Query an exact owner-defined dbt Semantic Layer metric through the caller's workspace connection. " +
    "Choose a bounded inclusive date range up to 366 days for scalar queries or explicitly set allTime:true; grouped queries require a bounded range. " +
    "Daily-capable metrics accept exact dates; monthly-only metrics require complete calendar months. Unsupported filter grains return an explicit error. " +
    "When the metric lists a custom period grain such as fiscal_quarter, pass `period` instead of `timeRange` for this or last period: dbt supplies its dates and the returned querySpec carries them. " +
    "The action returns the metric definition, querySpec, and live rows with explicit permission, deployment, or connection states. Grouped time columns are returned as metric_time__<GRAIN>. A cumulative metric over a timeRange is grouped by metric_time automatically; its latest row is the current value. It cannot run dbt jobs or accept arbitrary GraphQL. " +
    "On `not_found`, search `find-data` for the exact name once; retry only with a different exact name it returns. On `ambiguous_metric`, list the matching names and ask which one is meant. " +
    "On `connection_selection_required`, pass a `connectionId` from its `connections` list. On a connection-required error, report the Settings step (Settings → Integrations) and do not answer with a different metric.",
  schema: z
    .object({
      metricName: z
        .string()
        .trim()
        .min(1)
        .max(128)
        .describe("Exact dbt Semantic Layer metric name, not a display label"),
      connectionId: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe(
          "Choose this when the workspace has multiple dbt connections",
        ),
      queryId: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9_-]{1,120}$/)
        .optional()
        .describe(
          "Resume polling with the query ID and matching nextPage cursor returned by this action",
        ),
      nextPage: z
        .string()
        .max(2_048)
        .regex(/^(?:metric-metadata-v2|metric-results-v5)\.[A-Za-z0-9_.-]+$/)
        .optional()
        .describe(
          "Continue an exact-name metadata search or metric result page; signed cursors preserve the search or query, connection, environment, grouping, and time scope",
        ),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .default(20)
        .describe(
          "Maximum rows per action response; defaults to 20 and is capped at 100. Each MetricFlow query is separately capped at 1,000 total rows.",
        ),
      groupBy: z
        .array(metricGroupBySchema)
        .min(1)
        .max(5)
        .optional()
        .describe(
          "Optional exact dbt dimension names to group by; grouped queries require timeRange and each dimension must appear in the selected metric metadata",
        ),
      timeRange: metricTimeRangeSchema
        .optional()
        .describe(
          `Inclusive metric_time date range in YYYY-MM-DD format; maximum ${MAX_METRIC_QUERY_DAYS} days. Metrics with MONTH but no DAY granularity require a full calendar-month range. Required for grouped queries and one of timeRange or allTime:true is required for scalar queries.`,
        ),
      allTime: z
        .literal(true)
        .optional()
        .describe(
          "Set to true only when the metric should cover all available time; scalar queries must pass this or a bounded timeRange, and it cannot be combined with timeRange.",
        ),
      period: metricPeriodSchema
        .optional()
        .describe(
          "This or the previous period on a grain the metric lists, such as fiscal_quarter; dbt supplies the dates. Use instead of timeRange and allTime.",
        ),
    })
    .strict()
    .superRefine(
      ({ queryId, nextPage, groupBy, timeRange, allTime, period }, context) => {
        const metadataCursorContinuation = nextPage?.startsWith(
          METRIC_METADATA_CURSOR_PREFIX,
        );
        const hasQueryScope =
          (groupBy?.length ?? 0) > 0 ||
          Boolean(timeRange) ||
          Boolean(allTime) ||
          Boolean(period);
        if (!queryId && !(metadataCursorContinuation && !hasQueryScope)) {
          const scopes = [timeRange, allTime, period].filter(Boolean).length;
          const hasInvalidTimeScope =
            scopes > 1 ||
            (groupBy?.length ? Boolean(allTime) || scopes === 0 : scopes === 0);
          if (hasInvalidTimeScope) {
            context.addIssue({
              code: "custom",
              path: ["timeRange"],
              message: groupBy?.length
                ? "Dimension-grouped MetricFlow queries require one bounded date range or period and cannot use allTime."
                : "Choose exactly one of a bounded timeRange, a period, or allTime:true for a scalar metric query.",
            });
          }
        }
        if (
          groupBy &&
          new Set(groupBy.map(({ name }) => name)).size !== groupBy.length
        ) {
          context.addIssue({
            code: "custom",
            path: ["groupBy"],
            message: "Each dbt dimension can appear only once in groupBy.",
          });
        }
        const resultCursor = Boolean(
          nextPage?.startsWith(METRIC_RESULT_CURSOR_PREFIX),
        );
        if (queryId && !resultCursor) {
          context.addIssue({
            code: "custom",
            path: ["nextPage"],
            message:
              "A queryId continuation requires its matching MetricFlow result-page cursor so the original grouping and time scope are preserved.",
          });
        }
        if (!queryId && resultCursor) {
          context.addIssue({
            code: "custom",
            path: ["queryId"],
            message: "A MetricFlow result page requires its queryId.",
          });
        }
        if (queryId && hasQueryScope) {
          context.addIssue({
            code: "custom",
            path: ["queryId"],
            message:
              "Continue a MetricFlow query with its queryId and nextPage cursor only; the cursor preserves its grouping and explicit time scope.",
          });
        }
      },
    ),
  outputSchema: queryMetricOutputSchema,
  readOnly: true,
  parallelSafe: true,
  grounding: true,
  mcpTool: true,
  http: { method: "POST" },
  run: async ({
    metricName,
    connectionId,
    queryId,
    nextPage,
    limit,
    groupBy,
    timeRange,
    allTime,
    period,
  }): Promise<z.input<typeof queryMetricOutputSchema>> => {
    const hasRequestedMetricQueryScope =
      (groupBy?.length ?? 0) > 0 ||
      Boolean(timeRange) ||
      Boolean(allTime) ||
      Boolean(period);
    const requestedMetadataQuerySpec = hasRequestedMetricQueryScope
      ? normalizedMetricQuerySpec(groupBy, timeRange, allTime, period)
      : null;
    const userEmail = getRequestUserEmail();
    if (!userEmail) {
      fail("An authenticated user is required to query dbt metrics.", {
        errorCode: "authentication_required",
        statusCode: 401,
      });
    }
    const orgId = getRequestOrgId() || null;
    // Choices come only from connections this caller may use, so a restricted
    // row cannot be listed, selected, or force a selection step.
    const connections = await resolveWorkspaceConnectionsForApp({
      appId: ANALYTICS_APP_ID,
      provider: "dbt",
      includeDisabled: true,
    });
    const isMetricResultCursor = nextPage?.startsWith(
      METRIC_RESULT_CURSOR_PREFIX,
    );
    const resultCursor = isMetricResultCursor
      ? decodeMetricResultCursor(nextPage!)
      : null;
    if (isMetricResultCursor && !resultCursor) {
      fail("The metric result cursor is invalid.", {
        errorCode: "invalid_metric_result_cursor",
        statusCode: 400,
      });
    }
    const isMetricMetadataCursor = nextPage?.startsWith(
      METRIC_METADATA_CURSOR_PREFIX,
    );
    const metadataCursor = isMetricMetadataCursor
      ? decodeMetricMetadataCursor(nextPage!)
      : null;
    if (isMetricMetadataCursor && !metadataCursor) {
      fail("The metric metadata cursor is invalid.", {
        errorCode: "invalid_metric_metadata_cursor",
        statusCode: 400,
      });
    }
    const selectedConnectionId =
      connectionId ??
      resultCursor?.connectionId ??
      metadataCursor?.connectionId;
    const selected = selectedConnectionId
      ? connections.find((connection) => connection.id === selectedConnectionId)
      : connections.length === 1
        ? connections[0]
        : null;
    if (!selected && connections.length > 1 && !selectedConnectionId) {
      // Asking for a choice among rows that cannot run a query only sends the user
      // round in a circle. Offer only the rows that are ready to query.
      if (!orgId) {
        return {
          status: "connection_error",
          metricName,
          message:
            "The active organization is unavailable, so dbt connection readiness cannot be checked. Restore the organization context before retrying.",
        };
      }
      const tokenConfigured = await tokenConfiguredFor(orgId);
      // A failed secret lookup is unknown, not a missing token, so it is not
      // reported as an unready connection.
      if (tokenConfigured === null) {
        return {
          status: "connection_error",
          metricName,
          message:
            "The dbt token could not be checked. Retry the request or check the workspace secrets.",
        };
      }
      if (!tokenConfigured) {
        throw new AgentConnectionRequiredError(
          "Add the dbt Semantic Layer token to this workspace connection, then retry.",
          { provider: "dbt", appId: ANALYTICS_APP_ID },
        );
      }
      const ready = connections.filter(
        (connection) => rowReadiness(connection, tokenConfigured) === "ready",
      );
      if (ready.length === 0) {
        return {
          status: "connection_unavailable",
          metricName,
          connection: { id: connections[0].id, label: connections[0].label },
          message:
            "None of the dbt workspace connections is ready. Check them in Settings → Integrations.",
        };
      }
      return {
        status: "connection_selection_required",
        message: "Choose a dbt workspace connection to run this metric.",
        connections: ready.map(({ id, label, status }) => ({
          id,
          label,
          status,
        })),
      };
    }
    if (!selected) {
      throw new AgentConnectionRequiredError(
        "Connect dbt Semantic Layer in Settings → Integrations to query this metric.",
        { provider: "dbt", appId: ANALYTICS_APP_ID },
      );
    }
    if (selected.status === "needs_reauth") {
      throw new AgentConnectionRequiredError(
        "Reconnect the selected dbt Semantic Layer workspace connection.",
        {
          provider: "dbt",
          reason: "reauthorize",
          appId: ANALYTICS_APP_ID,
        },
      );
    }
    if (selected.status === "error") {
      return {
        status: "connection_error",
        metricName,
        connection: { id: selected.id, label: selected.label },
        message:
          "The dbt workspace connection has an error. Check or reconnect it in Settings → Integrations.",
      };
    }
    if (selected.status !== "connected") {
      return {
        status: "connection_unavailable",
        metricName,
        connection: { id: selected.id, label: selected.label },
        message: "The selected dbt workspace connection is not ready yet.",
      };
    }

    const configuredEnvironmentId = selected.config[DBT_ENVIRONMENT_FIELD];
    const environmentId =
      typeof configuredEnvironmentId === "string"
        ? configuredEnvironmentId.trim()
        : "";
    if (!environmentId) {
      return {
        status: "connection_error",
        metricName,
        connection: { id: selected.id, label: selected.label },
        message:
          "Set the dbt environment ID for this workspace connection in Settings → Integrations, then retry.",
      };
    }
    if (!/^\d+$/.test(environmentId)) {
      fail("The dbt workspace connection has an invalid environment ID.", {
        errorCode: "dbt_environment_invalid",
        statusCode: 400,
      });
    }

    if (nextPage?.startsWith(METRIC_RESULT_CURSOR_PREFIX)) {
      if (
        !resultCursor ||
        !queryId ||
        resultCursor.metricName !== metricName ||
        resultCursor.queryId !== queryId ||
        resultCursor.connectionId !== selected.id ||
        resultCursor.environmentId !== environmentId
      ) {
        fail(
          "The metric result cursor is invalid or belongs to another query.",
          {
            errorCode: "invalid_metric_result_cursor",
            statusCode: 400,
          },
        );
      }
    }

    const requestedQuerySpec = resultCursor
      ? resultCursor.querySpec
      : (metadataCursor?.querySpec ??
        requestedMetadataQuerySpec ??
        metricQuerySpecSchema.parse({
          groupBy: groupBy ?? [],
          ...(timeRange ? { timeRange } : {}),
          ...(allTime ? { allTime } : {}),
          ...(period ? { period } : {}),
        }));
    let activeQuerySpec = resultCursor?.querySpec ?? requestedQuerySpec;

    const token = await resolveWorkspaceConnectionCredentialForApp({
      appId: ANALYTICS_APP_ID,
      provider: "dbt",
      key: "DBT_SEMANTIC_LAYER_TOKEN",
      connectionId: selected.id,
      userEmail,
      orgId,
    });
    if (token.status === "error") {
      return {
        status: "connection_error",
        metricName,
        connection: { id: selected.id, label: selected.label },
        message:
          "The dbt workspace token could not be read. Retry the request or repair the workspace connection.",
      };
    }
    if (!token.available || !token.value) {
      throw new AgentConnectionRequiredError(
        "Add the dbt Semantic Layer token to this workspace connection, then retry.",
        { provider: "dbt", appId: ANALYTICS_APP_ID },
      );
    }

    if (resultCursor && !verifyMetricResultCursor(resultCursor, token.value)) {
      fail("The metric result cursor signature is invalid.", {
        errorCode: "invalid_metric_result_cursor",
        statusCode: 400,
      });
    }
    if (
      metadataCursor &&
      (!verifyMetricMetadataCursor(metadataCursor, token.value) ||
        metadataCursor.metricName !== metricName.trim().toLowerCase() ||
        metadataCursor.connectionId !== selected.id ||
        metadataCursor.environmentId !== environmentId ||
        JSON.stringify(metadataCursor.querySpec) !==
          JSON.stringify(
            requestedMetadataQuerySpec ?? metadataCursor.querySpec,
          ))
    ) {
      fail(
        "The metric metadata cursor is invalid or belongs to another metric, connection, or environment.",
        {
          errorCode: "invalid_metric_metadata_cursor",
          statusCode: 400,
        },
      );
    }

    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 12_000);
    let activeQueryId = queryId;
    let initialResultPageCursor: string | undefined;
    let activeMetricDefinition = resultCursor?.metricDefinition;
    try {
      let metric: Record<string, unknown> = { name: metricName };
      if (!activeQueryId) {
        const exactMatches: Record<string, unknown>[] = [];
        const startPage = metadataCursor?.pageNum ?? 1;
        let pageCount = startPage - 1;
        let totalItems = metadataCursor?.of ?? 0;
        let totalPages = 0;
        let itemsSeen = 0;
        const finalPage = startPage + MAX_METADATA_PAGES - 1;
        while (pageCount < finalPage) {
          const lookup = await executeGraphQl({
            connectionId: selected.id,
            signal: controller.signal,
            responseKind: "metadata",
            body: {
              query: LOOKUP_METRIC,
              variables: {
                environmentId,
                search: metricName,
                pageNum: pageCount + 1,
              },
            },
          });
          const page = record(lookup.metricsPaginated);
          if (
            !Array.isArray(page.items) ||
            typeof page.totalItems !== "number" ||
            !Number.isSafeInteger(page.totalItems) ||
            page.totalItems < 0 ||
            typeof page.totalPages !== "number" ||
            !Number.isSafeInteger(page.totalPages) ||
            page.totalPages < 0 ||
            page.totalPages > 100_000
          ) {
            throw new DbtSemanticLayerError(
              "provider_error",
              `dbt Semantic Layer returned incomplete metric metadata pagination (items ${shapeOf(page.items)}, totalItems ${shapeOf(page.totalItems)}, totalPages ${shapeOf(page.totalPages)}).`,
              false,
            );
          }
          if (metadataCursor && page.totalItems !== metadataCursor.of) {
            fail(
              "The dbt metric catalog changed during pagination. Restart the exact-name search.",
              {
                errorCode: "dbt_metadata_cursor_stale",
                statusCode: 409,
              },
            );
          }
          const items = page.items;
          pageCount += 1;
          itemsSeen += items.length;
          totalItems = page.totalItems;
          totalPages = page.totalPages;
          exactMatches.push(
            ...items.map(record).filter((item) => item.name === metricName),
          );
          if (exactMatches.length || pageCount >= totalPages) break;
        }
        const searched = Math.min(
          totalItems,
          (metadataCursor?.searched ?? 0) + itemsSeen,
        );
        if (!exactMatches.length && pageCount < totalPages) {
          return {
            status: "metadata_truncated",
            metricName,
            searched,
            of: totalItems,
            truncated: true,
            nextPage: encodeMetricMetadataCursor(
              {
                metricName: metricName.trim().toLowerCase(),
                connectionId: selected.id,
                environmentId,
                pageNum: pageCount + 1,
                searched,
                of: totalItems,
                querySpec: requestedQuerySpec,
              },
              token.value,
            ),
            message:
              "The dbt metric search reached its page limit. Refine the exact metric name or continue from the next metadata page.",
          };
        }
        if (exactMatches.length !== 1) {
          if (exactMatches.length === 0) {
            const manifest = await executeGraphQl({
              connectionId: selected.id,
              signal: controller.signal,
              responseKind: "metadata",
              body: {
                query: COUNT_METRICS,
                variables: { environmentId },
              },
            });
            const totalItems = record(manifest.metricsPaginated).totalItems;
            if (
              typeof totalItems !== "number" ||
              !Number.isInteger(totalItems) ||
              totalItems < 0
            ) {
              throw new DbtSemanticLayerError(
                "provider_error",
                `dbt Semantic Layer returned an invalid semantic manifest count (totalItems ${shapeOf(record(manifest.metricsPaginated).totalItems)}).`,
                false,
              );
            }
            if (totalItems === 0) {
              return {
                status: "no_metrics_available",
                metricName,
                message:
                  "This dbt environment has no metrics available. Semantic models may still exist without metrics.",
              };
            }
          }
          return {
            status: exactMatches.length > 1 ? "ambiguous_metric" : "not_found",
            metricName,
            searched,
            of: totalItems,
          };
        }
        metric = exactMatches[0]!;
        activeMetricDefinition = metricDefinitionSummary(metricName, metric);
        if (!activeQueryId) {
          if (activeQuerySpec.period && !activeQuerySpec.timeRange) {
            activeQuerySpec = {
              ...activeQuerySpec,
              timeRange: await resolveMetricPeriod({
                connectionId: selected.id,
                environmentId,
                signal: controller.signal,
                metric,
                period: activeQuerySpec.period,
                today: new Date().toISOString().slice(0, 10),
              }),
            };
          }
          activeQuerySpec = withCumulativeMetricTime(metric, activeQuerySpec);
          const metricQuery = validateMetricQuerySpec(metric, activeQuerySpec);
          const created = await executeGraphQl({
            connectionId: selected.id,
            signal: controller.signal,
            responseKind: "query",
            body: {
              query: CREATE_METRIC_QUERY,
              variables: {
                environmentId,
                metricName,
                groupBy: metricQuery.groupBy.length
                  ? metricQuery.groupBy
                  : null,
                where: metricQuery.where.length ? metricQuery.where : null,
                queryRowCap: MAX_METRIC_QUERY_ROWS,
              },
            },
          });
          const returnedQueryId = record(created.createQuery).queryId;
          if (typeof returnedQueryId !== "string" || !returnedQueryId.trim()) {
            throw new DbtSemanticLayerError(
              "provider_error",
              "dbt Semantic Layer did not return a resumable metric query ID.",
            );
          }
          activeQueryId = returnedQueryId;
        }
      }

      initialResultPageCursor = encodeMetricResultCursor(
        {
          metricName,
          queryId: activeQueryId,
          connectionId: selected.id,
          environmentId,
          pageNum: 1,
          rowOffset: 0,
          rowsBeforePage: 0,
          querySpec: activeQuerySpec,
          ...(activeMetricDefinition
            ? { metricDefinition: activeMetricDefinition }
            : {}),
        },
        token.value,
      );
      const resultPageNum = resultCursor?.pageNum ?? 1;
      const resultRowOffset = resultCursor?.rowOffset ?? 0;
      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
        const response = await executeGraphQl({
          connectionId: selected.id,
          signal: controller.signal,
          responseKind: "result",
          body: {
            query: READ_METRIC_QUERY,
            variables: {
              environmentId,
              queryId: activeQueryId,
              pageNum: resultPageNum,
            },
          },
        });
        const query = record(response.query);
        const status = typeof query.status === "string" ? query.status : "";
        if (status === "FAILED") {
          const failure = classifyDbtFailure({
            errors: [{ message: query.error }],
          });
          if (failure) {
            return {
              status: failure.status,
              metricName,
              message: failure.message,
            };
          }
          return {
            status: "provider_error",
            metricName,
            connection: { id: selected.id, label: selected.label },
            message:
              safeDbtMessage(query.error) ||
              "MetricFlow marked this query as failed. Fix the reported issue, then start a new metric query.",
          };
        }
        if (status === "SUCCESSFUL") {
          const rows = parseRows(query.jsonResult);
          const totalPages = query.totalPages;
          if (
            typeof totalPages !== "number" ||
            !Number.isSafeInteger(totalPages) ||
            totalPages > 100_000
          ) {
            throw new DbtSemanticLayerError(
              "provider_error",
              "MetricFlow marked the query successful but returned missing or invalid pagination metadata. Start a new metric query after the dbt result is repaired.",
              false,
            );
          }
          if (totalPages < resultPageNum) {
            throw new DbtSemanticLayerError(
              "provider_error",
              "The MetricFlow result cursor points beyond the last available page. Start a new metric query.",
              false,
            );
          }
          const rowsBeforePage = resultCursor?.rowsBeforePage ?? 0;
          const queryRowsRemaining = MAX_METRIC_QUERY_ROWS - rowsBeforePage;
          const pageRows = rows.slice(0, queryRowsRemaining);
          if (resultRowOffset > 0 && resultRowOffset >= pageRows.length) {
            throw new DbtSemanticLayerError(
              "provider_error",
              "dbt Semantic Layer returned an invalid metric result page.",
              false,
            );
          }
          const resultRows = pageRows.slice(
            resultRowOffset,
            resultRowOffset + limit,
          );
          const nextRowOffset = resultRowOffset + resultRows.length;
          const rowsBeforeNextPage = rowsBeforePage + pageRows.length;
          const queryRowCapReached =
            rowsBeforeNextPage >= MAX_METRIC_QUERY_ROWS;
          const nextResultPage =
            nextRowOffset < pageRows.length
              ? encodeMetricResultCursor(
                  {
                    metricName,
                    queryId: activeQueryId,
                    connectionId: selected.id,
                    environmentId,
                    pageNum: resultPageNum,
                    rowOffset: nextRowOffset,
                    rowsBeforePage,
                    querySpec: activeQuerySpec,
                    ...(activeMetricDefinition
                      ? { metricDefinition: activeMetricDefinition }
                      : {}),
                  },
                  token.value,
                )
              : resultPageNum < totalPages && !queryRowCapReached
                ? encodeMetricResultCursor(
                    {
                      metricName,
                      queryId: activeQueryId,
                      connectionId: selected.id,
                      environmentId,
                      pageNum: resultPageNum + 1,
                      rowOffset: 0,
                      rowsBeforePage: rowsBeforeNextPage,
                      querySpec: activeQuerySpec,
                      ...(activeMetricDefinition
                        ? { metricDefinition: activeMetricDefinition }
                        : {}),
                    },
                    token.value,
                  )
                : undefined;
          return {
            status: "success",
            metricName,
            ...(activeMetricDefinition
              ? { metric: activeMetricDefinition }
              : {}),
            querySpec: activeQuerySpec,
            rows: resultRows,
            rowCount: resultRows.length,
            truncated: nextResultPage !== undefined || queryRowCapReached,
            ...(queryRowCapReached
              ? { truncationReason: "query_row_cap" as const }
              : {}),
            ...(nextResultPage ? { nextPage: nextResultPage } : {}),
            queryId: activeQueryId,
            connection: { id: selected.id, label: selected.label },
            source: "dbt-semantic-layer",
          };
        }
        if (!IN_PROGRESS_QUERY_STATUSES.has(status)) {
          throw new DbtSemanticLayerError(
            "provider_error",
            status
              ? `dbt Semantic Layer returned an unsupported query status (${safeDbtMessage(status)}).`
              : "dbt Semantic Layer returned no query status.",
            false,
          );
        }
        if (attempt < MAX_POLL_ATTEMPTS - 1) {
          await sleep(POLL_INTERVAL_MS, controller.signal);
        }
      }
      return {
        status: "pending",
        metricName,
        queryId: activeQueryId,
        nextPage: resultCursor ? nextPage! : initialResultPageCursor,
        querySpec: activeQuerySpec,
        ...(activeMetricDefinition ? { metric: activeMetricDefinition } : {}),
        message:
          "The MetricFlow query is still running. Call this action again with the same metricName, queryId, and returned nextPage cursor to continue polling.",
        connection: { id: selected.id, label: selected.label },
        source: "dbt-semantic-layer",
      };
    } catch (error) {
      if (error instanceof DbtSemanticLayerError) {
        const hasRecovery =
          error.recoverable &&
          Boolean(activeQueryId && initialResultPageCursor);
        const recovery = hasRecovery
          ? {
              queryId: activeQueryId!,
              nextPage: resultCursor ? nextPage! : initialResultPageCursor!,
              querySpec: activeQuerySpec,
              ...(activeMetricDefinition
                ? { metric: activeMetricDefinition }
                : {}),
            }
          : {};
        return {
          status: error.status,
          metricName,
          ...recovery,
          ...(error.status === "connection_error" ||
          error.status === "provider_error"
            ? { connection: { id: selected.id, label: selected.label } }
            : {}),
          message: hasRecovery
            ? `${error.message} Retry with the same metricName, queryId, and nextPage cursor to resume.`
            : error.message,
        };
      }
      if (error instanceof DbtRequestTimeoutError) {
        if (activeQueryId) {
          return {
            status: "pending",
            metricName,
            queryId: activeQueryId,
            nextPage: resultCursor ? nextPage! : initialResultPageCursor,
            querySpec: activeQuerySpec,
            ...(activeMetricDefinition
              ? { metric: activeMetricDefinition }
              : {}),
            message: `${error.message} Retry with the same queryId and nextPage cursor to resume.`,
            connection: { id: selected.id, label: selected.label },
            source: "dbt-semantic-layer",
          };
        }
        return {
          status: "connection_error",
          metricName,
          connection: { id: selected.id, label: selected.label },
          message:
            "The dbt Semantic Layer request timed out before a resumable query ID was received. Retry the metric request.",
        };
      }
      if (controller.signal.aborted) {
        if (activeQueryId) {
          return {
            status: "pending",
            metricName,
            queryId: activeQueryId,
            nextPage: resultCursor ? nextPage! : initialResultPageCursor,
            querySpec: activeQuerySpec,
            ...(activeMetricDefinition
              ? { metric: activeMetricDefinition }
              : {}),
            message:
              "The MetricFlow query exceeded the action time budget. Retry with the same queryId and nextPage cursor to resume.",
            connection: { id: selected.id, label: selected.label },
            source: "dbt-semantic-layer",
          };
        }
        return {
          status: "connection_error",
          metricName,
          connection: { id: selected.id, label: selected.label },
          message:
            "The dbt Semantic Layer request exceeded the action time budget before a resumable query ID was received. Retry the metric request.",
        };
      }
      throw error;
    } finally {
      clearTimeout(deadline);
    }
  },
});
