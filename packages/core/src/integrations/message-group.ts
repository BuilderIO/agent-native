import {
  absorbPendingTasksIntoTask,
  getPendingTask,
  listPendingTasksForThread,
  type PendingTask,
} from "./pending-tasks-store.js";
import type { IncomingMessage, PlatformAdapter } from "./types.js";

/** How long no new update of a group must arrive before its turn starts. */
export const MESSAGE_GROUP_QUIET_MS = 1_000;
/** The longest a turn waits for the rest of its group. */
export const MESSAGE_GROUP_MAX_WAIT_MS = 3_000;
const MESSAGE_GROUP_POLL_MS = 200;

export interface CollectMessageGroupOptions {
  quietMs?: number;
  maxWaitMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

function waitingGroupMembers(
  task: PendingTask,
  incoming: IncomingMessage,
  pending: PendingTask[],
): Array<{ id: string; incoming: IncomingMessage }> {
  return pending.flatMap((row) => {
    if (row.id === task.id) return [];
    try {
      const other = (JSON.parse(row.payload) as { incoming?: IncomingMessage })
        .incoming;
      return other &&
        other.platform === incoming.platform &&
        other.messageGroupId === incoming.messageGroupId
        ? [{ id: row.id, incoming: other }]
        : [];
      // coercion-ok: an unreadable queued row is not part of this group; its own task records the parse error
    } catch {
      return [];
    }
  });
}

export class MessageGroupStateUnknownError extends Error {
  constructor(taskId: string, foldError: unknown, readError: unknown) {
    super(
      `Could not tell whether the message group was saved on task ${taskId}: the fold failed (${errorText(foldError)}) and reading the task back failed (${errorText(readError)}).`,
      { cause: foldError },
    );
    this.name = "MessageGroupStateUnknownError";
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Fold the waiting updates of a message group (a Telegram album) into the
 * task being processed, so the group gets one agent turn. Waits until no new
 * update of the group has arrived for `quietMs`, at most `maxWaitMs`. An
 * update that arrives after that gets its own turn.
 *
 * The folded tasks are closed and `payloadFor(merged)` is saved on the task in
 * one transaction, so a retry of the task still has every update. If that
 * transaction fails, this throws and the other updates stay queued. If the
 * call fails after the transaction committed, such as a connection lost right
 * after COMMIT, the merged message is read back from the task's saved payload.
 *
 * Returns the merged message, or null when there was nothing to merge.
 */
export async function collectMessageGroup(
  task: PendingTask,
  incoming: IncomingMessage,
  adapter: PlatformAdapter,
  payloadFor: (merged: IncomingMessage) => string,
  options: CollectMessageGroupOptions = {},
): Promise<IncomingMessage | null> {
  const mergeMessageGroup = adapter.mergeMessageGroup;
  if (!incoming.messageGroupId || !mergeMessageGroup) return null;
  const quietMs = options.quietMs ?? MESSAGE_GROUP_QUIET_MS;
  const maxWaitMs = options.maxWaitMs ?? MESSAGE_GROUP_MAX_WAIT_MS;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let waitedMs = 0;
  let quietForMs = 0;
  let lastCount = -1;
  for (;;) {
    const count = waitingGroupMembers(
      task,
      incoming,
      await listPendingTasksForThread(task.platform, task.externalThreadId),
    ).length;
    if (count !== lastCount) {
      lastCount = count;
      quietForMs = 0;
    }
    if (quietForMs >= quietMs || waitedMs >= maxWaitMs) break;
    await sleep(MESSAGE_GROUP_POLL_MS);
    waitedMs += MESSAGE_GROUP_POLL_MS;
    quietForMs += MESSAGE_GROUP_POLL_MS;
  }

  const members = waitingGroupMembers(
    task,
    incoming,
    await listPendingTasksForThread(task.platform, task.externalThreadId),
  );
  if (members.length === 0) return null;
  const memberMessages = new Map(
    members.map((member) => [member.id, member.incoming]),
  );
  const result: { merged?: IncomingMessage } = {};
  try {
    await absorbPendingTasksIntoTask(
      task.id,
      members.map((member) => member.id),
      (absorbedTaskIds) => {
        result.merged = mergeMessageGroup([
          incoming,
          ...absorbedTaskIds.flatMap((id) => {
            const message = memberMessages.get(id);
            return message ? [message] : [];
          }),
        ]);
        return payloadFor(result.merged);
      },
    );
  } catch (err) {
    const saved = await savedMergedMessage(task).catch((readError) => {
      throw new MessageGroupStateUnknownError(task.id, err, readError);
    });
    if (!saved) throw err;
    console.warn(
      `[integrations] Folding the message group into task ${task.id} reported an error after it was saved; answering with the saved group:`,
      err,
    );
    return saved;
  }
  return result.merged ?? null;
}

async function savedMergedMessage(
  task: PendingTask,
): Promise<IncomingMessage | null> {
  const current = await getPendingTask(task.id);
  if (!current || current.payload === task.payload) return null;
  return (
    (JSON.parse(current.payload) as { incoming?: IncomingMessage }).incoming ??
    null
  );
}
