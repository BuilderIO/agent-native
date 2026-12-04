import { z } from "zod";

import {
  CONTENT_RULE_RUN_STATUSES,
  CONTENT_RULE_SKIP_REASONS,
  contentRuleActionSchema,
  contentRuleConditionSchema,
  contentRuleTriggerSchema,
} from "../shared/content-rules.js";

export const contentRuleOutput = z.object({
  id: z.string(),
  databaseId: z.string(),
  databaseDocumentId: z.string(),
  enabled: z.boolean(),
  version: z.number(),
  trigger: contentRuleTriggerSchema,
  condition: contentRuleConditionSchema.nullable(),
  action: contentRuleActionSchema,
  pausedReason: z.enum(["owner-lost-access"]).nullable(),
  dailyFills: z
    .object({
      used: z.number(),
      limit: z.number(),
      resumesAt: z.string().nullable(),
    })
    .nullable(),
  createdBy: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const contentRuleRunOutput = z.object({
  id: z.string(),
  ruleId: z.string(),
  ruleVersion: z.number(),
  documentId: z.string(),
  rowTitle: z.string().nullable(),
  eventType: z.enum(["row.added", "property.changed"]),
  actorEmail: z.string().nullable(),
  actorKind: z.enum(["human", "agent"]),
  status: z.enum(CONTENT_RULE_RUN_STATUSES),
  reason: z.enum(CONTENT_RULE_SKIP_REASONS).nullable(),
  error: z.string().nullable(),
  value: z.union([z.string(), z.number(), z.array(z.string())]).nullable(),
  repeat: z.boolean(),
  attempts: z.number(),
  nextAttemptAt: z.string().nullable(),
  createdAt: z.string(),
  settledAt: z.string().nullable(),
});
