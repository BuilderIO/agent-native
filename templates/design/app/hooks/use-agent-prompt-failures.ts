import {
  getAgentChatSubmitTarget,
  isContinuationTerminalReason,
  isRequestedStopAbortReason,
  useAgentChatRunningThreads,
} from "@agent-native/core/client/agent-chat";
import { agentNativePath } from "@agent-native/core/client/api-path";
import { useCallback, useEffect, useRef } from "react";

const OUTCOME_CHECKS = 10;
const OUTCOME_CHECK_INTERVAL_MS = 1_000;

export interface SentAgentPrompt {
  submitMessageId: string;
  tabId: string;
  delivery: Promise<{ delivered: boolean }>;
}

type RunOutcome = "running" | "failed" | "ended";

/** How a chat thread's latest run ended. A run the person stopped is not a failure. */
async function readRunOutcome(threadId: string): Promise<RunOutcome> {
  const response = await fetch(
    `${agentNativePath("/_agent-native/agent-chat")}/runs/active?threadId=${encodeURIComponent(threadId)}`,
    { credentials: "same-origin", signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error("Could not read agent run state");
  const run = (await response.json()) as {
    active?: boolean;
    awaitingRedispatch?: boolean;
    status?: string;
    terminalReason?: string | null;
  };
  if (run.active || run.awaitingRedispatch || run.status === "truncated") {
    return "running";
  }
  if (run.status === "errored") return "failed";
  const reason = run.terminalReason?.replace(/^aborted:/, "");
  if (reason && isContinuationTerminalReason(reason)) return "running";
  return run.status === "aborted" &&
    reason &&
    reason !== "protocol-cancel" &&
    !isRequestedStopAbortReason(reason)
    ? "failed"
    : "ended";
}

/**
 * Watches prompts sent to a chat that isn't on screen and reports each one
 * whose run fails, since nothing else would say so.
 */
export function useAgentPromptFailures<Prompt extends SentAgentPrompt>(
  onFailed: (prompt: Prompt, threadId: string) => void,
): (prompt: Prompt) => void {
  const { observedThreadStarts, runningThreadIds } =
    useAgentChatRunningThreads();
  const onFailedRef = useRef(onFailed);
  onFailedRef.current = onFailed;
  const promptsRef = useRef(new Map<string, Prompt>());
  const checkingRef = useRef(new Set<string>());
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const check = useCallback(async (prompt: Prompt, threadId: string) => {
    const id = prompt.submitMessageId;
    if (checkingRef.current.has(id)) return;
    checkingRef.current.add(id);
    // The browser can see the run end before the server has recorded it. A run
    // that is really still going is checked again when it next stops.
    for (let attempt = 0; attempt < OUTCOME_CHECKS; attempt += 1) {
      const outcome = await readRunOutcome(threadId).catch((error: unknown) => {
        console.warn("[design] could not read an agent run's outcome", error);
        return "running" as const;
      });
      if (!mountedRef.current) return;
      if (outcome !== "running") {
        promptsRef.current.delete(id);
        if (outcome === "failed") onFailedRef.current(prompt, threadId);
        break;
      }
      await new Promise((resolve) =>
        window.setTimeout(resolve, OUTCOME_CHECK_INTERVAL_MS),
      );
    }
    checkingRef.current.delete(id);
  }, []);

  useEffect(() => {
    for (const prompt of promptsRef.current.values()) {
      const threadId =
        getAgentChatSubmitTarget(prompt.submitMessageId)?.threadId ??
        prompt.tabId;
      if (observedThreadStarts.has(threadId) && !runningThreadIds.has(threadId))
        void check(prompt, threadId);
    }
  }, [check, observedThreadStarts, runningThreadIds]);

  return useCallback((prompt: Prompt) => {
    promptsRef.current.set(prompt.submitMessageId, prompt);
    void prompt.delivery.then(({ delivered }) => {
      if (!delivered) promptsRef.current.delete(prompt.submitMessageId);
    });
  }, []);
}
