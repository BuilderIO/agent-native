import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { InboxSplitId } from "../../shared/inbox-threads.js";
import type { AutoArchiveApprovalCard } from "../../shared/mail-auto-archive.js";
import type { MailMatchExclusion } from "../../shared/mail-match.js";
import type {
  ArchiveReviewOutcome,
  MailPendingChange,
} from "../../shared/mail-pending-change.js";

export const mailSyncAccounts = pgTable(
  "mail2_sync_accounts",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    connectionId: text("connection_id"),
    historyId: text("history_id"),
    // guard:allow-plaintext-secret-column - a Gmail paging cursor, not a credential
    historyPageToken: text("history_page_token"),
    // guard:allow-plaintext-secret-column - a Gmail paging cursor, not a credential
    initialPageToken: text("initial_page_token"),
    pendingHistoryId: text("pending_history_id"),
    readStateRepairAfter: bigint("read_state_repair_after", {
      mode: "number",
    }),
    pendingHistorySafe: boolean("pending_history_safe")
      .notNull()
      .default(false),
    pendingThreadIds: jsonb("pending_thread_ids")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    status: text("status", {
      enum: ["initial", "syncing", "ready", "error", "needs_reauth"],
    })
      .notNull()
      .default("initial"),
    coverage: text("coverage", { enum: ["recent", "complete"] }),
    hasMore: boolean("has_more"),
    lastErrorCode: text("last_error_code"),
    lastSyncedAt: bigint("last_synced_at", { mode: "number" }),
    catchupPages: integer("catchup_pages").notNull().default(0),
    catchupStartedAt: bigint("catchup_started_at", { mode: "number" }),
    historyProgressAt: bigint("history_progress_at", { mode: "number" }),
    lastAttemptAt: bigint("last_attempt_at", { mode: "number" }),
    stallReason: text("stall_reason"),
    claimId: text("claim_id"),
    claimExpiresAt: bigint("claim_expires_at", { mode: "number" }),
    lastWatchRenewedAt: bigint("last_watch_renewed_at", { mode: "number" }),
    watchRenewClaimId: text("watch_renew_claim_id"),
    watchRenewClaimedAt: bigint("watch_renew_claimed_at", { mode: "number" }),
    lastPushGeneration: bigint("last_push_generation", { mode: "number" })
      .notNull()
      .default(0),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerEmail, table.accountEmail] }),
    index("mail2_sync_accounts_owner_status_idx").on(
      table.ownerEmail,
      table.status,
    ),
    index("mail2_sync_accounts_connection_idx").on(
      table.ownerEmail,
      table.connectionId,
    ),
    index("mail2_sync_accounts_owner_last_synced_idx").on(
      table.ownerEmail,
      table.lastSyncedAt,
    ),
  ],
);

export const mailAiSplitTags = pgTable(
  "mail2_ai_split_tags",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    splitId: text("split_id").notNull(),
    threadId: text("thread_id").notNull(),
    promptHash: text("prompt_hash").notNull(),
    match: boolean("match"),
    claimId: text("claim_id"),
    claimExpiresAt: bigint("claim_expires_at", { mode: "number" }),
    messageCount: integer("message_count"),
    failureStatus: text("failure_status", {
      enum: ["not_configured", "failed"],
    }),
    failureReason: text("failure_reason"),
  },
  (table) => [
    primaryKey({
      columns: [
        table.ownerEmail,
        table.accountEmail,
        table.splitId,
        table.threadId,
        table.promptHash,
      ],
    }),
    index("mail2_ai_split_tags_matches_idx")
      .on(
        table.ownerEmail,
        table.accountEmail,
        table.splitId,
        table.promptHash,
        table.threadId,
      )
      .where(sql`${table.match} = true`),
  ],
);

