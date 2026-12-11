import {
  table,
  text,
  integer,
  real,
  now,
  ownableColumns,
  createSharesTable,
  uniqueIndex,
  index,
  sql,
} from "@agent-native/core/db/schema";
import { bigint, boolean, check } from "drizzle-orm/pg-core";

export {
  recordingMediaCleanups,
  recordingMediaCleanupObjects,
  recordingMediaProducers,
} from "./media-cleanup-tables.js";

export const organizationSettings = table("organization_settings", {
  organizationId: text("organization_id").primaryKey(),
  brandColor: text("brand_color").notNull().default("#18181B"),
  brandLogoUrl: text("brand_logo_url"),
  defaultVisibility: text("default_visibility", {
    enum: ["private", "org", "public"],
  })
    .notNull()
    .default("public"),
  enforceDefaultVisibility: boolean("enforce_default_visibility")
    .notNull()
    .default(false),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const workspaces = table("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default("My Workspace"),
  slug: text("slug").notNull(),
  brandColor: text("brand_color").notNull().default("#18181B"),
  brandLogoUrl: text("brand_logo_url"),
  defaultVisibility: text("default_visibility", {
    enum: ["private", "org", "public"],
  })
    .notNull()
    .default("public"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  ...ownableColumns(),
});

export const workspaceMembers = table("workspace_members", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  email: text("email").notNull(),
  role: text("role", {
    enum: ["viewer", "creator-lite", "creator", "admin"],
  })
    .notNull()
    .default("creator"),
  invitedAt: text("invited_at"),
  joinedAt: text("joined_at"),
});

export const invites = table("invites", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  email: text("email").notNull(),
  role: text("role", {
    enum: ["viewer", "creator-lite", "creator", "admin"],
  })
    .notNull()
    .default("creator"),
  token: text("token").notNull(),
  invitedBy: text("invited_by").notNull(),
  expiresAt: text("expires_at"),
  acceptedAt: text("accepted_at"),
  createdAt: text("created_at").notNull().default(now()),
});

export const spaces = table("spaces", {
  id: text("id").primaryKey(),
  organizationId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#18181B"),
  iconEmoji: text("icon_emoji"),
  isAllCompany: boolean("is_all_company").notNull().default(false),
  createdAt: text("created_at").notNull().default(now()),
});

export const spaceMembers = table("space_members", {
  id: text("id").primaryKey(),
  spaceId: text("space_id").notNull(),
  email: text("email").notNull(),
  role: text("role", { enum: ["viewer", "contributor", "admin"] })
    .notNull()
    .default("contributor"),
});

export const folders = table("folders", {
  id: text("id").primaryKey(),
  organizationId: text("workspace_id").notNull(),
  parentId: text("parent_id"),
  spaceId: text("space_id"), // null = personal Library
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  name: text("name").notNull().default("Untitled folder"),
  position: integer("position").notNull().default(0),
  createdAt: text("created_at").notNull().default(now()),
});

