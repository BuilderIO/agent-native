import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import {
  decideAiSplitBatch,
  type AiSplitBatchDecider,
} from "./mail-ai-split.js";

export const MATCH_CHUNK_SIZE = 10;
export const MATCH_CONCURRENCY = 5;
const MATCH_TIMEOUT_MS = 6_000;

export type MailMatchDecisions =
  | { status: "not_configured" }
  | {
      status: "decided";
      matched: Map<string, number>;
      unmatched: Set<string>;
      failed: Map<string, string>;
    };

export async function decideMatchingThreads(input: {
  ownerEmail: string;
  instructions: string;
  minProbability: number;
  items: readonly InboxThreadItem[];
  decider?: AiSplitBatchDecider;
}): Promise<MailMatchDecisions> {
  const decider = input.decider ?? decideAiSplitBatch;
  const matched = new Map<string, number>();
  const unmatched = new Set<string>();
  const failed = new Map<string, string>();
  const chunks: InboxThreadItem[][] = [];
  for (let start = 0; start < input.items.length; start += MATCH_CHUNK_SIZE) {
    chunks.push(input.items.slice(start, start + MATCH_CHUNK_SIZE));
  }
  let notConfigured = 0;

  const decideChunk = async (chunk: readonly InboxThreadItem[]) => {
    const result = await decider({
      ownerEmail: input.ownerEmail,
      prompt: input.instructions,
      threads: chunk.map((item) => ({ item, messages: [], historyId: null })),
      timeoutMs: MATCH_TIMEOUT_MS,
    }).catch((error: unknown) => {
      console.warn(
        "[mail2-match] decision call failed",
        error instanceof Error ? error.name : "unknown",
      );
      return { status: "failed" as const, reason: "provider_error" };
    });
    if (result.status === "not_configured") notConfigured += 1;
    for (const { threadId } of chunk) {
      if (result.status !== "ok") {
        failed.set(
          threadId,
          result.status === "failed" ? result.reason : "not_configured",
        );
        continue;
      }
      const probability = result.probabilities?.get(threadId);
      if (probability === undefined) failed.set(threadId, "no_answer");
      else if (probability >= input.minProbability)
        matched.set(threadId, probability);
      else unmatched.add(threadId);
    }
  };

  const pending = [...chunks];
  await Promise.all(
    Array.from(
      { length: Math.min(MATCH_CONCURRENCY, chunks.length) },
      async () => {
        for (let chunk = pending.shift(); chunk; chunk = pending.shift()) {
          await decideChunk(chunk);
        }
      },
    ),
  );
  if (chunks.length > 0 && notConfigured === chunks.length)
    return { status: "not_configured" };
  return { status: "decided", matched, unmatched, failed };
}
