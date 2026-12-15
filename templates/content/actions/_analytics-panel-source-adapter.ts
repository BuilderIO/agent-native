import { fail } from "@agent-native/core/action";
import {
  analyticsPanelRowsSchema,
  checkEmbedAudience,
  parseAnalyticsPanelLink,
  type AnalyticsPanelRowCell,
  type AnalyticsPanelRows,
  type EmbedVisibility,
} from "@agent-native/core/shared";

import {
  collectionRowPagesAudience,
  widerAudience,
} from "../server/lib/analytics-chart-sharing.js";
import {
  analyticsLinkOrigins,
  requestAnalytics,
} from "../server/lib/analytics-peer.js";
import {
  ANALYTICS_PANEL_SOURCE_TYPE,
  analyticsPanelSourceTable,
  parseAnalyticsPanelSourceTable,
} from "../shared/analytics-panel-source.js";
import type {
  BuilderCmsModelFieldSummary,
  DocumentPropertyValue,
} from "../shared/api.js";
import type { BuilderCmsSourceEntry } from "./_builder-cms-source-adapter.js";
import type { ContentDatabaseSourceReadResult } from "./_content-database-source-adapters.js";
import {
  authorizeEmbedPage,
  visibilityForPageOrganization,
  type EmbedPage,
} from "./_embed-page-access.js";

export const ANALYTICS_SOURCE_BATCH_ROWS = 1000;
export const ANALYTICS_SOURCE_MAX_ROWS = 5000;
const ANALYTICS_SOURCE_REQUEST_TIMEOUT_MS = 58_000;

const ISO_DATE =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const HTTP_URL = /^https?:\/\/\S+$/i;

type ColumnType = "number" | "checkbox" | "date" | "url" | "text";

function columnType(values: readonly AnalyticsPanelRowCell[]): ColumnType {
  const present = values.filter((value) => value !== null && value !== "");
  if (present.length === 0) return "text";
  if (present.every((value) => typeof value === "number")) return "number";
  if (present.every((value) => typeof value === "boolean")) return "checkbox";
  if (
    present.every((value) => typeof value === "string" && ISO_DATE.test(value))
  )
    return "date";
  if (
    present.every((value) => typeof value === "string" && HTTP_URL.test(value))
  )
    return "url";
  return "text";
}

function cellValue(
  value: AnalyticsPanelRowCell,
  type: ColumnType,
): DocumentPropertyValue {
  if (value === null) return null;
  if (type === "date" && typeof value === "string") {
    return {
      start: value,
      end: null,
      includeTime: value.length > 10,
    };
  }
  if (type === "text" && typeof value !== "string") return String(value);
  return value;
}

function columnLabel(column: string, labels: Record<string, string>): string {
  const label = labels[column]?.trim();
  if (label) return label;
  const words = column.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : column;
}