export const recordings = table("recordings", {
  id: text("id").primaryKey(),
  organizationId: text("workspace_id").notNull(),
  folderId: text("folder_id"),
  spaceIds: text("space_ids").notNull().default("[]"), // JSON array of space ids

  title: text("title").notNull().default("Untitled recording"),
  titleSource: text("title_source", {
    enum: ["default", "context", "upload", "ai", "manual"],
  })
    .notNull()
    .default("default"),
  sourceAppName: text("source_app_name"),
  sourceWindowTitle: text("source_window_title"),
  description: text("description").notNull().default(""),

  thumbnailUrl: text("thumbnail_url"),
  // Terminal outcome of the last thumbnail generation attempt. NULL means
  // "never attempted" — every pre-migration row starts here too, which is
  // why the thumbnail sweeper treats NULL the same as "pending".
  thumbnailStatus: text("thumbnail_status", {
    enum: ["pending", "generated", "failed", "none"],
  }),
  thumbnailFailureReason: text("thumbnail_failure_reason"),
  animatedThumbnailUrl: text("animated_thumbnail_url"),

  filmstripUrl: text("filmstrip_url"),
  filmstripFrameCount: integer("filmstrip_frame_count").notNull().default(0),
  filmstripColumns: integer("filmstrip_columns").notNull().default(0),
  filmstripRows: integer("filmstrip_rows").notNull().default(0),
  filmstripFrameWidth: integer("filmstrip_frame_width").notNull().default(0),
  filmstripFrameHeight: integer("filmstrip_frame_height").notNull().default(0),

  // What this row holds. 'video' is a recorded or uploaded clip and owns
  // `videoUrl`; 'image' is a single screenshot and owns `imageUrl` instead —
  // it has no duration, transcript, filmstrip or editable timeline, so the
  // pipelines that produce those skip it rather than failing on a missing
  // video file.
  kind: text("kind", { enum: ["video", "image"] })
    .notNull()
    .default("video"),
  imageUrl: text("image_url"),
  // The screenshot as it stands before the movable marks are drawn on: the
  // capture with any blur already burned into it, and nothing else. Marks stay
  // editable because this is what the editor re-renders from, while everyone
  // else is served `imageUrl` with the marks baked in. It is safe to keep —
  // redaction has already destroyed the hidden pixels in this file too.
  baseImageUrl: text("base_image_url"),

  durationMs: integer("duration_ms").notNull().default(0),
  videoUrl: text("video_url"),
  videoFormat: text("video_format", { enum: ["webm", "mp4"] })
    .notNull()
    .default("webm"),
  storageMode: text("storage_mode", { enum: ["own", "hosted"] }),
  videoSizeBytes: integer("video_size_bytes").notNull().default(0),
  width: integer("width").notNull().default(0),
  height: integer("height").notNull().default(0),
  captureMetadataJson: text("capture_metadata_json"),
  hasAudio: boolean("has_audio").notNull().default(true),
  hasCamera: boolean("has_camera").notNull().default(false),
  // 'rich' once a recorder's separate tracks were finalized beside the
  // flattened video (shared/rich-recording.ts). `videoUrl` is still the video
  // everything plays; the tracks are rows in `recording_tracks`, described by
  // the manifest file at `richManifestUrl`.
  mediaFormat: text("media_format", { enum: ["flat", "rich"] })
    .notNull()
    .default("flat"),
  richManifestUrl: text("rich_manifest_url"),
  richBytes: bigint("rich_bytes", { mode: "number" }).notNull().default(0),

  status: text("status", {
    enum: ["uploading", "processing", "ready", "failed"],
  })
    .notNull()
    .default("uploading"),
  uploadProgress: integer("upload_progress").notNull().default(0),
  // Authoritative liveness for an in-flight upload: renewed by every chunk
  // POST, and the only thing the upload reaper is allowed to consult.
  uploadLeaseExpiresAt: text("upload_lease_expires_at"),
  // Fences resumed writers: every recovery claim rotates this token so stale
  // chunks and delayed interruption callbacks cannot mutate the new attempt.
  uploadAttemptId: text("upload_attempt_id"),
  // Every destructive restart receives a new generation. Unlike the attempt
  // id (which is deliberately stable across a lost response), this fences the
  // provider handle and buffered scratch that the restart replaces.
  uploadGenerationId: text("upload_generation_id"),
  failureReason: text("failure_reason"),
  failureCode: text("failure_code"),
  recordingPlatform: text("recording_platform", {
    enum: [
      "web",
      "desktop",
      "extension",
      "mobile",
      "import",
      "agent",
      "unknown",
    ],
  }),
  madeBy: text("made_by", { enum: ["person", "agent"] }),
  madeByAgent: text("made_by_agent"),
  // Hex SHA-256 of the uploaded file's first megabyte (shared/source-fingerprint),
  // so an automatic retry of a file the owner already uploaded gets that clip
  // back instead of a second copy. Null for live recordings.
  sourceHeadSha256: text("source_head_sha256"),
  loomImportClaimId: text("loom_import_claim_id"),
  loomImportClaimedAt: text("loom_import_claimed_at"),

  editsJson: text("edits_json").notNull().default("{}"),
  chaptersJson: text("chapters_json").notNull().default("[]"),

  password: text("password"),
  sharePasswordVersion: text("share_password_version")
    .notNull()
    .default("initial"),
  expiresAt: text("expires_at"),

  enableComments: boolean("enable_comments").notNull().default(true),
  enableReactions: boolean("enable_reactions").notNull().default(true),
  enableDownloads: boolean("enable_downloads").notNull().default(true),
  defaultSpeed: text("default_speed").notNull().default("1.2"),
  animatedThumbnailEnabled: boolean("animated_thumbnail_enabled")
    .notNull()
    .default(true),

  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  mediaUpdatedAt: text("media_updated_at").notNull().default(now()),
  archivedAt: text("archived_at"),
  trashedAt: text("trashed_at"),

  ...ownableColumns(),
});

