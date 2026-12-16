import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import { useMailSettings } from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import {
  createArchiveUndoStore,
  useArchiveUndoState,
  type ArchiveUndoStore,
} from "./archive-undo-store";
import { ArchiveUndoNotification } from "./ArchiveUndoNotification";
import { AutoDismissMailNotification } from "./AutoDismissMailNotification";
import { MailNotification } from "./MailNotification";
import {
  dismissMarkDoneDiscovery,
  hasDismissedMarkDoneDiscovery,
  hasEnhancedClearingTreatment,
  markDoneNotice,
} from "./mark-done-notification";
import { useMobileInboxShell } from "./mobile/MobileInboxShell";
import { formatReminderSetTime } from "./reminder-set-notice";
import type { WorkspaceArchiveUndo } from "./use-workspace-bulk-actions";

// Kept apart so the locale and settings hooks only run for this notice.
function ReminderUndoNotification({
  reminder,
  onDismiss,
  onUndo,
}: {
  reminder: NonNullable<WorkspaceArchiveUndo["reminder"]>;
  onDismiss: () => void;
  onUndo: () => void | boolean;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { reminderTime } = useMailSettings();
  return (
    <ArchiveUndoNotification
      message={t(
        reminder.replyRule === "if-no-reply"
          ? "mail.thread.reminderSetDetailIfNoReply"
          : "mail.thread.reminderSetDetail",
        {
          when: formatReminderSetTime(new Date(reminder.reminderAt), {
            locale,
            defaultTime: reminderTime,
          }),
        },
      )}
      undoLabel={t("mail.compose.undo")}
      onDismiss={onDismiss}
      onUndo={onUndo}
    />
  );
}

const detachedArchiveUndoStore = createArchiveUndoStore();

export function MailWorkspaceNotification({
  archiveUndoStore,
  archiveUndo: archiveUndoProp = null,
  archiveUndoError: archiveUndoErrorProp = "",
  onDismissArchive,
  onUndoArchive,
  onRetryArchiveVerification,
  localStandardNotification,
  onDismissPreview,
  composeNotice,
  composeNoticeKey,
  composeOpen,
  onDismissNotice,
  hasDiscardedDraft,
  onUndoDiscard,
  discardRestoreFailed = false,
  replyRefreshFailed,
  onRetryReplyRefresh,
  onDismissReplyRefresh,
  actionError = "",
  onDismissActionError,
  onConnectGmail,
}: {
  archiveUndoStore?: ArchiveUndoStore;
  archiveUndo?: WorkspaceArchiveUndo | null;
  archiveUndoError?: string;
  onDismissArchive: () => void;
  onUndoArchive: (undo: WorkspaceArchiveUndo) => void | boolean;
  onRetryArchiveVerification: (undo: WorkspaceArchiveUndo) => void;
  localStandardNotification: boolean;
  onDismissPreview: () => void;
  composeNotice: string;
  composeNoticeKey?: string | number | undefined;
  composeOpen: boolean;
  onDismissNotice: () => void;
  hasDiscardedDraft: boolean;
  onUndoDiscard: () => void;
  discardRestoreFailed?: boolean | undefined;
  replyRefreshFailed?: boolean | undefined;
  onRetryReplyRefresh?: (() => void) | undefined;
  onDismissReplyRefresh?: (() => void) | undefined;
  actionError?: string;
  onDismissActionError?: (() => void) | undefined;
  onConnectGmail?: (() => void) | undefined;
}) {
  const t = useT();
  const stored = useArchiveUndoState(
    archiveUndoStore ?? detachedArchiveUndoStore,
  );
  const offeredUndo = archiveUndoStore ? stored.offer : archiveUndoProp;
  const archiveUndoError = archiveUndoStore
    ? stored.error
    : archiveUndoErrorProp;
  const touchShell = useMobileInboxShell();
  const archiveUndo =
    touchShell &&
    offeredUndo?.toggle?.kind === "unread" &&
    !offeredUndo.verificationPending &&
    !archiveUndoError
      ? null
      : offeredUndo;
  // Undoing an Unsubscribe, and Mark Done / Trash all keeps the unsubscribe, so
  // the Undo is followed by a plain "Unsubscribed." notice.
  const [unsubscribedAfterUndo, setUnsubscribedAfterUndo] = useState(false);
  const undoneUnsubscribe = useRef(false);
  useEffect(() => {
    if (undoneUnsubscribe.current && !archiveUndo) {
      undoneUnsubscribe.current = false;
      setUnsubscribedAfterUndo(true);
    } else if (archiveUndo) setUnsubscribedAfterUndo(false);
  }, [archiveUndo]);
  if (unsubscribedAfterUndo && !archiveUndo) {
    return (
      <AutoDismissMailNotification
        key="unsubscribed-after-undo"
        message={t("mail.thread.unsubscribed")}
        onDismiss={() => setUnsubscribedAfterUndo(false)}
      />
    );
  }
  if (archiveUndo) {
    // A mark-done / mark-not-done toggle is the one archive undo with its own
    // titled toast and no-op copy; moves, labels and star/read keep the plain
    // action toast.
    const alreadyDone = archiveUndo.alreadyDone === true;
    const isMarkDoneToggle =
      alreadyDone ||
      (!archiveUndo.unsubscribeBulk &&
        !archiveUndo.moveTo &&
        !archiveUndo.move &&
        !archiveUndo.label &&
        !archiveUndo.reminder &&
        !archiveUndo.reminderRemoved &&
        !archiveUndo.toggle);
    const notice = isMarkDoneToggle
      ? markDoneNotice({
          restoreTarget: archiveUndo.isArchived,
          alreadyDone,
          discoveryDismissed: hasDismissedMarkDoneDiscovery(),
          enhancedTreatment: hasEnhancedClearingTreatment(),
        })
      : null;
    if (alreadyDone && notice) {
      // A no-op toggle has nothing to undo, and it must still render while the
      // composer is open (a compose notice would be hidden then), so it is a
      // plain notification rather than the archive-undo toast. It keeps the
      // original's eight-second auto-hide so it cannot indefinitely hide a
      // later reply-refresh error or compose notice.
      return (
        <AutoDismissMailNotification
          key={`already-done:${archiveUndo.isArchived}`}
          message={t(notice.messageKey)}
          onDismiss={onDismissArchive}
        />
      );
    }
    const hasError = Boolean(
      archiveUndo.verificationPending || archiveUndoError,
    );
    if (archiveUndo.reminder && !hasError) {
      return (
        <ReminderUndoNotification
          key={`${archiveUndo.owner ?? "legacy"}:reminder`}
          reminder={archiveUndo.reminder}
          onDismiss={onDismissArchive}
          onUndo={() => onUndoArchive(archiveUndo)}
        />
      );
    }
    const unsubscribeBulk = archiveUndo.unsubscribeBulk;
    const baseMessage = archiveUndo.reminderRemoved
      ? t(
          archiveUndo.threadIds.length > 1
            ? "mail.thread.remindersRemoved"
            : "mail.thread.reminderRemoved",
        )
      : unsubscribeBulk
        ? t(
            unsubscribeBulk.kind === "trash"
              ? unsubscribeBulk.automatic
                ? "mail.thread.unsubscribedTrashingAll"
                : "mail.thread.trashingAllFromSender"
              : unsubscribeBulk.automatic
                ? "mail.thread.unsubscribedMarkingDoneAll"
                : "mail.thread.markingDoneAllFromSender",
            { sender: unsubscribeBulk.sender },
          )
        : archiveUndo.moveTo
          ? t(archiveUndo.moveTo.message, archiveUndo.moveTo.messageValues)
          : archiveUndo.move
            ? t(
                archiveUndo.move.labelId === "MUTE"
                  ? archiveUndo.move.restored
                    ? "mail.thread.unmutedNotice"
                    : "mail.thread.mutedNotice"
                  : archiveUndo.move.restored
                    ? archiveUndo.move.labelId === "TRASH"
                      ? "mail.thread.movedToInboxNotice"
                      : "mail.thread.markedNotSpam"
                    : archiveUndo.move.labelId === "TRASH"
                      ? "mail.thread.movedToTrashDone"
                      : "mail.thread.markedAsSpam",
              )
            : archiveUndo.label
              ? archiveUndo.label.id === "INBOX" &&
                archiveUndo.label.change === "add"
                ? t(
                    touchShell
                      ? "mail.thread.markedDoneShort"
                      : "mail.thread.markedDone",
                  )
                : archiveUndo.label.name
                  ? t(
                      archiveUndo.label.change === "remove"
                        ? "mail.thread.labelAddedNotice"
                        : archiveUndo.label.fromList
                          ? "mail.thread.removedFromListNotice"
                          : "mail.thread.labelRemovedNotice",
                      { name: archiveUndo.label.name },
                    )
                  : t("mail.thread.labelAction")
              : archiveUndo.toggle
                ? t(
                    archiveUndo.toggle.kind === "star"
                      ? archiveUndo.toggle.value
                        ? "mail.thread.unstarredNotice"
                        : "mail.thread.starredNotice"
                      : archiveUndo.toggle.value
                        ? "mail.thread.markedReadNotice"
                        : "mail.thread.markedUnreadNotice",
                  )
                : notice
                  ? t(
                      touchShell &&
                        notice.messageKey === "mail.thread.markedDone"
                        ? "mail.thread.markedDoneShort"
                        : notice.messageKey,
                    )
                  : t("mail.thread.markDoneAction");
    const message =
      (archiveUndo.verificationPending
        ? t("mail.compose.gmailActionError")
        : archiveUndoError) || baseMessage;
    const title =
      notice?.titleKey && !hasError ? t(notice.titleKey) : undefined;
    return (
      <ArchiveUndoNotification
        key={`${archiveUndo.owner ?? "legacy"}:${archiveUndo.mutationIds?.join(",") ?? ""}:${archiveUndoError}`}
        title={title}
        message={message}
        undoLabel={t("mail.compose.undo")}
        plainMarkDone={
          (isMarkDoneToggle || Boolean(archiveUndo.toggle)) &&
          !hasError &&
          !title
        }
        autoDismissMs={touchShell ? 20000 : 8000}
        disabled={archiveUndo.verificationPending === true}
        retryLabel={t("mail.inbox.tryAgain")}
        onRetry={() => onRetryArchiveVerification(archiveUndo)}
        onDismiss={
          title
            ? () => {
                dismissMarkDoneDiscovery();
                onDismissArchive();
              }
            : onDismissArchive
        }
        onUndo={() => {
          if (title) dismissMarkDoneDiscovery();
          if (unsubscribeBulk) undoneUnsubscribe.current = true;
          return onUndoArchive(archiveUndo);
        }}
      />
    );
  }
  if (localStandardNotification) {
    return (
      <MailNotification
        message="Mail notification preview"
        onDismiss={onDismissPreview}
      />
    );
  }
  // A failed reply refresh owns its own notice so it is never attached to an
  // unrelated compose notice and is not hidden by a closed/open composer.
  if (replyRefreshFailed) {
    return (
      <MailNotification
        message={`${t("mail.compose.messageSent")} ${t("mail.thread.loadError")}`}
        onDismiss={() => onDismissReplyRefresh?.()}
        action={
          <Button
            variant="ghost"
            type="button"
            onClick={() => onRetryReplyRefresh?.()}
          >
            {t("mail.thread.tryAgain")}
          </Button>
        }
      />
    );
  }
  if (actionError) {
    return (
      <MailNotification
        role="alert"
        message={actionError}
        onDismiss={() => onDismissActionError?.()}
      />
    );
  }
  if (!composeNotice || composeOpen) return null;
  const canUndoDiscard =
    hasDiscardedDraft &&
    (composeNotice === t("mail.compose.draftDiscarded") ||
      (discardRestoreFailed &&
        composeNotice === t("mail.compose.saveDraftError")));
  const undoDiscard = canUndoDiscard ? (
    <Button variant="ghost" type="button" onClick={onUndoDiscard}>
      {t("mail.compose.undo")}
    </Button>
  ) : undefined;
  const sentNotice = [
    "mail.compose.messageSent",
    "mail.compose.replySent",
    "mail.compose.replySentMarkedDone",
    "mail.compose.messageForwarded",
    "mail.compose.forwardedMarkedDone",
  ].some((key) => {
    const sent = t(key);
    return (
      composeNotice === sent ||
      composeNotice ===
        `${sent} ${t("mail.thread.reminderSetTitle")}. ${t("mail.thread.reminderSetBody")}`
    );
  });
  if (
    sentNotice ||
    composeNotice === t("mail.compose.draftDiscarded") ||
    composeNotice === t("mail.compose.draftSavedToGmail") ||
    composeNotice === t("mail.compose.draftSavedLocally")
  )
    return (
      <AutoDismissMailNotification
        key={composeNoticeKey ?? composeNotice}
        message={composeNotice}
        onDismiss={onDismissNotice}
        action={undoDiscard}
        onUndo={canUndoDiscard ? onUndoDiscard : undefined}
        noticeKind={
          sentNotice
            ? "sent"
            : composeNotice === t("mail.compose.draftDiscarded")
              ? "discarded"
              : "draft-saved"
        }
      />
    );
  const connectToSend =
    onConnectGmail &&
    composeNotice === t("mail.workspace.noAccountConnected") ? (
      <Button variant="ghost" type="button" onClick={onConnectGmail}>
        {t("mail.workspace.connectGmail")}
      </Button>
    ) : undefined;
  return (
    <MailNotification
      message={composeNotice}
      onDismiss={onDismissNotice}
      action={undoDiscard ?? connectToSend}
    />
  );
}
