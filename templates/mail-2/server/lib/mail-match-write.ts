import { randomUUID } from "node:crypto";

import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";
import { fail } from "@agent-native/core/action";

import type { BulkActionRecord } from "../../shared/bulk-actions.js";
import type { GmailOutboxOperation } from "../../shared/gmail-outbox.js";
import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import { SAMPLE_MAIL_ACCOUNT } from "../../shared/sample-mail.js";
import { recordBulkAction, updateBulkAction } from "./bulk-actions-store.js";
import { GmailReadError } from "./gmail-connection.js";
import { ensureAutoArchivedLabelId } from "./mail-auto-archive-mailbox.js";
import {
  finishAutoArchiveRun,
  insertPendingAutoArchiveLog,
  readLatestMirrorMessageIds,
  setAutoArchiveLogStatus,
  startAutoArchiveRun,
  type AutoArchiveRuleRow,
} from "./mail-auto-archive-store.js";
import {
  applyGmailThreadOperation,
  sampleTriagePatch,
} from "./mail-thread-write.js";
import { ensureMail2Database } from "./mail2-database.js";
import { updateSampleThreadTriageMany } from "./sample-mail-state.js";

export async function writeThreads(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  operation: GmailOutboxOperation & { threadIds: string[] };
}): Promise<"applied" | "pending"> {
  if (input.accountEmail === SAMPLE_MAIL_ACCOUNT) {
    await updateSampleThreadTriageMany(
      input.operation.threadIds,
      sampleTriagePatch(input.operation),
    );
    return "applied";
  }
  const write = await applyGmailThreadOperation(input);
  return !write.retrying && write.status === "completed"
    ? "applied"
    : "pending";
}

type MatchWrite = {
  write: "applied" | "pending";
  threadIds: string[];
  receipt?: ReturnType<typeof actionReceipt>;
};

export async function archiveMatches(input: {
  ownerEmail: string;
  accountEmail: string;
  criteria: string;
  threadIds: string[];
}): Promise<MatchWrite> {
  const { ownerEmail, accountEmail, criteria, threadIds } = input;
  const id = randomUUID();
  await recordBulkAction(ownerEmail, {
    id,
    accountEmail,
    actionType: "archiveMatching",
    query: criteria,
    threadIds,
    active: true,
  });
  try {
    const write = await writeThreads({
      ownerEmail,
      accountEmail,
      clientMutationId: id,
      operation: { type: "archive", threadIds },
    });
    await updateBulkAction(ownerEmail, {
      id,
      status: "applied",
      active: false,
    });
    return {
      write,
      threadIds,
      receipt: actionReceipt(archivedLabel(threadIds.length, criteria), {
        action: "undo-bulk-action",
        args: { id, operation: "restore" },
      }),
    };
  } catch (error) {
    await updateBulkAction(ownerEmail, { id, status: "failed", active: false });
    throw error;
  }
}

export async function restoreArchivedMatches(
  ownerEmail: string,
  record: BulkActionRecord,
): Promise<void> {
  const { id, accountEmail, threadIds } = record;
  try {
    await ensureMail2Database();
    const write = await writeThreads({
      ownerEmail,
      accountEmail,
      clientMutationId: randomUUID(),
      operation: {
        type: "set-label",
        labelId: "INBOX",
        change: "add",
        threadIds,
      },
    });
    if (write === "pending") {
      fail("The inbox restore is still pending.", {
        errorCode: "gmail_restore_pending",
        statusCode: 503,
      });
    }
  } catch (error) {
    await updateBulkAction(ownerEmail, {
      id,
      status: "applied",
      active: false,
    });
    if (!(error instanceof GmailReadError)) throw error;
    fail(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
    });
  }
}

