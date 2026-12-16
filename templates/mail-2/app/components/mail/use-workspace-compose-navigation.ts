import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import {
  isMailDraftSuggestionInsertable,
  type MailDraftSuggestion,
} from "../../../shared/mail-draft-suggestion";
import type { InboxThreadMessage } from "../../../shared/thread-detail";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { useActionMutation } from "../../lib/mail-action-hooks";
import { decodeMailAttachments } from "../compose/attachment-encoding";
import { beginComposeTypeahead } from "../compose/compose-typeahead";
import {
  composeSubject,
  forwardMessageHtml,
  forwardMessageText,
  forwardSenderLabel,
  messageComposeSubject,
} from "../compose/mail-draft-content";
import type {
  LocalComposeDeferredSelection,
  LocalComposeField,
  LocalMailDraft,
} from "./LocalCompose";
import {
  isUnsentMessage,
  replyAccountEmail,
  replyAllMessage,
  replyAllRecipients,
  replyMessageReady,
  replyThreading,
} from "./reply-all";
import type { InboxThreadItem } from "./types";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

export type DiscardedMailDraft = {
  draft: LocalMailDraft;
  cc: string[];
  bcc: string[];
  attachments: File[];
  pendingRecipients: { to: string; cc: string; bcc: string };
  mode: MailComposeMode;
  replyAll: boolean;
  threading: GmailDraftThreading | null;
  accountEmail: string | null;
  identity: string | null;
  providerSaved: boolean;
  reminder?: Extract<
    LocalComposeDeferredSelection,
    { kind: "remind-me" }
  > | null;
};