function uniqueColumn(
  columns: readonly string[],
  rows: readonly (readonly AnalyticsPanelRowCell[])[],
): number | null {
  if (rows.length === 0) return null;
  for (let index = 0; index < columns.length; index++) {
    const seen = new Set<string>();
    const unique = rows.every((row) => {
      const value = index < row.length ? row[index] : undefined;
      if (value === null || value === undefined || value === "") return false;
      const key = String(value);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (unique) return index;
  }
  return null;
}

function analyticsRefusal(
  message: string,
  errorCode: string,
  statusCode: number,
  details?: Record<string, unknown>,
): never {
  fail(message, { errorCode, statusCode, ...(details ? { details } : {}) });
}

const COLLECTION_REFUSALS = {
  signedOut: {
    message: "Sign in to read Analytics panels into a collection.",
    errorCode: "analytics_source_signed_out",
  },
  editRequired: {
    message:
      "Only the collection's editors can add or refresh its Analytics panel.",
    errorCode: "analytics_source_edit_required",
  },
};

async function readBatch(
  request: NonNullable<ReturnType<typeof parseAnalyticsPanelSourceTable>>,
  offset: number,
  orgId: string | null,
): Promise<AnalyticsPanelRows> {
  const answer = await requestAnalytics(
    "read-dashboard-panel-rows",
    { ...request, offset, limit: ANALYTICS_SOURCE_BATCH_ROWS },
    analyticsPanelRowsSchema,
    ANALYTICS_SOURCE_REQUEST_TIMEOUT_MS,
    orgId,
  );
  if (!answer.ok) {
    analyticsRefusal(answer.message, answer.code, 502, {
      dashboardAudienceUnknown: true,
    });
  }
  return answer.data;
}

export function analyticsPanelSourceTableFromInput(
  value: string,
): string | null {
  const request =
    parseAnalyticsPanelSourceTable(value) ??
    parseAnalyticsPanelLink(value, analyticsLinkOrigins());
  return request ? analyticsPanelSourceTable(request) : null;
}

export function analyticsPanelSourceName(
  metadata: Record<string, unknown> | undefined,
): string | null {
  const panel = metadata?.panel;
  if (!panel || typeof panel !== "object") return null;
  const title = (panel as { title?: unknown }).title;
  return typeof title === "string" && title.trim()
    ? title.trim().slice(0, 200)
    : null;
}

export function analyticsMatchColumnProblem(args: {
  fields: readonly BuilderCmsModelFieldSummary[];
  keyField: string;
  metadata: Record<string, unknown> | undefined;
}): string | null {
  if (args.fields.some((field) => field.name === args.keyField)) return null;
  return `The ${analyticsPanelSourceName(args.metadata) ?? "Analytics"} panel has no ${args.keyField} column to match rows on. Pick one of its columns as the match key.`;
}

export function analyticsJoinColumnProblem(args: {
  metadata: Record<string, unknown>;
  fields: readonly BuilderCmsModelFieldSummary[];
  panelTitle: string;
}): string | null {
  const federation = args.metadata.federation;
  const keyField =
    federation && typeof federation === "object"
      ? (federation as { keyField?: unknown }).keyField
      : undefined;
  if (
    typeof keyField !== "string" ||
    !keyField ||
    args.fields.some((field) => field.name === keyField)
  ) {
    return null;
  }
  return `The ${args.panelTitle} panel no longer has the ${keyField} column this collection matches its rows on, so its rows stay as they were. Add the column back in Analytics, or remove this source and add the panel again with another match key.`;
}

export function analyticsPanelAudienceProblem(args: {
  collection: Pick<EmbedPage, "visibility" | "orgId" | "authorityOrgId">;
  dashboard: { title: string; visibility: EmbedVisibility };
}): string | null {
  const { verdict } = checkEmbedAudience({
    action: "insert",
    page: args.collection.visibility,
    source: visibilityForPageOrganization(
      args.dashboard.visibility,
      args.collection,
    ),
    strict: true,
  });
  return verdict === "ok" ? null : audienceProblemMessage(args.dashboard.title);
}

function audienceProblemMessage(dashboardTitle: string): string {
  return `More people can open this collection, or one of its row pages, than the ${dashboardTitle} dashboard. A collection lists the panel's rows, so it can't reach more people than its dashboard. Narrow that sharing, or share the dashboard more widely in Analytics first.`;
}

async function collectionReach(
  documentId: string,
  collection: EmbedPage,
): Promise<EmbedPage> {
  return {
    ...collection,
    visibility: widerAudience(
      collection.visibility,
      await collectionRowPagesAudience(documentId),
    ),
  };
}

export async function analyticsSourceStillFits(args: {
  documentId: string;
  metadata: Record<string, unknown>;
}): Promise<string | null> {
  const collection = await authorizeEmbedPage(
    args.documentId,
    "editor",
    COLLECTION_REFUSALS,
  );
  const audience = args.metadata.dashboardAudience;
  const { verdict } = checkEmbedAudience({
    action: "insert",
    page: (await collectionReach(args.documentId, collection)).visibility,
    source: audience === "public" || audience === "org" ? audience : "private",
    strict: true,
  });
  if (verdict === "ok") return null;
  const dashboard = args.metadata.dashboard;
  const title =
    dashboard && typeof dashboard === "object"
      ? (dashboard as { title?: unknown }).title
      : undefined;
  return audienceProblemMessage(
    typeof title === "string" && title.trim() ? title.trim() : "Analytics",
  );
}

export async function readAnalyticsPanelSource(args: {
  sourceTable: string;
  limit: number;
  offset: number;
  fullRefresh?: boolean;
  continueFrom?: string | undefined;
  documentId?: string | undefined;
}): Promise<ContentDatabaseSourceReadResult> {
  const request = parseAnalyticsPanelSourceTable(args.sourceTable);
  if (!request) {
    analyticsRefusal(
      "This source doesn't name an Analytics panel. Add it again from the panel's copied link.",
      "analytics_source_invalid",
      400,
    );
  }
  const collection = args.documentId
    ? await authorizeEmbedPage(args.documentId, "editor", COLLECTION_REFUSALS)
    : null;
  const orgId = collection?.authorityOrgId ?? null;

  const first = await readBatch(request, 0, orgId);
  if (collection && args.documentId) {
    const problem = analyticsPanelAudienceProblem({
      collection: await collectionReach(args.documentId, collection),
      dashboard: first.dashboard,
    });
    if (problem) {
      analyticsRefusal(problem, "analytics_source_too_wide", 403, {
        dashboardAudience: visibilityForPageOrganization(
          first.dashboard.visibility,
          collection,
        ),
      });
    }
  }
  const rows = [...first.rows];
  let truncated = first.truncated;
  const cap = Math.min(ANALYTICS_SOURCE_MAX_ROWS, Math.max(1, args.limit));
  let nextOffset = first.nextOffset;
  while (nextOffset !== null && rows.length < cap) {
    const batch = await readBatch(request, nextOffset, orgId);
    if (
      batch.panel.fingerprint !== first.panel.fingerprint ||
      batch.resultFingerprint !== first.resultFingerprint ||
      batch.totalRows !== first.totalRows ||
      batch.dashboard.visibility !== first.dashboard.visibility ||
      batch.columns.join("\u0000") !== first.columns.join("\u0000")
    ) {
      analyticsRefusal(
        "The Analytics panel changed while its rows were being read. Refresh again.",
        "analytics_source_changed",
        409,
      );
    }
    rows.push(...batch.rows);
    truncated ||= batch.truncated;
    nextOffset = batch.nextOffset;
  }
  const kept = rows.slice(0, cap);
  const hasMore = nextOffset !== null || rows.length > cap;

  const labels = first.labels ?? {};
  const types = first.columns.map((_, index) =>
    columnType(kept.map((row) => row[index] ?? null)),
  );
  const fields: BuilderCmsModelFieldSummary[] = first.columns.map(
    (column, index) => ({
      name: column,
      label: columnLabel(column, labels),
      type: types[index] ?? "text",
      required: false,
    }),
  );
  const keyIndex = uniqueColumn(first.columns, kept);
  const titleIndex = types.findIndex(
    (type) => type === "text" || type === "url",
  );
  const entries: BuilderCmsSourceEntry[] = kept.map((row, index) => {
    const id = keyIndex === null ? `row-${index + 1}` : String(row[keyIndex]);
    const titleCell = titleIndex < 0 ? null : row[titleIndex];
    return {
      id,
      model: args.sourceTable,
      title: typeof titleCell === "string" && titleCell.trim() ? titleCell : id,
      urlPath: "",
      updatedAt: first.capturedAt,
      sourceValues: Object.fromEntries(
        first.columns.map((column, columnIndex) => [
          column,
          cellValue(row[columnIndex] ?? null, types[columnIndex] ?? "text"),
        ]),
      ),
    };
  });

  return {
    state: "live",
    entries,
    fields,
    fetchedAt: first.capturedAt,
    message: null,
    metadata: {
      provider: "analytics",
      sourceType: ANALYTICS_PANEL_SOURCE_TYPE,
      dashboard: first.dashboard,
      dashboardAudience: collection
        ? visibilityForPageOrganization(first.dashboard.visibility, collection)
        : null,
      panel: first.panel,
      filters: first.filters,
      filterSummary: first.filterSummary ?? null,
      totalRows: first.totalRows,
      fetchedRowCount: kept.length,
      rowKeyColumn: keyIndex === null ? null : first.columns[keyIndex],
      hasMore,
      truncated,
    },
  };
}