export const mailInboxThreads = pgTable(
  "mail2_inbox_threads",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id"),
    splitId: text("split_id").$type<InboxSplitId>().notNull(),
    inInbox: boolean("in_inbox").notNull(),
    isUnread: boolean("is_unread").notNull(),
    isStarred: boolean("is_starred").notNull(),
    isImportant: boolean("is_important").notNull(),
    isAutomated: boolean("is_automated").notNull(),
    classification: text("classification").$type<
      "automated" | "personal" | "unclassified"
    >(),
    priority: text("priority").$type<"high" | "medium" | "low" | "noise">(),
    priorityScore: integer("priority_score"),
    priorityPromptHash: text("priority_prompt_hash"),
    priorityHistoryId: text("priority_history_id"),
    priorityReason: text("priority_reason"),
    sortSender: text("sort_sender"),
    sortBulk: boolean("sort_bulk"),
    sortCalendar: boolean("sort_calendar"),
    latestDate: bigint("latest_date", { mode: "number" }).notNull(),
    latestMessageId: text("latest_message_id"),
    subject: text("subject").notNull(),
    snippet: text("snippet").notNull(),
    fromName: text("from_name").notNull(),
    fromEmail: text("from_email").notNull(),
    toEmails: jsonb("to_emails")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    ccEmails: jsonb("cc_emails")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    participantCount: integer("participant_count").notNull().default(0),
    messageCount: integer("message_count").notNull().default(0),
    labelIds: jsonb("label_ids")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    listIdsByMessage: jsonb("list_ids_by_message").$type<
      Array<string[] | null>
    >(),
    rfc822MessageIdsByMessage: jsonb("rfc822_message_ids_by_message").$type<
      Array<string[] | null>
    >(),
    messageSizeEstimatesBytes: jsonb("message_size_estimates_bytes").$type<
      Array<number | null>
    >(),
    readStateVerifiedAt: bigint("read_state_verified_at", { mode: "number" }),
    syncedAt: bigint("synced_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.ownerEmail, table.accountEmail, table.threadId],
    }),
    index("mail2_inbox_threads_owner_account_inbox_latest_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.inInbox,
      table.latestDate.desc(),
      table.threadId.asc(),
    ),
    index("mail2_inbox_threads_owner_account_split_latest_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.splitId,
      table.inInbox,
      table.latestDate.desc(),
      table.threadId.asc(),
    ),
  ],
);

export const mailThreadMetadataCache = pgTable(
  "mail2_thread_metadata_cache",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id").notNull(),
    payload: text("payload").notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.ownerEmail, table.accountEmail, table.threadId],
    }),
  ],
);

export const mailDraftMetadataCache = pgTable(
  "mail2_draft_metadata_cache",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    draftId: text("draft_id").notNull(),
    messageId: text("message_id").notNull(),
    payload: text("payload").notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
    // Set when the row came from this app's own save instead of a Gmail read.
    // A mailbox holding any such row cannot prove its list is complete.
    localWriteAt: bigint("local_write_at", { mode: "number" }),
  },
  (table) => [
    primaryKey({
      columns: [table.ownerEmail, table.accountEmail, table.draftId],
    }),
  ],
);

export const mailDraftListSnapshot = pgTable(
  "mail2_draft_list_snapshot",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    revision: bigint("revision", { mode: "number" }).notNull(),
    payload: text("payload"),
    completedAt: bigint("completed_at", { mode: "number" }),
    removalRevision: bigint("removal_revision", { mode: "number" })
      .notNull()
      .default(0),
  },
  (table) => [primaryKey({ columns: [table.ownerEmail, table.accountEmail] })],
);

export const mailThreadMessages = pgTable(
  "mail2_thread_messages",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    messageId: text("message_id").notNull(),
    fromName: text("from_name").notNull(),
    fromEmail: text("from_email").notNull(),
    to: text("to").notNull(),
    date: bigint("date", { mode: "number" }).notNull(),
    labelIds: jsonb("label_ids").$type<string[] | null>(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.ownerEmail,
        table.accountEmail,
        table.threadId,
        table.messageId,
      ],
    }),
    index("mail2_thread_messages_owner_account_thread_updated_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.threadId,
      table.updatedAt.desc(),
    ),
  ],
);

export const mailGmailOutbox = pgTable(
  "mail2_gmail_outbox",
  {
    id: text("id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    connectionId: text("connection_id"),
    clientMutationId: text("client_mutation_id").notNull(),
    requestSha256: text("request_sha256"),
    operationType: text("operation_type", {
      enum: [
        "archive",
        "set-unread",
        "set-starred",
        "set-label",
        "move-label",
        "snooze",
        "unsnooze",
        "send",
      ],
    }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown> | null>(),
    status: text("status", {
      enum: [
        "queued",
        "processing",
        "scheduled",
        "completed",
        "failed",
        "uncertain",
        "cancelled",
      ],
    })
      .notNull()
      .default("queued"),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: bigint("next_attempt_at", { mode: "number" }).notNull(),
    claimId: text("claim_id"),
    claimExpiresAt: bigint("claim_expires_at", { mode: "number" }),
    sendStartedAt: bigint("send_started_at", { mode: "number" }),
    foregroundSend: boolean("foreground_send").notNull().default(false),
    lastErrorCode: text("last_error_code"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.id] }),
    check(
      "mail2_gmail_outbox_send_payload_free_check",
      sql`(${table.operationType} = 'send' AND ${table.payload} IS NULL AND ${table.requestSha256} IS NULL) OR (${table.operationType} <> 'send' AND ${table.payload} IS NOT NULL AND ${table.requestSha256} IS NOT NULL)`,
    ),
    unique("mail2_gmail_outbox_owner_account_client_mutation_key").on(
      table.ownerEmail,
      table.accountEmail,
      table.clientMutationId,
    ),
    index("mail2_gmail_outbox_owner_account_due_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.status,
      table.nextAttemptAt,
    ),
    index("mail2_gmail_outbox_owner_connection_idx").on(
      table.ownerEmail,
      table.connectionId,
    ),
  ],
);

