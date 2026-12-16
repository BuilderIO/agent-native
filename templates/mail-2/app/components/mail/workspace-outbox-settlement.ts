import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { z } from "zod";

import type { MailOutboxEntry } from "../../hooks/use-mail-outbox";
import { MAIL_INBOX_PUSH_EVENT } from "../../lib/mail-inbox-push-events";
import type { MailLocalStore } from "../../lib/mail-local-store";
import { shouldReconcileRejectedOperation } from "./reconcile-read-failure";
import {
  mergeInverseOffer,
  undoOperationApplied,
  updateOwnedUndo,
  type UndoMutationRecords,
  type UndoOwner,
  type WorkspaceArchiveUndo,
} from "./use-workspace-bulk-actions";

type Context = {
  store: MailLocalStore | null | undefined;
  localFirstEnabled: boolean;
  readOutboxThreadState: (entry: MailOutboxEntry) => Promise<unknown>;
  undoScopeRef: MutableRefObject<string>;
  connectionIdRef: MutableRefObject<string | undefined>;
  undoOwner: UndoOwner;
  undoMutationRecords: UndoMutationRecords;
  bulkOutboxMutationIds: MutableRefObject<Set<string>>;
  setArchiveUndo: Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>;
  setArchiveUndoError: Dispatch<SetStateAction<string>>;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setComposeNoticeState: Dispatch<SetStateAction<string>>;
  onReminderOutcome: (id: string, failed: boolean, startedAt: number) => void;
  t: (key: string) => string;
};
const ThreadStateSchema = z.object({
  accountEmail: z.string().email(),
  clientMutationId: z.string().min(1),
  connectionId: z.string().min(1),
  facts: z.array(
    z.object({
      threadId: z.string().min(1),
      exists: z.boolean(),
      inInbox: z.boolean().optional(),
      discarded: z.boolean().optional(),
      messageLabels: z.array(z.array(z.string().min(1))).optional(),
    }),
  ),
});

function restoresInbox(operation: MailOutboxEntry["operation"]): boolean {
  if (operation.type === "set-label")
    return operation.labelId === "INBOX" && operation.change === "add";
  if (operation.type === "move-label")
    return operation.addLabelIds.includes("INBOX");
  return false;
}