export type MailComposeMode = "new" | "reply" | "forward";
export function useWorkspaceComposeNavigation({
  beginRecovery,
  pendingSend,
  composeOpen,
  recoveryIdentity,
  setComposeAttachments,
  setPendingRecipients,
  setProviderAttachmentFingerprint,
  setProviderMessageId,
  setFocusReplySubject,
  setComposeDraft,
  setComposeCc,
  setComposeBcc,
  setLocalDraftId,
  setGmailDraftThreading,
  setGmailDraftOriginal,
  setGmailDraftOriginalRecipients,
  setGmailDraftHasAttachments,
  setComposeMode,
  setComposeReplyAll,
  setFocusedComposerField,
  setAutoFocusComposeRecipient,
  setDiscardedDraft,
  setComposeNotice,
  updateParams,
  threadMessages,
  threadId,
  focusedThreadMessage,
  canEditMail,
  dataSource,
  gmailAccountEmail,
  store,
  selectedItem,
  threadPresentationTitle,
  showTrashedMessageMarkers = true,
}: {
  beginRecovery: (resume?: boolean) => void;
  pendingSend: unknown;
  composeOpen: boolean;
  recoveryIdentity: string | null;
  setComposeAttachments: Dispatch<SetStateAction<File[]>>;
  setPendingRecipients: Dispatch<
    SetStateAction<{ to: string; cc: string; bcc: string }>
  >;
  setProviderAttachmentFingerprint: Dispatch<SetStateAction<string | null>>;
  setProviderMessageId: Dispatch<SetStateAction<string | null>>;
  setFocusReplySubject: Dispatch<SetStateAction<boolean>>;
  setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
  setComposeCc: Dispatch<SetStateAction<string[]>>;
  setComposeBcc: Dispatch<SetStateAction<string[]>>;
  setLocalDraftId: Dispatch<SetStateAction<string | null>>;
  setGmailDraftThreading: Dispatch<SetStateAction<GmailDraftThreading | null>>;
  setGmailDraftOriginal: Dispatch<SetStateAction<LocalMailDraft | null>>;
  setGmailDraftOriginalRecipients: Dispatch<
    SetStateAction<{ cc: string[]; bcc: string[] } | null>
  >;
  setGmailDraftHasAttachments: Dispatch<SetStateAction<boolean>>;
  setComposeMode: Dispatch<SetStateAction<MailComposeMode>>;
  setComposeReplyAll: Dispatch<SetStateAction<boolean>>;
  setFocusedComposerField: (field: LocalComposeField | null) => void;
  setAutoFocusComposeRecipient: Dispatch<SetStateAction<boolean>>;
  setDiscardedDraft: Dispatch<SetStateAction<DiscardedMailDraft | null>>;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
    searchQuery?: string,
    flushSync?: boolean,
    extraState?: Record<string, unknown>,
  ) => void;
  threadMessages: InboxThreadMessage[] | undefined;
  showTrashedMessageMarkers?: boolean;
  threadId: string | null;
  focusedThreadMessage: { threadId: string; messageId: string } | null;
  canEditMail: boolean;
  dataSource: string | undefined;
  gmailAccountEmail: string | undefined;
  store: ReturnType<typeof useMailLocalInbox>["store"];
  selectedItem: InboxThreadItem | null;
  threadPresentationTitle: string | undefined;
}) {
  const t = useT();
  // The forwarded header's date must follow the reader's language, not a pinned
  // en-US (sweep SWEEP-SIB-LOCALE-1/2/3).
  const readerLocale = useOptionalLocale()?.locale ?? "en-US";
  const forwardAttachments = useActionMutation<{
    attachments: Parameters<typeof decodeMailAttachments>[0];
  }>("get-gmail-forward-attachments", { skipActionQueryInvalidation: true });
  const pendingReplyRef = useRef<{
    threadId: string;
    messageId: string | undefined;
    body?: string | undefined;
    all: boolean;
    scope: string | null;
  } | null>(null);
  const [pendingReplyTick, setPendingReplyTick] = useState(0);
  const openCompose = useCallback(
    (
      to = "",
      keepThread = false,
      autoFocusRecipient = !keepThread,
      seed?: { subject?: string; body?: string; cc?: string[] },
    ) => {
      if (composeOpen) return;
      pendingReplyRef.current = null;
      if (pendingSend) {
        updateParams({ compose: "1", destination: "mail" });
        return;
      }
      beginRecovery(
        !to &&
          !keepThread &&
          !seed &&
          dataSource !== "sample" &&
          !gmailAccountEmail,
      );
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setFocusReplySubject(false);
      setComposeDraft({
        to,
        subject: seed?.subject ?? "",
        body: seed?.body ?? "",
      });
      setComposeCc(seed?.cc ?? []);
      setComposeBcc([]);
      setLocalDraftId(null);
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      setComposeMode(keepThread ? "reply" : "new");
      setComposeReplyAll(false);
      setFocusedComposerField(null);
      setAutoFocusComposeRecipient(autoFocusRecipient);
      if (autoFocusRecipient && !keepThread) beginComposeTypeahead("to");
      setDiscardedDraft(null);
      setComposeNotice("");
      updateParams(
        {
          compose: "1",
          draftId: null,
          draftMessageId: null,
          selectedDraft: null,
          destination: "mail",
          ...(keepThread ? {} : { thread: null }),
        },
        false,
        undefined,
        !keepThread,
      );
    },
    [
      updateParams,
      beginRecovery,
      pendingSend,
      composeOpen,
      dataSource,
      gmailAccountEmail,
    ],
  );

  const openReadyReply = useCallback(
    (message: InboxThreadMessage, all: boolean, body?: string) => {
      const recipients = replyAllRecipients(
        message,
        replyAccountEmail(dataSource, gmailAccountEmail),
        store?.getIdentityAliases(),
      );
      if (!recipients.to.length) return;
      openCompose(
        recipients.to.join(", "),
        true,
        false,
        body === undefined ? undefined : { body },
      );
      beginComposeTypeahead();
      const threadSubject = threadPresentationTitle ?? selectedItem?.subject;
      const messageSubject = messageComposeSubject(
        message,
        threadSubject ?? "",
      );
      if (
        threadSubject !== undefined &&
        composeSubject(messageSubject, "reply") !==
          composeSubject(threadSubject, "reply")
      )
        setComposeDraft({
          to: recipients.to.join(", "),
          subject: composeSubject(messageSubject, "reply"),
          body: body ?? "",
        });
      if (all) setComposeCc(recipients.cc);
      setComposeReplyAll(all);
      if (threadId)
        setGmailDraftThreading(
          replyThreading(message, threadId, threadMessages),
        );
    },
    [
      gmailAccountEmail,
      store,
      openCompose,
      setComposeCc,
      setComposeDraft,
      threadPresentationTitle,
      selectedItem?.subject,
      threadId,
      threadMessages,
      setGmailDraftThreading,
    ],
  );

  const openReply = useCallback(
    (messageId?: string, options?: { all?: boolean; body?: string }) => {
      if (composeOpen || !canEditMail) return;
      const message = replyAllMessage(
        threadMessages,
        threadId,
        messageId && threadId ? { threadId, messageId } : focusedThreadMessage,
        showTrashedMessageMarkers,
      );
      const all = Boolean(options?.all);
      if (
        !message ||
        !replyMessageReady(
          message,
          dataSource,
          gmailAccountEmail,
          all,
          threadMessages,
        )
      ) {
        if (threadId && !pendingSend) {
          pendingReplyRef.current = {
            threadId,
            messageId,
            body: options?.body,
            all,
            scope: recoveryIdentity,
          };
          beginComposeTypeahead();
          setPendingReplyTick((count) => count + 1);
        }
        return;
      }
      pendingReplyRef.current = null;
      openReadyReply(message, all, options?.body);
    },
    [
      threadMessages,
      threadId,
      focusedThreadMessage,
      showTrashedMessageMarkers,
      canEditMail,
      dataSource,
      gmailAccountEmail,
      composeOpen,
      pendingSend,
      recoveryIdentity,
      openReadyReply,
    ],
  );

  useEffect(() => {
    const request = pendingReplyRef.current;
    if (!request) return;
    if (
      composeOpen ||
      !canEditMail ||
      pendingSend ||
      request.scope !== recoveryIdentity ||
      threadId !== request.threadId
    ) {
      pendingReplyRef.current = null;
      return;
    }
    const targetFocus = request.messageId
      ? { threadId: request.threadId, messageId: request.messageId }
      : focusedThreadMessage;
    const message = replyAllMessage(
      threadMessages,
      threadId,
      targetFocus,
      showTrashedMessageMarkers,
    );
    if (
      !message ||
      !replyMessageReady(
        message,
        dataSource,
        gmailAccountEmail,
        request.all,
        threadMessages,
      )
    )
      return;
    pendingReplyRef.current = null;
    openReadyReply(message, request.all, request.body);
  }, [
    pendingReplyTick,
    composeOpen,
    canEditMail,
    pendingSend,
    recoveryIdentity,
    threadId,
    threadMessages,
    focusedThreadMessage,
    showTrashedMessageMarkers,
    dataSource,
    gmailAccountEmail,
    openReadyReply,
  ]);

  const insertDraftSuggestion = useCallback(
    (suggestion: MailDraftSuggestion) => {
      if (pendingSend || composeOpen) return;
      if (
        !isMailDraftSuggestionInsertable(suggestion, selectedItem?.threadId)
      ) {
        return;
      }
      pendingReplyRef.current = null;
      beginRecovery();
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setComposeDraft({
        to: suggestion.to,
        subject: suggestion.subject,
        body: suggestion.bodyText,
      });
      setComposeCc([]);
      setComposeBcc([]);
      setLocalDraftId(null);
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      setComposeMode("reply");
      setComposeReplyAll(false);
      setFocusedComposerField(null);
      setDiscardedDraft(null);
      setComposeNotice("");
      updateParams({
        compose: "1",
        draftId: null,
        draftMessageId: null,
        selectedDraft: null,
        destination: "mail",
        selected: suggestion.threadId,
        thread: suggestion.threadId,
      });
    },
    [
      selectedItem?.threadId,
      updateParams,
      beginRecovery,
      pendingSend,
      composeOpen,
    ],
  );

  const forwardContextRef = useRef({
    identity: recoveryIdentity,
    threadId,
    composeOpen,
  });
  forwardContextRef.current = {
    identity: recoveryIdentity,
    threadId,
    composeOpen,
  };
  const loadingForwardRef = useRef(false);
  const openForward = useCallback(
    (requested: InboxThreadMessage) => {
      const message = isUnsentMessage(requested)
        ? threadMessages?.filter((entry) => !isUnsentMessage(entry)).at(-1)
        : requested;
      if (
        !message ||
        pendingSend ||
        composeOpen ||
        !canEditMail ||
        loadingForwardRef.current
      )
        return;
      if (
        (dataSource !== "sample" && dataSource !== "gmail") ||
        !threadId ||
        !selectedItem
      ) {
        return;
      }
      pendingReplyRef.current = null;
      const open = (files: File[]) => {
        beginRecovery(true);
        setComposeAttachments(files);
        setPendingRecipients({ to: "", cc: "", bcc: "" });
        const subject = messageComposeSubject(
          message,
          threadPresentationTitle ?? selectedItem.subject,
        );
        const forwardedSubject = composeSubject(subject, "forward");
        const forwardMessage = {
          ...message,
          from: forwardSenderLabel(message.from, message.fromEmail),
        };
        const forwardedBody = forwardMessageText(
          forwardMessage,
          subject,
          readerLocale,
        );
        const bodyHtml = forwardMessageHtml(
          forwardMessage,
          subject,
          readerLocale,
        );
        setComposeDraft({
          to: "",
          subject: forwardedSubject,
          body: forwardedBody,
          ...(bodyHtml ? { bodyHtml } : {}),
        });
        setComposeCc([]);
        setComposeBcc([]);
        setLocalDraftId(null);
        setGmailDraftThreading(null);
        setGmailDraftOriginal(null);
        setGmailDraftOriginalRecipients(null);
        setGmailDraftHasAttachments(false);
        setProviderAttachmentFingerprint(null);
        setProviderMessageId(null);
        setComposeMode("forward");
        setComposeReplyAll(false);
        setFocusedComposerField(null);
        setDiscardedDraft(null);
        setComposeNotice("");
        updateParams({
          compose: "1",
          draftId: null,
          draftMessageId: null,
          selectedDraft: null,
          destination: "mail",
          selected: selectedItem.threadId,
          thread: threadId,
        });
      };
      const count = message.attachments?.length ?? 0;
      if (!count) {
        open([]);
        return;
      }
      if (dataSource !== "gmail" || !gmailAccountEmail || !message.id) {
        setComposeNotice(t("mail.compose.forwardAttachmentsError"));
        return;
      }
      const context = forwardContextRef.current;
      loadingForwardRef.current = true;
      setComposeNotice(t("mail.compose.forwardAttachmentsLoading"));
      void forwardAttachments
        .mutateAsync({
          accountEmail: gmailAccountEmail,
          messageId: message.id,
          threadId,
        })
        .then((result) => {
          const current = forwardContextRef.current;
          if (
            current.identity !== context.identity ||
            current.threadId !== context.threadId ||
            current.composeOpen !== context.composeOpen
          )
            return;
          if (result.attachments.length !== count)
            throw new Error("Incomplete attachment list.");
          open(decodeMailAttachments(result.attachments));
        })
        .catch(() => {
          const current = forwardContextRef.current;
          if (
            current.identity === context.identity &&
            current.threadId === context.threadId &&
            current.composeOpen === context.composeOpen
          )
            setComposeNotice(t("mail.compose.forwardAttachmentsError"));
        })
        .finally(() => {
          loadingForwardRef.current = false;
          const current = forwardContextRef.current;
          if (
            current.identity !== context.identity ||
            current.threadId !== context.threadId ||
            current.composeOpen !== context.composeOpen
          )
            setComposeNotice((notice) =>
              notice === t("mail.compose.forwardAttachmentsLoading")
                ? ""
                : notice,
            );
        });
    },
    [
      dataSource,
      forwardAttachments.mutateAsync,
      gmailAccountEmail,
      selectedItem,
      threadId,
      threadMessages,
      threadPresentationTitle,
      updateParams,
      beginRecovery,
      pendingSend,
      composeOpen,
      canEditMail,
      readerLocale,
      t,
    ],
  );

  return { openCompose, openReply, insertDraftSuggestion, openForward };
}
