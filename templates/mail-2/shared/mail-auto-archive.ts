import { z } from "zod";

import { mailMatchExclusionSchema } from "./mail-match";
import { SAMPLE_MAIL_ACCOUNT } from "./sample-mail";

export const AUTO_ARCHIVED_LABEL_NAME = "Auto Archived";

export const AUTO_ARCHIVE_SAMPLE_ACCOUNT = SAMPLE_MAIL_ACCOUNT;
export const AUTO_ARCHIVE_MAX_SENDERS = 20;
export const AUTO_ARCHIVE_PREVIEW_THREADS = 30;
export const AUTO_ARCHIVE_CARD_THREADS = 50;
export const AUTO_ARCHIVE_INTERVAL_MS = 5 * 60 * 1000;

export type AutoArchiveApprovalCard = {
  version: string;
  threadIds: string[];
  askedAt?: number;
};

const SENDER_PATTERN = /^(?:[^\s@<>"]+@)?[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

export const autoArchiveSenderSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^@/, ""))
  .refine((value) => SENDER_PATTERN.test(value), {
    message: "Use an email address or a domain, such as github.com.",
  });

export const autoArchiveMatchModeSchema = z.enum(["automated", "described"]);
export type AutoArchiveMatchMode = z.infer<typeof autoArchiveMatchModeSchema>;

const ruleNameSchema = z.string().trim().min(1).max(120);
const rulePromptSchema = z.string().trim().min(1).max(1000);
const ruleSendersSchema = z
  .array(autoArchiveSenderSchema)
  .max(AUTO_ARCHIVE_MAX_SENDERS);

export const autoArchiveRuleDefinitionSchema = z.object({
  name: ruleNameSchema,
  prompt: rulePromptSchema,
  senders: ruleSendersSchema.default([]),
  matchMode: autoArchiveMatchModeSchema.default("automated"),
});
export type AutoArchiveRuleDefinition = z.infer<
  typeof autoArchiveRuleDefinitionSchema
>;

export const autoArchiveRulePatchSchema = z.object({
  name: ruleNameSchema.optional(),
  prompt: rulePromptSchema.optional(),
  senders: ruleSendersSchema.optional(),
  matchMode: autoArchiveMatchModeSchema.optional(),
});
export type AutoArchiveRulePatch = z.infer<typeof autoArchiveRulePatchSchema>;

export const AUTO_ARCHIVE_ARCHIVE_REASONS = [
  "github_ci",
  "github_bot",
  "github_event",
  "auto_submitted",
  "bulk_precedence",
  "noreply_sender",
  "bot_sender",
  "ai_match",
] as const;

export const AUTO_ARCHIVE_KEEP_REASONS = [
  "human_message",
  "starred",
  "you_replied",
  "draft",
  "already_handled",
  "ai_keep",
] as const;

export const AUTO_ARCHIVE_UNCLEAR_REASONS = [
  "ai_not_configured",
  "ai_failed",
  "ai_limit",
  "unreadable",
] as const;

export const autoArchiveReasonSchema = z.enum([
  ...AUTO_ARCHIVE_ARCHIVE_REASONS,
  ...AUTO_ARCHIVE_KEEP_REASONS,
  ...AUTO_ARCHIVE_UNCLEAR_REASONS,
]);
export type AutoArchiveReason = z.infer<typeof autoArchiveReasonSchema>;

export const autoArchiveDeciderSchema = z.enum(["header", "ai", "safety"]);
export type AutoArchiveDecider = z.infer<typeof autoArchiveDeciderSchema>;

export const autoArchiveVerdictSchema = z.enum(["archive", "keep", "unclear"]);
export type AutoArchiveVerdict = z.infer<typeof autoArchiveVerdictSchema>;

export const autoArchivePreviewRowSchema = z.object({
  threadId: z.string(),
  subject: z.string(),
  fromName: z.string(),
  fromEmail: z.string(),
  verdict: autoArchiveVerdictSchema,
  reason: autoArchiveReasonSchema,
  decidedBy: autoArchiveDeciderSchema,
});
export type AutoArchivePreviewRow = z.infer<typeof autoArchivePreviewRowSchema>;

export const autoArchiveCountsSchema = z.object({
  scanned: z.number().int().min(0),
  archive: z.number().int().min(0),
  keep: z.number().int().min(0),
  unclear: z.number().int().min(0),
});
export type AutoArchiveCounts = z.infer<typeof autoArchiveCountsSchema>;

export const autoArchiveRunStatusSchema = z.enum([
  "running",
  "ok",
  "partial",
  "failed",
]);
export type AutoArchiveRunStatus = z.infer<typeof autoArchiveRunStatusSchema>;

export const autoArchiveRunSummarySchema = z.object({
  id: z.string(),
  trigger: z.enum(["schedule", "manual"]),
  status: autoArchiveRunStatusSchema,
  scanned: z.number().int(),
  archived: z.number().int(),
  kept: z.number().int(),
  unclear: z.number().int(),
  failed: z.number().int(),
  deferred: z.number().int().default(0),
  errorCode: z.string().nullable(),
  startedAt: z.number(),
  finishedAt: z.number().nullable(),
});
export type AutoArchiveRunSummary = z.infer<typeof autoArchiveRunSummarySchema>;

export const autoArchiveRuleViewSchema = autoArchiveRuleDefinitionSchema.extend(
  {
    id: z.string(),
    version: z.string(),
    accountEmail: z.string(),
    enabled: z.boolean(),
    exclusions: z.array(mailMatchExclusionSchema),
    scheduleIntervalMinutes: z.number().int().positive(),
    previewCurrent: z.boolean(),
    previewedAt: z.number().nullable(),
    previewCounts: autoArchiveCountsSchema.nullable(),
    lastRun: autoArchiveRunSummarySchema.nullable(),
    createdAt: z.number(),
    updatedAt: z.number(),
  },
);
export type AutoArchiveRuleView = z.infer<typeof autoArchiveRuleViewSchema>;

export const autoArchiveLogStatusSchema = z.enum([
  "pending",
  "archived",
  "failed",
  "undoing",
  "undone",
  "undo_failed",
]);
export type AutoArchiveLogStatus = z.infer<typeof autoArchiveLogStatusSchema>;

export const autoArchiveLogEntrySchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  ruleName: z.string(),
  threadId: z.string(),
  subject: z.string(),
  fromName: z.string(),
  fromEmail: z.string(),
  reason: autoArchiveReasonSchema,
  decidedBy: autoArchiveDeciderSchema,
  status: autoArchiveLogStatusSchema,
  errorCode: z.string().nullable(),
  createdAt: z.number(),
  undoneAt: z.number().nullable(),
});
export type AutoArchiveLogEntry = z.infer<typeof autoArchiveLogEntrySchema>;

export const autoArchiveAccountInputSchema = z.object({
  accountEmail: z
    .string()
    .email()
    .optional()
    .describe(
      "Connected Gmail account. Omit when one account is connected. Use you@sample.test only for the fictional sample mailbox.",
    ),
});

export function isAutoArchiveSampleAccount(accountEmail: string): boolean {
  return accountEmail.trim().toLowerCase() === AUTO_ARCHIVE_SAMPLE_ACCOUNT;
}
