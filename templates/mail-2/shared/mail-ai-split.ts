import { z } from "zod";

import type { InboxThreadItem } from "./inbox-threads.js";
import {
  AI_SPLIT_BATCH_SIZE,
  AI_SPLIT_LOOKBACK_LIMIT,
} from "./mail-split-definition.js";

export { AI_SPLIT_BATCH_SIZE, AI_SPLIT_LOOKBACK_LIMIT };

export const EvaluateAiSplitInputSchema = z
  .object({
    accountEmail: z.string().trim().toLowerCase().email(),
    splitId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9_-]+$/),
    humanPreview: z.boolean().optional(),
    offset: z.number().int().min(0).default(0),
    batchSize: z
      .number()
      .int()
      .min(1)
      .max(AI_SPLIT_BATCH_SIZE)
      .default(AI_SPLIT_BATCH_SIZE),
  })
  .strict();

export type EvaluateAiSplitInput = z.infer<typeof EvaluateAiSplitInputSchema>;

export type EvaluateAiSplitStatus = "ok" | "not_configured" | "failed";

export interface EvaluateAiSplitBatchResult {
  accountEmail: string;
  splitId: string;
  settingsRevision: number;
  offset: number;
  batchSize: number;
  totalCandidates: number;
  evaluatedCount: number;
  hasMore: boolean;
  nextOffset: number | null;
  lookbackLimit: number;
  matchedItems: InboxThreadItem[];
  decidedCount: number;
  aiStatus: EvaluateAiSplitStatus;
  aiErrorReason?: string;
  classificationPending?: boolean;
}