export const clipIntakeSessions = table(
  "clips_intake_sessions",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    organizationId: text("organization_id").notNull(),
    recordingId: text("recording_id"),
    status: text("status", {
      enum: ["open", "creating", "recording", "completed", "aborted"],
    })
      .notNull()
      .default("open"),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (session) => ({
    expiresIndex: index("clips_intake_sessions_expires_idx").on(
      session.status,
      session.expiresAt,
    ),
  }),
);

export const recordingShares = createSharesTable("recording_shares");

export const recordingTags = table("recording_tags", {
  id: text("id").primaryKey(),
  recordingId: text("recording_id").notNull(),
  organizationId: text("workspace_id").notNull(),
  tag: text("tag").notNull(),
});

export const recordingTranscripts = table("recording_transcripts", {
  recordingId: text("recording_id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  language: text("language").notNull().default("en"),
  segmentsJson: text("segments_json").notNull().default("[]"),
  fullText: text("full_text").notNull().default(""),
  status: text("status", { enum: ["pending", "streaming", "ready", "failed"] })
    .notNull()
    .default("pending"),
  failureReason: text("failure_reason"),
  failureCode: text("failure_code"),
  retryCount: integer("retry_count").notNull().default(0),
  // "imported" when the owner or an agent supplied the transcript file.
  // Automatic transcription never writes over an imported row.
  source: text("source", { enum: ["imported"] }),
  // New on every import, even of the same file in the same millisecond, so a
  // regenerate replaces only the import it started from.
  importId: text("import_id"),
  // Set once the owner removes audio recovered from before they started
  // recording. A capture still running re-sends its whole transcript, so its
  // later saves drop that audio again.
  earlierAudioRemovedAt: text("earlier_audio_removed_at"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

// A ready transcript that an import, a regenerate, or a restore replaced, kept
// so an editor can bring it back. Rows follow the recording's access and are
// removed with it.
export const recordingTranscriptVersions = table(
  "recording_transcript_versions",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    language: text("language").notNull(),
    segmentsJson: text("segments_json").notNull(),
    fullText: text("full_text").notNull(),
    status: text("status", {
      enum: ["pending", "streaming", "ready", "failed"],
    }).notNull(),
    source: text("source", { enum: ["imported"] }),
    importId: text("import_id"),
    reason: text("reason", {
      enum: ["import", "regenerate", "automatic", "restore"],
    }).notNull(),
    replacedBy: text("replaced_by"),
    createdAt: text("created_at").notNull().default(now()),
  },
  (version) => ({
    recordingCreatedIndex: index(
      "recording_transcript_versions_recording_created_idx",
    ).on(version.recordingId, version.createdAt),
  }),
);

export const recordingBrowserDiagnostics = table(
  "recording_browser_diagnostics",
  {
    recordingId: text("recording_id").primaryKey(),
    ownerEmail: text("owner_email").notNull().default("local@localhost"),
    organizationId: text("workspace_id").notNull(),
    orgId: text("org_id"),
    sessionId: text("session_id").notNull(),
    source: text("source", {
      enum: ["browser-recorder", "desktop", "extension"],
    })
      .notNull()
      .default("browser-recorder"),
    phase: text("phase").notNull().default("recording"),
    pageUrl: text("page_url"),
    userAgent: text("user_agent"),
    startedAt: text("started_at").notNull(),
    endedAt: text("ended_at").notNull(),
    consoleLogsJson: text("console_logs_json").notNull().default("[]"),
    networkRequestsJson: text("network_requests_json").notNull().default("[]"),
    interactionEventsJson: text("interaction_events_json")
      .notNull()
      .default("[]"),
    appActivitySummaryJson: text("app_activity_summary_json"),
    appActivityBlobJson: text("app_activity_blob_json"),
    redactionVersion: integer("redaction_version").notNull().default(1),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
);

export const recordingBugReports = table("recording_bug_reports", {
  recordingId: text("recording_id").primaryKey(),
  ownerEmail: text("owner_email").notNull().default("local@localhost"),
  organizationId: text("workspace_id").notNull(),
  orgId: text("org_id"),
  projectId: text("project_id"),
  title: text("title"),
  description: text("description").notNull().default(""),
  severity: text("severity", {
    enum: ["low", "normal", "high", "urgent"],
  })
    .notNull()
    .default("normal"),
  sourceUrl: text("source_url"),
  pageTitle: text("page_title"),
  appVersion: text("app_version"),
  environment: text("environment"),
  reporterEmail: text("reporter_email"),
  reporterName: text("reporter_name"),
  reporterId: text("reporter_id"),
  metadataJson: text("metadata_json").notNull().default("{}"),
  submittedAt: text("submitted_at").notNull().default(now()),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

// A Clip placed in an Agent-Native Content document. Only an `upload` binding
// in `active` state lets the document's readers open the Clip; a `link` binding
// grants nothing, so a pasted Clip keeps its own sharing. `state` carries no
// CHECK constraint, so lifecycle states can be added without a migration.
export const recordingContentBindings = table(
  "recording_content_bindings",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    // The Content app's canonical URL, from the issuer of its A2A token.
    contentApp: text("content_app").notNull(),
    documentId: text("document_id").notNull(),
    blockId: text("block_id"),
    origin: text("origin", { enum: ["upload", "link"] }).notNull(),
    state: text("state", { enum: ["active", "trashed"] })
      .notNull()
      .default("active"),
    // Content's time for the latest state change, so a transition that
    // arrives late cannot undo a newer one.
    stateChangedAt: text("state_changed_at"),
    createdBy: text("created_by").notNull(),
    // The file an editor picked, from Content: a start repeated with it
    // reaches the same upload. Null for a link.
    uploadKey: text("upload_key"),
    // What the first start said of that file. A repeat must say the same,
    // and gets the plan made for it.
    uploadMimeType: text("upload_mime_type"),
    uploadSizeBytes: bigint("upload_size_bytes", { mode: "number" }),
    // When a start of it failed without Clips saying it left nothing: if it
    // left no recording, the next repeat starts it again under the same id.
    uploadStartFailedAt: text("upload_start_failed_at"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (binding) => ({
    recordingDocumentUnique: uniqueIndex(
      "recording_content_bindings_recording_document_unique_idx",
    ).on(binding.recordingId, binding.contentApp, binding.documentId),
    uploadKeyUnique: uniqueIndex(
      "recording_content_bindings_upload_key_unique_idx",
    ).on(
      binding.contentApp,
      binding.documentId,
      binding.createdBy,
      binding.uploadKey,
    ),
    documentIndex: index("recording_content_bindings_document_idx").on(
      binding.contentApp,
      binding.documentId,
    ),
  }),
);

export const recordingCtas = table("recording_ctas", {
  id: text("id").primaryKey(),
  recordingId: text("recording_id").notNull(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  color: text("color").notNull().default("#18181B"),
  placement: text("placement", { enum: ["end", "throughout"] })
    .notNull()
    .default("throughout"),
  createdAt: text("created_at").notNull().default(now()),
});

export const recordingComments = table(
  "recording_comments",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    organizationId: text("workspace_id").notNull(),
    threadId: text("thread_id").notNull(),
    parentId: text("parent_id"),
    authorEmail: text("author_email").notNull(),
    authorName: text("author_name"),
    content: text("content").notNull(),
    mentionsJson: text("mentions_json"),
    videoTimestampMs: integer("video_timestamp_ms").notNull().default(0),
    emojiReactionsJson: text("emoji_reactions_json").notNull().default("{}"),
    resolved: boolean("resolved").notNull().default(false),
    // The key its author sent with it: a repeat with the same key gets this
    // comment rather than saving another. Null when none was sent.
    idempotencyKey: text("idempotency_key"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (comment) => ({
    idempotencyKeyUnique: uniqueIndex(
      "recording_comments_idempotency_key_unique_idx",
    ).on(comment.authorEmail, comment.idempotencyKey),
  }),
);

export const recordingReactions = table("recording_reactions", {
  id: text("id").primaryKey(),
  recordingId: text("recording_id").notNull(),
  viewerEmail: text("viewer_email"), // nullable for anonymous viewers
  viewerName: text("viewer_name"),
  emoji: text("emoji").notNull(),
  videoTimestampMs: integer("video_timestamp_ms").notNull().default(0),
  createdAt: text("created_at").notNull().default(now()),
});

export const recordingViewers = table(
  "recording_viewers",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    viewerKey: text("viewer_key"),
    viewerEmail: text("viewer_email"), // null = anonymous
    viewerName: text("viewer_name"),
    firstViewedAt: text("first_viewed_at").notNull().default(now()),
    lastViewedAt: text("last_viewed_at").notNull().default(now()),
    totalWatchMs: integer("total_watch_ms").notNull().default(0),
    completedPct: integer("completed_pct").notNull().default(0),
    // True once they meet the 5s / 75% / end-scrub rule.
    countedView: boolean("counted_view").notNull().default(false),
    ctaClicked: boolean("cta_clicked").notNull().default(false),
  },
  (viewer) => ({
    recordingViewerKeyUnique: uniqueIndex(
      "recording_viewers_recording_viewer_key_unique_idx",
    ).on(viewer.recordingId, viewer.viewerKey),
  }),
);

export const recordingViews = table("recording_views", {
  id: text("id").primaryKey(),
  recordingId: text("recording_id").notNull(),
  viewerId: text("viewer_id").notNull(),
  viewerKey: text("viewer_key"),
  viewSessionId: text("view_session_id"),
  viewerEmail: text("viewer_email"), // null = anonymous
  viewerName: text("viewer_name"),
  viewedAt: text("viewed_at").notNull().default(now()),
});

export const recordingPlaybackPositions = table(
  "recording_playback_positions",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    viewerKey: text("viewer_key").notNull(),
    viewerEmail: text("viewer_email"),
    positionMs: integer("position_ms").notNull().default(0),
    updatedAt: text("updated_at").notNull().default(now()),
    createdAt: text("created_at").notNull().default(now()),
  },
  (position) => ({
    recordingPlaybackPositionUnique: uniqueIndex(
      "recording_playback_positions_recording_viewer_key_unique_idx",
    ).on(position.recordingId, position.viewerKey),
  }),
);

// Agent views — one row per (clip, agent, time bucket). Deliberately separate
// from `recording_viewers` / `recording_views` so no human-view count can ever
// pick agents up by forgetting a filter: the human tables stay agent-free.
export const recordingAgentViews = table(
  "recording_agent_views",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    // sha256 of user-agent + request IP. Never stores the raw IP.
    agentKey: text("agent_key").notNull(),
    agentLabel: text("agent_label"),
    // Raw (truncated) user-agent, kept so an unnamed agent stays identifiable
    // and new AGENT_LABELS patterns come from real traffic, not guesses.
    userAgent: text("user_agent"),
    viewSessionId: text("view_session_id").notNull(),
    firstSeenAt: text("first_seen_at").notNull().default(now()),
    lastSeenAt: text("last_seen_at").notNull().default(now()),
    requestCount: integer("request_count").notNull().default(1),
  },
  (view) => ({
    recordingAgentViewSessionUnique: uniqueIndex(
      "recording_agent_views_session_unique_idx",
    ).on(view.recordingId, view.agentKey, view.viewSessionId),
  }),
);

// Recommended agent frames, cut once and stored so serving one never downloads
// the video. Bytes live in file storage; `media_key` pins the video and edits
// the frame was cut from.
export const recordingAgentFrames = table(
  "recording_agent_frames",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    atMs: integer("at_ms").notNull(),
    mediaKey: text("media_key").notNull(),
    storageUrl: text("storage_url").notNull(),
    storageProvider: text("storage_provider").notNull(),
    storageId: text("storage_id"),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: text("created_at").notNull().default(now()),
  },
  (frame) => ({
    recordingAgentFrameUnique: uniqueIndex(
      "recording_agent_frames_recording_at_unique_idx",
    ).on(frame.recordingId, frame.atMs),
  }),
);

// One finalized track of a rich recording (shared/rich-recording.ts). These
// rows, not the manifest file, are what cleanup, quotas and owner reads use;
// the bytes live in file storage at `url`, which only the owner's track route
// serves.
export const recordingTracks = table(
  "recording_tracks",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    track: text("track").notNull(),
    ownerEmail: text("owner_email").notNull(),
    url: text("url").notNull(),
    contentType: text("content_type").notNull(),
    bytes: bigint("bytes", { mode: "number" }).notNull().default(0),
    startMs: integer("start_ms").notNull().default(0),
    endMs: integer("end_ms").notNull().default(0),
    complete: boolean("complete").notNull().default(false),
    // The track's kind-specific manifest fields (codec, size, clock sync...).
    metaJson: text("meta_json").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (track) => ({
    recordingTrackUnique: uniqueIndex(
      "recording_tracks_recording_track_unique_idx",
    ).on(track.recordingId, track.track),
  }),
);

export const meetings = table("clips_meetings", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id"),
  title: text("title").notNull().default("Untitled meeting"),
  scheduledStart: text("scheduled_start"),
  scheduledEnd: text("scheduled_end"),
  actualStart: text("actual_start"),
  actualEnd: text("actual_end"),
  captureStopRevision: integer("capture_stop_revision").notNull().default(0),
  endReason: text("end_reason"),
  platform: text("platform", {
    enum: ["zoom", "meet", "teams", "webex", "phone", "adhoc", "other"],
  })
    .notNull()
    .default("adhoc"),
  joinUrl: text("join_url"),
  calendarEventId: text("calendar_event_id"),
  recordingId: text("recording_id"),
  userNotesMd: text("user_notes_md").notNull().default(""),
  transcriptStatus: text("transcript_status", {
    enum: ["idle", "pending", "ready", "failed"],
  })
    .notNull()
    .default("idle"),
  // New meetings insert true; the default stays false so older meetings never opt in.
  shareTranscript: boolean("share_transcript").notNull().default(false),
  summaryMd: text("summary_md").notNull().default(""),
  bulletsJson: text("bullets_json").notNull().default("[]"),
  actionItemsJson: text("action_items_json").notNull().default("[]"),
  source: text("source", {
    enum: ["calendar", "adhoc", "manual"],
  })
    .notNull()
    .default("adhoc"),
  reminderFiredAt: text("reminder_fired_at"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  archivedAt: text("archived_at"),
  trashedAt: text("trashed_at"),
  ...ownableColumns(),
});

export const meetingShares = createSharesTable("clips_meeting_shares");

export const meetingParticipants = table("meeting_participants", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  email: text("email").notNull(),
  name: text("name"),
  isOrganizer: boolean("is_organizer").notNull().default(false),
  attendedAt: text("attended_at"),
  createdAt: text("created_at").notNull().default(now()),
});

export const meetingActionItems = table("meeting_action_items", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  assigneeEmail: text("assignee_email"),
  text: text("text").notNull(),
  dueDate: text("due_date"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull().default(now()),
});

export const calendarAccounts = table("calendar_accounts", {
  id: text("id").primaryKey(),
  provider: text("provider", {
    enum: ["google", "icloud", "microsoft"],
  }).notNull(),
  externalAccountId: text("external_account_id").notNull(),
  displayName: text("display_name"),
  email: text("email"),
  accessTokenSecretRef: text("access_token_secret_ref"),
  refreshTokenSecretRef: text("refresh_token_secret_ref"),
  lastSyncedAt: text("last_synced_at"),
  lastSyncError: text("last_sync_error"),
  status: text("status", {
    enum: ["connected", "needs-reauth", "disconnected"],
  })
    .notNull()
    .default("connected"),
  enabledCalendarIdsJson: text("enabled_calendar_ids_json"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  ...ownableColumns(),
});

export const calendarAccountShares = createSharesTable(
  "calendar_account_shares",
);

export const calendarEvents = table("calendar_events", {
  id: text("id").primaryKey(),
  calendarAccountId: text("calendar_account_id").notNull(),
  externalId: text("external_id").notNull(),
  calendarId: text("calendar_id"),
  title: text("title").notNull().default(""),
  description: text("description").notNull().default(""),
  start: text("start").notNull(),
  end: text("end").notNull(),
  organizerEmail: text("organizer_email"),
  joinUrl: text("join_url"),
  location: text("location"),
  attendeesJson: text("attendees_json").notNull().default("[]"),
  meetingId: text("meeting_id"),
  providerUpdatedAt: text("provider_updated_at"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const slackInstallations = table("slack_installations", {
  id: text("id").primaryKey(),
  teamId: text("team_id").notNull(),
  teamName: text("team_name"),
  enterpriseId: text("enterprise_id"),
  enterpriseName: text("enterprise_name"),
  apiAppId: text("api_app_id"),
  botUserId: text("bot_user_id"),
  botTokenSecretRef: text("bot_token_secret_ref").notNull(),
  secretScope: text("secret_scope", {
    enum: ["user", "org", "workspace"],
  }).notNull(),
  secretScopeId: text("secret_scope_id").notNull(),
  scope: text("scope"),
  installedBySlackUserId: text("installed_by_slack_user_id"),
  ownerEmail: text("owner_email").notNull(),
  orgId: text("org_id"),
  status: text("status", {
    enum: ["connected", "disconnected", "revoked", "error"],
  })
    .notNull()
    .default("connected"),
  lastError: text("last_error"),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
});

export const dictations = table("clips_dictations", {
  id: text("id").primaryKey(),
  fullText: text("full_text").notNull().default(""),
  cleanedText: text("cleaned_text"),
  durationMs: integer("duration_ms").notNull().default(0),
  audioUrl: text("audio_url"),
  source: text("source", {
    enum: [
      "fn-hold",
      "cmd-shift-space",
      "manual",
      "mobile",
      "other",
      "fn",
      "custom",
    ],
  })
    .notNull()
    .default("fn-hold"),
  targetApp: text("target_app"),
  startedAt: text("started_at").notNull().default(now()),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  cleanupVersion: bigint("cleanup_version", { mode: "number" })
    .notNull()
    .default(0),
  ...ownableColumns(),
});

export const dictationShares = createSharesTable("clips_dictation_shares");

export const vocabulary = table("clips_vocabulary", {
  id: text("id").primaryKey(),
  term: text("term").notNull(),
  replacement: text("replacement").notNull(),
  confidence: real("confidence").notNull().default(0.5),
  usesCount: integer("uses_count").notNull().default(1),
  createdAt: text("created_at").notNull().default(now()),
  updatedAt: text("updated_at").notNull().default(now()),
  ...ownableColumns(),
});

export const vocabularyShares = createSharesTable("clips_vocabulary_shares");

export const recordingEvents = table("recording_events", {
  id: text("id").primaryKey(),
  recordingId: text("recording_id").notNull(),
  viewerId: text("viewer_id"), // id on recording_viewers
  kind: text("kind", {
    enum: [
      "view-start",
      "watch-progress",
      "seek",
      "pause",
      "resume",
      "cta-click",
      "reaction",
      "access-request",
    ],
  }).notNull(),
  timestampMs: integer("timestamp_ms").notNull().default(0),
  payload: text("payload").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(now()),
});

// Earlier screen time attached to a recording. The window is metadata: the
// footage lives in `mediaRecordingId`, and the clip's own video is untouched.
// Access inherits from the recording.
export const recordingContextItems = table(
  "recording_context_items",
  {
    id: text("id").primaryKey(),
    recordingId: text("recording_id").notNull(),
    kind: text("kind").notNull().default("screen_history"),
    label: text("label"),
    requestedSeconds: integer("requested_seconds").notNull(),
    // The window as first requested. It bounds every later trim.
    originalStartedAt: text("original_started_at").notNull(),
    originalEndedAt: text("original_ended_at").notNull(),
    startedAt: text("started_at").notNull(),
    endedAt: text("ended_at").notNull(),
    status: text("status", {
      enum: ["pending", "processing", "ready", "failed", "removed"],
    }).notNull(),
    mediaRecordingId: text("media_recording_id"),
    // The footage the current 'processing' claim reserved. 'ready' must name
    // it, so a worker whose claim was replaced cannot land its footage.
    pendingMediaRecordingId: text("pending_media_recording_id"),
    // The desktop device that captured the Clip. NULL (web-requested or
    // pre-dating device scoping) is claimable by every device.
    capturedDeviceId: text("captured_device_id"),
    includeMicrophone: boolean("include_microphone"),
    includeSystemAudio: boolean("include_system_audio"),
    durationMs: integer("duration_ms"),
    width: integer("width"),
    height: integer("height"),
    error: text("error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (item) => ({
    // One non-removed item per recording. The database enforces it, so a
    // retried or concurrent request cannot create a second active item.
    recordingContextItemsActiveRecordingUnique: uniqueIndex(
      "recording_context_items_active_recording_unique_idx",
    )
      .on(item.recordingId)
      .where(sql`${item.status} <> 'removed'`),
    recordingContextItemsPendingIdx: index(
      "recording_context_items_pending_idx",
    )
      .on(item.createdAt)
      .where(sql`${item.status} = 'pending'`),
    // The in-use check looks items up by either footage column.
    recordingContextItemsMediaRecordingIdx: index(
      "recording_context_items_media_recording_idx",
    ).on(item.mediaRecordingId),
    recordingContextItemsPendingMediaRecordingIdx: index(
      "recording_context_items_pending_media_recording_idx",
    ).on(item.pendingMediaRecordingId),
  }),
);

export const transactionalEmailJobs = table(
  "clips_transactional_email_jobs",
  {
    logicalKey: text("logical_key").primaryKey(),
    type: text("type", {
      enum: [
        "first-view",
        "unviewed-reminder",
        "first-agent-view",
        "first-import",
        "monthly-recap",
        "two-clips",
      ],
    }).notNull(),
    state: text("state", {
      enum: [
        "pending",
        "awaiting_ai",
        "ai_dispatched",
        "ready",
        "sending",
        "sent",
        "cancelled",
        "failed",
      ],
    }).notNull(),
    recipient: text("recipient").notNull(),
    recordingIdsJson: text("recording_ids_json").notNull(),
    shareId: text("share_id"),
    requestedBy: text("requested_by"),
    month: text("month"),
    generatedSummary: text("generated_summary"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    aiDispatchedAt: text("ai_dispatched_at"),
    aiClaimedBy: text("ai_claimed_by"),
    readyAt: text("ready_at"),
    sendingAt: text("sending_at"),
    sentAt: text("sent_at"),
    cancelledAt: text("cancelled_at"),
    failedAt: text("failed_at"),
    lastError: text("last_error"),
    leaseUntil: text("lease_until"),
    leaseToken: text("lease_token"),
  },
  (job) => ({
    transactionalEmailJobsStateCreatedIndex: index(
      "clips_transactional_email_jobs_state_created_idx",
    ).on(job.state, job.createdAt),
  }),
);

export const transactionalEmailConfigs = table(
  "clips_transactional_email_configs",
  {
    id: text("id").primaryKey(),
    configJson: text("config_json").notNull(),
  },
);

export const hostedClipAllowances = table(
  "clips_hosted_clip_allowances",
  {
    recordingId: text("recording_id").primaryKey(),
    identityKey: text("identity_key").notNull(),
    userId: text("user_id").notNull(),
    status: text("status", {
      enum: ["reserved", "consumed", "released"],
    }).notNull(),
    ipPrefix: text("ip_prefix"),
    quotaBytes: bigint("quota_bytes", { mode: "number" }).notNull().default(0),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
    consumedAt: text("consumed_at"),
    releasedAt: text("released_at"),
  },
  (allowance) => ({
    identityCreatedIndex: index(
      "clips_hosted_allowances_identity_created_idx",
    ).on(allowance.identityKey, allowance.createdAt),
    userCreatedIndex: index("clips_hosted_allowances_user_created_idx").on(
      allowance.userId,
      allowance.createdAt,
    ),
    ipCreatedIndex: index("clips_hosted_allowances_ip_created_idx").on(
      allowance.ipPrefix,
      allowance.createdAt,
    ),
    createdIndex: index("clips_hosted_allowances_created_idx").on(
      allowance.createdAt,
    ),
    statusCheck: check(
      "clips_hosted_allowances_status_check",
      sql`${allowance.status} IN ('reserved', 'consumed', 'released')`,
    ),
    quotaBytesCheck: check(
      "clips_hosted_allowances_quota_bytes_check",
      sql`${allowance.quotaBytes} >= 0`,
    ),
  }),
);
export const captureHosts = table("clips_capture_hosts", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  secretHash: text("secret_hash").notNull(),
  kind: text("kind").notNull(),
  label: text("label").notNull(),
  surface: text("surface").notNull(),
  state: text("state").notNull(),
  activeSessionId: text("active_session_id"),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const captureSessions = table("clips_capture_sessions", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  hostId: text("host_id").notNull(),
  requestId: text("request_id").notNull(),
  captureMode: text("capture_mode").notNull(),
  maxDurationMs: integer("max_duration_ms").notNull(),
  state: text("state").notNull(),
  recordingId: text("recording_id"),
  startedAtMs: real("started_at_ms"),
  startUncertaintyMs: real("start_uncertainty_ms"),
  observedFrameRate: real("observed_frame_rate"),
  error: text("error"),
  pendingOutcome: text("pending_outcome"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const captureMarkers = table("clips_capture_markers", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  label: text("label").notNull(),
  kind: text("kind").notNull(),
  requestedAt: text("requested_at").notNull(),
  mediaTimeMs: real("media_time_ms"),
  uncertaintyMs: real("uncertainty_ms"),
});

/**
 * One row per server stitch (`stitch-recordings` without a videoUrl), keyed by
 * the destination recording. The post-finalize worker claims it with a lease,
 * so a stitch whose worker died is picked up again, and admission counts these
 * rows to bound queued work.
 */
export const stitchJobs = table(
  "clips_stitch_jobs",
  {
    recordingId: text("recording_id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    sourceIdsJson: text("source_ids_json").notNull(),
    /** The destination's upload provider when the stitch was accepted. */
    storageProviderId: text("storage_provider_id"),
    state: text("state", {
      enum: ["queued", "running", "ready", "failed"],
    }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    leaseToken: text("lease_token"),
    leaseUntil: text("lease_until"),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull().default(now()),
    updatedAt: text("updated_at").notNull().default(now()),
  },
  (job) => ({
    stateLeaseIndex: index("clips_stitch_jobs_state_lease_idx").on(
      job.state,
      job.leaseUntil,
    ),
    ownerStateIndex: index("clips_stitch_jobs_owner_state_idx").on(
      job.ownerEmail,
      job.state,
    ),
  }),
);
