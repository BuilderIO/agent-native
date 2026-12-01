import {
  bigint,
  index,
  integer,
  sql,
  table,
  text,
  uniqueIndex,
} from "@agent-native/core/db/schema";

export const mailInventoryCursors = table("mail_inventory_cursors", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  queryFingerprint: text("query_fingerprint").notNull(),
  state: text("state").notNull(),
  version: integer("version").notNull().default(1),
  claimId: text("claim_id"),
  claimedAt: bigint("claimed_at", { mode: "number" }),
  expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const scheduledJobs = table("scheduled_jobs", {
  id: text("id").primaryKey(),
  type: text("type", { enum: ["snooze", "send_later"] }).notNull(),
  ownerEmail: text("owner_email"),
  emailId: text("email_id"),
  threadId: text("thread_id"),
  accountEmail: text("account_email"),
  payload: text("payload").notNull(),
  runAt: bigint("run_at", { mode: "number" }).notNull(),
  status: text("status", {
    enum: [
      "pending",
      "processing",
      "done",
      "cancelled",
      "uncertain",
      "retry_queued",
    ],
  })
    .notNull()
    .default("pending"),
  processingClaimId: text("processing_claim_id"),
  processingLeaseUntil: bigint("processing_lease_until", { mode: "number" }),
  sendStartedAt: bigint("send_started_at", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const contactFrequency = table("contact_frequency", {
  id: text("id").primaryKey(), // ownerEmail:contactEmail
  ownerEmail: text("owner_email").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactName: text("contact_name").notNull().default(""),
  sendCount: integer("send_count").notNull().default(0),
  receiveCount: integer("receive_count").notNull().default(0),
  lastContactedAt: bigint("last_contacted_at", { mode: "number" }).notNull(),
});

export const automationRules = table("automation_rules", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  domain: text("domain").notNull(), // "mail" | "calendar"
  kind: text("kind", { enum: ["automation", "ai-filter"] })
    .notNull()
    .default("automation"),
  name: text("name").notNull(),
  condition: text("condition").notNull(), // natural language condition
  actions: text("actions").notNull(), // JSON array of AutomationAction
  enabled: integer("enabled").notNull().default(1),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const aiFilterRuleUndo = table(
  "mail_ai_filter_rule_undo",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    rulesJson: text("rules_json").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
  },
  (t) => [
    index("mail_ai_filter_rule_undo_owner_expiry_idx").on(
      t.ownerEmail,
      t.expiresAt,
    ),
    index("mail_ai_filter_rule_undo_expires_idx").on(t.expiresAt),
  ],
);

export const aiFilterBackfills = table(
  "mail_ai_filter_backfills",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    ruleSetKey: text("rule_set_key"),
    status: text("status", {
      enum: ["queued", "running", "completed", "failed", "undoing", "undone"],
    }).notNull(),
    stateJson: text("state_json").notNull(),
    undoToken: text("undo_token"),
    undoExpiresAt: bigint("undo_expires_at", { mode: "number" }),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    claimId: text("claim_id"),
    claimedAt: bigint("claimed_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (t) => [
    index("mail_ai_filter_backfills_owner_created_idx").on(
      t.ownerEmail,
      t.createdAt,
    ),
    index("mail_ai_filter_backfills_status_updated_idx").on(
      t.status,
      t.updatedAt,
    ),
    index("mail_ai_filter_backfills_expires_idx").on(t.expiresAt),
    uniqueIndex("mail_ai_filter_backfills_owner_rule_set_active_idx")
      .on(t.ownerEmail, t.ruleSetKey)
      .where(
        sql`${t.ruleSetKey} IS NOT NULL AND ${t.status} IN ('queued', 'running', 'undoing')`,
      ),
  ],
);

export const emailTracking = table("email_tracking", {
  pixelToken: text("pixel_token").primaryKey(),
  messageId: text("message_id").notNull(),
  ownerEmail: text("owner_email").notNull(),
  sentAt: bigint("sent_at", { mode: "number" }).notNull(),
  opensCount: integer("opens_count").notNull().default(0),
  firstOpenedAt: bigint("first_opened_at", { mode: "number" }),
  lastOpenedAt: bigint("last_opened_at", { mode: "number" }),
  lastUserAgent: text("last_user_agent"),
});

export const emailLinkTracking = table("email_link_tracking", {
  clickToken: text("click_token").primaryKey(),
  pixelToken: text("pixel_token").notNull(),
  url: text("url").notNull(),
  clicksCount: integer("clicks_count").notNull().default(0),
  firstClickedAt: bigint("first_clicked_at", { mode: "number" }),
  lastClickedAt: bigint("last_clicked_at", { mode: "number" }),
});

export const snippets = table("snippets", {
  id: text("id").primaryKey(),
  ownerEmail: text("owner_email").notNull(),
  name: text("name").notNull(),
  body: text("body").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const mailSyncAccounts = table(
  "mail_sync_accounts",
  {
    id: text("id").primaryKey(), // `${owner}:${account}` lowercased
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    historyId: text("history_id"),
    // The archive and deletion stream's own cursor. Null means it has never
    // moved apart from history_id.
    archiveHistoryId: text("archive_history_id"),
    fullSyncPageToken: text("full_sync_page_token"),
    fullSyncHistoryId: text("full_sync_history_id"),
    fullSyncStartedAt: bigint("full_sync_started_at", { mode: "number" }),
    fullSyncPhase: text("full_sync_phase", { enum: ["reconcile"] }),
    fullSyncReconcilePageToken: text("full_sync_reconcile_page_token"),
    fullSyncReconcilePendingIdsJson: text(
      "full_sync_reconcile_pending_ids_json",
    ),
    fullSyncReconcilePasses: integer("full_sync_reconcile_passes")
      .notNull()
      .default(0),
    fullSyncListedCount: integer("full_sync_listed_count").notNull().default(0),
    // Threads an archive or delete event touched that still await a Gmail read.
    archivePendingIdsJson: text("archive_pending_ids_json"),
    // Threads from history events that still await a metadata read.
    hydratePendingIdsJson: text("hydrate_pending_ids_json"),
    // Threads whose reads keep failing, held apart from the pending work so
    // status can tell "will be attempted next step" from "retrying".
    syncDegradedJson: text("sync_degraded_json"),
    // 1 while the archive history stream has more pages than one step read.
    archiveHistoryPending: integer("archive_history_pending"),
    // Raw values of sync-state columns that failed to parse, kept for
    // inspection until a resync; {column: first 2KB of the raw value}.
    syncCorruptJson: text("sync_corrupt_json"),
    // 1 when the cached inbox stops at the cap with more mail in Gmail.
    inboxCapped: integer("inbox_capped"),
    status: text("status", {
      enum: ["idle", "syncing", "error", "needs_reauth"],
    })
      .notNull()
      .default("idle"),
    lastError: text("last_error"),
    lastSyncedAt: bigint("last_synced_at", { mode: "number" }),
    lastPushGeneration: bigint("last_push_generation", { mode: "number" })
      .notNull()
      .default(0),
    // Set while incremental history is not drained: a page was returned with
    // more to read. Such an account is not steady, so polls keep the fast cadence.
    historyPending: integer("history_pending"),
    syncClaimId: text("sync_claim_id"),
    syncClaimedAt: bigint("sync_claimed_at", { mode: "number" }),
    lastWatchRenewedAt: bigint("last_watch_renewed_at", { mode: "number" }),
    lastWatchAttemptedAt: bigint("last_watch_attempted_at", { mode: "number" }),
    lastAutomationAttemptedAt: bigint("last_automation_attempted_at", {
      mode: "number",
    }),
    watchRenewClaimId: text("watch_renew_claim_id"),
    watchRenewClaimedAt: bigint("watch_renew_claimed_at", { mode: "number" }),
    labelsJson: text("labels_json"),
    labelsUpdatedAt: bigint("labels_updated_at", { mode: "number" }),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (t) => [
    index("mail_sync_accounts_owner_idx").on(t.ownerEmail),
    index("mail_sync_accounts_automation_attempted_id_idx").on(
      sql`COALESCE(${t.lastAutomationAttemptedAt}, 0)`,
      t.id,
    ),
    index("mail_sync_accounts_watch_attempted_id_idx").on(
      sql`COALESCE(${t.lastWatchAttemptedAt}, 0)`,
      t.id,
    ),
  ],
);

export const mailGmailQuotaBudgets = table(
  "mail_gmail_quota_budgets",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    quotaWindowStartedAt: bigint("quota_window_started_at", { mode: "number" })
      .notNull()
      .default(0),
    quotaUnitsUsed: integer("quota_units_used").notNull().default(0),
    quotaBackgroundUnitsUsed: integer("quota_background_units_used")
      .notNull()
      .default(0),
    quotaBackfillUnitsUsed: integer("quota_backfill_units_used")
      .notNull()
      .default(0),
    quotaCooldownUntil: bigint("quota_cooldown_until", { mode: "number" }),
    quotaCooldownAttempts: integer("quota_cooldown_attempts")
      .notNull()
      .default(0),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (t) => [index("mail_gmail_quota_budgets_owner_idx").on(t.ownerEmail)],
);

// sha256(access token) -> the account whose quota budget the token spends.
// Quota resolution reads this, so any serverless instance resolves a token the
// same way no matter which instance obtained it.
export const mailGmailTokenAccounts = table(
  "mail_gmail_token_accounts",
  {
    tokenHash: text("token_hash").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
  },
  (t) => [index("mail_gmail_token_accounts_expires_idx").on(t.expiresAt)],
);

export const mailInboxPushInvalidations = table(
  "mail_inbox_push_invalidations",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    generation: bigint("generation", { mode: "number" }).notNull().default(1),
  },
  (t) => [
    index("mail_inbox_push_invalidations_owner_account_idx").on(
      t.ownerEmail,
      t.accountEmail,
    ),
  ],
);

export const mailInboxThreads = table(
  "mail_inbox_threads",
  {
    id: text("id").primaryKey(), // `${owner}:${account}:${threadId}` lowercased owner/account
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    historyId: text("history_id"),
    inInbox: integer("in_inbox").notNull(),
    isUnread: integer("is_unread"),
    isStarred: integer("is_starred"),
    isImportant: integer("is_important"),
    isAutomated: integer("is_automated"),
    latestDate: bigint("latest_date", { mode: "number" }).notNull(),
    latestMessageId: text("latest_message_id"),
    subject: text("subject"),
    snippet: text("snippet"),
    fromName: text("from_name"),
    fromEmail: text("from_email"),
    toJson: text("to_json"), // JSON [{name,email}] of the classified message
    labelIdsJson: text("label_ids_json").notNull(), // JSON string[] union across non-draft messages
    messageIdsJson: text("message_ids_json").notNull(), // JSON string[] all message ids
    messageCount: integer("message_count"),
    unreadCount: integer("unread_count"),
    hasAttachments: integer("has_attachments"),
    syncedAt: bigint("synced_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
    localMutationAt: bigint("local_mutation_at", { mode: "number" }),
    localMutationHistoryId: text("local_mutation_history_id"),
    localMutationFields: integer("local_mutation_fields"),
    summaryAttemptMessageId: text("summary_attempt_message_id"),
    summaryAttempts: integer("summary_attempts"),
    summaryRetryAt: bigint("summary_retry_at", { mode: "number" }),
  },
  (t) => [
    index("mail_inbox_threads_owner_inbox_date_idx").on(
      t.ownerEmail,
      t.inInbox,
      t.latestDate,
    ),
    index("mail_inbox_threads_owner_account_idx").on(
      t.ownerEmail,
      t.accountEmail,
    ),
  ],
);

export const mailThreadSummaries = table(
  "mail_thread_summaries",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    accountEmail: text("account_email").notNull(),
    threadId: text("thread_id").notNull(),
    lastMessageId: text("last_message_id").notNull(),
    messageCount: integer("message_count").notNull(),
    line: text("line").notNull(),
    pointsJson: text("points_json").notNull(),
    model: text("model"),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (t) => [
    uniqueIndex("mail_thread_summaries_owner_account_thread_idx").on(
      t.ownerEmail,
      t.accountEmail,
      t.threadId,
    ),
  ],
);

export const mailListSummarySettings = table(
  "mail_list_summary_settings",
  {
    ownerEmail: text("owner_email").primaryKey(),
    enabled: integer("enabled").notNull(),
    enabledAt: bigint("enabled_at", { mode: "number" }),
    blockedReason: text("blocked_reason", { enum: ["no_ai_model"] }),
    lastPassAt: bigint("last_pass_at", { mode: "number" }),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (t) => [
    index("mail_list_summary_settings_enabled_pass_idx").on(
      t.enabled,
      sql`COALESCE(${t.lastPassAt}, 0)`,
    ),
  ],
);

export const queuedEmailDrafts = table("queued_email_drafts", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull(),
  ownerEmail: text("owner_email").notNull(),
  requesterEmail: text("requester_email").notNull(),
  requesterName: text("requester_name"),
  toRecipients: text("to_recipients").notNull(),
  ccRecipients: text("cc_recipients"),
  bccRecipients: text("bcc_recipients"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  context: text("context"),
  source: text("source").notNull().default("agent"),
  sourceThreadId: text("source_thread_id"),
  accountEmail: text("account_email"),
  composeId: text("compose_id"),
  sentMessageId: text("sent_message_id"),
  sendClaimId: text("send_claim_id"),
  sendClaimedAt: bigint("send_claimed_at", { mode: "number" }),
  status: text("status", {
    enum: ["queued", "in_review", "sent", "dismissed"],
  })
    .notNull()
    .default("queued"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  sentAt: bigint("sent_at", { mode: "number" }),
});
