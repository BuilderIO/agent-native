import {
  table,
  text,
  integer,
  bigint,
  now,
  ownableColumns,
  createSharesTable,
  index,
  uniqueIndex,
} from "@agent-native/core/db/schema";
import { sql } from "drizzle-orm";
import { boolean } from "drizzle-orm/pg-core";

export const documents = table("documents", {
  id: text("id").primaryKey(),
  spaceId: text("space_id"),
  parentId: text("parent_id"),
  title: text("title").notNull().default("Untitled"),
  content: text("content").notNull().default(""),
  bodyRevision: integer("body_revision").notNull().default(0),
  collabBodyRevision: integer("collab_body_revision"),
  liveBodySwitchedAt: text("live_body_switched_at"),
  // Set when someone sent the page back to its legacy writer, so the backfill
  // leaves it there; a switch to the live copy clears it.
  liveBodyOptedOutAt: text("live_body_opted_out_at"),
  // `_collab_docs.version` the stored body was last derived from.
  liveCopyVersion: integer("live_copy_version"),
  description: text("description").notNull().default(""),
  icon: text("icon"),
  position: integer("position").notNull().default(0),
  isFavorite: integer("is_favorite").notNull().default(0),
  hideFromSearch: integer("hide_from_search").notNull().default(0),
  // 1 when a person has set agents to Can comment on this page.
  agentTextLocked: integer("agent_text_locked").notNull().default(0),
  fullWidth: integer("full_width").notNull().default(0),
  sourceMode: text("source_mode"),
  sourceKind: text("source_kind"),
  sourcePath: text("source_path"),
  sourceRootPath: text("source_root_path"),
  sourceUpdatedAt: text("source_updated_at"),
  sourceWriteMode: text("source_write_mode"),
  creationRequestDigest: text("creation_request_digest"),
  creationCreativeContext: text("creation_creative_context"),
  trashedAt: text("trashed_at"),
  trashRootId: text("trash_root_id"),
  trashedBy: text("trashed_by"),
  trashOrigin: text("trash_origin"),
  trashParentId: text("trash_parent_id"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  ...ownableColumns(),
});

export const privateIconReferences = table(
  "content_private_icon_references",
  {
    elementType: text("element_type").notNull(),
    elementId: text("element_id").notNull(),
    assetId: text("asset_id").notNull(),
    documentId: text("document_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (reference) => [
    uniqueIndex("content_private_icon_reference_element_unique").on(
      reference.elementType,
      reference.elementId,
    ),
    index("content_private_icon_reference_asset_idx").on(reference.assetId),
    index("content_private_icon_reference_document_idx").on(
      reference.documentId,
    ),
  ],
);

/**
 * Which pages carry each private image (`@agent-native/core/private-media`).
 * A row exists only after the page's editor uploaded the image there, or
 * saved it into the page while already able to see it elsewhere. A reader
 * gets the image when they can view a live page that has a row and whose
 * body still contains the image's link.
 */
export const privateMediaReferences = table(
  "content_private_media_references",
  {
    mediaId: text("media_id").notNull(),
    documentId: text("document_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (reference) => [
    uniqueIndex("content_private_media_reference_unique").on(
      reference.documentId,
      reference.mediaId,
    ),
    index("content_private_media_reference_media_idx").on(reference.mediaId),
  ],
);

export const analyticsChartCitations = table(
  "content_analytics_chart_citations",
  {
    documentId: text("document_id").notNull(),
    dashboardId: text("dashboard_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (citation) => [
    uniqueIndex("content_analytics_chart_citation_unique").on(
      citation.documentId,
      citation.dashboardId,
    ),
    index("content_analytics_chart_citation_dashboard_idx").on(
      citation.dashboardId,
    ),
  ],
);

export const pageLinks = table(
  "content_page_links",
  {
    sourceDocumentId: text("source_document_id").notNull(),
    targetDocumentId: text("target_document_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (link) => [
    uniqueIndex("content_page_link_unique").on(
      link.sourceDocumentId,
      link.targetDocumentId,
    ),
    index("content_page_link_target_idx").on(link.targetDocumentId),
  ],
);

export const pageNames = table(
  "content_page_names",
  {
    documentId: text("document_id").notNull(),
    nameKey: text("name_key").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (row) => [
    uniqueIndex("content_page_name_unique").on(row.documentId, row.nameKey),
    index("content_page_name_key_idx").on(row.nameKey),
  ],
);

export const contentSpaces = table(
  "content_spaces",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    filesDatabaseId: text("files_database_id").notNull(),
    createdBy: text("created_by").notNull(),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (space) => [
    uniqueIndex("content_spaces_files_database_unique").on(
      space.filesDatabaseId,
    ),
    index("content_spaces_owner_org_idx").on(space.ownerEmail, space.orgId),
    index("content_spaces_org_idx").on(space.orgId),
  ],
);

export const contentSpaceCatalogItems = table(
  "content_space_catalog_items",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    catalogDatabaseId: text("catalog_database_id").notNull(),
    databaseItemId: text("database_item_id").notNull(),
    documentId: text("document_id").notNull(),
    spaceId: text("space_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (catalogItem) => [
    uniqueIndex("content_space_catalog_items_catalog_space_unique").on(
      catalogItem.catalogDatabaseId,
      catalogItem.spaceId,
    ),
    uniqueIndex("content_space_catalog_items_catalog_item_unique").on(
      catalogItem.catalogDatabaseId,
      catalogItem.databaseItemId,
    ),
    index("content_space_catalog_items_owner_catalog_idx").on(
      catalogItem.ownerEmail,
      catalogItem.catalogDatabaseId,
    ),
    index("content_space_catalog_items_space_idx").on(catalogItem.spaceId),
  ],
);

export const documentVersions = table(
  "document_versions",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    documentId: text("document_id").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    bodyRevision: integer("body_revision"),
    chatContext: text("chat_context"),
    actorEmail: text("actor_email"),
    actorKind: text("actor_kind"),
    origin: text("origin"),
    groupKind: text("group_kind"),
    groupId: text("group_id"),
    operation: text("operation"),
    checkpointKind: text("checkpoint_kind"),
    name: text("name"),
    namedBy: text("named_by"),
    namedAt: text("named_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at"),
  },
  (version) => [
    index("document_versions_owner_document_created_idx").on(
      version.ownerEmail,
      version.documentId,
      version.createdAt,
      version.id,
    ),
    index("document_versions_owner_document_group_idx").on(
      version.ownerEmail,
      version.documentId,
      version.groupId,
      version.createdAt,
      version.id,
    ),
    index("document_versions_owner_document_body_revision_idx").on(
      version.ownerEmail,
      version.documentId,
      version.bodyRevision,
    ),
    uniqueIndex("document_versions_owner_document_name_unique")
      .on(version.ownerEmail, version.documentId, sql`lower(${version.name})`)
      .where(sql`${version.name} IS NOT NULL`),
  ],
);

/**
 * Where an imported page came from. The original file stays in private blob
 * storage for the page's lifetime so a better importer can re-run it. Undo
 * compares the page's state with what the import wrote before trashing it, and
 * a retried import must match the request that wrote these rows.
 */
export const documentImports = table(
  "document_imports",
  {
    documentId: text("document_id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    importId: text("import_id").notNull(),
    requestSha256: text("request_sha256").notNull(),
    sourceName: text("source_name").notNull(),
    sourceFormat: text("source_format").notNull(),
    sourceBytes: integer("source_bytes").notNull(),
    sourceSha256: text("source_sha256").notNull(),
    originalBlob: text("original_blob").notNull(),
    importedTitle: text("imported_title").notNull(),
    importedStateSha256: text("imported_state_sha256").notNull(),
    reportJson: text("report_json").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (row) => [index("document_imports_import_idx").on(row.importId)],
);

export const documentPreviewDrafts = table(
  "document_preview_drafts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull().default(""),
    documentId: text("document_id").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    baseDocumentUpdatedAt: text("base_document_updated_at"),
    baseContentHash: text("base_content_hash"),
    loadedContentWasEmpty: integer("loaded_content_was_empty")
      .notNull()
      .default(0),
    deferredReason: text("deferred_reason"),
    editorSessionId: text("editor_session_id"),
    editGeneration: integer("edit_generation"),
    version: integer("version").notNull().default(1),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (draft) => [
    uniqueIndex("document_preview_drafts_owner_org_document_unique").on(
      draft.ownerEmail,
      draft.orgId,
      draft.documentId,
    ),
    index("document_preview_drafts_owner_org_document_idx").on(
      draft.ownerEmail,
      draft.orgId,
      draft.documentId,
    ),
  ],
);

export const documentPreviewDraftSettlements = table(
  "document_preview_draft_settlements",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull().default(""),
    documentId: text("document_id").notNull(),
    editorSessionId: text("editor_session_id").notNull(),
    settledGeneration: integer("settled_generation").notNull(),
    discardedGeneration: integer("discarded_generation"),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (settlement) => [
    uniqueIndex("document_preview_draft_settlements_scope_unique").on(
      settlement.ownerEmail,
      settlement.orgId,
      settlement.documentId,
      settlement.editorSessionId,
    ),
    index("document_preview_draft_settlements_document_idx").on(
      settlement.ownerEmail,
      settlement.orgId,
      settlement.documentId,
    ),
  ],
);

export const documentComments = table(
  "document_comments",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    documentId: text("document_id").notNull(),
    threadId: text("thread_id").notNull(),
    parentId: text("parent_id"),
    content: text("content").notNull(),
    quotedText: text("quoted_text"),
    anchorPrefix: text("anchor_prefix"),
    anchorSuffix: text("anchor_suffix"),
    anchorStartOffset: integer("anchor_start_offset"),
    /**
     * A thread on one Property value rather than body text. Set on the root
     * comment only; the name and value are what they were when it was written,
     * so the thread keeps its meaning after the value changes or the Property
     * is deleted.
     */
    propertyId: text("property_id"),
    propertyName: text("property_name"),
    propertyValue: text("property_value"),
    /**
     * The Blocks field tab a thread sits in, when it isn't the page body. Null
     * means the body, so comments written before tabs had comments stay there.
     * Set on every comment in the thread (replies copy the root's); the name is
     * what the field was called when the thread started, so a deleted tab's
     * threads still read as that tab.
     */
    fieldId: text("field_id"),
    fieldName: text("field_name"),
    /**
     * The block a thread is about as a whole, such as a video, on its root
     * comment; such a thread quotes no text. The type names the block after
     * it is deleted.
     */
    blockId: text("block_id"),
    blockType: text("block_type"),
    mentionsJson: text("mentions_json"),
    authorEmail: text("author_email").notNull(),
    authorName: text("author_name"),
    submissionSource: text("submission_source"),
    submissionRunId: text("submission_run_id"),
    submissionThreadId: text("submission_thread_id"),
    actorKind: text("actor_kind"),
    authorModel: text("author_model"),
    authorEffort: text("author_effort"),
    /**
     * The MCP host an outside agent said it was, as a connect host id such as
     * `claude-code`, on a comment it posted over MCP.
     */
    authorClient: text("author_client"),
    attachmentsJson: text("attachments_json"),
    resolved: integer("resolved").notNull().default(0),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    notionCommentId: text("notion_comment_id"),
    notionDiscussionId: text("notion_discussion_id"),
  },
  (comment) => [
    index("document_comments_document_idx").on(
      comment.documentId,
      comment.ownerEmail,
    ),
  ],
);

/**
 * One person's emoji reaction on one Page comment. Access follows the
 * comment's document; a person reacts with each emoji at most once.
 */
export const documentCommentReactions = table(
  "document_comment_reactions",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    documentId: text("document_id").notNull(),
    commentId: text("comment_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    reaction: text("reaction").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (reaction) => [
    uniqueIndex("document_comment_reactions_actor_unique").on(
      reaction.commentId,
      reaction.actorEmail,
      reaction.reaction,
    ),
    index("document_comment_reactions_document_idx").on(
      reaction.ownerEmail,
      reaction.documentId,
    ),
  ],
);

export const commentAiRequests = table(
  "comment_ai_requests",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    requesterEmail: text("requester_email").notNull(),
    documentId: text("document_id").notNull(),
    threadId: text("thread_id").notNull(),
    rootCommentId: text("root_comment_id").notNull(),
    fieldId: text("field_id").notNull(),
    intent: text("intent").notNull(),
    submittedMode: text("submitted_mode").notNull().default("reply"),
    instructions: text("instructions").notNull().default(""),
    submittedProvider: text("submitted_provider"),
    submittedModel: text("submitted_model"),
    submittedEngine: text("submitted_engine"),
    classificationThreadId: text("classification_thread_id"),
    classificationTurnId: text("classification_turn_id"),
    continuationOfRequestId: text("continuation_of_request_id"),
    status: text("status").notNull().default("queued"),
    threadDigest: text("thread_digest").notNull(),
    snapshotJson: text("snapshot_json").notNull(),
    baseRevision: text("base_revision").notNull(),
    suggestionRevision: text("suggestion_revision").notNull(),
    runId: text("run_id"),
    agentThreadId: text("agent_thread_id"),
    agentTurnId: text("agent_turn_id"),
    submittedThreadDigest: text("submitted_thread_digest"),
    submittedSnapshotJson: text("submitted_snapshot_json"),
    model: text("model"),
    engine: text("engine"),
    activeAttemptId: text("active_attempt_id"),
    attemptCount: integer("attempt_count").notNull().default(0),
    resultJson: text("result_json"),
    payloadJson: text("payload_json"),
    errorCode: text("error_code"),
    error: text("error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (request) => [
    uniqueIndex("comment_ai_requests_active_thread_idx")
      .on(request.documentId, request.threadId, request.requesterEmail)
      .where(
        sql`${request.status} IN ('classifying', 'classified', 'queued', 'running')`,
      ),
    uniqueIndex("comment_ai_requests_active_comment_idx")
      .on(request.documentId, request.rootCommentId)
      .where(
        sql`${request.status} IN ('classifying', 'classified', 'queued', 'running', 'refreshing')`,
      ),
    index("comment_ai_requests_document_requester_idx").on(
      request.documentId,
      request.requesterEmail,
    ),
  ],
);

export const commentAiAttempts = table(
  "comment_ai_attempts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    requestId: text("request_id").notNull(),
    attemptNumber: integer("attempt_number").notNull(),
    status: text("status").notNull().default("reasoning"),
    sourceRevision: text("source_revision").notNull(),
    suggestionRevision: text("suggestion_revision").notNull(),
    threadDigest: text("thread_digest").notNull(),
    snapshotJson: text("snapshot_json").notNull(),
    payloadJson: text("payload_json"),
    runId: text("run_id"),
    model: text("model"),
    errorCode: text("error_code"),
    error: text("error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (attempt) => [
    uniqueIndex("comment_ai_attempts_request_number_unique").on(
      attempt.requestId,
      attempt.attemptNumber,
    ),
    index("comment_ai_attempts_request_idx").on(attempt.requestId),
  ],
);

export const documentSyncLinks = table("document_sync_links", {
  documentId: text("document_id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  provider: text("provider").notNull().default("notion"),
  remotePageId: text("remote_page_id").notNull(),
  state: text("state").notNull().default("linked"),
  lastSyncedAt: text("last_synced_at"),
  lastPulledRemoteUpdatedAt: text("last_pulled_remote_updated_at"),
  lastPushedLocalUpdatedAt: text("last_pushed_local_updated_at"),
  lastKnownRemoteUpdatedAt: text("last_known_remote_updated_at"),
  lastSyncedContentHash: text("last_synced_content_hash"),
  lastError: text("last_error"),
  warningsJson: text("warnings_json"),
  hasConflict: integer("has_conflict").notNull().default(0),
  syncComments: integer("sync_comments").notNull().default(0),
  // Best-effort cross-instance claim: set to "now" (ISO) by pull/push right
  // before making Notion API calls, cleared afterward. A conditional UPDATE
  // (claim only succeeds if unset or stale) keeps two concurrent syncs for
  // the same document — different tabs, different serverless instances —
  // from racing Notion mutations against each other and corrupting the
  // stored baseline. Best-effort because it does not serialize writes from
  // hosts that skip the claim (e.g. legacy in-flight calls); it narrows the
  // race window rather than eliminating it outright.
  syncClaimedAt: text("sync_claimed_at"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const builderDocSidecars = table("builder_doc_sidecars", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  orgId: text("org_id"),
  documentId: text("document_id").notNull(),
  path: text("path").notNull(),
  content: text("content").notNull(),
  contentHash: text("content_hash").notNull(),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const documentPropertyDefinitions = table(
  "document_property_definitions",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    databaseId: text("database_id"),
    systemRole: text("system_role"),
    name: text("name").notNull(),
    type: text("type").notNull(),
    description: text("description").notNull().default(""),
    icon: text("icon"),
    visibility: text("visibility").notNull().default("always_show"),
    optionsJson: text("options_json").notNull().default("{}"),
    position: integer("position").notNull().default(0),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (property) => [
    uniqueIndex("document_property_definitions_database_system_role_unique").on(
      property.databaseId,
      property.systemRole,
    ),
  ],
);

export const contentDatabases = table(
  "content_databases",
  {
    id: text("id").primaryKey(),
    spaceId: text("space_id"),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    documentId: text("document_id").notNull(),
    ownerDocumentId: text("owner_document_id"),
    ownerBlockId: text("owner_block_id"),
    title: text("title").notNull().default("Untitled database"),
    systemRole: text("system_role"),
    naturalKeyPropertyId: text("natural_key_property_id"),
    viewConfigJson: text("view_config_json").notNull().default("{}"),
    filesSystemPropertiesSeeded: integer("files_system_properties_seeded")
      .notNull()
      .default(0),
    // Single source of truth for the primary "Content" Blocks field — the one
    // backed by `documents.content`. A DB-enforced single-primary invariant: at
    // most one property id lives here, so two concurrent seeds can never produce
    // two aliasing primaries. NULL means there is currently no primary Blocks
    // field (never seeded, or the primary was intentionally deleted).
    primaryBlocksPropertyId: text("primary_blocks_property_id"),
    blocksSeeded: integer("blocks_seeded").notNull().default(0),
    deletedAt: text("deleted_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (database) => [
    uniqueIndex("content_databases_space_system_role_unique").on(
      database.spaceId,
      database.systemRole,
    ),
    index("content_databases_document_idx").on(database.documentId),
  ],
);

export const contentDatabaseItems = table(
  "content_database_items",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    databaseId: text("database_id").notNull(),
    documentId: text("document_id").notNull(),
    position: integer("position").notNull().default(0),
    bodyHydrationStatus: text("body_hydration_status")
      .notNull()
      .default("hydrated"),
    bodyHydrationAttemptedAt: text("body_hydration_attempted_at"),
    bodyHydrationError: text("body_hydration_error"),
    bodyHydrationVersion: text("body_hydration_version"),
    bodyHydrationReason: text("body_hydration_reason"),
    bodyHydrationProviderStatus: text("body_hydration_provider_status"),
    bodyHydrationAttemptCount: integer("body_hydration_attempt_count")
      .notNull()
      .default(0),
    bodyHydrationRetryable: integer("body_hydration_retryable"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (item) => [
    uniqueIndex("content_database_items_database_document_unique").on(
      item.databaseId,
      item.documentId,
    ),
  ],
);

export const contentDatabaseItemKeyClaims = table(
  "content_database_item_key_claims",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    databaseId: text("database_id").notNull(),
    propertyId: text("property_id").notNull(),
    keyValueJson: text("key_value_json").notNull(),
    itemId: text("item_id").notNull(),
    documentId: text("document_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (claim) => [
    uniqueIndex(
      "content_database_item_key_claims_database_property_value_unique",
    ).on(claim.databaseId, claim.propertyId, claim.keyValueJson),
    uniqueIndex(
      "content_database_item_key_claims_database_property_document_unique",
    ).on(claim.databaseId, claim.propertyId, claim.documentId),
  ],
);

export const contentDatabaseBodyHydrationQueue = table(
  "content_database_body_hydration_queue",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    sourceId: text("source_id").notNull(),
    databaseItemId: text("database_item_id").notNull(),
    documentId: text("document_id").notNull(),
    sourceRowId: text("source_row_id").notNull(),
    sourceTable: text("source_table").notNull(),
    sourceEntryJson: text("source_entry_json").notNull().default("{}"),
    priority: integer("priority").notNull().default(10),
    attempts: integer("attempts").notNull().default(0),
    lastAttemptedAt: text("last_attempted_at"),
    lastError: text("last_error"),
    nextAttemptAt: text("next_attempt_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const contentTrashPurgePlans = table(
  "content_trash_purge_plans",
  {
    id: text("id").primaryKey(),
    actorEmail: text("actor_email").notNull(),
    orgId: text("org_id"),
    mode: text("mode").notNull(),
    spaceId: text("space_id"),
    filtersJson: text("filters_json").notNull().default("{}"),
    state: text("state").notNull().default("ready"),
    scopeTokenHash: text("scope_token_hash").notNull(),
    eligibleCount: integer("eligible_count").notNull().default(0),
    blockedCount: integer("blocked_count").notNull().default(0),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (plan) => [index("content_trash_purge_plans_actor_idx").on(plan.actorEmail)],
);

export const contentTrashPurgePlanItems = table(
  "content_trash_purge_plan_items",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id").notNull(),
    unitId: text("unit_id").notNull(),
    rootDocumentId: text("root_document_id").notNull(),
    documentId: text("document_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    title: text("title").notNull(),
    spaceId: text("space_id"),
    expectedTrashedAt: text("expected_trashed_at").notNull(),
    expectedParentId: text("expected_parent_id"),
    expectedScopeFingerprint: text("expected_scope_fingerprint").notNull(),
    ancestorUnitIdsJson: text("ancestor_unit_ids_json").notNull().default("[]"),
    survivorEffect: text("survivor_effect"),
    eligibility: text("eligibility").notNull(),
    blocker: text("blocker"),
    outcome: text("outcome").notNull().default("pending"),
    outcomeDetail: text("outcome_detail"),
    completedAt: text("completed_at"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (item) => [
    uniqueIndex("content_trash_purge_plan_items_plan_document_unique").on(
      item.planId,
      item.documentId,
    ),
    index("content_trash_purge_plan_items_plan_unit_idx").on(
      item.planId,
      item.unitId,
    ),
  ],
);

export const contentTrashPurgeOperations = table(
  "content_trash_purge_operations",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    orgId: text("org_id"),
    idempotencyKey: text("idempotency_key").notNull(),
    status: text("status").notNull().default("queued"),
    eligibleCount: integer("eligible_count").notNull().default(0),
    deletedCount: integer("deleted_count").notNull().default(0),
    blockedCount: integer("blocked_count").notNull().default(0),
    conflictedCount: integer("conflicted_count").notNull().default(0),
    leaseToken: text("lease_token"),
    leaseExpiresAt: text("lease_expires_at"),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    completedAt: text("completed_at"),
  },
  (operation) => [
    uniqueIndex("content_trash_purge_operations_actor_key_unique").on(
      operation.actorEmail,
      operation.idempotencyKey,
    ),
    uniqueIndex("content_trash_purge_operations_plan_unique").on(
      operation.planId,
    ),
    index("content_trash_purge_operations_plan_idx").on(operation.planId),
  ],
);

export const contentDatabaseSources = table("content_database_sources", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  orgId: text("org_id"),
  databaseId: text("database_id").notNull(),
  sourceType: text("source_type").notNull(),
  sourceName: text("source_name").notNull(),
  sourceTable: text("source_table").notNull(),
  syncState: text("sync_state").notNull().default("linked"),
  freshness: text("freshness").notNull().default("unknown"),
  capabilitiesJson: text("capabilities_json").notNull().default("{}"),
  metadataJson: text("metadata_json").notNull().default("{}"),
  lastRefreshedAt: text("last_refreshed_at"),
  lastSourceUpdatedAt: text("last_source_updated_at"),
  lastError: text("last_error"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const contentDatabaseSourceFields = table(
  "content_database_source_fields",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    sourceId: text("source_id").notNull(),
    propertyId: text("property_id"),
    localFieldKey: text("local_field_key").notNull(),
    sourceFieldKey: text("source_field_key").notNull(),
    sourceFieldLabel: text("source_field_label").notNull(),
    sourceFieldType: text("source_field_type").notNull(),
    mappingType: text("mapping_type").notNull().default("property"),
    writeOwner: text("write_owner").notNull().default("local"),
    readOnly: integer("read_only").notNull().default(0),
    provenance: text("provenance").notNull().default("local"),
    freshness: text("freshness").notNull().default("unknown"),
    lastSyncedAt: text("last_synced_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const contentDatabaseSourceRows = table("content_database_source_rows", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  sourceId: text("source_id").notNull(),
  databaseItemId: text("database_item_id").notNull(),
  documentId: text("document_id").notNull(),
  sourceRowId: text("source_row_id").notNull(),
  sourceQualifiedId: text("source_qualified_id").notNull(),
  sourceDisplayKey: text("source_display_key").notNull(),
  sourceValuesJson: text("source_values_json").notNull().default("{}"),
  provenance: text("provenance").notNull().default("source"),
  syncState: text("sync_state").notNull().default("linked"),
  freshness: text("freshness").notNull().default("unknown"),
  lastSyncedAt: text("last_synced_at"),
  lastSourceUpdatedAt: text("last_source_updated_at"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const contentDatabaseSourceChangeSets = table(
  "content_database_source_change_sets",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    sourceId: text("source_id").notNull(),
    databaseItemId: text("database_item_id"),
    documentId: text("document_id"),
    kind: text("kind").notNull().default("field_update"),
    direction: text("direction").notNull().default("incoming"),
    state: text("state").notNull().default("proposed"),
    pushMode: text("push_mode"),
    localOnly: integer("local_only").notNull().default(1),
    summary: text("summary").notNull(),
    fieldChangesJson: text("field_changes_json").notNull().default("[]"),
    bodyChangeJson: text("body_change_json"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const contentDatabaseSourceChangeReviews = table(
  "content_database_source_change_reviews",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    sourceId: text("source_id").notNull(),
    changeSetId: text("change_set_id").notNull(),
    reviewerEmail: text("reviewer_email").notNull(),
    decision: text("decision").notNull(),
    stateFrom: text("state_from").notNull(),
    stateTo: text("state_to").notNull(),
    note: text("note"),
    createdAt: text("created_at").notNull().default(now()),
  },
);

export const contentDatabaseSourceExecutions = table(
  "content_database_source_executions",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    sourceId: text("source_id").notNull(),
    changeSetId: text("change_set_id").notNull(),
    adapter: text("adapter").notNull(),
    pushMode: text("push_mode").notNull(),
    state: text("state").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    summary: text("summary").notNull(),
    payloadJson: text("payload_json").notNull().default("{}"),
    attemptToken: text("attempt_token"),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const contentDatabaseBuilderBlobCleanup = table(
  "content_database_builder_blob_cleanup",
  {
    blobReference: text("blob_reference").primaryKey(),
    createdAt: text("created_at").notNull().default(now()),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: text("next_attempt_at")
      .notNull()
      .default("1970-01-01T00:00:00.000Z"),
  },
  (cleanup) => [
    index("content_database_builder_blob_cleanup_due_idx").on(
      cleanup.nextAttemptAt,
      cleanup.createdAt,
    ),
  ],
);

export const contentDatabaseSourceExecutionClaims = table(
  "content_database_source_execution_claims",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    sourceId: text("source_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    executionId: text("execution_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
);

export const contentDatabaseBuilderAutosaves = table(
  "content_database_builder_autosaves",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id").notNull(),
    databaseItemId: text("database_item_id").notNull(),
    documentId: text("document_id").notNull(),
    enabled: integer("enabled").notNull().default(1),
    state: text("state").notNull().default("idle"),
    reason: text("reason"),
    lastError: text("last_error"),
    attemptId: text("attempt_id"),
    claimedEditAt: text("claimed_edit_at"),
    savedEditAt: text("saved_edit_at"),
    lastSavedAt: text("last_saved_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (autosave) => [
    uniqueIndex("content_database_builder_autosaves_source_item_unique").on(
      autosave.sourceId,
      autosave.databaseItemId,
    ),
  ],
);

export const contentDatabaseMigrationReceipts = table(
  "content_database_migration_receipts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    databaseId: text("database_id").notNull(),
    databaseDocumentId: text("database_document_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    planHash: text("plan_hash").notNull(),
    state: text("state").notNull(),
    preDigest: text("pre_digest").notNull(),
    postDigest: text("post_digest").notNull(),
    rollbackJson: text("rollback_json").notNull().default("{}"),
    resultJson: text("result_json").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (receipt) => [
    uniqueIndex("content_database_migration_receipts_database_key_unique").on(
      receipt.databaseId,
      receipt.idempotencyKey,
    ),
    index("content_database_migration_receipts_owner_database_idx").on(
      receipt.ownerEmail,
      receipt.databaseId,
    ),
  ],
);

export const contentDatabaseRowMutationReceipts = table(
  "content_database_row_mutation_receipts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    spaceId: text("space_id").notNull(),
    databaseId: text("database_id").notNull(),
    databaseDocumentId: text("database_document_id").notNull(),
    operation: text("operation").notNull(),
    itemId: text("item_id").notNull(),
    documentId: text("document_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payloadDigest: text("payload_digest").notNull(),
    schemaRevision: text("schema_revision").notNull(),
    preRowRevision: text("pre_row_revision"),
    postRowRevision: text("post_row_revision").notNull(),
    resultJson: text("result_json").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (receipt) => [
    uniqueIndex(
      "content_database_row_mutation_receipts_database_key_unique",
    ).on(receipt.databaseId, receipt.idempotencyKey),
    index("content_database_row_mutation_receipts_owner_database_idx").on(
      receipt.ownerEmail,
      receipt.databaseId,
    ),
    index("content_database_row_mutation_receipts_document_idx").on(
      receipt.documentId,
    ),
  ],
);

export const contentDatabaseSetupReceipts = table(
  "content_database_setup_receipts",
  {
    id: text("id").primaryKey(),
    actorEmail: text("actor_email").notNull(),
    operation: text("operation").notNull(),
    scopeId: text("scope_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payloadDigest: text("payload_digest").notNull(),
    databaseId: text("database_id"),
    resultJson: text("result_json"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (receipt) => [
    uniqueIndex("content_database_setup_receipts_actor_operation_key").on(
      receipt.actorEmail,
      receipt.operation,
      receipt.scopeId,
      receipt.idempotencyKey,
    ),
  ],
);

export const documentEditReceipts = table(
  "document_edit_receipts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    orgId: text("org_id"),
    documentId: text("document_id").notNull(),
    callerScope: text("caller_scope").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payloadDigest: text("payload_digest").notNull(),
    baseRevision: integer("base_revision").notNull(),
    resultRevision: integer("result_revision").notNull(),
    beforeHash: text("before_hash").notNull(),
    afterHash: text("after_hash").notNull(),
    rangesJson: text("ranges_json").notNull().default("[]"),
    actorJson: text("actor_json").notNull().default("{}"),
    resultJson: text("result_json").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (receipt) => [
    uniqueIndex("document_edit_receipts_document_scope_key_unique").on(
      receipt.documentId,
      receipt.callerScope,
      receipt.idempotencyKey,
    ),
    index("document_edit_receipts_owner_document_idx").on(
      receipt.ownerEmail,
      receipt.documentId,
    ),
  ],
);

export const documentBrowserSaveAttempts = table(
  "document_browser_save_attempts",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull().default(""),
    documentId: text("document_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    attemptId: text("attempt_id").notNull(),
    payloadDigest: text("payload_digest").notNull(),
    resultJson: text("result_json").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (attempt) => [
    uniqueIndex("document_browser_save_attempts_scope_unique").on(
      attempt.documentId,
      attempt.actorEmail,
      attempt.orgId,
      attempt.attemptId,
    ),
    index("document_browser_save_attempts_owner_document_idx").on(
      attempt.ownerEmail,
      attempt.documentId,
    ),
  ],
);

export const documentBodyIntents = table(
  "document_body_intents",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull().default(""),
    documentId: text("document_id").notNull(),
    writerId: text("writer_id").notNull(),
    operationId: text("operation_id").notNull(),
    candidateHash: text("candidate_hash"),
    metadataHash: text("metadata_hash"),
    generation: integer("generation"),
    authoredBaseRevision: integer("authored_base_revision").notNull(),
    committedRevision: integer("committed_revision").notNull(),
    displacedCheckpointId: text("displaced_checkpoint_id"),
    affectedBlockIndexesJson: text("affected_block_indexes_json")
      .notNull()
      .default("[]"),
    canonicalChanged: boolean("canonical_changed").notNull().default(false),
    /** The live copy held all of this save's edits when it was stored. */
    liveSynced: boolean("live_synced").notNull().default(false),
    createdAt: text("created_at").notNull().default(now()),
  },
  (intent) => [
    uniqueIndex("document_body_intents_document_writer_operation_unique").on(
      intent.documentId,
      intent.writerId,
      intent.operationId,
    ),
    index("document_body_intents_owner_document_revision_idx").on(
      intent.ownerEmail,
      intent.documentId,
      intent.committedRevision,
    ),
  ],
);

/**
 * For each switched-page commit, how to turn the body it stored back into
 * the one it replaced at `bodyRevision`, so an edit made on a body History
 * never recorded can be placed on it exactly. Bounded per page.
 */
export const documentBodySteps = table(
  "document_body_steps",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    documentId: text("document_id").notNull(),
    bodyRevision: integer("body_revision").notNull(),
    startOffset: integer("start_offset").notNull(),
    endOffset: integer("end_offset").notNull(),
    text: text("text").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (step) => [
    index("document_body_steps_document_revision_idx").on(
      step.documentId,
      step.bodyRevision,
    ),
  ],
);

export const documentPropertyValues = table("document_property_values", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  documentId: text("document_id").notNull(),
  propertyId: text("property_id").notNull(),
  valueJson: text("value_json").notNull().default("null"),
  /**
   * Goes up on every change to the value, set by a database trigger from one
   * shared sequence; NULL until the value first changes. Read it through
   * _property-generations.ts, which treats NULL as 0.
   */
  generation: bigint("generation", { mode: "number" }),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

/**
 * One row per page and property whose value has been deleted, holding a
 * generation from the same sequence as the values. A trigger writes it, so a
 * cleared value can't make an old generation current again; see
 * _property-generations.ts. Its primary key is (document_id, property_id);
 * deleting a property or collection clears its tombstones by property_id.
 */
export const documentPropertyValueTombstones = table(
  "document_property_value_tombstones",
  {
    documentId: text("document_id").notNull(),
    propertyId: text("property_id").notNull(),
    generation: bigint("generation", { mode: "number" }).notNull(),
  },
  (tombstone) => [
    index("document_property_value_tombstones_property_idx").on(
      tombstone.propertyId,
      tombstone.documentId,
    ),
  ],
);

export const documentBlockFieldContents = table(
  "document_block_field_contents",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    documentId: text("document_id").notNull(),
    propertyId: text("property_id").notNull(),
    content: text("content").notNull().default(""),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const documentBlockFields = table(
  "document_block_fields",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    documentId: text("document_id").notNull(),
    propertyId: text("property_id").notNull(),
    revision: integer("revision").notNull().default(0),
    contentHash: text("content_hash").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (field) => [
    uniqueIndex("document_block_fields_document_property_unique").on(
      field.documentId,
      field.propertyId,
    ),
    index("document_block_fields_owner_document_idx").on(
      field.ownerEmail,
      field.documentId,
    ),
  ],
);

export const documentBlocks = table(
  "document_blocks",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    fieldId: text("field_id").notNull(),
    parentId: text("parent_id"),
    kind: text("kind").notNull(),
    position: integer("position").notNull(),
    sortIndex: integer("sort_index").notNull(),
    addressable: boolean("addressable").notNull().default(true),
    contentHash: text("content_hash").notNull(),
    markdown: text("markdown").notNull().default(""),
    state: text("state").notNull().default("live"),
    deletedAtRevision: integer("deleted_at_revision"),
    recoveredAtRevision: integer("recovered_at_revision"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (block) => [
    index("document_blocks_field_state_sort_idx").on(
      block.fieldId,
      block.state,
      block.sortIndex,
    ),
    index("document_blocks_parent_idx").on(block.parentId),
  ],
);

/**
 * An owner-registered URL that receives a signed POST when something changes
 * on one database's rows or on one page. The signing secret lives in app
 * secrets under `secret_key`; this row keeps only the reference.
 */
export const contentWebhooks = table(
  "content_webhooks",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    /** "database" (every row of `scope_id`) or "document" (one page). */
    scopeType: text("scope_type").notNull(),
    scopeId: text("scope_id").notNull(),
    url: text("url").notNull(),
    eventsJson: text("events_json").notNull(),
    /** Null delivers changes to every property. */
    propertyIdsJson: text("property_ids_json"),
    description: text("description"),
    secretScope: text("secret_scope").notNull(),
    secretScopeId: text("secret_scope_id").notNull(),
    secretKey: text("secret_key").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (webhook) => [
    index("content_webhooks_scope_idx").on(webhook.scopeType, webhook.scopeId),
    index("content_webhooks_creator_idx").on(
      webhook.createdBy,
      webhook.createdAt,
    ),
  ],
);

/**
 * The outbox: one row per event per webhook, written in the same transaction
 * as the change it reports, so an event exists exactly when its change
 * committed. The row id is the event id receivers dedupe on; every retry
 * sends it again.
 */
export const contentWebhookDeliveries = table(
  "content_webhook_deliveries",
  {
    id: text("id").primaryKey(),
    /** BIGSERIAL: for one page and property, a later commit has a larger value. */
    sequence: bigint("sequence", { mode: "number" }),
    webhookId: text("webhook_id").notNull(),
    eventType: text("event_type").notNull(),
    documentId: text("document_id").notNull(),
    databaseId: text("database_id"),
    /** The event body without `id`, `webhookId`, and `sequence`. */
    payloadJson: text("payload_json").notNull(),
    /** "pending" until a 2xx ("delivered") or the last retry ("failed"). */
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: text("next_attempt_at").notNull(),
    leaseToken: text("lease_token"),
    leaseExpiresAt: text("lease_expires_at"),
    lastStatusCode: integer("last_status_code"),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    deliveredAt: text("delivered_at"),
  },
  (delivery) => [
    index("content_webhook_deliveries_due_idx").on(
      delivery.status,
      delivery.nextAttemptAt,
    ),
    index("content_webhook_deliveries_webhook_idx").on(
      delivery.webhookId,
      delivery.sequence,
    ),
    // content_webhook_deliveries_lease_idx, a partial index on pending rows'
    // (webhook_id, lease_expires_at), is in migration 131 only.
    index("content_webhook_deliveries_settled_idx").on(
      delivery.status,
      delivery.updatedAt,
    ),
    index("content_webhook_deliveries_document_idx").on(delivery.documentId),
  ],
);

export const contentColumnFills = table(
  "content_column_fills",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    databaseId: text("database_id").notNull(),
    databaseDocumentId: text("database_document_id").notNull(),
    propertyId: text("property_id").notNull(),
    instruction: text("instruction").notNull(),
    rewrite: boolean("rewrite").notNull().default(false),
    status: text("status").notNull().default("running"),
    total: integer("total").notNull().default(0),
    ruleId: text("rule_id"),
    ruleRunId: text("rule_run_id"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (fill) => [
    index("content_column_fills_database_idx").on(
      fill.databaseId,
      fill.createdAt,
    ),
    index("content_column_fills_status_idx").on(fill.status),
  ],
);

export const contentColumnFillCells = table(
  "content_column_fill_cells",
  {
    fillId: text("fill_id").notNull(),
    documentId: text("document_id").notNull(),
    position: integer("position").notNull(),
    status: text("status").notNull().default("waiting"),
    baseGeneration: bigint("base_generation", { mode: "number" }),
    taskId: text("task_id"),
    agentThreadId: text("agent_thread_id"),
    runId: text("run_id"),
    attempt: integer("attempt").notNull().default(0),
    error: text("error"),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (cell) => [
    uniqueIndex("content_column_fill_cells_cell_idx").on(
      cell.fillId,
      cell.documentId,
    ),
    index("content_column_fill_cells_status_idx").on(
      cell.fillId,
      cell.status,
      cell.position,
    ),
  ],
);

export const contentRules = table(
  "content_rules",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    databaseId: text("database_id").notNull(),
    databaseDocumentId: text("database_document_id").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    version: integer("version").notNull().default(1),
    triggerJson: text("trigger_json").notNull(),
    conditionJson: text("condition_json"),
    actionJson: text("action_json").notNull(),
    pausedReason: text("paused_reason"),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (rule) => [
    index("content_rules_database_idx").on(rule.databaseId, rule.createdAt),
  ],
);

export const contentRuleRuns = table(
  "content_rule_runs",
  {
    id: text("id").primaryKey(),
    ruleId: text("rule_id").notNull(),
    ruleVersion: integer("rule_version").notNull(),
    databaseId: text("database_id").notNull(),
    documentId: text("document_id").notNull(),
    eventType: text("event_type").notNull(),
    actorEmail: text("actor_email"),
    actorKind: text("actor_kind").notNull(),
    timezone: text("timezone"),
    status: text("status").notNull().default("pending"),
    reason: text("reason"),
    lastError: text("last_error"),
    resultJson: text("result_json"),
    repeat: boolean("repeat").notNull().default(false),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: text("next_attempt_at").notNull(),
    // guard:allow-plaintext-secret-column — the claim a worker holds on one rule run, random per claim and cleared when the run settles; it grants no access
    leaseToken: text("lease_token"),
    leaseExpiresAt: text("lease_expires_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    settledAt: text("settled_at"),
  },
  (run) => [
    index("content_rule_runs_due_idx").on(run.status, run.nextAttemptAt),
    index("content_rule_runs_rule_idx").on(run.ruleId, run.createdAt),
    index("content_rule_runs_database_idx").on(run.databaseId, run.createdAt),
    index("content_rule_runs_settled_idx").on(run.status, run.updatedAt),
  ],
);

export const contentPageChecks = table(
  "content_page_checks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id").notNull(),
    createdBy: text("created_by").notNull(),
    sentence: text("sentence").notNull(),
    parts: text("parts").notNull(),
    scope: text("scope").notNull(),
    wordingHash: text("wording_hash").notNull(),
    paused: boolean("paused").notNull().default(false),
    sure: text("sure").notNull().default("balanced"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (check) => [
    index("content_page_checks_document_idx").on(
      check.documentId,
      check.createdAt,
    ),
  ],
);

export const contentPageCheckResults = table(
  "content_page_check_results",
  {
    checkId: text("check_id").notNull(),
    documentId: text("document_id").notNull(),
    placeKey: text("place_key").notNull(),
    wordingHash: text("wording_hash").notNull(),
    textHash: text("text_hash").notNull(),
    finding: text("finding").notNull(),
    parts: text("parts").notNull(),
    checkedBy: text("checked_by").notNull(),
    checkedAt: text("checked_at").notNull().default(now()),
  },
  (result) => [
    uniqueIndex("content_page_check_results_place_idx").on(
      result.checkId,
      result.placeKey,
    ),
    index("content_page_check_results_document_idx").on(result.documentId),
  ],
);

export const contentPageCheckSkips = table(
  "content_page_check_skips",
  {
    checkId: text("check_id").notNull(),
    documentId: text("document_id").notNull(),
    placeKey: text("place_key").notNull(),
    textHash: text("text_hash").notNull(),
    skippedBy: text("skipped_by").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (skip) => [
    uniqueIndex("content_page_check_skips_place_idx").on(
      skip.checkId,
      skip.placeKey,
    ),
    index("content_page_check_skips_document_idx").on(skip.documentId),
  ],
);

export const contentPageCheckUsage = table(
  "content_page_check_usage",
  {
    documentId: text("document_id").notNull(),
    day: text("day").notNull(),
    questions: integer("questions").notNull().default(0),
  },
  (usage) => [
    uniqueIndex("content_page_check_usage_day_idx").on(
      usage.documentId,
      usage.day,
    ),
  ],
);

export const contentForms = table(
  "content_forms",
  {
    databaseId: text("database_id").notNull(),
    viewId: text("view_id").notNull(),
    // guard:allow-plaintext-secret-column — a form's share link code its collection's editors copy again; it lets people answer that form and grants no access to the collection or any account
    linkToken: text("link_token").notNull(),
    canvasDocumentId: text("canvas_document_id"),
    audience: text("audience").notNull().default("signed_in"),
    oneAnswerPerPerson: integer("one_answer_per_person").notNull().default(0),
    acceptingAnswers: integer("accepting_answers").notNull().default(1),
    thankYouMessage: text("thank_you_message").notNull().default(""),
    updatedBy: text("updated_by"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (form) => [
    uniqueIndex("content_forms_view_unique").on(form.databaseId, form.viewId),
    uniqueIndex("content_forms_link_token_unique").on(form.linkToken),
  ],
);

export const contentFormSubmissions = table(
  "content_form_submissions",
  {
    id: text("id").primaryKey(),
    databaseId: text("database_id").notNull(),
    viewId: text("view_id").notNull(),
    documentId: text("document_id").notNull(),
    itemId: text("item_id").notNull(),
    channel: text("channel").notNull(),
    senderKind: text("sender_kind").notNull(),
    senderEmail: text("sender_email"),
    idempotencyKey: text("idempotency_key").notNull(),
    answersDigest: text("answers_digest").notNull(),
    receiptJson: text("receipt_json").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (submission) => [
    uniqueIndex("content_form_submissions_key_unique").on(
      submission.databaseId,
      submission.viewId,
      submission.idempotencyKey,
    ),
    index("content_form_submissions_form_idx").on(
      submission.databaseId,
      submission.viewId,
      submission.createdAt,
    ),
    index("content_form_submissions_sender_idx").on(
      submission.databaseId,
      submission.viewId,
      submission.senderEmail,
    ),
    index("content_form_submissions_document_idx").on(submission.documentId),
  ],
);

export const contentFormDrafts = table(
  "content_form_drafts",
  {
    databaseId: text("database_id").notNull(),
    viewId: text("view_id").notNull(),
    senderEmail: text("sender_email").notNull(),
    answersJson: text("answers_json").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (draft) => [
    uniqueIndex("content_form_drafts_sender_unique").on(
      draft.databaseId,
      draft.viewId,
      draft.senderEmail,
    ),
    index("content_form_drafts_updated_idx").on(draft.updatedAt),
  ],
);

export const t3AgentRequests = table(
  "t3_agent_requests",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    documentId: text("document_id").notNull(),
    threadId: text("thread_id").notNull(),
    commentId: text("comment_id").notNull(),
    agent: text("agent").notNull(),
    t3ThreadId: text("t3_thread_id"),
    t3ThreadTitle: text("t3_thread_title"),
    t3ThreadLink: text("t3_thread_link"),
    baseRunOrdinal: integer("base_run_ordinal"),
    t3RunId: text("t3_run_id"),
    status: text("status").notNull().default("sending"),
    model: text("model"),
    replyCommentId: text("reply_comment_id"),
    error: text("error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (request) => [
    uniqueIndex("t3_agent_requests_comment_idx").on(
      request.commentId,
      request.agent,
    ),
    index("t3_agent_requests_document_owner_idx").on(
      request.documentId,
      request.ownerEmail,
    ),
  ],
);

export const documentShares = createSharesTable("document_shares");
