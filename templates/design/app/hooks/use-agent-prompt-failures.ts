import {
  AGENT_CHAT_RUNNING_EVENT,
  getAgentChatSubmitTarget,
  isContinuationTerminalReason,
  isRequestedStopAbortReason,
  resolveAgentChatRunningThreadId,
  useAgentChatRunningThreads,
  type AgentChatRunningEventDetail,
} from "@agent-native/core/client/agent-chat";
import { agentNativePath } from "@agent-native/core/client/api-path";
import { useCallback, useEffect, useRef } from "react";

const QUICK_CHECKS = 10;
const QUICK_CHECK_INTERVAL_MS = 1_000;
const SLOW_CHECK_INTERVAL_MS = 5_000;
// The server briefly reports no run while it closes a stalled one.
const NO_RUN_CONFIRMATIONS = 5;
// About five minutes of reads that all fail.
const MAX_FAILED_READS = 70;

export interface SentAgentPrompt {
  submitMessageId: string;
  tabId: string;
  delivery: Promise<{ delivered: boolean }>;
}

type RunOutcome = "running" | "failed" | "ended" | "no-run";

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
  if (run.status === "completed") return "ended";
  if (run.status !== "aborted") return "no-run";
  return reason &&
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
  const startFailedRef = useRef(new Set<string>());
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    const onRunning = (event: Event) => {
      const { detail } = event as CustomEvent<AgentChatRunningEventDetail>;
      const threadId = resolveAgentChatRunningThreadId(detail);
      if (!threadId) return;
      if (detail.isRunning) startFailedRef.current.delete(threadId);
      else if (detail.reason === "start_failed")
        startFailedRef.current.add(threadId);
    };
    window.addEventListener(AGENT_CHAT_RUNNING_EVENT, onRunning);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(AGENT_CHAT_RUNNING_EVENT, onRunning);
    };
  }, []);

  const check = useCallback(async (prompt: Prompt, threadId: string) => {
    const id = prompt.submitMessageId;
    if (checkingRef.current.has(id)) return;
    checkingRef.current.add(id);
    // The browser can see the run end before the server has recorded it, and a
    // failed read says nothing, so keep asking until the server gives an end.
    let noRunReads = 0;
    let failedReads = 0;
    for (let attempt = 1; ; attempt += 1) {
      let outcome: RunOutcome | "unreadable" = await readRunOutcome(
        threadId,
      ).catch((error: unknown) => {
        console.warn("[design] could not read an agent run's outcome", error);
        return "unreadable" as const;
      });
      if (!mountedRef.current) return;
      failedReads = outcome === "unreadable" ? failedReads + 1 : 0;
      // Keep the prompt: the next run change or window focus checks it again.
      if (failedReads >= MAX_FAILED_READS) break;
      noRunReads = outcome === "no-run" ? noRunReads + 1 : 0;
      if (noRunReads >= NO_RUN_CONFIRMATIONS) {
        // No run and no failed start: the message may be queued, so keep the
        // prompt and check again when its run stops.
        if (!startFailedRef.current.has(threadId)) break;
        outcome = "failed";
      }
      if (outcome === "failed" || outcome === "ended") {
        promptsRef.current.delete(id);
        if (outcome === "failed") onFailedRef.current(prompt, threadId);
        break;
      }
      await new Promise((resolve) =>
        window.setTimeout(
          resolve,
          attempt < QUICK_CHECKS
            ? QUICK_CHECK_INTERVAL_MS
            : SLOW_CHECK_INTERVAL_MS,
        ),
      );
    }
    checkingRef.current.delete(id);
  }, []);

  useEffect(() => {
    const checkStopped = () => {
      for (const prompt of promptsRef.current.values()) {
        const threadId =
          getAgentChatSubmitTarget(prompt.submitMessageId)?.threadId ??
          prompt.tabId;
        if (
          observedThreadStarts.has(threadId) &&
          !runningThreadIds.has(threadId)
        )
          void check(prompt, threadId);
      }
    };
    checkStopped();
    window.addEventListener("focus", checkStopped);
    return () => window.removeEventListener("focus", checkStopped);
  }, [check, observedThreadStarts, runningThreadIds]);

  return useCallback((prompt: Prompt) => {
    promptsRef.current.set(prompt.submitMessageId, prompt);
    void prompt.delivery.then(({ delivered }) => {
      if (!delivered) promptsRef.current.delete(prompt.submitMessageId);
    });
  }, []);
}
