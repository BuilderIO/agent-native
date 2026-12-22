import {
  bigint,
  table,
  text,
  integer,
  now,
  ownableColumns,
  createSharesTable,
} from "@agent-native/core/db/schema";
import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  jsonb,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
  CapturedElement,
  FrameCaptureScope,
  FrameLocation,
} from "../../shared/app-frames.js";

export const designs = table("designs", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  data: text("data").notNull(),
  dataOperationRevisions: text("data_operation_revisions")
    .notNull()
    .default("{}"),
  liveCollaborationEnabled: boolean("live_collaboration_enabled")
    .notNull()
    .default(false),
  projectType: text("project_type").notNull().default("prototype"),
  designSystemId: text("design_system_id"),
  archivedAt: text("archived_at"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const figUploadResults = table(
  "design_fig_upload_results",
  {
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    ownerEmail: text("owner_email").notNull(),
    uploadId: text("upload_id").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>(),
    expiresAt: text("expires_at").notNull(),
  },
  (row) => [
    primaryKey({ columns: [row.designId, row.ownerEmail, row.uploadId] }),
    index("design_fig_upload_results_expiry").on(row.expiresAt),
  ],
);

export const designShares = createSharesTable("design_shares");

export const designAccessRequests = table("design_access_requests", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  requesterEmail: text("requester_email").notNull(),
  requesterName: text("requester_name").notNull(),
  requestedAt: text("requested_at").notNull().default(now()),
  notifiedAt: text("notified_at"),
  notificationClaimedAt: text("notification_claimed_at"),
});

export const designTemplates = table("design_templates", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category", {
    enum: [
      "ad",
      "one-pager",
      "landing-page",
      "social",
      "presentation",
      "other",
    ],
  })
    .notNull()
    .default("other"),
  sourceDesignId: text("source_design_id"),
  designSystemId: text("design_system_id"),
  data: text("data").notNull().default("{}"),
  width: integer("width"),
  height: integer("height"),
  lockedLayerCount: integer("locked_layer_count").notNull().default(0),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designTemplateShares = createSharesTable("design_template_shares");

export const designTemplateFiles = table("design_template_files", {
  id: text("id").primaryKey(),
  templateId: text("template_id").notNull(),
  filename: text("filename").notNull(),
  content: text("content").notNull(),
  fileType: text("file_type").notNull().default("html"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
});

export const designSystems = table("design_systems", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  data: text("data").notNull(),
  assets: text("assets"),
  customInstructions: text("custom_instructions").notNull().default(""),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designSystemShares = createSharesTable("design_system_shares");

export const designFiles = table("design_files", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  filename: text("filename").notNull(),
  content: text("content").notNull(),
  contentOperationSource: text("content_operation_source"),
  contentOperationRevision: integer("content_operation_revision"),
  contentOperationResultHash: text("content_operation_result_hash"),
  contentOperationRevisions: text("content_operation_revisions")
    .notNull()
    .default("{}"),
  fileType: text("file_type").notNull().default("html"),
  pageId: text("page_id"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
});

export const designPages = table(
  "design_pages",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    createdAt: text("created_at").default(now()),
    updatedAt: text("updated_at").default(now()),
  },
  (t) => [index("design_pages_design_position_idx").on(t.designId, t.position)],
);

export const designVersions = table("design_versions", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  label: text("label"),
  snapshot: text("snapshot").notNull(),
  chatContext: text("chat_context"),
  fileCount: integer("file_count"),
  createdAt: text("created_at").default(now()),
});

export const designContents = table(
  "design_contents",
  {
    designId: text("design_id").notNull(),
    hash: text("hash").notNull(),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (t) => [primaryKey({ columns: [t.designId, t.hash] })],
);

export const designVersionFiles = table(
  "design_version_files",
  {
    versionId: text("version_id").notNull(),
    designId: text("design_id").notNull(),
    entryKind: text("entry_kind").notNull(),
    fileId: text("file_id").notNull(),
    filename: text("filename").notNull(),
    fileType: text("file_type").notNull(),
    fileCreatedAt: text("file_created_at"),
    contentHash: text("content_hash").notNull(),
    source: text("source").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.versionId, t.entryKind, t.fileId] }),
    index("design_version_files_design_hash_idx").on(t.designId, t.contentHash),
  ],
);

