import {
  actionErrorMessage,
  type useActionMutation,
} from "@agent-native/core/client/hooks";
import type { Query, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  startTransition,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";

import type { GmailOutboxOperation } from "../../../shared/gmail-outbox";
import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { useMailOutbox } from "../../hooks/use-mail-outbox";
import { useMailSettings } from "../settings/mail-settings-store";
import { recordMailKey } from "./mail-key-witness";
import {
  queueSampleTriage,
  rememberSampleTriage,
  rollbackSampleTriage,
  type RememberedSampleTriage,
} from "./sample-triage-offline";
import { threadInFolder } from "./thread-folder-state";
import { triageProviderGate } from "./triage-provider-gate";
import type { InboxThreadItem } from "./types";
import {
  pickAutoAdvanceTarget,
  useMailAutoAdvance,
} from "./use-mail-auto-advance";
import {
  beginUndoOwner,
  retainValidUndo,
  type UndoMutationRecords,
  type ReminderRemovedUndoItem,
  type ReminderSetUndoItem,
  type UndoOwner,
  type WorkspaceArchiveUndo,
} from "./use-workspace-bulk-actions";

const DEFERRED_TRIAGE_MAX_AGE_MS = 15_000;
const REMINDER_UNDO_BATCH_MS = 1500;

type SampleMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "update-sample-triage">
>;
type ThreadMutation = ReturnType<
  typeof useActionMutation<undefined, undefined, "manage-gmail-thread">
>;
export function useWorkspaceTriage({
  sampleTriageMutation,
  data,
  filteredItems,
  mailSource,
  gmailAccountEmail,
  needsReconnect,
  triageScope,
  gmailThreadMutation,
  mailOutbox,
  reportGmailActionError,
  queryClient,
  queryKeyScope,
  selectedItem,
  t,
  threadId,
  updateParams,
  setArchiveUndo: setArchiveUndoNow,
  setArchiveUndoError,
  undoMutationRecords,
  undoOwner,
  setGmailActionError,
  setComposeNotice,
  labelDialogThread,
  setLabelDialogThread,
}: {
  sampleTriageMutation: SampleMutation;
  data: InboxThreadsResult | undefined;
  filteredItems?: readonly InboxThreadItem[] | undefined;
  mailSource: InboxThreadsResult["source"] | undefined;
  gmailAccountEmail: string | undefined;
  needsReconnect?: boolean;
  triageScope: string;
  gmailThreadMutation: ThreadMutation;
  localFirstEnabled: boolean;
  mailOutbox: Pick<
    ReturnType<typeof useMailOutbox>,
    "enqueue" | "flushPending" | "flushServerOutbox"
  >;
  reportGmailActionError: (error: unknown) => void;
  queryClient: ReturnType<typeof useQueryClient>;
  queryKeyScope?: readonly unknown[];
  selectedItem: InboxThreadItem | null;
  t: (key: string) => string;
  threadId: string | null;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  setArchiveUndo: Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>;
  setArchiveUndoError: Dispatch<SetStateAction<string>>;
  undoMutationRecords: UndoMutationRecords;
  undoOwner: UndoOwner;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  labelDialogThread: InboxThreadItem | null;
  setLabelDialogThread: Dispatch<SetStateAction<InboxThreadItem | null>>;
  onReminderOutcome: (
    threadId: string,
    failed: boolean,
    startedAt: number,
  ) => void;
}) {
  const { reminderReplyRule } = useMailSettings();
  const setArchiveUndo = useCallback<
    Dispatch<SetStateAction<WorkspaceArchiveUndo | null>>
  >(
    (next) => startTransition(() => setArchiveUndoNow(next)),
    [setArchiveUndoNow],
  );
  const autoAdvance = useMailAutoAdvance(
    needsReconnect ? undefined : gmailAccountEmail,
  );
  // Leaving the open conversation: open its neighbour per Auto Advance, or
  // return to the list when that is off or nothing is left.
  const leaveOpenThread = useCallback(
    (leavingThreadId: string) => {
      const next = pickAutoAdvanceTarget(
        filteredItems ?? data?.items ?? [],
        leavingThreadId,
        autoAdvance,
      );
      updateParams(
        next
          ? { selected: next, thread: next }
          : { selected: null, thread: null },
      );
    },
    [filteredItems, data?.items, autoAdvance, updateParams],
  );
  const currentAccount = useRef(gmailAccountEmail);
  currentAccount.current = gmailAccountEmail;
  const currentThreadId = useRef(threadId);
  currentThreadId.current = threadId;
  const currentScope = useRef(triageScope);
  currentScope.current = triageScope;
  const reminderUndoBatch = useRef<{
    kind: "set" | "removed";
    scope: string;
    at: number;
    items: Array<Record<string, unknown>>;
  } | null>(null);
  const flushLocalOutbox = useCallback(
    (expectedScope: string, onlyIds?: readonly string[]): Promise<void> => {
      const isCurrent = () => currentScope.current === expectedScope;
      return (async () => {
        if (!isCurrent()) return;
        await mailOutbox.flushPending();
        if (!isCurrent()) return;
        // Scope the foreground flush to the operations this action just
        // enqueued. Older account rows stay for the background sync instead of
        // being pulled into a foreground request.
        await mailOutbox.flushServerOutbox(onlyIds);
        if (!isCurrent()) return;
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-inbox-threads"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-gmail-thread"],
        });
      })().catch((error) => {
        if (isCurrent()) reportGmailActionError(error);
      });
    },
    [
      mailOutbox.flushPending,
      mailOutbox.flushServerOutbox,
      queryClient,
      reportGmailActionError,
    ],
  );
  // A triage key pressed before the mail source resolves (a thread opened from
  // the cached list while list-inbox-threads is still loading) used to reach the
  // provider gate as a non-gmail source and vanish with no write and no notice.
  const deferredTriage = useRef<
    Array<{
      scope: string;
      at: number;
      args: unknown[];
    }>
  >([]);
  const updateThreadTriage = useCallback(
    (
      patch: Omit<
        Parameters<typeof sampleTriageMutation.mutate>[0],
        "threadId"
      > & {
        reminderReplyRule?: "if-no-reply" | "regardless";
        reminderMoveToInbox?: boolean;
        reminderMarkDone?: boolean;
      },
      threadIdOverride = selectedItem?.threadId,
      isUndo = false,
      awaitResult = false,
      actionItem?: InboxThreadItem | null,
    ) => {
      if (!threadIdOverride) return;
      if (mailSource === undefined && !awaitResult) {
        deferredTriage.current.push({
          scope: triageScope,
          at: Date.now(),
          args: [patch, threadIdOverride, isUndo, awaitResult, actionItem],
        });
        recordMailKey({
          key: "triage",
          outcome: "deferred",
          threadId: threadIdOverride,
          detail: "source-unresolved",
        });
        return;
      }
      const owner = beginUndoOwner(undoOwner, triageScope);
      setArchiveUndo(null);
      setArchiveUndoError("");
      // Use the active conversation's displayed metadata for its triage action.
      // Keep the same pre-action state for the no-op decision and Undo offer;
      // the cached list row can represent a different view of this thread.
      const listItem = data?.items.find(
        (row) => row.threadId === threadIdOverride,
      );
      const displayedItem =
        selectedItem?.threadId === threadIdOverride ? selectedItem : undefined;
      // Explicit row actions carry their own item. Null requests the list
      // context for an ID-only action; omitted uses the open conversation.
      const noOpTarget =
        (actionItem?.threadId === threadIdOverride ? actionItem : undefined) ??
        (actionItem === null
          ? (listItem ?? displayedItem)
          : (displayedItem ?? listItem));
      const wasInInbox = noOpTarget?.labels.includes("INBOX");
      const wasMuted = Boolean(
        noOpTarget && threadInFolder(noOpTarget, "MUTE"),
      );
      const undoFromInbox = wasInInbox ?? patch.isArchived === true;
      if (
        !isUndo &&
        typeof patch.isArchived === "boolean" &&
        patch.isUnread === undefined &&
        patch.isStarred === undefined &&
        patch.reminderAt === undefined &&
        noOpTarget &&
        wasInInbox !== patch.isArchived
      ) {
        setArchiveUndo({
          threadIds: [],
          isArchived: !patch.isArchived,
          alreadyDone: true,
        });
        return;
      }
      const isScopeCurrent = () => currentScope.current === triageScope;
      const ownsUndo = () => undoOwner.current.generation === owner;
      const isCurrent = () => isScopeCurrent() && ownsUndo();
      // Why a staged triage write was dropped without a toast; a flow reads it
      // from the key witness.
      const staleReason = () =>
        currentAccount.current !== gmailAccountEmail
          ? "account"
          : currentScope.current !== triageScope
            ? "scope"
            : undoOwner.current.generation !== owner
              ? "owner"
              : null;
      const witnessStage = (
        operation: { type: string },
        outcome: string,
        note?: string,
      ) =>
        recordMailKey({
          key: "triage",
          outcome,
          threadId: threadIdOverride ?? null,
          detail:
            operation.type +
            (staleReason() ? ":" + staleReason() : "") +
            (note ? " " + note : ""),
        });
      const previousReminderAt = noOpTarget
        ? noOpTarget.reminder
          ? noOpTarget.reminder.kind === "scheduled"
            ? noOpTarget.reminder.scheduledAt
            : new Date(
                noOpTarget.reminder.kind === "never" ? 5e12 : 4e12,
              ).toISOString()
          : noOpTarget.reminderAt?.trim() || null
        : null;
      const previousReplyRule =
        noOpTarget?.reminder?.kind === "scheduled"
          ? (noOpTarget.reminder.replyRule ?? reminderReplyRule)
          : reminderReplyRule;
      const offerReminderUndo = (
        kind: "set" | "removed",
        build: (
          items: Array<Record<string, unknown>>,
        ) => Partial<WorkspaceArchiveUndo>,
        item: Record<string, unknown>,
      ) => {
        const now = Date.now();
        const batch =
          reminderUndoBatch.current?.kind === kind &&
          reminderUndoBatch.current.scope === triageScope &&
          now - reminderUndoBatch.current.at < REMINDER_UNDO_BATCH_MS
            ? reminderUndoBatch.current
            : { kind, scope: triageScope, at: now, items: [] };
        batch.at = now;
        batch.items.push(item);
        reminderUndoBatch.current = batch;
        const offer: WorkspaceArchiveUndo = {
          threadIds: batch.items.map((entry) => String(entry.threadId)),
          isArchived: false,
          ...build(batch.items),
          scope: triageScope,
          owner,
          ...(gmailAccountEmail ? { accountEmail: gmailAccountEmail } : {}),
        };
        if (ownsUndo()) setArchiveUndo(offer);
        else
          setArchiveUndo((current) =>
            current &&
            (kind === "set" ? current.reminder : current.reminderRemoved) &&
            current.scope === triageScope
              ? { ...offer, owner: current.owner }
              : current,
          );
      };
      // The notice names the chosen time and reply rule and offers Undo, which
      const setReminderUndo = (reminderAt: string) =>
        offerReminderUndo(
          "set",
          (items) => ({
            reminder: {
              reminderAt: (items[0] as { reminderAt: string }).reminderAt,
              replyRule: (
                items[0] as { replyRule: "if-no-reply" | "regardless" }
              ).replyRule,
              items: items as unknown as ReminderSetUndoItem[],
            },
          }),
          {
            threadId: threadIdOverride,
            reminderAt,
            replyRule: patch.reminderReplyRule ?? reminderReplyRule,
            wasInInbox: wasInInbox ?? patch.reminderMarkDone !== false,
            previous: previousReminderAt
              ? {
                  reminderAt: previousReminderAt,
                  replyRule: previousReplyRule,
                }
              : null,
          },
        );
      const setReminderRemovedUndo = () => {
        if (!previousReminderAt) return;
        offerReminderUndo(
          "removed",
          (items) => ({
            reminderRemoved: {
              items: items as unknown as ReminderRemovedUndoItem[],
            },
          }),
          {
            threadId: threadIdOverride,
            reminderAt: previousReminderAt,
            replyRule: previousReplyRule,
            movedToInbox: Boolean(patch.reminderMoveToInbox) && !wasInInbox,
          },
        );
      };
      if (mailSource === "sample") {
        const {
          reminderReplyRule: _rule,
          reminderMarkDone,
          reminderMoveToInbox,
          ...samplePatch
        } = patch;
        const variables = {
          threadId: threadIdOverride,
          ...samplePatch,
          ...(patch.reminderAt !== undefined
            ? {
                isSnoozed:
                  Boolean(patch.reminderAt) && reminderMarkDone !== false,
              }
            : {}),
          ...(reminderMoveToInbox ? { isArchived: false } : {}),
        };
        // A queued sample change must read back as done right away, online or
        // not: the local row carries the new unread/starred state until the
        // queued write syncs.
        type SampleFlagOptimism = {
          rememberedTriage: RememberedSampleTriage | null;
          revert: () => void;
        };
        const optimisticallySetSampleFlags = (): SampleFlagOptimism => {
          const isStarred =
            typeof patch.isStarred === "boolean" ? patch.isStarred : undefined;
          const isUnread =
            typeof patch.isUnread === "boolean" ? patch.isUnread : undefined;
          const rememberedTriage = rememberSampleTriage(variables);
          const previousIsStarred = noOpTarget?.isStarred;
          const previousIsUnread = noOpTarget?.isUnread;
          const whenSampleRow = (row: InboxThreadItem): InboxThreadItem => {
            if (row.threadId !== threadIdOverride) return row;
            return {
              ...row,
              ...(isStarred !== undefined ? { isStarred } : {}),
              ...(isUnread !== undefined ? { isUnread } : {}),
            };
          };
          const cachedSampleRows = {
            queryKey: ["action", "list-inbox-threads"],
            predicate: (query: Query) => {
              const params = query.queryKey[2] as
                | { sample?: unknown }
                | undefined;
              const cached = query.state.data as InboxThreadsResult | undefined;
              return (
                params?.sample === true &&
                cached?.source === "sample" &&
                cached.items.some((item) => item.threadId === threadIdOverride)
              );
            },
          };
          if (isStarred !== undefined || isUnread !== undefined)
            queryClient.setQueriesData<InboxThreadsResult>(
              cachedSampleRows,
              (current) => {
                if (!current || current.source !== "sample") return current;
                return {
                  ...current,
                  items: current.items.map(whenSampleRow),
                };
              },
            );
          const revert = () => {
            if (isStarred === undefined && isUnread === undefined) return;
            queryClient.setQueriesData<InboxThreadsResult>(
              cachedSampleRows,
              (current) => {
                if (!current || current.source !== "sample") return current;
                return {
                  ...current,
                  items: current.items.map((row) => {
                    if (row.threadId !== threadIdOverride) return row;
                    if (
                      (isStarred !== undefined &&
                        row.isStarred !== isStarred) ||
                      (isUnread !== undefined && row.isUnread !== isUnread)
                    )
                      return row;
                    return {
                      ...row,
                      ...(isStarred !== undefined &&
                      previousIsStarred !== undefined
                        ? { isStarred: previousIsStarred }
                        : {}),
                      ...(isUnread !== undefined &&
                      previousIsUnread !== undefined
                        ? { isUnread: previousIsUnread }
                        : {}),
                    };
                  }),
                };
              },
            );
          };
          return { rememberedTriage, revert };
        };
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          if (queueSampleTriage(variables) === "unavailable") {
            setComposeNotice(t("mail.compose.localActionError"));
            return;
          }
          optimisticallySetSampleFlags();
          // Mark-unread while reading leaves the conversation like the online
          // path does, so the queued row shows as unread instead of the open
          // pane still offering to mark it unread.
          if (
            !isUndo &&
            patch.isUnread === true &&
            currentThreadId.current === threadIdOverride
          )
            updateParams({ selected: threadIdOverride, thread: null });
          if (patch.isArchived === true) {
            queryClient.setQueriesData<InboxThreadsResult>(
              {
                queryKey: ["action", "list-inbox-threads"],
                predicate: (query) => {
                  const params = query.queryKey[2] as
                    | { sample?: unknown; splitId?: unknown }
                    | undefined;
                  const cached = query.state.data as
                    | InboxThreadsResult
                    | undefined;
                  return (
                    (!queryKeyScope ||
                      queryKeyScope.every(
                        (scope, index) => query.queryKey[index + 3] === scope,
                      )) &&
                    params?.sample === true &&
                    params.splitId === data?.activeSplitId &&
                    cached?.source === "sample"
                  );
                },
              },
              (current) => {
                if (!current || current.source !== "sample") return current;
                const archivedItem =
                  current.items.find(
                    (item) => item.threadId === threadIdOverride,
                  ) ??
                  data?.items.find(
                    (item) => item.threadId === threadIdOverride,
                  ) ??
                  noOpTarget;
                return {
                  ...current,
                  items: current.items.filter(
                    (item) => item.threadId !== threadIdOverride,
                  ),
                  splits: current.splits.map((split) =>
                    split.id === current.activeSplitId && archivedItem
                      ? {
                          ...split,
                          total: Math.max(0, split.total - 1),
                          unread: Math.max(
                            0,
                            split.unread - Number(archivedItem.isUnread),
                          ),
                        }
                      : split,
                  ),
                };
              },
            );
            if (currentThreadId.current === threadIdOverride)
              leaveOpenThread(threadIdOverride);
          }
          setComposeNotice(t("mail.compose.queuedOffline"));
          return;
        }
        const optimism = optimisticallySetSampleFlags();
        return sampleTriageMutation
          .mutateAsync(variables)
          .then(() => {
            if (!isCurrent()) return;
            if (
              !isUndo &&
              patch.isUnread === true &&
              currentThreadId.current === threadIdOverride
            )
              updateParams({ selected: threadIdOverride, thread: null });
            if (
              patch.reminderAt &&
              patch.reminderMarkDone !== false &&
              threadId === threadIdOverride
            )
              leaveOpenThread(threadIdOverride);
            if (
              !isUndo &&
              patch.isArchived === true &&
              currentThreadId.current === threadIdOverride
            )
              leaveOpenThread(threadIdOverride);
            if (!isUndo && typeof patch.isArchived === "boolean")
              setArchiveUndo({
                threadIds: [threadIdOverride],
                isArchived: !patch.isArchived,
                scope: triageScope,
                owner,
              });
            if (!isUndo && patch.reminderAt) setReminderUndo(patch.reminderAt);
            if (!isUndo && patch.reminderAt === null) setReminderRemovedUndo();
            const sampleToggle =
              typeof patch.isStarred === "boolean"
                ? { kind: "star" as const, value: !patch.isStarred }
                : typeof patch.isUnread === "boolean"
                  ? { kind: "unread" as const, value: !patch.isUnread }
                  : undefined;
            if (
              !isUndo &&
              sampleToggle &&
              typeof patch.isArchived !== "boolean" &&
              patch.reminderAt === undefined &&
              ownsUndo()
            )
              setArchiveUndo({
                threadIds: [threadIdOverride],
                isArchived: false,
                toggle: sampleToggle,
                scope: triageScope,
                owner,
              });
          })
          .catch((error) => {
            optimism.revert();
            if (optimism.rememberedTriage)
              rollbackSampleTriage(optimism.rememberedTriage);
            void queryClient.invalidateQueries({
              queryKey: ["action", "list-inbox-threads"],
            });
            if (!isCurrent()) return;
            setComposeNotice(
              actionErrorMessage(error) ?? t("mail.compose.localActionError"),
            );
            if (awaitResult) throw error;
          });
        return;
      }
      // A sample thread and a provider thread whose account has not resolved
      // yet used to share one silent `return`, which is what let Mark Done look
      // like it worked on a provider thread while nothing was enqueued (the
      // team-QA 06-archive "Provider still in Inbox" failure). Keep the sample
      // case silent - there is no mailbox to write to - and name the cause in
      // the unresolved one.
      const providerGate = triageProviderGate({
        source: mailSource,
        gmailAccountEmail,
      });
      if (providerGate === "unresolved") {
        const message = t("mail.workspace.accountUnresolved");
        setComposeNotice(message);
        if (awaitResult) return Promise.reject(new Error(message));
        return;
      }
      if (providerGate === "sample") {
        if (awaitResult)
          return Promise.reject(new Error("Mail account unavailable"));
        return;
      }
      // The gate said "ready", so this only narrows the types for the compiler -
      // the old inline condition used to do that narrowing by structure.
      if (mailSource !== "gmail" || !gmailAccountEmail) return;

      const threadIds = [threadIdOverride];
      const operations: Array<
        Exclude<GmailOutboxOperation, { type: "send" | "move-label" }>
      > = [];
      if (patch.isArchived === true)
        operations.push({ type: "archive", threadIds });
      else if (patch.isArchived === false) {
        if (wasMuted) {
          operations.push({
            type: "set-label",
            threadIds,
            labelId: "MUTE",
            change: "remove",
          });
        }
        operations.push({
          type: "set-label",
          threadIds,
          labelId: "INBOX",
          change: "add",
        });
      }
      if (typeof patch.isUnread === "boolean") {
        operations.push({
          type: "set-unread",
          threadIds,
          unread: patch.isUnread,
        });
      }
      if (typeof patch.isStarred === "boolean") {
        operations.push({
          type: "set-starred",
          threadIds,
          starred: patch.isStarred,
        });
      }
      if (patch.reminderAt) {
        operations.push({
          type: "snooze",
          threadIds,
          until: patch.reminderAt,
          replyRule: patch.reminderReplyRule ?? reminderReplyRule,
          ...(patch.reminderMarkDone === false ? { markDone: false } : {}),
        });
      } else if (patch.reminderAt === null) {
        operations.push({
          type: "unsnooze",
          threadIds,
          ...(patch.reminderMoveToInbox ? { moveToInbox: true } : {}),
        });
      }
      if (!operations.length) return;

      const mutationIds: string[] = [];
      const enqueuedMutationIds: string[] = [];
      let archiveAccepted = false;
      let optimisticUndo = false as boolean;
      let failedUndoOffered = false;
      let failedRetryWrite: (() => void) | undefined;
      // Mark Done leaves the open conversation as soon as the change is saved
      // on this device, like the row leaving the list; the server answer can
      // take seconds or be held, and must not keep the conversation open.
      let leftOpenThread = false;
      const leaveIfOpen = () => {
        if (leftOpenThread || currentThreadId.current !== threadIdOverride)
          return;
        const markUnread = !isUndo && patch.isUnread === true;
        if (!patch.isArchived && !markUnread) return;
        leftOpenThread = true;
        if (patch.isArchived) leaveOpenThread(threadIdOverride);
        else updateParams({ selected: threadIdOverride, thread: null });
      };
      const toggle =
        typeof patch.isStarred === "boolean"
          ? { kind: "star" as const, value: !patch.isStarred }
          : typeof patch.isUnread === "boolean"
            ? { kind: "unread" as const, value: !patch.isUnread }
            : undefined;
      const offerToggleUndo = () => {
        if (
          isUndo ||
          !ownsUndo() ||
          !toggle ||
          typeof patch.isArchived === "boolean" ||
          patch.reminderAt !== undefined
        )
          return;
        setArchiveUndo({
          threadIds: [threadIdOverride],
          isArchived: false,
          toggle,
          accountEmail: gmailAccountEmail,
          scope: triageScope,
          owner,
        });
      };
      const offerArchiveUndo = () => {
        if (typeof patch.isArchived !== "boolean" || !ownsUndo()) return;
        optimisticUndo = true;
        setArchiveUndo({
          threadIds: [threadIdOverride],
          isArchived: !undoFromInbox,
          scope: triageScope,
          owner,
          ...(patch.isArchived === false && wasMuted
            ? { restoreMutedThreadIds: [threadIdOverride] }
            : {}),
          ...(mutationIds.length
            ? { mutationIds: [...mutationIds], scope: triageScope }
            : {}),
        });
      };
      const replaceOwnArchiveUndo = (next: WorkspaceArchiveUndo | null) => {
        if (!optimisticUndo) {
          setArchiveUndo(next);
          return;
        }
        setArchiveUndo((current) =>
          current?.mutationIds?.some((id) => mutationIds.includes(id))
            ? next
            : current,
        );
      };
      // A toggle is acknowledged once it is saved on this device, like Mark
      // Done; the submit lock can sit behind an older upload for seconds.
      const acknowledgesOnStage = (operation: { type: string }) =>
        !isUndo &&
        Boolean(toggle) &&
        (operation.type === "set-starred" || operation.type === "set-unread");
      return (async () => {
        for (const operation of operations) {
          if (
            currentAccount.current !== gmailAccountEmail ||
            !isScopeCurrent()
          ) {
            witnessStage(operation, "enqueue-dropped");
            return;
          }
          const tracksUndo =
            !isUndo &&
            (operation.type === "archive" ||
              (operation.type === "set-label" &&
                (operation.labelId === "INBOX" ||
                  (patch.isArchived === false &&
                    operation.labelId === "MUTE" &&
                    operation.change === "remove"))));
          let prepared = false as boolean;
          const enqueued = mailOutbox.enqueue(
            operation,
            (id) => {
              prepared = true;
              enqueuedMutationIds.push(id);
              if (tracksUndo) mutationIds.push(id);
              undoMutationRecords.current.set(id, {
                scope: triageScope,
                owner,
                ...(!tracksUndo ? { reportOnly: true } : {}),
              });
            },
            // Mark Done acknowledges once the change is durable on this device,
            // not after the server round trip; a later failure replaces it.
            ...(tracksUndo ||
            acknowledgesOnStage(operation) ||
            (!isUndo && operation.type === "set-unread" && operation.unread)
              ? [
                  () => {
                    if (
                      currentAccount.current !== gmailAccountEmail ||
                      !isScopeCurrent()
                    ) {
                      witnessStage(operation, "stage-dropped");
                      return;
                    }
                    witnessStage(operation, "staged");
                    leaveIfOpen();
                    if (!tracksUndo) {
                      if (acknowledgesOnStage(operation)) offerToggleUndo();
                      return;
                    }
                    if (!optimisticUndo) offerArchiveUndo();
                  },
                ]
              : []),
          );
          if (prepared && tracksUndo) offerArchiveUndo();
          const result = await enqueued;
          if (
            currentAccount.current !== gmailAccountEmail ||
            !isScopeCurrent()
          ) {
            if (optimisticUndo) replaceOwnArchiveUndo(null);
            return;
          }
          if (result.status === "failed" && tracksUndo && ownsUndo()) {
            failedUndoOffered = true;
            failedRetryWrite = () =>
              void updateThreadTriageRef.current(
                patch,
                threadIdOverride,
                false,
                false,
                actionItem,
              );
            for (const id of mutationIds) {
              const record = undoMutationRecords.current.get(id);
              if (record)
                undoMutationRecords.current.set(id, {
                  ...record,
                  verificationPending: true,
                });
            }
            replaceOwnArchiveUndo(
              retainValidUndo(
                {
                  threadIds: [threadIdOverride],
                  isArchived: !undoFromInbox,
                  mutationIds,
                  retryWrite: failedRetryWrite,
                  scope: triageScope,
                  owner,
                  ...(patch.isArchived === false && wasMuted
                    ? { restoreMutedThreadIds: [threadIdOverride] }
                    : {}),
                },
                undoMutationRecords.current,
              ),
            );
          }
          if (["failed", "cancelled", "uncertain"].includes(result.status))
            throw new Error(t("mail.compose.gmailActionError"));
          if (tracksUndo) archiveAccepted = true;
          if (currentAccount.current !== gmailAccountEmail || !isScopeCurrent())
            return;
        }
        if (ownsUndo()) {
          setGmailActionError("");
          setComposeNotice("");
        }
        if (!isUndo && patch.reminderAt) setReminderUndo(patch.reminderAt);
        if (!isUndo && patch.reminderAt === null) setReminderRemovedUndo();
        if (!isUndo && typeof patch.isArchived === "boolean" && ownsUndo())
          replaceOwnArchiveUndo(
            retainValidUndo(
              {
                threadIds: [threadIdOverride],
                isArchived: !undoFromInbox,
                scope: triageScope,
                owner,
                ...(patch.isArchived === false && wasMuted
                  ? { restoreMutedThreadIds: [threadIdOverride] }
                  : {}),
                ...(mutationIds.length
                  ? { mutationIds, scope: triageScope }
                  : {}),
              },
              undoMutationRecords.current,
            ),
          );
        offerToggleUndo();
        const flush = flushLocalOutbox(triageScope, enqueuedMutationIds);
        leaveIfOpen();
        if (awaitResult) await flush;
      })().catch((error) => {
        // Only a scope change makes this write stale. A later toast or triage
        // owning the undo slot just takes the Undo offer away; the failure
        // itself still reaches the user.
        if (!isScopeCurrent() || undoOwner.current.scope !== triageScope) {
          witnessStage(
            operations[0] ?? { type: "none" },
            "enqueue-aborted",
            error instanceof Error ? error.message.slice(0, 80) : undefined,
          );
          if (optimisticUndo) replaceOwnArchiveUndo(null);
          return;
        }
        if (
          !isUndo &&
          !failedUndoOffered &&
          !archiveAccepted &&
          ownsUndo() &&
          typeof patch.isArchived === "boolean" &&
          mutationIds.length > 0
        ) {
          failedUndoOffered = true;
          failedRetryWrite = () =>
            void updateThreadTriageRef.current(
              patch,
              threadIdOverride,
              false,
              false,
              actionItem,
            );
          for (const id of mutationIds) {
            const record = undoMutationRecords.current.get(id);
            if (record)
              undoMutationRecords.current.set(id, {
                ...record,
                verificationPending: true,
              });
          }
        }
        if (
          !isUndo &&
          ownsUndo() &&
          typeof patch.isArchived === "boolean" &&
          (archiveAccepted ||
            mutationIds.some(
              (id) => undoMutationRecords.current.get(id)?.verificationPending,
            ))
        ) {
          replaceOwnArchiveUndo(
            retainValidUndo(
              {
                threadIds,
                isArchived: !undoFromInbox,
                mutationIds,
                ...(failedRetryWrite ? { retryWrite: failedRetryWrite } : {}),
                scope: triageScope,
                owner,
                ...(patch.isArchived === false && wasMuted
                  ? { restoreMutedThreadIds: [threadIdOverride] }
                  : {}),
              },
              undoMutationRecords.current,
            ),
          );
        } else if (optimisticUndo && !failedUndoOffered && !archiveAccepted)
          replaceOwnArchiveUndo(null);
        reportGmailActionError(error);
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-inbox-threads"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-gmail-thread"],
        });
        const message =
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
        if (
          ownsUndo() &&
          (archiveAccepted ||
            mutationIds.some(
              (id) => undoMutationRecords.current.get(id)?.verificationPending,
            ))
        )
          setArchiveUndoError(message);
        else setComposeNotice(message);
        if (awaitResult) throw error;
      });
    },
    [
      data,
      mailSource,
      gmailAccountEmail,
      triageScope,
      undoMutationRecords,
      undoOwner,
      gmailThreadMutation,
      mailOutbox.enqueue,
      flushLocalOutbox,
      reportGmailActionError,
      queryClient,
      sampleTriageMutation,
      reminderReplyRule,
      selectedItem,
      t,
      threadId,
      updateParams,
      leaveOpenThread,
    ],
  );
  const updateThreadTriageRef = useRef(updateThreadTriage);
  updateThreadTriageRef.current = updateThreadTriage;
  useEffect(() => {
    if (mailSource === undefined) return;
    const pending = deferredTriage.current;
    deferredTriage.current = [];
    const resolvedAt = Date.now();
    void (async () => {
      for (const action of pending) {
        if (currentScope.current !== triageScope) return;
        if (
          action.scope !== triageScope ||
          resolvedAt - action.at > DEFERRED_TRIAGE_MAX_AGE_MS
        ) {
          setComposeNotice(t("mail.compose.gmailActionError"));
          continue;
        }
        await (
          updateThreadTriageRef.current as (...args: unknown[]) => unknown
        )(...action.args);
      }
    })();
  }, [mailSource, triageScope, setComposeNotice, t]);

  const changeGmailLabel = useCallback(
    async (labelId: string, labelName?: string) => {
      if (!labelDialogThread) return;
      const owner = beginUndoOwner(undoOwner, triageScope);
      const isScopeCurrent = () =>
        currentScope.current === triageScope &&
        undoOwner.current.scope === triageScope;
      // A later toast or triage owns the undo slot; that only takes this
      // action's Undo offer away. The label write itself still flushes, closes
      // its dialog and reports a failure.
      const ownsUndo = () => undoOwner.current.generation === owner;
      const isCurrent = () => isScopeCurrent() && ownsUndo();
      setArchiveUndo(null);
      if (mailSource === "sample") {
        const change = labelDialogThread.labels.includes(labelId)
          ? ("remove" as const)
          : ("add" as const);
        const labelIds: "sample-projects"[] =
          change === "remove" ? [] : ["sample-projects"];
        const remembered = rememberSampleTriage({
          threadId: labelDialogThread.threadId,
          labelIds,
        });
        try {
          await sampleTriageMutation.mutateAsync({
            threadId: labelDialogThread.threadId,
            labelIds,
          });
          if (!isCurrent()) return;
          setLabelDialogThread(null);
          if (ownsUndo()) {
            setGmailActionError("");
            setComposeNotice("");
            setArchiveUndoError("");
            if (labelName)
              setArchiveUndo({
                threadIds: [labelDialogThread.threadId],
                isArchived: false,
                label: {
                  id: labelId,
                  change: change === "add" ? "remove" : "add",
                  name: labelName,
                },
                scope: triageScope,
                owner,
              });
          }
        } catch (error) {
          if (remembered) rollbackSampleTriage(remembered);
          if (!isCurrent()) return;
          reportGmailActionError(error);
        }
        return;
      }
      if (!gmailAccountEmail || !isCurrent()) return;
      try {
        const operation = {
          type: "set-label" as const,
          threadIds: [labelDialogThread.threadId],
          labelId,
          change: labelDialogThread.labels.includes(labelId)
            ? ("remove" as const)
            : ("add" as const),
        };
        const enqueuedMutationIds: string[] = [];
        const result = await mailOutbox.enqueue(operation, (id) => {
          enqueuedMutationIds.push(id);
          undoMutationRecords.current.set(id, {
            scope: triageScope,
            owner,
            threadIds: operation.threadIds,
          });
        });
        if (currentAccount.current !== gmailAccountEmail || !isScopeCurrent())
          return;
        if (["failed", "cancelled", "uncertain"].includes(result.status))
          throw new Error(t("mail.compose.gmailActionError"));
        void flushLocalOutbox(triageScope, enqueuedMutationIds);

        if (ownsUndo()) {
          setGmailActionError("");
          setComposeNotice("");
        }
        setLabelDialogThread(null);
        if (labelName && ownsUndo())
          setArchiveUndo(
            retainValidUndo(
              {
                threadIds: operation.threadIds,
                isArchived: false,
                label: {
                  id: labelId,
                  change: operation.change === "add" ? "remove" : "add",
                  name: labelName,
                },
                accountEmail: gmailAccountEmail,
                scope: triageScope,
                owner,
                mutationIds: enqueuedMutationIds,
              },
              undoMutationRecords.current,
            ),
          );
      } catch (error) {
        if (!isScopeCurrent()) return;
        reportGmailActionError(error);
      }
    },
    [
      mailSource,
      sampleTriageMutation,
      gmailAccountEmail,
      triageScope,
      undoOwner,
      undoMutationRecords,
      gmailThreadMutation,
      mailOutbox.enqueue,
      flushLocalOutbox,
      labelDialogThread,
      queryClient,
      reportGmailActionError,
      setArchiveUndo,
      t,
    ],
  );

  return { updateThreadTriage, changeGmailLabel, leaveOpenThread };
}
