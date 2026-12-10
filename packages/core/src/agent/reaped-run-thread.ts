import {
  getThread,
  updateThreadData,
  withThreadDataLock,
} from "../chat-threads/store.js";
import { RUN_NOT_STARTED_METADATA_KEY } from "../shared/agent-chat-run-not-started.js";
import {
  AgentRunJournalUnreadableError,
  readStoppedRunForThreadFold,
} from "./run-store.js";
import {
  buildAssistantTurnSegments,
  extractThreadMeta,
  foldAssistantTurnWithSteers,
  isRunPrompt,
  normalizeThreadRepository,
} from "./thread-data-builder.js";

function readThreadRepository(
  threadId: string,
  turnId: string,
  threadData: string,
) {
  let repository: unknown;
  try {
    repository = JSON.parse(threadData || "{}");
  } catch (cause) {
    throw new AgentRunJournalUnreadableError(
      threadId,
      turnId,
      0,
      "invalid_thread_data",
      { cause },
    );
  }

  const unreadable = (message: string) =>
    new AgentRunJournalUnreadableError(
      threadId,
      turnId,
      0,
      "invalid_thread_data",
      { cause: new Error(message) },
    );
  if (
    typeof repository !== "object" ||
    repository === null ||
    Array.isArray(repository)
  ) {
    throw unreadable("Stored thread data is not a repository object");
  }
  const messages = (repository as { messages?: unknown }).messages;
  if (
    messages !== undefined &&
    (!Array.isArray(messages) ||
      !messages.every((entry) => {
        if (
          typeof entry !== "object" ||
          entry === null ||
          Array.isArray(entry)
        ) {
          return false;
        }
        const storedMessage = (entry as { message?: unknown }).message;
        const message = storedMessage ?? entry;
        return (
          typeof message === "object" &&
          message !== null &&
          !Array.isArray(message) &&
          typeof (message as { id?: unknown }).id === "string" &&
          (message as { id: string }).id.length > 0
        );
      }))
  ) {
    throw unreadable("Stored thread data has malformed messages");
  }
  return normalizeThreadRepository(repository);
}

/**
 * Saves the reply of a run the server ended because its worker stopped
 * (a crash, a killed function) into the thread, the way a run that finishes
 * saves its own. That worker held the reply only in memory, so without this
 * the turn's finished tool calls exist only in the run ledger, which is
 * pruned, and the thread forgets an email already went out.
 *
 * A run continued in its turn is saved as the first part of that turn's
 * reply; one with nothing after it keeps its error. Nothing is saved once a
 * later turn started or a later prompt was saved, because the reply would
 * land under that prompt instead of its own.
 */