export const designLocalhostConnections = table(
  "design_localhost_connections",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    sourceType: text("source_type", { enum: ["localhost"] })
      .notNull()
      .default("localhost"),
    devServerUrl: text("dev_server_url").notNull(),
    bridgeUrl: text("bridge_url"),
    rootPath: text("root_path"),
    routeManifest: text("route_manifest").notNull().default("{}"),
    capabilities: text("capabilities").notNull().default("[]"),
    status: text("status", {
      enum: ["connected", "detected", "manual", "error"],
    })
      .notNull()
      .default("connected"),
    lastSeenAt: text("last_seen_at"),
    /** Read-only credential used by browser preview/bridge-registration calls.
     * It is one-way derived from the filesystem token when not supplied by a
     * newer bridge, so leaking it cannot grant source-file access. */
    previewToken: text("preview_token"),
    bridgeToken: text("bridge_token"),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    createdAt: text("created_at").default(now()),
    updatedAt: text("updated_at").default(now()),
  },
);

export const designMotionBridgeReceiptChallenges = table(
  "design_motion_bridge_receipt_challenges",
  {
    nonce: text("nonce").primaryKey(),
    expiresAt: text("expires_at").notNull(),
    chainId: text("chain_id"),
    receiptHash: text("receipt_hash"),
    createdAt: text("created_at").notNull().default(now()),
  },
);

export const designMotionBridgeRelayChains = table(
  "design_motion_bridge_relay_chains",
  {
    chainId: text("chain_id").primaryKey(),
    actionName: text("action_name").notNull(),
    inputHash: text("input_hash").notNull(),
    expiresAt: text("expires_at").notNull(),
    completedAt: text("completed_at"),
    createdAt: text("created_at").notNull().default(now()),
  },
);

// New tables — additive only; never alter existing tables.
// All ownable tables are read/written through accessFilter / assertAccess.

/**
 * Real-app component metadata indexed from TS prop types, cva/tailwind-variants
 * variants, and Storybook stories. Scoped to one design + source ref.
 */