/**
 * A send the user scheduled. The message itself stays a Gmail draft: only the
 * draft id, a display summary and the due time live here, so no body or
 * attachment is stored in SQL.
 */
export const mailScheduledSends = pgTable(
  "mail2_scheduled_sends",
  {
    id: text("id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    connectionId: text("connection_id"),
    clientMutationId: text("client_mutation_id").notNull(),
    draftId: text("draft_id").notNull(),
    subject: text("subject").notNull().default(""),
    recipients: jsonb("recipients")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    sendAt: bigint("send_at", { mode: "number" }).notNull(),
    status: text("status", {
      enum: ["queued", "processing", "completed", "failed", "cancelled"],
    })
      .notNull()
      .default("queued"),
    attemptCount: integer("attempt_count").notNull().default(0),
    claimId: text("claim_id"),
    claimExpiresAt: bigint("claim_expires_at", { mode: "number" }),
    lastErrorCode: text("last_error_code"),
    sentMessageId: text("sent_message_id"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.id] }),
    unique("mail2_scheduled_sends_owner_account_client_mutation_key").on(
      table.ownerEmail,
      table.accountEmail,
      table.clientMutationId,
    ),
    index("mail2_scheduled_sends_due_idx").on(table.status, table.sendAt),
    index("mail2_scheduled_sends_owner_account_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.status,
    ),
  ],
);