export async function settleWorkspaceOutbox(
  entry: MailOutboxEntry,
  status: "completed" | "failed" | "cancelled" | "rejected" | "uncertain",
  context: Context,
): Promise<boolean> {
  const {
    store,
    localFirstEnabled,
    readOutboxThreadState,
    undoScopeRef,
    connectionIdRef,
    undoOwner,
    undoMutationRecords,
    bulkOutboxMutationIds,
    setArchiveUndo,
    setArchiveUndoError,
    setGmailActionError,
    setComposeNoticeState,
    onReminderOutcome,
    t,
  } = context;
  const settlementScope = undoScopeRef.current;
  const undoRecord = undoMutationRecords.current.get(entry.clientMutationId);
  const ownsNotice = () =>
    !!undoRecord &&
    undoRecord.scope === undoScopeRef.current &&
    undoRecord.owner === undoOwner.current.generation;
  const claimed = ownsNotice();
  if (
    (status === "failed" || status === "uncertain") &&
    ownsNotice() &&
    !undoRecord?.reportOnly &&
    undoRecord
  ) {
    undoRecord.verificationPending = true;
    setArchiveUndo((current) => {
      if (!ownsNotice()) return current;
      if (undoRecord.inverseOffer)
        return mergeInverseOffer(
          current,
          undoRecord.inverseOffer,
          undoMutationRecords.current,
        );
      return updateOwnedUndo(
        current,
        entry.clientMutationId,
        undoScopeRef.current,
        undoMutationRecords.current,
      );
    });
  }
  if (
    store &&
    (!store.matchesOutboxEntry(entry) ||
      store.scope.connectionId !== connectionIdRef.current ||
      (entry.connectionId && entry.connectionId !== store.scope.connectionId))
  )
    throw new Error("Mail account changed during reconciliation.");
  if (status === "uncertain") {
    if (ownsNotice()) {
      if (undoRecord?.reportOnly)
        setComposeNoticeState(t("mail.compose.gmailActionError"));
      else setArchiveUndoError(t("mail.compose.gmailActionError"));
      setGmailActionError(t("mail.compose.gmailActionError"));
    }
    return claimed;
  }
  if (status === "rejected") {
    if (store && entry.operation.type !== "send")
      await store.settleModifiers(entry.clientMutationId, false);
    if (undoScopeRef.current !== settlementScope)
      throw new Error("Mail account changed during reconciliation.");
    bulkOutboxMutationIds.current.delete(entry.clientMutationId);
    if (undoRecord && ownsNotice()) {
      if (undoRecord.reportOnly) {
        setComposeNoticeState(t("mail.compose.gmailActionError"));
        setArchiveUndoError(t("mail.compose.gmailActionError"));
        setGmailActionError(t("mail.compose.gmailActionError"));
        undoMutationRecords.current.delete(entry.clientMutationId);
        return claimed;
      }
      undoRecord.verificationPending = false;
      if (!undoRecord.inverseOffer && entry.operation.type !== "send")
        undoRecord.invalidThreadIds = entry.operation.threadIds;
      setArchiveUndo((current) => {
        if (!ownsNotice()) return current;
        if (undoRecord.inverseOffer)
          return mergeInverseOffer(
            current,
            undoRecord.inverseOffer,
            undoMutationRecords.current,
          );
        return updateOwnedUndo(
          current,
          entry.clientMutationId,
          undoScopeRef.current,
          undoMutationRecords.current,
        );
      });
      setArchiveUndoError(t("mail.compose.gmailActionError"));
      setGmailActionError(t("mail.compose.gmailActionError"));
    }
    return claimed;
  }
  if (
    !store &&
    localFirstEnabled &&
    status !== "failed" &&
    entry.operation.type !== "send"
  )
    throw new Error("Mail cache is not ready for reconciliation.");
  if (status === "failed" && ownsNotice()) {
    setGmailActionError(t("mail.compose.gmailActionError"));
    if (undoRecord?.reportOnly)
      setComposeNoticeState(t("mail.compose.gmailActionError"));
    else setArchiveUndoError(t("mail.compose.gmailActionError"));
  }
  if (
    entry.operation.type === "snooze" &&
    status === "failed" &&
    entry.status !== "scheduled"
  )
    for (const id of entry.operation.threadIds)
      onReminderOutcome(id, true, entry.createdAt);
  if (
    status === "completed" &&
    (entry.operation.type === "snooze" || entry.operation.type === "unsnooze")
  )
    for (const id of entry.operation.threadIds)
      onReminderOutcome(id, false, entry.createdAt);
  let authoritative:
    | Awaited<
        ReturnType<NonNullable<typeof store>["reconcileRejectedModifiers"]>
      >
    | undefined;
  if (
    status === "failed" &&
    (shouldReconcileRejectedOperation(entry.operation) ||
      (undoRecord && !undoRecord.reportOnly && entry.operation.type !== "send"))
  ) {
    if (store) {
      authoritative = await store.reconcileRejectedModifiers(
        entry.operation.threadIds,
      );
    } else {
      if (!entry.connectionId || entry.connectionId !== connectionIdRef.current)
        throw new Error("Mail connection is not available for reconciliation.");
      const result = ThreadStateSchema.parse(
        await readOutboxThreadState(entry),
      );
      if (
        undoScopeRef.current !== settlementScope ||
        result.accountEmail.toLowerCase() !==
          entry.accountEmail.trim().toLowerCase() ||
        result.clientMutationId !== entry.clientMutationId ||
        entry.connectionId !== result.connectionId ||
        entry.connectionId !== connectionIdRef.current
      )
        throw new Error("Mail account changed during reconciliation.");
      const expected = new Set(entry.operation.threadIds);
      if (
        result.facts.length !== expected.size ||
        new Set(result.facts.map((fact) => fact.threadId)).size !==
          expected.size ||
        result.facts.some((fact) => !expected.has(fact.threadId))
      )
        throw new Error("Mail reconciliation is incomplete.");
      for (const fact of result.facts) {
        if (
          !fact.exists &&
          (fact.inInbox === true ||
            fact.discarded === true ||
            fact.messageLabels !== undefined)
        )
          throw new Error("Mail reconciliation is invalid.");
        if (fact.exists && fact.inInbox === true && fact.discarded === true)
          throw new Error("Mail reconciliation is invalid.");
        if (fact.messageLabels) {
          if (!fact.messageLabels.length)
            throw new Error("Mail reconciliation is incomplete.");
          const live = fact.messageLabels.filter(
            (labels) =>
              !labels.some((label) =>
                ["TRASH", "SPAM", "DRAFT"].includes(label),
              ),
          );
          if (
            (fact.inInbox !== undefined &&
              fact.inInbox !==
                live.some((labels) => labels.includes("INBOX"))) ||
            (fact.discarded !== undefined &&
              fact.discarded !== (live.length === 0))
          )
            throw new Error("Mail reconciliation is invalid.");
        }
      }
      authoritative = new Map(
        result.facts.map((fact) => [
          fact.threadId,
          {
            exists: fact.exists,
            inInbox: fact.inInbox,
            discarded: fact.discarded,
            ...(fact.messageLabels
              ? { messageLabels: fact.messageLabels }
              : {}),
          },
        ]),
      );
    }
    if (
      undoRecord &&
      !undoRecord.reportOnly &&
      entry.operation.threadIds.some(
        (id) =>
          undoOperationApplied(entry.operation, authoritative?.get(id)) ===
          undefined,
      )
    )
      throw new Error("Mail reconciliation is incomplete.");
  }
  if (undoScopeRef.current !== settlementScope)
    throw new Error("Mail account changed during reconciliation.");
  if (store && entry.operation.type !== "send") {
    if (status === "completed") await store.settleCompletedOutboxEntry(entry);
    else await store.settleModifiers(entry.clientMutationId, false);
  }
  if (undoScopeRef.current !== settlementScope)
    throw new Error("Mail account changed during reconciliation.");
  if (
    status === "completed" &&
    typeof window !== "undefined" &&
    restoresInbox(entry.operation)
  )
    window.dispatchEvent(
      new CustomEvent(MAIL_INBOX_PUSH_EVENT, {
        detail: { accountEmail: entry.accountEmail.trim().toLowerCase() },
      }),
    );
  bulkOutboxMutationIds.current.delete(entry.clientMutationId);
  if (undoRecord && ownsNotice()) {
    if (undoRecord.reportOnly) {
      undoMutationRecords.current.delete(entry.clientMutationId);
      return claimed;
    }
    if (status === "completed") {
      undoRecord.verificationPending = false;
      const completedRecords = new Map(undoMutationRecords.current);
      setArchiveUndo((current) => {
        if (!ownsNotice()) return current;
        const next = updateOwnedUndo(
          current,
          entry.clientMutationId,
          undoScopeRef.current,
          completedRecords,
        );
        return next?.moveTo?.completedMessage
          ? {
              ...next,
              moveTo: { ...next.moveTo, message: next.moveTo.completedMessage },
            }
          : next;
      });
      undoMutationRecords.current.delete(entry.clientMutationId);
    } else if (entry.operation.type !== "send") {
      const preserved = new Set(
        entry.operation.threadIds.filter((id) => {
          const fact = authoritative?.get(id);
          if (!fact?.exists) return false;
          if (
            fact.discarded === true &&
            (entry.operation.type === "archive" ||
              (entry.operation.type === "set-label" &&
                entry.operation.labelId === "INBOX"))
          )
            return false;
          const applied = undoOperationApplied(entry.operation, fact);
          return undoRecord.inverseOffer ? applied === false : applied === true;
        }),
      );
      undoRecord.invalidThreadIds = entry.operation.threadIds.filter(
        (id) => !preserved.has(id),
      );
      undoRecord.verificationPending = false;
      if (!preserved.size && status === "failed" && ownsNotice())
        setComposeNoticeState(t("mail.compose.gmailActionError"));
      setArchiveUndo((current) =>
        updateOwnedUndo(
          current,
          entry.clientMutationId,
          undoScopeRef.current,
          undoMutationRecords.current,
        ),
      );
    }
  }
  if (status === "failed" && !undoRecord && entry.operation.type === "send")
    setGmailActionError(t("mail.compose.gmailActionError"));
  // An operation with no undo record has no tab that will ever claim its
  // durable outcome, so consume it here or the settled-outcome store grows
  // forever. A notice-bearing operation still keeps the outcome until its
  // owning tab settles it.
  return claimed || (status === "completed" && !undoRecord);
}
