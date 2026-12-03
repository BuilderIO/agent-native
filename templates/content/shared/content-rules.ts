import { z } from "zod";

import type { DocumentPropertyType } from "./properties.js";

export const CONTENT_RULE_CHOICE_TYPES: readonly DocumentPropertyType[] = [
  "status",
  "select",
  "checkbox",
];

export const CONTENT_RULE_SET_TYPES: readonly DocumentPropertyType[] = [
  "text",
  "number",
  "url",
  "email",
  "phone",
  "select",
  "status",
  "multi_select",
  "checkbox",
  "date",
  "person",
];

export const CONTENT_RULE_MAX_PER_COLLECTION = 50;

export const CONTENT_RULE_RUNS_LIMIT = 100;

const choiceList = z.array(z.string().min(1).max(200)).max(50);

export const contentRuleTriggerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("row.added") }),
  z.object({
    kind: z.literal("property.changed"),
    propertyId: z.string().min(1).describe("Column that changes"),
    to: choiceList
      .optional()
      .describe(
        "Status or select option IDs, or 'true'/'false' for a checkbox. When set, the rule runs only when the column changes to one of these.",
      ),
  }),
]);

export const contentRuleConditionSchema = z.object({
  propertyId: z.string().min(1).describe("Status, select or checkbox column"),
  anyOf: choiceList
    .min(1)
    .describe(
      "Option IDs, or 'true'/'false' for a checkbox; the rule runs only when the row's value is one of these",
    ),
});

export const contentRuleSetValueSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("fixed"),
    value: z
      .union([
        z.string().max(10_000),
        z.number().finite(),
        z.boolean(),
        z.array(z.string().max(500)).max(100),
      ])
      .describe(
        "A value the column accepts: text, a number, an option ID, a list of option IDs or emails, true/false, or an ISO date",
      ),
  }),
  z.object({ kind: z.literal("today") }),
  z.object({ kind: z.literal("actor") }),
  z.object({ kind: z.literal("empty") }),
]);

export const contentRuleActionSchema = z.object({
  kind: z.literal("set"),
  propertyId: z.string().min(1).describe("Column the rule sets"),
  value: contentRuleSetValueSchema,
});

export type ContentRuleTrigger = z.infer<typeof contentRuleTriggerSchema>;
export type ContentRuleCondition = z.infer<typeof contentRuleConditionSchema>;
export type ContentRuleSetValue = z.infer<typeof contentRuleSetValueSchema>;
export type ContentRuleAction = z.infer<typeof contentRuleActionSchema>;

export type ContentRulePausedReason = "owner-lost-access";

export const CONTENT_RULE_RUN_STATUSES = [
  "pending",
  "done",
  "skipped",
  "failed",
] as const;

export type ContentRuleRunStatus = (typeof CONTENT_RULE_RUN_STATUSES)[number];

export const CONTENT_RULE_SKIP_REASONS = [
  "rule-off",
  "rule-deleted",
  "rule-changed",
  "rule-paused",
  "lab-off",
  "owner-lost-access",
  "row-gone",
  "condition-false",
  "already-set",
  "no-actor",
] as const;

export type ContentRuleSkipReason = (typeof CONTENT_RULE_SKIP_REASONS)[number];

export type ContentRuleEventType = "row.added" | "property.changed";

export interface ContentRule {
  id: string;
  databaseId: string;
  databaseDocumentId: string;
  enabled: boolean;
  version: number;
  trigger: ContentRuleTrigger;
  condition: ContentRuleCondition | null;
  action: ContentRuleAction;
  pausedReason: ContentRulePausedReason | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentRuleRun {
  id: string;
  ruleId: string;
  ruleVersion: number;
  documentId: string;
  rowTitle: string | null;
  eventType: ContentRuleEventType;
  actorEmail: string | null;
  actorKind: "human" | "agent";
  status: ContentRuleRunStatus;
  reason: ContentRuleSkipReason | null;
  error: string | null;
  repeat: boolean;
  attempts: number;
  nextAttemptAt: string | null;
  createdAt: string;
  settledAt: string | null;
}

export function isContentRuleChoiceType(type: string): boolean {
  return (CONTENT_RULE_CHOICE_TYPES as readonly string[]).includes(type);
}

export function isContentRuleSetType(type: string): boolean {
  return (CONTENT_RULE_SET_TYPES as readonly string[]).includes(type);
}

export function contentRuleChoiceOf(value: unknown): string | null {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string" && value) return value;
  return null;
}

export function contentRuleChoiceMatches(
  type: string,
  value: unknown,
  choices: readonly string[],
): boolean {
  const choice =
    type === "checkbox"
      ? contentRuleChoiceOf(value === true)
      : contentRuleChoiceOf(value);
  return choice !== null && choices.includes(choice);
}