export const componentIndex = table("component_index", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  sourceRef: text("source_ref"),
  name: text("name").notNull(),
  filePath: text("file_path"),
  exportName: text("export_name"),
  props: text("props"),
  variants: text("variants"),
  stories: text("stories"),
  runtimeSelectors: text("runtime_selectors"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const motionTimeline = table("motion_timeline", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  sourceRef: text("source_ref"),
  filePath: text("file_path"),
  tracks: text("tracks").notNull().default("[]"),
  textDocument: text("text_document"),
  durationMs: integer("duration_ms").notNull().default(300),
  defaultEase: text("default_ease").notNull().default("ease"),
  compiledHash: text("compiled_hash"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designState = table("design_state", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  sourceRef: text("source_ref"),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["state", "fixture", "capture"] })
    .notNull()
    .default("state"),
  breakpoint: text("breakpoint", {
    enum: ["auto", "desktop", "tablet", "mobile"],
  })
    .notNull()
    .default("auto"),
  route: text("route"),
  fixtureData: text("fixture_data"),
  captureData: text("capture_data"),
  previewRef: text("preview_ref"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designLocalhostWriteGrants = table(
  "design_localhost_write_grants",
  {
    id: text("id").primaryKey(),
    designId: text("design_id").notNull(),
    connectionId: text("connection_id").notNull(),
    rootPath: text("root_path").notNull(),
    bridgeToken: text("bridge_token").notNull(),
    grantedUntil: text("granted_until").notNull(),
    createdAt: text("created_at").default(now()),
    ...ownableColumns(),
  },
);

export const designFusionEdits = table("design_fusion_edits", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  screenFileId: text("screen_file_id"),
  instruction: text("instruction").notNull(),
  target: text("target"),
  // unconfirmed: dispatched, but Builder never confirmed the run finished
  // (timed out or cut off); held out of the queue until explicitly retried.
  status: text("status", {
    enum: ["pending", "sent", "unconfirmed", "error", "landed", "missed"],
  })
    .notNull()
    .default("pending"),
  frameId: text("frame_id"),
  change: text("change"),
  batchId: text("batch_id"),
  error: text("error"),
  sentAt: text("sent_at"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designAppRuns = table(
  "design_app_runs",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["prompt", "build", "interact-chat", "reject"],
    }).notNull(),
    requestedBy: text("requested_by").notNull(),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
    outcome: text("outcome", {
      enum: ["running", "completed", "failed", "unconfirmed", "stopped"],
    }).notNull(),
    summary: text("summary"),
    changedFiles: jsonb("changed_files").$type<string[]>(),
    buildBatchId: text("build_batch_id"),
    undoesRunId: text("undoes_run_id"),
  },
  (row) => [
    index("design_app_runs_design_idx").on(row.designId, row.startedAt),
    uniqueIndex("design_app_runs_one_running_build")
      .on(row.designId)
      .where(sql`${row.kind} = 'build' and ${row.outcome} = 'running'`),
  ],
);

export const designFrameCaptures = table(
  "design_frame_captures",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    frameId: text("frame_id").notNull(),
    html: text("html").notNull(),
    elements: jsonb("elements")
      .$type<Record<string, CapturedElement>>()
      .notNull(),
    location: jsonb("location").$type<FrameLocation>().notNull(),
    scope: jsonb("scope").$type<FrameCaptureScope>().notNull(),
    capturedAt: text("captured_at").notNull(),
    capturedAfterRunId: text("captured_after_run_id"),
    capturedBy: text("captured_by").notNull(),
    sourceScreenId: text("source_screen_id"),
  },
  (row) => [
    index("design_frame_captures_frame_idx").on(
      row.designId,
      row.frameId,
      row.capturedAt,
    ),
  ],
);

export const designFrameElementEdits = table(
  "design_frame_element_edits",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    frameId: text("frame_id").notNull(),
    target: text("target").notNull(),
    editedBy: text("edited_by").notNull(),
    editedAt: text("edited_at").notNull(),
  },
  (row) => [
    index("design_frame_element_edits_frame_idx").on(row.frameId, row.editedAt),
  ],
);

export const designAppPreviews = table(
  "design_app_previews",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    branchName: text("branch_name").notNull(),
    branchId: text("branch_id").notNull(),
    commitHash: text("commit_hash").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (row) => [
    index("design_app_previews_design_idx").on(row.designId, row.createdAt),
  ],
);

export const designReviewSnapshot = table("design_review_snapshot", {
  id: text("id").primaryKey(),
  designId: text("design_id").notNull(),
  baseVersionId: text("base_version_id"),
  compareVersionId: text("compare_version_id"),
  sourceRef: text("source_ref"),
  a11yFindings: text("a11y_findings"),
  visualDiff: text("visual_diff"),
  status: text("status", { enum: ["pending", "ready", "error"] })
    .notNull()
    .default("pending"),
  createdAt: text("created_at").default(now()),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designVisualEditPending = table("design_visual_edit_pending", {
  designId: text("design_id").primaryKey(),
  pendingEditCount: integer("pending_edit_count").notNull().default(0),
  status: text("status", { enum: ["ready", "suggested", "empty"] })
    .notNull()
    .default("empty"),
  prompt: text("prompt").notNull().default(""),
  handoffRecords: text("handoff_records").notNull().default("[]"),
  authorEmail: text("author_email"),
  revision: bigint("revision", { mode: "number" }).notNull().default(0),
  publisherId: text("publisher_id").notNull().default(""),
  publisherSessionHash: text("publisher_session_hash"),
  clientRevision: bigint("client_revision", { mode: "number" })
    .notNull()
    .default(0),
  updatedAt: text("updated_at").default(now()),
  ...ownableColumns(),
});

export const designVisualEditSnapshots = table(
  "design_visual_edit_snapshots",
  {
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    fileId: text("file_id")
      .notNull()
      .references(() => designFiles.id, { onDelete: "cascade" }),
    html: text("html").notNull(),
    blobHandle: text("blob_handle"),
    captureRevision: bigint("capture_revision", { mode: "bigint" })
      .notNull()
      .default(0n),
    publishedRevision: bigint("published_revision", { mode: "bigint" })
      .notNull()
      .default(0n),
    updatedAt: text("updated_at").default(now()),
    ...ownableColumns(),
  },
  (t) => [primaryKey({ columns: [t.designId, t.fileId] })],
);

export const designVisualEditSnapshotBlobCleanup = table(
  "design_visual_edit_snapshot_blob_cleanup",
  {
    blobHandle: text("blob_handle").primaryKey(),
    createdAt: text("created_at").notNull().default(now()),
  },
);

export const designScreenRestoreClaims = table(
  "design_screen_restore_claims",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    sourceFileId: text("source_file_id").notNull(),
    snapshot: text("snapshot").notNull(),
    consumedAt: text("consumed_at"),
    restoredFileId: text("restored_file_id"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (t) => [
    index("design_screen_restore_claims_design_source_idx").on(
      t.designId,
      t.sourceFileId,
    ),
    index("design_screen_restore_claims_design_restored_idx").on(
      t.designId,
      t.restoredFileId,
    ),
  ],
);

export const designBoardReplayScreenshots = table(
  "design_board_replay_screenshots",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    boardFileId: text("board_file_id").notNull(),
    replayId: text("replay_id").notNull(),
    capturedAt: text("captured_at").notNull(),
    app: text("app").notNull(),
    route: text("route"),
    captureSourceFingerprint: text("capture_source_fingerprint"),
    offsetMs: integer("offset_ms").notNull(),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    eventCount: integer("event_count").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    blobHandle: text("blob_handle").notNull(),
    sourceStageId: text("source_stage_id"),
    createdAt: text("created_at").default(now()),
    ...ownableColumns(),
  },
  (t) => [index("design_board_replay_screenshots_design_idx").on(t.designId)],
);

export const designReviewAgentRequests = table(
  "design_review_agent_requests",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    threadId: text("thread_id").notNull(),
    rootCommentId: text("root_comment_id").notNull(),
    triggerCommentId: text("trigger_comment_id"),
    screenId: text("screen_id"),
    requesterEmail: text("requester_email").notNull(),
    submittedMode: text("submitted_mode").notNull(),
    intent: text("intent"),
    instructions: text("instructions").notNull().default(""),
    submittedProvider: text("submitted_provider"),
    submittedModel: text("submitted_model"),
    submittedEngine: text("submitted_engine"),
    status: text("status").notNull().default("queued"),
    classificationThreadId: text("classification_thread_id"),
    classificationTurnId: text("classification_turn_id"),
    agentThreadId: text("agent_thread_id"),
    agentTurnId: text("agent_turn_id"),
    runId: text("run_id"),
    model: text("model"),
    engine: text("engine"),
    resultJson: text("result_json"),
    errorCode: text("error_code"),
    error: text("error"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("design_review_agent_requests_active_thread_idx")
      .on(t.designId, t.threadId)
      .where(sql`${t.status} IN ('classifying', 'queued', 'running')`),
    index("design_review_agent_requests_design_updated_idx").on(
      t.designId,
      t.updatedAt,
    ),
    index("design_review_agent_requests_requester_idx").on(
      t.designId,
      t.requesterEmail,
      t.createdAt,
    ),
  ],
);

export const firstOutputExperimentClaims = table(
  "design_first_output_experiment_claims",
  {
    userId: text("user_id").primaryKey(),
    variant: text("variant").notNull(),
    outputId: text("output_id").notNull(),
    turnId: text("turn_id").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
);

export const designSpotlights = table("design_spotlights", {
  designId: text("design_id")
    .primaryKey()
    .references(() => designs.id, { onDelete: "cascade" }),
  spotlighterEmail: text("spotlighter_email").notNull(),
  spotlighterName: text("spotlighter_name").notNull(),
  startedAt: text("started_at").notNull(),
  countdownSeconds: integer("countdown_seconds").notNull(),
  expiresAt: text("expires_at").notNull(),
});

export const designSpotlightResponses = table(
  "design_spotlight_responses",
  {
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    spotlightStartedAt: text("spotlight_started_at").notNull(),
    viewerEmail: text("viewer_email").notNull(),
    response: text("response").notNull(),
    respondedAt: text("responded_at").notNull(),
  },
  (row) => [
    primaryKey({
      columns: [row.designId, row.spotlightStartedAt, row.viewerEmail],
    }),
  ],
);

export const designSpotlightTakeovers = table(
  "design_spotlight_takeovers",
  {
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    requesterEmail: text("requester_email").notNull(),
    requesterName: text("requester_name").notNull(),
    requestedAt: text("requested_at").notNull(),
  },
  (row) => [primaryKey({ columns: [row.designId, row.requesterEmail] })],
);

export const designViewers = table(
  "design_viewers",
  {
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    viewerEmail: text("viewer_email").notNull(),
    viewerName: text("viewer_name").notNull(),
    avatarUrl: text("avatar_url"),
    color: text("color"),
    lastViewedAt: text("last_viewed_at").notNull(),
  },
  (row) => [
    primaryKey({ columns: [row.designId, row.viewerEmail] }),
    index("design_viewers_design_viewed_idx").on(
      row.designId,
      row.lastViewedAt,
    ),
  ],
);

export const designCreditReadings = table(
  "design_credit_readings",
  {
    ownerEmail: text("owner_email").notNull(),
    projectId: text("project_id").notNull(),
    branchName: text("branch_name").notNull(),
    creditsRead: doublePrecision("credits_read").notNull().default(0),
  },
  (row) => [primaryKey({ columns: [row.projectId, row.branchName] })],
);

export const designCreditUsage = table(
  "design_credit_usage",
  {
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull().default(""),
    day: text("day").notNull(),
    credits: doublePrecision("credits").notNull().default(0),
  },
  (row) => [
    primaryKey({ columns: [row.ownerEmail, row.orgId, row.day] }),
    index("design_credit_usage_org_day_idx").on(row.orgId, row.day),
  ],
);

export const anStudioApps = table(
  "an_studio_apps",
  {
    designId: text("design_id")
      .primaryKey()
      .references(() => designs.id, { onDelete: "cascade" }),
    ownerEmail: text("owner_email").notNull(),
  },
  (row) => [index("an_studio_apps_owner_idx").on(row.ownerEmail)],
);