export async function foldReapedRunIntoThread(
  runId: string,
  terminalError?: { error: string; errorCode: string },
): Promise<"projected" | "superseded" | "retry"> {
  const run = await readStoppedRunForThreadFold(runId);
  if (!run || run.laterTurnStarted) return "superseded";
  const events = [...run.events];
  if (terminalError) {
    const last = events.at(-1);
    if (
      last &&
      (last.event.type === "done" ||
        last.event.type === "error" ||
        last.event.type === "missing_api_key" ||
        last.event.type === "loop_limit" ||
        last.event.type === "auto_continue")
    ) {
      events[events.length - 1] = {
        ...last,
        event: { type: "error", ...terminalError },
      };
    } else {
      events.push({
        seq: (last?.seq ?? -1) + 1,
        event: { type: "error", ...terminalError },
      });
    }
  }
  const { overlayCompletedExecutionStepOutcomes } =
    await import("./engine/tool-call-journal-seed.js");
  const projectedEvents = await overlayCompletedExecutionStepOutcomes(
    run.threadId,
    run.turnId,
    events.map(({ event }) => event),
  );
  const { assistant, steered } = buildAssistantTurnSegments(
    projectedEvents.map((event, seq) => ({ seq, event })),
    runId,
    {
      turnId: run.turnId,
      suppressInternalContinuation: run.continuedInTurn,
    },
  );
  if (!assistant && steered.length === 0) return "projected";
  return withThreadDataLock(run.threadId, async () => {
    const thread = await getThread(run.threadId);
    if (!thread) return "superseded";
    const repo = readThreadRepository(
      run.threadId,
      run.turnId,
      thread.threadData,
    );
    // A thread with no messages has no tail for the retry check below to wait
    // on, so retrying would defer forever and fail every sweep.
    if (repo.messages.length === 0) {
      console.warn(
        `[agent-chat] dropping stopped run ${runId}: thread ${run.threadId} has no messages (turn ${run.turnId})`,
      );
      return "superseded";
    }
    const folded = foldAssistantTurnWithSteers(repo, assistant, steered, {
      runId,
      turnId: run.turnId,
    });
    const meta = extractThreadMeta(folded);
    let rejectedDisposition: "superseded" | "retry" = "superseded";
    const updated = await updateThreadData(
      run.threadId,
      JSON.stringify(folded),
      thread.title,
      meta.preview || thread.preview,
      folded.messages.length,
      {
        beforeUpdate: async (tx) => {
          await tx.execute({
            sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
            args: [
              `agent-native:turn-execution-lease:${run.threadId}:${run.turnId}`,
            ],
          });
          const leaseResult = await tx.execute({
            sql: `SELECT owner_run_id, generation
                  FROM agent_execution_leases
                  WHERE thread_id = ? AND turn_id = ? FOR UPDATE`,
            args: [run.threadId, run.turnId],
          });
          const lease = leaseResult.rows[0] as
            | { owner_run_id?: string; generation?: number | string }
            | undefined;
          if (
            (run.workerGeneration !== null && !lease) ||
            (lease &&
              (lease.owner_run_id !== runId ||
                (run.workerGeneration !== null &&
                  String(lease.generation) !== run.workerGeneration)))
          ) {
            return false;
          }
          const { rows } = await tx.execute({
            sql: `SELECT thread_data FROM chat_threads
                  WHERE id = ? AND owner_email = ? FOR UPDATE`,
            args: [run.threadId, thread.ownerEmail],
          });
          const currentThreadData = (
            rows[0] as { thread_data?: string } | undefined
          )?.thread_data;
          if (typeof currentThreadData !== "string") return false;
          const currentRepo = readThreadRepository(
            run.threadId,
            run.turnId,
            currentThreadData,
          );
          const last =
            currentRepo.messages.at(-1)?.message ?? currentRepo.messages.at(-1);
          const ownsPrompt =
            last?.role === "user"
              ? isRunPrompt(last, { runId, ...run })
              : last?.role === "assistant" &&
                last.metadata?.custom?.turnId === run.turnId;
          const unstartedTurnId =
            last?.role === "user"
              ? last.metadata?.custom?.submittedTurnId
              : last?.role === "assistant"
                ? last.metadata?.custom?.turnId
                : undefined;
          const isRefusedNewerTurn =
            last?.metadata?.custom?.[RUN_NOT_STARTED_METADATA_KEY] === true &&
            typeof unstartedTurnId === "string" &&
            unstartedTurnId !== run.turnId;
          // A reply by another turn at the tail means this turn's prompt never
          // reached the thread, and a stopped run cannot save it later. Only a
          // newer prompt still waiting for its run row can resolve by retrying.
          const tailReplyTurnId =
            last?.role === "assistant"
              ? last.metadata?.custom?.turnId
              : undefined;
          const tailIsOtherTurnReply =
            typeof tailReplyTurnId === "string" &&
            tailReplyTurnId !== run.turnId;
          if (!ownsPrompt && !isRefusedNewerTurn && !tailIsOtherTurnReply) {
            rejectedDisposition = "retry";
            if (
              last?.role === "user" &&
              typeof unstartedTurnId === "string" &&
              unstartedTurnId.length > 0
            ) {
              const custom = last.metadata?.custom;
              const { rows: pending } = await tx.execute({
                sql: `SELECT 1 FROM agent_runs
                      WHERE thread_id = ? AND COALESCE(turn_id, id) = ?
                        AND status = 'running'
                      UNION ALL
                      SELECT 1 FROM agent_chat_submission_inbox
                      WHERE thread_id = ? AND state = 'queued'
                        AND message_id IN (?, ?, ?, ?)
                      LIMIT 1`,
                args: [
                  run.threadId,
                  unstartedTurnId,
                  run.threadId,
                  last.id,
                  typeof custom?.agentNativeQueuedMessageId === "string"
                    ? custom.agentNativeQueuedMessageId
                    : null,
                  typeof custom?.agentKitMessageId === "string"
                    ? custom.agentKitMessageId
                    : null,
                  unstartedTurnId.startsWith("queued-")
                    ? unstartedTurnId.slice("queued-".length)
                    : null,
                ],
              });
              if (pending.length === 0) {
                rejectedDisposition = "superseded";
                console.warn(
                  `[agent-chat] dropping stopped run ${runId}: tail prompt for turn ${unstartedTurnId} cannot start in thread ${run.threadId} (turn ${run.turnId})`,
                );
              }
            }
          }
          if (!ownsPrompt && !isRefusedNewerTurn && tailIsOtherTurnReply) {
            console.warn(
              `[agent-chat] dropping stopped run ${runId}: its prompt never reached thread ${run.threadId} (turn ${run.turnId})`,
            );
          }
          return ownsPrompt;
        },
      },
    );
    return updated ? "projected" : rejectedDisposition;
  });
}
