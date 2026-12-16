import type { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";

import {
  BULK_SELECTION_THRESHOLD,
  MAX_GMAIL_THREADS_PER_OPERATION,
  folderSiblingLabel,
  type GmailOutboxOperation,
} from "../../../shared/gmail-outbox";
import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { useMailOutbox } from "../../hooks/use-mail-outbox";
import {
  actionErrorMessage,
  type useActionMutation,
} from "../../lib/mail-action-hooks";
import { markHasUsedMute } from "../../lib/mail-muted-state";
import { flushInWaves } from "./bulk-flush";
import {
  EMPTY_INBOX_ROW_SELECTION,
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "./inbox-keyboard";
import { recordMailKey } from "./mail-key-witness";
import { isSpamListView } from "./spam-view";
import { threadInFolder } from "./thread-folder-state";
import type { InboxThreadItem } from "./types";
import {
  pickAutoAdvanceTarget,
  type MailAutoAdvance,
} from "./use-mail-auto-advance";

type SampleMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "update-sample-triage">
>;
type ThreadMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "manage-gmail-thread">
>;
export type ThreadFolderLabel = "TRASH" | "SPAM" | "MUTE";

/**
 * The add/remove sets for one Move, supplied by the caller from the open
 * thread's transition. Overlap is preserved: the destination add wins because
 * the provider applies removals first and additions second.
 */
export interface MoveLabelDelta {
  addLabelIds: string[];
  removeLabelIds: string[];
}

/**
 * Frozen callback input for the open-thread Move. The future UI supplies the
 * transition's forward and inverse sets plus the existing notification copy
 * key; this module never derives copy or transition math itself.
 */
export interface MoveToLabelInput {
  thread: InboxThreadItem;
  forward: MoveLabelDelta;
  inverse: MoveLabelDelta;
  message: string;
  completedMessage?: string;
  messageValues?: Record<string, string>;
  additional?: Array<Pick<MoveToLabelInput, "thread" | "forward" | "inverse">>;
}

export type ReminderSetUndoItem = {
  threadId: string;
  wasInInbox: boolean;
  previous: {
    reminderAt: string;
    replyRule: "if-no-reply" | "regardless";
  } | null;
};

export type ReminderRemovedUndoItem = {
  threadId: string;
  reminderAt: string;
  replyRule: "if-no-reply" | "regardless";
  movedToInbox: boolean;
};

export function reminderUndoOperations(
  undo: WorkspaceArchiveUndo,
  threadId: string,
): Array<
  Extract<GmailOutboxOperation, { type: "snooze" | "unsnooze" | "set-label" }>
> {
  const threadIds = [threadId];
  const removed = undo.reminderRemoved?.items.find(
    (item) => item.threadId === threadId,
  );
  if (removed)
    return [
      {
        type: "snooze",
        threadIds,
        until: removed.reminderAt,
        replyRule: removed.replyRule,
        ...(removed.movedToInbox ? {} : { markDone: false }),
      },
    ];
  const set = undo.reminder?.items.find((item) => item.threadId === threadId);
  if (!set) return [];
  if (!set.previous)
    return [
      {
        type: "unsnooze",
        threadIds,
        ...(set.wasInInbox ? { moveToInbox: true } : {}),
      },
    ];
  return [
    ...(set.wasInInbox
      ? [
          {
            type: "set-label" as const,
            threadIds,
            labelId: "INBOX",
            change: "add" as const,
          },
        ]
      : []),
    {
      type: "snooze",
      threadIds,
      until: set.previous.reminderAt,
      replyRule: set.previous.replyRule,
      markDone: false,
    },
  ];
}

export type WorkspaceArchiveUndo = {
  threadIds: string[];
  isArchived: boolean;
  toggle?: { kind: "star" | "unread"; value: boolean } | undefined;
  label?:
    | {
        id: string;
        change: "add" | "remove";
        name?: string;
        fromList?: boolean;
      }
    | undefined;
  reminder?:
    | {
        reminderAt: string;
        replyRule: "if-no-reply" | "regardless";
        items: ReminderSetUndoItem[];
      }
    | undefined;
  reminderRemoved?: { items: ReminderRemovedUndoItem[] } | undefined;
  move?:
    | {
        labelId: ThreadFolderLabel;
        restored: boolean;
        priorFolders?: Record<string, string[]> | undefined;
        reopenThreadId?: string | undefined;
      }
    | undefined;
  moveTo?:
    | {
        forward: MoveLabelDelta;
        inverse: MoveLabelDelta;
        inverseByThread?: Record<string, MoveLabelDelta>;
        message: string;
        completedMessage?: string;
        messageValues?: Record<string, string>;
      }
    | undefined;
  accountEmail?: string | undefined;
  optimistic?: boolean | undefined;
  mutationIds?: string[] | undefined;
  scope?: string | undefined;
  verificationPending?: boolean | undefined;
  retryWrite?: (() => void) | undefined;
  owner?: number | undefined;
  /** A mark-done toggle that changed nothing; render its notice with no Undo. */
  alreadyDone?: boolean | undefined;
  restoreMutedThreadIds?: string[] | undefined;
  /** Set by Unsubscribe, and Mark Done / Trash all: swaps the toast copy and adds the post-Undo "Unsubscribed." notice. */
  unsubscribeBulk?:
    | { kind: "mark-done" | "trash"; sender: string; automatic: boolean }
    | undefined;
};

export type UndoOwner = MutableRefObject<{ scope: string; generation: number }>;

export function beginUndoOwner(owner: UndoOwner, scope: string): number {
  owner.current = { scope, generation: owner.current.generation + 1 };
  return owner.current.generation;
}

export type UndoMutationRecords = MutableRefObject<
  Map<
    string,
    {
      scope: string;
      owner?: number;
      reportOnly?: boolean;
      inverseOffer?: WorkspaceArchiveUndo;
      threadIds?: readonly string[];
      invalidThreadIds?: readonly string[];
      verificationPending?: boolean;
    }
  >
>;

export function retainValidUndo(
  offer: WorkspaceArchiveUndo,
  records: UndoMutationRecords["current"],
): WorkspaceArchiveUndo | null {
  const invalid = new Set(
    offer.mutationIds?.flatMap(
      (id) => records.get(id)?.invalidThreadIds ?? [],
    ) ?? [],
  );
  const threadIds = offer.threadIds.filter((id) => !invalid.has(id));
  const verificationPending = offer.mutationIds?.some(
    (id) => records.get(id)?.verificationPending,
  );
  const owner =
    offer.owner ??
    offer.mutationIds
      ?.map((id) => records.get(id)?.owner)
      .find((value) => value !== undefined);
  const { verificationPending: _previous, ...rest } = offer;
  return threadIds.length
    ? {
        ...rest,
        threadIds,
        ...(owner !== undefined ? { owner } : {}),
        ...(verificationPending ? { verificationPending: true } : {}),
      }
    : null;
}

export function updateOwnedUndo(
  offer: WorkspaceArchiveUndo | null,
  mutationId: string,
  scope: string,
  records: UndoMutationRecords["current"],
): WorkspaceArchiveUndo | null {
  return records.get(mutationId)?.scope === scope &&
    offer?.mutationIds?.includes(mutationId)
    ? retainValidUndo(offer, records)
    : offer;
}

export function mergeInverseOffer(
  current: WorkspaceArchiveUndo | null,
  incoming: WorkspaceArchiveUndo,
  records: UndoMutationRecords["current"],
) {
  if (!current) return retainValidUndo(incoming, records);
  if (
    current.scope !== incoming.scope ||
    current.owner !== incoming.owner ||
    current.isArchived !== incoming.isArchived ||
    JSON.stringify(current.label ?? null) !==
      JSON.stringify(incoming.label ?? null) ||
    JSON.stringify(current.toggle ?? null) !==
      JSON.stringify(incoming.toggle ?? null) ||
    JSON.stringify(current.move ?? null) !==
      JSON.stringify(incoming.move ?? null) ||
    JSON.stringify(current.moveTo ?? null) !==
      JSON.stringify(incoming.moveTo ?? null) ||
    current.accountEmail !== incoming.accountEmail ||
    current.optimistic !== incoming.optimistic
  )
    return current;
  return retainValidUndo(
    {
      ...current,
      threadIds: [...new Set([...current.threadIds, ...incoming.threadIds])],
      mutationIds: [
        ...new Set([
          ...(current.mutationIds ?? []),
          ...(incoming.mutationIds ?? []),
        ]),
      ],
    },
    records,
  );
}

export function undoOperationApplied(
  operation: GmailOutboxOperation,
  fact:
    | {
        exists: boolean;
        inInbox: boolean | undefined;
        discarded: boolean | undefined;
        messageLabels?: string[][];
      }
    | undefined,
): boolean | undefined {
  if (!fact) return undefined;
  if (!fact.exists) return false;
  if (operation.type === "archive")
    return fact.discarded === true
      ? false
      : fact.inInbox === undefined
        ? undefined
        : !fact.inInbox;
  if (operation.type === "set-label" && operation.labelId === "INBOX")
    return fact.discarded === true
      ? false
      : fact.inInbox === undefined
        ? undefined
        : (operation.change === "add") === fact.inInbox;
  const labels = fact.messageLabels;
  if (!labels?.length) return undefined;
  const matches = (label: string, expected: boolean) => {
    const count = labels.filter(
      (message) => message.includes(label) === expected,
    ).length;
    return count === labels.length ? true : count === 0 ? false : undefined;
  };

  if (operation.type === "set-starred")
    return matches("STARRED", operation.starred);
  if (operation.type === "set-unread")
    return matches("UNREAD", operation.unread);
  if (operation.type === "set-label") {
    const label = matches(operation.labelId, operation.change === "add");
    if (!operation.moveInbox) return label;
    const inbox = matches("INBOX", operation.change === "remove");
    return label === true && inbox === true
      ? true
      : label === false && inbox === false
        ? false
        : undefined;
  }
  if (operation.type === "move-label") {
    // An id in both sets lands present (add wins after the ordered remove).
    const expected = new Map<string, boolean>();
    for (const id of operation.removeLabelIds)
      if (!operation.addLabelIds.includes(id)) expected.set(id, false);
    for (const id of operation.addLabelIds) expected.set(id, true);
    if (!expected.size) return undefined;
    let applied = 0;
    let inverse = 0;
    for (const [label, present] of expected) {
      const match = matches(label, present);
      if (match === true) applied += 1;
      else if (match === false) inverse += 1;
      else return undefined;
    }
    if (applied > 0 && inverse > 0) return undefined;
    return applied > 0;
  }
  return undefined;
}

function addReconciledThreads(
  succeeded: Set<string>,
  mutationIds: readonly string[],
  records: UndoMutationRecords["current"],
) {
  for (const id of mutationIds) {
    const record = records.get(id);
    if (
      !record ||
      (!record.verificationPending && record.invalidThreadIds === undefined)
    )
      continue;
    for (const threadId of record.threadIds ?? [])
      if (!record.invalidThreadIds?.includes(threadId)) succeeded.add(threadId);
  }
}

// Moving into or out of a folder must update both labels in one provider call.
export function moveToFolderOperations(
  threadIds: string[],
  labelId: ThreadFolderLabel,
  restore: boolean,
  priorFolders: Readonly<Record<string, readonly string[]>> = {},
): Array<
  Extract<
    GmailOutboxOperation,
    { type: "archive" | "set-label" | "move-label" }
  >
> {
  const sibling = folderSiblingLabel(labelId);
  const inbox: string[] = [];
  const outside: string[] = [];
  const back: string[] = [];
  for (const id of threadIds) {
    const prior = restore ? priorFolders[id] : undefined;
    if (labelId === "TRASH" && sibling && prior?.includes(sibling))
      back.push(id);
    else if (!prior || prior.includes("INBOX")) inbox.push(id);
    else if (sibling && prior.includes(sibling)) back.push(id);
    else outside.push(id);
  }
  return [
    ...(inbox.length
      ? [
          {
            type: "set-label" as const,
            threadIds: inbox,
            labelId,
            change: restore ? ("remove" as const) : ("add" as const),
            moveInbox: true,
          },
        ]
      : []),
    ...(outside.length
      ? [
          {
            type: "set-label" as const,
            threadIds: outside,
            labelId,
            change: "remove" as const,
          },
        ]
      : []),
    ...(back.length && sibling
      ? [
          {
            type: "move-label" as const,
            threadIds: back,
            addLabelIds: [sibling],
            removeLabelIds: [labelId],
          },
        ]
      : []),
  ];
}

export function useWorkspaceBulkActions({
  activeMailAccountRef,
  mailOutbox,
  reportGmailActionError,
  setComposeNotice,
  canEditMail,
  mailSource,
  gmailAccountEmail,
  filteredItems,
  selectedForAction,
  setSelectedForAction,
  setGmailActionError,
  setLabelDialogThread,
  setArchiveUndo,
  setArchiveUndoError,
  queryClient,
  folderId,
  searchOpen,
  queryText,
  sampleTriageMutation,
  t,
  bulkTriagePendingRef,
  bulkOutboxMutationIds,
  undoMutationRecords,
  undoOwner,
  undoScope,
  threadId,
  selectRestoredThread,
  updateParams,
  autoAdvance,
  labels,
}: {
  activeMailAccountRef: MutableRefObject<string | undefined>;
  usingLocalInbox: boolean;
  mailOutbox: ReturnType<typeof useMailOutbox>;
  gmailThreadMutation: ThreadMutation;
  reportGmailActionError: (error: unknown) => void;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  canEditMail: boolean;
  mailSource: InboxThreadsResult["source"] | undefined;
  gmailAccountEmail: string | undefined;
  filteredItems: InboxThreadItem[];
  selectedForAction: InboxRowSelection;
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setLabelDialogThread: Dispatch<SetStateAction<InboxThreadItem | null>>;
  setArchiveUndo: Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>;
  setArchiveUndoError: Dispatch<SetStateAction<string>>;
  queryClient: ReturnType<typeof useQueryClient>;
  folderId: string | null;
  searchOpen: boolean;
  queryText: string;
  sampleTriageMutation: SampleMutation;
  t: (key: string) => string;
  bulkTriagePendingRef: MutableRefObject<boolean>;
  bulkOutboxMutationIds: MutableRefObject<Set<string>>;
  undoMutationRecords: UndoMutationRecords;
  undoOwner: UndoOwner;
  undoScope: string;
  threadId: string | null;
  selectRestoredThread?: (threadId: string) => void;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  autoAdvance?: MailAutoAdvance | undefined;
  labels?: ReadonlyArray<{ id: string; name: string }> | undefined;
}) {
  const currentThreadId = useRef(threadId);
  currentThreadId.current = threadId;
  const currentUndoScope = useRef(undoScope);
  const pendingAttempt = useRef<symbol | null>(null);
  const pendingMove = useRef<{ attempt: symbol; key: string } | null>(null);
  const queuedMoves = useRef<Array<{ key: string; run: () => void }>>([]);
  const moveToFolderRef = useRef<
    (
      items: InboxThreadItem[],
      labelId: ThreadFolderLabel,
      optimistic?: boolean,
      unsubscribeBulk?: WorkspaceArchiveUndo["unsubscribeBulk"],
      onSettled?: () => void,
    ) => boolean
  >(() => false);
  const deferredUndo = useRef<WorkspaceArchiveUndo | null>(null);
  const undoBulkActionRef = useRef<(undo: WorkspaceArchiveUndo) => void>(
    () => {},
  );
  if (currentUndoScope.current !== undoScope) {
    pendingAttempt.current = null;
    bulkTriagePendingRef.current = false;
  }
  currentUndoScope.current = undoScope;
  const [bulkLabelItems, setBulkLabelItems] = useState<
    InboxThreadItem[] | null
  >(null);
  const [bulkLabelAccount, setBulkLabelAccount] = useState<
    string | undefined
  >();
  const submitSelectedOperation = useCallback(
    async (
      accountEmail: string,
      operation: Extract<
        GmailOutboxOperation,
        {
          type:
            | "archive"
            | "set-label"
            | "move-label"
            | "set-starred"
            | "set-unread"
            | "snooze"
            | "unsnooze";
        }
      >,
      _optimistic = false,
      onPrepared?: (clientMutationId: string) => void,
    ) => {
      if (activeMailAccountRef.current !== accountEmail) {
        throw new Error(t("mail.compose.gmailActionError"));
      }
      const result = await mailOutbox.enqueue(operation, (id) => {
        bulkOutboxMutationIds.current.add(id);
        onPrepared?.(id);
      });
      if (["failed", "cancelled", "uncertain"].includes(result.status)) {
        throw new Error(t("mail.compose.gmailActionError"));
      }
      return result;
    },
    [mailOutbox.enqueue, bulkOutboxMutationIds, t],
  );

  const flushSelectedOperations = useCallback(
    (
      accountEmail: string | undefined,
      _optimistic = false,
      owner?: number,
      onlyIds?: readonly string[],
    ) => {
      const scope = currentUndoScope.current;
      const isCurrent = () =>
        currentUndoScope.current === scope &&
        (owner === undefined || undoOwner.current.generation === owner);
      if (
        !isCurrent() ||
        !accountEmail ||
        activeMailAccountRef.current !== accountEmail
      )
        return;
      void (async () => {
        await mailOutbox.flushPending();
        if (isCurrent() && activeMailAccountRef.current === accountEmail) {
          // Only the operations this bulk action just enqueued are in scope.
          await flushInWaves(
            onlyIds,
            mailOutbox.flushServerOutbox,
            () => isCurrent() && activeMailAccountRef.current === accountEmail,
          );
        }
      })().catch((error) => {
        if (!isCurrent()) return;
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
        );
      });
    },
    [
      mailOutbox.flushPending,
      mailOutbox.flushServerOutbox,
      reportGmailActionError,
      t,
    ],
  );

  const openBulkLabels = useCallback(() => {
    if (!canEditMail || mailSource !== "gmail" || !gmailAccountEmail) return;
    const items = filteredItems.filter((item) =>
      selectedForAction.selectedThreadIds.has(item.threadId),
    );
    const firstItem = items[0];
    if (firstItem === undefined) return;
    setGmailActionError("");
    setBulkLabelItems(items);
    setBulkLabelAccount(gmailAccountEmail);
    setLabelDialogThread(firstItem);
  }, [
    canEditMail,
    mailSource,
    gmailAccountEmail,
    filteredItems,
    selectedForAction,
  ]);

  const changeBulkLabel = useCallback(
    async (labelId: string, labelName?: string) => {
      if (!bulkLabelItems?.length || !gmailAccountEmail) return;
      if (bulkTriagePendingRef.current) {
        setComposeNotice(t("mail.compose.actionBusy"));
        return;
      }
      if (bulkLabelAccount !== gmailAccountEmail) {
        setGmailActionError(t("mail.compose.gmailActionError"));
        return;
      }
      const selection = selectedForAction;
      const remove = bulkLabelItems.every((item) =>
        item.labels.includes(labelId),
      );
      const changed = bulkLabelItems
        .filter((item) => item.labels.includes(labelId) !== !remove)
        .map((item) => item.threadId);
      const ids = changed;
      const succeeded = new Set<string>();
      const owner = beginUndoOwner(undoOwner, undoScope);
      const mutationIds: string[] = [];
      const trackUndo = (id: string, threadIds: string[]) => {
        mutationIds.push(id);
        undoMutationRecords.current.set(id, {
          scope: undoScope,
          owner,
          threadIds,
        });
      };
      bulkTriagePendingRef.current = true;
      const attempt = Symbol();
      pendingAttempt.current = attempt;
      setArchiveUndo(null);
      setArchiveUndoError("");
      try {
        for (
          let offset = 0;
          offset < ids.length;
          offset += MAX_GMAIL_THREADS_PER_OPERATION
        ) {
          const threadIds = ids.slice(
            offset,
            offset + MAX_GMAIL_THREADS_PER_OPERATION,
          );
          await submitSelectedOperation(
            gmailAccountEmail,
            {
              type: "set-label",
              threadIds,
              labelId,
              change: remove ? "remove" : "add",
            },
            false,
            (id) => trackUndo(id, threadIds),
          );
          if (
            currentUndoScope.current !== undoScope ||
            pendingAttempt.current !== attempt
          )
            return;
          threadIds.forEach((id) => succeeded.add(id));
        }
        setGmailActionError("");
        setComposeNotice("");
        setBulkLabelItems(null);
        setLabelDialogThread(null);
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-inbox-threads"],
        });
        if (changed.length)
          if (undoOwner.current.generation === owner)
            setArchiveUndo(
              retainValidUndo(
                {
                  threadIds: changed,
                  isArchived: false,
                  label: {
                    id: labelId,
                    change: remove ? "add" : "remove",
                    ...(labelName ? { name: labelName } : {}),
                  },
                  accountEmail: gmailAccountEmail,
                  scope: undoScope,
                  owner,
                  ...(mutationIds.length
                    ? { mutationIds, scope: undoScope }
                    : {}),
                },
                undoMutationRecords.current,
              ),
            );
      } catch (error) {
        if (
          currentUndoScope.current !== undoScope ||
          pendingAttempt.current !== attempt
        )
          return;
        addReconciledThreads(
          succeeded,
          mutationIds,
          undoMutationRecords.current,
        );
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-inbox-threads"],
        });
        reportGmailActionError(error);
        const message =
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
        if (succeeded.size) {
          if (undoOwner.current.generation === owner)
            setArchiveUndoError(message);
          const remainingItems = bulkLabelItems.filter(
            (item) =>
              ids.includes(item.threadId) && !succeeded.has(item.threadId),
          );
          setBulkLabelItems(remainingItems);
          setLabelDialogThread(remainingItems[0] ?? null);
          setSelectedForAction((current) =>
            current !== selection
              ? current
              : [...selection.selectedThreadIds]
                  .filter((id) => !succeeded.has(id))
                  .reduce(
                    (next, threadId) =>
                      reduceInboxRowSelection(next, {
                        type: "toggle",
                        threadId,
                        orderedThreadIds: [...selection.selectedThreadIds],
                      }),
                    EMPTY_INBOX_ROW_SELECTION,
                  ),
          );
          const undoIds = changed.filter((id) => succeeded.has(id));
          if (undoIds.length)
            if (undoOwner.current.generation === owner)
              setArchiveUndo(
                retainValidUndo(
                  {
                    threadIds: undoIds,
                    isArchived: false,
                    label: {
                      id: labelId,
                      change: remove ? "add" : "remove",
                      ...(labelName ? { name: labelName } : {}),
                    },
                    accountEmail: gmailAccountEmail,
                    scope: undoScope,
                    owner,
                    ...(mutationIds.length
                      ? { mutationIds, scope: undoScope }
                      : {}),
                  },
                  undoMutationRecords.current,
                ),
              );
        } else setComposeNotice(message);
      } finally {
        if (
          currentUndoScope.current === undoScope &&
          pendingAttempt.current === attempt
        )
          flushSelectedOperations(
            gmailAccountEmail,
            false,
            undefined,
            mutationIds,
          );
        if (pendingAttempt.current === attempt) {
          pendingAttempt.current = null;
          bulkTriagePendingRef.current = false;
        }
      }
    },
    [
      bulkLabelItems,
      bulkLabelAccount,
      gmailAccountEmail,
      selectedForAction,
      submitSelectedOperation,
      queryClient,
      reportGmailActionError,
      flushSelectedOperations,
      undoScope,
      undoMutationRecords,
      t,
    ],
  );

  const performBulkAction = useCallback(
    (
      action: "e" | "s" | "u" | "toggle-read-selection",
      restore = false,
      itemsOverride?: InboxThreadItem[],
      unsubscribeBulk?: WorkspaceArchiveUndo["unsubscribeBulk"],
    ) => {
      if (!canEditMail) return;
      const key = action === "toggle-read-selection" ? "u" : action;
      if (
        itemsOverride === undefined &&
        selectedForAction.selectedThreadIds.size === 0
      )
        return;
      if (key === "e" && isSpamListView({ folderId, searchOpen, queryText }))
        return;
      if (bulkTriagePendingRef.current) {
        setComposeNotice(t("mail.compose.actionBusy"));
        return;
      }
      const selection = selectedForAction;
      const selectedItems =
        itemsOverride ??
        filteredItems.filter((item) =>
          selection.selectedThreadIds.has(item.threadId),
        );
      if (!selectedItems.length && itemsOverride === undefined) return;
      if (!selectedItems.length) {
        setArchiveUndo(null);
        setComposeNotice(t("mail.compose.gmailActionError"));
        return;
      }
      const ids = selectedItems.map((item) => item.threadId);
      const restoreIds = selectedItems
        .filter((item) => item.labels.includes("INBOX") !== restore)
        .map((item) => item.threadId);
      const mutedRestoreIds =
        key === "e" && restore
          ? selectedItems
              .filter(
                (item) =>
                  !item.labels.includes("INBOX") &&
                  threadInFolder(item, "MUTE"),
              )
              .map((item) => item.threadId)
          : [];
      const mutedRestoreSet = new Set(mutedRestoreIds);
      // Mark Done / Mark not Done is a no-op when no selected thread would change state. It shows a
      // plain notice instead of a success toast and does not run the archive. It uses its own
      // triage notice so it renders even while the composer is open (a compose notice would be
      // hidden then).
      if (key === "e" && restoreIds.length === 0) {
        setArchiveUndo({
          threadIds: [],
          isArchived: restore,
          alreadyDone: true,
        });
        setArchiveUndoError("");
        return;
      }
      const isStarred = !selectedItems.every((item) => item.isStarred);
      const isUnread = !selectedItems.every((item) => item.isUnread);
      const changedToggleIds = selectedItems
        .filter((item) =>
          key === "s"
            ? item.isStarred !== isStarred
            : key === "u" && item.isUnread !== isUnread,
        )
        .map((item) => item.threadId);
      const changedToggleSet = new Set(changedToggleIds);
      const operationIds =
        key === "e" ? ids : ids.filter((id) => changedToggleSet.has(id));
      const patch =
        key === "e"
          ? { isArchived: !restore }
          : key === "s"
            ? { isStarred }
            : { isUnread };
      const succeeded = new Set<string>();
      const owner = beginUndoOwner(undoOwner, undoScope);
      const mutationIds: string[] = [];
      const trackUndo = (id: string, threadIds: string[]) => {
        mutationIds.push(id);
        undoMutationRecords.current.set(id, {
          scope: undoScope,
          owner,
          threadIds,
        });
      };
      bulkTriagePendingRef.current = true;
      const attempt = Symbol();
      pendingAttempt.current = attempt;
      setArchiveUndo(null);
      setArchiveUndoError("");
      // A big selection runs in the background, a few operations at a time.
      if (operationIds.length > BULK_SELECTION_THRESHOLD)
        setComposeNotice(t("mail.compose.bulkActionWorking"));
      const triage = (async () => {
        if (mailSource === "sample") {
          for (const id of operationIds) {
            await sampleTriageMutation.mutateAsync({
              threadId: id,
              ...patch,
            });
            succeeded.add(id);
          }
        } else if (mailSource === "gmail" && gmailAccountEmail) {
          for (
            let offset = 0;
            offset < operationIds.length;
            offset += MAX_GMAIL_THREADS_PER_OPERATION
          ) {
            const threadIds = operationIds.slice(
              offset,
              offset + MAX_GMAIL_THREADS_PER_OPERATION,
            );
            const operation =
              key === "e"
                ? !restore
                  ? { type: "archive" as const, threadIds }
                  : {
                      type: "set-label" as const,
                      threadIds,
                      labelId: "INBOX",
                      change: "add" as const,
                    }
                : key === "s"
                  ? {
                      type: "set-starred" as const,
                      threadIds,
                      starred: isStarred,
                    }
                  : {
                      type: "set-unread" as const,
                      threadIds,
                      unread: isUnread,
                    };
            if (key === "e" && restore) {
              const mutedChunk = threadIds.filter((id) =>
                mutedRestoreSet.has(id),
              );
              if (mutedChunk.length) {
                await submitSelectedOperation(
                  gmailAccountEmail,
                  {
                    type: "set-label",
                    threadIds: mutedChunk,
                    labelId: "MUTE",
                    change: "remove",
                  },
                  false,
                  (id) => trackUndo(id, mutedChunk),
                );
                if (
                  currentUndoScope.current !== undoScope ||
                  pendingAttempt.current !== attempt
                )
                  return;
              }
            }
            await submitSelectedOperation(
              gmailAccountEmail,
              operation,
              false,
              (id) => trackUndo(id, threadIds),
            );
            if (
              currentUndoScope.current !== undoScope ||
              pendingAttempt.current !== attempt
            )
              return;
            for (const id of threadIds) succeeded.add(id);
          }
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        } else return;
        if (key === "e") {
          if (restoreIds.length) {
            setArchiveUndoError("");
            if (undoOwner.current.generation === owner)
              setArchiveUndo(
                retainValidUndo(
                  {
                    threadIds: restoreIds,
                    isArchived: restore,
                    accountEmail: gmailAccountEmail,
                    scope: undoScope,
                    owner,
                    ...(mutedRestoreIds.length
                      ? { restoreMutedThreadIds: mutedRestoreIds }
                      : {}),
                    ...(unsubscribeBulk ? { unsubscribeBulk } : {}),
                    ...(mutationIds.length
                      ? { mutationIds, scope: undoScope }
                      : {}),
                  },
                  undoMutationRecords.current,
                ),
              );
          }
          setSelectedForAction((current) =>
            current !== selection
              ? current
              : [...selection.selectedThreadIds]
                  .filter((id) => !succeeded.has(id))
                  .reduce(
                    (next, threadId) =>
                      reduceInboxRowSelection(next, {
                        type: "toggle",
                        threadId,
                        orderedThreadIds: [...selection.selectedThreadIds],
                      }),
                    EMPTY_INBOX_ROW_SELECTION,
                  ),
          );
        } else if (changedToggleIds.length) {
          if (undoOwner.current.generation === owner)
            setArchiveUndo(
              retainValidUndo(
                {
                  threadIds: changedToggleIds,
                  isArchived: false,
                  toggle:
                    key === "s"
                      ? { kind: "star", value: !isStarred }
                      : { kind: "unread", value: !isUnread },
                  accountEmail: gmailAccountEmail,
                  scope: undoScope,
                  owner,
                  ...(mutationIds.length
                    ? { mutationIds, scope: undoScope }
                    : {}),
                },
                undoMutationRecords.current,
              ),
            );
        }
        if (action === "toggle-read-selection") {
          setSelectedForAction((current) =>
            current === selection ? EMPTY_INBOX_ROW_SELECTION : current,
          );
        }
        setGmailActionError("");
        setComposeNotice("");
      })()
        .catch((error) => {
          if (
            currentUndoScope.current !== undoScope ||
            pendingAttempt.current !== attempt
          )
            return;
          addReconciledThreads(
            succeeded,
            mutationIds,
            undoMutationRecords.current,
          );
          if (mailSource === "gmail") {
            void queryClient.invalidateQueries({
              queryKey: ["action", "list-inbox-threads"],
            });
          }
          if (succeeded.size) {
            setSelectedForAction((current) =>
              current !== selection
                ? current
                : [...selection.selectedThreadIds]
                    .filter((id) => !succeeded.has(id))
                    .reduce(
                      (next, threadId) =>
                        reduceInboxRowSelection(next, {
                          type: "toggle",
                          threadId,
                          orderedThreadIds: [...selection.selectedThreadIds],
                        }),
                      EMPTY_INBOX_ROW_SELECTION,
                    ),
            );
          }
          reportGmailActionError(error);
          const errorMessage =
            actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
          const undoIds = (key === "e" ? restoreIds : changedToggleIds).filter(
            (id) => succeeded.has(id),
          );
          if (deferredUndo.current?.owner === owner) {
            deferredUndo.current = undoIds.length
              ? { ...deferredUndo.current, threadIds: undoIds }
              : null;
          }
          if (undoIds.length) {
            if (undoOwner.current.generation === owner)
              setArchiveUndo(
                retainValidUndo(
                  {
                    threadIds: undoIds,
                    isArchived: key === "e" ? restore : false,
                    toggle:
                      key === "s"
                        ? { kind: "star", value: !isStarred }
                        : key === "u"
                          ? { kind: "unread", value: !isUnread }
                          : undefined,
                    accountEmail: gmailAccountEmail,
                    scope: undoScope,
                    owner,
                    ...(mutedRestoreIds.length
                      ? {
                          restoreMutedThreadIds: mutedRestoreIds.filter((id) =>
                            succeeded.has(id),
                          ),
                        }
                      : {}),
                    ...(unsubscribeBulk ? { unsubscribeBulk } : {}),
                    ...(mutationIds.length
                      ? { mutationIds, scope: undoScope }
                      : {}),
                  },
                  undoMutationRecords.current,
                ),
              );
            if (undoOwner.current.generation === owner)
              setArchiveUndoError(errorMessage);
          } else {
            if (undoOwner.current.generation === owner) setArchiveUndo(null);
            setComposeNotice(errorMessage);
          }
        })
        .finally(() => {
          if (
            currentUndoScope.current === undoScope &&
            pendingAttempt.current === attempt
          )
            flushSelectedOperations(
              gmailAccountEmail,
              false,
              undefined,
              mutationIds,
            );
          if (pendingAttempt.current === attempt) {
            pendingAttempt.current = null;
            bulkTriagePendingRef.current = false;
          }
          const deferred = deferredUndo.current;
          deferredUndo.current = null;
          if (deferred && deferred.owner === owner)
            undoBulkActionRef.current(deferred);
        });
      // Mark Done acknowledges on the keypress. The outbox ack only settles or rolls back:
      // a failure replaces this offer in the catch above. mutationIds is filled by the
      // enqueue above (it prepares its id synchronously), so Undo targets the real mutation.
      if (key === "e" && restoreIds.length) {
        setArchiveUndo(
          retainValidUndo(
            {
              threadIds: restoreIds,
              isArchived: restore,
              accountEmail: gmailAccountEmail,
              scope: undoScope,
              owner,
              ...(mutedRestoreIds.length
                ? { restoreMutedThreadIds: mutedRestoreIds }
                : {}),
              ...(unsubscribeBulk ? { unsubscribeBulk } : {}),
              ...(mutationIds.length ? { mutationIds, scope: undoScope } : {}),
            },
            undoMutationRecords.current,
          ),
        );
      }
      void triage;
    },
    [
      canEditMail,
      folderId,
      searchOpen,
      queryText,
      selectedForAction,
      filteredItems,
      mailSource,
      gmailAccountEmail,
      sampleTriageMutation,
      submitSelectedOperation,
      queryClient,
      reportGmailActionError,
      flushSelectedOperations,
      undoScope,
      undoMutationRecords,
      t,
    ],
  );

  const moveToFolder = useCallback(
    (
      items: InboxThreadItem[],
      labelId: ThreadFolderLabel,
      optimistic = false,
      unsubscribeBulk?: WorkspaceArchiveUndo["unsubscribeBulk"],
      onSettled?: () => void,
    ): boolean => {
      const moveKey = JSON.stringify([
        labelId,
        items.map((item) => [
          item.threadId,
          threadInFolder(item, labelId, folderId),
        ]),
      ]);
      const behindMove =
        canEditMail &&
        items.length > 0 &&
        bulkTriagePendingRef.current &&
        pendingMove.current !== null &&
        pendingMove.current.attempt === pendingAttempt.current;
      if (behindMove) {
        const repeated =
          pendingMove.current?.key === moveKey ||
          queuedMoves.current.some((queued) => queued.key === moveKey);
        recordMailKey({
          key: `move:${labelId}`,
          outcome: repeated ? "ignored" : "queued",
          threadId,
        });
        if (repeated) {
          onSettled?.();
          return true;
        }
        queuedMoves.current.push({
          key: moveKey,
          run: () => {
            if (currentUndoScope.current !== undoScope) {
              onSettled?.();
              return;
            }
            moveToFolderRef.current(
              items,
              labelId,
              optimistic,
              unsubscribeBulk,
              onSettled,
            );
          },
        });
        return true;
      }
      const refusal = !canEditMail
        ? "read-only"
        : !items.length
          ? "no-items"
          : bulkTriagePendingRef.current
            ? "triage-pending"
            : mailSource !== "sample" && mailSource !== "gmail"
              ? "no-source"
              : null;
      recordMailKey({
        key: `move:${labelId}`,
        outcome: refusal ? "refused" : "started",
        threadId,
        detail: refusal ?? undefined,
      });
      if (refusal || (mailSource !== "sample" && mailSource !== "gmail")) {
        if (refusal === "triage-pending")
          setComposeNotice(t("mail.compose.actionBusy"));
        onSettled?.();
        return false;
      }
      const restored = items.every((item) =>
        threadInFolder(item, labelId, folderId),
      );
      // as the mute runs, before the provider round-trip, so the Muted folder
      // row appears for a first-time mute even if the request later fails.
      if (labelId === "MUTE" && !restored) markHasUsedMute(gmailAccountEmail);
      const ids = items
        .filter((item) => threadInFolder(item, labelId, folderId) === restored)
        .map((item) => item.threadId);
      const selection = selectedForAction;
      const succeeded = new Set<string>();
      const owner = beginUndoOwner(undoOwner, undoScope);
      const mutationIds: string[] = [];
      const trackUndo = (id: string, threadIds: string[]) => {
        mutationIds.push(id);
        undoMutationRecords.current.set(id, {
          scope: undoScope,
          owner,
          threadIds,
        });
      };
      bulkTriagePendingRef.current = true;
      const attempt = Symbol();
      pendingAttempt.current = attempt;
      pendingMove.current = { attempt, key: moveKey };
      setArchiveUndo(null);
      setArchiveUndoError("");
      const finish = (error?: unknown) => {
        if (
          currentUndoScope.current !== undoScope ||
          pendingAttempt.current !== attempt
        ) {
          recordMailKey({
            key: `move:${labelId}`,
            outcome: "superseded",
            threadId,
          });
          return;
        }
        // A later toast or triage owns the undo slot; that only takes the
        // offer away; the move itself still closes the thread and reports.
        const ownsUndo = undoOwner.current.generation === owner;
        recordMailKey({
          key: `move:${labelId}`,
          outcome: error === undefined ? "done" : "failed",
          threadId,
          detail: `moved=${succeeded.size}${ownsUndo ? "" : " undo-owner-moved"}`,
        });
        if (error !== undefined)
          addReconciledThreads(
            succeeded,
            mutationIds,
            undoMutationRecords.current,
          );
        if (mailSource === "gmail" && !optimistic) {
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        }
        if (succeeded.size) {
          setSelectedForAction((current) =>
            current !== selection
              ? current
              : error === undefined
                ? EMPTY_INBOX_ROW_SELECTION
                : [...selection.selectedThreadIds]
                    .filter((id) => !succeeded.has(id))
                    .reduce(
                      (next, threadId) =>
                        reduceInboxRowSelection(next, {
                          type: "toggle",
                          threadId,
                          orderedThreadIds: [...selection.selectedThreadIds],
                        }),
                      EMPTY_INBOX_ROW_SELECTION,
                    ),
          );
          const leavesView =
            !restored ||
            (labelId === "MUTE" && folderId === "muted") ||
            (labelId !== "MUTE" && folderId === labelId.toLowerCase());
          let reopenThreadId: string | undefined;
          if (
            leavesView &&
            threadId &&
            currentThreadId.current === threadId &&
            succeeded.has(threadId)
          ) {
            reopenThreadId = threadId;
            const next = pickAutoAdvanceTarget(
              filteredItems.filter(
                (item) =>
                  item.threadId === threadId || !succeeded.has(item.threadId),
              ),
              threadId,
              autoAdvance,
            );
            updateParams(
              next
                ? { selected: next, thread: next }
                : { selected: null, thread: null },
            );
          }
          if (ownsUndo)
            setArchiveUndo(
              retainValidUndo(
                {
                  threadIds: [...succeeded],
                  isArchived: restored,
                  move: {
                    labelId,
                    restored,
                    ...(reopenThreadId ? { reopenThreadId } : {}),
                    ...(!restored && labelId !== "MUTE"
                      ? {
                          priorFolders: Object.fromEntries(
                            items
                              .filter((item) => succeeded.has(item.threadId))
                              .map((item) => [
                                item.threadId,
                                item.labels.filter((label) =>
                                  ["INBOX", "SPAM", "TRASH"].includes(label),
                                ),
                              ]),
                          ),
                        }
                      : {}),
                  },
                  accountEmail: gmailAccountEmail,
                  scope: undoScope,
                  owner,
                  optimistic,
                  ...(unsubscribeBulk ? { unsubscribeBulk } : {}),
                  ...(mutationIds.length
                    ? { mutationIds, scope: undoScope }
                    : {}),
                },
                undoMutationRecords.current,
              ),
            );
        }
        if (error === undefined) {
          setGmailActionError("");
          setComposeNotice("");
          return;
        }
        reportGmailActionError(error);
        const message =
          labelId === "MUTE"
            ? t(restored ? "mail.thread.unmuteError" : "mail.thread.muteError")
            : (actionErrorMessage(error) ?? t("mail.compose.gmailActionError"));
        if (succeeded.size && ownsUndo) setArchiveUndoError(message);
        else setComposeNotice(message);
      };
      void (async () => {
        if (mailSource === "sample") {
          for (const id of ids) {
            await sampleTriageMutation.mutateAsync({
              threadId: id,
              ...(labelId === "MUTE"
                ? { isMuted: !restored, isArchived: !restored }
                : labelId === "TRASH"
                  ? { isTrashed: !restored, isArchived: !restored }
                  : {
                      isSpam: !restored,
                      isTrashed: false,
                      isArchived: !restored,
                    }),
            });
            succeeded.add(id);
          }
          return;
        }
        if (!gmailAccountEmail)
          throw new Error(t("mail.compose.gmailActionError"));
        for (
          let offset = 0;
          offset < ids.length;
          offset += MAX_GMAIL_THREADS_PER_OPERATION
        ) {
          const threadIds = ids.slice(
            offset,
            offset + MAX_GMAIL_THREADS_PER_OPERATION,
          );
          for (const operation of moveToFolderOperations(
            threadIds,
            labelId,
            restored,
          ))
            await submitSelectedOperation(
              gmailAccountEmail,
              operation,
              optimistic,
              (id) => trackUndo(id, threadIds),
            );
          if (
            currentUndoScope.current !== undoScope ||
            pendingAttempt.current !== attempt
          )
            return;
          threadIds.forEach((id) => succeeded.add(id));
        }
      })()
        .then(() => finish())
        .catch(finish)
        .finally(() => {
          if (
            currentUndoScope.current === undoScope &&
            pendingAttempt.current === attempt
          )
            flushSelectedOperations(
              gmailAccountEmail,
              optimistic,
              undefined,
              mutationIds,
            );
          if (pendingAttempt.current === attempt) {
            pendingAttempt.current = null;
            bulkTriagePendingRef.current = false;
          }
          onSettled?.();
          while (queuedMoves.current.length && !bulkTriagePendingRef.current)
            queuedMoves.current.shift()?.run();
        });
      return true;
    },
    [
      canEditMail,
      mailSource,
      folderId,
      selectedForAction,
      threadId,
      gmailAccountEmail,
      sampleTriageMutation,
      submitSelectedOperation,
      flushSelectedOperations,
      queryClient,
      reportGmailActionError,
      updateParams,
      filteredItems,
      autoAdvance,
      undoScope,
      undoMutationRecords,
      t,
    ],
  );

  // Open-thread only Move. The caller supplies the frozen add/remove sets, the
  // pre-move inverse sets, and the existing notification copy key; this module
  // only enqueues and owns the undo bookkeeping.
  const moveToLabel = useCallback(
    async (input: MoveToLabelInput, optimistic = false) => {
      if (!canEditMail || mailSource !== "gmail" || !gmailAccountEmail)
        throw new Error(t("mail.thread.moveError"));
      if (bulkTriagePendingRef.current) {
        const busy = t("mail.compose.actionBusy");
        setComposeNotice(busy);
        throw Object.assign(new Error(busy), { actionMessage: busy });
      }
      const moves = [input, ...(input.additional ?? [])]
        .map(({ thread, forward, inverse }) => ({
          threadId: thread.threadId,
          inverse,
          addLabelIds: [...new Set(forward.addLabelIds)],
          removeLabelIds: [...new Set(forward.removeLabelIds)],
        }))
        .filter(
          (move) => move.addLabelIds.length + move.removeLabelIds.length > 0,
        );
      if (!moves.length) return;
      const succeeded: string[] = [];
      const owner = beginUndoOwner(undoOwner, undoScope);
      const mutationIds: string[] = [];
      const trackUndo = (id: string, threadIds: string[]) => {
        mutationIds.push(id);
        undoMutationRecords.current.set(id, {
          scope: undoScope,
          owner,
          threadIds,
        });
      };
      bulkTriagePendingRef.current = true;
      const attempt = Symbol();
      pendingAttempt.current = attempt;
      setArchiveUndo(null);
      setArchiveUndoError("");
      const isCurrent = () =>
        activeMailAccountRef.current === gmailAccountEmail &&
        currentUndoScope.current === undoScope &&
        pendingAttempt.current === attempt;
      // A later toast or triage owns the undo slot; that only takes the Undo
      // offer away. The move itself still closes the thread and flushes.
      const ownsUndo = () => undoOwner.current.generation === owner;
      const offerUndo = (completed: boolean) => {
        if (!ownsUndo()) return;
        setArchiveUndo(
          retainValidUndo(
            {
              threadIds: [...succeeded],
              isArchived: false,
              moveTo: {
                forward: input.forward,
                inverse: input.inverse,
                ...(moves.length > 1
                  ? {
                      inverseByThread: Object.fromEntries(
                        moves.map((move) => [move.threadId, move.inverse]),
                      ),
                    }
                  : {}),
                message: completed
                  ? (input.completedMessage ?? input.message)
                  : input.message,
                ...(input.completedMessage
                  ? { completedMessage: input.completedMessage }
                  : {}),
                ...(input.messageValues
                  ? { messageValues: input.messageValues }
                  : {}),
              },
              accountEmail: gmailAccountEmail,
              scope: undoScope,
              owner,
              optimistic,
              ...(mutationIds.length ? { mutationIds, scope: undoScope } : {}),
            },
            undoMutationRecords.current,
          ),
        );
      };
      try {
        let completed = true;
        for (const { threadId, addLabelIds, removeLabelIds } of moves) {
          const threadIds = [threadId];
          const result = await submitSelectedOperation(
            gmailAccountEmail,
            {
              type: "move-label",
              threadIds,
              addLabelIds,
              removeLabelIds,
            },
            optimistic,
            (id) => trackUndo(id, threadIds),
          );
          if (!isCurrent()) return;
          completed &&= result.status === "completed";
          succeeded.push(threadId);
        }
        setGmailActionError("");
        setComposeNotice("");
        offerUndo(completed);
        if (input.additional) setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
        if (
          currentThreadId.current &&
          succeeded.includes(currentThreadId.current)
        )
          updateParams({ selected: null, thread: null });
      } catch (error) {
        if (!isCurrent()) return;
        reportGmailActionError(error);
        const message =
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
        if (succeeded.length && ownsUndo()) {
          offerUndo(false);
          setArchiveUndoError(message);
        } else setComposeNotice(message);
        throw error;
      } finally {
        if (!isCurrent()) {
          if (pendingAttempt.current === attempt) {
            pendingAttempt.current = null;
            bulkTriagePendingRef.current = false;
          }
          return;
        }
        if (!optimistic)
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        flushSelectedOperations(
          gmailAccountEmail,
          optimistic,
          undefined,
          mutationIds,
        );
        if (pendingAttempt.current === attempt) {
          pendingAttempt.current = null;
          bulkTriagePendingRef.current = false;
        }
      }
    },
    [
      activeMailAccountRef,
      updateParams,
      canEditMail,
      mailSource,
      gmailAccountEmail,
      submitSelectedOperation,
      flushSelectedOperations,
      queryClient,
      reportGmailActionError,
      undoScope,
      undoMutationRecords,
      t,
    ],
  );

  const removeLabel = useCallback(
    async (items: InboxThreadItem[], labelId: string, optimistic = false) => {
      if (!canEditMail || mailSource !== "gmail" || !gmailAccountEmail) return;
      if (bulkTriagePendingRef.current) {
        setComposeNotice(t("mail.compose.actionBusy"));
        return;
      }
      const ids = items
        .filter((item) => item.labels.includes(labelId))
        .map((item) => item.threadId);
      if (!ids.length) return;
      const succeeded: string[] = [];
      const owner = beginUndoOwner(undoOwner, undoScope);
      const mutationIds: string[] = [];
      const trackUndo = (id: string, threadIds: string[]) => {
        mutationIds.push(id);
        undoMutationRecords.current.set(id, {
          scope: undoScope,
          owner,
          threadIds,
        });
      };
      bulkTriagePendingRef.current = true;
      const attempt = Symbol();
      pendingAttempt.current = attempt;
      setArchiveUndo(null);
      setArchiveUndoError("");
      try {
        for (
          let offset = 0;
          offset < ids.length;
          offset += MAX_GMAIL_THREADS_PER_OPERATION
        ) {
          const threadIds = ids.slice(
            offset,
            offset + MAX_GMAIL_THREADS_PER_OPERATION,
          );
          await submitSelectedOperation(
            gmailAccountEmail,
            {
              type: "set-label",
              threadIds,
              labelId,
              change: "remove",
            },
            optimistic,
            (id) => trackUndo(id, threadIds),
          );
          if (
            currentUndoScope.current !== undoScope ||
            pendingAttempt.current !== attempt
          )
            return;
          succeeded.push(...threadIds);
        }
        setGmailActionError("");
        setComposeNotice("");
      } catch (error) {
        if (
          currentUndoScope.current !== undoScope ||
          pendingAttempt.current !== attempt
        )
          return;
        const reconciled = new Set(succeeded);
        addReconciledThreads(
          reconciled,
          mutationIds,
          undoMutationRecords.current,
        );
        succeeded.splice(0, succeeded.length, ...reconciled);
        reportGmailActionError(error);
        const message =
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
        if (succeeded.length) {
          if (undoOwner.current.generation === owner)
            setArchiveUndoError(message);
        } else setComposeNotice(message);
      } finally {
        if (
          currentUndoScope.current !== undoScope ||
          pendingAttempt.current !== attempt
        ) {
          if (pendingAttempt.current === attempt) {
            pendingAttempt.current = null;
            bulkTriagePendingRef.current = false;
          }
          return;
        }
        if (!optimistic)
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        if (succeeded.length) {
          const undoLabelName = labels?.find(
            (entry) => entry.id === labelId,
          )?.name;
          setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
          // A later toast or triage owns the undo slot; that only takes the
          // offer away. The removal itself is still flushed below.
          if (undoOwner.current.generation === owner)
            setArchiveUndo(
              retainValidUndo(
                {
                  threadIds: succeeded,
                  isArchived: false,
                  label: {
                    id: labelId,
                    change: "add",
                    ...(undoLabelName
                      ? { name: undoLabelName, fromList: true }
                      : {}),
                  },
                  accountEmail: gmailAccountEmail,
                  scope: undoScope,
                  owner,
                  optimistic,
                  ...(mutationIds.length
                    ? { mutationIds, scope: undoScope }
                    : {}),
                },
                undoMutationRecords.current,
              ),
            );
        }
        flushSelectedOperations(
          gmailAccountEmail,
          optimistic,
          undefined,
          mutationIds,
        );
        if (pendingAttempt.current === attempt) {
          pendingAttempt.current = null;
          bulkTriagePendingRef.current = false;
        }
      }
    },
    [
      canEditMail,
      mailSource,
      gmailAccountEmail,
      submitSelectedOperation,
      flushSelectedOperations,
      queryClient,
      reportGmailActionError,
      undoScope,
      undoMutationRecords,
      labels,
      t,
    ],
  );

  const canUndoBulkAction = (archiveUndo: WorkspaceArchiveUndo): boolean =>
    !(
      archiveUndo.alreadyDone ||
      (archiveUndo.scope && archiveUndo.scope !== currentUndoScope.current) ||
      (archiveUndo.owner !== undefined &&
        archiveUndo.owner !== undoOwner.current.generation) ||
      archiveUndo.verificationPending ||
      archiveUndo.mutationIds?.some((id) => {
        const record = undoMutationRecords.current.get(id);
        return (
          record &&
          (record.scope !== currentUndoScope.current ||
            record.verificationPending)
        );
      })
    );

  const undoBulkAction = (archiveUndo: WorkspaceArchiveUndo): boolean => {
    if (!canUndoBulkAction(archiveUndo)) {
      setArchiveUndoError(t("mail.compose.gmailActionError"));
      return false;
    }
    if (bulkTriagePendingRef.current) {
      // Undo pressed while the optimistic action is still settling runs once it has.
      deferredUndo.current = archiveUndo;
      return true;
    }
    bulkTriagePendingRef.current = true;
    const attempt = Symbol();
    pendingAttempt.current = attempt;
    const scope = currentUndoScope.current;
    const owner = undoOwner.current.generation;
    const isCurrent = () =>
      currentUndoScope.current === scope &&
      pendingAttempt.current === attempt &&
      undoOwner.current.generation === owner;
    setArchiveUndo(null);
    setArchiveUndoError("");
    const selectRestoredThreadNow = () => {
      const restoredId = archiveUndo.threadIds.at(-1);
      const reopenId = archiveUndo.move?.reopenThreadId;
      if (reopenId && archiveUndo.threadIds.includes(reopenId)) {
        updateParams({ selected: reopenId, thread: reopenId }, true);
        return;
      }
      if (!restoredId || archiveUndo.toggle) return;
      if (
        !archiveUndo.isArchived &&
        !archiveUndo.move &&
        !archiveUndo.moveTo &&
        !archiveUndo.label &&
        !archiveUndo.reminder
      ) {
        if (threadId)
          updateParams({ selected: restoredId, thread: null }, true);
        else if (selectRestoredThread) selectRestoredThread(restoredId);
        else updateParams({ selected: restoredId }, true);
        return;
      }
      if (
        (!archiveUndo.isArchived &&
          (archiveUndo.moveTo || archiveUndo.label || archiveUndo.reminder)) ||
        archiveUndo.move?.labelId === "MUTE"
      ) {
        if (selectRestoredThread) selectRestoredThread(restoredId);
        else updateParams({ selected: restoredId }, true);
      }
    };
    selectRestoredThreadNow();
    const completed = new Set<string>();
    const inverseIds: string[] = [];
    void (async () => {
      if (
        archiveUndo.accountEmail &&
        archiveUndo.accountEmail !== gmailAccountEmail
      ) {
        throw new Error(t("mail.compose.gmailActionError"));
      }
      if (mailSource === "sample") {
        for (const threadId of archiveUndo.threadIds) {
          await sampleTriageMutation.mutateAsync({
            threadId,
            ...(archiveUndo.reminderRemoved
              ? {
                  reminderAt:
                    archiveUndo.reminderRemoved.items.find(
                      (item) => item.threadId === threadId,
                    )?.reminderAt ?? null,
                  isSnoozed:
                    archiveUndo.reminderRemoved.items.find(
                      (item) => item.threadId === threadId,
                    )?.movedToInbox ?? false,
                }
              : archiveUndo.reminder
                ? (() => {
                    const item = archiveUndo.reminder.items.find(
                      (entry) => entry.threadId === threadId,
                    );
                    return {
                      reminderAt: item?.previous?.reminderAt ?? null,
                      isSnoozed: false,
                      ...(item?.wasInInbox ? { isArchived: false } : {}),
                    };
                  })()
                : archiveUndo.label
                  ? {
                      labelIds:
                        archiveUndo.label.change === "add"
                          ? ["sample-projects" as const]
                          : [],
                    }
                  : archiveUndo.toggle
                    ? archiveUndo.toggle.kind === "star"
                      ? { isStarred: archiveUndo.toggle.value }
                      : { isUnread: archiveUndo.toggle.value }
                    : archiveUndo.move?.labelId === "MUTE"
                      ? {
                          isMuted: archiveUndo.move.restored,
                          isArchived: archiveUndo.move.restored,
                        }
                      : archiveUndo.move?.labelId === "TRASH"
                        ? (() => {
                            const priorFolders =
                              archiveUndo.move.priorFolders?.[threadId];
                            return {
                              isTrashed: archiveUndo.move.restored,
                              ...(priorFolders
                                ? {
                                    isSpam: priorFolders.includes("SPAM"),
                                    isArchived: !priorFolders.includes("INBOX"),
                                  }
                                : {
                                    isArchived: archiveUndo.move.restored,
                                  }),
                            };
                          })()
                        : archiveUndo.move?.labelId === "SPAM"
                          ? {
                              isSpam: archiveUndo.move.restored,
                              isTrashed: false,
                              isArchived: archiveUndo.move.restored,
                            }
                          : { isArchived: archiveUndo.isArchived }),
          });
          if (!isCurrent()) return;
          completed.add(threadId);
        }
      } else if (mailSource === "gmail" && gmailAccountEmail) {
        for (
          let offset = 0;
          offset < archiveUndo.threadIds.length;
          offset += MAX_GMAIL_THREADS_PER_OPERATION
        ) {
          const threadIds = archiveUndo.threadIds.slice(
            offset,
            offset + MAX_GMAIL_THREADS_PER_OPERATION,
          );
          const trackInverseFor =
            (inverseThreadIds: string[]) => (id: string) => {
              inverseIds.push(id);
              undoMutationRecords.current.set(id, {
                scope,
                owner,
                inverseOffer: {
                  ...archiveUndo,
                  threadIds: inverseThreadIds,
                  mutationIds: [id],
                  scope,
                  owner,
                },
              });
            };
          const trackInverse = trackInverseFor(threadIds);
          if (archiveUndo.move) {
            for (const operation of moveToFolderOperations(
              threadIds,
              archiveUndo.move.labelId,
              !archiveUndo.move.restored,
              archiveUndo.move.priorFolders,
            ))
              await submitSelectedOperation(
                gmailAccountEmail,
                operation,
                archiveUndo.optimistic,
                trackInverseFor(operation.threadIds),
              );
            if (!isCurrent()) return;
            for (const id of threadIds) completed.add(id);
            continue;
          }
          if (archiveUndo.moveTo) {
            const { inverse, inverseByThread } = archiveUndo.moveTo;
            for (const group of inverseByThread
              ? threadIds.map((id) => [id])
              : [threadIds]) {
              const delta = inverseByThread?.[group[0] ?? ""] ?? inverse;
              const addLabelIds = [...new Set(delta.addLabelIds)];
              const removeLabelIds = [...new Set(delta.removeLabelIds)];
              if (addLabelIds.length + removeLabelIds.length > 0)
                await submitSelectedOperation(
                  gmailAccountEmail,
                  {
                    type: "move-label",
                    threadIds: group,
                    addLabelIds,
                    removeLabelIds,
                  },
                  archiveUndo.optimistic,
                  trackInverseFor(group),
                );
              if (!isCurrent()) return;
              for (const id of group) completed.add(id);
            }
            continue;
          }
          if (archiveUndo.reminder || archiveUndo.reminderRemoved) {
            for (const id of threadIds)
              for (const operation of reminderUndoOperations(archiveUndo, id))
                await submitSelectedOperation(
                  gmailAccountEmail,
                  operation,
                  archiveUndo.optimistic,
                  trackInverse,
                );
            if (!isCurrent()) return;
            for (const id of threadIds) completed.add(id);
            continue;
          }
          if (
            !archiveUndo.label &&
            !archiveUndo.toggle &&
            archiveUndo.isArchived &&
            archiveUndo.restoreMutedThreadIds?.length
          ) {
            const mutedSet = new Set(archiveUndo.restoreMutedThreadIds);
            const mutedIds = threadIds.filter((id) => mutedSet.has(id));
            const plainIds = threadIds.filter((id) => !mutedSet.has(id));
            if (mutedIds.length) {
              await submitSelectedOperation(
                gmailAccountEmail,
                {
                  type: "set-label",
                  threadIds: mutedIds,
                  labelId: "MUTE",
                  change: "add",
                  moveInbox: true,
                },
                archiveUndo.optimistic,
                trackInverse,
              );
              if (!isCurrent()) return;
              for (const id of mutedIds) completed.add(id);
            }
            if (plainIds.length) {
              await submitSelectedOperation(
                gmailAccountEmail,
                { type: "archive", threadIds: plainIds },
                archiveUndo.optimistic,
                trackInverse,
              );
              if (!isCurrent()) return;
              for (const id of plainIds) completed.add(id);
            }
            continue;
          }
          const operation = archiveUndo.label
            ? {
                type: "set-label" as const,
                threadIds,
                labelId: archiveUndo.label.id,
                change: archiveUndo.label.change,
              }
            : archiveUndo.toggle
              ? archiveUndo.toggle.kind === "star"
                ? {
                    type: "set-starred" as const,
                    threadIds,
                    starred: archiveUndo.toggle.value,
                  }
                : {
                    type: "set-unread" as const,
                    threadIds,
                    unread: archiveUndo.toggle.value,
                  }
              : archiveUndo.isArchived
                ? { type: "archive" as const, threadIds }
                : {
                    type: "set-label" as const,
                    threadIds,
                    labelId: "INBOX",
                    change: "add" as const,
                  };
          await submitSelectedOperation(
            gmailAccountEmail,
            operation,
            archiveUndo.optimistic,
            trackInverse,
          );
          if (!isCurrent()) return;
          for (const id of threadIds) completed.add(id);
        }
        if (!archiveUndo.optimistic)
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        if (
          !archiveUndo.toggle &&
          !archiveUndo.label &&
          !archiveUndo.move &&
          !archiveUndo.moveTo &&
          archiveUndo.isArchived &&
          threadId &&
          archiveUndo.threadIds.includes(threadId)
        )
          updateParams({ selected: null, thread: null });
      } else throw new Error(t("mail.compose.gmailActionError"));
    })()
      .catch((error) => {
        if (!isCurrent()) return;
        if (mailSource === "gmail") {
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-inbox-threads"],
          });
        }
        reportGmailActionError(error);
        const remaining = archiveUndo.threadIds.filter(
          (id) => !completed.has(id),
        );
        if (remaining.length)
          setArchiveUndo((current) =>
            mergeInverseOffer(
              current,
              {
                ...archiveUndo,
                threadIds: remaining,
                ...(inverseIds.length
                  ? { mutationIds: inverseIds, scope, owner }
                  : {}),
              },
              undoMutationRecords.current,
            ),
          );
        setArchiveUndoError(
          archiveUndo.move?.labelId === "MUTE"
            ? t("mail.thread.muteUndoError")
            : (actionErrorMessage(error) ?? t("mail.compose.gmailActionError")),
        );
      })
      .finally(() => {
        if (isCurrent())
          flushSelectedOperations(
            gmailAccountEmail,
            archiveUndo.optimistic,
            owner,
            inverseIds,
          );
        if (pendingAttempt.current === attempt) {
          pendingAttempt.current = null;
          bulkTriagePendingRef.current = false;
        }
      });
    return true;
  };

  // "Unsubscribe & Mark Done" / "Unsubscribe & Trash": act on every loaded
  // inbox conversation from the same sender. The caller opens the confirmation
  // dialog; these only perform the mark-done/trash half.
  const unsubscribeBulkAction = useCallback(
    (
      kind: "mark-done" | "trash",
      sender: string,
      automatic: boolean,
    ): boolean => {
      const normalized = sender.trim().toLowerCase();
      if (
        !canEditMail ||
        mailSource !== "gmail" ||
        !gmailAccountEmail ||
        !normalized ||
        bulkTriagePendingRef.current
      )
        return false;
      const items = filteredItems.filter(
        (item) =>
          item.fromEmail.trim().toLowerCase() === normalized &&
          !(kind === "trash" && threadInFolder(item, "TRASH", folderId)),
      );
      if (!items.length) return false;
      const unsubscribeBulk = { kind, sender: sender.trim(), automatic };
      if (kind === "trash") {
        moveToFolder(items, "TRASH", false, unsubscribeBulk);
        return true;
      }
      performBulkAction("e", false, items, unsubscribeBulk);
      return true;
    },
    [
      bulkTriagePendingRef,
      canEditMail,
      mailSource,
      filteredItems,
      gmailAccountEmail,
      folderId,
      moveToFolder,
      performBulkAction,
    ],
  );

  undoBulkActionRef.current = undoBulkAction;
  moveToFolderRef.current = moveToFolder;

  return {
    moveToFolder,
    moveToLabel,
    removeLabel,
    canUndoBulkAction,
    undoBulkAction,
    submitSelectedOperation,
    flushSelectedOperations,
    openBulkLabels,
    changeBulkLabel,
    performBulkAction,
    unsubscribeBulkAction,
    bulkLabelItems,
    setBulkLabelItems,
    bulkLabelAccount,
    bulkTriagePendingRef,
    bulkOutboxMutationIds,
  };
}

// Does not bump the owner: a send notice must not cancel a Done still saving.
export function supersedeUndoOffer(
  setArchiveUndo: Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>,
  setArchiveUndoError: Dispatch<SetStateAction<string>>,
) {
  setArchiveUndo(null);
  setArchiveUndoError("");
}
