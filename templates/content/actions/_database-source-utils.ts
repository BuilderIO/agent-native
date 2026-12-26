import { createHash } from "node:crypto";

import { fail, isActionContractError } from "@agent-native/core/action";
import { isTransientDatabaseError } from "@agent-native/core/db";
import { isEmbedCopyDue } from "@agent-native/core/shared";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { announceContentRecordsCreated } from "../server/lib/content-record-events.js";
import {
  assertUnswitchedCollectionRows,
  isUnsupportedBodyWriter,
  lockLegacyBodyWrites,
} from "../server/lib/document-body-revision.js";
import { firstRow } from "../server/lib/first-row.js";
import { syncPageLinks, syncPageLinksMany } from "../server/lib/page-links.js";
import { analyticsSourceStatus } from "../shared/analytics-panel-source.js";
import type {
  ContentDatabase,
  ContentDatabaseBodyHydration,
  ContentDatabaseBodyHydrationSummary,
  ContentDatabaseItem,
  ContentDatabaseSource,
  ContentDatabaseSourceBodyChange,
  ContentDatabaseSourceCapabilities,
  ContentDatabaseSourceChangeDirection,
  ContentDatabaseSourceChangeKind,
  ContentDatabaseSourceConflictState,
  ContentDatabaseSourceChangeState,
  ContentDatabaseSourceChangeSet,
  ContentDatabaseSourceExecution,
  ContentDatabaseSourceExecutionState,
  ContentDatabaseSourceFederation,
  ContentDatabaseSourceFieldChange,
  ContentDatabaseSourceFieldMapping,
  ContentDatabaseSourceFreshness,
  ContentDatabaseSourcePushMode,
  ContentDatabaseSourceReviewDecision,
  ContentDatabaseSourceReviewEvent,
  ContentDatabaseSourceRiskLevel,
  ContentDatabaseSourceRow,
  ContentDatabaseSourceSyncState,
  ContentDatabaseSourceType,
  BuilderCmsModelFieldSummary,
  DocumentProperty,
  DocumentPropertyOptions,
  DocumentPropertyValue,
} from "../shared/api.js";
import {
  builderBlocksHash,
  builderBlocksToReadableMarkdown,
  builderEntryBlocks,
  builderEntryToReadableMdxBundle,
  builderEntryToMdxBundle,
  builderReadableBodyToBuilderBlocks,
  builderMdxBodyToBuilderBlocks,
} from "../shared/builder-mdx.js";
import { keepRuledOptions } from "../shared/column-rules.js";
import {
  documentPropertyDateTimestamp,
  isDocumentPropertyDateValue,
  normalizePropertyValueWithOptions,
  parsePropertyOptions,
  parsePropertyValue,
  serializePropertyOptions,
  serializePropertyValue,
  type DocumentPropertyOption,
  type DocumentPropertyOptionColor,
} from "../shared/properties.js";
import { sanitizeNormalizationFormula } from "../shared/properties.js";
import {
  parseContentDatabaseSourceFieldReadOnly,
  parseContentDatabaseSourceWriteOwner,
} from "../shared/source-field-policy.js";
import {
  bulkChunkSizeForColumnCount,
  chunks,
  processWithConcurrency,
} from "./_batch-utils.js";
import {
  githubPullRequestsSourceCapabilities,
  githubPullRequestsSourceStatus,
} from "./_github-pull-requests-metadata.js";
import {
  githubSourceCapabilities,
  githubSourceStatus,
} from "./_github-source-metadata.js";
import {
  LOCAL_FOLDER_SOURCE_TYPE,
  localFolderSourceIdentityFromMetadata,
} from "./_local-folder-source.js";
export { bulkChunkSizeForColumnCount } from "./_batch-utils.js";
import { BUILDER_ARTICLE_AUTOSAVE_UNSETTLED_EXECUTION_STATES } from "./_builder-article-autosave-rules.js";
import {
  builderExecutionPayloadReference,
  isBuilderPrivatePayloadBoundToSource,
  enqueueBuilderPrivatePayloadCleanup,
  readBuilderExecutionPayload,
} from "./_builder-cms-blob-custody.js";
import {
  BuilderCmsContentEntryReadError,
  RETRYABLE_BUILDER_SOURCE_BINDING_ERRORS,
  readBuilderCmsContentEntryResult,
  readBuilderCmsContentEntries,
  readBuilderCmsModelFields,
  type BuilderCmsReadProgress,
  type BuilderCmsReadResult,
  type BuilderCmsReadState,
} from "./_builder-cms-read-client.js";
import {
  BUILDER_CMS_BODY_BASELINE_KEYS,
  BUILDER_CMS_BODY_BLOCK_COUNT_KEY,
  BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  BUILDER_CMS_BODY_CONTENT_KEY,
  BUILDER_CMS_BODY_LAST_UPDATED_KEY,
  BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
  BUILDER_CMS_BODY_READABLE_MAP_KEY,
  BUILDER_CMS_BODY_SIDECARS_KEY,
  BUILDER_CMS_FIXTURE_ROW_PROVENANCE,
  buildBuilderCmsFixtureEntry,
  builderCmsBodyKnownEmpty,
  builderCmsQualifiedId,
  builderCmsReferenceIdKey,
  builderCmsReferenceIdSourceValues,
  builderCmsSourceFieldKey,
  builderCmsSourceMetadata,
  builderCmsSourceRowIdentity,
  builderCmsSourceRowIdentityState,
  type BuilderCmsSourceEntry,
  type ExistingBuilderSourceRowIdentity,
} from "./_builder-cms-source-adapter.js";
import {
  builderCmsBodyStillSavedOver,
  builderCmsLiveBaselineValues,
  builderCmsLiveBodyBaseline,
  builderSourceValuesKeepingUnpublishedChanges,
  builderCmsEditConflictKey,
  BUILDER_CMS_EDIT_CONFLICTS_KEY,
  BUILDER_CMS_TITLE_CONFLICT_KEY,
  readBuilderCmsEditConflicts,
  readBuilderCmsPublicationIntent,
  readBuilderCmsUnpublishedChanges,
  withBuilderCmsEditConflicts,
} from "./_builder-cms-unpublished-changes.js";
import {
  builderCmsWriteModeConfirmed,
  builderCmsWriteSettingsFromJson,
  mergeBuilderCmsWriteSettingsIntoJson,
} from "./_builder-cms-write-settings.js";
import { assertNoActiveBuilderSourceExecutions } from "./_builder-source-execution-guard.js";
import {
  clearBuilderStatusValues,
  ensureBuilderStatusProperty,
  removeBuilderStatusPropertyWithoutSource,
  writeBuilderStatusValues,
} from "./_builder-status-property.js";
import { columnRuleDefinitions } from "./_column-rules.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import { ensureDocumentsFilesMembership } from "./_content-files.js";
import {
  organizationContentSpaceId,
  provisionContentSpaces,
} from "./_content-spaces.js";
import {
  enqueueRowCreatedWebhooks,
  enqueueSourceSyncedWebhooks,
  sendQueuedContentWebhooks,
  type ContentSourceSyncTrigger,
} from "./_content-webhooks.js";
import {
  lockDatabaseMemberships,
  lockExistingDatabaseMemberships,
} from "./_database-membership-lock.js";
import { ensureFilesSystemPropertyDefinitions } from "./_files-system-properties.js";
import {
  keepInteractiveHtmlBlocks,
  withPublishedInteractiveHtmlLinks,
} from "./_interactive-html-blocks.js";
import {
  createAppendPositionAllocator,
  databaseItemsPositionScope,
  documentsPositionScope,
  nextAppendPosition,
  propertyDefinitionsPositionScope,
  withPositionLock,
} from "./_position-utils.js";
import { listPropertiesForDatabase, nanoid } from "./_property-utils.js";
import { lockDocumentRows, sortRowIds } from "./_row-lock-order.js";
import { isEffectivelyEmptyDocumentContent } from "./update-document.js";

type ContentDatabaseRow = typeof schema.contentDatabases.$inferSelect;
type ContentDatabaseSourceRowDb =
  typeof schema.contentDatabaseSources.$inferSelect;
type ContentDatabaseSourceFieldRowDb =
  typeof schema.contentDatabaseSourceFields.$inferSelect;
type ContentDatabaseSourceRecordRowDb =
  typeof schema.contentDatabaseSourceRows.$inferSelect;
type ContentDatabaseItemRowDb = typeof schema.contentDatabaseItems.$inferSelect;
type ContentDatabaseBodyHydrationQueueRowDb =
  typeof schema.contentDatabaseBodyHydrationQueue.$inferSelect;
type ContentDatabaseSourceChangeSetRowDb =
  typeof schema.contentDatabaseSourceChangeSets.$inferSelect;
type ContentDatabaseSourceChangeReviewRowDb =
  typeof schema.contentDatabaseSourceChangeReviews.$inferSelect;
type ContentDatabaseSourceExecutionRowDb =
  typeof schema.contentDatabaseSourceExecutions.$inferSelect;

function stableBuilderImportId(
  prefix: "builder-doc" | "builder-item" | "builder-row",
  parts: readonly string[],
) {
  return `${prefix}_${createHash("sha256")
    .update(parts.join("\0"))
    .digest("base64url")
    .slice(0, 24)}`;
}

export function builderCmsImportIds(args: {
  ownerEmail: string;
  databaseId: string;
  sourceTable: string;
  entryId: string;
}) {
  const identity = [
    args.ownerEmail,
    args.databaseId,
    args.sourceTable,
    args.entryId,
  ];
  return {
    documentId: stableBuilderImportId("builder-doc", identity),
    itemId: stableBuilderImportId("builder-item", identity),
  };
}

const DEFAULT_SOURCE_CAPABILITIES: ContentDatabaseSourceCapabilities = {
  canRefresh: true,
  canCreateChangeSets: true,
  canWriteFields: false,
  canWriteBody: false,
  canPush: false,
  canPull: false,
  canPublish: false,
  canDelete: false,
  canStageLocalRevision: false,
  liveWritesEnabled: false,
  readOnlyRefresh: true,
};

type SourceMetadataRecord = {
  primaryKey?: string;
  titleField?: string;
  naturalKeyField?: string | null;
  pushMode?: ContentDatabaseSourcePushMode;
  pushModeLabel?: string | null;
  pushModeDescription?: string | null;
  writeMode?: ContentDatabaseSource["metadata"]["writeMode"];
  writeModeModel?: string | null;
  allowPublicationTransitions?: boolean;
  notes?: string | null;
  readMode?: string | null;
  connectionId?: string | null;
  connectionLabel?: string | null;
  builderSpacePublicKey?: string | null;
  truthPolicy?: ContentDatabaseSource["metadata"]["truthPolicy"];
  syncPolicy?: "manual" | "keep_in_sync";
  liveBridgeEnabled?: boolean;
  localIdentity?: unknown;
  liveReadConfigured?: boolean;
  lastReadEntryCount?: number;
  lastReadMatchedRowCount?: number;
  lastReadLimit?: number;
  lastReadFetchedEntryCount?: number;
  lastReadCollectionCount?: number;
  lastReadPartial?: boolean;
  lastReadHasMore?: boolean;
  lastReadNextOffset?: number;
  lastReadNextCursor?: string;
  lastReadSuspiciousEmpty?: boolean;
  activeReadSourceRowIds?: string[];
  activeReadStartedAt?: string;
  initialImportPending?: true;
  sourceFetchState?: "idle" | "fetching" | "error";
  builderContinuationClaimId?: string;
  builderContinuationClaimOffset?: number;
  builderContinuationClaimedAt?: string;
  readOnlyRefreshClaimId?: string;
  analyticsRefreshAttemptAt?: number;
  readOnlyRefreshClaimedAt?: string;
  allowDraftWrites?: boolean;
  allowPublishWrites?: boolean;
  allowedWriteModes?: ContentDatabaseSourcePushMode[];
  federation?: ContentDatabaseSourceFederation;
  builderModelFields?: BuilderCmsModelFieldSummary[];
};

function parseObject<T extends object>(
  value: string | null | undefined,
): T | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as T)
      : null;
  } catch {
    return null;
  }
}

type ContentDatabaseSourceMetadataMutationRow = Pick<
  ContentDatabaseSourceRowDb,
  | "capabilitiesJson"
  | "metadataJson"
  | "sourceTable"
  | "sourceType"
  | "lastSourceUpdatedAt"
>;

type ContentDatabaseSourceMetadataMutationPatch = Pick<
  ContentDatabaseSourceRowDb,
  "metadataJson"
> &
  Partial<
    Pick<
      ContentDatabaseSourceRowDb,
      | "capabilitiesJson"
      | "syncState"
      | "freshness"
      | "lastRefreshedAt"
      | "lastSourceUpdatedAt"
      | "lastError"
    >
  >;

type SourceTransaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

export async function mutateContentDatabaseSourceMetadata(args: {
  tx?: SourceTransaction | undefined;
  sourceId: string;
  now: string;
  buildPatch: (
    current: ContentDatabaseSourceMetadataMutationRow,
  ) =>
    | ContentDatabaseSourceMetadataMutationPatch
    | Promise<ContentDatabaseSourceMetadataMutationPatch>;
  failureMessage?: string;
}) {
  const db = args.tx ?? getDb();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [current] = await db
      .select({
        capabilitiesJson: schema.contentDatabaseSources.capabilitiesJson,
        metadataJson: schema.contentDatabaseSources.metadataJson,
        sourceTable: schema.contentDatabaseSources.sourceTable,
        sourceType: schema.contentDatabaseSources.sourceType,
        lastSourceUpdatedAt: schema.contentDatabaseSources.lastSourceUpdatedAt,
      })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId))
      .limit(1);
    if (!current) throw new Error("Content database source not found.");

    const patch = await args.buildPatch(current);
    const updated = await db
      .update(schema.contentDatabaseSources)
      .set({ ...patch, updatedAt: args.now })
      .where(
        and(
          eq(schema.contentDatabaseSources.id, args.sourceId),
          eq(schema.contentDatabaseSources.sourceTable, current.sourceTable),
          eq(
            schema.contentDatabaseSources.capabilitiesJson,
            current.capabilitiesJson,
          ),
          current.metadataJson === null
            ? isNull(schema.contentDatabaseSources.metadataJson)
            : eq(
                schema.contentDatabaseSources.metadataJson,
                current.metadataJson,
              ),
        ),
      )
      .returning({ id: schema.contentDatabaseSources.id });
    if (updated.length > 0) return;
  }
  throw new Error(
    args.failureMessage ??
      "Content database source metadata changed repeatedly; retry the action.",
  );
}

export function builderCmsSourceContinuationIsCurrent(
  metadataJson: string | null | undefined,
  expectedOffset: number,
) {
  const metadata = parseObject<SourceMetadataRecord>(metadataJson);
  return (
    metadata?.sourceFetchState === "fetching" &&
    metadata.lastReadHasMore === true &&
    expectedOffset > 0 &&
    metadata.lastReadNextOffset === expectedOffset &&
    Array.isArray(metadata.activeReadSourceRowIds) &&
    metadata.activeReadSourceRowIds.length > 0 &&
    metadata.activeReadSourceRowIds.every((id) => typeof id === "string")
  );
}

export const BUILDER_CMS_REFRESH_CLAIM_LEASE_MS = 30 * 60 * 1000;

export async function claimBuilderCmsSourceRefresh(args: {
  source: ContentDatabaseSourceRowDb;
  expectedOffset?: number;
  now?: string;
}) {
  const metadata =
    parseObject<SourceMetadataRecord>(args.source.metadataJson) ?? {};
  const now = args.now ?? new Date().toISOString();
  const claimedAt = metadata.builderContinuationClaimedAt
    ? Date.parse(metadata.builderContinuationClaimedAt)
    : Number.NaN;
  const activeClaim =
    !!metadata.builderContinuationClaimId &&
    Number.isFinite(claimedAt) &&
    Date.parse(now) - claimedAt < BUILDER_CMS_REFRESH_CLAIM_LEASE_MS;
  if (
    activeClaim ||
    (args.expectedOffset !== undefined &&
      !builderCmsSourceContinuationIsCurrent(
        args.source.metadataJson,
        args.expectedOffset,
      ))
  ) {
    return null;
  }

  const claimId = nanoid();
  const claimedMetadataJson = JSON.stringify({
    ...metadata,
    builderContinuationClaimId: claimId,
    builderContinuationClaimOffset: args.expectedOffset,
    builderContinuationClaimedAt: now,
  });
  const [claimed] = await getDb()
    .update(schema.contentDatabaseSources)
    .set({ metadataJson: claimedMetadataJson })
    .where(
      and(
        eq(schema.contentDatabaseSources.id, args.source.id),
        args.source.metadataJson === null
          ? isNull(schema.contentDatabaseSources.metadataJson)
          : eq(
              schema.contentDatabaseSources.metadataJson,
              args.source.metadataJson,
            ),
      ),
    )
    .returning();
  return claimed ? { source: claimed, claimId } : null;
}

export async function releaseBuilderCmsSourceRefreshClaim(args: {
  sourceId: string;
  claimId: string;
}) {
  const db = getDb();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [current] = await db
      .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId))
      .limit(1);
    const metadata = parseObject<SourceMetadataRecord>(current?.metadataJson);
    if (!metadata || metadata.builderContinuationClaimId !== args.claimId) {
      return false;
    }
    delete metadata.builderContinuationClaimId;
    delete metadata.builderContinuationClaimOffset;
    delete metadata.builderContinuationClaimedAt;
    const nextMetadataJson = JSON.stringify(metadata);
    const released = await db
      .update(schema.contentDatabaseSources)
      .set({ metadataJson: nextMetadataJson })
      .where(
        and(
          eq(schema.contentDatabaseSources.id, args.sourceId),
          eq(schema.contentDatabaseSources.metadataJson, current.metadataJson!),
        ),
      )
      .returning({ id: schema.contentDatabaseSources.id });
    if (released.length > 0) return true;
  }
  return false;
}

export async function renewBuilderCmsSourceRefreshClaim(args: {
  sourceId: string;
  claimId: string;
  now?: string;
}) {
  const db = getDb();
  const now = args.now ?? new Date().toISOString();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [current] = await db
      .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId))
      .limit(1);
    const metadata = parseObject<SourceMetadataRecord>(current?.metadataJson);
    if (!metadata || metadata.builderContinuationClaimId !== args.claimId) {
      return false;
    }
    metadata.builderContinuationClaimedAt = now;
    const nextMetadataJson = JSON.stringify(metadata);
    const renewed = await db
      .update(schema.contentDatabaseSources)
      .set({ metadataJson: nextMetadataJson })
      .where(
        and(
          eq(schema.contentDatabaseSources.id, args.sourceId),
          eq(schema.contentDatabaseSources.metadataJson, current.metadataJson!),
        ),
      )
      .returning({ id: schema.contentDatabaseSources.id });
    if (renewed.length > 0) return true;
  }
  return false;
}

export const READ_ONLY_SOURCE_REFRESH_CLAIM_LEASE_MS = 2 * 60 * 1000;

export async function claimReadOnlySourceRefresh(args: {
  requireDetails?: boolean;
  analyticsRefresh?: "automatic" | "manual";
  sourceId: string;
  now: string;
}): Promise<{ claimId: string; metadata: Record<string, unknown> } | null> {
  const db = getDb();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [current = null] = await db
      .select({
        metadataJson: schema.contentDatabaseSources.metadataJson,
        lastRefreshedAt: schema.contentDatabaseSources.lastRefreshedAt,
      })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId))
      .limit(1);
    if (!current) {
      fail("Content database source not found.", {
        errorCode: "source_not_found",
        statusCode: 404,
      });
    }
    if (args.requireDetails && sourceFederation(current)?.role !== "secondary")
      return null;
    const metadata =
      parseObject<SourceMetadataRecord>(current.metadataJson) ?? {};
    // A request may have waited while another editor refreshed this source.
    // Compare against the clock at this read, including after a lost claim race.
    const attemptAt = args.analyticsRefresh ? Date.now() : Date.parse(args.now);
    if (
      args.analyticsRefresh === "automatic" &&
      !isEmbedCopyDue({
        copiedAt: current.lastRefreshedAt ?? "",
        lastAskedAt: metadata.analyticsRefreshAttemptAt ?? null,
        now: attemptAt,
      })
    )
      return null;
    const claimedAt = metadata.readOnlyRefreshClaimedAt
      ? Date.parse(metadata.readOnlyRefreshClaimedAt)
      : Number.NaN;
    if (
      metadata.readOnlyRefreshClaimId &&
      Number.isFinite(claimedAt) &&
      attemptAt - claimedAt < READ_ONLY_SOURCE_REFRESH_CLAIM_LEASE_MS
    ) {
      return null;
    }
    const claimId = nanoid();
    const claimed = await db
      .update(schema.contentDatabaseSources)
      .set({
        metadataJson: JSON.stringify({
          ...metadata,
          readOnlyRefreshClaimId: claimId,
          readOnlyRefreshClaimedAt: new Date(attemptAt).toISOString(),
          ...(args.analyticsRefresh
            ? { analyticsRefreshAttemptAt: attemptAt }
            : {}),
        }),
      })
      .where(
        and(
          eq(schema.contentDatabaseSources.id, args.sourceId),
          eq(schema.contentDatabaseSources.metadataJson, current.metadataJson),
        ),
      )
      .returning({ id: schema.contentDatabaseSources.id });
    if (claimed.length > 0) return { claimId, metadata };
  }
  return null;
}

function withoutReadOnlyRefreshClaim(
  metadataJson: string | null,
  claimId: string,
): SourceMetadataRecord | null {
  const metadata = parseObject<SourceMetadataRecord>(metadataJson) ?? {};
  if (metadata.readOnlyRefreshClaimId !== claimId) return null;
  delete metadata.readOnlyRefreshClaimId;
  delete metadata.readOnlyRefreshClaimedAt;
  return metadata;
}

export async function recordAnalyticsDashboardAudience(args: {
  sourceId: string;
  dashboardAudience: unknown;
  now: string;
}) {
  const audience =
    args.dashboardAudience === "public" || args.dashboardAudience === "org"
      ? args.dashboardAudience
      : "private";
  await mutateContentDatabaseSourceMetadata({
    sourceId: args.sourceId,
    now: args.now,
    buildPatch: (current) => ({
      metadataJson: JSON.stringify({
        ...(parseObject<SourceMetadataRecord>(current.metadataJson) ?? {}),
        dashboardAudience: audience,
      }),
    }),
    failureMessage:
      "Source metadata changed repeatedly while saving the dashboard's audience.",
  });
}

export async function recordReadOnlySourceRefreshFailure(args: {
  sourceId: string;
  refreshClaimId: string;
  message: string;
  now: string;
  metadataPatch?: Record<string, unknown> | undefined;
}) {
  await mutateContentDatabaseSourceMetadata({
    sourceId: args.sourceId,
    now: args.now,
    buildPatch: (current) => {
      const metadata = withoutReadOnlyRefreshClaim(
        current.metadataJson,
        args.refreshClaimId,
      );
      if (!metadata) return { metadataJson: current.metadataJson };
      return {
        metadataJson: JSON.stringify({ ...metadata, ...args.metadataPatch }),
        syncState: "error",
        freshness: "stale",
        lastError: args.message,
      };
    },
    failureMessage:
      "Source metadata changed repeatedly while saving the error.",
  });
}

function parseArray<T>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function normalizeSourceFreshness(
  value: string | null | undefined,
): ContentDatabaseSourceFreshness {
  return value === "fresh" || value === "stale" ? value : "unknown";
}

export function normalizeSourceSyncState(
  value: string | null | undefined,
): ContentDatabaseSourceSyncState {
  return value === "idle" ||
    value === "linked" ||
    value === "refreshing" ||
    value === "error"
    ? value
    : "linked";
}

function normalizeSourceType(
  value: string | null | undefined,
): ContentDatabaseSourceType {
  if (
    value === "builder-cms" ||
    value === "local-table" ||
    value === "notion-database" ||
    value === "analytics-panel" ||
    value === "local-folder" ||
    value === "github" ||
    value === "github-pull-requests"
  )
    return value;
  return "mock-local";
}

function normalizeChangeKind(
  value: string | null | undefined,
): ContentDatabaseSourceChangeKind {
  return value === "body_update" ||
    value === "metadata_update" ||
    value === "revision_save"
    ? value
    : "field_update";
}

function normalizeChangeDirection(
  value: string | null | undefined,
): ContentDatabaseSourceChangeDirection {
  return value === "incoming" ? "incoming" : "outbound";
}

function normalizePushMode(
  value: string | null | undefined,
): ContentDatabaseSourcePushMode | null {
  return value === "none" ||
    value === "autosave" ||
    value === "draft" ||
    value === "publish"
    ? value
    : null;
}

function normalizeChangeState(
  value: string | null | undefined,
): ContentDatabaseSourceChangeState {
  return value === "pending_push" ||
    value === "staged_revision" ||
    value === "approved" ||
    value === "applied" ||
    value === "rejected"
    ? value
    : "proposed";
}

function normalizeReviewDecision(
  value: string | null | undefined,
): ContentDatabaseSourceReviewDecision {
  return value === "rejected" ? "rejected" : "approved";
}

function normalizeExecutionState(
  value: string | null | undefined,
): ContentDatabaseSourceExecutionState {
  return value === "ready" ||
    value === "write_disabled" ||
    value === "blocked" ||
    value === "running" ||
    value === "succeeded" ||
    value === "failed"
    ? value
    : "blocked";
}

function normalizeCapabilities(
  value: string | null | undefined,
): ContentDatabaseSourceCapabilities {
  const parsed = parseObject<Record<string, unknown>>(value);
  return {
    canRefresh: parsed?.canRefresh !== false,
    canCreateChangeSets: parsed?.canCreateChangeSets !== false,
    canWriteFields: parsed?.canWriteFields === true,
    canWriteBody: parsed?.canWriteBody === true,
    canPush: parsed?.canPush === true,
    canPull: parsed?.canPull === true,
    canPublish: parsed?.canPublish === true,
    canDelete: parsed?.canDelete === true,
    canStageLocalRevision: parsed?.canStageLocalRevision === true,
    liveWritesEnabled: parsed?.liveWritesEnabled === true,
    readOnlyRefresh: parsed?.readOnlyRefresh !== false,
    canRename: parsed?.canRename === true,
    canReveal: parsed?.canReveal === true,
    canUseLocalComponents: parsed?.canUseLocalComponents === true,
  };
}

function sourceMetadataLabel(
  sourceType: ContentDatabaseSourceType,
  sourceTable: string,
) {
  if (sourceType === "builder-cms") return `builder.cms.${sourceTable}`;
  if (sourceType === "local-table") return `local.table.${sourceTable}`;
  if (sourceType === "notion-database") return `notion.database.${sourceTable}`;
  if (sourceType === "analytics-panel") return `analytics.panel.${sourceTable}`;
  if (sourceType === "local-folder") return `local.folder.${sourceTable}`;
  if (sourceType === "github") return `github.folder.${sourceTable}`;
  if (sourceType === "github-pull-requests") {
    return `github.pull-requests.${sourceTable}`;
  }
  return `mock-local.${sourceTable}`;
}

export function serializeSourceField(
  row: ContentDatabaseSourceFieldRowDb,
  propertyName: string | null,
): ContentDatabaseSourceFieldMapping {
  return {
    id: row.id,
    propertyId: row.propertyId,
    propertyName,
    localFieldKey: row.localFieldKey,
    sourceFieldKey: row.sourceFieldKey,
    sourceFieldLabel: row.sourceFieldLabel,
    sourceFieldType: row.sourceFieldType,
    mappingType:
      row.mappingType === "title" || row.mappingType === "system"
        ? row.mappingType
        : "property",
    writeOwner: parseContentDatabaseSourceWriteOwner(row.writeOwner),
    readOnly: parseContentDatabaseSourceFieldReadOnly(row.readOnly),
    provenance: row.provenance,
    freshness: normalizeSourceFreshness(row.freshness),
    lastSyncedAt: row.lastSyncedAt,
  };
}

export function serializeSourceRowRecord(
  row: ContentDatabaseSourceRecordRowDb,
  options: { includeHeavyBuilderBodyValues?: boolean } = {},
): ContentDatabaseSourceRow {
  return {
    id: row.id,
    databaseItemId: row.databaseItemId,
    documentId: row.documentId,
    sourceRowId: row.sourceRowId,
    sourceQualifiedId: row.sourceQualifiedId,
    sourceDisplayKey: row.sourceDisplayKey,
    sourceValues: sourceValuesForSnapshot(
      parseObject<Record<string, DocumentPropertyValue>>(
        row.sourceValuesJson,
      ) ?? {},
      options,
    ),
    provenance: row.provenance,
    syncState: normalizeSourceSyncState(row.syncState),
    freshness: normalizeSourceFreshness(row.freshness),
    lastSyncedAt: row.lastSyncedAt,
    lastSourceUpdatedAt: row.lastSourceUpdatedAt,
  };
}

const HEAVY_BUILDER_BODY_SOURCE_VALUE_KEYS = new Set([
  BUILDER_CMS_BODY_CONTENT_KEY,
  BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
  BUILDER_CMS_BODY_READABLE_MAP_KEY,
  BUILDER_CMS_BODY_SIDECARS_KEY,
]);

const SOURCE_VALUES_JSON_COLUMN =
  '"content_database_source_rows"."source_values_json"';

export function sourceSnapshotValuesJsonProjectionSql() {
  const keys = Array.from(HEAVY_BUILDER_BODY_SOURCE_VALUE_KEYS);
  return `COALESCE((${SOURCE_VALUES_JSON_COLUMN}::jsonb${keys
    .map((key) => ` - '${key}'`)
    .join("")})::text, '{}')`;
}

function sourceSnapshotRowSelection(args: {
  stripHeavyBuilderBodyValues: boolean;
}) {
  const row = schema.contentDatabaseSourceRows;
  return {
    id: row.id,
    ownerEmail: row.ownerEmail,
    sourceId: row.sourceId,
    databaseItemId: row.databaseItemId,
    documentId: row.documentId,
    sourceRowId: row.sourceRowId,
    sourceQualifiedId: row.sourceQualifiedId,
    sourceDisplayKey: row.sourceDisplayKey,
    sourceValuesJson: args.stripHeavyBuilderBodyValues
      ? sql<string>`${sql.raw(sourceSnapshotValuesJsonProjectionSql())}`
      : row.sourceValuesJson,
    provenance: row.provenance,
    syncState: row.syncState,
    freshness: row.freshness,
    lastSyncedAt: row.lastSyncedAt,
    lastSourceUpdatedAt: row.lastSourceUpdatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function sourceSnapshotDocumentSelection(
  includeHeavyBuilderBodyValues: true,
): {
  id: typeof schema.documents.id;
  title: typeof schema.documents.title;
  content: typeof schema.documents.content;
};
export function sourceSnapshotDocumentSelection(
  includeHeavyBuilderBodyValues: false,
): {
  id: typeof schema.documents.id;
  title: typeof schema.documents.title;
};
export function sourceSnapshotDocumentSelection(
  includeHeavyBuilderBodyValues: boolean,
) {
  return includeHeavyBuilderBodyValues
    ? {
        id: schema.documents.id,
        title: schema.documents.title,
        content: schema.documents.content,
      }
    : {
        id: schema.documents.id,
        title: schema.documents.title,
      };
}

export function sourceValuesForSnapshot(
  sourceValues: Record<string, DocumentPropertyValue>,
  options: { includeHeavyBuilderBodyValues?: boolean } = {},
): Record<string, DocumentPropertyValue> {
  if (options.includeHeavyBuilderBodyValues === true) return sourceValues;
  let next: Record<string, DocumentPropertyValue> | null = null;
  for (const key of HEAVY_BUILDER_BODY_SOURCE_VALUE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(sourceValues, key)) continue;
    next ??= { ...sourceValues };
    delete next[key];
  }
  return next ?? sourceValues;
}

function serializeSourceChangeSet(
  row: ContentDatabaseSourceChangeSetRowDb,
): ContentDatabaseSourceChangeSet {
  return {
    id: row.id,
    databaseItemId: row.databaseItemId,
    documentId: row.documentId,
    kind: normalizeChangeKind(row.kind),
    direction: normalizeChangeDirection(row.direction),
    state: normalizeChangeState(row.state),
    pushMode: normalizePushMode(row.pushMode),
    localOnly: row.localOnly !== 0,
    summary: row.summary,
    fieldChanges: parseArray<ContentDatabaseSourceFieldChange>(
      row.fieldChangesJson,
    ),
    bodyChange: parseObject<ContentDatabaseSourceBodyChange>(
      row.bodyChangeJson,
    ),
    riskLevel: "low",
    riskReasons: [],
    conflictState: "none",
    reviewEvents: [],
    executions: [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeReviewEvent(
  row: ContentDatabaseSourceChangeReviewRowDb,
): ContentDatabaseSourceReviewEvent {
  return {
    id: row.id,
    reviewerEmail: row.reviewerEmail,
    decision: normalizeReviewDecision(row.decision),
    stateFrom: normalizeChangeState(row.stateFrom),
    stateTo: normalizeChangeState(row.stateTo),
    note: row.note,
    createdAt: row.createdAt,
  };
}

function serializeExecution(
  row: ContentDatabaseSourceExecutionRowDb & { payloadUnavailable?: true },
): ContentDatabaseSourceExecution {
  return {
    id: row.id,
    changeSetId: row.changeSetId,
    adapter: row.adapter,
    pushMode: normalizePushMode(row.pushMode) ?? "none",
    state: normalizeExecutionState(row.state),
    idempotencyKey: row.idempotencyKey,
    summary: row.summary,
    payload: row.payloadUnavailable
      ? { unavailable: true }
      : (parseObject<Record<string, unknown>>(row.payloadJson) ?? {}),
    ...(row.payloadUnavailable ? { payloadUnavailable: true } : {}),
    lastError: row.lastError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function builderExecutionIsProvablyLocallyBlockedUnsent(execution: {
  state: string;
  payloadJson: string;
  attemptToken?: string | null;
}) {
  const payload = parseObject<Record<string, unknown>>(execution.payloadJson);
  return (
    execution.state === "blocked" &&
    !execution.attemptToken &&
    !(payload?.response && typeof payload.response === "object")
  );
}

export function canRefreshLocallyBlockedBuilderReview(
  executions: Array<{
    state: string;
    payloadJson: string;
    attemptToken?: string | null;
  }>,
) {
  return (
    executions.length === 0 ||
    executions.every(builderExecutionIsProvablyLocallyBlockedUnsent)
  );
}

function builderChangeSetFamilyId(changeSetId: string) {
  const revisionAt = changeSetId.indexOf("-revision-");
  return revisionAt === -1 ? changeSetId : changeSetId.slice(0, revisionAt);
}

function builderChangeSetCarries(
  later: Pick<ContentDatabaseSourceChangeSet, "fieldChanges" | "bodyChange">,
  earlier: Pick<ContentDatabaseSourceChangeSet, "fieldChanges" | "bodyChange">,
) {
  return (
    (!earlier.bodyChange || !!later.bodyChange) &&
    earlier.fieldChanges.every((field) =>
      later.fieldChanges.some(
        (carried) =>
          carried.localFieldKey === field.localFieldKey &&
          stableValueString(carried.proposedValue) ===
            stableValueString(field.proposedValue),
      ),
    )
  );
}

export function withoutReplacedBuilderChangeSets<
  T extends Pick<
    ContentDatabaseSourceChangeSet,
    | "id"
    | "documentId"
    | "direction"
    | "state"
    | "pushMode"
    | "createdAt"
    | "fieldChanges"
    | "bodyChange"
  >,
>(
  changeSets: T[],
  executionRowsByChangeSetId: ReadonlyMap<
    string,
    Array<{ state: string; payloadJson: string; attemptToken?: string | null }>
  >,
): T[] {
  const applied = changeSets.filter(
    (changeSet) =>
      changeSet.state === "applied" ||
      (executionRowsByChangeSetId.get(changeSet.id) ?? []).some(
        (execution) => execution.state === "succeeded",
      ),
  );
  if (applied.length === 0) return changeSets;
  return changeSets.filter((changeSet) => {
    if (changeSet.direction !== "outbound" || changeSet.state !== "approved") {
      return true;
    }
    const executions = executionRowsByChangeSetId.get(changeSet.id) ?? [];
    if (!canRefreshLocallyBlockedBuilderReview(executions)) return true;
    const familyId = builderChangeSetFamilyId(changeSet.id);
    const createdAt = Date.parse(changeSet.createdAt);
    return !applied.some(
      (later) =>
        later.id !== changeSet.id &&
        later.documentId === changeSet.documentId &&
        later.pushMode === changeSet.pushMode &&
        builderChangeSetFamilyId(later.id) === familyId &&
        Date.parse(later.createdAt) >= createdAt &&
        builderChangeSetCarries(later, changeSet),
    );
  });
}

export const CANCELLED_BUILDER_EXECUTION_SUMMARY =
  "Cancelled before Builder dispatch.";
export const CANCELLED_BUILDER_REVIEW_NOTE_PREFIX =
  "Cancelled prepared Builder update before dispatch";

export function builderReferenceIdSourceValueKey(sourceFieldKey: string) {
  return builderCmsReferenceIdKey(sourceFieldKey);
}

function riskRank(level: ContentDatabaseSourceRiskLevel) {
  if (level === "high") return 3;
  if (level === "medium") return 2;
  return 1;
}

function maxRisk(
  current: ContentDatabaseSourceRiskLevel,
  next: ContentDatabaseSourceRiskLevel,
) {
  return riskRank(next) > riskRank(current) ? next : current;
}

/** The publish or unpublish staged for a Builder row, while the source allows one. */
function stagedPublicationTransitionForRow(args: {
  source: Pick<
    ContentDatabaseSourceRowDb,
    "sourceType" | "sourceTable" | "capabilitiesJson" | "metadataJson"
  >;
  row:
    | Pick<ContentDatabaseSourceRecordRowDb, "sourceValuesJson">
    | null
    | undefined;
}) {
  if (
    !args.row ||
    normalizeSourceType(args.source.sourceType) !== "builder-cms"
  ) {
    return null;
  }
  if (
    !builderCmsWriteSettingsFromJson(args.source).allowPublicationTransitions
  ) {
    return null;
  }
  const intent = readBuilderCmsPublicationIntent(
    parseObject<Record<string, DocumentPropertyValue>>(
      args.row.sourceValuesJson,
    ),
  );
  return intent.state === "staged" ? intent.transition : null;
}

/**
 * The keys Builder changed too that a change set would push over, from its
 * row's edit-conflicts record, or "invalid" when the row's values or that
 * record can't be read.
 */
export function builderChangeSetEditConflicts(args: {
  changeSet: Pick<
    ContentDatabaseSourceChangeSet,
    "fieldChanges" | "bodyChange"
  >;
  sourceValuesJson: string | null | undefined;
}): string[] | "invalid" {
  const sourceValues = parseObject<Record<string, DocumentPropertyValue>>(
    args.sourceValuesJson,
  );
  if (args.sourceValuesJson && !sourceValues) return "invalid";
  const read = readBuilderCmsEditConflicts(sourceValues);
  if (read.state === "invalid") return "invalid";
  if (read.state !== "recorded") return [];
  return read.sourceFieldKeys.filter((key) =>
    key === BUILDER_CMS_BODY_CONTENT_KEY
      ? !!args.changeSet.bodyChange
      : args.changeSet.fieldChanges.some(
          (change) => builderCmsEditConflictKey(change) === key,
        ),
  );
}

/**
 * What a review shows of the source's side of a change set: the entry's last
 * update and the conflicts its row records. A decision compares it across the
 * collection lock, since a refresh can change it while the decision waits.
 */
export async function sourceChangeSetReviewBasis(
  db: ReturnType<typeof getDb>,
  changeSet: ContentDatabaseSourceChangeSetRowDb,
): Promise<string> {
  if (!changeSet.documentId) return "";
  // The review reads the page's latest row.
  const [row = null] = await db
    .select({
      lastSourceUpdatedAt: schema.contentDatabaseSourceRows.lastSourceUpdatedAt,
      sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, changeSet.sourceId),
        eq(schema.contentDatabaseSourceRows.documentId, changeSet.documentId),
      ),
    )
    .orderBy(desc(schema.contentDatabaseSourceRows.createdAt))
    .limit(1);
  if (!row) return "";
  return JSON.stringify([
    row.lastSourceUpdatedAt,
    builderChangeSetEditConflicts({
      changeSet: serializeSourceChangeSet(changeSet),
      sourceValuesJson: row.sourceValuesJson,
    }),
  ]);
}

function reviewedChangeSet(args: {
  changeSet: ContentDatabaseSourceChangeSet;
  source: ContentDatabaseSourceRowDb;
  rowByDocumentId: Map<string, ContentDatabaseSourceRecordRowDb>;
  reviewEvents: ContentDatabaseSourceReviewEvent[];
  executions: ContentDatabaseSourceExecution[];
}): ContentDatabaseSourceChangeSet {
  let riskLevel: ContentDatabaseSourceRiskLevel = "low";
  const riskReasons: string[] = [];
  const sourceRow = args.changeSet.documentId
    ? args.rowByDocumentId.get(args.changeSet.documentId)
    : null;
  const stagedPublicationTransition =
    args.changeSet.direction === "outbound" &&
    args.changeSet.state !== "applied" &&
    args.changeSet.state !== "rejected"
      ? stagedPublicationTransitionForRow({
          source: args.source,
          row: sourceRow,
        })
      : null;
  if (stagedPublicationTransition) {
    riskLevel = maxRisk(riskLevel, "high");
    riskReasons.push(`staged ${stagedPublicationTransition}`);
  }

  if (args.changeSet.bodyChange) {
    riskLevel = maxRisk(riskLevel, "medium");
    riskReasons.push("body diff");
  }
  if (args.changeSet.fieldChanges.length > 1) {
    riskLevel = maxRisk(riskLevel, "medium");
    riskReasons.push(`${args.changeSet.fieldChanges.length} field changes`);
  }
  if (!args.changeSet.localOnly) {
    riskLevel = maxRisk(riskLevel, "high");
    riskReasons.push("external write");
  }
  if (!args.changeSet.localOnly && args.changeSet.pushMode === "publish") {
    riskLevel = maxRisk(riskLevel, "high");
    riskReasons.push("publish mode");
  }

  const editConflicts =
    sourceRow &&
    args.changeSet.direction === "outbound" &&
    args.changeSet.state !== "applied" &&
    args.changeSet.state !== "rejected"
      ? builderChangeSetEditConflicts({
          changeSet: args.changeSet,
          sourceValuesJson: sourceRow.sourceValuesJson,
        })
      : null;
  const sourceChanged =
    (sourceRow?.lastSourceUpdatedAt &&
      sourceRow.lastSourceUpdatedAt > args.changeSet.updatedAt) ||
    editConflicts === "invalid" ||
    (Array.isArray(editConflicts) && editConflicts.length > 0);
  const conflictState: ContentDatabaseSourceConflictState = sourceChanged
    ? "source_changed"
    : "none";
  if (sourceChanged) {
    riskLevel = maxRisk(riskLevel, "medium");
    riskReasons.push("source changed after review item");
  }

  return {
    ...args.changeSet,
    riskLevel,
    riskReasons: riskReasons.length ? riskReasons : ["single field diff"],
    conflictState,
    stagedPublicationTransition: stagedPublicationTransition ?? undefined,
    reviewEvents: args.reviewEvents,
    executions: args.executions,
  };
}

function stableValueString(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) {
    return `[${value.map(stableValueString).join(",")}]`;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableValueString(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * A review id that no stored change set holds. The same change can be pushed
 * more than once (every publish or unpublish without a field or body change
 * hashes alike), so the revision hash alone repeats.
 */
export function unusedBuilderChangeSetRevisionId(
  changeSet: ContentDatabaseSourceChangeSet,
  usedIds: ReadonlySet<string>,
) {
  const revisionId = reviewedBuilderChangeSetRevisionId(changeSet);
  let id = revisionId;
  for (let repeat = 2; usedIds.has(id); repeat += 1) {
    id = `${revisionId}-${repeat}`;
  }
  return id;
}

function reviewedBuilderChangeSetRevisionId(
  changeSet: ContentDatabaseSourceChangeSet,
) {
  const revision = createHash("sha256")
    .update(
      stableValueString({
        databaseItemId: changeSet.databaseItemId,
        documentId: changeSet.documentId,
        kind: changeSet.kind,
        direction: "outbound",
        pushMode: changeSet.pushMode ?? "autosave",
        fieldChanges: changeSet.fieldChanges,
        bodyChange: changeSet.bodyChange,
      }),
    )
    .digest("hex")
    .slice(0, 16);
  return `${changeSet.id}-revision-${revision}`;
}

function sameSourceFieldValue(a: unknown, b: unknown): boolean {
  const normalize = (value: unknown) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.trim();
    return stableValueString(value);
  };
  return normalize(a) === normalize(b);
}

function sameMappedSourceFieldValue(
  localValue: unknown,
  sourceValue: unknown,
  type: DocumentProperty["definition"]["type"] | null | undefined,
  options?: DocumentPropertyOptions,
): boolean {
  const normalizedLocalValue = type
    ? normalizePropertyValueWithOptions(type, localValue, options)
    : localValue;
  const normalizedSourceValue = type
    ? normalizePropertyValueWithOptions(type, sourceValue, options)
    : sourceValue;
  if (
    type === "multi_select" &&
    Array.isArray(normalizedLocalValue) &&
    Array.isArray(normalizedSourceValue)
  ) {
    return sameSourceFieldValue(
      [...normalizedLocalValue].sort((a, b) => a.localeCompare(b)),
      [...normalizedSourceValue].sort((a, b) => a.localeCompare(b)),
    );
  }
  return sameSourceFieldValue(normalizedLocalValue, normalizedSourceValue);
}

/** The Builder title a page's title is compared with. */
function builderRowTitle(
  values: Record<string, DocumentPropertyValue>,
  sourceDisplayKey: string,
) {
  const title = values["data.title"];
  return typeof title === "string" && title.trim()
    ? title.trim()
    : sourceDisplayKey.trim();
}

/**
 * What a Builder read does to a page's title. An unedited title takes
 * Builder's. An edited one stays, and is a conflict when Builder retitled the
 * entry too, as a refresh does for a field.
 */
function builderPageTitleRead(args: {
  localTitle: string;
  previousValues: Record<string, DocumentPropertyValue>;
  previousDisplayKey: string;
  sourceValues: Record<string, DocumentPropertyValue>;
  displayKey: string;
}): { title: string | null; conflicted: boolean } {
  const previousTitle = builderRowTitle(
    args.previousValues,
    args.previousDisplayKey,
  );
  const nextTitle = builderRowTitle(args.sourceValues, args.displayKey);
  // The review lists no change for an empty title, so it isn't an edit.
  if (!args.localTitle || args.localTitle === previousTitle) {
    return {
      title: nextTitle && nextTitle !== args.localTitle ? nextTitle : null,
      conflicted: false,
    };
  }
  if (args.localTitle === nextTitle) return { title: null, conflicted: false };
  const previousConflicts = readBuilderCmsEditConflicts(args.previousValues);
  return {
    title: null,
    conflicted:
      nextTitle !== previousTitle ||
      previousConflicts.state === "invalid" ||
      (previousConflicts.state === "recorded" &&
        previousConflicts.sourceFieldKeys.includes(
          BUILDER_CMS_TITLE_CONFLICT_KEY,
        )),
  };
}

/** The source value a mapped field's local value is compared with. */
function builderSourceFieldComparisonValue(
  field: { sourceFieldKey: string; sourceFieldType?: string | null },
  values: Record<string, DocumentPropertyValue>,
  localValue?: unknown,
) {
  const value = values[field.sourceFieldKey];
  const sourceFieldType = field.sourceFieldType?.trim().toLowerCase();
  if (sourceFieldType === "reference") {
    return (
      values[builderReferenceIdSourceValueKey(field.sourceFieldKey)] ?? value
    );
  }
  if (
    (sourceFieldType === "date" || sourceFieldType === "datetime") &&
    typeof value === "number" &&
    isDocumentPropertyDateValue(localValue)
  ) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const start = localValue.start.trim();
    const same = /^\d{4}-\d{2}-\d{2}$/.test(start)
      ? date.toISOString().slice(0, 10) === start
      : documentPropertyDateTimestamp(start) === value;
    return same ? localValue : value;
  }
  if (sourceFieldType === "file" && typeof value === "string") {
    const links = Array.isArray(localValue) ? localValue : [localValue];
    return links.length === 1 && canonicalWebLink(links[0]) === value
      ? localValue
      : value;
  }
  return value;
}

function canonicalWebLink(value: unknown) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  return new URL(value).toString();
}

function stringSourceValue(
  values: Record<string, DocumentPropertyValue>,
  key: string,
) {
  const value = values[key];
  return typeof value === "string" ? value : null;
}

function bodyExcerpt(value: string | null | undefined) {
  const excerpt = value?.trim().slice(0, 140) ?? "";
  return excerpt || null;
}

function normalizeBuilderBodyBaselineContent(value: string | null | undefined) {
  return (value ?? "").replace(/\r\n/g, "\n").trim();
}

function builderBodyUsesCurrentMediaConverter(
  content: string | null | undefined,
) {
  return (
    /!\[[^\]]*\]\(\s*https?:\/\//i.test(content ?? "") ||
    /<(?:img|video)\b/i.test(content ?? "")
  );
}

const BUILDER_BODY_HYDRATION_BACKGROUND_PRIORITY = 10;
const BUILDER_BODY_HYDRATION_OPEN_PRIORITY = 0;
const BUILDER_BODY_HYDRATION_BATCH_LIMIT = 600;
const BUILDER_BODY_HYDRATION_PROCESS_CONCURRENCY = 72;
const BUILDER_BODY_HYDRATION_BULK_PRELOAD_MIN_JOBS = 20;
const BUILDER_BODY_HYDRATION_MAX_ATTEMPTS = 5;
const BUILDER_BODY_HYDRATION_CLAIM_LEASE_MS = 2 * 60 * 1000;
const BUILDER_BODY_HYDRATION_RUN_BUDGET_MS = 20 * 1000;
const BUILDER_BODY_HYDRATION_POSTGRES_BULK_LIMIT = 200;
const BUILDER_BODY_HYDRATION_MAX_BOUND_PARAMS_PER_ROW = 8;
const BUILDER_BODY_HYDRATION_CODEC_VERSION =
  "readable-native-images-authoritative-raw-baseline-v10";
const BUILDER_CMS_REFRESH_PAGES_PER_REQUEST = 1;
const BUILDER_CMS_CONTINUATION_RESTART_ERRORS = new Set([
  "builder_source_changed",
  "builder_source_continuation_mismatch",
]);
const BUILDER_BODY_NOT_AVAILABLE_ERROR = "body not yet available from Builder";

class BuilderBodyHydrationError extends Error {
  constructor(
    message: string,
    readonly reason: "not_found" | "unsupported_content" | "conversion_failed",
    readonly providerStatus: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "BuilderBodyHydrationError";
  }
}

export function builderBodyHydrationFailureEvidence(error: unknown) {
  if (isUnsupportedBodyWriter(error)) {
    return {
      reason: "unsupported_content" as const,
      providerStatus: "live_copy",
      retryable: false,
      message: error.message,
    };
  }
  if (
    error instanceof BuilderCmsContentEntryReadError ||
    error instanceof BuilderBodyHydrationError
  ) {
    return {
      reason: error.reason,
      providerStatus: error.providerStatus,
      retryable: error.retryable,
      message: error.message,
    } as const;
  }
  if (isActionContractError(error)) {
    return {
      reason:
        error.statusCode === 404
          ? ("not_found" as const)
          : error.statusCode === 400 ||
              error.statusCode === 409 ||
              error.statusCode === 412
            ? ("access_denied" as const)
            : ("transient_read_failure" as const),
      providerStatus: error.errorCode,
      retryable:
        RETRYABLE_BUILDER_SOURCE_BINDING_ERRORS.has(error.errorCode) ||
        error.statusCode === 424 ||
        error.statusCode >= 500,
      message: error.message,
    };
  }
  if (isTransientDatabaseError(error)) {
    return {
      reason: "transient_read_failure" as const,
      providerStatus: "database",
      retryable: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }
  return {
    reason: "conversion_failed" as const,
    providerStatus: "local_conversion",
    retryable: false,
    message: error instanceof Error ? error.message : String(error),
  };
}

function idChunkSize() {
  return bulkChunkSizeForColumnCount(1);
}

function builderBodyHydrationDelayMs() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.CI ||
    process.env.VITEST
  ) {
    return 0;
  }
  const parsed = Number(process.env.BUILDER_BODY_HYDRATION_DELAY_MS ?? "0");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function builderBodyHydrationPriorityForRequest(args: {
  documentId?: string | null;
}) {
  return args.documentId
    ? BUILDER_BODY_HYDRATION_OPEN_PRIORITY
    : BUILDER_BODY_HYDRATION_BACKGROUND_PRIORITY;
}

export function sortBuilderBodyHydrationQueueForProcessing<
  T extends { priority: number; createdAt: string },
>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt),
  );
}

export function builderBodyHydrationAttemptIsTerminal(attempts: number) {
  return attempts >= BUILDER_BODY_HYDRATION_MAX_ATTEMPTS;
}

export function builderBodyHydrationNextAttemptAt(
  attempts: number,
  attemptedAt: string,
) {
  const base = Date.parse(attemptedAt);
  const delayMs = Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 5 * 60_000);
  return new Date(base + delayMs).toISOString();
}

async function builderBodySnapshotForEntry(entry: BuilderCmsSourceEntry) {
  if (!entry.rawEntry) return null;
  const [readableBundle, losslessBundle] = await Promise.all([
    builderEntryToReadableMdxBundle(entry.rawEntry),
    builderEntryToMdxBundle(entry.rawEntry),
  ]);
  const sidecars: Record<string, string> = {};
  for (const [path, source] of Object.entries(losslessBundle.files)) {
    if (path !== losslessBundle.mdx.path) sidecars[path] = source;
  }
  return {
    content: readableBundle.mdx.body,
    losslessContent: losslessBundle.mdx.body,
    blocksHash: builderAuthoritativeRawBodyHash({
      entry,
      generatedBlocks: losslessBundle.blocks,
    }),
    readableMapJson: null,
    sidecarsJson: JSON.stringify(sidecars),
  };
}

export function builderAuthoritativeRawBodyHash(args: {
  entry: BuilderCmsSourceEntry;
  generatedBlocks: unknown[];
}) {
  const rawBlocks = args.entry.rawEntry
    ? builderEntryBlocks(args.entry.rawEntry)
    : [];
  return builderBlocksHash(
    rawBlocks.length > 0 ? rawBlocks : args.generatedBlocks,
  );
}

export function builderBodyHydrationVersion(entry: BuilderCmsSourceEntry) {
  const hash = stringSourceValue(
    entry.sourceValues,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  return `${hash ?? entry.updatedAt ?? entry.id}:${BUILDER_BODY_HYDRATION_CODEC_VERSION}`;
}

export function builderBodyUnavailableVersion(entry: BuilderCmsSourceEntry) {
  const lastUpdated =
    stringSourceValue(entry.sourceValues, BUILDER_CMS_BODY_LAST_UPDATED_KEY) ??
    stringSourceValue(entry.sourceValues, "lastUpdated") ??
    entry.updatedAt ??
    entry.id;
  return `${lastUpdated}:${BUILDER_BODY_HYDRATION_CODEC_VERSION}`;
}

function normalizeHydrationLimit(limit: number | null | undefined) {
  if (typeof limit !== "number" || !Number.isFinite(limit)) {
    return BUILDER_BODY_HYDRATION_BATCH_LIMIT;
  }
  return Math.max(
    1,
    Math.min(Math.floor(limit), BUILDER_BODY_HYDRATION_BATCH_LIMIT),
  );
}

// Attribute values can hold "/>", so a tag is matched attribute by attribute.
// One this can't read counts as authored text, which keeps the body.
const BUILDER_RAW_BLOCK_TAG =
  /<BuilderRawBlock(?:\s+[A-Za-z]+=(?:"[^"]*"|\{"(?:[^"\\]|\\.)*"\}))*\s*\/>/g;

/** True when the body is nothing but raw Builder blocks, with no text of its own. */
export function builderBodyIsRawPlaceholderOnly(
  content: string | null | undefined,
) {
  const trimmed = content?.trim() ?? "";
  return (
    trimmed.startsWith("<BuilderRawBlock") &&
    trimmed.replace(BUILDER_RAW_BLOCK_TAG, "").trim() === ""
  );
}

function builderBodyHasLegacyPreservedComponentPlaceholders(
  content: string | null | undefined,
) {
  const value = content ?? "";
  return /^>\s*Builder .+ component preserved from source\.$/m.test(value);
}

function builderBodyWithoutSourceComponentMarkers(
  content: string | null | undefined,
) {
  return (content ?? "")
    .replace(/(?:^|\n)<SourceComponent\b[\s\S]*?\/>[ \t]*(?=\n|$)/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function builderBodyWithoutImageSourceComponentMarkers(
  content: string | null | undefined,
) {
  return (content ?? "")
    .replace(/(?:^|\n)<SourceComponent\b[\s\S]*?\/>[ \t]*(?=\n|$)/g, (marker) =>
      marker.includes('componentName="Image"') ? "\n" : marker,
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function builderBodyWithoutMarkdownImages(content: string | null | undefined) {
  return (content ?? "")
    .replace(
      /(?:^|\n)!\[(?:\\.|[^\]\\])*\]\(\S+?(?:\s+"[^"]*")?\)[ \t]*(?=\n|$)/g,
      "\n",
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizedBuilderBodyProse(content: string | null | undefined) {
  return (content ?? "")
    .normalize("NFKC")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function builderBodyNeedsSourceComponentWrite(args: {
  currentContent: string | null | undefined;
  nextContent: string | null | undefined;
}) {
  const nextContent = args.nextContent ?? "";
  const currentContent = args.currentContent ?? "";
  const needsSourceComponentRefresh =
    nextContent.includes("<SourceComponent") &&
    normalizedBuilderBodyProse(
      builderBodyWithoutSourceComponentMarkers(nextContent),
    ) ===
      normalizedBuilderBodyProse(
        builderBodyWithoutSourceComponentMarkers(currentContent),
      );
  if (needsSourceComponentRefresh) return true;
  if (
    !currentContent.includes('componentName="Image"') ||
    !nextContent.includes("![")
  ) {
    return false;
  }
  return (
    normalizedBuilderBodyProse(
      builderBodyWithoutMarkdownImages(nextContent),
    ) ===
    normalizedBuilderBodyProse(
      builderBodyWithoutImageSourceComponentMarkers(currentContent),
    )
  );
}

function builderStoredBodyIsStale(args: {
  item: Pick<
    ContentDatabaseItemRowDb,
    "bodyHydrationStatus" | "bodyHydrationVersion"
  >;
  entry: BuilderCmsSourceEntry;
}) {
  const expectedVersion =
    args.item.bodyHydrationStatus === "unavailable"
      ? builderBodyUnavailableVersion(args.entry)
      : builderBodyHydrationVersion(args.entry);
  return (
    (args.item.bodyHydrationStatus !== "hydrated" &&
      args.item.bodyHydrationStatus !== "unavailable") ||
    args.item.bodyHydrationVersion !== expectedVersion
  );
}

function builderEntryHasBodyContent(entry: BuilderCmsSourceEntry | null) {
  return !!stringSourceValue(
    entry?.sourceValues ?? {},
    BUILDER_CMS_BODY_CONTENT_KEY,
  )?.trim();
}

async function builderBodySnapshotFromStoredLossless(args: {
  losslessContent: string | null;
  sidecarsJson: string | null;
}) {
  if (!args.losslessContent?.trim()) return null;
  const sidecars =
    parseObject<Record<string, string>>(args.sidecarsJson ?? "{}") ?? {};
  const blocks = await builderMdxBodyToBuilderBlocks(
    args.losslessContent,
    sidecars,
  );
  if (blocks.length === 0) return null;
  return {
    content: await builderBlocksToReadableMarkdown(blocks),
    blocksHash: builderBlocksHash(blocks),
  };
}

export function builderBodyHydrationNeedsLiveBaseline(args: {
  bodyHydrationVersion: string | null | undefined;
  storedBlocksHash: string | null | undefined;
  rebuiltBlocksHash: string | null | undefined;
}) {
  if (!args.storedBlocksHash) return false;
  if (
    args.bodyHydrationVersion &&
    !args.bodyHydrationVersion.endsWith(
      `:${BUILDER_BODY_HYDRATION_CODEC_VERSION}`,
    )
  ) {
    return true;
  }
  return Boolean(
    !args.rebuiltBlocksHash || args.storedBlocksHash !== args.rebuiltBlocksHash,
  );
}

export function builderBodyHydrationIsCodecMigration(
  bodyHydrationVersion: string | null | undefined,
) {
  return Boolean(
    bodyHydrationVersion &&
    !bodyHydrationVersion.endsWith(`:${BUILDER_BODY_HYDRATION_CODEC_VERSION}`),
  );
}

export function builderBodyHydrationCanAdoptSameVersionVariant(args: {
  documentContent: string | null | undefined;
  persistedContent: string | null | undefined;
}) {
  return (
    args.documentContent !== undefined &&
    normalizeBuilderBodyBaselineContent(args.documentContent) ===
      normalizeBuilderBodyBaselineContent(args.persistedContent)
  );
}

export async function refreshBuilderBodySourceValuesFromStoredLossless(
  entry: BuilderCmsSourceEntry,
) {
  if (entry.rawEntry && builderEntryBlocks(entry.rawEntry).length > 0) {
    return entry;
  }
  const losslessContent = stringSourceValue(
    entry.sourceValues,
    BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
  );
  const sidecarsJson = stringSourceValue(
    entry.sourceValues,
    BUILDER_CMS_BODY_SIDECARS_KEY,
  );
  const snapshot = await builderBodySnapshotFromStoredLossless({
    losslessContent,
    sidecarsJson,
  });
  if (!snapshot) return entry;
  return {
    ...entry,
    sourceValues: {
      ...entry.sourceValues,
      [BUILDER_CMS_BODY_CONTENT_KEY]: snapshot.content,
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: snapshot.blocksHash,
    },
  };
}

function builderTimestampEpoch(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function builderBodyBaselineHasSameVersionConflict(args: {
  persistedBlocksHash: string | null | undefined;
  incomingBlocksHash: string | null | undefined;
  persistedLastUpdated: string | null | undefined;
  incomingLastUpdated: string | null | undefined;
}) {
  if (
    !args.persistedBlocksHash ||
    !args.incomingBlocksHash ||
    args.persistedBlocksHash === args.incomingBlocksHash
  ) {
    return false;
  }
  const persistedEpoch = builderTimestampEpoch(args.persistedLastUpdated);
  const incomingEpoch = builderTimestampEpoch(args.incomingLastUpdated);
  return (
    persistedEpoch !== null &&
    incomingEpoch !== null &&
    persistedEpoch === incomingEpoch
  );
}

function builderEntryFromSourceRow(args: {
  row: Pick<
    ContentDatabaseSourceRecordRowDb,
    "sourceRowId" | "sourceValuesJson" | "lastSourceUpdatedAt"
  >;
  sourceTable: string;
  fallbackTitle: string;
}): BuilderCmsSourceEntry | null {
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(
      args.row.sourceValuesJson,
    ) ?? {};
  const id = args.row.sourceRowId;
  if (!id) return null;
  return {
    id,
    model: args.sourceTable,
    title:
      stringSourceValue(sourceValues, "data.title") ??
      stringSourceValue(sourceValues, "title") ??
      args.fallbackTitle,
    urlPath:
      stringSourceValue(sourceValues, "data.url") ??
      stringSourceValue(sourceValues, "url") ??
      "",
    updatedAt:
      args.row.lastSourceUpdatedAt ??
      stringSourceValue(sourceValues, "lastUpdated") ??
      id,
    sourceValues,
  };
}

type BuilderLiveBodyReadResult =
  | {
      state: "body";
      entry: BuilderCmsSourceEntry;
      providerStatus: "http_200";
    }
  | {
      state: "empty_body";
      entry: BuilderCmsSourceEntry;
      providerStatus: "http_200";
    }
  | {
      state: "not_found";
      entry: null;
      providerStatus:
        | "http_200_not_found"
        | "http_200_unexpected_entry"
        | "mcp_not_found";
    };

async function readBuilderEntryWithLiveBodyFromSourceRow(args: {
  row: Pick<
    ContentDatabaseSourceRecordRowDb,
    "sourceRowId" | "sourceValuesJson"
  >;
  sourceTable: string;
  fallbackTitle: string;
  expectedSourceSpace?: string | null;
  expectedSourceConnectionId?: string | null;
}): Promise<BuilderLiveBodyReadResult> {
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(
      args.row.sourceValuesJson,
    ) ?? {};
  const liveRead = await readBuilderCmsContentEntryResult({
    model: args.sourceTable,
    entryId: args.row.sourceRowId,
    strictEntryIdentity: true,
    expectedSourceSpace: args.expectedSourceSpace,
    expectedSourceConnectionId: args.expectedSourceConnectionId,
    requireBoundOAuth: true,
  });
  if (liveRead.state === "not_found") return liveRead;
  const liveEntry = liveRead.entry;
  const entryWithStoredValues = {
    ...liveEntry,
    title: liveEntry.title || args.fallbackTitle,
    sourceValues: builderReadOverValues(sourceValues, liveEntry.sourceValues),
  };
  const refreshedEntry = await withBuilderBodySourceValues(
    entryWithStoredValues,
  );
  if (builderEntryHasBodyContent(refreshedEntry)) {
    return { state: "body", entry: refreshedEntry, providerStatus: "http_200" };
  }
  const rawData = liveEntry.rawEntry?.data;
  const rawBlocks = rawData?.blocks;
  const rawBlocksString = rawData?.blocksString;
  if (rawBlocks !== undefined && !Array.isArray(rawBlocks)) {
    throw new BuilderCmsContentEntryReadError(
      "Builder CMS entry read returned a malformed blocks field.",
      "malformed_body",
      "http_200_invalid_blocks",
      false,
    );
  }
  if (rawBlocksString !== undefined && typeof rawBlocksString !== "string") {
    throw new BuilderCmsContentEntryReadError(
      "Builder CMS entry read returned a malformed blocksString field.",
      "malformed_body",
      "http_200_invalid_blocks_string",
      false,
    );
  }
  if (typeof rawBlocksString === "string" && rawBlocksString.trim()) {
    try {
      if (!Array.isArray(JSON.parse(rawBlocksString))) throw new Error();
    } catch {
      throw new BuilderCmsContentEntryReadError(
        "Builder CMS entry read returned a malformed blocksString field.",
        "malformed_body",
        "http_200_invalid_blocks_string",
        false,
      );
    }
  }
  if (rawBlocks === undefined && rawBlocksString === undefined) {
    throw new BuilderCmsContentEntryReadError(
      "Builder CMS entry read did not include an authoritative body field.",
      "malformed_body",
      "http_200_missing_body",
      false,
    );
  }
  if (liveEntry.rawEntry && builderEntryBlocks(liveEntry.rawEntry).length > 0) {
    throw new BuilderBodyHydrationError(
      "Builder returned body blocks that the Content converter could not hydrate.",
      "unsupported_content",
      "http_200_unsupported_blocks",
      false,
    );
  }
  return {
    state: "empty_body",
    entry: refreshedEntry,
    providerStatus: "http_200",
  };
}

export async function enqueueBuilderBodyHydration(args: {
  sourceId: string;
  ownerEmail: string;
  orgId: string | null;
  databaseItemId: string;
  documentId: string;
  sourceTable: string;
  entry: BuilderCmsSourceEntry;
  now: string;
  priority?: number;
}) {
  await enqueueBuilderBodyHydrations([args]);
}

type BuilderBodyHydrationEnqueueRequest = {
  sourceId: string;
  ownerEmail: string;
  orgId: string | null;
  databaseItemId: string;
  documentId: string;
  sourceTable: string;
  entry: BuilderCmsSourceEntry;
  now: string;
  priority?: number;
  preserveItemEvidence?: boolean;
  resetAttempts?: boolean;
};

async function enqueueBuilderBodyHydrations(
  requests: BuilderBodyHydrationEnqueueRequest[],
): Promise<ContentDatabaseBodyHydrationQueueRowDb[]> {
  if (requests.length === 0) return [];
  const uniqueRequestsByItemId = new Map<
    string,
    BuilderBodyHydrationEnqueueRequest
  >();
  for (const request of requests) {
    const existing = uniqueRequestsByItemId.get(request.databaseItemId);
    if (!existing) {
      uniqueRequestsByItemId.set(request.databaseItemId, request);
      continue;
    }
    const existingPriority =
      existing.priority ??
      builderBodyHydrationPriorityForRequest({ documentId: null });
    const nextPriority =
      request.priority ??
      builderBodyHydrationPriorityForRequest({ documentId: null });
    uniqueRequestsByItemId.set(request.databaseItemId, {
      ...request,
      priority: Math.min(existingPriority, nextPriority),
    });
  }
  const uniqueRequests = Array.from(uniqueRequestsByItemId.values());
  const db = getDb();
  const databaseItemIds = Array.from(
    new Set(uniqueRequests.map((request) => request.databaseItemId)),
  );
  return db.transaction(async (tx) => {
    await lockDatabaseMemberships(tx, databaseItemIds);
    const existingRows: ContentDatabaseBodyHydrationQueueRowDb[] = [];
    for (const idChunk of chunks(databaseItemIds, idChunkSize())) {
      existingRows.push(
        ...(await tx
          .select()
          .from(schema.contentDatabaseBodyHydrationQueue)
          .where(
            inArray(
              schema.contentDatabaseBodyHydrationQueue.databaseItemId,
              idChunk,
            ),
          )),
      );
    }
    const existingByItemId = new Map(
      existingRows.map((row) => [row.databaseItemId, row]),
    );
    const queueRows: (typeof schema.contentDatabaseBodyHydrationQueue.$inferInsert)[] =
      [];
    for (const request of uniqueRequests) {
      const existing = existingByItemId.get(request.databaseItemId);
      const existingEntry = existing ? parseHydrationEntry(existing) : null;
      const shouldPreserveExistingEntry =
        builderEntryHasBodyContent(existingEntry) &&
        !builderEntryHasBodyContent(request.entry);
      const requestEntryJson = JSON.stringify(request.entry);
      const sourceEntryChanged =
        !!existing &&
        !shouldPreserveExistingEntry &&
        existing.sourceEntryJson !== requestEntryJson;
      const priority =
        request.priority ??
        builderBodyHydrationPriorityForRequest({ documentId: null });
      queueRows.push({
        id: existing?.id ?? crypto.randomUUID(),
        ownerEmail: request.ownerEmail,
        orgId: request.orgId,
        sourceId: request.sourceId,
        databaseItemId: request.databaseItemId,
        documentId: request.documentId,
        sourceRowId: request.entry.id,
        sourceTable: request.sourceTable,
        sourceEntryJson: shouldPreserveExistingEntry
          ? existing!.sourceEntryJson
          : requestEntryJson,
        priority: Math.min(existing?.priority ?? priority, priority),
        attempts:
          request.resetAttempts || sourceEntryChanged
            ? 0
            : (existing?.attempts ?? 0),
        lastAttemptedAt:
          request.resetAttempts || sourceEntryChanged
            ? null
            : (existing?.lastAttemptedAt ?? null),
        lastError: null,
        nextAttemptAt:
          request.resetAttempts || sourceEntryChanged
            ? null
            : (existing?.nextAttemptAt ?? null),
        createdAt: existing?.createdAt ?? request.now,
        updatedAt: request.now,
      });
    }
    const upsertedRows: ContentDatabaseBodyHydrationQueueRowDb[] = [];
    for (const chunk of chunks(queueRows, bulkChunkSizeForColumnCount(16))) {
      upsertedRows.push(
        ...(await tx
          .insert(schema.contentDatabaseBodyHydrationQueue)
          .values(chunk)
          .onConflictDoUpdate({
            target: schema.contentDatabaseBodyHydrationQueue.databaseItemId,
            set: {
              ownerEmail: sql`excluded.owner_email`,
              orgId: sql`excluded.org_id`,
              sourceId: sql`excluded.source_id`,
              documentId: sql`excluded.document_id`,
              sourceRowId: sql`excluded.source_row_id`,
              sourceTable: sql`excluded.source_table`,
              sourceEntryJson: sql`excluded.source_entry_json`,
              priority: sql`excluded.priority`,
              attempts: sql`excluded.attempts`,
              lastAttemptedAt: sql`excluded.last_attempted_at`,
              lastError: null,
              nextAttemptAt: sql`excluded.next_attempt_at`,
              updatedAt: sql`excluded.updated_at`,
            },
          })
          .returning()),
      );
    }
    const pendingItemIds = uniqueRequests
      .filter((request) => !request.preserveItemEvidence)
      .map((request) => request.databaseItemId);
    for (const idChunk of chunks(pendingItemIds, idChunkSize())) {
      await tx
        .update(schema.contentDatabaseItems)
        .set({
          bodyHydrationStatus: "pending",
          bodyHydrationError: null,
          updatedAt: uniqueRequests[0]!.now,
        })
        .where(inArray(schema.contentDatabaseItems.id, idChunk));
    }
    return upsertedRows;
  });
}

async function reenqueueRetryableBuilderBodyHydration(args: {
  sourceId: string;
  documentId?: string | null;
  includeTerminal?: boolean;
  now: string;
}) {
  const rows = await getDb()
    .select({
      source: schema.contentDatabaseSources,
      item: schema.contentDatabaseItems,
      sourceRow: schema.contentDatabaseSourceRows,
      document: schema.documents,
    })
    .from(schema.contentDatabaseSourceRows)
    .innerJoin(
      schema.contentDatabaseSources,
      eq(
        schema.contentDatabaseSources.id,
        schema.contentDatabaseSourceRows.sourceId,
      ),
    )
    .innerJoin(
      schema.contentDatabaseItems,
      eq(
        schema.contentDatabaseItems.id,
        schema.contentDatabaseSourceRows.databaseItemId,
      ),
    )
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseSourceRows.documentId),
    )
    .leftJoin(
      schema.contentDatabaseBodyHydrationQueue,
      eq(
        schema.contentDatabaseBodyHydrationQueue.databaseItemId,
        schema.contentDatabaseItems.id,
      ),
    )
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
        eq(schema.contentDatabaseSources.sourceType, "builder-cms"),
        args.documentId
          ? eq(schema.contentDatabaseSourceRows.documentId, args.documentId)
          : undefined,
        args.includeTerminal
          ? inArray(schema.contentDatabaseItems.bodyHydrationStatus, [
              "error",
              "unavailable",
            ])
          : and(
              eq(schema.contentDatabaseItems.bodyHydrationStatus, "error"),
              eq(schema.contentDatabaseItems.bodyHydrationRetryable, 1),
            ),
        isNull(schema.contentDatabaseBodyHydrationQueue.id),
      ),
    );
  await enqueueBuilderBodyHydrations(
    rows.flatMap((row) => {
      const entry = builderEntryFromSourceRow({
        row: row.sourceRow,
        sourceTable: row.source.sourceTable,
        fallbackTitle: row.document.title,
      });
      if (!entry) return [];
      return [
        {
          sourceId: args.sourceId,
          ownerEmail: row.item.ownerEmail,
          orgId: row.item.orgId,
          databaseItemId: row.item.id,
          documentId: row.item.documentId,
          sourceTable: row.source.sourceTable,
          entry,
          now: args.now,
          priority: args.documentId
            ? BUILDER_BODY_HYDRATION_OPEN_PRIORITY
            : BUILDER_BODY_HYDRATION_BACKGROUND_PRIORITY,
          preserveItemEvidence: true,
          resetAttempts: true,
        },
      ];
    }),
  );
}

export async function enqueueBuilderBodyHydrationForItems(args: {
  sourceId: string;
  ownerEmail: string;
  orgId: string | null;
  sourceTable: string;
  items: ContentDatabaseItem[];
  builderEntriesByDocumentId: Map<string, BuilderCmsSourceEntry> | undefined;
  now: string;
  processInBackground?: boolean;
}) {
  if (!args.builderEntriesByDocumentId?.size) return;
  const persistedStateByDocumentId = new Map<
    string,
    {
      entry: BuilderCmsSourceEntry;
      bodyHydrationStatus: string | null;
      bodyHydrationVersion: string | null;
      bodyHydrationReason: string | null;
      bodyHydrationRetryable: number | null;
      documentContent: string | null;
    }
  >();
  const documentIds = args.items.map((item) => item.document.id);
  for (const documentIdChunk of chunks(documentIds, idChunkSize())) {
    const rows = await getDb()
      .select({
        documentId: schema.contentDatabaseSourceRows.documentId,
        sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
        sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
        lastSourceUpdatedAt:
          schema.contentDatabaseSourceRows.lastSourceUpdatedAt,
        bodyHydrationStatus: schema.contentDatabaseItems.bodyHydrationStatus,
        bodyHydrationVersion: schema.contentDatabaseItems.bodyHydrationVersion,
        bodyHydrationReason: schema.contentDatabaseItems.bodyHydrationReason,
        bodyHydrationRetryable:
          schema.contentDatabaseItems.bodyHydrationRetryable,
        documentContent: schema.documents.content,
      })
      .from(schema.contentDatabaseSourceRows)
      .innerJoin(
        schema.contentDatabaseItems,
        eq(
          schema.contentDatabaseItems.id,
          schema.contentDatabaseSourceRows.databaseItemId,
        ),
      )
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentDatabaseSourceRows.documentId),
      )
      .where(
        and(
          eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
          inArray(schema.contentDatabaseSourceRows.documentId, documentIdChunk),
        ),
      );
    for (const row of rows) {
      const entry = builderEntryFromSourceRow({
        row,
        sourceTable: args.sourceTable,
        fallbackTitle: row.sourceRowId ?? row.documentId,
      });
      if (entry) {
        persistedStateByDocumentId.set(row.documentId, {
          entry,
          bodyHydrationStatus: row.bodyHydrationStatus,
          bodyHydrationVersion: row.bodyHydrationVersion,
          bodyHydrationReason: row.bodyHydrationReason,
          bodyHydrationRetryable: row.bodyHydrationRetryable,
          documentContent: row.documentContent,
        });
      }
    }
  }
  const requests: BuilderBodyHydrationEnqueueRequest[] = [];
  for (const item of args.items) {
    const entry = args.builderEntriesByDocumentId.get(item.document.id);
    if (!entry) continue;
    const persistedState = persistedStateByDocumentId.get(item.document.id);
    if (persistedState && persistedState.entry.id !== entry.id) continue;
    const persistedEntry = persistedState?.entry ?? entry;
    const bodyHydrationStatus =
      persistedState?.bodyHydrationStatus ?? item.bodyHydration?.status;
    const bodyHydrationVersion =
      persistedState?.bodyHydrationVersion ?? item.bodyHydration?.version;
    const bodyHydrationRetryable =
      persistedState?.bodyHydrationRetryable ??
      (item.bodyHydration?.retryable === false ? 0 : null);
    const bodyHydrationReason =
      persistedState?.bodyHydrationReason ?? item.bodyHydration?.reason;
    const documentContent =
      persistedState?.documentContent ?? item.document.content;
    const expectedVersion =
      bodyHydrationStatus === "unavailable" ||
      (bodyHydrationStatus === "error" && bodyHydrationRetryable === 0)
        ? builderBodyUnavailableVersion(persistedEntry)
        : builderBodyHydrationVersion(persistedEntry);
    if (
      (bodyHydrationStatus === "unavailable" ||
        (bodyHydrationStatus === "error" && bodyHydrationRetryable === 0) ||
        (bodyHydrationStatus === "hydrated" &&
          (bodyHydrationReason === "empty_body" ||
            (!isEffectivelyEmptyDocumentContent(documentContent) &&
              !builderBodyIsRawPlaceholderOnly(documentContent))))) &&
      bodyHydrationVersion === expectedVersion
    ) {
      continue;
    }
    requests.push({
      sourceId: args.sourceId,
      ownerEmail: args.ownerEmail,
      orgId: args.orgId,
      databaseItemId: item.id,
      documentId: item.document.id,
      sourceTable: args.sourceTable,
      entry,
      now: args.now,
    });
  }
  const queuedJobs = await enqueueBuilderBodyHydrations(requests);
  if (args.processInBackground === false) return;
  void processBuilderBodyHydrationQueue({
    sourceId: args.sourceId,
    limit: BUILDER_BODY_HYDRATION_BATCH_LIMIT,
    preloadedJobs: queuedJobs,
    preloadBodies: true,
  }).catch((error) => {
    console.error("Builder body hydration background kick failed", error);
  });
}

async function enqueueEmptyHydratedBuilderBodiesFromStoredRows(args: {
  source: ContentDatabaseSourceRowDb;
  now: string;
}) {
  const db = getDb();
  const requests: BuilderBodyHydrationEnqueueRequest[] = [];
  const rows = await db
    .select({
      item: {
        id: schema.contentDatabaseItems.id,
        ownerEmail: schema.contentDatabaseItems.ownerEmail,
        orgId: schema.contentDatabaseItems.orgId,
        documentId: schema.contentDatabaseItems.documentId,
      },
      sourceRow: {
        sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
        sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
        lastSourceUpdatedAt:
          schema.contentDatabaseSourceRows.lastSourceUpdatedAt,
      },
      document: {
        title: schema.documents.title,
        content: schema.documents.content,
      },
    })
    .from(schema.contentDatabaseSourceRows)
    .innerJoin(
      schema.contentDatabaseItems,
      eq(
        schema.contentDatabaseItems.id,
        schema.contentDatabaseSourceRows.databaseItemId,
      ),
    )
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseSourceRows.documentId),
    )
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, args.source.id),
        inArray(schema.contentDatabaseItems.bodyHydrationStatus, [
          "hydrated",
          "pending",
        ]),
        or(
          isNull(schema.documents.content),
          inArray(schema.documents.content, ["", "<empty-block/>"]),
          sql`${schema.documents.content} LIKE ${"%<empty-block%"}`,
          eq(sql<string>`TRIM(${schema.documents.content})`, ""),
        ),
      ),
    );
  for (const row of rows) {
    if (!isEffectivelyEmptyDocumentContent(row.document.content)) continue;
    const entry = builderEntryFromSourceRow({
      row: row.sourceRow,
      sourceTable: args.source.sourceTable,
      fallbackTitle: row.document.title,
    });
    // An empty body has nothing to fetch; its stored lossless copy is older.
    if (!entry || builderCmsBodyKnownEmpty(entry.sourceValues)) continue;
    const refreshedEntry =
      await refreshBuilderBodySourceValuesFromStoredLossless(entry);
    requests.push({
      sourceId: args.source.id,
      ownerEmail: row.item.ownerEmail,
      orgId: row.item.orgId,
      databaseItemId: row.item.id,
      documentId: row.item.documentId,
      sourceTable: args.source.sourceTable,
      entry: refreshedEntry,
      now: args.now,
    });
  }
  const queuedJobs = await enqueueBuilderBodyHydrations(requests);
  if (queuedJobs.length === 0) return;
  void processBuilderBodyHydrationQueue({
    sourceId: args.source.id,
    limit: BUILDER_BODY_HYDRATION_BATCH_LIMIT,
    preloadedJobs: queuedJobs,
  }).catch((error) => {
    console.error("Builder body hydration repair kick failed", error);
  });
}

/**
 * A Builder body read's values over the row's. Every body read goes through
 * this, so none of them overwrites Content's unpublished saves with the live
 * values Builder still returns.
 */
/**
 * `base` with a Builder read laid over it. Builder's empty body has no body
 * keys, so an older body in `base` would show through.
 */
function builderReadOverValues(
  base: Record<string, DocumentPropertyValue>,
  read: Record<string, DocumentPropertyValue>,
) {
  const next = { ...base, ...read };
  if (builderCmsBodyKnownEmpty(read)) {
    for (const key of BUILDER_CMS_BODY_BASELINE_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(read, key)) delete next[key];
    }
  }
  return next;
}

export function builderBodyReadSourceValues(
  rowValues: Record<string, DocumentPropertyValue>,
  entry: Pick<BuilderCmsSourceEntry, "sourceValues" | "rawEntry">,
) {
  const builderValues = {
    ...entry.sourceValues,
    ...builderCmsReferenceIdSourceValues(entry.rawEntry?.data),
  };
  const rowBase = { ...rowValues };
  // The row's reference id beside a value Builder returned would pair that
  // value with an id Builder may have replaced.
  for (const key of Object.keys(builderValues)) {
    const referenceKey = builderCmsReferenceIdKey(key);
    if (!Object.prototype.hasOwnProperty.call(builderValues, referenceKey)) {
      delete rowBase[referenceKey];
    }
  }
  return builderSourceValuesKeepingUnpublishedChanges({
    incoming: builderReadOverValues(rowBase, builderValues),
    existing: rowValues,
    incomingFilledFromRow: true,
    builderValues,
    builderRawEntry: entry.rawEntry,
  });
}

function parseHydrationEntry(
  row: ContentDatabaseBodyHydrationQueueRowDb,
): BuilderCmsSourceEntry | null {
  const parsed = parseObject<BuilderCmsSourceEntry>(row.sourceEntryJson);
  return parsed?.id ? parsed : null;
}

async function processBuilderBodyHydrationJob(
  row: ContentDatabaseBodyHydrationQueueRowDb,
  now: string,
  preloaded?: {
    sourceRow?: ContentDatabaseSourceRecordRowDb | null;
    documentContent?: string | null;
    bodyHydrationVersion?: string | null;
    bodyEntry?: BuilderCmsSourceEntry | null;
    expectedSourceSpace?: string | null;
    expectedSourceConnectionId?: string | null;
  },
) {
  const db = getDb();
  const entry = parseHydrationEntry(row);
  if (!entry) throw new Error("Builder body hydration entry is missing.");
  const queuedBlocksHash = stringSourceValue(
    entry.sourceValues,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  const bodyEntry =
    preloaded?.bodyEntry?.id === entry.id
      ? {
          ...preloaded.bodyEntry,
          sourceValues: builderReadOverValues(
            entry.sourceValues,
            preloaded.bodyEntry.sourceValues,
          ),
        }
      : entry;
  let activeSourceEntryJson = row.sourceEntryJson;
  let entryWithBody = await refreshBuilderBodySourceValuesFromStoredLossless(
    await withBuilderBodySourceValues(bodyEntry),
  );
  const [sourceRow = undefined] =
    preloaded?.sourceRow != null
      ? [preloaded.sourceRow]
      : await db
          .select()
          .from(schema.contentDatabaseSourceRows)
          .where(
            and(
              eq(schema.contentDatabaseSourceRows.sourceId, row.sourceId),
              eq(
                schema.contentDatabaseSourceRows.databaseItemId,
                row.databaseItemId,
              ),
            ),
          );
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(
      sourceRow?.sourceValuesJson ?? "{}",
    ) ?? {};
  const rebuiltBlocksHash = stringSourceValue(
    entryWithBody.sourceValues,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  const storedBlocksHash =
    queuedBlocksHash ??
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_BLOCKS_HASH_KEY);
  const isCodecMigration = builderBodyHydrationIsCodecMigration(
    preloaded?.bodyHydrationVersion,
  );
  if (
    builderBodyHydrationNeedsLiveBaseline({
      bodyHydrationVersion: preloaded?.bodyHydrationVersion,
      storedBlocksHash,
      rebuiltBlocksHash,
    })
  ) {
    if (!sourceRow) {
      throw new Error(
        "Builder body baseline migration requires a linked source row.",
      );
    }
    const liveRead = await readBuilderEntryWithLiveBodyFromSourceRow({
      row: sourceRow,
      sourceTable: row.sourceTable,
      fallbackTitle: entry.title,
      expectedSourceSpace: preloaded?.expectedSourceSpace,
      expectedSourceConnectionId: preloaded?.expectedSourceConnectionId,
    });
    if (liveRead.state === "not_found") {
      throw new BuilderBodyHydrationError(
        "Builder no longer returns the source entry needed for body migration.",
        "not_found",
        liveRead.providerStatus,
        true,
      );
    }
    entryWithBody = liveRead.entry;
  }
  const incomingBlocksHash = stringSourceValue(
    entryWithBody.sourceValues,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  const persistedBaselineLastUpdated =
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_LAST_UPDATED_KEY) ??
    stringSourceValue(sourceValues, "lastUpdated");
  const incomingLastUpdated =
    stringSourceValue(entryWithBody.sourceValues, "lastUpdated") ??
    entryWithBody.updatedAt;
  const unpublishedChanges = readBuilderCmsUnpublishedChanges(sourceValues);
  const incomingIsBodySavedOver =
    unpublishedChanges.state === "pending" &&
    !!incomingBlocksHash &&
    builderCmsBodyStillSavedOver(
      unpublishedChanges.changes,
      entryWithBody.sourceValues,
      entryWithBody.rawEntry,
    );
  if (
    !isCodecMigration &&
    !incomingIsBodySavedOver &&
    builderBodyBaselineHasSameVersionConflict({
      persistedBlocksHash: stringSourceValue(
        sourceValues,
        BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
      ),
      incomingBlocksHash,
      persistedLastUpdated: persistedBaselineLastUpdated,
      incomingLastUpdated,
    }) &&
    !builderBodyHydrationCanAdoptSameVersionVariant({
      documentContent: preloaded?.documentContent,
      persistedContent: stringSourceValue(
        sourceValues,
        BUILDER_CMS_BODY_CONTENT_KEY,
      ),
    })
  ) {
    throw new Error(
      "Builder returned inconsistent body variants for the same lastUpdated value; the stored baseline and local document were preserved for retry.",
    );
  }
  let nextValues = builderBodyReadSourceValues(sourceValues, entryWithBody);
  let nextContent =
    stringSourceValue(nextValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
  let emptyBodyRead: Extract<
    BuilderLiveBodyReadResult,
    { state: "empty_body" | "not_found" }
  > | null = null;
  // A known-empty body is written like any other body. The stored lossless
  // copy is older than it, so it is never rebuilt over one.
  const hasBody = (
    values: Record<string, DocumentPropertyValue>,
    content: string,
  ) => !!content.trim() || builderCmsBodyKnownEmpty(values);
  if (!hasBody(nextValues, nextContent)) {
    const rebuiltBaseEntry = sourceRow
      ? builderEntryFromSourceRow({
          row: sourceRow,
          sourceTable: row.sourceTable,
          fallbackTitle: entry.title,
        })
      : null;
    const rebuiltEntry = rebuiltBaseEntry
      ? await refreshBuilderBodySourceValuesFromStoredLossless(rebuiltBaseEntry)
      : null;
    if (rebuiltEntry) {
      const rebuiltValues = builderBodyReadSourceValues(
        sourceValues,
        rebuiltEntry,
      );
      const rebuiltContent =
        stringSourceValue(rebuiltValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
      if (hasBody(rebuiltValues, rebuiltContent)) {
        const rebuiltSourceEntryJson = JSON.stringify(rebuiltEntry);
        const [upgraded] = await db
          .update(schema.contentDatabaseBodyHydrationQueue)
          .set({
            sourceEntryJson: rebuiltSourceEntryJson,
            lastError: null,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.contentDatabaseBodyHydrationQueue.id, row.id),
              eq(
                schema.contentDatabaseBodyHydrationQueue.sourceEntryJson,
                activeSourceEntryJson,
              ),
              eq(
                schema.contentDatabaseBodyHydrationQueue.attempts,
                row.attempts,
              ),
            ),
          )
          .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
        if (!upgraded) return;
        activeSourceEntryJson = rebuiltSourceEntryJson;
        entryWithBody = rebuiltEntry;
        nextValues = rebuiltValues;
        nextContent = rebuiltContent;
      }
    }
    if (!hasBody(nextValues, nextContent) && sourceRow) {
      const liveRead = await readBuilderEntryWithLiveBodyFromSourceRow({
        row: sourceRow,
        sourceTable: row.sourceTable,
        fallbackTitle: entry.title,
        expectedSourceSpace: preloaded?.expectedSourceSpace,
        expectedSourceConnectionId: preloaded?.expectedSourceConnectionId,
      });
      if (liveRead.state === "not_found") {
        emptyBodyRead = liveRead;
      } else {
        const liveEntry = liveRead.entry;
        const liveValues = builderBodyReadSourceValues(sourceValues, liveEntry);
        const liveContent =
          stringSourceValue(liveValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
        if (hasBody(liveValues, liveContent)) {
          const liveSourceEntryJson = JSON.stringify(liveEntry);
          const [upgraded] = await db
            .update(schema.contentDatabaseBodyHydrationQueue)
            .set({
              sourceEntryJson: liveSourceEntryJson,
              lastError: null,
              updatedAt: now,
            })
            .where(
              and(
                eq(schema.contentDatabaseBodyHydrationQueue.id, row.id),
                eq(
                  schema.contentDatabaseBodyHydrationQueue.sourceEntryJson,
                  activeSourceEntryJson,
                ),
                eq(
                  schema.contentDatabaseBodyHydrationQueue.attempts,
                  row.attempts,
                ),
              ),
            )
            .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
          if (!upgraded) return;
          activeSourceEntryJson = liveSourceEntryJson;
          entryWithBody = liveEntry;
          nextValues = liveValues;
          nextContent = liveContent;
        } else if (liveRead.state === "empty_body") {
          emptyBodyRead = liveRead;
        }
      }
    }
  }
  if (!hasBody(nextValues, nextContent)) {
    const attempts = row.attempts;
    await db.transaction(async (tx) => {
      // The collection, then the membership before the queue row and the
      // page, as binding a field, enqueue and a save take them.
      await lockSourceCollections(tx, [row.sourceId]);
      await lockExistingDatabaseMemberships(tx, [row.databaseItemId]);
      const queueRowCas = builderBodyHydrationQueueOwnershipFilter(
        row,
        activeSourceEntryJson,
      );
      const markPendingIfReplaced = async () => {
        const [replacedByNewerJob = null] = await tx
          .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
          .from(schema.contentDatabaseBodyHydrationQueue)
          .where(eq(schema.contentDatabaseBodyHydrationQueue.id, row.id));
        if (!replacedByNewerJob) return;
        await tx
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "pending",
            bodyHydrationAttemptedAt: now,
            bodyHydrationError: null,
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
      };
      if (emptyBodyRead?.state === "empty_body") {
        const [stillOwnsQueueRow = null] = await tx
          .update(schema.contentDatabaseBodyHydrationQueue)
          .set({ updatedAt: now })
          .where(queueRowCas)
          .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
        if (!stillOwnsQueueRow) {
          await markPendingIfReplaced();
          return;
        }
        await lockDocumentRows(tx as unknown as ReturnType<typeof getDb>, [
          row.documentId,
        ]);
        const [document = null] = await tx
          .select({ content: schema.documents.content })
          .from(schema.documents)
          .where(eq(schema.documents.id, row.documentId));
        const localContent = document?.content ?? "";
        // The next refresh compares the version with the row as written.
        const writtenEntry = {
          ...emptyBodyRead.entry,
          updatedAt: emptyBodyRead.entry.updatedAt,
          // Only a row that stores no Builder body gets here: a body Builder
          // emptied comes back known-empty and is written like any other. The
          // page keeps its body, and the review can offer to push it.
          sourceValues: withBodyReadEditConflict({
            previousValues: sourceValues,
            nextValues: {
              ...builderBodyReadSourceValues(sourceValues, emptyBodyRead.entry),
              [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0,
            },
            bodyKept: !isEffectivelyEmptyDocumentContent(localContent),
            localContent,
            nextContent: "",
          }),
        };
        const [updatedSourceRow = null] = await tx
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: JSON.stringify(writtenEntry.sourceValues),
            lastSyncedAt: now,
            lastSourceUpdatedAt: writtenEntry.updatedAt,
            updatedAt: now,
          })
          .where(builderBodyHydrationSourceRowFilter(row, sourceRow))
          .returning({ id: schema.contentDatabaseSourceRows.id });
        if (!updatedSourceRow) {
          await leaveBuilderBodyHydrationPending(tx, {
            row,
            queueRowCas,
            now,
            error: BUILDER_BODY_HYDRATION_SOURCE_ROW_CHANGED,
          });
          return;
        }
        await materializeBodyReadFieldValues(tx, {
          sourceId: row.sourceId,
          ownerEmail: row.ownerEmail,
          rows: [
            { documentId: row.documentId, previousSourceValues: sourceValues },
          ],
          now,
        });
        const [deleted = null] = await tx
          .delete(schema.contentDatabaseBodyHydrationQueue)
          .where(queueRowCas)
          .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
        if (!deleted) {
          await markPendingIfReplaced();
          return;
        }
        await writeBuilderStatusValues(tx, {
          sourceId: row.sourceId,
          rows: [
            {
              documentId: row.documentId,
              sourceValues: writtenEntry.sourceValues,
            },
          ],
          now,
        });
        await tx
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "hydrated",
            bodyHydrationAttemptedAt: now,
            bodyHydrationError: null,
            bodyHydrationVersion: builderBodyHydrationVersion(writtenEntry),
            bodyHydrationReason: "empty_body",
            bodyHydrationProviderStatus: emptyBodyRead.providerStatus,
            bodyHydrationAttemptCount: attempts,
            bodyHydrationRetryable: 0,
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
        return;
      }
      if (builderBodyHydrationAttemptIsTerminal(attempts)) {
        const [deleted = null] = await tx
          .delete(schema.contentDatabaseBodyHydrationQueue)
          .where(queueRowCas)
          .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
        if (!deleted) {
          await markPendingIfReplaced();
          return;
        }
        const reason =
          emptyBodyRead?.state === "not_found"
            ? "not_found"
            : "conversion_failed";
        await tx
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "error",
            bodyHydrationAttemptedAt: now,
            bodyHydrationError:
              reason === "not_found"
                ? "Builder no longer returns this source entry. Refresh the source or retry after restoring access."
                : "Content could not construct a Builder body from the retained source record. Refresh the source to recover the authoritative body.",
            bodyHydrationVersion: builderBodyUnavailableVersion(entryWithBody),
            bodyHydrationReason: reason,
            bodyHydrationProviderStatus: emptyBodyRead
              ? emptyBodyRead.providerStatus
              : "local_source_record",
            bodyHydrationAttemptCount: attempts,
            bodyHydrationRetryable: reason === "not_found" ? 1 : 0,
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
        return;
      }
      const [stillOwnsQueueRow = null] = await tx
        .update(schema.contentDatabaseBodyHydrationQueue)
        .set({
          lastAttemptedAt: null,
          lastError: BUILDER_BODY_NOT_AVAILABLE_ERROR,
          nextAttemptAt: builderBodyHydrationNextAttemptAt(attempts, now),
          updatedAt: now,
        })
        .where(queueRowCas)
        .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
      if (!stillOwnsQueueRow) {
        await markPendingIfReplaced();
        return;
      }
      await tx
        .update(schema.contentDatabaseItems)
        .set({
          bodyHydrationStatus: "pending",
          bodyHydrationAttemptedAt: now,
          bodyHydrationError: BUILDER_BODY_NOT_AVAILABLE_ERROR,
          bodyHydrationReason:
            emptyBodyRead?.state === "not_found" ? "not_found" : null,
          bodyHydrationProviderStatus: emptyBodyRead
            ? emptyBodyRead.providerStatus
            : null,
          bodyHydrationAttemptCount: attempts,
          bodyHydrationRetryable: 1,
          updatedAt: now,
        })
        .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
    });
    return;
  }
  const previousContent =
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
  let wroteBody = false;
  await db.transaction(async (tx) => {
    // The collection, then the membership before the queue row and the page,
    // as binding a field, enqueue and a save take them.
    await lockSourceCollections(tx, [row.sourceId]);
    await lockExistingDatabaseMemberships(tx, [row.databaseItemId]);
    const queueRowCas = builderBodyHydrationQueueOwnershipFilter(
      row,
      activeSourceEntryJson,
    );
    const markPendingIfReplaced = async () => {
      const [replacedByNewerJob] = await tx
        .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
        .from(schema.contentDatabaseBodyHydrationQueue)
        .where(eq(schema.contentDatabaseBodyHydrationQueue.id, row.id));
      if (!replacedByNewerJob) return;
      await tx
        .update(schema.contentDatabaseItems)
        .set({
          bodyHydrationStatus: "pending",
          bodyHydrationAttemptedAt: now,
          bodyHydrationError: null,
          updatedAt: now,
        })
        .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
    };
    const [stillOwnsQueueRow] = await tx
      .update(schema.contentDatabaseBodyHydrationQueue)
      .set({
        updatedAt: now,
      })
      .where(queueRowCas)
      .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
    if (!stillOwnsQueueRow) {
      await markPendingIfReplaced();
      return;
    }
    // Whether the page keeps its body, and whether that is flagged, rests on
    // the body as it stands under the page's lock.
    await lockDocumentRows(tx as unknown as ReturnType<typeof getDb>, [
      row.documentId,
    ]);
    const [document = null] = await tx
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, row.documentId));
    const documentContent = document?.content;
    const currentContent = documentContent ?? "";
    const keptContent = await keepInteractiveHtmlBlocks({
      db: tx as unknown as ReturnType<typeof getDb>,
      documentId: row.documentId,
      local: currentContent,
      incoming: nextContent,
    });
    if (keptContent !== nextContent) {
      nextContent = keptContent;
      nextValues = {
        ...nextValues,
        [BUILDER_CMS_BODY_CONTENT_KEY]: keptContent,
      };
    }
    const shouldWriteBody =
      currentContent === "" ||
      isEffectivelyEmptyDocumentContent(currentContent) ||
      currentContent === previousContent ||
      currentContent.trim() === "" ||
      builderBodyIsRawPlaceholderOnly(currentContent) ||
      builderBodyHasLegacyPreservedComponentPlaceholders(currentContent) ||
      builderBodyNeedsSourceComponentWrite({
        currentContent,
        nextContent,
      });
    nextValues = withBodyReadEditConflict({
      previousValues: sourceValues,
      nextValues,
      bodyKept: !shouldWriteBody,
      localContent: currentContent,
      nextContent,
    });
    if (shouldWriteBody) {
      const contentCas =
        isEffectivelyEmptyDocumentContent(currentContent) &&
        isEffectivelyEmptyDocumentContent(previousContent)
          ? documentContent === null || documentContent === undefined
            ? isNull(schema.documents.content)
            : eq(schema.documents.content, documentContent)
          : eq(schema.documents.content, currentContent);
      const legacy = await lockLegacyBodyWrites(tx, [row.documentId], {
        operation: "Builder body hydration",
        content: nextContent,
      });
      const [updatedDocument] = await tx
        .update(schema.documents)
        .set({
          content: nextContent,
          bodyRevision: legacy.bodyRevision(nextContent),
          updatedAt: now,
        })
        .where(and(eq(schema.documents.id, row.documentId), contentCas))
        .returning({ id: schema.documents.id });
      wroteBody = Boolean(updatedDocument);
      if (wroteBody) {
        await syncPageLinks(tx as unknown as ReturnType<typeof getDb>, {
          documentId: row.documentId,
          before: currentContent,
          after: nextContent,
        });
      }
    }
    if (shouldWriteBody && !wroteBody) {
      await leaveBuilderBodyHydrationPending(tx, {
        row,
        queueRowCas,
        now,
        error:
          "Skipped Builder body hydration because the document changed during sync.",
      });
      return;
    }
    // The next refresh compares the version with the row as written.
    // A queued entry is JSON the queue stored, so its time can be missing.
    const queuedUpdatedAt = entryWithBody.updatedAt as
      | string
      | null
      | undefined;
    const writtenEntry = {
      ...entryWithBody,
      updatedAt: queuedUpdatedAt ?? now,
      sourceValues: nextValues,
    };
    const [updatedSourceRow] = await tx
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify(writtenEntry.sourceValues),
        lastSyncedAt: now,
        lastSourceUpdatedAt: writtenEntry.updatedAt,
        updatedAt: now,
      })
      .where(builderBodyHydrationSourceRowFilter(row, sourceRow))
      .returning({ id: schema.contentDatabaseSourceRows.id });
    if (!updatedSourceRow) {
      await leaveBuilderBodyHydrationPending(tx, {
        row,
        queueRowCas,
        now,
        error: BUILDER_BODY_HYDRATION_SOURCE_ROW_CHANGED,
      });
      return;
    }
    await materializeBodyReadFieldValues(tx, {
      sourceId: row.sourceId,
      ownerEmail: row.ownerEmail,
      rows: [
        { documentId: row.documentId, previousSourceValues: sourceValues },
      ],
      now,
    });
    const [deleted] = await tx
      .delete(schema.contentDatabaseBodyHydrationQueue)
      .where(queueRowCas)
      .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
    if (!deleted) {
      const [replacedByNewerJob] = await tx
        .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
        .from(schema.contentDatabaseBodyHydrationQueue)
        .where(eq(schema.contentDatabaseBodyHydrationQueue.id, row.id));
      if (replacedByNewerJob) {
        await tx
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "pending",
            bodyHydrationAttemptedAt: now,
            bodyHydrationError: null,
            updatedAt: now,
          })
          .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
      }
      return;
    }
    await writeBuilderStatusValues(tx, {
      sourceId: row.sourceId,
      rows: [
        { documentId: row.documentId, sourceValues: writtenEntry.sourceValues },
      ],
      now,
    });
    await tx
      .update(schema.contentDatabaseItems)
      .set({
        bodyHydrationStatus: "hydrated",
        bodyHydrationAttemptedAt: now,
        bodyHydrationError: null,
        bodyHydrationVersion: builderBodyHydrationVersion(writtenEntry),
        bodyHydrationReason: builderCmsBodyKnownEmpty(nextValues)
          ? "empty_body"
          : null,
        bodyHydrationProviderStatus: "http_200",
        bodyHydrationAttemptCount: row.attempts,
        bodyHydrationRetryable: 0,
        updatedAt: now,
      })
      .where(eq(schema.contentDatabaseItems.id, row.databaseItemId));
  });
  // Keep persisted and in-memory Yjs state intact. The SQL content + updatedAt
  // written above are authoritative; an open full-page editor reconciles that
  // snapshot into its Y.Doc. Deleting collab state here can race a connected
  // client, briefly bootstrap an empty fragment, and let that stale client
  // repersist the empty state over the newly hydrated Builder body.
}

/**
 * An edited body stays, and the row records it when Builder changed the body
 * too, as a refresh does for a field. With no Builder body stored before, a
 * body Builder deleted looks like one it never had, so that counts as changed.
 */
function withBodyReadEditConflict(args: {
  previousValues: Record<string, DocumentPropertyValue>;
  nextValues: Record<string, DocumentPropertyValue>;
  bodyKept: boolean;
  localContent: string;
  nextContent: string;
}) {
  const previousContent =
    stringSourceValue(args.previousValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
  const previousBodyUnknown =
    !previousContent.trim() && !builderCmsBodyKnownEmpty(args.previousValues);
  const previousConflicts = readBuilderCmsEditConflicts(args.previousValues);
  return withBuilderCmsEditConflicts(args.nextValues, {
    ownedKeys: [BUILDER_CMS_BODY_CONTENT_KEY],
    conflictedKeys:
      args.bodyKept &&
      args.localContent !== args.nextContent &&
      (previousBodyUnknown ||
        previousContent !== args.nextContent ||
        previousConflicts.state === "invalid" ||
        (previousConflicts.state === "recorded" &&
          previousConflicts.sourceFieldKeys.includes(
            BUILDER_CMS_BODY_CONTENT_KEY,
          )))
        ? [BUILDER_CMS_BODY_CONTENT_KEY]
        : [],
  });
}

/**
 * Takes the collections' locks for these sources, as binding and unbinding a
 * field take them, so the field mappings read afterwards stay current until
 * commit. Take it before the rows' membership locks.
 */
async function lockSourceCollections(
  tx: ReturnType<typeof getDb>,
  sourceIds: string[],
) {
  const sources = await tx
    .select({ databaseId: schema.contentDatabaseSources.databaseId })
    .from(schema.contentDatabaseSources)
    .where(inArray(schema.contentDatabaseSources.id, sortRowIds(sourceIds)));
  for (const databaseId of sortRowIds(
    sources.map((source: { databaseId: string }) => source.databaseId),
  )) {
    await lockContentDatabaseMutation(tx, databaseId);
  }
}

/**
 * A live body read also returns Builder's current field values and title,
 * which can be newer than the refresh that queued it. The row's properties
 * and page title follow them as a refresh's do; otherwise the next refresh
 * would take a value left behind for Content's edit. Call it under
 * `lockSourceCollections` and the rows' membership locks, after their source
 * rows are written.
 */
async function materializeBodyReadFieldValues(
  tx: ReturnType<typeof getDb>,
  args: {
    sourceId: string;
    ownerEmail: string;
    rows: Array<{
      documentId: string;
      previousSourceValues: Record<string, DocumentPropertyValue>;
    }>;
    now: string;
  },
) {
  await materializeLockedSourceFieldPropertyValues(tx, {
    database: { ownerEmail: args.ownerEmail },
    sourceId: args.sourceId,
    fields: await tx
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, args.sourceId)),
    documentIds: args.rows.map((row) => row.documentId),
    now: args.now,
    previousSourceValuesByDocumentId: new Map(
      args.rows.map((row) => [row.documentId, row.previousSourceValues]),
    ),
  });
  const previousByDocumentId = new Map(
    args.rows.map((row) => [row.documentId, row.previousSourceValues]),
  );
  const documentIds = args.rows.map((row) => row.documentId);
  await lockDocumentRows(tx as ReturnType<typeof getDb>, documentIds);
  const titleUpdates: Array<{ id: string; value: string }> = [];
  const editConflicts: Array<{ id: string; value: string }> = [];
  for (const idChunk of chunks(documentIds, idChunkSize())) {
    // guard:allow-unscoped — reads the titles of the source's own pages, which this body read locked with their rows.
    const documents: Array<{ id: string; title: string }> = await tx
      .select({ id: schema.documents.id, title: schema.documents.title })
      .from(schema.documents)
      .where(inArray(schema.documents.id, idChunk));
    const sourceRows: Array<{
      id: string;
      documentId: string;
      sourceDisplayKey: string;
      sourceValuesJson: string;
    }> = await tx
      .select({
        id: schema.contentDatabaseSourceRows.id,
        documentId: schema.contentDatabaseSourceRows.documentId,
        sourceDisplayKey: schema.contentDatabaseSourceRows.sourceDisplayKey,
        sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
      })
      .from(schema.contentDatabaseSourceRows)
      .where(
        and(
          eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
          inArray(schema.contentDatabaseSourceRows.documentId, idChunk),
        ),
      );
    const localTitleById = new Map(
      documents.map((document) => [document.id, document.title.trim()]),
    );
    for (const row of sourceRows) {
      const localTitle = localTitleById.get(row.documentId);
      const previousValues = previousByDocumentId.get(row.documentId);
      if (localTitle === undefined || !previousValues) continue;
      const sourceValues = parseObject<Record<string, DocumentPropertyValue>>(
        row.sourceValuesJson,
      );
      // Left for the review to flag rather than rewritten from nothing.
      if (!sourceValues) continue;
      const read = builderPageTitleRead({
        localTitle,
        previousValues,
        previousDisplayKey: row.sourceDisplayKey,
        sourceValues,
        displayKey: row.sourceDisplayKey,
      });
      if (read.title) {
        titleUpdates.push({ id: row.documentId, value: read.title });
      }
      const nextSourceValues = withBuilderCmsEditConflicts(sourceValues, {
        ownedKeys: [BUILDER_CMS_TITLE_CONFLICT_KEY],
        conflictedKeys: read.conflicted ? [BUILDER_CMS_TITLE_CONFLICT_KEY] : [],
      });
      if (
        stableValueString(nextSourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY]) !==
        stableValueString(sourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY])
      ) {
        editConflicts.push({
          id: row.id,
          value: JSON.stringify(nextSourceValues),
        });
      }
    }
  }
  await writeDocumentTitles(tx, titleUpdates, args.now);
  await writeSourceValuesJson(tx, editConflicts, args.now);
}

type PreparedPristineBuilderBodyHydration = {
  job: ContentDatabaseBodyHydrationQueueRowDb;
  sourceRow: ContentDatabaseSourceRecordRowDb;
  documentContent: string;
  content: string;
  previousSourceValues: Record<string, DocumentPropertyValue>;
  sourceValues: Record<string, DocumentPropertyValue>;
  sourceValuesJson: string;
  lastSourceUpdatedAt: string;
  bodyHydrationVersion: string;
};

class PristineBuilderBodyHydrationCasMiss extends Error {}

function hydrationCaseSql<T>(
  idColumn: unknown,
  fallbackColumn: unknown,
  values: Array<{ id: string; value: T }>,
) {
  const cases = values.map(({ id, value }) => sql`WHEN ${id} THEN ${value}`);
  return sql<T>`CASE ${idColumn} ${sql.join(cases, sql` `)} ELSE ${fallbackColumn} END`;
}

async function writeDocumentTitles(
  tx: ReturnType<typeof getDb>,
  updates: Array<{ id: string; value: string }>,
  now: string,
) {
  for (const batch of chunks(updates, bulkChunkSizeForColumnCount(3))) {
    await tx
      .update(schema.documents)
      .set({
        title: hydrationCaseSql(
          schema.documents.id,
          schema.documents.title,
          batch,
        ),
        updatedAt: now,
      })
      .where(
        inArray(
          schema.documents.id,
          batch.map((update) => update.id),
        ),
      );
  }
}

async function writeSourceValuesJson(
  tx: ReturnType<typeof getDb>,
  updates: Array<{ id: string; value: string }>,
  now: string,
) {
  for (const batch of chunks(updates, bulkChunkSizeForColumnCount(3))) {
    await tx
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: hydrationCaseSql(
          schema.contentDatabaseSourceRows.id,
          schema.contentDatabaseSourceRows.sourceValuesJson,
          batch,
        ),
        updatedAt: now,
      })
      .where(
        inArray(
          schema.contentDatabaseSourceRows.id,
          batch.map((update) => update.id),
        ),
      );
  }
}

const BUILDER_BODY_HYDRATION_SOURCE_ROW_CHANGED =
  "Skipped Builder body hydration because the source row changed during sync.";

/** The source row as the job read it, so a save or refresh since then wins. */
function builderBodyHydrationSourceRowFilter(
  job: ContentDatabaseBodyHydrationQueueRowDb,
  sourceRow: ContentDatabaseSourceRecordRowDb | undefined,
) {
  return and(
    eq(schema.contentDatabaseSourceRows.sourceId, job.sourceId),
    eq(schema.contentDatabaseSourceRows.databaseItemId, job.databaseItemId),
    sourceRow
      ? eq(
          schema.contentDatabaseSourceRows.sourceValuesJson,
          sourceRow.sourceValuesJson,
        )
      : isNull(schema.contentDatabaseSourceRows.id),
  );
}

/** Keeps a job queued, with the reason this attempt skipped its write. */
async function leaveBuilderBodyHydrationPending(
  tx: Pick<ReturnType<typeof getDb>, "update">,
  args: {
    row: ContentDatabaseBodyHydrationQueueRowDb;
    queueRowCas: ReturnType<typeof builderBodyHydrationQueueOwnershipFilter>;
    now: string;
    error: string;
  },
) {
  const [stillQueued = null] = await tx
    .update(schema.contentDatabaseBodyHydrationQueue)
    .set({ lastError: args.error, updatedAt: args.now })
    .where(args.queueRowCas)
    .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
  if (!stillQueued) return;
  await tx
    .update(schema.contentDatabaseItems)
    .set({
      bodyHydrationStatus: "pending",
      bodyHydrationAttemptedAt: args.now,
      bodyHydrationError: args.error,
      updatedAt: args.now,
    })
    .where(eq(schema.contentDatabaseItems.id, args.row.databaseItemId));
}

function builderBodyHydrationQueueOwnershipFilter(
  job: ContentDatabaseBodyHydrationQueueRowDb,
  sourceEntryJson = job.sourceEntryJson,
) {
  return and(
    eq(schema.contentDatabaseBodyHydrationQueue.id, job.id),
    eq(
      schema.contentDatabaseBodyHydrationQueue.sourceEntryJson,
      sourceEntryJson,
    ),
    eq(schema.contentDatabaseBodyHydrationQueue.attempts, job.attempts),
  );
}

async function preparePristineBuilderBodyHydration(args: {
  job: ContentDatabaseBodyHydrationQueueRowDb;
  sourceRow: ContentDatabaseSourceRecordRowDb | null;
  documentContent: string | null | undefined;
  bodyHydrationVersion: string | null;
  bodyEntry: BuilderCmsSourceEntry | null;
}): Promise<PreparedPristineBuilderBodyHydration | null> {
  const { job, sourceRow, documentContent, bodyHydrationVersion, bodyEntry } =
    args;
  if (
    job.attempts !== 1 ||
    !sourceRow ||
    !bodyEntry ||
    bodyHydrationVersion !== null ||
    !isEffectivelyEmptyDocumentContent(documentContent ?? "") ||
    sourceRow.sourceRowId !== job.sourceRowId ||
    bodyEntry.id !== job.sourceRowId
  ) {
    return null;
  }
  const queuedEntry = parseHydrationEntry(job);
  if (!queuedEntry || queuedEntry.id !== bodyEntry.id) return null;
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(
      sourceRow.sourceValuesJson,
    ) ?? {};
  if (
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_CONTENT_KEY)?.trim() ||
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_BLOCKS_HASH_KEY)
  ) {
    return null;
  }
  const queuedLastUpdated =
    stringSourceValue(queuedEntry.sourceValues, "lastUpdated") ??
    queuedEntry.updatedAt;
  const bodyLastUpdated =
    stringSourceValue(bodyEntry.sourceValues, "lastUpdated") ??
    bodyEntry.updatedAt;
  if (
    queuedLastUpdated &&
    bodyLastUpdated &&
    queuedLastUpdated !== bodyLastUpdated
  ) {
    return null;
  }
  const entryWithBody = await refreshBuilderBodySourceValuesFromStoredLossless(
    await withBuilderBodySourceValues({
      ...bodyEntry,
      sourceValues: builderReadOverValues(
        queuedEntry.sourceValues,
        bodyEntry.sourceValues,
      ),
    }),
  );
  const nextValues = builderBodyReadSourceValues(sourceValues, entryWithBody);
  const content =
    stringSourceValue(nextValues, BUILDER_CMS_BODY_CONTENT_KEY) ?? "";
  if (!content.trim()) return null;
  return {
    job,
    sourceRow,
    documentContent: documentContent ?? "",
    content,
    previousSourceValues: sourceValues,
    sourceValues: nextValues,
    sourceValuesJson: JSON.stringify(nextValues),
    lastSourceUpdatedAt: entryWithBody.updatedAt ?? new Date().toISOString(),
    bodyHydrationVersion: builderBodyHydrationVersion(entryWithBody),
  };
}

async function persistPristineBuilderBodyHydrationsInBulk(
  prepared: PreparedPristineBuilderBodyHydration[],
  now: string,
  runDeadline = Number.POSITIVE_INFINITY,
) {
  const db = getDb();
  const persistedJobIds = new Set<string>();
  const chunkLimit = builderBodyHydrationBulkChunkLimit();
  for (const batch of chunks(prepared, chunkLimit)) {
    if (persistedJobIds.size > 0 && Date.now() >= runDeadline) break;
    try {
      await db.transaction(async (tx) => {
        const queueOwnership = batch.map(({ job }) =>
          builderBodyHydrationQueueOwnershipFilter(job),
        );
        // Collections, memberships, then pages, each by id, as binding a
        // field and saves take them; the writes below take pages first and in
        // scan order.
        await lockSourceCollections(
          tx,
          batch.map((row) => row.job.sourceId),
        );
        await lockExistingDatabaseMemberships(
          tx,
          batch.map((row) => row.job.databaseItemId),
        );
        await lockDocumentRows(
          tx as unknown as ReturnType<typeof getDb>,
          batch.map((row) => row.job.documentId),
        );

        const hydratedContent = hydrationCaseSql(
          schema.documents.id,
          schema.documents.content,
          batch.map((row) => ({
            id: row.job.documentId,
            value: row.content,
          })),
        );
        const legacy = await lockLegacyBodyWrites(
          tx,
          batch.map((row) => row.job.documentId),
          {
            operation: "Builder body hydration",
            content: new Map(
              batch.map((row) => [row.job.documentId, row.content]),
            ),
          },
        ).catch((error: unknown) => {
          // The per-row path below refuses that page's job on its own.
          if (isUnsupportedBodyWriter(error)) {
            throw new PristineBuilderBodyHydrationCasMiss(
              "A Builder body hydration page takes body writes through its live copy.",
            );
          }
          throw error;
        });
        const updatedDocuments = await tx
          .update(schema.documents)
          .set({
            content: hydratedContent,
            bodyRevision: legacy.bodyRevision(hydratedContent),
            updatedAt: now,
          })
          .where(
            or(
              ...batch.map((row) =>
                and(
                  eq(schema.documents.id, row.job.documentId),
                  eq(schema.documents.content, row.documentContent),
                ),
              ),
            ),
          )
          .returning({ id: schema.documents.id });
        if (updatedDocuments.length !== batch.length) {
          throw new PristineBuilderBodyHydrationCasMiss(
            "Builder body hydration document changed.",
          );
        }
        await syncPageLinksMany(
          tx as unknown as ReturnType<typeof getDb>,
          batch.map((row) => ({
            documentId: row.job.documentId,
            before: row.documentContent,
            after: row.content,
          })),
        );

        const updatedSourceRows = await tx
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: hydrationCaseSql(
              schema.contentDatabaseSourceRows.id,
              schema.contentDatabaseSourceRows.sourceValuesJson,
              batch.map((row) => ({
                id: row.sourceRow.id,
                value: row.sourceValuesJson,
              })),
            ),
            lastSyncedAt: now,
            lastSourceUpdatedAt: hydrationCaseSql(
              schema.contentDatabaseSourceRows.id,
              schema.contentDatabaseSourceRows.lastSourceUpdatedAt,
              batch.map((row) => ({
                id: row.sourceRow.id,
                value: row.lastSourceUpdatedAt,
              })),
            ),
            updatedAt: now,
          })
          .where(
            or(
              ...batch.map((row) =>
                and(
                  eq(schema.contentDatabaseSourceRows.id, row.sourceRow.id),
                  eq(
                    schema.contentDatabaseSourceRows.sourceId,
                    row.job.sourceId,
                  ),
                  eq(
                    schema.contentDatabaseSourceRows.databaseItemId,
                    row.job.databaseItemId,
                  ),
                  eq(
                    schema.contentDatabaseSourceRows.sourceValuesJson,
                    row.sourceRow.sourceValuesJson,
                  ),
                ),
              ),
            ),
          )
          .returning({ id: schema.contentDatabaseSourceRows.id });
        if (updatedSourceRows.length !== batch.length) {
          throw new PristineBuilderBodyHydrationCasMiss(
            "Builder body hydration source row changed.",
          );
        }

        const deletedQueueRows = await tx
          .delete(schema.contentDatabaseBodyHydrationQueue)
          .where(or(...queueOwnership))
          .returning({
            id: schema.contentDatabaseBodyHydrationQueue.id,
          });
        if (deletedQueueRows.length !== batch.length) {
          throw new PristineBuilderBodyHydrationCasMiss(
            "Builder body hydration queue changed.",
          );
        }

        const updatedItems = await tx
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "hydrated",
            bodyHydrationAttemptedAt: now,
            bodyHydrationError: null,
            bodyHydrationVersion: hydrationCaseSql(
              schema.contentDatabaseItems.id,
              schema.contentDatabaseItems.bodyHydrationVersion,
              batch.map((row) => ({
                id: row.job.databaseItemId,
                value: row.bodyHydrationVersion,
              })),
            ),
            bodyHydrationReason: null,
            bodyHydrationProviderStatus: "http_200",
            bodyHydrationAttemptCount: hydrationCaseSql(
              schema.contentDatabaseItems.id,
              schema.contentDatabaseItems.bodyHydrationAttemptCount,
              batch.map((row) => ({
                id: row.job.databaseItemId,
                value: row.job.attempts,
              })),
            ),
            bodyHydrationRetryable: 0,
            updatedAt: now,
          })
          .where(
            and(
              inArray(
                schema.contentDatabaseItems.id,
                batch.map((row) => row.job.databaseItemId),
              ),
              eq(schema.contentDatabaseItems.bodyHydrationStatus, "hydrating"),
            ),
          )
          .returning({ id: schema.contentDatabaseItems.id });
        if (updatedItems.length !== batch.length) {
          throw new PristineBuilderBodyHydrationCasMiss(
            "Builder body hydration item changed.",
          );
        }
        for (const sourceId of new Set(batch.map((row) => row.job.sourceId))) {
          const sourceBatch = batch.filter(
            (row) => row.job.sourceId === sourceId,
          );
          const [first = null] = sourceBatch;
          if (!first) continue;
          await writeBuilderStatusValues(tx, {
            sourceId,
            rows: sourceBatch.map((row) => ({
              documentId: row.job.documentId,
              sourceValues: row.sourceValues,
            })),
            now,
          });
          await materializeBodyReadFieldValues(tx, {
            sourceId,
            ownerEmail: first.job.ownerEmail,
            rows: sourceBatch.map((row) => ({
              documentId: row.job.documentId,
              previousSourceValues: row.previousSourceValues,
            })),
            now,
          });
        }
      });
      for (const row of batch) persistedJobIds.add(row.job.id);
    } catch (error) {
      if (!(error instanceof PristineBuilderBodyHydrationCasMiss)) throw error;
      // The transaction rolled the whole chunk back. The existing per-row path
      // below reloads its conflict-sensitive state and preserves the safer
      // edit, migration, retry, and unavailable-body semantics.
    }
  }
  return persistedJobIds;
}

export function builderBodyHydrationBulkChunkLimit() {
  return Math.max(
    bulkChunkSizeForColumnCount(
      BUILDER_BODY_HYDRATION_MAX_BOUND_PARAMS_PER_ROW,
    ),
    BUILDER_BODY_HYDRATION_POSTGRES_BULK_LIMIT,
  );
}

async function enqueueStaleBuilderBodyHydrationForOpenDocument(args: {
  sourceId: string;
  documentId: string;
  now: string;
}) {
  const db = getDb();
  const [row] = await db
    .select({
      source: schema.contentDatabaseSources,
      item: schema.contentDatabaseItems,
      sourceRow: schema.contentDatabaseSourceRows,
      document: schema.documents,
    })
    .from(schema.contentDatabaseSourceRows)
    .innerJoin(
      schema.contentDatabaseSources,
      eq(
        schema.contentDatabaseSources.id,
        schema.contentDatabaseSourceRows.sourceId,
      ),
    )
    .innerJoin(
      schema.contentDatabaseItems,
      eq(
        schema.contentDatabaseItems.id,
        schema.contentDatabaseSourceRows.databaseItemId,
      ),
    )
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseSourceRows.documentId),
    )
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
        eq(schema.contentDatabaseSourceRows.documentId, args.documentId),
      ),
    );
  if (!row || row.source.sourceType !== "builder-cms") return;
  const entry = builderEntryFromSourceRow({
    row: row.sourceRow,
    sourceTable: row.source.sourceTable,
    fallbackTitle: row.document.title,
  });
  if (!entry) return;
  const refreshedEntry =
    await refreshBuilderBodySourceValuesFromStoredLossless(entry);
  if (
    !builderStoredBodyIsStale({ item: row.item, entry: refreshedEntry }) &&
    !builderBodyHasLegacyPreservedComponentPlaceholders(row.document.content) &&
    !builderBodyNeedsSourceComponentWrite({
      currentContent: row.document.content,
      nextContent: stringSourceValue(
        refreshedEntry.sourceValues,
        BUILDER_CMS_BODY_CONTENT_KEY,
      ),
    })
  ) {
    return;
  }
  await enqueueBuilderBodyHydration({
    sourceId: args.sourceId,
    ownerEmail: row.item.ownerEmail,
    orgId: row.item.orgId,
    databaseItemId: row.item.id,
    documentId: row.item.documentId,
    sourceTable: row.source.sourceTable,
    entry: refreshedEntry,
    now: args.now,
    priority: BUILDER_BODY_HYDRATION_OPEN_PRIORITY,
  });
}

export async function processBuilderBodyHydrationQueue(args: {
  sourceId: string;
  documentId?: string | null;
  limit?: number | null;
  preloadedJobs?: ContentDatabaseBodyHydrationQueueRowDb[];
  preloadBodies?: boolean;
  retryFailed?: boolean;
  retryTerminal?: boolean;
  runBudgetMs?: number;
}) {
  const runDeadline =
    Date.now() + (args.runBudgetMs ?? BUILDER_BODY_HYDRATION_RUN_BUDGET_MS);
  const db = getDb();
  const [hydrationSource] = await db
    .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.id, args.sourceId));
  const hydrationSourceMetadata = hydrationSource
    ? (parseObject<SourceMetadataRecord>(hydrationSource.metadataJson) ?? {})
    : {};
  const limit = normalizeHydrationLimit(args.limit);
  const now = new Date().toISOString();
  if (args.retryFailed) {
    await reenqueueRetryableBuilderBodyHydration({
      sourceId: args.sourceId,
      documentId: args.documentId,
      includeTerminal: args.retryTerminal,
      now,
    });
  }
  if (args.documentId && !args.retryFailed) {
    await enqueueStaleBuilderBodyHydrationForOpenDocument({
      sourceId: args.sourceId,
      documentId: args.documentId,
      now,
    });
    await db
      .update(schema.contentDatabaseBodyHydrationQueue)
      .set({
        priority: BUILDER_BODY_HYDRATION_OPEN_PRIORITY,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.contentDatabaseBodyHydrationQueue.sourceId, args.sourceId),
          eq(
            schema.contentDatabaseBodyHydrationQueue.documentId,
            args.documentId,
          ),
        ),
      );
  }
  const claimLeaseCutoff = new Date(
    Date.now() - BUILDER_BODY_HYDRATION_CLAIM_LEASE_MS,
  ).toISOString();
  const persistedJobs = async (queryLimit: number) =>
    db
      .select()
      .from(schema.contentDatabaseBodyHydrationQueue)
      .where(
        and(
          or(
            isNull(schema.contentDatabaseBodyHydrationQueue.nextAttemptAt),
            lte(schema.contentDatabaseBodyHydrationQueue.nextAttemptAt, now),
          ),
          args.preloadBodies === true
            ? or(
                isNull(
                  schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                ),
                lt(
                  schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                  claimLeaseCutoff,
                ),
              )
            : undefined,
          args.documentId
            ? and(
                eq(
                  schema.contentDatabaseBodyHydrationQueue.sourceId,
                  args.sourceId,
                ),
                eq(
                  schema.contentDatabaseBodyHydrationQueue.documentId,
                  args.documentId,
                ),
              )
            : eq(
                schema.contentDatabaseBodyHydrationQueue.sourceId,
                args.sourceId,
              ),
        ),
      )
      .orderBy(
        asc(schema.contentDatabaseBodyHydrationQueue.priority),
        asc(schema.contentDatabaseBodyHydrationQueue.createdAt),
      )
      .limit(queryLimit);
  const jobs = await (args.preloadedJobs?.length && !args.documentId
    ? (() => {
        const preloadedJobs = sortBuilderBodyHydrationQueueForProcessing(
          args.preloadedJobs!.filter(
            (job) =>
              job.sourceId === args.sourceId &&
              (!job.nextAttemptAt || job.nextAttemptAt <= now) &&
              (args.preloadBodies !== true ||
                !job.lastAttemptedAt ||
                job.lastAttemptedAt < claimLeaseCutoff),
          ),
        ).slice(0, limit);
        return persistedJobs(limit + preloadedJobs.length).then((rows) => {
          const preloadedIds = new Set(preloadedJobs.map((job) => job.id));
          return sortBuilderBodyHydrationQueueForProcessing([
            ...preloadedJobs,
            ...rows.filter((row) => !preloadedIds.has(row.id)),
          ]).slice(0, limit);
        });
      })()
    : persistedJobs(limit));

  let succeeded = 0;
  let failed = 0;
  const claimedJobs: ContentDatabaseBodyHydrationQueueRowDb[] = [];
  for (const jobChunk of chunks(
    jobs,
    bulkChunkSizeForColumnCount(args.preloadBodies === true ? 5 : 3),
  )) {
    const claimFilters = jobChunk.map((job) =>
      and(
        eq(schema.contentDatabaseBodyHydrationQueue.id, job.id),
        eq(
          schema.contentDatabaseBodyHydrationQueue.sourceEntryJson,
          job.sourceEntryJson,
        ),
        eq(schema.contentDatabaseBodyHydrationQueue.attempts, job.attempts),
        args.preloadBodies === true
          ? and(
              job.lastAttemptedAt
                ? eq(
                    schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                    job.lastAttemptedAt,
                  )
                : isNull(
                    schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                  ),
              or(
                isNull(
                  schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                ),
                lt(
                  schema.contentDatabaseBodyHydrationQueue.lastAttemptedAt,
                  claimLeaseCutoff,
                ),
              ),
            )
          : undefined,
      ),
    );
    if (claimFilters.length === 0) continue;
    claimedJobs.push(
      ...(await db
        .update(schema.contentDatabaseBodyHydrationQueue)
        .set({
          attempts: sql`${schema.contentDatabaseBodyHydrationQueue.attempts} + 1`,
          lastAttemptedAt: now,
          lastError: null,
          updatedAt: now,
        })
        .where(or(...claimFilters))
        .returning()),
    );
  }
  for (const idChunk of chunks(
    claimedJobs.map((job) => job.databaseItemId),
    idChunkSize(),
  )) {
    await db
      .update(schema.contentDatabaseItems)
      .set({
        bodyHydrationStatus: "hydrating",
        bodyHydrationAttemptedAt: now,
        bodyHydrationError: null,
        updatedAt: now,
      })
      .where(inArray(schema.contentDatabaseItems.id, idChunk));
  }
  const sourceRows =
    claimedJobs.length > 0
      ? (
          await Promise.all(
            chunks(
              claimedJobs.map((job) => job.databaseItemId),
              idChunkSize(),
            ).map((idChunk) =>
              db
                .select()
                .from(schema.contentDatabaseSourceRows)
                .where(
                  and(
                    eq(
                      schema.contentDatabaseSourceRows.sourceId,
                      args.sourceId,
                    ),
                    inArray(
                      schema.contentDatabaseSourceRows.databaseItemId,
                      idChunk,
                    ),
                  ),
                ),
            ),
          )
        ).flat()
      : [];
  const sourceRowsByItemId = new Map(
    sourceRows.map((row) => [row.databaseItemId, row]),
  );
  const itemVersions =
    claimedJobs.length > 0
      ? (
          await Promise.all(
            chunks(
              claimedJobs.map((job) => job.databaseItemId),
              idChunkSize(),
            ).map((idChunk) =>
              db
                .select({
                  id: schema.contentDatabaseItems.id,
                  bodyHydrationVersion:
                    schema.contentDatabaseItems.bodyHydrationVersion,
                })
                .from(schema.contentDatabaseItems)
                .where(inArray(schema.contentDatabaseItems.id, idChunk)),
            ),
          )
        ).flat()
      : [];
  const bodyHydrationVersionByItemId = new Map(
    itemVersions.map((item) => [item.id, item.bodyHydrationVersion]),
  );
  const documents =
    claimedJobs.length > 0
      ? (
          await Promise.all(
            chunks(
              Array.from(new Set(claimedJobs.map((job) => job.documentId))),
              idChunkSize(),
            ).map((idChunk) =>
              db
                .select({
                  id: schema.documents.id,
                  content: schema.documents.content,
                })
                .from(schema.documents)
                .where(inArray(schema.documents.id, idChunk)),
            ),
          )
        ).flat()
      : [];
  const documentContentById = new Map(
    documents.map((document) => [document.id, document.content]),
  );
  const claimedSourceRowIds = new Set(
    claimedJobs.map((job) => job.sourceRowId),
  );
  const bodyEntryById = new Map<string, BuilderCmsSourceEntry>();
  const bulkPreloadBodies =
    args.preloadBodies === true &&
    claimedJobs.length >= BUILDER_BODY_HYDRATION_BULK_PRELOAD_MIN_JOBS;
  if (!args.documentId && bulkPreloadBodies && claimedJobs.length > 0) {
    const sourceTables = Array.from(
      new Set(claimedJobs.map((job) => job.sourceTable)),
    );
    const bodyReads = await Promise.all(
      sourceTables.map((model) =>
        readBuilderCmsContentEntries({
          model,
          includeBodies: true,
          limit: 10_000,
          expectedSourceSpace: hydrationSourceMetadata.builderSpacePublicKey,
          expectedSourceConnectionId: hydrationSourceMetadata.connectionId,
          requireBoundOAuth: true,
        }),
      ),
    );
    for (const read of bodyReads) {
      if (read.state !== "live") continue;
      for (const entry of read.entries) {
        if (claimedSourceRowIds.has(entry.id)) {
          bodyEntryById.set(entry.id, entry);
        }
      }
    }
  }
  const preparedPristineHydrations: PreparedPristineBuilderBodyHydration[] = [];
  if (!args.documentId && bulkPreloadBodies) {
    await processWithConcurrency(
      claimedJobs,
      BUILDER_BODY_HYDRATION_PROCESS_CONCURRENCY,
      async (job) => {
        try {
          const prepared = await preparePristineBuilderBodyHydration({
            job,
            sourceRow: sourceRowsByItemId.get(job.databaseItemId) ?? null,
            documentContent: documentContentById.get(job.documentId),
            bodyHydrationVersion:
              bodyHydrationVersionByItemId.get(job.databaseItemId) ?? null,
            bodyEntry: bodyEntryById.get(job.sourceRowId) ?? null,
          });
          if (prepared) preparedPristineHydrations.push(prepared);
        } catch {
          // The established per-row path below owns conversion and retry errors.
        }
      },
    );
  }
  const bulkPersistedJobIds = await persistPristineBuilderBodyHydrationsInBulk(
    preparedPristineHydrations,
    now,
    runDeadline,
  );
  succeeded += bulkPersistedJobIds.size;
  let startedJobs = bulkPersistedJobIds.size;
  let releasedJobs = 0;
  await processWithConcurrency(
    claimedJobs.filter((job) => !bulkPersistedJobIds.has(job.id)),
    BUILDER_BODY_HYDRATION_PROCESS_CONCURRENCY,
    async (job) => {
      const attemptNow = new Date().toISOString();
      if (startedJobs > 0 && Date.now() >= runDeadline) {
        if (await releaseBuilderBodyHydrationClaim(job, attemptNow)) {
          releasedJobs += 1;
        }
        return;
      }
      startedJobs += 1;
      try {
        const delayMs = builderBodyHydrationDelayMs();
        if (delayMs > 0) await sleep(delayMs);
        await processBuilderBodyHydrationJob(job, attemptNow, {
          sourceRow: sourceRowsByItemId.get(job.databaseItemId) ?? null,
          bodyHydrationVersion:
            bodyHydrationVersionByItemId.get(job.databaseItemId) ?? null,
          bodyEntry: bodyEntryById.get(job.sourceRowId) ?? null,
          expectedSourceSpace: hydrationSourceMetadata.builderSpacePublicKey,
          expectedSourceConnectionId: hydrationSourceMetadata.connectionId,
          documentContent: documentContentById.has(job.documentId)
            ? (documentContentById.get(job.documentId) ?? null)
            : undefined,
        });
        succeeded += 1;
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        const evidence = builderBodyHydrationFailureEvidence(error);
        const attempts = job.attempts;
        const queueRowCas = builderBodyHydrationQueueOwnershipFilter(job);
        const markPendingIfReplaced = async () => {
          const [replacedByNewerJob] = await db
            .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
            .from(schema.contentDatabaseBodyHydrationQueue)
            .where(eq(schema.contentDatabaseBodyHydrationQueue.id, job.id));
          if (!replacedByNewerJob) return;
          await db
            .update(schema.contentDatabaseItems)
            .set({
              bodyHydrationStatus: "pending",
              bodyHydrationAttemptedAt: attemptNow,
              bodyHydrationError: null,
              updatedAt: attemptNow,
            })
            .where(eq(schema.contentDatabaseItems.id, job.databaseItemId));
        };
        if (
          builderBodyHydrationAttemptIsTerminal(attempts) ||
          !evidence.retryable
        ) {
          const [deleted] = await db
            .delete(schema.contentDatabaseBodyHydrationQueue)
            .where(queueRowCas)
            .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
          if (!deleted) {
            await markPendingIfReplaced();
            return;
          }
          await db
            .update(schema.contentDatabaseItems)
            .set({
              bodyHydrationStatus: "error",
              bodyHydrationAttemptedAt: attemptNow,
              bodyHydrationError: message,
              bodyHydrationVersion: parseHydrationEntry(job)
                ? builderBodyUnavailableVersion(parseHydrationEntry(job)!)
                : null,
              bodyHydrationReason: evidence.reason,
              bodyHydrationProviderStatus: evidence.providerStatus,
              bodyHydrationAttemptCount: attempts,
              bodyHydrationRetryable: evidence.retryable ? 1 : 0,
              updatedAt: attemptNow,
            })
            .where(eq(schema.contentDatabaseItems.id, job.databaseItemId));
          return;
        }
        const [updatedQueueRow] = await db
          .update(schema.contentDatabaseBodyHydrationQueue)
          .set({
            attempts,
            lastAttemptedAt: null,
            lastError: message,
            priority: job.priority + 10,
            nextAttemptAt: builderBodyHydrationNextAttemptAt(
              attempts,
              attemptNow,
            ),
            updatedAt: attemptNow,
          })
          .where(queueRowCas)
          .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
        if (!updatedQueueRow) {
          await markPendingIfReplaced();
          return;
        }
        await db
          .update(schema.contentDatabaseItems)
          .set({
            bodyHydrationStatus: "pending",
            bodyHydrationAttemptedAt: attemptNow,
            bodyHydrationError: message,
            bodyHydrationReason: evidence.reason,
            bodyHydrationProviderStatus: evidence.providerStatus,
            bodyHydrationAttemptCount: attempts,
            bodyHydrationRetryable: evidence.retryable ? 1 : 0,
            updatedAt: attemptNow,
          })
          .where(eq(schema.contentDatabaseItems.id, job.databaseItemId));
      }
    },
  );
  const leaseCutoff = new Date(
    Date.now() - BUILDER_BODY_HYDRATION_CLAIM_LEASE_MS,
  ).toISOString();
  const queue = schema.contentDatabaseBodyHydrationQueue;
  const remainingRows = await db
    .select({
      count: sql<number>`COUNT(*)`,
      ready: sql<number>`SUM(CASE WHEN (${queue.lastAttemptedAt} IS NULL AND (${queue.nextAttemptAt} IS NULL OR ${queue.nextAttemptAt} <= ${now})) OR ${queue.lastAttemptedAt} < ${leaseCutoff} THEN 1 ELSE 0 END)`,
      nextAttemptAt: sql<
        string | null
      >`MIN(CASE WHEN ${queue.lastAttemptedAt} IS NULL THEN ${queue.nextAttemptAt} END)`,
      oldestClaimAt: sql<
        string | null
      >`MIN(CASE WHEN ${queue.lastAttemptedAt} >= ${leaseCutoff} THEN ${queue.lastAttemptedAt} END)`,
    })
    .from(queue)
    .where(eq(queue.sourceId, args.sourceId));
  const remaining = remainingRows.length > 0 ? remainingRows[0] : null;
  return {
    sourceId: args.sourceId,
    processed: claimedJobs.length - releasedJobs,
    succeeded,
    failed,
    remaining: Number(remaining?.count ?? 0),
    ready: Number(remaining?.ready ?? 0),
    nextAttemptAt: earliestBuilderBodyHydrationAttemptAt(
      remaining?.nextAttemptAt ?? null,
      remaining?.oldestClaimAt ?? null,
    ),
  };
}

function earliestBuilderBodyHydrationAttemptAt(
  nextAttemptAt: string | null,
  oldestClaimAt: string | null,
) {
  const claimLapsesAt = oldestClaimAt
    ? Date.parse(oldestClaimAt) + BUILDER_BODY_HYDRATION_CLAIM_LEASE_MS
    : Number.NaN;
  if (!Number.isFinite(claimLapsesAt)) return nextAttemptAt;
  const lapse = new Date(claimLapsesAt).toISOString();
  return nextAttemptAt && nextAttemptAt < lapse ? nextAttemptAt : lapse;
}

async function releaseBuilderBodyHydrationClaim(
  job: ContentDatabaseBodyHydrationQueueRowDb,
  now: string,
) {
  const db = getDb();
  const released = await db
    .update(schema.contentDatabaseBodyHydrationQueue)
    .set({
      attempts: Math.max(0, job.attempts - 1),
      lastAttemptedAt: null,
      updatedAt: now,
    })
    .where(builderBodyHydrationQueueOwnershipFilter(job))
    .returning({ id: schema.contentDatabaseBodyHydrationQueue.id });
  if (released.length === 0) return false;
  const queue = schema.contentDatabaseBodyHydrationQueue;
  await db
    .update(schema.contentDatabaseItems)
    .set({ bodyHydrationStatus: "pending", updatedAt: now })
    .where(
      and(
        eq(schema.contentDatabaseItems.id, job.databaseItemId),
        eq(schema.contentDatabaseItems.bodyHydrationStatus, "hydrating"),
        inArray(
          schema.contentDatabaseItems.id,
          db
            .select({ id: queue.databaseItemId })
            .from(queue)
            .where(and(eq(queue.id, job.id), isNull(queue.lastAttemptedAt))),
        ),
      ),
    );
  return true;
}

export async function withBuilderBodySourceValues(
  entry: BuilderCmsSourceEntry,
): Promise<BuilderCmsSourceEntry> {
  const snapshot = await builderBodySnapshotForEntry(entry);
  if (!snapshot) return entry;
  return {
    ...entry,
    sourceValues: {
      ...entry.sourceValues,
      [BUILDER_CMS_BODY_CONTENT_KEY]: snapshot.content,
      [BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY]: snapshot.losslessContent,
      [BUILDER_CMS_BODY_READABLE_MAP_KEY]: snapshot.readableMapJson,
      [BUILDER_CMS_BODY_BLOCKS_HASH_KEY]: snapshot.blocksHash,
      [BUILDER_CMS_BODY_LAST_UPDATED_KEY]:
        stringSourceValue(entry.sourceValues, "lastUpdated") ?? entry.updatedAt,
      [BUILDER_CMS_BODY_SIDECARS_KEY]: snapshot.sidecarsJson,
    },
  };
}

export async function withBuilderBodiesSourceValues(
  entries: BuilderCmsSourceEntry[],
) {
  return Promise.all(
    entries.map((entry) => withBuilderBodySourceValues(entry)),
  );
}

type BuilderBodyConversion = {
  blocksJson: string | null;
  blocksHash: string | null;
  warnings: string[];
};

const BUILDER_BODY_CONVERSION_CACHE_LIMIT = 100;
const builderBodyConversionCache = new Map<string, BuilderBodyConversion>();

async function convertBuilderBodyCached(
  inputs: {
    localContent: string;
    losslessContent: string | null;
    sidecars: Record<string, string>;
    mergeReadableBaseline: boolean;
  },
  convert: () => Promise<{ blocks: unknown[] | null; warnings: string[] }>,
): Promise<BuilderBodyConversion> {
  const key = createHash("sha256")
    .update(
      stableValueString([
        inputs.mergeReadableBaseline,
        inputs.localContent,
        inputs.losslessContent,
        inputs.sidecars,
      ]),
    )
    .digest("hex");
  const cached = builderBodyConversionCache.get(key);
  if (cached) {
    builderBodyConversionCache.delete(key);
    builderBodyConversionCache.set(key, cached);
    return cached;
  }
  const converted = await convert();
  const conversion: BuilderBodyConversion = converted.blocks
    ? {
        blocksJson: JSON.stringify(converted.blocks),
        blocksHash: builderBlocksHash(converted.blocks),
        warnings: converted.warnings,
      }
    : { blocksJson: null, blocksHash: null, warnings: converted.warnings };
  builderBodyConversionCache.set(key, conversion);
  if (builderBodyConversionCache.size > BUILDER_BODY_CONVERSION_CACHE_LIMIT) {
    const oldest = builderBodyConversionCache.keys().next().value;
    if (oldest !== undefined) builderBodyConversionCache.delete(oldest);
  }
  return conversion;
}

export async function builderBodyChangeForLocalContent(args: {
  row: Pick<
    ContentDatabaseSourceRecordRowDb,
    "documentId" | "sourceValuesJson"
  >;
  localContent: string | null | undefined;
  usesCurrentHydrationCodec?: boolean;
  /**
   * Compare against Builder's live body instead of the row's, which holds
   * the body Content saved over it. Only its hash is kept, so the body is
   * converted and compared by hash.
   */
  liveBaseline?: { blocksHash: string | null; bodyEmpty: boolean } | null;
  comparison?: "text" | "blocks";
  onNeedsBlocks?: () => void;
}): Promise<ContentDatabaseSourceBodyChange | null> {
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(
      args.row.sourceValuesJson,
    ) ?? {};
  const liveBaseline = args.liveBaseline ?? null;
  const currentHash = liveBaseline
    ? liveBaseline.blocksHash
    : stringSourceValue(sourceValues, BUILDER_CMS_BODY_BLOCKS_HASH_KEY);
  const currentContent = stringSourceValue(
    sourceValues,
    BUILDER_CMS_BODY_CONTENT_KEY,
  );
  const losslessContent = stringSourceValue(
    sourceValues,
    BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY,
  );
  const sidecarsJson =
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_SIDECARS_KEY) ?? "{}";
  const localContent = args.localContent ?? "";
  // Over a live baseline, Content saved this body, so an empty one clears
  // Builder's unless Builder's body was known to be empty too.
  if (
    liveBaseline
      ? liveBaseline.bodyEmpty && !localContent.trim()
      : !currentHash && !currentContent && !localContent.trim()
  ) {
    return null;
  }
  // A row with no stored body has an unknown baseline, unless the body is
  // known to be empty or Builder's live body is the baseline.
  if (
    !liveBaseline &&
    !currentContent?.trim() &&
    !losslessContent?.trim() &&
    !builderCmsBodyKnownEmpty(sourceValues)
  ) {
    return null;
  }
  const usesCurrentMediaConverter =
    builderBodyUsesCurrentMediaConverter(localContent);
  const normalizedLocalContent =
    normalizeBuilderBodyBaselineContent(localContent);
  const comparesStoredContent = !liveBaseline;
  if (
    comparesStoredContent &&
    args.usesCurrentHydrationCodec &&
    normalizedLocalContent &&
    normalizedLocalContent ===
      normalizeBuilderBodyBaselineContent(currentContent)
  ) {
    return null;
  }
  if (
    comparesStoredContent &&
    !usesCurrentMediaConverter &&
    normalizedLocalContent &&
    normalizedLocalContent ===
      normalizeBuilderBodyBaselineContent(currentContent)
  ) {
    return null;
  }
  if (
    comparesStoredContent &&
    !usesCurrentMediaConverter &&
    normalizedLocalContent &&
    normalizedLocalContent ===
      normalizeBuilderBodyBaselineContent(losslessContent)
  ) {
    return null;
  }
  const currentBodyExcerpt = liveBaseline ? null : bodyExcerpt(currentContent);
  const emptyBaseline: Pick<ContentDatabaseSourceBodyChange, "currentEmpty"> =
    !liveBaseline && !currentHash && builderCmsBodyKnownEmpty(sourceValues)
      ? { currentEmpty: true }
      : {};

  if (args.comparison === "text") {
    args.onNeedsBlocks?.();
    if (
      liveBaseline ||
      (normalizedLocalContent &&
        (normalizedLocalContent ===
          normalizeBuilderBodyBaselineContent(currentContent) ||
          normalizedLocalContent ===
            normalizeBuilderBodyBaselineContent(losslessContent)))
    ) {
      return null;
    }
    return {
      summary: "Builder body changed.",
      currentExcerpt: currentBodyExcerpt,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash,
      proposedHash: null,
      proposedContent: localContent,
      proposedBlocksJson: null,
      sidecarsJson,
      warnings: [],
      textOnly: true,
      ...emptyBaseline,
    };
  }

  let sidecars: Record<string, string> = {};
  try {
    const parsed = JSON.parse(sidecarsJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      sidecars = Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
    }
  } catch {
    sidecars = {};
  }

  const builderContent = await withPublishedInteractiveHtmlLinks(
    args.row.documentId,
    localContent,
  );
  try {
    const canMergeReadableBaseline =
      !!losslessContent &&
      !localContent.includes("<Builder") &&
      (args.usesCurrentHydrationCodec || !usesCurrentMediaConverter);
    const proposed = await convertBuilderBodyCached(
      {
        localContent: builderContent,
        losslessContent: canMergeReadableBaseline ? losslessContent : null,
        sidecars,
        mergeReadableBaseline: canMergeReadableBaseline,
      },
      async () =>
        canMergeReadableBaseline
          ? builderReadableBodyToBuilderBlocks({
              localContent: builderContent,
              losslessContent,
              sidecars,
            })
          : {
              blocks: await builderMdxBodyToBuilderBlocks(
                normalizeUnsourcedBuilderCreateMdx(builderContent),
                sidecars,
              ),
              warnings: [] as string[],
            },
    );
    if (!proposed.blocksJson) {
      return {
        summary: "Builder body blocks changed, but need attention before push.",
        currentExcerpt: currentBodyExcerpt,
        proposedExcerpt: bodyExcerpt(localContent),
        currentHash,
        proposedHash: null,
        proposedContent: localContent,
        proposedBlocksJson: null,
        sidecarsJson,
        warnings: proposed.warnings,
      };
    }
    const proposedHash = proposed.blocksHash;
    if (currentHash && proposedHash === currentHash) return null;
    return {
      summary: "Builder body blocks changed.",
      currentExcerpt: currentBodyExcerpt,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash,
      proposedHash,
      proposedContent: localContent,
      proposedBlocksJson: proposed.blocksJson,
      sidecarsJson,
      warnings: proposed.warnings,
      ...emptyBaseline,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Builder body could not be converted.";
    return {
      summary: "Builder body blocks changed, but need attention before push.",
      currentExcerpt: currentBodyExcerpt,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash,
      proposedHash: null,
      proposedContent: localContent,
      proposedBlocksJson: null,
      sidecarsJson,
      warnings: [message],
    };
  }
}

function htmlMediaAttribute(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"),
  );
  return match?.[1] ?? match?.[2] ?? null;
}

function normalizeUnsourcedBuilderCreateProseImages(prose: string) {
  return prose.replace(
    /(`+)(?:(?!\n[ \t]*\n)[\s\S])*?\1|<img\b[^>]*\/?\s*>/gi,
    (tag) => {
      if (tag.startsWith("`")) return tag;
      const src = htmlMediaAttribute(tag, "src");
      if (!src) return tag;
      const alt = htmlMediaAttribute(tag, "alt") ?? "";
      return `![${alt.replace(/]/g, "\\]")}](${src.replace(/\)/g, "%29")})`;
    },
  );
}

function normalizeUnsourcedBuilderCreateMdx(content: string) {
  const output: string[] = [];
  let prose: string[] = [];
  let fence: { mark: string; length: number } | null = null;
  const flushProse = () => {
    if (!prose.length) return;
    output.push(normalizeUnsourcedBuilderCreateProseImages(prose.join("\n")));
    prose = [];
  };
  for (const line of content.split("\n")) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      output.push(line);
      if (
        marker?.charAt(0) === fence.mark &&
        marker.length >= fence.length &&
        line.trim() === marker
      ) {
        fence = null;
      }
    } else if (marker) {
      flushProse();
      output.push(line);
      fence = { mark: marker.charAt(0), length: marker.length };
    } else {
      prose.push(line);
    }
  }
  flushProse();
  return output.join("\n");
}

export async function builderBodyChangeForUnsourcedLocalCreate(args: {
  documentId: string;
  localContent: string | null | undefined;
  comparison?: "text" | "blocks";
  onNeedsBlocks?: () => void;
}): Promise<ContentDatabaseSourceBodyChange | null> {
  const localContent = args.localContent ?? "";
  if (!localContent.trim()) return null;
  const sidecarsJson = "{}";
  if (args.comparison === "text") {
    args.onNeedsBlocks?.();
    return {
      summary: "Builder draft body ready to create.",
      currentExcerpt: null,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash: null,
      proposedHash: null,
      proposedContent: localContent,
      proposedBlocksJson: null,
      sidecarsJson,
      warnings: [],
      textOnly: true,
    };
  }

  try {
    const blocks = await builderMdxBodyToBuilderBlocks(
      normalizeUnsourcedBuilderCreateMdx(
        await withPublishedInteractiveHtmlLinks(args.documentId, localContent),
      ),
      {},
    );
    return {
      summary: "Builder draft body ready to create.",
      currentExcerpt: null,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash: null,
      proposedHash: builderBlocksHash(blocks),
      proposedContent: localContent,
      proposedBlocksJson: JSON.stringify(blocks),
      sidecarsJson,
      warnings: [],
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Builder body could not be converted.";
    return {
      summary: "Builder draft body needs attention before create.",
      currentExcerpt: null,
      proposedExcerpt: bodyExcerpt(localContent),
      currentHash: null,
      proposedHash: null,
      proposedContent: localContent,
      proposedBlocksJson: null,
      sidecarsJson,
      warnings: [message],
    };
  }
}

function builderBodyDiffersFromStored(
  row: { sourceValuesJson: string },
  localContent: string | null | undefined,
) {
  const sourceValues =
    parseObject<Record<string, DocumentPropertyValue>>(row.sourceValuesJson) ??
    {};
  const local = normalizeBuilderBodyBaselineContent(localContent);
  const lossless = normalizeBuilderBodyBaselineContent(
    stringSourceValue(sourceValues, BUILDER_CMS_BODY_LOSSLESS_CONTENT_KEY),
  );
  return (
    local !==
      normalizeBuilderBodyBaselineContent(
        stringSourceValue(sourceValues, BUILDER_CMS_BODY_CONTENT_KEY),
      ) &&
    (!lossless || local !== lossless)
  );
}

export async function builderBodyChangeForSourceSnapshotDocument(args: {
  documentId: string;
  row?: {
    documentId: string;
    sourceRowId: string;
    sourceQualifiedId: string;
    provenance: string | null;
    sourceValuesJson: string;
  };
  isHydrated: boolean;
  bodyHydrationVersion?: string | null;
  allowUnsourcedCreate: boolean;
  localContent: string | null | undefined;
  liveBaseline?: { blocksHash: string | null; bodyEmpty: boolean } | null;
  comparison?: "text" | "blocks";
  onNeedsBlocks?: () => void;
  onBodyUnread?: () => void;
}): Promise<ContentDatabaseSourceBodyChange | null> {
  if (args.row) {
    const identity = builderCmsSourceRowIdentityState({ row: args.row });
    if (identity.isSyntheticFixture) {
      return builderBodyChangeForUnsourcedLocalCreate({
        documentId: args.documentId,
        localContent: args.localContent,
        comparison: args.comparison,
        onNeedsBlocks: args.onNeedsBlocks,
      });
    }
    if (!args.isHydrated) {
      if (builderBodyDiffersFromStored(args.row, args.localContent)) {
        args.onBodyUnread?.();
      }
      return null;
    }
    return builderBodyChangeForLocalContent({
      row: args.row,
      localContent: args.localContent,
      usesCurrentHydrationCodec:
        Boolean(args.bodyHydrationVersion) &&
        !builderBodyHydrationIsCodecMigration(args.bodyHydrationVersion),
      liveBaseline: args.liveBaseline,
      comparison: args.comparison,
      onNeedsBlocks: args.onNeedsBlocks,
    });
  }
  if (!args.allowUnsourcedCreate) return null;
  return builderBodyChangeForUnsourcedLocalCreate({
    documentId: args.documentId,
    localContent: args.localContent,
    comparison: args.comparison,
    onNeedsBlocks: args.onNeedsBlocks,
  });
}

function sameCancelledBodyChange(
  stored: ContentDatabaseSourceBodyChange | null | undefined,
  candidate: ContentDatabaseSourceBodyChange | null | undefined,
) {
  if (candidate?.textOnly) {
    return (
      !!stored &&
      (stored.proposedContent ?? null) ===
        (candidate.proposedContent ?? null) &&
      (stored.currentHash ?? null) === (candidate.currentHash ?? null)
    );
  }
  return stableValueString(stored) === stableValueString(candidate);
}

export function buildBuilderLocalOutboundChangeSets(args: {
  source: ContentDatabaseSourceRowDb;
  rowRows: ContentDatabaseSourceRecordRowDb[];
  documentTitleById: Map<string, string>;
  storedChangeSets: ContentDatabaseSourceChangeSet[];
  databaseItems?: Array<{ databaseItemId: string; documentId: string }>;
  localValuesByDocument?: Map<string, Map<string, unknown>>;
  writableFields?: Array<{
    propertyId: string | null;
    localFieldKey: string;
    sourceFieldKey: string;
    sourceFieldLabel: string;
    propertyType?: DocumentProperty["definition"]["type"] | null;
    propertyOptions?: DocumentPropertyOptions;
    sourceFieldType?: string;
    sourceFieldModel?: string;
  }>;
  otherSourceDocumentIds?: Set<string>;
  allowUnsourcedCreates?: boolean;
  taggedSourceByDocumentId?: Map<string, string>;
  bodyChangeByDocumentId?: Map<string, ContentDatabaseSourceBodyChange>;
  sourceImportedDocumentIds?: Set<string>;
  cancelledRejectedChangeSetIds?: Set<string>;
}): ContentDatabaseSourceChangeSet[] {
  if (normalizeSourceType(args.source.sourceType) !== "builder-cms") return [];

  const sourceMetadata =
    parseObject<SourceMetadataRecord>(args.source.metadataJson) ?? {};
  const skipFixtureRows =
    sourceMetadata.liveReadConfigured === true ||
    normalizeCapabilities(args.source.capabilitiesJson).liveWritesEnabled ===
      true;
  const pending: ContentDatabaseSourceChangeSet[] = [];

  const sameCancelledSnapshot = (
    candidate: Pick<
      ContentDatabaseSourceChangeSet,
      | "databaseItemId"
      | "documentId"
      | "kind"
      | "direction"
      | "pushMode"
      | "fieldChanges"
      | "bodyChange"
    >,
  ) =>
    args.storedChangeSets.some(
      (stored) =>
        stored.state === "rejected" &&
        args.cancelledRejectedChangeSetIds?.has(stored.id) === true &&
        stored.databaseItemId === candidate.databaseItemId &&
        stored.documentId === candidate.documentId &&
        stored.kind === candidate.kind &&
        stored.direction === candidate.direction &&
        stored.pushMode === candidate.pushMode &&
        stableValueString(stored.fieldChanges) ===
          stableValueString(candidate.fieldChanges) &&
        sameCancelledBodyChange(stored.bodyChange, candidate.bodyChange),
    );

  const storedChangeSetIds = new Set(
    args.storedChangeSets.map((stored) => stored.id),
  );
  const withUniqueReviewIdentity = (
    candidate: ContentDatabaseSourceChangeSet,
  ): ContentDatabaseSourceChangeSet =>
    storedChangeSetIds.has(candidate.id)
      ? {
          ...candidate,
          id: unusedBuilderChangeSetRevisionId(candidate, storedChangeSetIds),
        }
      : candidate;

  const reviewableBuilderValue = (
    field: NonNullable<typeof args.writableFields>[number],
    localValue: unknown,
  ): Pick<
    ContentDatabaseSourceFieldChange,
    "proposedValue" | "builderValueJson"
  > => {
    const type = field.propertyType;
    const options = field.propertyOptions?.options ?? [];
    const optionNameById = new Map(
      options.map((option) => [option.id, option.name]),
    );
    const sourceType = field.sourceFieldType?.trim().toLowerCase();
    if (sourceType === "reference") {
      const id = typeof localValue === "string" ? localValue.trim() : "";
      const label = optionNameById.get(id) ?? id;
      const builderValue =
        id && field.sourceFieldModel
          ? {
              "@type": "@builder.io/core:Reference",
              id,
              model: field.sourceFieldModel,
            }
          : null;
      return {
        proposedValue: label || null,
        builderValueJson: JSON.stringify(builderValue),
      };
    }
    if (sourceType === "file") {
      const values = Array.isArray(localValue)
        ? localValue.filter(
            (value): value is string => typeof value === "string",
          )
        : typeof localValue === "string"
          ? [localValue]
          : [];
      return {
        proposedValue: values,
        builderValueJson: JSON.stringify(
          values.length === 1 ? values[0] : null,
        ),
      };
    }
    if (type === "multi_select" && Array.isArray(localValue)) {
      const labels = localValue
        .filter((value): value is string => typeof value === "string")
        .map((value) => optionNameById.get(value) ?? value);
      return {
        proposedValue: labels,
        builderValueJson: JSON.stringify(labels),
      };
    }
    if (
      (sourceType === "datetime" || sourceType === "date") &&
      localValue &&
      typeof localValue === "object" &&
      !Array.isArray(localValue) &&
      typeof (localValue as { start?: unknown }).start === "string"
    ) {
      return {
        proposedValue: localValue as DocumentPropertyValue,
        builderValueJson: JSON.stringify(
          (localValue as { start: string }).start,
        ),
      };
    }
    return {
      proposedValue: (localValue ?? null) as DocumentPropertyValue,
      builderValueJson: JSON.stringify(localValue ?? null),
    };
  };
  for (const row of args.rowRows) {
    if (
      skipFixtureRows &&
      row.provenance === BUILDER_CMS_FIXTURE_ROW_PROVENANCE
    ) {
      continue;
    }

    const stagedTransition = stagedPublicationTransitionForRow({
      source: args.source,
      row,
    });
    const storedSourceValues =
      parseObject<Record<string, DocumentPropertyValue>>(
        row.sourceValuesJson,
      ) ?? {};
    const rowSourceValues = stagedTransition
      ? builderCmsLiveBaselineValues(storedSourceValues)
      : storedSourceValues;
    const sourceTitle = builderRowTitle(rowSourceValues, row.sourceDisplayKey);
    const localTitle = args.documentTitleById.get(row.documentId)?.trim() ?? "";
    const fieldChanges: ContentDatabaseSourceFieldChange[] = [];
    if (localTitle && localTitle !== sourceTitle) {
      fieldChanges.push({
        propertyId: null,
        propertyName: "Title",
        localFieldKey: "title",
        sourceFieldKey: "data.title",
        currentValue: sourceTitle,
        proposedValue: localTitle,
      });
    }
    const rowLocalValues = args.localValuesByDocument?.get(row.documentId);
    if (rowLocalValues) {
      for (const field of args.writableFields ?? []) {
        if (!rowLocalValues.has(field.localFieldKey)) continue;
        const localValue = rowLocalValues.get(field.localFieldKey);
        const baseValue = rowSourceValues[field.sourceFieldKey];
        if (
          sameMappedSourceFieldValue(
            localValue,
            builderSourceFieldComparisonValue(
              field,
              rowSourceValues,
              localValue,
            ),
            field.propertyType,
            field.propertyOptions,
          )
        ) {
          continue;
        }
        fieldChanges.push({
          propertyId: field.propertyId,
          propertyName: field.sourceFieldLabel,
          localFieldKey: field.localFieldKey,
          sourceFieldKey: field.sourceFieldKey,
          currentValue: (field.propertyType
            ? normalizePropertyValueWithOptions(
                field.propertyType,
                baseValue,
                field.propertyOptions,
              )
            : (baseValue ?? null)) as DocumentPropertyValue,
          ...reviewableBuilderValue(field, localValue),
        });
      }
    }
    const bodyChange = args.bodyChangeByDocumentId?.get(row.documentId) ?? null;
    const transitionOnly = fieldChanges.length === 0 && !bodyChange;
    if (transitionOnly && !stagedTransition) continue;
    const openChangeSets = args.storedChangeSets.filter(
      (changeSet) =>
        changeSet.direction === "outbound" &&
        changeSet.documentId === row.documentId &&
        changeSet.pushMode === "autosave" &&
        changeSet.state !== "rejected" &&
        changeSet.state !== "applied",
    );
    if (transitionOnly && openChangeSets.length > 0) continue;
    const pendingFieldChanges = fieldChanges.filter(
      (change) =>
        !openChangeSets.some((changeSet) =>
          changeSet.fieldChanges.some((stored) => {
            if (change.localFieldKey !== stored.localFieldKey) return false;
            const writableField = args.writableFields?.find(
              (field) => field.localFieldKey === change.localFieldKey,
            );
            const sameStoredValue = (current: unknown, previous: unknown) =>
              writableField
                ? sameMappedSourceFieldValue(
                    current,
                    previous,
                    writableField.propertyType,
                    writableField.propertyOptions,
                  )
                : sameSourceFieldValue(current, previous);
            return (
              sameStoredValue(change.currentValue, stored.currentValue) &&
              sameStoredValue(change.proposedValue, stored.proposedValue)
            );
          }),
        ),
    );
    const pendingBodyChange = openChangeSets.some(
      (changeSet) => changeSet.bodyChange,
    )
      ? null
      : bodyChange;
    if (
      !transitionOnly &&
      pendingFieldChanges.length === 0 &&
      !pendingBodyChange
    ) {
      continue;
    }

    const now = new Date().toISOString();
    const displayTitle = localTitle || sourceTitle;
    const candidate: ContentDatabaseSourceChangeSet = {
      id: `local-pending-${row.id}-change`,
      databaseItemId: row.databaseItemId,
      documentId: row.documentId,
      kind: transitionOnly
        ? "metadata_update"
        : pendingBodyChange && pendingFieldChanges.length === 0
          ? "body_update"
          : "field_update",
      direction: "outbound",
      state: "pending_push",
      pushMode: "autosave",
      localOnly: true,
      summary: transitionOnly
        ? `Pending local Builder CMS ${stagedTransition} for "${displayTitle}".`
        : pendingBodyChange && pendingFieldChanges.length === 0
          ? `Pending local Builder CMS body change for "${displayTitle}".`
          : pendingFieldChanges.length === 1 &&
              pendingFieldChanges[0]?.localFieldKey === "title"
            ? `Pending local Builder CMS title change for "${localTitle}".`
            : `Pending local Builder CMS changes for "${displayTitle}".`,
      fieldChanges: pendingFieldChanges,
      bodyChange: pendingBodyChange,
      riskLevel: "low",
      riskReasons: pendingBodyChange ? ["body diff"] : ["single field diff"],
      conflictState: "none",
      reviewEvents: [],
      executions: [],
      createdAt: now,
      updatedAt: now,
    };
    if (!sameCancelledSnapshot(candidate)) {
      pending.push(withUniqueReviewIdentity(candidate));
    }
  }

  if (args.databaseItems && args.databaseItems.length > 0) {
    const linkedDocumentIds = new Set(
      args.rowRows.map((row) => row.documentId),
    );
    const documentIdsWithStoredChange = new Set(
      args.storedChangeSets
        .filter(
          (changeSet) =>
            changeSet.direction === "outbound" &&
            changeSet.state !== "applied" &&
            changeSet.state !== "rejected",
        )
        .map((changeSet) => changeSet.documentId),
    );
    const allowUnsourcedCreates = args.allowUnsourcedCreates ?? true;
    for (const item of args.databaseItems) {
      if (linkedDocumentIds.has(item.documentId)) continue;
      if (args.sourceImportedDocumentIds?.has(item.documentId)) continue;
      if (args.otherSourceDocumentIds?.has(item.documentId)) continue;
      const taggedSourceId = args.taggedSourceByDocumentId?.get(
        item.documentId,
      );
      if (taggedSourceId) {
        if (taggedSourceId !== args.source.id) continue;
      } else if (!allowUnsourcedCreates) {
        continue;
      }
      if (documentIdsWithStoredChange.has(item.documentId)) continue;
      const title = args.documentTitleById.get(item.documentId)?.trim() ?? "";
      if (!title) continue;
      const localValues = args.localValuesByDocument?.get(item.documentId);
      const bodyChange =
        args.bodyChangeByDocumentId?.get(item.documentId) ?? null;
      const fieldChanges: ContentDatabaseSourceFieldChange[] = [
        {
          propertyId: null,
          propertyName: "Title",
          localFieldKey: "title",
          sourceFieldKey: "data.title",
          currentValue: null,
          proposedValue: title,
        },
      ];
      for (const field of args.writableFields ?? []) {
        if (!localValues?.has(field.localFieldKey)) continue;
        fieldChanges.push({
          propertyId: field.propertyId,
          propertyName: field.sourceFieldLabel,
          localFieldKey: field.localFieldKey,
          sourceFieldKey: field.sourceFieldKey,
          currentValue: null,
          ...reviewableBuilderValue(
            field,
            localValues.get(field.localFieldKey) ?? null,
          ),
        });
      }
      const now = new Date().toISOString();
      const candidate: ContentDatabaseSourceChangeSet = {
        id: `local-pending-create-${item.databaseItemId}`,
        databaseItemId: item.databaseItemId,
        documentId: item.documentId,
        kind: "field_update",
        direction: "outbound",
        state: "pending_push",
        pushMode: "autosave",
        localOnly: true,
        summary: `Pending new Builder entry "${title}".`,
        fieldChanges,
        bodyChange,
        riskLevel: "low",
        riskReasons: bodyChange
          ? ["new Builder entry (create as draft)", "body diff"]
          : ["new Builder entry (create as draft)"],
        conflictState: "none",
        reviewEvents: [],
        executions: [],
        createdAt: now,
        updatedAt: now,
      };
      if (!sameCancelledSnapshot(candidate)) {
        pending.push(withUniqueReviewIdentity(candidate));
      }
    }
  }

  return pending;
}

export async function resolveDatabaseForSourceMutation(args: {
  databaseId?: string;
  documentId?: string;
}) {
  const db = getDb();
  if (args.databaseId) {
    const [database] = await db
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.id, args.databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      );
    return database ?? null;
  }
  if (args.documentId) {
    const [database] = await db
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.documentId, args.documentId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      );
    return database ?? null;
  }
  return null;
}

export async function getContentDatabaseSourceSnapshot(
  database: ContentDatabaseRow | ContentDatabase,
): Promise<ContentDatabaseSource | null> {
  if ("deletedAt" in database && database.deletedAt) {
    throw new Error(`Database "${database.id}" not found`);
  }
  const source = await getExistingSource(database.id);
  if (!source) return null;
  return loadSourceSnapshot(source, database, {
    includeHeavyBuilderBodyValues: false,
  });
}

export async function getContentDatabaseSourceSnapshotById(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId: string,
  tx?: SourceTransaction,
): Promise<ContentDatabaseSource | null> {
  const db = tx ?? getDb();
  const [source] = await db
    .select()
    .from(schema.contentDatabaseSources)
    .where(
      and(
        eq(schema.contentDatabaseSources.databaseId, database.id),
        eq(schema.contentDatabaseSources.id, sourceId),
      ),
    );
  if (!source) return null;
  return loadSourceSnapshot(source, database, {
    tx,
    includeHeavyBuilderBodyValues: false,
  });
}

export type BuilderReviewBodyComparisonOptions = {
  builderBodyComparison?: "text" | "blocks";
  blocksCheckDocumentIds?: Set<string>;
  unreadBodies?: Map<string, BuilderUnreadBody>;
};

export interface BuilderUnreadBody {
  failed: boolean;
  error: string | null;
}

export async function getContentDatabaseSourceSnapshotForWrite(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId?: string | null,
  documentIds?: string[],
  comparison: BuilderReviewBodyComparisonOptions = {},
): Promise<ContentDatabaseSource | null> {
  const source = await getExistingSourceForWrite(database.id, sourceId);
  return source
    ? loadSourceSnapshot(source, database, {
        includeHeavyBuilderBodyValues: true,
        documentIds,
        hydrateExecutionPayloads: documentIds !== undefined,
        ...comparison,
      })
    : null;
}

export function knownBuilderReviewDocumentIds(
  changeSets: Array<{ documentId: string | null }>,
  limit: number,
): string[] | null {
  if (changeSets.length === 0 || changeSets.length > limit) return null;
  const documentIds = new Set<string>();
  for (const changeSet of changeSets) {
    if (!changeSet.documentId) return null;
    documentIds.add(changeSet.documentId);
  }
  return [...documentIds];
}

type BuilderReviewSourceValueTextKey =
  | typeof BUILDER_CMS_BODY_BLOCKS_HASH_KEY
  | typeof BUILDER_CMS_BODY_CONTENT_KEY;

export function builderReviewSourceValueTextProjection(
  key: BuilderReviewSourceValueTextKey,
) {
  const sourceValuesJson = schema.contentDatabaseSourceRows.sourceValuesJson;
  return sql<string>`COALESCE(${sourceValuesJson}::jsonb ->> ${key}, '')`;
}

async function findBuilderReviewBodyCandidateDocumentIds(args: {
  database: ContentDatabaseRow | ContentDatabase;
  source: ContentDatabaseSourceRowDb;
  limit?: number;
}) {
  const sourceRows = schema.contentDatabaseSourceRows;
  const items = schema.contentDatabaseItems;
  const documents = schema.documents;
  const currentContent = builderReviewSourceValueTextProjection(
    BUILDER_CMS_BODY_CONTENT_KEY,
  );
  const localContentIsNonEmpty = sql<boolean>`TRIM(${documents.content}) <> ''`;
  const localContentDiffers = sql<boolean>`TRIM(${documents.content}) <> TRIM(${currentContent})`;
  const usesCurrentMediaConverter = sql<boolean>`(
    LOWER(${documents.content}) LIKE '%![%](http://%'
    OR LOWER(${documents.content}) LIKE '%![%](https://%'
    OR LOWER(${documents.content}) LIKE '%<img%'
    OR LOWER(${documents.content}) LIKE '%<video%'
  )`;
  const isSyntheticFixture = and(
    sql<boolean>`${sourceRows.sourceRowId} = 'builder-' || ${sourceRows.documentId}`,
    or(
      isNull(sourceRows.provenance),
      eq(sourceRows.provenance, BUILDER_CMS_FIXTURE_ROW_PROVENANCE),
    ),
  );
  const codecSuffix = `:${BUILDER_BODY_HYDRATION_CODEC_VERSION}`;
  const query = getDb()
    .select({ documentId: sourceRows.documentId })
    .from(sourceRows)
    .innerJoin(
      items,
      and(
        eq(items.databaseId, args.database.id),
        eq(items.documentId, sourceRows.documentId),
        eq(items.ownerEmail, args.source.ownerEmail),
      ),
    )
    .innerJoin(
      documents,
      and(
        eq(documents.id, sourceRows.documentId),
        eq(documents.ownerEmail, args.source.ownerEmail),
      ),
    )
    .where(
      and(
        eq(sourceRows.sourceId, args.source.id),
        or(
          and(isSyntheticFixture, localContentIsNonEmpty),
          and(
            eq(items.bodyHydrationStatus, "hydrated"),
            or(localContentDiffers, usesCurrentMediaConverter),
          ),
        ),
        or(
          isSyntheticFixture,
          localContentDiffers,
          isNull(items.bodyHydrationVersion),
          sql<boolean>`RIGHT(${items.bodyHydrationVersion}, CHAR_LENGTH(${codecSuffix})) <> ${codecSuffix}`,
        ),
      ),
    )
    .orderBy(asc(sourceRows.createdAt));
  const rows =
    args.limit === undefined ? await query : await query.limit(args.limit);
  return rows.map((row) => row.documentId);
}

async function builderReviewSource(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId?: string | null,
): Promise<ContentDatabaseSourceRowDb | undefined> {
  const source = await getExistingSourceForWrite(
    database.id,
    sourceId ?? undefined,
  );
  return source;
}

export function isReviewableBuilderChangeSet(changeSet: {
  direction: string;
  state: string;
}) {
  return (
    changeSet.direction === "outbound" &&
    (changeSet.state === "pending_push" ||
      changeSet.state === "staged_revision" ||
      changeSet.state === "approved")
  );
}

export async function builderReviewFirstDocumentIds(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId: string | null | undefined,
  limit: number,
): Promise<{
  sourceId: string;
  sourceTable: string;
  sourceType: ContentDatabaseSourceType;
  documentIds: string[];
} | null> {
  const source = await builderReviewSource(database, sourceId);
  if (!source) return null;
  const found = {
    sourceId: source.id,
    sourceTable: source.sourceTable,
    sourceType: normalizeSourceType(source.sourceType),
  };
  const changeSets = await getDb()
    .select({
      documentId: schema.contentDatabaseSourceChangeSets.documentId,
      direction: schema.contentDatabaseSourceChangeSets.direction,
      state: schema.contentDatabaseSourceChangeSets.state,
    })
    .from(schema.contentDatabaseSourceChangeSets)
    .where(eq(schema.contentDatabaseSourceChangeSets.sourceId, source.id));
  if (changeSets.some(isReviewableBuilderChangeSet)) {
    return { ...found, documentIds: [] };
  }
  const rejected = new Set(
    changeSets.flatMap((changeSet) =>
      changeSet.state === "rejected" && changeSet.documentId
        ? [changeSet.documentId]
        : [],
    ),
  );
  const bodyDocumentIds = [
    ...new Set(
      await findBuilderReviewBodyCandidateDocumentIds({
        database,
        source,
        limit: limit + rejected.size,
      }),
    ),
  ];
  return {
    ...found,
    documentIds: [
      ...bodyDocumentIds.filter((documentId) => !rejected.has(documentId)),
      ...bodyDocumentIds.filter((documentId) => rejected.has(documentId)),
    ].slice(0, limit),
  };
}

export async function builderReviewDocumentScope(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId?: string | null,
): Promise<{
  source: ContentDatabaseSourceRowDb;
  lightweight: ContentDatabaseSource;
  reviewableChangeSetIds: string[];
  documentIds: string[] | null;
} | null> {
  const source = await builderReviewSource(database, sourceId);
  if (!source) return null;

  const lightweight = await loadSourceSnapshot(source, database, {
    includeHeavyBuilderBodyValues: false,
  });
  const reviewableChanges = lightweight.changeSets.filter(
    isReviewableBuilderChangeSet,
  );
  const reviewableChangeSetIds = reviewableChanges.map(
    (changeSet) => changeSet.id,
  );
  const knownReviewDocumentIds = knownBuilderReviewDocumentIds(
    reviewableChanges,
    100,
  );
  if (knownReviewDocumentIds) {
    return {
      source,
      lightweight,
      reviewableChangeSetIds,
      documentIds: knownReviewDocumentIds,
    };
  }
  if (reviewableChanges.some((changeSet) => !changeSet.documentId)) {
    return { source, lightweight, reviewableChangeSetIds, documentIds: null };
  }
  const candidateDocumentIds = new Set([
    ...reviewableChanges.flatMap((changeSet) =>
      changeSet.documentId ? [changeSet.documentId] : [],
    ),
    ...(await findBuilderReviewBodyCandidateDocumentIds({ database, source })),
  ]);
  return {
    source,
    lightweight,
    reviewableChangeSetIds,
    documentIds: [...candidateDocumentIds],
  };
}

export async function getContentDatabaseSourceSnapshotForReview(
  database: ContentDatabaseRow | ContentDatabase,
  sourceId?: string | null,
  documentIds?: string[],
  comparison: BuilderReviewBodyComparisonOptions = {},
): Promise<ContentDatabaseSource | null> {
  if (documentIds?.length) {
    return getContentDatabaseSourceSnapshotForWrite(
      database,
      sourceId,
      documentIds,
      comparison,
    );
  }

  const scope = await builderReviewDocumentScope(database, sourceId);
  if (!scope) return null;
  if (scope.documentIds === null) {
    return loadSourceSnapshot(scope.source, database, {
      includeHeavyBuilderBodyValues: true,
      hydrateExecutionPayloadsForChangeSetIds: scope.reviewableChangeSetIds,
      ...comparison,
    });
  }
  if (scope.documentIds.length === 0) return scope.lightweight;
  return loadSourceSnapshot(scope.source, database, {
    includeHeavyBuilderBodyValues: true,
    documentIds: scope.documentIds,
    ...comparison,
  });
}

export async function getAllContentDatabaseSourceSnapshots(
  database: ContentDatabaseRow | ContentDatabase,
  options: { documentIds?: string[] } = {},
): Promise<ContentDatabaseSource[]> {
  if ("deletedAt" in database && database.deletedAt) {
    throw new Error(`Database "${database.id}" not found`);
  }
  const sources = await orderedDatabaseSources(database.id);
  return Promise.all(
    sources.map((source) => {
      return loadSourceSnapshot(source, database, {
        includeHeavyBuilderBodyValues: false,
        documentIds: sourceSnapshotPageDocumentIds({
          sourceType: source.sourceType,
          metadataJson: source.metadataJson,
          documentIds: options.documentIds,
        }),
      });
    }),
  );
}

export function sourceSnapshotPageDocumentIds(args: {
  sourceType: string;
  metadataJson: string | null;
  documentIds?: string[];
}) {
  const metadata = parseObject<SourceMetadataRecord>(args.metadataJson);
  const federation = normalizeSourceFederation(metadata?.federation);
  return normalizeSourceType(args.sourceType) === "builder-cms" &&
    federation?.role !== "secondary"
    ? args.documentIds
    : undefined;
}

async function readSourceSnapshotRowsOnce(args: {
  tx?: SourceTransaction | undefined;
  source: ContentDatabaseSourceRowDb;
  database: ContentDatabaseRow | ContentDatabase;
  isBuilderSource: boolean;
  includeHeavyBuilderBodyValues: boolean;
  documentIds?: string[];
}) {
  const db = args.tx ?? getDb();
  const documentScope = args.documentIds ? new Set(args.documentIds) : null;
  const rowRows = await db
    .select(
      sourceSnapshotRowSelection({
        stripHeavyBuilderBodyValues:
          args.isBuilderSource && !args.includeHeavyBuilderBodyValues,
      }),
    )
    .from(schema.contentDatabaseSourceRows)
    .where(
      documentScope
        ? and(
            eq(schema.contentDatabaseSourceRows.sourceId, args.source.id),
            inArray(schema.contentDatabaseSourceRows.documentId, [
              ...documentScope,
            ]),
          )
        : eq(schema.contentDatabaseSourceRows.sourceId, args.source.id),
    )
    .orderBy(asc(schema.contentDatabaseSourceRows.createdAt));
  const databaseItemRows = args.isBuilderSource
    ? await db
        .select({
          id: schema.contentDatabaseItems.id,
          documentId: schema.contentDatabaseItems.documentId,
          bodyHydrationStatus: schema.contentDatabaseItems.bodyHydrationStatus,
          bodyHydrationError: schema.contentDatabaseItems.bodyHydrationError,
          bodyHydrationVersion:
            schema.contentDatabaseItems.bodyHydrationVersion,
        })
        .from(schema.contentDatabaseItems)
        .where(
          and(
            eq(schema.contentDatabaseItems.databaseId, args.database.id),
            eq(schema.contentDatabaseItems.ownerEmail, args.source.ownerEmail),
            ...(documentScope
              ? [
                  inArray(schema.contentDatabaseItems.documentId, [
                    ...documentScope,
                  ]),
                ]
              : []),
          ),
        )
    : [];
  const allDocumentIds = Array.from(
    new Set([
      ...rowRows.map((row) => row.documentId),
      ...databaseItemRows.map((item) => item.documentId),
    ]),
  );
  const rowDocuments: Array<{
    id: string;
    title: string;
    content?: string;
  }> =
    allDocumentIds.length > 0
      ? args.includeHeavyBuilderBodyValues
        ? await db
            .select(sourceSnapshotDocumentSelection(true))
            .from(schema.documents)
            .where(
              and(
                inArray(schema.documents.id, allDocumentIds),
                eq(schema.documents.ownerEmail, args.source.ownerEmail),
              ),
            )
        : await db
            .select(sourceSnapshotDocumentSelection(false))
            .from(schema.documents)
            .where(
              and(
                inArray(schema.documents.id, allDocumentIds),
                eq(schema.documents.ownerEmail, args.source.ownerEmail),
              ),
            )
      : [];
  const propertyValueRows =
    args.isBuilderSource && allDocumentIds.length > 0
      ? await db
          .select({
            documentId: schema.documentPropertyValues.documentId,
            propertyId: schema.documentPropertyValues.propertyId,
            valueJson: schema.documentPropertyValues.valueJson,
          })
          .from(schema.documentPropertyValues)
          .where(
            and(
              inArray(schema.documentPropertyValues.documentId, allDocumentIds),
              eq(
                schema.documentPropertyValues.ownerEmail,
                args.source.ownerEmail,
              ),
            ),
          )
      : [];
  return {
    rowRows,
    databaseItemRows,
    allDocumentIds,
    rowDocuments,
    propertyValueRows,
  };
}

async function sourceSnapshotConsistencyMarker(args: {
  tx?: SourceTransaction | undefined;
  source: ContentDatabaseSourceRowDb;
  database: ContentDatabaseRow | ContentDatabase;
  isBuilderSource: boolean;
  includeHeavyBuilderBodyValues: boolean;
  documentIds?: string[];
}) {
  const db = args.tx ?? getDb();
  const documentScope = args.documentIds ? new Set(args.documentIds) : null;
  const [rows] = await db
    .select({
      count: sql<number>`COUNT(*)`,
      maxUpdatedAt: sql<
        string | null
      >`MAX(${schema.contentDatabaseSourceRows.updatedAt})`,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(
      documentScope
        ? and(
            eq(schema.contentDatabaseSourceRows.sourceId, args.source.id),
            inArray(schema.contentDatabaseSourceRows.documentId, [
              ...documentScope,
            ]),
          )
        : eq(schema.contentDatabaseSourceRows.sourceId, args.source.id),
    );
  const [items] = args.isBuilderSource
    ? await db
        .select({
          count: sql<number>`COUNT(*)`,
          maxUpdatedAt: sql<
            string | null
          >`MAX(${schema.contentDatabaseItems.updatedAt})`,
        })
        .from(schema.contentDatabaseItems)
        .where(
          and(
            eq(schema.contentDatabaseItems.databaseId, args.database.id),
            eq(schema.contentDatabaseItems.ownerEmail, args.source.ownerEmail),
            ...(documentScope
              ? [
                  inArray(schema.contentDatabaseItems.documentId, [
                    ...documentScope,
                  ]),
                ]
              : []),
          ),
        )
    : [{ count: 0, maxUpdatedAt: null }];
  return {
    rowCount: Number(rows?.count ?? 0),
    rowMaxUpdatedAt: rows?.maxUpdatedAt ?? null,
    itemCount: Number(items?.count ?? 0),
    itemMaxUpdatedAt: items?.maxUpdatedAt ?? null,
  };
}

function sourceSnapshotConsistencyMarkersEqual(
  left: Awaited<ReturnType<typeof sourceSnapshotConsistencyMarker>>,
  right: Awaited<ReturnType<typeof sourceSnapshotConsistencyMarker>>,
) {
  return (
    left.rowCount === right.rowCount &&
    left.rowMaxUpdatedAt === right.rowMaxUpdatedAt &&
    left.itemCount === right.itemCount &&
    left.itemMaxUpdatedAt === right.itemMaxUpdatedAt
  );
}

async function loadSourceSnapshotRowsOptimistically(args: {
  tx?: SourceTransaction | undefined;
  source: ContentDatabaseSourceRowDb;
  database: ContentDatabaseRow | ContentDatabase;
  isBuilderSource: boolean;
  includeHeavyBuilderBodyValues: boolean;
  documentIds?: string[];
}) {
  let latest: Awaited<ReturnType<typeof readSourceSnapshotRowsOnce>> | null =
    null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = await sourceSnapshotConsistencyMarker(args);
    latest = await readSourceSnapshotRowsOnce(args);
    const after = await sourceSnapshotConsistencyMarker(args);
    if (sourceSnapshotConsistencyMarkersEqual(before, after)) {
      return { ...latest, consistencyAttempts: attempt + 1 };
    }
  }
  return {
    ...(latest ?? (await readSourceSnapshotRowsOnce(args))),
    consistencyAttempts: 3,
  };
}

async function hydrateSnapshotExecutionRow(
  row: ContentDatabaseSourceExecutionRowDb,
): Promise<ContentDatabaseSourceExecutionRowDb> {
  const read = (current: ContentDatabaseSourceExecutionRowDb) =>
    readBuilderExecutionPayload({
      payloadJson: current.payloadJson,
      binding: {
        ownerEmail: current.ownerEmail,
        sourceId: current.sourceId,
        changeSetId: current.changeSetId,
        executionId: current.id,
        idempotencyKey: current.idempotencyKey,
      },
    });
  try {
    return { ...row, payloadJson: JSON.stringify(await read(row)) };
  } catch (error) {
    // Each execution state change stores a new payload blob and deletes the
    // previous one after commit, so a row read just before that commit can
    // name a deleted blob. Only a row that has since moved may be re-read.
    const [current] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.id, row.id))
      .limit(1);
    if (!current || current.payloadJson === row.payloadJson) throw error;
    return { ...current, payloadJson: JSON.stringify(await read(current)) };
  }
}

const SNAPSHOT_EXECUTION_HYDRATION_CONCURRENCY = 4;

export function latestSnapshotExecutionIds(
  rows: Array<{ id: string; changeSetId: string }>,
) {
  const latestIds = new Map<string, string>();
  for (const row of rows) latestIds.set(row.changeSetId, row.id);
  return new Set(latestIds.values());
}

export async function hydrateSnapshotExecutionRows(
  rows: ContentDatabaseSourceExecutionRowDb[],
  hydrate: (
    row: ContentDatabaseSourceExecutionRowDb,
  ) => Promise<ContentDatabaseSourceExecutionRowDb> = hydrateSnapshotExecutionRow,
  shouldHydrate: (row: ContentDatabaseSourceExecutionRowDb) => boolean = () =>
    true,
): Promise<
  Array<ContentDatabaseSourceExecutionRowDb & { payloadUnavailable?: true }>
> {
  const hydrated = new Array<
    ContentDatabaseSourceExecutionRowDb & { payloadUnavailable?: true }
  >(rows.length);
  let nextIndex = 0;
  const workerCount = Math.min(
    SNAPSHOT_EXECUTION_HYDRATION_CONCURRENCY,
    rows.length,
  );
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < rows.length) {
        const index = nextIndex++;
        const row = rows[index];
        if (!row) continue;
        if (!shouldHydrate(row)) {
          hydrated[index] = {
            ...row,
            payloadJson: JSON.stringify({ unavailable: true }),
            payloadUnavailable: true,
          };
          continue;
        }
        try {
          hydrated[index] = await hydrate(row);
        } catch {
          hydrated[index] = {
            ...row,
            payloadJson: JSON.stringify({ unavailable: true }),
            payloadUnavailable: true,
          };
        }
      }
    }),
  );
  return hydrated;
}

async function loadSourceSnapshot(
  source: ContentDatabaseSourceRowDb,
  database: ContentDatabaseRow | ContentDatabase,
  options: {
    tx?: SourceTransaction | undefined;
    includeHeavyBuilderBodyValues: boolean;
    documentIds?: string[];
    hydrateExecutionPayloads?: boolean;
    hydrateExecutionPayloadsForChangeSetIds?: string[];
  } & BuilderReviewBodyComparisonOptions,
): Promise<ContentDatabaseSource> {
  const db = options.tx ?? getDb();
  const [fieldRows, changeRows, propertyDefs] = await Promise.all([
    db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, source.id))
      .orderBy(asc(schema.contentDatabaseSourceFields.createdAt)),
    db
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(
        options.documentIds !== undefined
          ? and(
              eq(schema.contentDatabaseSourceChangeSets.sourceId, source.id),
              or(
                inArray(
                  schema.contentDatabaseSourceChangeSets.documentId,
                  options.documentIds,
                ),
                // Execution and reconciliation also find a change set by its
                // row's item alone, so a page holds those too.
                and(
                  isNull(schema.contentDatabaseSourceChangeSets.documentId),
                  inArray(
                    schema.contentDatabaseSourceChangeSets.databaseItemId,
                    db
                      .select({ id: schema.contentDatabaseItems.id })
                      .from(schema.contentDatabaseItems)
                      .where(
                        inArray(
                          schema.contentDatabaseItems.documentId,
                          options.documentIds,
                        ),
                      ),
                  ),
                ),
              ),
            )
          : eq(schema.contentDatabaseSourceChangeSets.sourceId, source.id),
      )
      .orderBy(asc(schema.contentDatabaseSourceChangeSets.createdAt)),
    db
      .select({
        id: schema.documentPropertyDefinitions.id,
        name: schema.documentPropertyDefinitions.name,
        type: schema.documentPropertyDefinitions.type,
        optionsJson: schema.documentPropertyDefinitions.optionsJson,
      })
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, database.id)),
  ]);
  const scopedChangeSetIds = changeRows.map((changeSet) => changeSet.id);
  const [reviewRows, executionRows] =
    options.documentIds !== undefined && scopedChangeSetIds.length === 0
      ? [[], []]
      : await Promise.all([
          db
            .select()
            .from(schema.contentDatabaseSourceChangeReviews)
            .where(
              and(
                eq(
                  schema.contentDatabaseSourceChangeReviews.sourceId,
                  source.id,
                ),
                options.documentIds !== undefined
                  ? inArray(
                      schema.contentDatabaseSourceChangeReviews.changeSetId,
                      scopedChangeSetIds,
                    )
                  : undefined,
              ),
            )
            .orderBy(asc(schema.contentDatabaseSourceChangeReviews.createdAt)),
          db
            .select()
            .from(schema.contentDatabaseSourceExecutions)
            .where(
              and(
                eq(schema.contentDatabaseSourceExecutions.sourceId, source.id),
                options.documentIds !== undefined
                  ? inArray(
                      schema.contentDatabaseSourceExecutions.changeSetId,
                      scopedChangeSetIds,
                    )
                  : undefined,
              ),
            )
            .orderBy(asc(schema.contentDatabaseSourceExecutions.createdAt)),
        ]);

  const propertyNameById = new Map(
    propertyDefs.map((row) => [row.id, row.name]),
  );
  const propertyTypeById = new Map(
    propertyDefs.map((row) => [
      row.id,
      row.type as DocumentProperty["definition"]["type"],
    ]),
  );
  const propertyOptionsById = new Map(
    propertyDefs.map((row) => [row.id, parsePropertyOptions(row.optionsJson)]),
  );
  const builderModelFieldBySourceKey = new Map(
    (
      parseObject<SourceMetadataRecord>(source.metadataJson)
        ?.builderModelFields ?? []
    ).map((field) => [`data.${field.name.trim()}`, field]),
  );
  const fields = fieldRows.map((row) =>
    serializeSourceField(
      row,
      row.propertyId ? (propertyNameById.get(row.propertyId) ?? null) : null,
    ),
  );
  let storedChangeSets = changeRows.map(serializeSourceChangeSet);
  const reviewEventsByChangeSetId = new Map<
    string,
    ContentDatabaseSourceReviewEvent[]
  >();
  for (const row of reviewRows) {
    const events = reviewEventsByChangeSetId.get(row.changeSetId) ?? [];
    events.push(serializeReviewEvent(row));
    reviewEventsByChangeSetId.set(row.changeSetId, events);
  }
  const executionsByChangeSetId = new Map<
    string,
    ContentDatabaseSourceExecution[]
  >();
  const hydrateAllExecutionPayloads = options.hydrateExecutionPayloads === true;
  const hydrateChangeSetIds =
    options.hydrateExecutionPayloadsForChangeSetIds !== undefined
      ? new Set(options.hydrateExecutionPayloadsForChangeSetIds)
      : null;
  const executionIdsToHydrate = latestSnapshotExecutionIds(executionRows);
  const hydratedExecutionRows =
    hydrateAllExecutionPayloads || hydrateChangeSetIds !== null
      ? await hydrateSnapshotExecutionRows(
          executionRows,
          undefined,
          (row) =>
            executionIdsToHydrate.has(row.id) &&
            (hydrateAllExecutionPayloads ||
              hydrateChangeSetIds?.has(row.changeSetId) === true),
        )
      : executionRows.map((row) => ({
          ...row,
          payloadUnavailable: true as const,
        }));
  for (const row of hydratedExecutionRows) {
    const executions = executionsByChangeSetId.get(row.changeSetId) ?? [];
    executions.push(serializeExecution(row));
    executionsByChangeSetId.set(row.changeSetId, executions);
  }
  const isBuilderSource =
    normalizeSourceType(source.sourceType) === "builder-cms";
  const executionRowsByChangeSetId = new Map<
    string,
    ContentDatabaseSourceExecutionRowDb[]
  >();
  for (const execution of executionRows) {
    const rows = executionRowsByChangeSetId.get(execution.changeSetId) ?? [];
    rows.push(execution);
    executionRowsByChangeSetId.set(execution.changeSetId, rows);
  }
  if (isBuilderSource) {
    storedChangeSets = withoutReplacedBuilderChangeSets(
      storedChangeSets,
      executionRowsByChangeSetId,
    );
  }
  const {
    rowRows,
    databaseItemRows,
    allDocumentIds,
    rowDocuments,
    propertyValueRows,
  } = await loadSourceSnapshotRowsOptimistically({
    tx: options.tx,
    source,
    database,
    isBuilderSource,
    includeHeavyBuilderBodyValues: options.includeHeavyBuilderBodyValues,
    documentIds: options.documentIds,
  });
  const rows = rowRows.map((row) =>
    serializeSourceRowRecord(row, {
      includeHeavyBuilderBodyValues: options.includeHeavyBuilderBodyValues,
    }),
  );
  const documentTitleById = new Map(
    rowDocuments.map((document) => [document.id, document.title]),
  );
  const documentContentById = new Map(
    rowDocuments.map((document) => [document.id, document.content]),
  );
  const localValuesByDocument = new Map<string, Map<string, unknown>>();
  for (const valueRow of propertyValueRows) {
    let byField = localValuesByDocument.get(valueRow.documentId);
    if (!byField) {
      byField = new Map<string, unknown>();
      localValuesByDocument.set(valueRow.documentId, byField);
    }
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(valueRow.valueJson);
    } catch {
      parsed = null;
    }
    byField.set(valueRow.propertyId, parsed);
  }
  const writableFields = fieldRows
    .filter((row) => row.mappingType === "property")
    .map((row) => ({
      propertyId: row.propertyId ?? null,
      localFieldKey: row.localFieldKey,
      sourceFieldKey: row.sourceFieldKey,
      sourceFieldLabel: row.sourceFieldLabel,
      propertyType: row.propertyId
        ? (propertyTypeById.get(row.propertyId) ?? null)
        : null,
      propertyOptions: row.propertyId
        ? propertyOptionsById.get(row.propertyId)
        : undefined,
      sourceFieldType: row.sourceFieldType,
      sourceFieldModel: builderModelFieldBySourceKey.get(row.sourceFieldKey)
        ?.model,
    }));
  let otherSourceDocumentIds = new Set<string>();
  let isPrimarySource = true;
  let taggedSourceByDocumentId = new Map<string, string>();
  if (isBuilderSource) {
    const dbSources = await orderedDatabaseSources(database.id);
    isPrimarySource =
      dbSources[0]?.id === source.id &&
      sourceFederation(source)?.role !== "secondary";
    const otherSourceIds = dbSources
      .map((row) => row.id)
      .filter((id) => id !== source.id);
    if (otherSourceIds.length > 0) {
      const ownedRows = await db
        .select({ documentId: schema.contentDatabaseSourceRows.documentId })
        .from(schema.contentDatabaseSourceRows)
        .where(
          inArray(schema.contentDatabaseSourceRows.sourceId, otherSourceIds),
        );
      otherSourceDocumentIds = new Set(ownedRows.map((row) => row.documentId));
    }
    if (dbSources.length > 1) {
      const [sourceProp] = await db
        .select({ id: schema.documentPropertyDefinitions.id })
        .from(schema.documentPropertyDefinitions)
        .where(
          and(
            eq(schema.documentPropertyDefinitions.databaseId, database.id),
            eq(schema.documentPropertyDefinitions.name, SOURCE_PROPERTY_NAME),
            eq(schema.documentPropertyDefinitions.type, "select"),
          ),
        );
      if (sourceProp) {
        const validSourceIds = new Set(dbSources.map((row) => row.id));
        for (const [documentId, byProperty] of localValuesByDocument) {
          const optionId = byProperty.get(sourceProp.id);
          if (typeof optionId === "string" && validSourceIds.has(optionId)) {
            taggedSourceByDocumentId.set(documentId, optionId);
          }
        }
      }
    }
  }
  const bodyChangeByDocumentId = new Map<
    string,
    ContentDatabaseSourceBodyChange
  >();
  if (isBuilderSource && options.includeHeavyBuilderBodyValues) {
    const sourceRowByDocumentId = new Map(
      rowRows.map((row) => [row.documentId, row]),
    );
    const hydratedDocumentIds = new Set(
      databaseItemRows
        .filter((item) => item.bodyHydrationStatus === "hydrated")
        .map((item) => item.documentId),
    );
    const bodyHydrationVersionByDocumentId = new Map(
      databaseItemRows.map((item) => [
        item.documentId,
        item.bodyHydrationVersion,
      ]),
    );
    const unreadBodyByDocumentId = new Map(
      databaseItemRows.map((item) => [
        item.documentId,
        {
          failed:
            item.bodyHydrationStatus === "error" ||
            item.bodyHydrationStatus === "unavailable",
          error: item.bodyHydrationError,
        },
      ]),
    );
    await Promise.all(
      allDocumentIds.map(async (documentId) => {
        const row = sourceRowByDocumentId.get(documentId);
        let bodyChange: ContentDatabaseSourceBodyChange | null = null;
        const allowUnsourcedCreate =
          isPrimarySource &&
          !otherSourceDocumentIds.has(documentId) &&
          !taggedSourceByDocumentId.has(documentId);
        bodyChange = await builderBodyChangeForSourceSnapshotDocument({
          documentId,
          row,
          isHydrated: hydratedDocumentIds.has(documentId),
          bodyHydrationVersion:
            bodyHydrationVersionByDocumentId.get(documentId) ?? null,
          allowUnsourcedCreate,
          localContent: documentContentById.get(documentId),
          liveBaseline:
            row && stagedPublicationTransitionForRow({ source, row })
              ? builderCmsLiveBodyBaseline(
                  parseObject<Record<string, DocumentPropertyValue>>(
                    row.sourceValuesJson,
                  ) ?? {},
                )
              : null,
          comparison: options.builderBodyComparison,
          onNeedsBlocks: () => options.blocksCheckDocumentIds?.add(documentId),
          onBodyUnread: () =>
            options.unreadBodies?.set(
              documentId,
              unreadBodyByDocumentId.get(documentId) ?? {
                failed: false,
                error: null,
              },
            ),
        });
        if (bodyChange) bodyChangeByDocumentId.set(documentId, bodyChange);
      }),
    );
  }

  if (isBuilderSource && bodyChangeByDocumentId.size > 0) {
    storedChangeSets = storedChangeSets.map((changeSet) => {
      if (changeSet.state !== "approved") return changeSet;
      const currentBody = changeSet.documentId
        ? bodyChangeByDocumentId.get(changeSet.documentId)
        : null;
      if (!currentBody) return changeSet;
      const executions = executionRowsByChangeSetId.get(changeSet.id) ?? [];
      if (!canRefreshLocallyBlockedBuilderReview(executions)) return changeSet;
      return { ...changeSet, bodyChange: currentBody };
    });
  }

  const cancellationReviewChangeSetIds = new Set(
    reviewRows
      .filter(
        (review) =>
          review.decision === "rejected" &&
          review.stateTo === "rejected" &&
          review.note?.startsWith(CANCELLED_BUILDER_REVIEW_NOTE_PREFIX),
      )
      .map((review) => review.changeSetId),
  );
  const cancelledRejectedChangeSetIds = new Set(
    storedChangeSets
      .filter((changeSet) => {
        if (
          changeSet.state !== "rejected" ||
          !cancellationReviewChangeSetIds.has(changeSet.id)
        ) {
          return false;
        }
        const executions = executionRowsByChangeSetId.get(changeSet.id) ?? [];
        return (
          executions.length > 0 &&
          executions.every(
            (execution) =>
              execution.state === "blocked" &&
              execution.summary === CANCELLED_BUILDER_EXECUTION_SUMMARY,
          )
        );
      })
      .map((changeSet) => changeSet.id),
  );

  const localOutboundChangeSets = buildBuilderLocalOutboundChangeSets({
    source,
    rowRows,
    documentTitleById,
    storedChangeSets,
    databaseItems: databaseItemRows.map((item) => ({
      databaseItemId: item.id,
      documentId: item.documentId,
    })),
    localValuesByDocument,
    writableFields,
    otherSourceDocumentIds,
    allowUnsourcedCreates: isPrimarySource,
    taggedSourceByDocumentId,
    bodyChangeByDocumentId,
    sourceImportedDocumentIds: new Set(
      rowRows
        .filter((row) => row.provenance === "Builder CMS read adapter")
        .map((row) => row.documentId),
    ),
    cancelledRejectedChangeSetIds,
  });
  const rowByDocumentId = new Map(rowRows.map((row) => [row.documentId, row]));
  const changeSets = [
    ...storedChangeSets.map((changeSet) =>
      reviewedChangeSet({
        changeSet,
        source,
        rowByDocumentId,
        reviewEvents: reviewEventsByChangeSetId.get(changeSet.id) ?? [],
        executions: executionsByChangeSetId.get(changeSet.id) ?? [],
      }),
    ),
    ...localOutboundChangeSets.map((changeSet) =>
      reviewedChangeSet({
        changeSet,
        source,
        rowByDocumentId,
        reviewEvents: [],
        executions: [],
      }),
    ),
  ];
  const metadata = parseObject<SourceMetadataRecord>(source.metadataJson) ?? {};
  const sourceType = normalizeSourceType(source.sourceType);
  const writeModeUnconfirmed =
    sourceType === "builder-cms" &&
    !builderCmsWriteModeConfirmed(source.sourceTable, metadata);
  const normalizedWriteMode = writeModeUnconfirmed
    ? "read_only"
    : metadata.writeMode === "read_only" ||
        metadata.writeMode === "stage_only" ||
        metadata.writeMode === "publish_updates"
      ? metadata.writeMode
      : undefined;
  const capabilities = normalizeCapabilities(source.capabilitiesJson);
  if (sourceType === LOCAL_FOLDER_SOURCE_TYPE) {
    capabilities.liveWritesEnabled =
      metadata.liveBridgeEnabled === true &&
      metadata.syncPolicy === "keep_in_sync";
  } else if (normalizedWriteMode) {
    capabilities.liveWritesEnabled = normalizedWriteMode !== "read_only";
  }

  let displaySourceName = source.sourceName;
  if (sourceType === "local-table") {
    const [target] = await db
      .select({ title: schema.contentDatabases.title })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, source.sourceTable));
    if (target?.title) displaySourceName = target.title;
  }

  const bodyHydration = isBuilderSource
    ? await sourceBodyHydrationSummary({
        sourceId: source.id,
        databaseId: database.id,
      })
    : undefined;

  return {
    id: source.id,
    databaseId: source.databaseId,
    sourceType: normalizeSourceType(source.sourceType),
    sourceName: displaySourceName,
    sourceTable: source.sourceTable,
    syncState: normalizeSourceSyncState(source.syncState),
    freshness: normalizeSourceFreshness(source.freshness),
    lastRefreshedAt: source.lastRefreshedAt,
    lastSourceUpdatedAt: source.lastSourceUpdatedAt,
    lastError: source.lastError,
    capabilities,
    metadata: {
      primaryKey: metadata.primaryKey ?? "id",
      titleField: metadata.titleField ?? "title",
      naturalKeyField: metadata.naturalKeyField ?? null,
      pushMode: writeModeUnconfirmed ? "none" : (metadata.pushMode ?? "none"),
      pushModeLabel: writeModeUnconfirmed
        ? null
        : (metadata.pushModeLabel ?? null),
      pushModeDescription: writeModeUnconfirmed
        ? null
        : (metadata.pushModeDescription ?? null),
      writeMode: normalizedWriteMode,
      allowPublicationTransitions:
        !writeModeUnconfirmed && metadata.allowPublicationTransitions === true,
      notes: metadata.notes ?? null,
      readMode: metadata.readMode ?? null,
      connectionId: metadata.connectionId ?? null,
      connectionLabel: metadata.connectionLabel ?? null,
      builderSpacePublicKey: metadata.builderSpacePublicKey ?? null,
      truthPolicy:
        metadata.truthPolicy === "database_primary" ||
        metadata.truthPolicy === "source_primary" ||
        metadata.truthPolicy === "reviewed_bidirectional"
          ? metadata.truthPolicy
          : undefined,
      syncPolicy:
        metadata.syncPolicy === "manual" ||
        metadata.syncPolicy === "keep_in_sync"
          ? metadata.syncPolicy
          : undefined,
      liveBridgeEnabled:
        metadata.liveBridgeEnabled === true &&
        metadata.syncPolicy === "keep_in_sync",
      localIdentity: localFolderSourceIdentityFromMetadata(
        metadata.localIdentity,
      ),
      liveReadConfigured: metadata.liveReadConfigured === true,
      lastReadEntryCount:
        typeof metadata.lastReadEntryCount === "number"
          ? metadata.lastReadEntryCount
          : undefined,
      lastReadMatchedRowCount:
        typeof metadata.lastReadMatchedRowCount === "number"
          ? metadata.lastReadMatchedRowCount
          : undefined,
      lastReadLimit:
        typeof metadata.lastReadLimit === "number"
          ? metadata.lastReadLimit
          : undefined,
      lastReadFetchedEntryCount:
        typeof metadata.lastReadFetchedEntryCount === "number"
          ? metadata.lastReadFetchedEntryCount
          : undefined,
      lastReadCollectionCount:
        typeof metadata.lastReadCollectionCount === "number"
          ? metadata.lastReadCollectionCount
          : undefined,
      lastReadPartial:
        typeof metadata.lastReadPartial === "boolean"
          ? metadata.lastReadPartial
          : undefined,
      lastReadHasMore:
        typeof metadata.lastReadHasMore === "boolean"
          ? metadata.lastReadHasMore
          : undefined,
      lastReadNextOffset:
        typeof metadata.lastReadNextOffset === "number"
          ? metadata.lastReadNextOffset
          : undefined,
      activeReadStartedAt:
        typeof metadata.activeReadStartedAt === "string"
          ? metadata.activeReadStartedAt
          : undefined,
      lastReadSuspiciousEmpty:
        typeof metadata.lastReadSuspiciousEmpty === "boolean"
          ? metadata.lastReadSuspiciousEmpty
          : undefined,
      sourceFetchState:
        metadata.sourceFetchState === "idle" ||
        metadata.sourceFetchState === "fetching" ||
        metadata.sourceFetchState === "error"
          ? metadata.sourceFetchState
          : undefined,
      allowDraftWrites: metadata.allowDraftWrites === true,
      allowPublishWrites: metadata.allowPublishWrites === true,
      allowedWriteModes: Array.isArray(metadata.allowedWriteModes)
        ? metadata.allowedWriteModes
            .map((mode) => normalizePushMode(mode))
            .filter((mode): mode is ContentDatabaseSourcePushMode => !!mode)
        : undefined,
      builderModelFields: metadata.builderModelFields,
      federation: normalizeSourceFederation(metadata.federation),
      github:
        sourceType === "github" ? githubSourceStatus(metadata) : undefined,
      githubPullRequests:
        sourceType === "github-pull-requests"
          ? githubPullRequestsSourceStatus(metadata)
          : undefined,
      ...(sourceType === "analytics-panel"
        ? { analytics: analyticsSourceStatus(metadata) }
        : {}),
    },
    fields,
    rows,
    changeSets,
    projection:
      options.documentIds !== undefined
        ? { rows: "page", changeSets: "page" }
        : { rows: "complete", changeSets: "complete" },
    bodyHydration,
  };
}

async function sourceBodyHydrationSummary(args: {
  sourceId: string;
  databaseId: string;
}): Promise<ContentDatabaseBodyHydrationSummary> {
  const rows = await getDb()
    .select({
      status: schema.contentDatabaseItems.bodyHydrationStatus,
      retryable: schema.contentDatabaseItems.bodyHydrationRetryable,
      queueId: schema.contentDatabaseBodyHydrationQueue.id,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.contentDatabaseSourceRows,
      eq(
        schema.contentDatabaseSourceRows.databaseItemId,
        schema.contentDatabaseItems.id,
      ),
    )
    .leftJoin(
      schema.contentDatabaseBodyHydrationQueue,
      and(
        eq(
          schema.contentDatabaseBodyHydrationQueue.databaseItemId,
          schema.contentDatabaseItems.id,
        ),
        eq(schema.contentDatabaseBodyHydrationQueue.sourceId, args.sourceId),
      ),
    )
    .where(
      and(
        eq(schema.contentDatabaseItems.databaseId, args.databaseId),
        eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
      ),
    );
  const summary: ContentDatabaseBodyHydrationSummary = {
    pending: 0,
    hydrating: 0,
    hydrated: 0,
    unavailable: 0,
    error: 0,
    retryableErrors: 0,
    total: rows.length,
  };
  for (const row of rows) {
    if (row.status === "pending" || (!row.status && row.queueId)) {
      summary.pending += 1;
    } else if (row.status === "hydrating") summary.hydrating += 1;
    else if (row.status === "unavailable") summary.unavailable! += 1;
    else if (row.status === "error") {
      summary.error += 1;
      if (row.retryable !== 0) summary.retryableErrors! += 1;
    } else summary.hydrated += 1;
  }
  return summary;
}

export function normalizeSourceFederation(
  value: ContentDatabaseSourceFederation | null | undefined,
): ContentDatabaseSourceFederation | undefined {
  if (!value || typeof value !== "object") return undefined;
  const role = value.role === "secondary" ? "secondary" : "primary";
  const join = value.join;
  if (!join || typeof join !== "object") return undefined;
  if (typeof join.normalizationFormula !== "string") return undefined;
  const joinFormula = sanitizeNormalizationFormula(join.normalizationFormula);
  if (!joinFormula) return undefined;
  const valueFormula =
    typeof value.normalizationFormula === "string"
      ? (sanitizeNormalizationFormula(value.normalizationFormula) ??
        joinFormula)
      : joinFormula;
  return {
    role,
    keyField: typeof value.keyField === "string" ? value.keyField : "",
    normalizationFormula: valueFormula,
    join: {
      kind: join.kind === "reference" ? "reference" : "identity",
      collection: typeof join.collection === "string" ? join.collection : null,
      localExpr: typeof join.localExpr === "string" ? join.localExpr : "",
      remoteKeyField:
        typeof join.remoteKeyField === "string" ? join.remoteKeyField : "",
      normalizationFormula: joinFormula,
    },
    canonicalKey:
      value.canonicalKey && typeof value.canonicalKey === "object"
        ? {
            propertyId: value.canonicalKey.propertyId ?? null,
            label:
              typeof value.canonicalKey.label === "string"
                ? value.canonicalKey.label
                : "",
            type:
              typeof value.canonicalKey.type === "string"
                ? value.canonicalKey.type
                : "text",
          }
        : undefined,
    columnBindings: Array.isArray(value.columnBindings)
      ? value.columnBindings
      : undefined,
  };
}

export function serializeSourceMetadataRecord(args: {
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  builderModelFields?: BuilderCmsModelFieldSummary[];
  existingMetadataJson?: string | null;
}) {
  const isBuilder = args.sourceType === "builder-cms";
  if (isBuilder) {
    const existingMetadata = parseObject<SourceMetadataRecord>(
      args.existingMetadataJson,
    );
    return JSON.stringify({
      ...builderCmsSourceMetadata(args.sourceTable),
      builderModelFields:
        args.builderModelFields ?? existingMetadata?.builderModelFields,
    });
  }
  if (args.sourceType === "notion-database") {
    return JSON.stringify({
      primaryKey: "id",
      titleField: "title",
      naturalKeyField: null,
      pushMode: "none",
      pushModeLabel: "Read only",
      pushModeDescription:
        "Notion database sources are read-only in this pilot.",
      notes:
        "Notion values are refreshed through the current user's OAuth connection; write-back is disabled.",
      label: sourceMetadataLabel(args.sourceType, args.sourceTable),
    });
  }
  if (args.sourceType === "analytics-panel") {
    return JSON.stringify({
      primaryKey: "id",
      titleField: "title",
      naturalKeyField: null,
      pushMode: "none",
      pushModeLabel: "Read only",
      pushModeDescription:
        "Analytics panel sources are read-only: Content keeps a copy of the panel's rows.",
      notes:
        "Rows are read from the saved Analytics panel as the person who refreshes them; nothing is written back.",
      label: sourceMetadataLabel(args.sourceType, args.sourceTable),
    });
  }
  return JSON.stringify({
    primaryKey: "id",
    titleField: "title",
    naturalKeyField: null,
    pushMode: "none",
    pushModeLabel: "No push",
    pushModeDescription: "Local mock source; no outbound push mode.",
    notes: "Mock local binding for source-aware database development.",
    label: sourceMetadataLabel(args.sourceType, args.sourceTable),
  });
}

export function serializeBuilderCmsSourceReadMetadataRecord(args: {
  sourceTable: string;
  readState: BuilderCmsReadState;
  entryCount: number;
  matchedRowCount: number;
  progress?: BuilderCmsReadProgress;
  sourceFetchState?: "idle" | "fetching" | "error";
  activeReadSourceRowIds?: string[];
  activeReadStartedAt?: string | undefined;
  suspiciousEmpty?: boolean;
  builderModelFields?: BuilderCmsModelFieldSummary[];
  existingMetadataJson?: string | null;
  completedBuilderContinuationClaimId?: string;
  initialImport?: boolean;
}) {
  const existingMetadata = parseObject<SourceMetadataRecord>(
    args.existingMetadataJson,
  );
  const metadata: SourceMetadataRecord = {
    ...builderCmsSourceMetadata(args.sourceTable),
    ...existingMetadata,
    builderModelFields:
      args.builderModelFields ?? existingMetadata?.builderModelFields,
    builderSpacePublicKey:
      args.progress?.sourceSpacePublicKey ??
      existingMetadata?.builderSpacePublicKey,
    connectionId:
      args.progress?.sourceConnectionId ?? existingMetadata?.connectionId,
    readMode: args.readState === "live" ? "builder-api" : "fixture",
    liveReadConfigured: args.readState === "live",
    lastReadEntryCount: args.entryCount,
    lastReadMatchedRowCount: args.matchedRowCount,
    lastReadLimit: args.progress?.requestedLimit,
    lastReadFetchedEntryCount: args.progress?.fetchedEntryCount,
    lastReadCollectionCount: args.progress?.observedCollectionCount,
    lastReadPartial: args.progress?.partial,
    lastReadHasMore: args.progress?.hasMore,
    lastReadNextOffset: args.progress?.nextOffset,
    lastReadNextCursor: args.progress?.nextCursor,
    lastReadSuspiciousEmpty: args.suspiciousEmpty === true,
    activeReadSourceRowIds: args.suspiciousEmpty
      ? []
      : args.activeReadSourceRowIds,
    activeReadStartedAt:
      args.suspiciousEmpty || !args.activeReadSourceRowIds
        ? undefined
        : args.activeReadStartedAt,
    sourceFetchState:
      args.sourceFetchState ??
      (args.progress?.partial
        ? "fetching"
        : args.readState === "error"
          ? "error"
          : "idle"),
  };
  const readCompleted =
    metadata.sourceFetchState === "idle" &&
    args.readState === "live" &&
    args.suspiciousEmpty !== true;
  if (
    !readCompleted &&
    (args.initialImport === true ||
      existingMetadata?.initialImportPending === true)
  ) {
    metadata.initialImportPending = true;
  } else {
    delete metadata.initialImportPending;
  }
  if (
    args.completedBuilderContinuationClaimId &&
    existingMetadata?.builderContinuationClaimId ===
      args.completedBuilderContinuationClaimId
  ) {
    delete metadata.builderContinuationClaimId;
    delete metadata.builderContinuationClaimOffset;
    delete metadata.builderContinuationClaimedAt;
  }
  return JSON.stringify(metadata);
}

export function builderCmsContinuationIdentityProblem(args: {
  continueOffset: number;
  activeReadSourceRowIds: string[];
  entries?: Array<{ id: string }>;
}) {
  if (args.continueOffset <= 0) return null;
  const activeIds = new Set(args.activeReadSourceRowIds);
  if (
    activeIds.size !== args.activeReadSourceRowIds.length ||
    args.activeReadSourceRowIds.length > args.continueOffset
  ) {
    return "Builder source continuation identity exceeds its saved provider offset.";
  }
  if (args.entries?.some((entry) => activeIds.has(entry.id))) {
    return "Builder source continuation repeated an entry from an earlier page.";
  }
  return null;
}

export function builderCmsContinuationNeedsRestart(args: {
  continueOffset: number;
  activeReadSourceRowIds: string[];
  savedCollectionCount: number | undefined;
  read: BuilderCmsReadResult;
}) {
  if (args.continueOffset <= 0) return false;
  if (args.read.state === "error") {
    return (
      typeof args.savedCollectionCount === "number" &&
      BUILDER_CMS_CONTINUATION_RESTART_ERRORS.has(args.read.errorCode ?? "")
    );
  }
  return (
    builderCmsContinuationIdentityProblem({
      continueOffset: args.continueOffset,
      activeReadSourceRowIds: args.activeReadSourceRowIds,
      entries: args.read.entries,
    }) !== null
  );
}

export function serializeSourceCapabilitiesRecord(
  overrides: Partial<ContentDatabaseSourceCapabilities> = {},
) {
  return JSON.stringify({
    ...DEFAULT_SOURCE_CAPABILITIES,
    ...overrides,
  });
}

export function sourceCapabilitiesForType(
  sourceType: ContentDatabaseSourceType,
) {
  if (sourceType === "builder-cms") {
    return serializeSourceCapabilitiesRecord({
      canWriteFields: true,
      canWriteBody: true,
      canPush: true,
      canPull: true,
      canPublish: true,
      canStageLocalRevision: true,
      liveWritesEnabled: false,
      readOnlyRefresh: true,
    });
  }
  if (sourceType === "github") {
    return serializeSourceCapabilitiesRecord(githubSourceCapabilities());
  }
  if (sourceType === "github-pull-requests") {
    return serializeSourceCapabilitiesRecord(
      githubPullRequestsSourceCapabilities(),
    );
  }
  if (sourceType === "notion-database" || sourceType === "analytics-panel") {
    return serializeSourceCapabilitiesRecord({
      canRefresh: true,
      canCreateChangeSets: false,
      canWriteFields: false,
      canWriteBody: false,
      canPush: false,
      canPull: true,
      canPublish: false,
      canDelete: false,
      canStageLocalRevision: false,
      liveWritesEnabled: false,
      readOnlyRefresh: true,
    });
  }
  return serializeSourceCapabilitiesRecord();
}

function slugifySourceField(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "field"
  );
}

function builderCmsModelFieldLabel(name: string) {
  return (
    name
      .trim()
      .replace(/^data\./, "")
      .replace(/[_-]+/g, " ")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Builder field"
  );
}

function normalizeBuilderCmsSourceFieldType(type: string) {
  const normalized = type.trim().toLowerCase();
  if (["number", "integer", "float"].includes(normalized)) return "number";
  if (["date", "datetime", "timestamp"].includes(normalized)) {
    return "datetime";
  }
  if (["url", "link"].includes(normalized)) return "url";
  if (["boolean", "bool", "checkbox"].includes(normalized)) return "boolean";
  if (["list", "array", "tags"].includes(normalized)) return "list";
  return normalized || "text";
}

function isBuilderReferenceModelField(field: BuilderCmsModelFieldSummary) {
  return [field.type, field.inputType]
    .filter((value): value is string => typeof value === "string")
    .some((value) => /\b(reference|relation)\b/i.test(value));
}

export function mergeBuilderCmsModelFieldsPreservingReferenceModels(args: {
  existing?: BuilderCmsModelFieldSummary[];
  refreshed?: BuilderCmsModelFieldSummary[];
}) {
  if (!args.refreshed || args.refreshed.length === 0) {
    return args.existing ?? args.refreshed;
  }
  const existingByName = new Map(
    (args.existing ?? []).map((field) => [field.name.trim(), field]),
  );
  return args.refreshed.map((field) => {
    const existing = existingByName.get(field.name.trim());
    if (
      field.model?.trim() ||
      !existing?.model?.trim() ||
      !isBuilderReferenceModelField(field)
    ) {
      return field;
    }
    return { ...field, model: existing.model.trim() };
  });
}

function builderSourceFieldPriority(provenance: string | null) {
  return provenance === "Builder model field"
    ? 0
    : provenance === "Builder content field"
      ? 1
      : 2;
}

export function builderSourcePropertyAssignments(args: {
  properties: Array<{
    definition: { id: string; name: string; type: string };
  }>;
  existingFields?: Array<{
    propertyId: string | null;
    sourceFieldKey: string;
    provenance: string | null;
  }>;
}) {
  const existingByPropertyId = new Map(
    (args.existingFields ?? [])
      .filter((field) => field.propertyId)
      .map((field) => [field.propertyId!, field]),
  );
  const canonicalPropertyBySourceKey = new Map<string, string>();
  for (const field of [...(args.existingFields ?? [])]
    .filter((candidate) => candidate.propertyId)
    .sort(
      (left, right) =>
        builderSourceFieldPriority(left.provenance) -
        builderSourceFieldPriority(right.provenance),
    )) {
    const key = field.sourceFieldKey.trim();
    if (!canonicalPropertyBySourceKey.has(key)) {
      canonicalPropertyBySourceKey.set(key, field.propertyId!);
    }
  }

  const claimedSourceKeys = new Set<string>();
  return args.properties.flatMap((property) => {
    const existing = existingByPropertyId.get(property.definition.id);
    const sourceFieldKey =
      existing?.sourceFieldKey ??
      builderCmsSourceFieldKey(
        property.definition.id,
        property.definition.name,
      );
    const normalizedKey = sourceFieldKey.trim();
    const canonicalPropertyId = canonicalPropertyBySourceKey.get(normalizedKey);
    if (canonicalPropertyId && canonicalPropertyId !== property.definition.id) {
      return [];
    }
    if (claimedSourceKeys.has(normalizedKey)) return [];
    claimedSourceKeys.add(normalizedKey);
    return [{ property, sourceFieldKey }];
  });
}

/**
 * Replaces a Builder source's field mappings under the collection lock that
 * binding, unbinding, and staging take, building on the mappings read under
 * it. A bind that landed since the refresh's first read keeps its property,
 * and a stage that rechecked a mapping under the lock writes against the
 * mapping it checked.
 */
async function reseedBuilderSourceFields(
  args: Omit<
    Parameters<typeof seedMockSourceFields>[0],
    "existingFields" | "db"
  > & {
    databaseId: string;
  },
) {
  const { databaseId, ...seed } = args;
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as ReturnType<typeof getDb>;
    await lockContentDatabaseMutation(db, databaseId);
    const existingFields = await db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, seed.sourceId));
    await db
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, seed.sourceId));
    await seedMockSourceFields({ ...seed, existingFields, db });
  });
}

export async function seedMockSourceFields(args: {
  sourceId: string;
  ownerEmail: string;
  sourceType: ContentDatabaseSourceType;
  properties: DocumentProperty[];
  builderModelFields?: BuilderCmsModelFieldSummary[] | undefined;
  builderSampleEntries?: BuilderCmsSourceEntry[] | undefined;
  existingFields?: ContentDatabaseSourceFieldRowDb[] | undefined;
  now: string;
  db?: ReturnType<typeof getDb> | undefined;
}) {
  const db = args.db ?? getDb();
  const isBuilder = args.sourceType === "builder-cms";
  // Content keeps the Builder status itself; mapped to a field, a refresh
  // would overwrite it and a save would send it to Builder.
  const mappableProperties = args.properties.filter(
    (property) => property.definition.systemRole !== "builder_status",
  );
  const builderModelFieldBySourceKey = new Map(
    (args.builderModelFields ?? []).map((field) => [
      `data.${field.name.trim()}`,
      field,
    ]),
  );
  const rows = [
    {
      id: crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      propertyId: null,
      localFieldKey: "title",
      sourceFieldKey: isBuilder ? "data.title" : "title",
      sourceFieldLabel: "Title",
      sourceFieldType: "string",
      mappingType: "title",
      writeOwner: isBuilder ? "source" : "local",
      readOnly: 0,
      provenance: "source title",
      freshness: "fresh",
      lastSyncedAt: args.now,
      createdAt: args.now,
      updatedAt: args.now,
    },
    ...(isBuilder
      ? [
          {
            id: crypto.randomUUID(),
            ownerEmail: args.ownerEmail,
            sourceId: args.sourceId,
            propertyId: null,
            localFieldKey: "builder_url",
            sourceFieldKey: "data.url",
            sourceFieldLabel: "Builder URL",
            sourceFieldType: "url",
            mappingType: "system",
            writeOwner: "source",
            readOnly: 1,
            provenance: "Builder natural key",
            freshness: "fresh",
            lastSyncedAt: args.now,
            createdAt: args.now,
            updatedAt: args.now,
          },
        ]
      : []),
    {
      id: crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      propertyId: null,
      localFieldKey: "source_status",
      sourceFieldKey: "sys.sync_state",
      sourceFieldLabel: "Source sync state",
      sourceFieldType: "system",
      mappingType: "system",
      writeOwner: "derived",
      readOnly: 1,
      provenance: "system",
      freshness: "fresh",
      lastSyncedAt: args.now,
      createdAt: args.now,
      updatedAt: args.now,
    },
    {
      id: crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      propertyId: null,
      localFieldKey: "source_updated_at",
      sourceFieldKey: isBuilder ? "lastUpdated" : "sys.updated_at",
      sourceFieldLabel: "Source updated at",
      sourceFieldType: "datetime",
      mappingType: "system",
      writeOwner: "derived",
      readOnly: 1,
      provenance: "system",
      freshness: "fresh",
      lastSyncedAt: args.now,
      createdAt: args.now,
      updatedAt: args.now,
    },
    ...(isBuilder
      ? builderSourcePropertyAssignments({
          properties: mappableProperties,
          existingFields: args.existingFields,
        })
      : mappableProperties.map((property) => ({
          property,
          sourceFieldKey: `fields.${slugifySourceField(property.definition.name)}`,
        }))
    )
      .filter(
        ({ property }) =>
          !(
            isBuilder &&
            property.definition.name === SOURCE_PROPERTY_NAME &&
            property.definition.type === "select"
          ),
      )
      .map(({ property, sourceFieldKey }) => ({
        id: crypto.randomUUID(),
        ownerEmail: args.ownerEmail,
        sourceId: args.sourceId,
        propertyId: property.definition.id,
        localFieldKey: property.definition.id,
        sourceFieldKey,
        sourceFieldLabel: property.definition.name,
        sourceFieldType: isBuilder
          ? normalizeBuilderCmsSourceFieldType(
              builderModelFieldBySourceKey.get(sourceFieldKey)?.type ??
                property.definition.type,
            )
          : property.definition.type,
        mappingType: "property",
        writeOwner:
          property.definition.type === "created_time" ||
          property.definition.type === "created_by" ||
          property.definition.type === "last_edited_time" ||
          property.definition.type === "last_edited_by"
            ? "derived"
            : isBuilder
              ? "source"
              : "local",
        readOnly:
          property.definition.type === "created_time" ||
          property.definition.type === "created_by" ||
          property.definition.type === "last_edited_time" ||
          property.definition.type === "last_edited_by"
            ? 1
            : 0,
        provenance:
          property.definition.type === "formula" ||
          property.definition.type === "rollup"
            ? "derived"
            : "source field",
        freshness: "fresh",
        lastSyncedAt: args.now,
        createdAt: args.now,
        updatedAt: args.now,
      })),
  ];
  const sourceFieldIdentityKey = (sourceFieldKey: string) => {
    const trimmed = sourceFieldKey.trim();
    return isBuilder ? trimmed : trimmed.toLowerCase();
  };
  if (isBuilder) {
    const existingSourceFieldKeys = new Set(
      rows.map((row) => sourceFieldIdentityKey(row.sourceFieldKey)),
    );
    for (const field of args.builderModelFields ?? []) {
      const fieldName = field.name.trim();
      if (!fieldName) continue;
      const sourceFieldKey = `data.${fieldName}`;
      const normalizedKey = sourceFieldIdentityKey(sourceFieldKey);
      if (existingSourceFieldKeys.has(normalizedKey)) continue;
      existingSourceFieldKeys.add(normalizedKey);
      rows.push({
        id: crypto.randomUUID(),
        ownerEmail: args.ownerEmail,
        sourceId: args.sourceId,
        propertyId: null,
        localFieldKey: sourceFieldKey,
        sourceFieldKey,
        sourceFieldLabel: builderCmsModelFieldLabel(fieldName),
        sourceFieldType: normalizeBuilderCmsSourceFieldType(field.type),
        mappingType: "property",
        writeOwner: "source",
        readOnly: 0,
        provenance: "Builder model field",
        freshness: "fresh",
        lastSyncedAt: args.now,
        createdAt: args.now,
        updatedAt: args.now,
      });
    }
    for (const entry of args.builderSampleEntries ?? []) {
      for (const sourceFieldKey of Object.keys(entry.sourceValues)) {
        if (!sourceFieldKey.startsWith("data.")) continue;
        const normalizedKey = sourceFieldIdentityKey(sourceFieldKey);
        if (existingSourceFieldKeys.has(normalizedKey)) continue;
        existingSourceFieldKeys.add(normalizedKey);
        const value = entry.sourceValues[sourceFieldKey];
        rows.push({
          id: crypto.randomUUID(),
          ownerEmail: args.ownerEmail,
          sourceId: args.sourceId,
          propertyId: null,
          localFieldKey: sourceFieldKey,
          sourceFieldKey,
          sourceFieldLabel: builderCmsModelFieldLabel(
            sourceFieldKey.slice("data.".length),
          ),
          sourceFieldType:
            typeof value === "number"
              ? "number"
              : typeof value === "boolean"
                ? "boolean"
                : Array.isArray(value)
                  ? "list"
                  : "text",
          mappingType: "property",
          writeOwner: "source",
          readOnly: 0,
          provenance: "Builder content field",
          freshness: "fresh",
          lastSyncedAt: args.now,
          createdAt: args.now,
          updatedAt: args.now,
        });
      }
    }
  }

  const existingFieldBySourceKey = new Map(
    [...(args.existingFields ?? [])]
      // `Map` keeps the last value for a duplicate key, so sort the preferred
      // provider-discovered field last. This fallback must agree with
      // `builderSourcePropertyAssignments`, independent of database row order.
      .sort(
        (left, right) =>
          builderSourceFieldPriority(right.provenance) -
          builderSourceFieldPriority(left.provenance),
      )
      .map((field) => [sourceFieldIdentityKey(field.sourceFieldKey), field]),
  );
  const existingFieldByPropertyId = new Map(
    (args.existingFields ?? [])
      .filter((field) => field.propertyId)
      .map((field) => [field.propertyId!, field]),
  );
  const mergedRows = rows.map((row) => {
    const existing =
      (row.propertyId
        ? existingFieldByPropertyId.get(row.propertyId)
        : undefined) ??
      existingFieldBySourceKey.get(sourceFieldIdentityKey(row.sourceFieldKey));
    if (!existing) return row;
    return {
      ...row,
      id: existing.id,
      propertyId: existing.propertyId ?? row.propertyId,
      localFieldKey: existing.propertyId
        ? existing.localFieldKey
        : row.localFieldKey,
      mappingType: existing.propertyId ? existing.mappingType : row.mappingType,
      createdAt: existing.createdAt,
    };
  });

  await db.insert(schema.contentDatabaseSourceFields).values(mergedRows);
}

export async function seedMockSourceRows(args: {
  sourceId: string;
  ownerEmail: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  items: ContentDatabaseItem[];
  now: string;
  existingBuilderRows?: Map<string, ExistingBuilderSourceRowIdentity>;
  builderEntriesByDocumentId?: Map<string, BuilderCmsSourceEntry>;
}) {
  if (args.sourceType === "builder-cms") {
    await ensureBuilderStatusProperty({
      sourceId: args.sourceId,
      now: args.now,
    });
  }
  if (args.items.length === 0) return;
  const db = getDb();
  const rows = mockSourceRowsForSeed(args);
  await db.transaction(async (tx) => {
    await lockDatabaseMemberships(
      tx,
      rows.map((row) => row.databaseItemId),
    );
    await insertMockSourceRows(tx, rows, args.now);
    if (args.sourceType === "builder-cms") {
      await writeBuilderStatusValues(tx, {
        sourceId: args.sourceId,
        rows: builderStatusRows(rows),
        now: args.now,
      });
    }
  });
}

function builderStatusRows(
  rows: Array<{ documentId: string; sourceValuesJson: string }>,
) {
  return rows.map((row) => ({
    documentId: row.documentId,
    sourceValues: parseObject<Record<string, DocumentPropertyValue>>(
      row.sourceValuesJson,
    ),
  }));
}

function mockSourceRowsForSeed(args: {
  sourceId: string;
  ownerEmail: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  items: ContentDatabaseItem[];
  now: string;
  existingBuilderRows?: Map<string, ExistingBuilderSourceRowIdentity>;
  builderEntriesByDocumentId?: Map<string, BuilderCmsSourceEntry> | undefined;
}) {
  return args.items.map((item, index) => {
    const builderEntry = args.builderEntriesByDocumentId?.get(item.document.id);
    const existingBuilderRow = args.existingBuilderRows?.get(item.document.id);
    const builderIdentity =
      args.sourceType === "builder-cms"
        ? builderCmsSourceRowIdentity({
            item,
            sourceTable: args.sourceTable,
            now: args.now,
            existing: existingBuilderRow,
            entry: builderEntry,
          })
        : null;
    const sourceQualifiedId = builderIdentity
      ? builderIdentity.sourceQualifiedId
      : `${args.sourceType}://${args.sourceTable}/${item.document.id}`;
    return {
      id: builderIdentity
        ? stableBuilderImportId("builder-row", [
            args.sourceId,
            sourceQualifiedId,
            item.document.id,
          ])
        : crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      databaseItemId: item.id,
      documentId: item.document.id,
      sourceRowId: builderIdentity
        ? builderIdentity.sourceRowId
        : `${args.sourceType}-${item.document.id}`,
      sourceQualifiedId,
      sourceDisplayKey:
        builderIdentity?.sourceDisplayKey ??
        item.document.title?.trim() ??
        `${args.sourceType}-${index + 1}`,
      sourceValuesJson: JSON.stringify(
        sourceValuesForSeededSourceRow({
          sourceType: args.sourceType,
          item,
          sourceTable: args.sourceTable,
          now: args.now,
          builderEntry,
          existingSourceValuesJson: existingBuilderRow?.sourceValuesJson,
          existingLastSourceUpdatedAt: existingBuilderRow?.lastSourceUpdatedAt,
        }),
      ),
      provenance:
        args.sourceType === "builder-cms"
          ? builderEntry
            ? "Builder CMS read adapter"
            : (existingBuilderRow?.provenance ??
              BUILDER_CMS_FIXTURE_ROW_PROVENANCE)
          : "mock source row",
      syncState: "linked",
      freshness: "fresh",
      lastSyncedAt: args.now,
      lastSourceUpdatedAt: builderIdentity?.lastSourceUpdatedAt ?? args.now,
      createdAt: args.now,
      updatedAt: args.now,
    };
  });
}

async function insertMockSourceRows(
  db: any,
  rows: ReturnType<typeof mockSourceRowsForSeed>,
  now: string,
) {
  if (rows.length === 0) return;
  if (rows.some((row) => !row.sourceId)) {
    throw new Error("Source row writes require a source ID.");
  }
  await db
    .insert(schema.contentDatabaseSourceRows)
    .values(rows)
    .onConflictDoNothing();

  const fixtureItemIds = rows
    .filter((row) => row.provenance === BUILDER_CMS_FIXTURE_ROW_PROVENANCE)
    .map((row) => row.databaseItemId);
  for (const idChunk of chunks(fixtureItemIds, idChunkSize())) {
    await db
      .update(schema.contentDatabaseItems)
      .set({
        bodyHydrationStatus: "unavailable",
        bodyHydrationAttemptedAt: now,
        bodyHydrationError: null,
        bodyHydrationVersion: null,
        updatedAt: now,
      })
      .where(inArray(schema.contentDatabaseItems.id, idChunk));
  }
}

export async function replaceMockSourceRows(args: {
  sourceId: string;
  ownerEmail: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  items: ContentDatabaseItem[];
  now: string;
  existingBuilderRows?: Map<string, ExistingBuilderSourceRowIdentity>;
  builderEntriesByDocumentId?: Map<string, BuilderCmsSourceEntry>;
  documentIds?: string[];
  linkedPagesOnly?: boolean;
  /** Writes the refreshed values into the source's mapped properties. */
  materializeFields?: boolean;
}) {
  const db = getDb();
  const [sourceAtStart = null] = await db
    .select({ databaseId: schema.contentDatabaseSources.databaseId })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.id, args.sourceId));
  if (!sourceAtStart) failSourceDisconnected();
  if (args.sourceType === "builder-cms") {
    await ensureBuilderStatusProperty({
      sourceId: args.sourceId,
      now: args.now,
    });
  }
  const lockRows = mockSourceRowsForSeed(args);
  const disconnected = await db.transaction(async (tx) => {
    // Before the memberships. Binding and unbinding a field take it, so the
    // mappings read below stay current until the refresh commits, and
    // disconnecting takes it, so rows read from Builder before a disconnect
    // aren't put back after it.
    await lockContentDatabaseMutation(tx, sourceAtStart.databaseId);
    const [source = null] = await tx
      .select({ databaseId: schema.contentDatabaseSources.databaseId })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId));
    if (!source) {
      // The status column made above can postdate the disconnect's cleanup.
      if (args.sourceType === "builder-cms") {
        await removeBuilderStatusPropertyWithoutSource(tx, {
          databaseId: sourceAtStart.databaseId,
          now: args.now,
        });
      }
      return true;
    }
    const scope = args.documentIds?.length
      ? and(
          eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
          inArray(
            schema.contentDatabaseSourceRows.documentId,
            args.documentIds,
          ),
        )
      : eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId);
    const oldRows = await tx
      .select({
        databaseItemId: schema.contentDatabaseSourceRows.databaseItemId,
      })
      .from(schema.contentDatabaseSourceRows)
      .where(scope);
    await lockDatabaseMemberships(tx, [
      ...oldRows.map((row) => row.databaseItemId).filter(Boolean),
      ...lockRows.map((row) => row.databaseItemId),
    ]);
    // The caller read these rows before this lock, so a save or staged status
    // change that landed since is only in the locked rows; build on those.
    const existingBuilderRows = args.existingBuilderRows
      ? await lockedExistingBuilderRows(tx, scope, args.existingBuilderRows)
      : null;
    const builderEntriesByDocumentId = entriesUnlessRowTookAnother({
      entriesByDocumentId: args.builderEntriesByDocumentId,
      rowsBeforeLock: args.existingBuilderRows,
      lockedRows: existingBuilderRows,
    });
    const items =
      existingBuilderRows && args.linkedPagesOnly
        ? args.items.filter(
            (item) =>
              builderEntriesByDocumentId?.has(item.document.id) ||
              existingBuilderRows.has(item.document.id),
          )
        : args.items;
    const rows = existingBuilderRows
      ? await refreshBuilderPageTitles(tx, {
          rows: mockSourceRowsForSeed({
            ...args,
            items,
            existingBuilderRows,
            builderEntriesByDocumentId,
          }),
          previousRows: existingBuilderRows,
          now: args.now,
        })
      : lockRows;
    const replacedRows = await tx
      .delete(schema.contentDatabaseSourceRows)
      .where(
        args.linkedPagesOnly
          ? and(scope, sourceRowNotSyncedSince(args.now))
          : scope,
      )
      .returning({ documentId: schema.contentDatabaseSourceRows.documentId });
    if (args.linkedPagesOnly) {
      const readDocumentIds = new Set(
        args.items.map((item) => item.document.id),
      );
      const syncedSinceRows = await tx
        .select({
          id: schema.contentDatabaseSourceRows.id,
          documentId: schema.contentDatabaseSourceRows.documentId,
        })
        .from(schema.contentDatabaseSourceRows)
        .where(scope);
      for (const idChunk of chunks(
        syncedSinceRows
          .filter((row) => readDocumentIds.has(row.documentId))
          .map((row) => row.id),
        idChunkSize(),
      )) {
        replacedRows.push(
          ...(await tx
            .delete(schema.contentDatabaseSourceRows)
            .where(inArray(schema.contentDatabaseSourceRows.id, idChunk))
            .returning({
              documentId: schema.contentDatabaseSourceRows.documentId,
            })),
        );
      }
    }
    await insertMockSourceRows(tx, rows, args.now);
    await clearBuilderStatusValues(tx, {
      databaseId: source.databaseId,
      documentIds: replacedRows
        .map((row) => row.documentId)
        .filter((documentId): documentId is string => !!documentId),
    });
    if (args.sourceType === "builder-cms") {
      await writeBuilderStatusValues(tx, {
        sourceId: args.sourceId,
        rows: builderStatusRows(rows),
        now: args.now,
      });
    }
    if (args.materializeFields && rows.length > 0) {
      // Under the membership lock, so a property saved during the refresh's
      // Builder read is compared, not overwritten.
      await materializeLockedSourceFieldPropertyValues(tx, {
        database: { ownerEmail: args.ownerEmail },
        sourceId: args.sourceId,
        fields: await tx
          .select()
          .from(schema.contentDatabaseSourceFields)
          .where(
            eq(schema.contentDatabaseSourceFields.sourceId, args.sourceId),
          ),
        documentIds: rows.map((row) => row.documentId),
        now: args.now,
        previousSourceValuesByDocumentId: existingBuilderRows
          ? new Map(
              Array.from(existingBuilderRows.values(), (row) => [
                row.documentId,
                parseObject<Record<string, DocumentPropertyValue>>(
                  row.sourceValuesJson,
                ) ?? {},
              ]),
            )
          : undefined,
      });
    }
    return false;
  });
  if (disconnected) failSourceDisconnected();
}

function failSourceDisconnected(): never {
  fail("This source was disconnected while it refreshed.", {
    errorCode: "source_disconnected",
    statusCode: 409,
  });
}

/**
 * Gives each refreshed page Builder's title unless Content edited it. An
 * edited title stays, and its row records the title when Builder changed it
 * too, as a refresh does for a field.
 */
async function refreshBuilderPageTitles(
  tx: ReturnType<typeof getDb>,
  args: {
    rows: ReturnType<typeof mockSourceRowsForSeed>;
    previousRows: Map<string, ExistingBuilderSourceRowIdentity>;
    now: string;
  },
) {
  const refreshed = args.rows.filter((row) =>
    args.previousRows.has(row.documentId),
  );
  if (refreshed.length === 0) return args.rows;
  // Pages after memberships, as saves take them.
  await lockDocumentRows(
    tx as ReturnType<typeof getDb>,
    refreshed.map((row) => row.documentId),
  );
  const localTitleById = new Map<string, string>();
  for (const idChunk of chunks(
    refreshed.map((row) => row.documentId),
    idChunkSize(),
  )) {
    // guard:allow-unscoped — reads the titles of the source's own pages, which this refresh locked with their rows.
    const documents = await tx
      .select({ id: schema.documents.id, title: schema.documents.title })
      .from(schema.documents)
      .where(inArray(schema.documents.id, idChunk));
    for (const document of documents) {
      localTitleById.set(document.id, document.title.trim());
    }
  }
  const rows: typeof args.rows = [];
  const titleUpdates: Array<{ id: string; value: string }> = [];
  for (const row of args.rows) {
    const previous = args.previousRows.get(row.documentId);
    const localTitle = localTitleById.get(row.documentId);
    if (!previous || localTitle === undefined) {
      rows.push(row);
      continue;
    }
    const previousValues =
      parseObject<Record<string, DocumentPropertyValue>>(
        previous.sourceValuesJson,
      ) ?? {};
    const sourceValues =
      parseObject<Record<string, DocumentPropertyValue>>(
        row.sourceValuesJson,
      ) ?? {};
    const read = builderPageTitleRead({
      localTitle,
      previousValues,
      previousDisplayKey: previous.sourceDisplayKey,
      sourceValues,
      displayKey: row.sourceDisplayKey,
    });
    if (read.title) {
      titleUpdates.push({ id: row.documentId, value: read.title });
    }
    const nextSourceValues = withBuilderCmsEditConflicts(sourceValues, {
      ownedKeys: [BUILDER_CMS_TITLE_CONFLICT_KEY],
      conflictedKeys: read.conflicted ? [BUILDER_CMS_TITLE_CONFLICT_KEY] : [],
    });
    rows.push(
      stableValueString(nextSourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY]) ===
        stableValueString(sourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY])
        ? row
        : { ...row, sourceValuesJson: JSON.stringify(nextSourceValues) },
    );
  }
  await writeDocumentTitles(tx, titleUpdates, args.now);
  return rows;
}

function sourceRowNotSyncedSince(time: string) {
  return or(
    isNull(schema.contentDatabaseSourceRows.lastSyncedAt),
    lte(schema.contentDatabaseSourceRows.lastSyncedAt, time),
  );
}

function entriesUnlessRowTookAnother(args: {
  entriesByDocumentId: Map<string, BuilderCmsSourceEntry> | undefined;
  rowsBeforeLock: Map<string, ExistingBuilderSourceRowIdentity> | undefined;
  lockedRows: Map<string, ExistingBuilderSourceRowIdentity> | null;
}) {
  const { entriesByDocumentId, rowsBeforeLock, lockedRows } = args;
  if (!entriesByDocumentId || !lockedRows) return entriesByDocumentId;
  return new Map(
    Array.from(entriesByDocumentId).filter(([documentId, entry]) => {
      const row = lockedRows.get(documentId);
      return (
        !row ||
        row.sourceRowId === entry.id ||
        row.sourceRowId === rowsBeforeLock?.get(documentId)?.sourceRowId ||
        builderCmsSourceRowIdentityState({ row }).isSyntheticFixture
      );
    }),
  );
}

async function lockedExistingBuilderRows(
  tx: Pick<ReturnType<typeof getDb>, "select">,
  scope: SQL | undefined,
  readBeforeLock: Map<string, ExistingBuilderSourceRowIdentity>,
) {
  const locked = await tx
    .select({
      documentId: schema.contentDatabaseSourceRows.documentId,
      sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
      sourceQualifiedId: schema.contentDatabaseSourceRows.sourceQualifiedId,
      sourceDisplayKey: schema.contentDatabaseSourceRows.sourceDisplayKey,
      provenance: schema.contentDatabaseSourceRows.provenance,
      lastSourceUpdatedAt: schema.contentDatabaseSourceRows.lastSourceUpdatedAt,
      sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(scope);
  const next = new Map(readBeforeLock);
  for (const row of locked as ExistingBuilderSourceRowIdentity[]) {
    next.set(row.documentId, row);
  }
  return next;
}

export function sourceValuesForSeededSourceRow(args: {
  sourceType: ContentDatabaseSourceType;
  item: ContentDatabaseItem;
  sourceTable: string;
  now: string;
  builderEntry?: BuilderCmsSourceEntry | null;
  existingSourceValuesJson?: string | null;
  existingLastSourceUpdatedAt?: string | null;
}): Record<string, DocumentPropertyValue> {
  const existingSourceValues = parseObject<
    Record<string, DocumentPropertyValue>
  >(args.existingSourceValuesJson);
  if (args.builderEntry?.sourceValues) {
    const values = {
      ...builderSourceValuesWithPreservedBodyBaseline({
        incoming: args.builderEntry.sourceValues,
        existing: existingSourceValues,
        existingLastSourceUpdatedAt: args.existingLastSourceUpdatedAt,
      }),
      ...builderCmsReferenceIdSourceValues(args.builderEntry.rawEntry?.data),
    };
    return builderSourceValuesKeepingUnpublishedChanges({
      incoming: values,
      existing: existingSourceValues,
      builderValues: args.builderEntry.sourceValues,
      builderRawEntry: args.builderEntry.rawEntry,
    });
  }
  if (existingSourceValues) return existingSourceValues;
  if (args.sourceType !== "builder-cms") return {};
  return buildBuilderCmsFixtureEntry({
    item: args.item,
    sourceTable: args.sourceTable,
    now: args.now,
  }).sourceValues;
}

function builderSourceValuesWithPreservedBodyBaseline(args: {
  incoming: Record<string, DocumentPropertyValue>;
  existing?: Record<string, DocumentPropertyValue> | null;
  existingLastSourceUpdatedAt?: string | null | undefined;
}) {
  const existing = args.existing;
  if (!existing) return args.incoming;
  const incomingContent = stringSourceValue(
    args.incoming,
    BUILDER_CMS_BODY_CONTENT_KEY,
  );
  const existingContent = stringSourceValue(
    existing,
    BUILDER_CMS_BODY_CONTENT_KEY,
  );
  const incomingHash = stringSourceValue(
    args.incoming,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  const existingHash = stringSourceValue(
    existing,
    BUILDER_CMS_BODY_BLOCKS_HASH_KEY,
  );
  const incomingLastUpdated =
    stringSourceValue(args.incoming, "lastUpdated") ?? null;
  const existingLastUpdated =
    stringSourceValue(existing, BUILDER_CMS_BODY_LAST_UPDATED_KEY) ??
    stringSourceValue(existing, "lastUpdated") ??
    args.existingLastSourceUpdatedAt ??
    null;
  const incomingEpoch = builderTimestampEpoch(incomingLastUpdated);
  const existingEpoch = builderTimestampEpoch(existingLastUpdated);
  const sameRemoteVersion =
    incomingEpoch !== null &&
    existingEpoch !== null &&
    incomingEpoch === existingEpoch;
  const next = { ...args.incoming };
  // A read without the body keeps the stored one; an empty body replaces it.
  const preserveExistingBody =
    !builderCmsBodyKnownEmpty(args.incoming) &&
    !incomingContent?.trim() &&
    !!existingContent?.trim() &&
    (sameRemoteVersion ||
      !(incomingHash && existingHash && incomingHash !== existingHash));
  if (preserveExistingBody) {
    for (const key of BUILDER_CMS_BODY_BASELINE_KEYS) {
      if (existing[key] !== undefined) {
        next[key] = existing[key];
      }
    }
    if (
      next[BUILDER_CMS_BODY_LAST_UPDATED_KEY] === undefined &&
      args.existingLastSourceUpdatedAt
    ) {
      next[BUILDER_CMS_BODY_LAST_UPDATED_KEY] =
        args.existingLastSourceUpdatedAt;
    }
  }
  if (
    builderCmsBodyKnownEmpty(existing) &&
    !incomingHash &&
    !(BUILDER_CMS_BODY_BLOCK_COUNT_KEY in next)
  ) {
    next[BUILDER_CMS_BODY_BLOCK_COUNT_KEY] = 0;
  }
  const referenceIdPrefix = "__agent_native_builder_reference_id:";
  for (const [key, value] of Object.entries(existing)) {
    if (!key.startsWith(referenceIdPrefix)) continue;
    const sourceFieldKey = key.slice(referenceIdPrefix.length);
    if (
      stableValueString(existing[sourceFieldKey]) ===
      stableValueString(args.incoming[sourceFieldKey])
    ) {
      next[key] = value;
    }
  }
  if (next[BUILDER_CMS_BODY_LAST_UPDATED_KEY] === undefined) {
    const existingBaselineLastUpdated =
      existing[BUILDER_CMS_BODY_LAST_UPDATED_KEY] ?? existing.lastUpdated;
    if (existingBaselineLastUpdated !== undefined) {
      next[BUILDER_CMS_BODY_LAST_UPDATED_KEY] = existingBaselineLastUpdated;
    }
  }
  return next;
}

export async function materializeSourceFieldPropertyValues(args: {
  database: ContentDatabaseRow;
  sourceId: string;
  fields: ContentDatabaseSourceFieldRowDb[];
  documentIds?: string[];
  now: string;
}) {
  const boundFields = args.fields.filter((field) => field.propertyId);
  if (boundFields.length === 0) return;
  const db = getDb();
  // The scan runs without the lock, so reading every source row of a full
  // refresh holds up no other writer. It only finds the pages to look at.
  const candidates = await sourceFieldValueWrites(
    db,
    args,
    boundFields,
    args.documentIds && args.documentIds.length > 0 ? args.documentIds : null,
  );
  if (candidates.values.length === 0) return;

  // Only the write takes the collection's mutation lock, like every other
  // value write. Under it, the writes for those pages are worked out again
  // from their bindings, source rows, definitions and values as they are now,
  // so a refresh, unbinding or guarded write that landed since the scan isn't
  // overwritten with what it replaced.
  await db.transaction(async (transaction) => {
    const tx = transaction as unknown as ReturnType<typeof getDb>;
    await lockContentDatabaseMutation(tx, args.database.id);
    const stillBound = (
      await tx
        .select()
        .from(schema.contentDatabaseSourceFields)
        .where(
          and(
            eq(schema.contentDatabaseSourceFields.sourceId, args.sourceId),
            inArray(
              schema.contentDatabaseSourceFields.id,
              boundFields.map((field) => field.id),
            ),
          ),
        )
    ).filter((field) => field.propertyId);
    if (stillBound.length === 0) return;
    const { values } = await sourceFieldValueWrites(
      tx,
      args,
      stillBound,
      Array.from(new Set(candidates.values.map((write) => write.documentId))),
    );
    await upsertSourcePropertyValues(tx, values);
  });
}

/**
 * Writes these pages' source row values into the collection's properties.
 * Call it in a transaction that holds the collections' locks
 * (`lockSourceCollections`) and the rows' membership locks, after their
 * source rows are written. A refresh passes the values its rows held before
 * it: a property that no longer matches them is Content's unsaved edit, so it
 * stays, and the row records the field when Builder changed it too.
 */
async function materializeLockedSourceFieldPropertyValues(
  tx: ReturnType<typeof getDb>,
  args: {
    database: Pick<ContentDatabaseRow, "ownerEmail">;
    sourceId: string;
    fields: ContentDatabaseSourceFieldRowDb[];
    documentIds: string[];
    now: string;
    previousSourceValuesByDocumentId?:
      | Map<string, Record<string, DocumentPropertyValue>>
      | undefined;
  },
) {
  const boundFields = args.fields.filter((field) => field.propertyId);
  if (boundFields.length === 0 || args.documentIds.length === 0) return;
  const { values, editConflicts } = await sourceFieldValueWrites(
    tx,
    args,
    boundFields,
    args.documentIds,
  );
  await writeSourceValuesJson(tx, editConflicts, args.now);
  await upsertSourcePropertyValues(tx, values);
}

/**
 * The value writes that would make these pages' bound fields hold what the
 * source says, for every page the source has when documentIds is null. When
 * two source rows name the same page, the later one wins. A value already
 * stored keeps its id, so the write updates it in place. With a page's
 * previous source values, a field edited in Content gets no write, and
 * `editConflicts` holds each row whose recorded edit conflicts change.
 */
async function sourceFieldValueWrites(
  db: ReturnType<typeof getDb>,
  args: {
    database: Pick<ContentDatabaseRow, "ownerEmail">;
    sourceId: string;
    now: string;
    previousSourceValuesByDocumentId?:
      | Map<string, Record<string, DocumentPropertyValue>>
      | undefined;
  },
  boundFields: ContentDatabaseSourceFieldRowDb[],
  documentIds: string[] | null,
): Promise<{
  values: (typeof schema.documentPropertyValues.$inferInsert)[];
  editConflicts: Array<{ id: string; value: string }>;
}> {
  const propertyIds = Array.from(
    new Set(boundFields.map((field) => field.propertyId!)),
  );
  const definitions = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(inArray(schema.documentPropertyDefinitions.id, propertyIds));
  const definitionById = new Map(
    definitions.map((definition) => [definition.id, definition]),
  );
  const sourceRows = schema.contentDatabaseSourceRows;
  const scopedRows: Array<{
    id: string;
    documentId: string;
    sourceValuesJson: string;
  }> = [];
  // Each page's rows fall in one chunk, so a later row still wins.
  for (const idChunk of documentIds
    ? chunks(documentIds, idChunkSize())
    : [null]) {
    scopedRows.push(
      ...(await db
        .select({
          id: sourceRows.id,
          documentId: sourceRows.documentId,
          sourceValuesJson: sourceRows.sourceValuesJson,
        })
        .from(sourceRows)
        .where(
          and(
            eq(sourceRows.sourceId, args.sourceId),
            idChunk ? inArray(sourceRows.documentId, idChunk) : undefined,
          ),
        )
        .orderBy(
          asc(sourceRows.updatedAt),
          asc(sourceRows.createdAt),
          asc(sourceRows.id),
        )),
    );
  }
  if (scopedRows.length === 0) return { values: [], editConflicts: [] };

  const stored = await readStoredSourceFieldValues(
    db,
    propertyIds,
    documentIds,
  );
  const desired = new Map<
    string,
    { documentId: string; propertyId: string; valueJson: string }
  >();
  const boundSourceFieldKeys = new Set(
    boundFields.map((field) => field.sourceFieldKey),
  );
  const editConflicts: Array<{ id: string; value: string }> = [];
  for (const row of scopedRows) {
    const sourceValues = parseObject<Record<string, DocumentPropertyValue>>(
      row.sourceValuesJson,
    );
    // Left for the review to flag rather than rewritten from nothing.
    if (!sourceValues) continue;
    const previousSourceValues = args.previousSourceValuesByDocumentId?.get(
      row.documentId,
    );
    const previousConflicts = previousSourceValues
      ? readBuilderCmsEditConflicts(previousSourceValues)
      : null;
    const conflicts = new Set<string>();
    for (const field of boundFields) {
      const propertyId = field.propertyId!;
      const definition = definitionById.get(propertyId);
      if (!definition) continue;
      const type = definition.type as DocumentProperty["definition"]["type"];
      const options = parsePropertyOptions(definition.optionsJson);
      const key = `${row.documentId}\0${propertyId}`;
      const existing = stored.get(key);
      if (previousSourceValues && existing) {
        const localValue = parsePropertyValue(existing.valueJson);
        const previousValue = builderSourceFieldComparisonValue(
          field,
          previousSourceValues,
          localValue,
        );
        const editedInContent =
          existing.valueJson !==
            serializePropertyValue(
              normalizePropertyValueWithOptions(
                type,
                previousSourceValues[field.sourceFieldKey],
                options,
              ),
            ) &&
          !sameMappedSourceFieldValue(localValue, previousValue, type, options);
        if (editedInContent) {
          const nextValue = builderSourceFieldComparisonValue(
            field,
            sourceValues,
            localValue,
          );
          const flaggedBefore =
            previousConflicts?.state === "invalid" ||
            (previousConflicts?.state === "recorded" &&
              previousConflicts.sourceFieldKeys.includes(field.sourceFieldKey));
          if (
            !sameMappedSourceFieldValue(localValue, nextValue, type, options) &&
            (flaggedBefore ||
              !sameMappedSourceFieldValue(
                previousValue,
                nextValue,
                type,
                options,
              ))
          ) {
            conflicts.add(field.sourceFieldKey);
          }
          desired.delete(key);
          continue;
        }
      }
      const normalized = normalizePropertyValueWithOptions(
        type,
        sourceValues[field.sourceFieldKey],
        options,
      );
      if (normalized === null) continue;
      desired.set(key, {
        documentId: row.documentId,
        propertyId,
        valueJson: serializePropertyValue(normalized),
      });
    }
    if (!previousSourceValues) continue;
    const nextSourceValues = withBuilderCmsEditConflicts(sourceValues, {
      ownedKeys: boundSourceFieldKeys,
      conflictedKeys: conflicts,
    });
    if (
      stableValueString(nextSourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY]) !==
      stableValueString(sourceValues[BUILDER_CMS_EDIT_CONFLICTS_KEY])
    ) {
      editConflicts.push({
        id: row.id,
        value: JSON.stringify(nextSourceValues),
      });
    }
  }
  const values: (typeof schema.documentPropertyValues.$inferInsert)[] = [];
  for (const [key, want] of desired) {
    const current = stored.get(key);
    if (current?.valueJson === want.valueJson) continue;
    values.push({
      id: current?.id ?? nanoid(),
      ownerEmail: current?.ownerEmail ?? args.database.ownerEmail,
      documentId: want.documentId,
      propertyId: want.propertyId,
      valueJson: want.valueJson,
      createdAt: current?.createdAt ?? args.now,
      updatedAt: args.now,
    });
  }
  return { values, editConflicts };
}

type StoredSourceFieldValue = Pick<
  typeof schema.documentPropertyValues.$inferSelect,
  "id" | "ownerEmail" | "valueJson" | "createdAt"
>;

/** Stored values of these properties, keyed by page and property. */
async function readStoredSourceFieldValues(
  db: ReturnType<typeof getDb>,
  propertyIds: string[],
  documentIds: string[] | null,
): Promise<Map<string, StoredSourceFieldValue>> {
  const values = schema.documentPropertyValues;
  const columns = {
    id: values.id,
    ownerEmail: values.ownerEmail,
    documentId: values.documentId,
    propertyId: values.propertyId,
    valueJson: values.valueJson,
    createdAt: values.createdAt,
  };
  const rows: Array<
    StoredSourceFieldValue & { documentId: string; propertyId: string }
  > = [];
  const chunkSize = documentIds
    ? bulkChunkSizeForColumnCount(2)
    : idChunkSize();
  for (const propertyIdChunk of chunks(propertyIds, chunkSize)) {
    if (!documentIds) {
      rows.push(
        ...(await db
          .select(columns)
          .from(values)
          .where(inArray(values.propertyId, propertyIdChunk))),
      );
      continue;
    }
    for (const documentIdChunk of chunks(documentIds, chunkSize)) {
      rows.push(
        ...(await db
          .select(columns)
          .from(values)
          .where(
            and(
              inArray(values.propertyId, propertyIdChunk),
              inArray(values.documentId, documentIdChunk),
            ),
          )),
      );
    }
  }
  return new Map(
    rows.map((row) => [`${row.documentId}\0${row.propertyId}`, row]),
  );
}

/**
 * Writes source-managed values in chunked upserts. Pass each existing value's
 * own id, so a value already stored is updated in place.
 */
async function upsertSourcePropertyValues(
  tx: ReturnType<typeof getDb>,
  upserts: (typeof schema.documentPropertyValues.$inferInsert)[],
) {
  for (const chunk of chunks(upserts, bulkChunkSizeForColumnCount(7))) {
    if (chunk.length === 0) continue;
    await tx
      .insert(schema.documentPropertyValues)
      .values(chunk)
      .onConflictDoUpdate({
        target: schema.documentPropertyValues.id,
        set: {
          valueJson: sql`excluded.value_json`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }
}

function openChangeSetKey(row: ContentDatabaseSourceChangeSetRowDb) {
  const fields = parseArray<ContentDatabaseSourceFieldChange>(
    row.fieldChangesJson,
  )
    .map((field) => field.propertyId)
    .sort((a, b) => (a ?? "").localeCompare(b ?? ""))
    .join(",");
  const hasBodyChange = parseObject<ContentDatabaseSourceBodyChange>(
    row.bodyChangeJson,
  )
    ? "body"
    : "no-body";
  return [
    row.documentId ?? row.databaseItemId ?? "database",
    normalizeChangeDirection(row.direction),
    normalizeChangeKind(row.kind),
    normalizePushMode(row.pushMode) ?? "no-push-mode",
    fields || "no-fields",
    hasBodyChange,
  ].join("|");
}

export function sourceChangeSetSummary(args: {
  itemTitle: string | null | undefined;
  fieldChanges: ContentDatabaseSourceFieldChange[];
  bodyChange: ContentDatabaseSourceBodyChange | null;
}) {
  const title = args.itemTitle?.trim() || "Untitled";
  if (args.bodyChange) {
    return `Review mock source body changes for "${title}".`;
  }
  const fieldNames = args.fieldChanges
    .map((field) => field.propertyName)
    .filter(Boolean)
    .join(", ");
  return `Review mock source field change for "${title}"${
    fieldNames ? ` (${fieldNames})` : ""
  }.`;
}

export function sourceChangeSetKey(args: {
  documentId: string | null;
  databaseItemId: string | null;
  kind: ContentDatabaseSourceChangeKind;
  direction?: ContentDatabaseSourceChangeDirection;
  pushMode?: ContentDatabaseSourcePushMode | null;
  fieldChanges: ContentDatabaseSourceFieldChange[];
  bodyChange: ContentDatabaseSourceBodyChange | null;
}) {
  const fields = args.fieldChanges
    .map((field) => field.propertyId)
    .sort((a, b) => (a ?? "").localeCompare(b ?? ""))
    .join(",");
  return [
    args.documentId ?? args.databaseItemId ?? "database",
    args.direction ?? "incoming",
    args.kind,
    args.pushMode ?? "no-push-mode",
    fields || "no-fields",
    args.bodyChange ? "body" : "no-body",
  ].join("|");
}

export async function findOpenSourceChangeSet(args: {
  sourceId: string;
  key: string;
  states?: ContentDatabaseSourceChangeState[];
}) {
  const states = args.states ?? ["proposed"];
  const rows = await getDb()
    .select()
    .from(schema.contentDatabaseSourceChangeSets)
    .where(
      and(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, args.sourceId),
        inArray(schema.contentDatabaseSourceChangeSets.state, states),
      ),
    )
    .orderBy(asc(schema.contentDatabaseSourceChangeSets.createdAt));
  return rows.find((row) => openChangeSetKey(row) === args.key) ?? null;
}

type SourceChangeSetDeletion = {
  sourceId: string;
  changeSetIds?: string[];
};

async function deleteSourceChangeSetRecords(args: SourceChangeSetDeletion) {
  if (args.changeSetIds && args.changeSetIds.length === 0) return;
  await getDb().transaction((tx) =>
    deleteSourceChangeSetRecordsInTransaction(
      tx as unknown as ReturnType<typeof getDb>,
      args,
    ),
  );
}

async function deleteSourceChangeSetRecordsInTransaction(
  tx: ReturnType<typeof getDb>,
  args: SourceChangeSetDeletion,
) {
  const executionWhere = args.changeSetIds
    ? and(
        eq(schema.contentDatabaseSourceExecutions.sourceId, args.sourceId),
        inArray(
          schema.contentDatabaseSourceExecutions.changeSetId,
          args.changeSetIds,
        ),
      )
    : eq(schema.contentDatabaseSourceExecutions.sourceId, args.sourceId);
  const reviewWhere = args.changeSetIds
    ? and(
        eq(schema.contentDatabaseSourceChangeReviews.sourceId, args.sourceId),
        inArray(
          schema.contentDatabaseSourceChangeReviews.changeSetId,
          args.changeSetIds,
        ),
      )
    : eq(schema.contentDatabaseSourceChangeReviews.sourceId, args.sourceId);
  const changeSetWhere = args.changeSetIds
    ? and(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, args.sourceId),
        inArray(schema.contentDatabaseSourceChangeSets.id, args.changeSetIds),
      )
    : eq(schema.contentDatabaseSourceChangeSets.sourceId, args.sourceId);

  const source = firstRow(
    await tx
      .select({ databaseId: schema.contentDatabaseSources.databaseId })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId)),
  );
  if (!source) return;
  await lockContentDatabaseMutation(tx, source.databaseId);
  await assertNoActiveBuilderSourceExecutions(
    tx,
    [args.sourceId],
    args.changeSetIds,
  );
  const deletedExecutions = await tx
    .delete(schema.contentDatabaseSourceExecutions)
    .where(executionWhere)
    .returning({
      ownerEmail: schema.contentDatabaseSourceExecutions.ownerEmail,
      sourceId: schema.contentDatabaseSourceExecutions.sourceId,
      payloadJson: schema.contentDatabaseSourceExecutions.payloadJson,
    });
  for (const row of deletedExecutions) {
    const reference = builderExecutionPayloadReference(row.payloadJson);
    if (
      reference &&
      isBuilderPrivatePayloadBoundToSource(
        reference,
        row.ownerEmail,
        row.sourceId,
      )
    ) {
      await enqueueBuilderPrivatePayloadCleanup(tx, reference);
    }
  }
  await tx.delete(schema.contentDatabaseSourceChangeReviews).where(reviewWhere);
  await tx.delete(schema.contentDatabaseSourceChangeSets).where(changeSetWhere);
}

async function pruneDuplicateOpenSourceChangeSets(sourceId: string) {
  const rows = await getDb()
    .select()
    .from(schema.contentDatabaseSourceChangeSets)
    .where(
      and(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, sourceId),
        eq(schema.contentDatabaseSourceChangeSets.state, "proposed"),
      ),
    )
    .orderBy(asc(schema.contentDatabaseSourceChangeSets.createdAt));
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  for (const row of rows) {
    const key = openChangeSetKey(row);
    if (seen.has(key)) duplicateIds.push(row.id);
    else seen.add(key);
  }
  if (duplicateIds.length === 0) return;
  await deleteSourceChangeSetRecords({
    sourceId,
    changeSetIds: duplicateIds,
  });
}

export async function resyncMockSourceSnapshot(args: {
  database: ContentDatabaseRow;
  source: ContentDatabaseSourceRowDb;
  now: string;
}) {
  if (
    args.source.sourceTable === args.database.id &&
    sourceFederation(args.source)?.role === "primary"
  )
    return;
  const { properties, response } = await sourceSetupPayload(args.database.id);
  const db = getDb();

  await db
    .delete(schema.contentDatabaseSourceFields)
    .where(eq(schema.contentDatabaseSourceFields.sourceId, args.source.id));
  await db
    .delete(schema.contentDatabaseBodyHydrationQueue)
    .where(
      eq(schema.contentDatabaseBodyHydrationQueue.sourceId, args.source.id),
    );
  await seedMockSourceFields({
    sourceId: args.source.id,
    ownerEmail: args.database.ownerEmail,
    sourceType: normalizeSourceType(args.source.sourceType),
    properties,
    now: args.now,
  });
  await replaceMockSourceRows({
    sourceId: args.source.id,
    ownerEmail: args.database.ownerEmail,
    sourceType: normalizeSourceType(args.source.sourceType),
    sourceTable: args.source.sourceTable,
    items: response.items,
    now: args.now,
  });

  const currentDocumentIds = new Set(
    response.items.map((item) => item.document.id),
  );
  const currentItemByDocumentId = new Map(
    response.items.map((item) => [item.document.id, item]),
  );
  const proposedChangeSets = await db
    .select()
    .from(schema.contentDatabaseSourceChangeSets)
    .where(
      and(
        eq(schema.contentDatabaseSourceChangeSets.sourceId, args.source.id),
        eq(schema.contentDatabaseSourceChangeSets.state, "proposed"),
      ),
    );
  const orphanIds = proposedChangeSets
    .filter((row) => row.documentId && !currentDocumentIds.has(row.documentId))
    .map((row) => row.id);
  if (orphanIds.length > 0) {
    await deleteSourceChangeSetRecords({
      sourceId: args.source.id,
      changeSetIds: orphanIds,
    });
  }

  for (const row of proposedChangeSets) {
    if (orphanIds.includes(row.id)) continue;
    const item = row.documentId
      ? currentItemByDocumentId.get(row.documentId)
      : null;
    if (!item) continue;
    const summary = sourceChangeSetSummary({
      itemTitle: item.document.title,
      fieldChanges: parseArray<ContentDatabaseSourceFieldChange>(
        row.fieldChangesJson,
      ),
      bodyChange: parseObject<ContentDatabaseSourceBodyChange>(
        row.bodyChangeJson,
      ),
    });
    if (summary === row.summary) continue;
    await db
      .update(schema.contentDatabaseSourceChangeSets)
      .set({ summary })
      .where(eq(schema.contentDatabaseSourceChangeSets.id, row.id));
  }
  await pruneDuplicateOpenSourceChangeSets(args.source.id);

  await db
    .update(schema.contentDatabaseSources)
    .set({
      syncState: "idle",
      freshness: "fresh",
      capabilitiesJson: sourceCapabilitiesForType(
        normalizeSourceType(args.source.sourceType),
      ),
      metadataJson: serializeSourceMetadataRecord({
        sourceType: normalizeSourceType(args.source.sourceType),
        sourceTable: args.source.sourceTable,
        existingMetadataJson: args.source.metadataJson,
      }),
      lastRefreshedAt: args.now,
      lastSourceUpdatedAt: args.now,
      lastError: null,
      updatedAt: args.now,
    })
    .where(eq(schema.contentDatabaseSources.id, args.source.id));
}

export function mapBuilderCmsEntriesToLocalItems(args: {
  entries: BuilderCmsSourceEntry[];
  items: ContentDatabaseItem[];
  sourceTable: string;
  now: string;
  existingRows: ContentDatabaseSourceRecordRowDb[];
  importedEntriesByDocumentId?:
    | ReadonlyMap<string, BuilderCmsSourceEntry>
    | undefined;
}) {
  const entriesById = new Map(args.entries.map((entry) => [entry.id, entry]));
  const entriesByQualifiedId = new Map(
    args.entries.map((entry) => [
      builderCmsQualifiedId({
        sourceTable: args.sourceTable,
        entryId: entry.id,
      }),
      entry,
    ]),
  );
  const entriesByUrlPath = uniqueBuilderEntryLookup(
    args.entries,
    (entry) => entry.urlPath.trim().toLowerCase() || null,
  );
  const entriesByTitle = uniqueBuilderEntryLookup(
    args.entries,
    (entry) => entry.title.trim().toLowerCase() || null,
  );
  const existingRowsByDocumentId = new Map(
    args.existingRows.map((row) => [row.documentId, row]),
  );
  const entriesByDocumentId = new Map<string, BuilderCmsSourceEntry>(
    args.importedEntriesByDocumentId,
  );
  const heldEntryIds = new Set(
    Array.from(entriesByDocumentId.values(), (entry) => entry.id),
  );
  for (const row of args.existingRows) {
    if (builderCmsSourceRowIdentityState({ row }).isSyntheticFixture) continue;
    const held =
      entriesById.get(row.sourceRowId) ??
      entriesByQualifiedId.get(row.sourceQualifiedId);
    if (held) heldEntryIds.add(held.id);
  }
  const unheldEntry = (entry: BuilderCmsSourceEntry | undefined) =>
    entry && !heldEntryIds.has(entry.id) ? entry : undefined;
  const naturalKeyMatches: Array<{
    documentId: string;
    entry: BuilderCmsSourceEntry;
  }> = [];

  for (const item of args.items) {
    if (args.importedEntriesByDocumentId?.has(item.document.id)) continue;
    const existing = existingRowsByDocumentId.get(item.document.id);
    const fixtureEntry = buildBuilderCmsFixtureEntry({
      item,
      sourceTable: args.sourceTable,
      now: args.now,
    });
    const exactIdentityMatch = existing
      ? (entriesById.get(existing.sourceRowId) ??
        entriesByQualifiedId.get(existing.sourceQualifiedId))
      : null;
    const allowNaturalKeyFallback =
      !existing ||
      builderCmsSourceRowIdentityState({ row: existing }).isSyntheticFixture;
    if (exactIdentityMatch) {
      entriesByDocumentId.set(item.document.id, exactIdentityMatch);
      continue;
    }
    if (!allowNaturalKeyFallback) continue;
    const entry =
      unheldEntry(entriesByUrlPath.get(fixtureEntry.urlPath.toLowerCase())) ??
      unheldEntry(entriesByTitle.get(item.document.title.trim().toLowerCase()));
    if (entry) naturalKeyMatches.push({ documentId: item.document.id, entry });
  }

  const matchCountByEntryId = new Map<string, number>();
  for (const { entry } of naturalKeyMatches) {
    matchCountByEntryId.set(
      entry.id,
      (matchCountByEntryId.get(entry.id) ?? 0) + 1,
    );
  }
  for (const { documentId, entry } of naturalKeyMatches) {
    if (matchCountByEntryId.get(entry.id) === 1) {
      entriesByDocumentId.set(documentId, entry);
    }
  }

  return entriesByDocumentId;
}

function uniqueBuilderEntryLookup(
  entries: BuilderCmsSourceEntry[],
  keyForEntry: (entry: BuilderCmsSourceEntry) => string | null,
) {
  const unique = new Map<string, BuilderCmsSourceEntry>();
  const duplicates = new Set<string>();
  for (const entry of entries) {
    const key = keyForEntry(entry);
    if (!key || duplicates.has(key)) continue;
    if (unique.has(key)) {
      unique.delete(key);
      duplicates.add(key);
      continue;
    }
    unique.set(key, entry);
  }
  return unique;
}

export function builderCmsEntryAlreadyRepresented(args: {
  entry: BuilderCmsSourceEntry;
  sourceTable: string;
  existingSourceRows: (Pick<
    ContentDatabaseSourceRecordRowDb,
    "sourceQualifiedId"
  > &
    Partial<
      Pick<
        ContentDatabaseSourceRecordRowDb,
        "documentId" | "sourceRowId" | "provenance"
      >
    >)[];
}) {
  const sourceQualifiedId = builderCmsQualifiedId({
    sourceTable: args.sourceTable,
    entryId: args.entry.id,
  });
  return args.existingSourceRows.some((row) => {
    return (
      row.sourceQualifiedId === sourceQualifiedId ||
      row.sourceRowId === args.entry.id
    );
  });
}

export async function importBuilderCmsEntriesAsDatabaseItems(args: {
  database: ContentDatabaseRow;
  sourceId: string;
  entries: BuilderCmsSourceEntry[];
  now: string;
  sourceTable: string;
  existingSourceRows?: ContentDatabaseSourceRecordRowDb[];
  skipTitleDedup?: boolean;
  unmatchedDocumentIds?: ReadonlySet<string>;
  rowCreatedWebhooks?: boolean;
}): Promise<{
  imported: number;
  importedEntriesByDocumentId: Map<string, BuilderCmsSourceEntry>;
  importedItems: ContentDatabaseItem[];
}> {
  const importedEntriesByDocumentId = new Map<string, BuilderCmsSourceEntry>();
  if (args.entries.length === 0) {
    return { imported: 0, importedEntriesByDocumentId, importedItems: [] };
  }
  const db = getDb();
  const [databaseDocument] = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, args.database.documentId));
  if (!databaseDocument) throw new Error("Database page not found.");
  const currentItems = await db
    .select({
      item: schema.contentDatabaseItems,
      document: schema.documents,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseItems.documentId),
    )
    .where(eq(schema.contentDatabaseItems.databaseId, args.database.id));
  let resolvedDatabaseSpaceId =
    args.database.spaceId ?? databaseDocument.spaceId;
  if (
    args.database.spaceId &&
    databaseDocument.spaceId &&
    args.database.spaceId !== databaseDocument.spaceId
  ) {
    throw new Error(
      "Database page and database belong to different Content spaces.",
    );
  }
  if (!resolvedDatabaseSpaceId) {
    const provisioned = await provisionContentSpaces(
      db,
      args.database.ownerEmail,
    );
    const legacyOrgId = args.database.orgId ?? databaseDocument.orgId;
    resolvedDatabaseSpaceId = legacyOrgId
      ? organizationContentSpaceId(legacyOrgId)
      : provisioned.personalSpaceId;
  }
  const databaseSpaceId = resolvedDatabaseSpaceId;
  if (
    currentItems.some(
      (row) => row.document.spaceId && row.document.spaceId !== databaseSpaceId,
    )
  ) {
    throw new Error("Database contains a row from a different Content space.");
  }
  const legacyDocumentIds = [
    databaseDocument.id,
    ...currentItems
      .filter((row) => !row.document.spaceId)
      .map((row) => row.document.id),
  ];
  if (
    args.database.spaceId !== databaseSpaceId ||
    databaseDocument.spaceId !== databaseSpaceId ||
    legacyDocumentIds.length > 1
  ) {
    await db.transaction(async (tx) => {
      await tx
        .update(schema.contentDatabases)
        .set({ spaceId: databaseSpaceId, updatedAt: args.now })
        .where(eq(schema.contentDatabases.id, args.database.id));
      await tx
        .update(schema.documents)
        .set({ spaceId: databaseSpaceId, updatedAt: args.now })
        .where(inArray(schema.documents.id, legacyDocumentIds));
      await ensureDocumentsFilesMembership(
        tx,
        legacyDocumentIds,
        args.now,
        args.database.ownerEmail,
      );
    });
  }
  const representedDocumentIds = new Set(
    (args.existingSourceRows ?? [])
      .map((row) => row.documentId)
      .filter((documentId): documentId is string => Boolean(documentId)),
  );
  const existingUnlinkedTitles = new Set(
    currentItems
      .filter(
        (row) =>
          !representedDocumentIds.has(row.document.id) &&
          !args.unmatchedDocumentIds?.has(row.document.id),
      )
      .map((row) => row.document.title.trim().toLowerCase()),
  );
  const currentRowByDocumentId = new Map(
    currentItems.map((row) => [row.document.id, row]),
  );

  // Reads MAX(position) for both `documents` and `content_database_items`
  // then batch-inserts at MAX+1.. — serialize the whole read-through-write
  // span per scope so a concurrent import/add/move targeting the same parent
  // document or the same database can't read the same MAX (see
  // _position-utils.ts).
  return withPositionLock(
    documentsPositionScope(args.database.ownerEmail, args.database.documentId),
    () =>
      withPositionLock(
        databaseItemsPositionScope(args.database.id),
        async () => {
          const [maxDocPos] = await db
            .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
            .from(schema.documents)
            .where(
              and(
                eq(schema.documents.ownerEmail, args.database.ownerEmail),
                eq(schema.documents.parentId, args.database.documentId),
              ),
            );
          const [maxItemPos] = await db
            .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
            .from(schema.contentDatabaseItems)
            .where(
              eq(schema.contentDatabaseItems.databaseId, args.database.id),
            );

          const allocateDocumentPosition = createAppendPositionAllocator(
            maxDocPos?.max,
          );
          const allocateItemPosition = createAppendPositionAllocator(
            maxItemPos?.max,
          );
          const documentRows: (typeof schema.documents.$inferInsert)[] = [];
          const itemRows: (typeof schema.contentDatabaseItems.$inferInsert)[] =
            [];
          for (const entry of args.entries) {
            if (
              builderCmsEntryAlreadyRepresented({
                entry,
                sourceTable: args.sourceTable,
                existingSourceRows: args.existingSourceRows ?? [],
              })
            ) {
              continue;
            }

            const { documentId, itemId } = builderCmsImportIds({
              ownerEmail: args.database.ownerEmail,
              databaseId: args.database.id,
              sourceTable: args.sourceTable,
              entryId: entry.id,
            });
            const existingDeterministicRow =
              currentRowByDocumentId.get(documentId);
            if (existingDeterministicRow?.item.id === itemId) {
              importedEntriesByDocumentId.set(documentId, entry);
              continue;
            }

            const title = entry.title.trim() || entry.id;
            const titleKey = title.toLowerCase();
            if (!args.skipTitleDedup && existingUnlinkedTitles.has(titleKey)) {
              continue;
            }

            const documentPosition = allocateDocumentPosition();
            const documentRow = {
              id: documentId,
              spaceId: databaseSpaceId,
              ownerEmail: args.database.ownerEmail,
              orgId: args.database.orgId,
              parentId: args.database.documentId,
              title,
              content: "",
              icon: null,
              position: documentPosition,
              isFavorite: 0,
              hideFromSearch: databaseDocument?.hideFromSearch ?? 0,
              visibility: databaseDocument?.visibility ?? "private",
              createdAt: args.now,
              updatedAt: args.now,
            };
            const itemPosition = allocateItemPosition();
            documentRows.push(documentRow);
            itemRows.push({
              id: itemId,
              ownerEmail: args.database.ownerEmail,
              orgId: args.database.orgId,
              databaseId: args.database.id,
              documentId,
              position: itemPosition,
              bodyHydrationStatus: "pending",
              bodyHydrationError: null,
              createdAt: args.now,
              updatedAt: args.now,
            });
            importedEntriesByDocumentId.set(documentId, entry);
          }
          const candidateDocumentById = new Map(
            documentRows.map((document) => [document.id!, document]),
          );
          const sourceSeedItems: ContentDatabaseItem[] = [
            ...itemRows.map((item): ContentDatabaseItem => {
              const document = candidateDocumentById.get(item.documentId)!;
              return {
                id: item.id!,
                databaseId: args.database.id,
                document: {
                  id: document.id!,
                  parentId: document.parentId ?? null,
                  title: document.title ?? "Untitled",
                  content: "",
                  icon: document.icon ?? null,
                  position: document.position ?? 0,
                  isFavorite: false,
                  hideFromSearch: Boolean(document.hideFromSearch),
                  visibility: document.visibility ?? "private",
                  accessRole: "owner" as const,
                  canView: true,
                  canEdit: true,
                  canManage: true,
                  createdAt: document.createdAt!,
                  updatedAt: document.updatedAt!,
                },
                position: item.position ?? 0,
                properties: [],
                bodyHydration: {
                  status: "pending" as const,
                  attemptedAt: null,
                  error: null,
                  version: null,
                  reason: null,
                  providerStatus: null,
                  attemptCount: 0,
                  retryable: null,
                },
              };
            }),
            ...[...importedEntriesByDocumentId.keys()].flatMap(
              (documentId): ContentDatabaseItem[] => {
                if (candidateDocumentById.has(documentId)) return [];
                const row = currentRowByDocumentId.get(documentId);
                if (!row) return [];
                return [
                  {
                    id: row.item.id,
                    databaseId: args.database.id,
                    document: {
                      id: row.document.id,
                      parentId: row.document.parentId,
                      title: row.document.title,
                      content: "",
                      icon: row.document.icon,
                      position: row.document.position,
                      isFavorite: Boolean(row.document.isFavorite),
                      hideFromSearch: Boolean(row.document.hideFromSearch),
                      visibility: row.document.visibility,
                      accessRole: "owner" as const,
                      canView: true,
                      canEdit: true,
                      canManage: true,
                      createdAt: row.document.createdAt,
                      updatedAt: row.document.updatedAt,
                    },
                    position: row.item.position,
                    properties: [],
                    bodyHydration: {
                      status:
                        row.item.bodyHydrationStatus === "pending" ||
                        row.item.bodyHydrationStatus === "hydrating" ||
                        row.item.bodyHydrationStatus === "hydrated" ||
                        row.item.bodyHydrationStatus === "unavailable" ||
                        row.item.bodyHydrationStatus === "error"
                          ? row.item.bodyHydrationStatus
                          : "hydrated",
                      attemptedAt: row.item.bodyHydrationAttemptedAt,
                      error: row.item.bodyHydrationError,
                      version: row.item.bodyHydrationVersion,
                      reason:
                        (row.item
                          .bodyHydrationReason as ContentDatabaseBodyHydration["reason"]) ??
                        null,
                      providerStatus:
                        row.item.bodyHydrationProviderStatus ?? null,
                      attemptCount: row.item.bodyHydrationAttemptCount ?? 0,
                      retryable:
                        row.item.bodyHydrationRetryable === null
                          ? null
                          : row.item.bodyHydrationRetryable === 1,
                    },
                  },
                ];
              },
            ),
          ];
          if (!args.sourceId) {
            throw new Error("Builder imports require a source ID.");
          }
          const importedSourceRows = mockSourceRowsForSeed({
            sourceId: args.sourceId,
            ownerEmail: args.database.ownerEmail,
            sourceType: "builder-cms",
            sourceTable: args.sourceTable,
            items: sourceSeedItems,
            now: args.now,
            builderEntriesByDocumentId: importedEntriesByDocumentId,
          });
          const insertedItemIds = new Set<string>();
          let webhookEvents = 0;
          await db.transaction(async (tx) => {
            for (const chunk of chunks(
              documentRows,
              bulkChunkSizeForColumnCount(14),
            )) {
              await tx
                .insert(schema.documents)
                .values(chunk)
                .onConflictDoNothing();
            }
            for (const chunk of chunks(
              itemRows,
              bulkChunkSizeForColumnCount(10),
            )) {
              const insertedItems = await tx
                .insert(schema.contentDatabaseItems)
                .values(chunk)
                .onConflictDoNothing()
                .returning({ id: schema.contentDatabaseItems.id });
              for (const item of insertedItems) {
                insertedItemIds.add(item.id);
              }
            }
            await lockDatabaseMemberships(
              tx,
              importedSourceRows.map((row) => row.databaseItemId),
            );
            await insertMockSourceRows(tx, importedSourceRows, args.now);
            await ensureDocumentsFilesMembership(
              tx,
              documentRows.map((row) => row.id),
              args.now,
              args.database.ownerEmail,
            );
            if (args.rowCreatedWebhooks) {
              webhookEvents = await enqueueRowCreatedWebhooks(
                tx as unknown as ReturnType<typeof getDb>,
                itemRows.flatMap((item) =>
                  item.id && insertedItemIds.has(item.id)
                    ? [
                        {
                          database: args.database,
                          itemId: item.id,
                          documentId: item.documentId,
                        },
                      ]
                    : [],
                ),
                "sync",
              );
            }
          });
          sendQueuedContentWebhooks(webhookEvents);

          const importedItems: ContentDatabaseItem[] = itemRows
            .filter((item) => insertedItemIds.has(item.id!))
            .map((item) => {
              const document = candidateDocumentById.get(item.documentId)!;
              return {
                id: item.id!,
                databaseId: args.database.id,
                document: {
                  id: document.id!,
                  parentId: document.parentId ?? null,
                  title: document.title ?? "Untitled",
                  content: "",
                  icon: document.icon ?? null,
                  position: document.position ?? 0,
                  isFavorite: false,
                  hideFromSearch: Boolean(document.hideFromSearch),
                  visibility: document.visibility ?? "private",
                  accessRole: "owner",
                  canEdit: true,
                  canManage: true,
                  createdAt: document.createdAt!,
                  updatedAt: document.updatedAt!,
                },
                position: item.position ?? 0,
                properties: [],
                bodyHydration: {
                  status: "pending",
                  attemptedAt: null,
                  error: null,
                  version: null,
                  reason: null,
                  providerStatus: null,
                  attemptCount: 0,
                  retryable: null,
                },
              };
            });
          await announceContentRecordsCreated(
            importedItems.map((item) => ({
              database: args.database,
              itemId: item.id,
              documentId: item.document.id,
            })),
            "sync",
          );
          return {
            imported: insertedItemIds.size,
            importedEntriesByDocumentId,
            importedItems,
          };
        },
      ),
  );
}

async function titlesWithUnsettledBuilderSaves(sourceId: string) {
  const saves = await getDb()
    .select({
      fieldChangesJson: schema.contentDatabaseSourceChangeSets.fieldChangesJson,
    })
    .from(schema.contentDatabaseSourceExecutions)
    .innerJoin(
      schema.contentDatabaseSourceChangeSets,
      eq(
        schema.contentDatabaseSourceChangeSets.id,
        schema.contentDatabaseSourceExecutions.changeSetId,
      ),
    )
    .where(
      and(
        eq(schema.contentDatabaseSourceExecutions.sourceId, sourceId),
        inArray(schema.contentDatabaseSourceExecutions.state, [
          ...BUILDER_ARTICLE_AUTOSAVE_UNSETTLED_EXECUTION_STATES,
        ]),
      ),
    );
  return new Set(
    saves.flatMap((save) =>
      parseArray<ContentDatabaseSourceFieldChange>(
        save.fieldChangesJson,
      ).flatMap(({ localFieldKey, proposedValue }) =>
        localFieldKey === "title" && typeof proposedValue === "string"
          ? [proposedValue.trim().toLowerCase()]
          : [],
      ),
    ),
  );
}

export async function resyncBuilderCmsSourceSnapshot(args: {
  database: ContentDatabaseRow;
  source: ContentDatabaseSourceRowDb;
  now: string;
  runFullRefresh?: boolean;
  finishPagination?: boolean;
  refreshClaimId?: string;
  trigger?: ContentSourceSyncTrigger;
}) {
  const setupPromise = sourceSetupPayload(args.database.id);
  const db = getDb();
  const sourceMetadata =
    parseObject<SourceMetadataRecord>(args.source.metadataJson) ?? {};
  const activeReadSourceRowIds =
    Array.isArray(sourceMetadata.activeReadSourceRowIds) &&
    sourceMetadata.activeReadSourceRowIds.every((id) => typeof id === "string")
      ? sourceMetadata.activeReadSourceRowIds
      : [];
  const savedContinueOffset =
    (!args.runFullRefresh || args.finishPagination) &&
    sourceMetadata.sourceFetchState === "fetching" &&
    sourceMetadata.lastReadHasMore === true &&
    activeReadSourceRowIds.length > 0 &&
    typeof sourceMetadata.lastReadNextOffset === "number" &&
    sourceMetadata.lastReadNextOffset > 0
      ? sourceMetadata.lastReadNextOffset
      : 0;
  const continuesInitialImport = sourceMetadata.initialImportPending === true;
  const existingFields = await db
    .select()
    .from(schema.contentDatabaseSourceFields)
    .where(eq(schema.contentDatabaseSourceFields.sourceId, args.source.id));
  const builderSourceBinding = {
    ...(sourceMetadata.builderSpacePublicKey === undefined
      ? {}
      : { expectedSourceSpace: sourceMetadata.builderSpacePublicKey }),
    ...(sourceMetadata.connectionId === undefined
      ? {}
      : { expectedSourceConnectionId: sourceMetadata.connectionId }),
  };
  const readFreshBuilderModelFields = async (): Promise<{
    fields: BuilderCmsModelFieldSummary[] | undefined;
    failed: boolean;
  }> => {
    try {
      const refreshed = await readBuilderCmsModelFields({
        model: args.source.sourceTable,
        ...builderSourceBinding,
      });
      return {
        fields: mergeBuilderCmsModelFieldsPreservingReferenceModels({
          ...(sourceMetadata.builderModelFields
            ? { existing: sourceMetadata.builderModelFields }
            : {}),
          refreshed,
        }),
        failed: false,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(
        `[content] Builder model field read failed for ${args.source.sourceTable}; continuing source row sync without model field metadata. ${message}`,
      );
      return { fields: undefined, failed: true };
    }
  };
  const reusesSavedModelFields =
    savedContinueOffset > 0 && !!sourceMetadata.builderModelFields?.length;
  let modelFieldRead = reusesSavedModelFields
    ? { fields: sourceMetadata.builderModelFields, failed: false }
    : await readFreshBuilderModelFields();
  const readBuilderEntriesFrom = (offset: number) => {
    const continuing = offset > 0;
    const afterId =
      continuing && typeof sourceMetadata.lastReadNextCursor === "string"
        ? sourceMetadata.lastReadNextCursor
        : undefined;
    const expectedCollectionCount = continuing
      ? sourceMetadata.lastReadCollectionCount
      : undefined;
    return readBuilderCmsContentEntries({
      model: args.source.sourceTable,
      ...builderSourceBinding,
      fieldPaths: [
        ...existingFields.map((field) => field.sourceFieldKey),
        ...(modelFieldRead.fields?.length
          ? modelFieldRead.fields
          : (sourceMetadata.builderModelFields ?? [])
        ).map((field) => `data.${field.name}`),
      ],
      ...(args.runFullRefresh && !args.finishPagination
        ? {}
        : { maxPages: BUILDER_CMS_REFRESH_PAGES_PER_REQUEST }),
      ...(args.runFullRefresh ? { limit: 10_000 } : {}),
      offset,
      ...(afterId === undefined ? {} : { afterId }),
      requireBoundOAuth: true,
      startingFetchedEntryCount: continuing ? activeReadSourceRowIds.length : 0,
      ...(expectedCollectionCount === undefined
        ? {}
        : { expectedCollectionCount }),
    });
  };
  let continueOffset = savedContinueOffset;
  let builderRead = await readBuilderEntriesFrom(continueOffset);
  if (
    builderCmsContinuationNeedsRestart({
      continueOffset,
      activeReadSourceRowIds,
      savedCollectionCount: sourceMetadata.lastReadCollectionCount,
      read: builderRead,
    })
  ) {
    console.warn(
      `[content] Builder source ${args.source.id} no longer matches the read saved at entry ${continueOffset}; reading ${args.source.sourceTable} again from its first entry. ${builderRead.message ?? ""}`.trim(),
    );
    continueOffset = 0;
    if (reusesSavedModelFields) {
      modelFieldRead = await readFreshBuilderModelFields();
    }
    builderRead = await readBuilderEntriesFrom(0);
  }
  const builderModelFields = modelFieldRead.fields;
  const builderModelFieldsReadFailed = modelFieldRead.failed;
  if (builderRead.state === "error") {
    throw new Error(
      builderRead.message ??
        "Builder CMS read failed; the previous source snapshot was preserved.",
    );
  }
  const incrementalRead =
    builderRead.state === "live" &&
    (builderRead.progress?.partial === true ||
      (builderRead.progress?.startOffset ?? 0) > 0);
  const builderEntries =
    builderRead.state === "live" ? builderRead.entries : [];
  if (
    args.refreshClaimId &&
    !(await renewBuilderCmsSourceRefreshClaim({
      sourceId: args.source.id,
      claimId: args.refreshClaimId,
    }))
  ) {
    throw new Error(
      "Builder source refresh claim was lost before snapshot mutation.",
    );
  }
  const { properties, response: initialResponse } = await setupPromise;
  let response = initialResponse;
  const titlesBeingSaved = await titlesWithUnsettledBuilderSaves(
    args.source.id,
  );
  const existingRows = await db
    .select()
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.sourceId, args.source.id));
  const settledEntries = builderEntries.filter(
    (entry) =>
      !titlesBeingSaved.has(entry.title.trim().toLowerCase()) ||
      builderCmsEntryAlreadyRepresented({
        entry,
        sourceTable: args.source.sourceTable,
        existingSourceRows: existingRows,
      }),
  );
  const readStartOffset = builderRead.progress?.startOffset ?? 0;
  const activeReadSourceRowIdSet = new Set(activeReadSourceRowIds);
  const suspiciousEmptyRead =
    builderRead.state === "live" &&
    builderRead.entries.length === 0 &&
    existingRows.length > 0 &&
    (readStartOffset === 0 ||
      existingRows.some(
        (row) => !activeReadSourceRowIdSet.has(row.sourceRowId),
      ));
  if (suspiciousEmptyRead) {
    const message =
      "Builder CMS returned no entries for a source with existing rows. The previous snapshot was preserved; retry the refresh before treating the source as empty.";
    await updateBuilderCmsSourceReadMetadata({
      sourceId: args.source.id,
      sourceTable: args.source.sourceTable,
      readState: builderRead.state,
      entryCount: builderRead.entries.length,
      matchedRowCount: 0,
      fetchedAt: builderRead.fetchedAt,
      now: args.now,
      message,
      builderModelFields,
      progress: builderRead.progress,
      sourceFetchState: "error",
      syncState: "error",
      suspiciousEmpty: true,
      refreshClaimId: args.refreshClaimId,
    });
    return;
  }
  await enqueueEmptyHydratedBuilderBodiesFromStoredRows({
    source: args.source,
    now: args.now,
  });
  const matchSettledEntries = (
    importedEntriesByDocumentId?: ReadonlyMap<string, BuilderCmsSourceEntry>,
  ) =>
    mapBuilderCmsEntriesToLocalItems({
      entries: settledEntries,
      items: response.items,
      sourceTable: args.source.sourceTable,
      now: args.now,
      existingRows,
      importedEntriesByDocumentId,
    });
  let importedEntriesByDocumentId = new Map<string, BuilderCmsSourceEntry>();
  let importedRows = 0;
  const reportSync = async (state: "synced" | "partial") => {
    const queued = await enqueueSourceSyncedWebhooks(getDb(), {
      database: args.database,
      source: {
        id: args.source.id,
        type: args.source.sourceType,
        name: args.source.sourceName,
      },
      trigger: args.trigger ?? "manual",
      state,
      firstImport: continuesInitialImport,
      created: importedRows,
      updated: null,
      renamed: 0,
      trashed: 0,
      remaining: state === "partial" ? null : 0,
    }).catch((error: unknown) => {
      console.warn(
        "[builder-cms-source] couldn't queue the refresh's source.synced webhooks:",
        error instanceof Error ? error.message : String(error),
      );
      return 0;
    });
    sendQueuedContentWebhooks(queued);
  };
  if (builderRead.state === "live") {
    const matchedBeforeImport = matchSettledEntries();
    const importResult = await importBuilderCmsEntriesAsDatabaseItems({
      database: args.database,
      sourceId: args.source.id,
      entries: settledEntries,
      now: args.now,
      sourceTable: args.source.sourceTable,
      existingSourceRows: existingRows,
      unmatchedDocumentIds: new Set(
        response.items
          .map((item) => item.document.id)
          .filter((documentId) => !matchedBeforeImport.has(documentId)),
      ),
      rowCreatedWebhooks: !continuesInitialImport,
    });
    importedEntriesByDocumentId = importResult.importedEntriesByDocumentId;
    importedRows = importResult.imported;
    if (importResult.imported > 0) {
      const existingItemIds = new Set(response.items.map((item) => item.id));
      const importedItems = importResult.importedItems.filter(
        (item) => !existingItemIds.has(item.id),
      );
      response = {
        ...response,
        items: [...response.items, ...importedItems],
      };
    }
  }
  const builderEntriesByDocumentId =
    builderRead.state === "live"
      ? matchSettledEntries(importedEntriesByDocumentId)
      : new Map<string, BuilderCmsSourceEntry>();
  const existingBuilderRows = new Map<string, ExistingBuilderSourceRowIdentity>(
    existingRows.map((row) => [
      row.documentId,
      {
        documentId: row.documentId,
        sourceRowId: row.sourceRowId,
        sourceQualifiedId: row.sourceQualifiedId,
        sourceDisplayKey: row.sourceDisplayKey,
        provenance: row.provenance,
        lastSourceUpdatedAt: row.lastSourceUpdatedAt,
        sourceValuesJson: row.sourceValuesJson,
      },
    ]),
  );

  if (incrementalRead) {
    const currentSourceRowIds = builderEntries.map((entry) => entry.id);
    const nextActiveReadSourceRowIds = Array.from(
      new Set(
        continueOffset > 0
          ? [...activeReadSourceRowIds, ...currentSourceRowIds]
          : currentSourceRowIds,
      ),
    );
    const hasMore = builderRead.progress?.hasMore === true;

    const shouldReseedSourceFields =
      !builderModelFieldsReadFailed || existingFields.length === 0;
    if (shouldReseedSourceFields) {
      await reseedBuilderSourceFields({
        databaseId: args.database.id,
        sourceId: args.source.id,
        ownerEmail: args.database.ownerEmail,
        sourceType: "builder-cms",
        properties,
        builderModelFields,
        builderSampleEntries: builderEntries,
        now: args.now,
      });
    }

    const itemsToLink = response.items.filter((item) =>
      builderEntriesByDocumentId.has(item.document.id),
    );
    const fetchedDocumentIds = itemsToLink.map((item) => item.document.id);
    if (fetchedDocumentIds.length > 0) {
      await replaceMockSourceRows({
        sourceId: args.source.id,
        ownerEmail: args.database.ownerEmail,
        sourceType: "builder-cms",
        sourceTable: args.source.sourceTable,
        items: itemsToLink,
        now: args.now,
        existingBuilderRows,
        builderEntriesByDocumentId,
        documentIds: fetchedDocumentIds,
        materializeFields: true,
      });
      await enqueueBuilderBodyHydrationForItems({
        sourceId: args.source.id,
        ownerEmail: args.database.ownerEmail,
        orgId: args.database.orgId,
        sourceTable: args.source.sourceTable,
        items: itemsToLink,
        builderEntriesByDocumentId,
        now: args.now,
      });
    }
    const readStartedAt =
      continueOffset > 0 ? sourceMetadata.activeReadStartedAt : args.now;
    if (!hasMore && nextActiveReadSourceRowIds.length > 0 && readStartedAt) {
      const activeSourceRowIds = new Set(nextActiveReadSourceRowIds);
      const staleRows = (
        await db
          .select({
            id: schema.contentDatabaseSourceRows.id,
            sourceRowId: schema.contentDatabaseSourceRows.sourceRowId,
            databaseItemId: schema.contentDatabaseSourceRows.databaseItemId,
          })
          .from(schema.contentDatabaseSourceRows)
          .where(eq(schema.contentDatabaseSourceRows.sourceId, args.source.id))
      ).filter((row) => !activeSourceRowIds.has(row.sourceRowId));
      await db.transaction(async (tx) => {
        await lockDatabaseMemberships(
          tx,
          staleRows.map((row) => row.databaseItemId).filter(Boolean),
        );
        const droppedDocumentIds: string[] = [];
        for (const idChunk of chunks(
          staleRows.map((row) => row.id),
          idChunkSize(),
        )) {
          const dropped = await tx
            .delete(schema.contentDatabaseSourceRows)
            .where(
              and(
                inArray(schema.contentDatabaseSourceRows.id, idChunk),
                sourceRowNotSyncedSince(readStartedAt),
              ),
            )
            .returning({
              documentId: schema.contentDatabaseSourceRows.documentId,
            });
          droppedDocumentIds.push(
            ...dropped
              .map((row) => row.documentId)
              .filter((documentId): documentId is string => !!documentId),
          );
        }
        await clearBuilderStatusValues(tx, {
          databaseId: args.database.id,
          documentIds: droppedDocumentIds,
        });
      });
    }

    await updateBuilderCmsSourceReadMetadata({
      sourceId: args.source.id,
      sourceTable: args.source.sourceTable,
      readState: builderRead.state,
      entryCount: builderRead.entries.length,
      matchedRowCount: builderEntriesByDocumentId.size,
      fetchedAt: builderRead.fetchedAt,
      now: args.now,
      message: builderRead.message,
      builderModelFields,
      progress: {
        ...builderRead.progress,
        partial: hasMore,
      },
      sourceFetchState: hasMore ? "fetching" : "idle",
      syncState: hasMore ? "refreshing" : "idle",
      activeReadSourceRowIds: hasMore ? nextActiveReadSourceRowIds : undefined,
      activeReadStartedAt: readStartedAt,
      refreshClaimId: args.refreshClaimId,
    });
    await reportSync(hasMore ? "partial" : "synced");
    return;
  }

  const shouldReseedSourceFields =
    !builderModelFieldsReadFailed || existingFields.length === 0;
  if (shouldReseedSourceFields) {
    await reseedBuilderSourceFields({
      databaseId: args.database.id,
      sourceId: args.source.id,
      ownerEmail: args.database.ownerEmail,
      sourceType: "builder-cms",
      properties,
      builderModelFields,
      builderSampleEntries: builderEntries,
      now: args.now,
    });
  }
  const databaseSourceCount = (
    await db
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, args.database.id))
  ).length;
  const itemsToLink =
    databaseSourceCount > 1
      ? response.items.filter((item) =>
          builderRead.state === "live"
            ? builderEntriesByDocumentId.has(item.document.id)
            : existingBuilderRows.has(item.document.id),
        )
      : response.items;
  await replaceMockSourceRows({
    sourceId: args.source.id,
    ownerEmail: args.database.ownerEmail,
    sourceType: "builder-cms",
    sourceTable: args.source.sourceTable,
    items: itemsToLink,
    now: args.now,
    existingBuilderRows,
    builderEntriesByDocumentId,
    linkedPagesOnly: builderRead.state === "live",
    materializeFields: true,
  });
  if (builderRead.state === "live") {
    await enqueueBuilderBodyHydrationForItems({
      sourceId: args.source.id,
      ownerEmail: args.database.ownerEmail,
      orgId: args.database.orgId,
      sourceTable: args.source.sourceTable,
      items: itemsToLink,
      builderEntriesByDocumentId,
      now: args.now,
    });
  }

  const currentDocumentIds = new Set(
    response.items.map((item) => item.document.id),
  );
  const openChangeSets = await db
    .select()
    .from(schema.contentDatabaseSourceChangeSets)
    .where(eq(schema.contentDatabaseSourceChangeSets.sourceId, args.source.id));
  const orphanIds = openChangeSets
    .filter(
      (row) =>
        row.documentId &&
        !currentDocumentIds.has(row.documentId) &&
        row.createdAt <= args.now,
    )
    .map((row) => row.id);
  if (orphanIds.length > 0) {
    await deleteSourceChangeSetRecords({
      sourceId: args.source.id,
      changeSetIds: orphanIds,
    });
  }
  await pruneDuplicateOpenSourceChangeSets(args.source.id);

  await updateBuilderCmsSourceReadMetadata({
    sourceId: args.source.id,
    sourceTable: args.source.sourceTable,
    readState: builderRead.state,
    entryCount: builderRead.entries.length,
    matchedRowCount: builderEntriesByDocumentId.size,
    fetchedAt: builderRead.fetchedAt,
    now: args.now,
    message: builderRead.message,
    builderModelFields,
    progress: builderRead.progress,
    sourceFetchState: "idle",
    activeReadSourceRowIds: undefined,
    syncState: "idle",
    refreshClaimId: args.refreshClaimId,
  });
  await reportSync("synced");
}

function valueText(value: DocumentPropertyValue) {
  if (value === null || value === undefined || value === "") return "empty";
  if (Array.isArray(value)) return value.join(", ") || "empty";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function buildMockFieldChange(args: {
  property: DocumentProperty;
  currentValue: DocumentPropertyValue;
}): ContentDatabaseSourceFieldChange {
  const property = args.property;
  return {
    propertyId: property.definition.id,
    propertyName: property.definition.name,
    localFieldKey: property.definition.id,
    sourceFieldKey: `fields.${slugifySourceField(property.definition.name)}`,
    currentValue: args.currentValue,
    proposedValue: mockProposedValue(property, args.currentValue),
  };
}

export function mockProposedValue(
  property: DocumentProperty,
  currentValue: DocumentPropertyValue,
): DocumentPropertyValue {
  switch (property.definition.type) {
    case "number":
      return typeof currentValue === "number" ? currentValue + 1 : 1;
    case "checkbox":
      return currentValue === true ? false : true;
    case "multi_select":
      return Array.isArray(currentValue)
        ? [...currentValue, "mock-source"]
        : ["mock-source"];
    case "date":
      return currentValue || new Date().toISOString().slice(0, 10);
    default:
      return `${valueText(currentValue)} (mock source update)`;
  }
}

export function buildMockBodyChange(
  currentContent: string,
): ContentDatabaseSourceBodyChange {
  const excerpt = currentContent.trim().slice(0, 140) || null;
  return {
    summary: "Mock body diff for review-only Phase 1 verification.",
    currentExcerpt: excerpt,
    proposedExcerpt: excerpt
      ? `${excerpt}\n\n[Mock source proposed paragraph]`
      : "[Mock source proposed paragraph]",
  };
}

export async function replaceSourceMetadata(args: {
  database: ContentDatabaseRow;
  source: ContentDatabaseSourceRowDb | null;
  sourceType: ContentDatabaseSourceType;
  sourceName: string;
  sourceTable: string;
  now: string;
}) {
  const db = getDb();
  const sourceId = args.source?.id ?? crypto.randomUUID();
  await db.transaction(async (transaction) => {
    const tx = transaction as unknown as ReturnType<typeof getDb>;
    await lockContentDatabaseMutation(tx, args.database.id);
    await assertUnswitchedCollectionRows(tx, args.database.id, {
      operation: "attach-content-database-source",
    });
    const sources = await tx
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, args.database.id));
    if (
      args.source
        ? !sources.some((source) => source.id === args.source?.id)
        : sources.length > 0
    ) {
      fail("Database source state changed before attachment completed.", {
        errorCode: "source_state_changed",
        statusCode: 409,
      });
    }
    if (args.source) {
      await deleteSourceChangeSetRecordsInTransaction(tx, {
        sourceId: args.source.id,
      });
      await tx
        .delete(schema.contentDatabaseBodyHydrationQueue)
        .where(
          eq(schema.contentDatabaseBodyHydrationQueue.sourceId, args.source.id),
        );
      await tx
        .delete(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.sourceId, args.source.id));
      await tx
        .update(schema.contentDatabaseSources)
        .set({
          sourceType: args.sourceType,
          sourceName: args.sourceName,
          sourceTable: args.sourceTable,
          syncState: "linked",
          freshness: "fresh",
          capabilitiesJson: sourceCapabilitiesForType(args.sourceType),
          metadataJson: serializeSourceMetadataRecord({
            sourceType: args.sourceType,
            sourceTable: args.sourceTable,
            existingMetadataJson:
              args.source.sourceType === args.sourceType &&
              args.source.sourceTable === args.sourceTable
                ? args.source.metadataJson
                : null,
          }),
          lastRefreshedAt: args.now,
          lastSourceUpdatedAt: args.now,
          lastError: null,
          updatedAt: args.now,
        })
        .where(eq(schema.contentDatabaseSources.id, args.source.id));
    } else {
      await tx.insert(schema.contentDatabaseSources).values({
        id: sourceId,
        ownerEmail: args.database.ownerEmail,
        orgId: args.database.orgId,
        databaseId: args.database.id,
        sourceType: args.sourceType,
        sourceName: args.sourceName,
        sourceTable: args.sourceTable,
        syncState: "linked",
        freshness: "fresh",
        capabilitiesJson: sourceCapabilitiesForType(args.sourceType),
        metadataJson: serializeSourceMetadataRecord({
          sourceType: args.sourceType,
          sourceTable: args.sourceTable,
        }),
        lastRefreshedAt: args.now,
        lastSourceUpdatedAt: args.now,
        lastError: null,
        createdAt: args.now,
        updatedAt: args.now,
      });
    }
  });

  return sourceId;
}

export async function insertSecondarySource(args: {
  database: ContentDatabaseRow;
  expectedPrimarySourceId: string;
  sourceType: ContentDatabaseSourceType;
  sourceName: string;
  sourceTable: string;
  now: string;
}): Promise<string> {
  const db = getDb();
  const sourceId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await lockContentDatabaseMutation(
      tx as unknown as ReturnType<typeof getDb>,
      args.database.id,
    );
    await assertUnswitchedCollectionRows(tx, args.database.id, {
      operation: "attach-content-database-source",
    });
    const sources = await tx
      .select({
        id: schema.contentDatabaseSources.id,
        sourceType: schema.contentDatabaseSources.sourceType,
        sourceTable: schema.contentDatabaseSources.sourceTable,
      })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, args.database.id));
    if (!sources.some((source) => source.id === args.expectedPrimarySourceId)) {
      throw new Error(
        "Database source state changed before attachment completed.",
      );
    }
    if (
      sources.some(
        (source) =>
          source.sourceType === args.sourceType &&
          source.sourceTable === args.sourceTable,
      )
    ) {
      throw new Error(`"${args.sourceTable}" is already attached as a source.`);
    }
    await tx.insert(schema.contentDatabaseSources).values({
      id: sourceId,
      ownerEmail: args.database.ownerEmail,
      orgId: args.database.orgId,
      databaseId: args.database.id,
      sourceType: args.sourceType,
      sourceName: args.sourceName,
      sourceTable: args.sourceTable,
      syncState: "linked",
      freshness: "fresh",
      capabilitiesJson: sourceCapabilitiesForType(args.sourceType),
      metadataJson: serializeSourceMetadataRecord({
        sourceType: args.sourceType,
        sourceTable: args.sourceTable,
      }),
      lastRefreshedAt: args.now,
      lastSourceUpdatedAt: args.now,
      lastError: null,
      createdAt: args.now,
      updatedAt: args.now,
    });
  });
  return sourceId;
}

const SOURCE_ROW_INSERT_CHUNK = 500;

export async function storeSecondarySourceRows(args: {
  tx?: SourceTransaction | undefined;
  sourceId: string;
  ownerEmail: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  entries: BuilderCmsSourceEntry[];
  now: string;
  keepRowsNotRead?: boolean | { syncedSince: string };
  refreshClaimId?: string;
}) {
  const db = getDb();
  const sourceRowIds = args.entries.map(
    (entry, index) => entry.id || `${args.sourceType}-${index + 1}`,
  );
  const keep = args.keepRowsNotRead ?? false;
  const rowsRead =
    sourceRowIds.length > 0
      ? inArray(schema.contentDatabaseSourceRows.sourceRowId, sourceRowIds)
      : undefined;
  const write = async (tx: SourceTransaction) => {
    if (args.refreshClaimId) {
      const [claimed = null] = await tx
        .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
        .from(schema.contentDatabaseSources)
        .where(eq(schema.contentDatabaseSources.id, args.sourceId))
        .for("update");
      if (
        !claimed ||
        !withoutReadOnlyRefreshClaim(claimed.metadataJson, args.refreshClaimId)
      ) {
        fail("Source refresh claim was lost before completion.", {
          errorCode: "source_refresh_claim_lost",
          statusCode: 409,
        });
      }
    }
    if (keep === true && !rowsRead) return;
    const replaced =
      keep === false
        ? eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId)
        : and(
            eq(schema.contentDatabaseSourceRows.sourceId, args.sourceId),
            keep === true
              ? rowsRead
              : or(
                  rowsRead,
                  isNull(schema.contentDatabaseSourceRows.lastSyncedAt),
                  lt(
                    schema.contentDatabaseSourceRows.lastSyncedAt,
                    keep.syncedSince,
                  ),
                ),
          );
    const oldRows = await tx
      .select({ documentId: schema.contentDatabaseSourceRows.documentId })
      .from(schema.contentDatabaseSourceRows)
      .where(replaced);
    await tx.delete(schema.contentDatabaseSourceRows).where(replaced);
    const [source = null] = await tx
      .select({ databaseId: schema.contentDatabaseSources.databaseId })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId));
    if (source) {
      await clearBuilderStatusValues(tx, {
        databaseId: source.databaseId,
        documentIds: oldRows
          .map((row) => row.documentId)
          .filter((documentId): documentId is string => !!documentId),
      });
    }
    const rowValues = args.entries.map((entry, index) => ({
      id: crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      databaseItemId: "",
      documentId: "",
      sourceRowId: entry.id || `${args.sourceType}-${index + 1}`,
      sourceQualifiedId: `${args.sourceType}://${args.sourceTable}/${
        entry.id || index + 1
      }`,
      sourceDisplayKey:
        entry.title.trim() || `${args.sourceTable}-${index + 1}`,
      sourceValuesJson: JSON.stringify(entry.sourceValues),
      provenance:
        args.sourceType === "notion-database"
          ? "Notion database read adapter"
          : args.sourceType === "analytics-panel"
            ? "Analytics panel read adapter"
            : "secondary source row",
      syncState: "linked" as const,
      freshness: "fresh" as const,
      lastSyncedAt: args.now,
      lastSourceUpdatedAt: entry.updatedAt || args.now,
      createdAt: args.now,
      updatedAt: args.now,
    }));
    for (
      let start = 0;
      start < rowValues.length;
      start += SOURCE_ROW_INSERT_CHUNK
    ) {
      await tx
        .insert(schema.contentDatabaseSourceRows)
        .values(rowValues.slice(start, start + SOURCE_ROW_INSERT_CHUNK));
    }
  };
  if (args.tx) await write(args.tx);
  else await db.transaction(write);
}

export async function seedSecondarySourceFields(args: {
  tx?: SourceTransaction | undefined;
  sourceId: string;
  ownerEmail: string;
  sourceType?: ContentDatabaseSourceType;
  modelFields: BuilderCmsModelFieldSummary[];
  sampleEntry?: BuilderCmsSourceEntry | undefined;
  now: string;
}) {
  const db = args.tx ?? getDb();
  const existingFields = await db
    .select()
    .from(schema.contentDatabaseSourceFields)
    .where(eq(schema.contentDatabaseSourceFields.sourceId, args.sourceId));
  const existingBySourceFieldKey = new Map(
    existingFields.map((field) => [field.sourceFieldKey, field]),
  );
  const fieldTypeByKey = new Map(
    args.modelFields.map((field) => [
      field.name,
      normalizeBuilderCmsSourceFieldType(field.type),
    ]),
  );
  const modelFieldByName = new Map(
    args.modelFields.map((field) => [field.name, field]),
  );
  const sampleKeys = new Set(Object.keys(args.sampleEntry?.sourceValues ?? {}));
  const keys = new Set<string>(sampleKeys);
  for (const field of args.modelFields) {
    if (sampleKeys.has(field.name)) {
      keys.add(field.name);
    } else if (sampleKeys.has(`data.${field.name}`)) {
      keys.add(`data.${field.name}`);
    } else {
      keys.add(field.name);
    }
  }
  const fieldValues = [...keys].map((key) => {
    const unprefixedKey = key.replace(/^data\./, "");
    const existing =
      existingBySourceFieldKey.get(key) ??
      (key.startsWith("data.")
        ? existingBySourceFieldKey.get(unprefixedKey)
        : existingBySourceFieldKey.get(`data.${key}`));
    const modelField =
      modelFieldByName.get(key) ?? modelFieldByName.get(unprefixedKey);
    return {
      id: crypto.randomUUID(),
      ownerEmail: args.ownerEmail,
      sourceId: args.sourceId,
      propertyId: existing?.propertyId ?? null,
      localFieldKey: existing?.localFieldKey ?? key,
      sourceFieldKey: key,
      sourceFieldLabel:
        modelField?.label ??
        existing?.sourceFieldLabel ??
        builderCmsModelFieldLabel(key),
      sourceFieldType:
        fieldTypeByKey.get(key) ??
        fieldTypeByKey.get(unprefixedKey) ??
        existing?.sourceFieldType ??
        "text",
      mappingType: "property" as const,
      writeOwner: "source" as const,
      readOnly: 1,
      provenance:
        args.sourceType === "notion-database"
          ? "Notion database read adapter"
          : args.sourceType === "analytics-panel"
            ? "Analytics panel read adapter"
            : "secondary source field",
      freshness: "fresh" as const,
      lastSyncedAt: args.now,
      createdAt: existing?.createdAt ?? args.now,
      updatedAt: args.now,
    };
  });
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, args.sourceId));
    if (fieldValues.length === 0) return;
    await tx.insert(schema.contentDatabaseSourceFields).values(fieldValues);
  });
}

export async function writeSourceFederation(args: {
  sourceId: string;
  federation: ContentDatabaseSourceFederation;
  now: string;
}) {
  await mutateContentDatabaseSourceMetadata({
    sourceId: args.sourceId,
    now: args.now,
    buildPatch: (current) => ({
      metadataJson: JSON.stringify({
        ...(parseObject<SourceMetadataRecord>(current.metadataJson) ?? {}),
        federation: args.federation,
      }),
    }),
    failureMessage:
      "Source metadata changed repeatedly while saving federation settings.",
  });
}

export async function updateBuilderCmsSourceReadMetadata(args: {
  sourceId: string;
  sourceTable: string;
  readState: BuilderCmsReadState;
  entryCount: number;
  matchedRowCount: number;
  fetchedAt: string;
  now: string;
  message: string | null;
  progress?: BuilderCmsReadProgress;
  sourceFetchState?: "idle" | "fetching" | "error";
  activeReadSourceRowIds?: string[] | undefined;
  activeReadStartedAt?: string | undefined;
  syncState?: ContentDatabaseSourceSyncState;
  builderModelFields?: BuilderCmsModelFieldSummary[] | undefined;
  suspiciousEmpty?: boolean;
  refreshClaimId?: string | undefined;
  initialImport?: boolean;
}) {
  const db = getDb();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const [currentSource] = await db
      .select({
        capabilitiesJson: schema.contentDatabaseSources.capabilitiesJson,
        metadataJson: schema.contentDatabaseSources.metadataJson,
        lastSourceUpdatedAt: schema.contentDatabaseSources.lastSourceUpdatedAt,
        sourceTable: schema.contentDatabaseSources.sourceTable,
      })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, args.sourceId))
      .limit(1);
    if (!currentSource) throw new Error("Builder source not found.");
    if (currentSource.sourceTable !== args.sourceTable) {
      fail(
        "Builder source now reads a different model; this read is out of date.",
        { errorCode: "builder_source_model_changed", statusCode: 409 },
      );
    }
    const currentMetadata = parseObject<SourceMetadataRecord>(
      currentSource.metadataJson,
    );
    if (
      args.refreshClaimId &&
      currentMetadata?.builderContinuationClaimId !== args.refreshClaimId
    ) {
      throw new Error(
        "Builder source refresh claim was lost before completion.",
      );
    }
    const nextJson = mergeBuilderCmsWriteSettingsIntoJson({
      sourceTable: args.sourceTable,
      currentCapabilitiesJson: currentSource.capabilitiesJson,
      currentMetadataJson: currentSource.metadataJson,
      nextCapabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      nextMetadataJson: serializeBuilderCmsSourceReadMetadataRecord({
        sourceTable: args.sourceTable,
        readState: args.readState,
        entryCount: args.entryCount,
        matchedRowCount: args.matchedRowCount,
        progress: args.progress,
        sourceFetchState: args.sourceFetchState,
        activeReadSourceRowIds: args.activeReadSourceRowIds,
        activeReadStartedAt:
          (args.progress?.startOffset ?? 0) > 0
            ? args.activeReadStartedAt
            : args.now,
        suspiciousEmpty: args.suspiciousEmpty,
        builderModelFields: args.builderModelFields,
        existingMetadataJson: currentSource.metadataJson,
        completedBuilderContinuationClaimId: args.refreshClaimId,
        initialImport: args.initialImport === true,
      }),
    });
    const updated = await db
      .update(schema.contentDatabaseSources)
      .set({
        syncState: args.syncState ?? "linked",
        freshness:
          args.readState === "error" ||
          args.progress?.partial ||
          args.suspiciousEmpty
            ? "stale"
            : "fresh",
        capabilitiesJson: nextJson.capabilitiesJson,
        metadataJson: nextJson.metadataJson,
        lastRefreshedAt: args.now,
        lastSourceUpdatedAt: args.suspiciousEmpty
          ? currentSource.lastSourceUpdatedAt
          : args.fetchedAt,
        lastError:
          args.readState === "error" || args.suspiciousEmpty
            ? args.message
            : null,
        updatedAt: args.now,
      })
      .where(
        and(
          eq(schema.contentDatabaseSources.id, args.sourceId),
          eq(schema.contentDatabaseSources.sourceTable, args.sourceTable),
          currentSource.metadataJson === null
            ? isNull(schema.contentDatabaseSources.metadataJson)
            : eq(
                schema.contentDatabaseSources.metadataJson,
                currentSource.metadataJson,
              ),
        ),
      )
      .returning({ id: schema.contentDatabaseSources.id });
    if (updated.length > 0) return;
  }
  throw new Error("Builder source metadata changed repeatedly during refresh.");
}

export async function updateReadOnlySourceMetadata(args: {
  tx?: SourceTransaction | undefined;
  sourceId: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  fetchedAt: string;
  now: string;
  message: string | null;
  metadata?: Record<string, unknown> | undefined;
  syncState?: ContentDatabaseSourceSyncState;
  refreshClaimId?: string;
}) {
  await mutateContentDatabaseSourceMetadata({
    tx: args.tx,
    sourceId: args.sourceId,
    now: args.now,
    buildPatch: (current) => {
      const currentMetadata = args.refreshClaimId
        ? withoutReadOnlyRefreshClaim(current.metadataJson, args.refreshClaimId)
        : (parseObject<Record<string, unknown>>(current.metadataJson) ?? {});
      if (!currentMetadata) {
        fail("Source refresh claim was lost before completion.", {
          errorCode: "source_refresh_claim_lost",
          statusCode: 409,
        });
      }
      return {
        syncState: args.syncState ?? (args.message ? "refreshing" : "linked"),
        freshness: args.message ? "stale" : "fresh",
        capabilitiesJson: sourceCapabilitiesForType(args.sourceType),
        metadataJson: JSON.stringify({
          ...currentMetadata,
          ...(args.metadata ?? {}),
        }),
        lastRefreshedAt: args.now,
        lastSourceUpdatedAt: args.fetchedAt,
        lastError: null,
      };
    },
    failureMessage:
      "Source metadata changed repeatedly while saving read state.",
  });
}

export function sourceFederation(source: { metadataJson: string | null }) {
  return normalizeSourceFederation(
    parseObject<SourceMetadataRecord>(source.metadataJson)?.federation,
  );
}

export function assertCompatibleLocalJoin(
  source: {
    sourceType: string;
    sourceTable: string;
    databaseId: string;
    metadataJson: string | null;
  },
  side: { keyField: string; normalizationFormula: string },
) {
  if (
    source.sourceType !== "mock-local" ||
    source.sourceTable !== source.databaseId
  )
    return;
  const current = sourceFederation(source);
  if (
    current?.role === "primary" &&
    (current.keyField !== side.keyField ||
      current.join.normalizationFormula !== side.normalizationFormula)
  ) {
    fail(
      "Use the same match field and formula as the other sources in this collection.",
      {
        errorCode: "source_join_mismatch",
        statusCode: 409,
      },
    );
  }
}

async function orderedDatabaseSources(databaseId: string) {
  const sources = await getDb()
    .select()
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.databaseId, databaseId))
    .orderBy(
      asc(schema.contentDatabaseSources.createdAt),
      asc(schema.contentDatabaseSources.id),
    );
  const local = sources.findIndex(
    (source) =>
      source.createdAt === sources[0]?.createdAt &&
      source.sourceType === "mock-local" &&
      source.sourceTable === databaseId &&
      sourceFederation(source)?.role === "primary",
  );
  if (local > 0) sources.unshift(...sources.splice(local, 1));
  return sources;
}

export async function getExistingSource(databaseId: string) {
  const [source] = await orderedDatabaseSources(databaseId);
  return source ?? null;
}

export async function getExistingSourceById(
  databaseId: string,
  sourceId: string,
) {
  const db = getDb();
  const [source] = await db
    .select()
    .from(schema.contentDatabaseSources)
    .where(
      and(
        eq(schema.contentDatabaseSources.databaseId, databaseId),
        eq(schema.contentDatabaseSources.id, sourceId),
      ),
    );
  return source ?? null;
}

export async function getExistingSourceForWrite(
  databaseId: string,
  sourceId?: string | null,
) {
  return sourceId
    ? getExistingSourceById(databaseId, sourceId)
    : getExistingSource(databaseId);
}

export async function databaseSourceExistsForTable(
  databaseId: string,
  sourceTable: string,
): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ id: schema.contentDatabaseSources.id })
    .from(schema.contentDatabaseSources)
    .where(
      and(
        eq(schema.contentDatabaseSources.databaseId, databaseId),
        eq(schema.contentDatabaseSources.sourceTable, sourceTable),
      ),
    );
  return !!row;
}

export const SOURCE_PROPERTY_NAME = "Source";
export const SOURCE_LOCAL_OPTION_ID = "local";

const SOURCE_OPTION_PALETTE: DocumentPropertyOptionColor[] = [
  "blue",
  "green",
  "orange",
  "purple",
  "pink",
  "yellow",
  "brown",
  "red",
];

/** A new source's color, cycling through the palette. */
function sourceOptionColor(index: number): DocumentPropertyOptionColor {
  return SOURCE_OPTION_PALETTE[index % SOURCE_OPTION_PALETTE.length] ?? "gray";
}

export function sourcePropertyOptionsForSources(
  sources: Array<{ id: string; sourceName: string }>,
  priorOptions: DocumentPropertyOption[],
) {
  const priorById = new Map(priorOptions.map((option) => [option.id, option]));
  const retainDescription = (id: string) => {
    const description = priorById.get(id)?.description;
    return description ? { description } : {};
  };
  return [
    ...sources.map((source, index) => ({
      id: source.id,
      name: source.sourceName,
      color: priorById.get(source.id)?.color ?? sourceOptionColor(index),
      ...retainDescription(source.id),
    })),
    {
      id: SOURCE_LOCAL_OPTION_ID,
      name: "Local",
      color: (priorById.get(SOURCE_LOCAL_OPTION_ID)?.color ??
        "gray") as DocumentPropertyOptionColor,
      ...retainDescription(SOURCE_LOCAL_OPTION_ID),
    },
  ];
}

export async function ensureDatabaseSourceProperty(args: {
  database: ContentDatabaseRow;
  now: string;
}) {
  if (args.database.systemRole === "files") {
    await ensureFilesSystemPropertyDefinitions({
      database: args.database,
      now: args.now,
    });
    return;
  }
  const db = getDb();
  const sources = await readDatabaseSourceNames(db, args.database.id);
  if (sources.length < 2) return;

  const [existing] = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, args.database.id),
        eq(schema.documentPropertyDefinitions.name, SOURCE_PROPERTY_NAME),
        eq(schema.documentPropertyDefinitions.type, "select"),
      ),
    );

  let propertyId: string;
  if (existing) {
    propertyId = existing.id;
  } else {
    propertyId = crypto.randomUUID();
    await withPositionLock(
      propertyDefinitionsPositionScope(args.database.id),
      async () => {
        const [maxPos] = await db
          .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
          .from(schema.documentPropertyDefinitions)
          .where(
            eq(schema.documentPropertyDefinitions.databaseId, args.database.id),
          );
        await db.insert(schema.documentPropertyDefinitions).values({
          id: propertyId,
          ownerEmail: args.database.ownerEmail,
          orgId: args.database.orgId,
          databaseId: args.database.id,
          name: SOURCE_PROPERTY_NAME,
          type: "select",
          visibility: "always_show",
          optionsJson: serializePropertyOptions({
            options: sourcePropertyOptionsForSources(sources, []),
          }),
          position: nextAppendPosition(maxPos?.max),
          createdAt: args.now,
          updatedAt: args.now,
        });
      },
    );
  }

  // As in materializeSourceFieldPropertyValues, the scan runs without the
  // lock and only finds the rows to look at. Under the lock the column's
  // options and those rows' Source are both worked out again from the
  // sources, links and memberships as they are now. So a row moved to another
  // source, or one whose source was attached, since the scan isn't set back,
  // and every Source value has its option. A row the scan found correct can
  // still move before the lock, so the scan runs again after each locked pass,
  // until one finds nothing to change. The options are set first, under the
  // lock, so a fill always ends on such a scan, and a move after it waits for
  // the next fill, like one made after this fill returns.
  if (!(await lockedSourcePropertyPass(args, propertyId, []))) return;
  for (let pass = 0; pass < SOURCE_FILL_MAX_PASSES; pass += 1) {
    const scanSources = await readDatabaseSourceNames(db, args.database.id);
    if (scanSources.length < 2) return;
    const candidates = await sourcePropertyWrites(
      db,
      args,
      propertyId,
      scanSources,
      null,
    );
    if (candidates.length === 0) return;
    const stillFilled = await lockedSourcePropertyPass(
      args,
      propertyId,
      candidates.map((write) => write.documentId),
    );
    if (!stillFilled) return;
  }
}

/** Scans the Source fill makes before it leaves later moves to the next fill. */
const SOURCE_FILL_MAX_PASSES = 3;

/**
 * Under the collection's lock, sets the Source column's options and these
 * rows' Source from the sources as they are now. False when the collection
 * no longer has two sources or the column is gone, so nothing was written.
 */
async function lockedSourcePropertyPass(
  args: { database: ContentDatabaseRow; now: string },
  propertyId: string,
  documentIds: string[],
): Promise<boolean> {
  return getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ReturnType<typeof getDb>;
    await lockContentDatabaseMutation(tx, args.database.id);
    const currentSources = await readDatabaseSourceNames(tx, args.database.id);
    if (currentSources.length < 2) return false;
    const definitions = schema.documentPropertyDefinitions;
    const definition = firstRow(
      await tx
        .select({ optionsJson: definitions.optionsJson })
        .from(definitions)
        .where(eq(definitions.id, propertyId)),
    );
    if (!definition) return false;
    const currentOptions =
      parsePropertyOptions(definition.optionsJson).options ?? [];
    await tx
      .update(definitions)
      .set({
        optionsJson: serializePropertyOptions({
          options: keepRuledOptions(
            await columnRuleDefinitions(tx, args.database.id),
            propertyId,
            currentOptions,
            sourcePropertyOptionsForSources(currentSources, currentOptions),
          ),
        }),
        updatedAt: args.now,
      })
      .where(eq(definitions.id, propertyId));
    if (documentIds.length > 0) {
      await upsertSourcePropertyValues(
        tx,
        await sourcePropertyWrites(
          tx,
          args,
          propertyId,
          currentSources,
          documentIds,
        ),
      );
    }
    return true;
  });
}

/** A collection's sources, oldest first, as the Source column lists them. */
function readDatabaseSourceNames(
  db: ReturnType<typeof getDb>,
  databaseId: string,
) {
  return db
    .select({
      id: schema.contentDatabaseSources.id,
      sourceName: schema.contentDatabaseSources.sourceName,
    })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.databaseId, databaseId))
    .orderBy(asc(schema.contentDatabaseSources.createdAt));
}

/**
 * The writes that would set these rows' Source, every row's when documentIds
 * is null: the source that owns the row, else Local.
 */
async function sourcePropertyWrites(
  db: ReturnType<typeof getDb>,
  args: { database: ContentDatabaseRow; now: string },
  propertyId: string,
  sources: Array<{ id: string }>,
  documentIds: string[] | null,
): Promise<(typeof schema.documentPropertyValues.$inferInsert)[]> {
  const links = schema.contentDatabaseSourceRows;
  const items = schema.contentDatabaseItems;
  const ownerSourceIdByDocumentId = new Map<string, string>();
  const memberIds: string[] = [];
  for (const idChunk of documentIds
    ? chunks(documentIds, idChunkSize())
    : [null]) {
    for (const link of await db
      .select({ documentId: links.documentId, sourceId: links.sourceId })
      .from(links)
      .where(
        and(
          inArray(
            links.sourceId,
            sources.map((source) => source.id),
          ),
          idChunk ? inArray(links.documentId, idChunk) : undefined,
        ),
      )) {
      if (link.documentId)
        ownerSourceIdByDocumentId.set(link.documentId, link.sourceId);
    }
    for (const item of await db
      .select({ documentId: items.documentId })
      .from(items)
      .where(
        and(
          eq(items.databaseId, args.database.id),
          idChunk ? inArray(items.documentId, idChunk) : undefined,
        ),
      ))
      memberIds.push(item.documentId);
  }
  const stored = await readStoredSourceFieldValues(
    db,
    [propertyId],
    documentIds,
  );
  return memberIds.flatMap((documentId) => {
    const valueJson = serializePropertyValue(
      ownerSourceIdByDocumentId.get(documentId) ?? SOURCE_LOCAL_OPTION_ID,
    );
    const current = stored.get(`${documentId}\0${propertyId}`);
    if (current?.valueJson === valueJson) return [];
    return [
      {
        id: current?.id ?? crypto.randomUUID(),
        ownerEmail: current?.ownerEmail ?? args.database.ownerEmail,
        documentId,
        propertyId,
        valueJson,
        createdAt: current?.createdAt ?? args.now,
        updatedAt: args.now,
      },
    ];
  });
}

export async function getSourceRows(sourceId: string) {
  const db = getDb();
  return db
    .select()
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId));
}

export async function listDatabasePropertiesAndItems(
  databaseId: string,
  options: { limit?: number; offset?: number; documentIds?: string[] } = {},
) {
  const { getContentDatabaseResponse } = await import("./_database-utils.js");
  return getContentDatabaseResponse(databaseId, {
    ...options,
    includeSources: false,
  });
}

export async function sourceSetupPayload(
  databaseId: string,
  options: { limit?: number; offset?: number; documentIds?: string[] } = {},
) {
  const [properties, response] = await Promise.all([
    listPropertiesForDatabase(databaseId),
    listDatabasePropertiesAndItems(databaseId, options),
  ]);
  return { properties, response };
}

export async function updateSourceRefreshTimestamps(
  sourceId: string,
  now: string,
) {
  const db = getDb();
  await db
    .update(schema.contentDatabaseSources)
    .set({
      syncState: "idle",
      freshness: "fresh",
      lastRefreshedAt: now,
      lastSourceUpdatedAt: now,
      lastError: null,
      updatedAt: now,
    })
    .where(eq(schema.contentDatabaseSources.id, sourceId));
  await db
    .update(schema.contentDatabaseSourceRows)
    .set({
      syncState: "idle",
      freshness: "fresh",
      lastSyncedAt: now,
      lastSourceUpdatedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId));
  await db
    .update(schema.contentDatabaseSourceFields)
    .set({
      freshness: "fresh",
      lastSyncedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.contentDatabaseSourceFields.sourceId, sourceId));
}

export async function propertyForMockChange(args: {
  item: ContentDatabaseItem;
  propertyId?: string;
}) {
  const properties = args.item.properties;
  return (
    properties.find((property) => property.definition.id === args.propertyId) ??
    properties.find(
      (property) =>
        property.editable &&
        property.definition.type !== "formula" &&
        property.definition.type !== "rollup",
    ) ??
    null
  );
}

export async function listSourceFieldMappingsForPropertyIds(
  sourceId: string,
  propertyIds: string[],
) {
  if (propertyIds.length === 0) return [];
  const db = getDb();
  return db
    .select()
    .from(schema.contentDatabaseSourceFields)
    .where(
      and(
        eq(schema.contentDatabaseSourceFields.sourceId, sourceId),
        inArray(schema.contentDatabaseSourceFields.propertyId, propertyIds),
      ),
    );
}