export async function archiveMatchesForRule(input: {
  rule: AutoArchiveRuleRow;
  items: InboxThreadItem[];
  checked: number;
  undecided: number;
}): Promise<MatchWrite> {
  const { rule, items } = input;
  const { ownerEmail, accountEmail } = rule;
  const sample = accountEmail === SAMPLE_MAIL_ACCOUNT;
  const clientMutationId = randomUUID();
  const runId = await startAutoArchiveRun(rule, "manual");
  const finish = (
    status: "ok" | "partial" | "failed",
    archived: number,
    errorCode: string | null,
  ) =>
    finishAutoArchiveRun(runId, {
      status,
      scanned: input.checked,
      archived,
      kept: input.checked - input.undecided - items.length,
      unclear: input.undecided,
      failed: errorCode ? items.length : 0,
      errorCode,
    });
  try {
    const threadIds = items.map(({ threadId }) => threadId);
    const [latest, labelId] = await Promise.all([
      readLatestMirrorMessageIds(ownerEmail, accountEmail, threadIds),
      sample ? undefined : ensureAutoArchivedLabelId(ownerEmail, accountEmail),
    ]);
    const claimed = await insertPendingAutoArchiveLog(
      rule,
      runId,
      items.map((item) => ({
        threadId: item.threadId,
        latestMessageId: latest.get(item.threadId) ?? item.threadId,
        clientMutationId,
        subject: item.subject,
        fromName: item.from,
        fromEmail: item.fromEmail,
        reason: "ai_match" as const,
        decidedBy: "ai" as const,
      })),
    );
    const claimedIds = claimed.map(({ threadId }) => threadId);
    const status = input.undecided > 0 ? "partial" : "ok";
    if (claimedIds.length === 0) {
      await finish(status, 0, null);
      return { write: "applied", threadIds: [] };
    }
    const write = await writeThreads({
      ownerEmail,
      accountEmail,
      clientMutationId,
      operation: {
        type: "archive",
        threadIds: claimedIds,
        ...(labelId ? { labelId } : {}),
      },
    });
    if (write === "applied")
      await setAutoArchiveLogStatus(ownerEmail, clientMutationId, "archived");
    await finish(status, claimedIds.length, null);
    return {
      write,
      threadIds: claimedIds,
      ...(write === "applied"
        ? {
            receipt: actionReceipt(
              archivedLabel(claimedIds.length, rule.prompt),
              {
                action: "undo-auto-archive",
                args: { accountEmail, threadIds: claimedIds },
              },
            ),
          }
        : {}),
    };
  } catch (error) {
    const errorCode =
      error instanceof Error &&
      "errorCode" in error &&
      typeof error.errorCode === "string"
        ? error.errorCode
        : "unexpected_error";
    await setAutoArchiveLogStatus(
      ownerEmail,
      clientMutationId,
      "failed",
      errorCode,
    );
    await finish("failed", 0, errorCode);
    throw error;
  }
}

export function archivedLabel(count: number, criteria: string): string {
  const automated =
    /\bautomated\b/i.test(criteria) &&
    !/\b(?:not|non|except|without|isn['’]t|aren['’]t)\b/i.test(criteria);
  return `Archived ${count} ${automated ? "automated " : ""}message${count === 1 ? "" : "s"}`;
}

const REVERSIBLE = {
  mark_read: {
    done: "Marked as read",
    apply: () => ({ type: "set-unread", unread: false }) as const,
    revert: () => ({ type: "set-unread", unread: true }) as const,
  },
  star: {
    done: "Starred",
    apply: () => ({ type: "set-starred", starred: true }) as const,
    revert: () => ({ type: "set-starred", starred: false }) as const,
  },
  label: {
    done: "Labeled",
    apply: (labelId: string) =>
      ({ type: "set-label", labelId, change: "add" }) as const,
    revert: (labelId: string) =>
      ({ type: "set-label", labelId, change: "remove" }) as const,
  },
};

export async function changeMatches(input: {
  ownerEmail: string;
  accountEmail: string;
  operation: keyof typeof REVERSIBLE;
  labelId: string;
  threadIds: string[];
}): Promise<MatchWrite> {
  const { ownerEmail, accountEmail, labelId, threadIds } = input;
  const { done, apply, revert } = REVERSIBLE[input.operation];
  const write = await writeThreads({
    ownerEmail,
    accountEmail,
    clientMutationId: randomUUID(),
    operation: { ...apply(labelId), threadIds },
  });
  return {
    write,
    threadIds,
    receipt: actionReceipt(`${done} (${threadIds.length})`, {
      action: "manage-gmail-thread",
      args: { accountEmail, operation: { ...revert(labelId), threadIds } },
    }),
  };
}
