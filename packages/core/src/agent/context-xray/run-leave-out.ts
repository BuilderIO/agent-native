import { readContextDirectivesAtTurnStart } from "../run-context.js";
import { contextLeaveOutFromDirectives } from "./directives-store.js";

export async function loadLeaveOutForRun(
  ownerEmail: string | null,
  threadId: unknown,
): Promise<ReadonlySet<string>> {
  const thread = typeof threadId === "string" ? threadId.trim() : "";
  if (!ownerEmail || !thread) return new Set();
  try {
    return contextLeaveOutFromDirectives(
      await readContextDirectivesAtTurnStart(thread, ownerEmail),
    );
  } catch (error) {
    console.warn(
      "[context-xray] leave-out read skipped:",
      error instanceof Error ? error.message : String(error),
    );
    return new Set();
  }
}
