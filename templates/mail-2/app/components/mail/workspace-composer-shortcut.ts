import type { Dispatch, SetStateAction } from "react";

import { isMailLabEnabled } from "../../../shared/mail-labs";
import type { InboxThreadMessage } from "../../../shared/thread-detail";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { beginComposeTypeahead } from "../compose/compose-typeahead";
import { getDraftWindowShortcutRequest } from "../compose/draft-window-shortcuts";
import {
  composeSubject,
  messageComposeSubject,
} from "../compose/mail-draft-content";
import { openComposePopoutWindow } from "./compose-popout-window";
import type { LocalMailDraft } from "./LocalCompose";
import {
  resolveMailComposerShortcut,
  resolveMailListReplyShortcut,
  resolveMailThreadShortcut,
  type MailListReplyShortcut,
} from "./mail-workflow-keyboard";
import {
  replyAccountEmail,
  replyAllMessage,
  replyAllRecipients,
  replyMessageReady,
  replyThreading,
} from "./reply-all";
import type { InboxThreadItem } from "./types";

export type GmailDraftThreading = {
  threadId: string;
  inReplyToRfc822Id: string;
  references: string;
};

function isComposerPrimaryKey(event: KeyboardEvent) {
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform)
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;
}

function focusedControlKeepsKey(target: Element | null, key: string) {
  const control = target?.closest("button, a, [role=button]");
  if (!control || control.matches('.mail-message-toggle[aria-expanded="true"]'))
    return false;
  return (
    key === "enter" ||
    !control.closest(
      ".mail-thread-pane, .mail-thread-content-region, .mail-thread-header, .mail-thread-toolbar, [data-thread-message-focus]",
    )
  );
}