export const mailAutoArchiveRules = pgTable(
  "mail2_auto_archive_rules",
  {
    id: text("id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id"),
    accountEmail: text("account_email").notNull(),
    name: text("name").notNull(),
    prompt: text("prompt").notNull(),
    senders: jsonb("senders")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    matchMode: text("match_mode", { enum: ["automated", "described"] })
      .notNull()
      .default("automated"),
    exclusions: jsonb("exclusions")
      .$type<MailMatchExclusion[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    approvalCard: jsonb("approval_card").$type<AutoArchiveApprovalCard>(),
    enabled: boolean("enabled").notNull().default(false),
    previewedFingerprint: text("previewed_fingerprint"),
    previewedAt: bigint("previewed_at", { mode: "number" }),
    previewScanned: integer("preview_scanned"),
    previewArchive: integer("preview_archive"),
    previewKeep: integer("preview_keep"),
    previewUnclear: integer("preview_unclear"),
    scanCursor: text("scan_cursor"),
    nextRunAt: bigint("next_run_at", { mode: "number" }),
    claimId: text("claim_id"),
    claimExpiresAt: bigint("claim_expires_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.id] }),
    index("mail2_auto_archive_rules_owner_account_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.createdAt,
    ),
    index("mail2_auto_archive_rules_due_idx").on(
      table.enabled,
      table.nextRunAt,
    ),
  ],
);

export const mailAutoArchiveRuns = pgTable(
  "mail2_auto_archive_runs",
  {
    id: text("id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    ruleId: text("rule_id").notNull(),
    trigger: text("trigger", { enum: ["schedule", "manual"] }).notNull(),
    status: text("status", {
      enum: ["running", "ok", "partial", "failed"],
    }).notNull(),
    scanned: integer("scanned").notNull().default(0),
    archived: integer("archived").notNull().default(0),
    kept: integer("kept").notNull().default(0),
    unclear: integer("unclear").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    deferred: integer("deferred").notNull().default(0),
    errorCode: text("error_code"),
    startedAt: bigint("started_at", { mode: "number" }).notNull(),
    finishedAt: bigint("finished_at", { mode: "number" }),
  },
  (table) => [
    primaryKey({ columns: [table.id] }),
    index("mail2_auto_archive_runs_owner_rule_started_idx").on(
      table.ownerEmail,
      table.ruleId,
      table.startedAt.desc(),
    ),
  ],
);

export const mailAutoArchiveLog = pgTable(
  "mail2_auto_archive_log",
  {
    id: text("id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    orgId: text("org_id"),
    ruleId: text("rule_id").notNull(),
    ruleName: text("rule_name").notNull(),
    runId: text("run_id").notNull(),
    threadId: text("thread_id").notNull(),
    latestMessageId: text("latest_message_id").notNull(),
    subject: text("subject").notNull(),
    fromName: text("from_name").notNull(),
    fromEmail: text("from_email").notNull(),
    reason: text("reason").notNull(),
    decidedBy: text("decided_by").notNull(),
    status: text("status", {
      enum: [
        "pending",
        "archived",
        "failed",
        "undoing",
        "undone",
        "undo_failed",
      ],
    }).notNull(),
    clientMutationId: text("client_mutation_id"),
    errorCode: text("error_code"),
    nextRetryAt: bigint("next_retry_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    undoneAt: bigint("undone_at", { mode: "number" }),
  },
  (table) => [
    primaryKey({ columns: [table.id] }),
    unique("mail2_auto_archive_log_rule_thread_message_key").on(
      table.ownerEmail,
      table.ruleId,
      table.threadId,
      table.latestMessageId,
    ),
    index("mail2_auto_archive_log_owner_account_created_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.createdAt.desc(),
    ),
    index("mail2_auto_archive_log_owner_status_idx").on(
      table.ownerEmail,
      table.ruleId,
      table.status,
    ),
  ],
);

export const mailAutoArchiveAiFailures = pgTable(
  "mail2_auto_archive_ai_failures",
  {
    ownerEmail: text("owner_email").notNull(),
    ruleId: text("rule_id").notNull(),
    fingerprint: text("fingerprint").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id").notNull(),
    failures: integer("failures").notNull(),
    retryAfter: bigint("retry_after", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.ownerEmail,
        table.ruleId,
        table.fingerprint,
        table.threadId,
        table.historyId,
      ],
    }),
    index("mail2_auto_archive_ai_failures_retry_idx").on(table.retryAfter),
  ],
);

export const mailAutoArchiveDecisions = pgTable(
  "mail2_auto_archive_decisions",
  {
    ownerEmail: text("owner_email").notNull(),
    ruleId: text("rule_id").notNull(),
    fingerprint: text("fingerprint").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id").notNull(),
    verdict: text("verdict", { enum: ["archive", "keep"] }).notNull(),
    reason: text("reason").notNull(),
    decidedBy: text("decided_by").notNull(),
    provider: text("provider"),
    model: text("model"),
    decidedAt: bigint("decided_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.ownerEmail,
        table.ruleId,
        table.fingerprint,
        table.threadId,
        table.historyId,
      ],
    }),
    index("mail2_auto_archive_decisions_decided_idx").on(table.decidedAt),
  ],
);

export const mailInboxPushInvalidations = pgTable(
  "mail2_inbox_push_invalidations",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    generation: bigint("generation", { mode: "number" }).notNull().default(1),
  },
  (table) => [
    index("mail2_inbox_push_invalidations_owner_account_idx").on(
      table.ownerEmail,
      table.accountEmail,
    ),
  ],
);

/**
 * Deployment-wide allowance for background provider thread reads. One row keeps
 * the five-minute window and the reads already spent in it, so a sweep tick, a
 * foreground client and a second instance share one durable count instead of
 * each spending the full budget.
 */
export const mailGmailReadBudget = pgTable("mail2_gmail_read_budget", {
  id: text("id").primaryKey(),
  windowStartedAt: bigint("window_started_at", { mode: "number" }).notNull(),
  used: integer("used").notNull().default(0),
});

export const mailSharedConversations = pgTable(
  "mail2_shared_conversations",
  {
    id: text("id").primaryKey(),
    // guard:allow-plaintext-secret-column - revocable read-only share link id the owner can copy again
    token: text("token").notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    kind: text("kind", { enum: ["thread", "draft"] }).notNull(),
    threadId: text("thread_id").notNull(),
    targetId: text("target_id").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    revokedAt: bigint("revoked_at", { mode: "number" }),
  },
  (table) => [
    unique("mail2_shared_conversations_token_key").on(table.token),
    index("mail2_shared_conversations_owner_target_idx").on(
      table.ownerEmail,
      table.kind,
      table.targetId,
    ),
    // One live link per target, so two concurrent shares cannot mint two.
    uniqueIndex("mail2_shared_conversations_active_target_idx")
      .on(table.ownerEmail, table.kind, table.targetId)
      .where(sql`${table.revokedAt} is null`),
  ],
);

