import { fail } from "@agent-native/core/action";

import type { GmailOutboxOperation } from "../../shared/gmail-outbox.js";
import { pendingOutboxRetry } from "./gmail-outbox-retry.js";
import {
  enqueueGmailOutbox,
  flushGmailOutbox,
  getGmailOutboxStatus,
} from "./gmail-outbox.js";
import { notifyMailInboxChanged } from "./mail-inbox-notify.js";
import { kickMailboxSync } from "./mail-sync-kick.js";
import type { SampleThreadTriagePatch } from "./sample-mail-state.js";

export function sampleTriagePatch(
  operation: GmailOutboxOperation,
): SampleThreadTriagePatch {
  switch (operation.type) {
    case "archive":
      if (operation.labelId) {
        fail("That label is not available in the sample mailbox.", {
          errorCode: "sample_operation_unsupported",
          statusCode: 400,
        });
      }
      return { isArchived: true };
    case "set-unread":
      if (operation.readMessageIds || operation.reminderUnread) {
        fail("Sample conversations only support thread-level unread state.", {
          errorCode: "sample_operation_unsupported",
          statusCode: 400,
        });
      }
      return { isUnread: operation.unread };
    case "set-starred":
      return { isStarred: operation.starred };
    case "set-label":
      if (operation.moveInbox) {
        fail("Moving sample conversations between folders is unsupported.", {
          errorCode: "sample_operation_unsupported",
          statusCode: 400,
        });
      }
      if (operation.labelId === "sample-projects") {
        return {
          labelIds: operation.change === "add" ? ["sample-projects"] : [],
        };
      }
      if (operation.labelId === "INBOX") {
        return { isArchived: operation.change === "remove" };
      }
      fail("That label is not available in the sample mailbox.", {
        errorCode: "sample_operation_unsupported",
        statusCode: 400,
      });
    case "move-label": {
      const supportedLabels = new Set(["INBOX", "sample-projects"]);
      if (
        [...operation.addLabelIds, ...operation.removeLabelIds].some(
          (labelId) => !supportedLabels.has(labelId),
        )
      ) {
        fail("That label is not available in the sample mailbox.", {
          errorCode: "sample_operation_unsupported",
          statusCode: 400,
        });
      }
      return {
        ...(operation.addLabelIds.includes("INBOX")
          ? { isArchived: false }
          : operation.removeLabelIds.includes("INBOX")
            ? { isArchived: true }
            : {}),
        ...(operation.addLabelIds.includes("sample-projects")
          ? { labelIds: ["sample-projects"] }
          : operation.removeLabelIds.includes("sample-projects")
            ? { labelIds: [] }
            : {}),
      };
    }
    case "snooze":
      if (operation.replyRule || operation.baselineMessageIds) {
        fail("Sample conversations do not support Gmail reply rules.", {
          errorCode: "sample_operation_unsupported",
          statusCode: 400,
        });
      }
      return {
        isSnoozed: true,
        reminderAt: operation.until,
        ...(operation.markDone ? { isArchived: true } : {}),
      };
    case "unsnooze":
      return {
        isSnoozed: false,
        reminderAt: null,
        ...(operation.moveToInbox ? { isArchived: false } : {}),
      };
    case "send":
      fail("Sample conversations cannot send email.", {
        errorCode: "sample_operation_unsupported",
        statusCode: 400,
      });
  }
}

export async function applyGmailThreadOperation(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
  operation: GmailOutboxOperation;
}) {
  const { ownerEmail, accountEmail, clientMutationId } = input;
  const queued = await enqueueGmailOutbox(input);
  const flushed = await flushGmailOutbox({
    ownerEmail,
    accountEmail,
    clientMutationIds: [clientMutationId],
  });
  const status = (
    await getGmailOutboxStatus({
      ownerEmail,
      accountEmail,
      clientMutationIds: [clientMutationId],
    })
  ).items[0];
  if (!status || status.status === "not_found") {
    fail("The Gmail operation status could not be confirmed.", {
      errorCode: "gmail_outbox_unavailable",
      statusCode: 503,
    });
  }
  const result = flushed.results.find(
    (item) => item.clientMutationId === clientMutationId,
  );
  if (
    status.status === "failed" ||
    status.status === "uncertain" ||
    status.status === "cancelled"
  ) {
    const code =
      result?.errorCode ?? status.lastErrorCode ?? "gmail_outbox_failed";
    fail(
      status.status === "uncertain"
        ? "Gmail did not confirm this change. It may not have applied."
        : "Gmail did not apply this change.",
      {
        errorCode: code,
        statusCode: code === "gmail_rate_limited" ? 429 : 502,
      },
    );
  }
  const retry = pendingOutboxRetry(status);
  if (retry)
    return {
      retrying: true as const,
      queued,
      nextAttemptAt: retry.nextAttemptAt,
      errorCode: status.lastErrorCode,
    };
  await kickMailboxSync({ ownerEmail, accountEmail, reason: "send" });
  notifyMailInboxChanged(ownerEmail, accountEmail);
  return { retrying: false as const, queued, status: status.status, result };
}