export function handleWorkspaceComposerShortcut(
  event: KeyboardEvent,
  {
    editable,
    composeOpen,
    threadId,
    selectedItem,
    threadMessages,
    focusedThreadMessage,
    canEditMail,
    composeDisabled = false,
    dataSource,
    gmailAccountEmail,
    store,
    openCompose,
    setComposeCc,
    setComposeDraft,
    setFocusReplySubject,
    setGmailDraftThreading,
    openReply,
    discardCompose,
    openForward,
    filteredItems,
    selectedId,
    multiSelect,
    startListReply,
    showTrashedMessageMarkers = true,
    queueReply,
  }: {
    editable: boolean;
    composeOpen: boolean;
    threadId: string | null;
    selectedItem: InboxThreadItem | null;
    threadMessages: InboxThreadMessage[] | undefined;
    showTrashedMessageMarkers?: boolean;
    focusedThreadMessage: { threadId: string; messageId: string } | null;
    canEditMail: boolean;
    composeDisabled?: boolean;
    dataSource: string | undefined;
    gmailAccountEmail: string | undefined;
    store: ReturnType<typeof useMailLocalInbox>["store"];
    openCompose: (
      to?: string,
      keepThread?: boolean,
      autoFocusRecipient?: boolean,
    ) => void;
    setComposeCc: Dispatch<SetStateAction<string[]>>;
    setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
    setFocusReplySubject: Dispatch<SetStateAction<boolean>>;
    setGmailDraftThreading: Dispatch<
      SetStateAction<GmailDraftThreading | null>
    >;
    openReply: (messageId?: string, options?: { all?: boolean }) => void;
    discardCompose: () => Promise<void>;
    openForward: (message: InboxThreadMessage) => void;
    filteredItems: InboxThreadItem[];
    selectedId: string | null;
    multiSelect: boolean;
    startListReply: (
      item: InboxThreadItem,
      kind: MailListReplyShortcut,
    ) => void;
    /** Holds a reply shortcut until the thread messages arrive. */
    queueReply?: (
      threadId: string,
      kind?: "reply" | "reply-all" | "forward",
    ) => void;
  },
): boolean {
  // Shift+R, Shift+F and Shift+Enter / Shift+A answer the open conversation in
  // the pop-out window, which carries the thread rather than a blank draft.
  if (!editable && !composeOpen && canEditMail) {
    const message =
      threadId && selectedItem?.threadId === threadId
        ? replyAllMessage(
            threadMessages,
            threadId,
            focusedThreadMessage,
            showTrashedMessageMarkers,
          )
        : undefined;
    const request = getDraftWindowShortcutRequest(event, {
      draftId: null,
      sourceThreadId: threadId,
      draftWindow: "none",
      focusedRegion: "source",
      supportsDraftWindows: true,
      sourceIsDraftThread: false,
      messageEditableOrRespondable: Boolean(message),
    });
    if (
      isMailLabEnabled("popoutAndCelebration") &&
      request?.type === "open-compose"
    ) {
      event.preventDefault();
      if (request.payload.mode === "new") openComposePopoutWindow();
      else if (threadId)
        openComposePopoutWindow({
          threadId,
          mode: request.payload.mode,
          ...(message ? { messageId: message.id } : {}),
        });
      return true;
    }
  }
  const target = event.target instanceof Element ? event.target : null;
  const inList =
    event.target === document.body ||
    Boolean(target?.closest(".mail-density-list, .compiled-inbox-list"));
  const onRowControl =
    Boolean(target?.closest("button, a, [role=button], [role=checkbox]")) &&
    !target?.closest(".mail-row-hit");
  const focusedRowId = target
    ?.closest(".mail-row-shell, .compiled-inbox-row")
    ?.getAttribute("data-mail-thread-id");
  const highlightedRow =
    inList && !onRowControl
      ? (filteredItems.find((item) => item.threadId === focusedRowId) ??
        filteredItems.find(
          (item) => item.threadId === selectedId || item.id === selectedId,
        ))
      : undefined;
  const listReply = resolveMailListReplyShortcut(event, {
    editable,
    commandOpen: false,
    composeOpen,
    threadOpen: Boolean(threadId),
    rowHighlighted: Boolean(highlightedRow),
    multiSelect,
  });
  if (listReply && highlightedRow) {
    event.preventDefault();
    startListReply(highlightedRow, listReply);
    return true;
  }
  const replyMessage = replyAllMessage(
    threadMessages,
    threadId,
    focusedThreadMessage,
    showTrashedMessageMarkers,
  );
  const replyKind = event.key.toLowerCase() === "r" ? "reply" : "reply-all";
  const replyReady = replyMessageReady(
    replyMessage,
    dataSource,
    gmailAccountEmail,
    replyKind === "reply-all",
    threadMessages,
  );
  // Claim reply shortcuts while the opening thread is still loading.
  if (
    threadId &&
    !editable &&
    !composeOpen &&
    !event.altKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    ["r", "a", "enter"].includes(event.key.toLowerCase()) &&
    (!selectedItem || !replyReady)
  ) {
    if (
      event.key.toLowerCase() !== "r" &&
      focusedControlKeepsKey(target, event.key.toLowerCase())
    )
      return true;
    event.preventDefault();
    if (!canEditMail) return true;
    if (replyReady) openReply(undefined, { all: replyKind === "reply-all" });
    else {
      beginComposeTypeahead();
      queueReply?.(threadId, replyKind);
    }
    return true;
  }
  const composerShortcut = resolveMailComposerShortcut(event, {
    editable,
    commandOpen: false,
    composeOpen,
    threadOpen: Boolean(threadId && selectedItem),
  });
  if (composerShortcut === "discard-compose" && !isComposerPrimaryKey(event))
    return false;
  if (
    composerShortcut === "reply-all" ||
    composerShortcut === "change-subject"
  ) {
    if (focusedControlKeepsKey(target, event.key.toLowerCase())) return true;
    const message = replyMessage;
    if (
      !canEditMail ||
      !replyMessageReady(
        message,
        dataSource,
        gmailAccountEmail,
        true,
        threadMessages,
      ) ||
      !message
    )
      return true;
    const recipients = replyAllRecipients(
      message,
      replyAccountEmail(dataSource, gmailAccountEmail),
      store?.getIdentityAliases(),
    );
    if (!recipients.to.length) return true;
    event.preventDefault();
    if (composerShortcut === "reply-all") {
      openReply(undefined, { all: true });
      return true;
    }
    openCompose(recipients.to.join(", "), true);
    setComposeCc(recipients.cc);
    const subject = messageComposeSubject(message, selectedItem?.subject ?? "");
    setComposeDraft({
      to: recipients.to.join(", "),
      subject: composeSubject(subject, "reply"),
      body: "",
    });
    setFocusReplySubject(true);
    if (message.messageId && threadId) {
      setGmailDraftThreading(replyThreading(message, threadId, threadMessages));
    }
    return true;
  }
  if (composerShortcut) {
    event.preventDefault();
    if (composerShortcut === "compose") {
      if (!composeDisabled) openCompose("", false, true);
    } else if (composerShortcut === "reply") {
      openReply();
    } else {
      discardCompose();
    }
    return true;
  }

  // Claim F while the opening thread is still loading, as for reply.
  if (
    threadId &&
    !editable &&
    !composeOpen &&
    !event.altKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "f" &&
    (!selectedItem || !threadMessages?.length)
  ) {
    event.preventDefault();
    if (!canEditMail) return true;
    queueReply?.(threadId, "forward");
    return true;
  }
  const threadShortcut = resolveMailThreadShortcut(event, {
    editable,
    commandOpen: false,
    composeOpen,
    threadOpen: Boolean(threadId && selectedItem),
    hasMessages: Boolean(threadMessages?.length),
  });
  if (threadShortcut === "forward") {
    const forwardMessage =
      replyMessage ?? threadMessages?.[threadMessages.length - 1];
    if (!forwardMessage) return true;
    event.preventDefault();
    openForward(forwardMessage);
    return true;
  }

  return false;
}