/**
 * Hourly Gmail call counts per account, caller and endpoint. Labels only:
 * no ids, queries or bodies. Request-path reads appear with outcome `refused`,
 * so a regression shows up here instead of as a quota incident.
 */
export const mailGmailCallCounts = pgTable(
  "mail2_gmail_call_counts_by_owner",
  {
    hourStart: bigint("hour_start", { mode: "number" }).notNull(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    source: text("source").notNull(),
    endpoint: text("endpoint").notNull(),
    outcome: text("outcome").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [
    primaryKey({
      columns: [
        table.ownerEmail,
        table.accountEmail,
        table.hourStart,
        table.source,
        table.endpoint,
        table.outcome,
      ],
    }),
  ],
);

/**
 * Calendar classification parts per thread version (part names, MIME types,
 * calendar method and autoreply flag; never bodies), so a list row's invite
 * check reads Gmail at most once per thread version.
 */
export const mailThreadCalendarMetadata = pgTable(
  "mail2_thread_calendar_metadata",
  {
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id").notNull(),
    payload: jsonb("payload").notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.ownerEmail, table.accountEmail, table.threadId],
    }),
  ],
);

/**
 * Persisted contact-profile answers per connection, granted Contacts scopes
 * and sender, so a profile open reads the People API at most once per TTL
 * across server instances. `found` carries the profile; `not_found` is an
 * answered miss. Failed lookups are never stored.
 */
export const mailContactProfileCache = pgTable(
  "mail2_contact_profile_cache",
  {
    connectionId: text("connection_id").notNull(),
    scopeKey: text("scope_key").notNull(),
    contactEmail: text("contact_email").notNull(),
    status: text("status").notNull(),
    profile: jsonb("profile"),
    fetchedAt: bigint("fetched_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.connectionId, table.scopeKey, table.contactEmail],
    }),
  ],
);

export const mailThreadComments = pgTable(
  "mail2_thread_comments",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email"),
    authorEmail: text("author_email").notNull(),
    threadId: text("thread_id").notNull(),
    body: text("body").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    isPublic: boolean("is_public").notNull().default(false),
  },
  (table) => [
    index("mail2_thread_comments_owner_thread_idx").on(
      table.ownerEmail,
      table.threadId,
      table.createdAt,
    ),
  ],
);

export const mailBotWhispers = pgTable(
  "mail2_bot_whispers",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    botName: text("bot_name").notNull(),
    botHandle: text("bot_handle").notNull(),
    prompt: text("prompt").notNull(),
    reply: text("reply"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("mail2_bot_whispers_thread_idx").on(
      table.ownerEmail,
      table.accountEmail,
      table.threadId,
      table.createdAt,
    ),
  ],
);

export {
  mods,
  modVersions,
  modVerifications,
  modInstalls,
  modInstallEvents,
} from "@agent-native/toolkit/app/house/mods-schema";

export const mailDemoModeDecisions = pgTable(
  "mail2_demo_mode_decisions",
  {
    ownerEmail: text("owner_email").notNull(),
    decisionKey: text("decision_key").notNull(),
    itemId: text("item_id").notNull(),
    rulesHash: text("rules_hash").notNull(),
    hidden: boolean("hidden").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerEmail, table.decisionKey] }),
    index("mail2_demo_mode_decisions_rules_idx").on(
      table.ownerEmail,
      table.rulesHash,
    ),
  ],
);

export const mailPendingChanges = pgTable(
  "mail2_pending_changes",
  {
    id: uuid("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    orgId: text("org_id").notNull(),
    threadId: text("thread_id").notNull(),
    tabId: text("tab_id").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    payload: jsonb("payload").$type<MailPendingChange>().notNull(),
    draftKey: text("draft_key"),
    claimedBy: uuid("claimed_by"),
    archiveOutcome: text("archive_outcome").$type<ArchiveReviewOutcome>(),
  },
  (table) => [
    uniqueIndex("mail2_pending_changes_current_chat_idx")
      .on(table.ownerEmail, table.orgId, table.threadId)
      .where(sql`${table.claimedBy} IS NULL`),
    unique().on(table.ownerEmail, table.draftKey),
    index("mail2_pending_changes_tab_idx").on(
      table.ownerEmail,
      table.orgId,
      table.tabId,
    ),
  ],
);
