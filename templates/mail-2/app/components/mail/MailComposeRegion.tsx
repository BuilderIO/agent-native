import { useT } from "@agent-native/core/client/i18n";
import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type Dispatch,
  type SetStateAction,
} from "react";

import { useMailLab } from "../../hooks/use-mail-lab";
import { FLUSH_COMPOSE_INPUT } from "../../lib/agent-draft-navigation";
import {
  ComposeRecipientLookupContext,
  type ComposeRecipientLookupConfig,
} from "../compose/ComposeRecipientLookup";
import { composeSubject } from "../compose/mail-draft-content";
import { useAccountSignature } from "../compose/use-account-signature";
import { saveDraftReminder } from "../reminders/compose-draft-reminder";
import { useMailSettings } from "../settings/mail-settings-store";
import { InlineSnippetSuggestions } from "../snippets/InlineSnippetSuggestions";
import { useMailSnippetMutations } from "../snippets/use-mail-snippet-mutations";
import type {
  LocalComposeDeferredSelection,
  LocalComposeInlineQuery,
} from "./LocalCompose";
import {
  LocalCompose,
  type LocalComposeField,
  type LocalComposeRecipients,
  type LocalMailDraft,
  type LocalMailSnippet,
} from "./LocalCompose";
import { getReplyThreading } from "./mail-workspace-utils";
import type { InboxThreadItem } from "./types";
import { useDraftSharing } from "./use-draft-sharing";
import { useMailShare } from "./use-mail-share";
import type { MailComposeMode } from "./use-workspace-compose-navigation";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

const ShareConversationDialog = lazy(() =>
  import("./ShareConversationDialog").then(({ ShareConversationDialog }) => ({
    default: ShareConversationDialog,
  })),
);

function reuseUnchangedRecipients(current: string[], next: string[]): string[] {
  return current.length === next.length &&
    current.every((address, index) => address === next[index])
    ? current
    : next;
}

export function MailComposeRegion({
  onClose,
  standalone = false,
  closeRequestRef,
  onHoldDetached,
  composeAttachments,
  setComposeAttachments,
  pendingRecipients,
  setPendingRecipients,
  pendingSend,
  sendProgress,
  sendRetryAllowed,
  onAllowRetry,
  composeReminder,
  setComposeReminder,
  composeScheduledSend,
  onComposeScheduledSendChange,
  ownerEmail,
  gmailAccountEmail,
  fromAliases,
  replyAddresses,
  quotedReplyMessage,
  availabilityCalendar,
  onRequestAvailability,
  onActiveDate,
  bookingPages,
  onSaveBookingPage,
  onMarkBookingPageUsed,
  onCreateBookingLink,
  recipientSuggestions,
  recipientNames,
  recipientLookup = null,
  gmailConnected,
  gmailCanWrite,
  gmailDraftThreading,
  composeDraft,
  composeMode,
  composeInThread,
  focusReplySubject,
  initialReplyExpanded,
  onReplyExpanded,
  selectedItem,
  searchOpen,
  autoFocusComposeRecipient,
  autoFocusInlineBody = true,
  focusComposeBody,
  sampleMode,
  threadId,
  localDraftId,
  onSaveDraftNow,
  openSnippetPicker,
  snippetToInsert,
  snippetSender,
  clearInsertedSnippet,
  onWriteWithAi,
  onComposeRecipientChange,
  setComposeDraft,
  setComposeNotice,
  discardCompose,
  saveLocalDraft,
  autoBccAddresses,
  setFocusedComposerField,
  sendLocal,
  scheduleSend,
  composeNotice,
  isSaving,
  sendInFlight = false,
  composeCc,
  composeFrom = null,
  setComposeFrom,
  composeBcc,
  setComposeCc,
  setComposeBcc,
  onAttachmentsTooLarge,
}: {
  backgroundPaused?: boolean;
  standalone?: boolean;
  onClose: ComponentProps<typeof LocalCompose>["onClose"];
  closeRequestRef?: ComponentProps<typeof LocalCompose>["closeRequestRef"];
  onHoldDetached?: ComponentProps<typeof LocalCompose>["onHoldDetached"];
  composeAttachments: File[];
  setComposeAttachments: (files: File[]) => void | Promise<void>;
  pendingRecipients: { to: string; cc: string; bcc: string };
  setPendingRecipients: Dispatch<
    SetStateAction<{ to: string; cc: string; bcc: string }>
  >;
  pendingSend: boolean;
  sendProgress: "sending" | "retrying" | null;
  sendRetryAllowed: boolean;
  onAllowRetry: () => void;
  composeReminder: Extract<
    LocalComposeDeferredSelection,
    { kind: "remind-me" }
  > | null;
  setComposeReminder: Dispatch<
    SetStateAction<Extract<
      LocalComposeDeferredSelection,
      { kind: "remind-me" }
    > | null>
  >;
  composeScheduledSend?: Date | null;
  onComposeScheduledSendChange?: (scheduledAt: Date | null) => void;
  ownerEmail: string | undefined;
  gmailAccountEmail: string | undefined;
  fromAliases: ComponentProps<typeof LocalCompose>["fromAliases"];
  replyAddresses?: ComponentProps<typeof LocalCompose>["replyAddresses"];
  quotedReplyMessage?: ComponentProps<
    typeof LocalCompose
  >["quotedReplyMessage"];
  recipientSuggestions: ComponentProps<
    typeof LocalCompose
  >["recipientSuggestions"];
  recipientNames?: ComponentProps<typeof LocalCompose>["recipientNames"];
  recipientLookup?: ComposeRecipientLookupConfig | null;
  availabilityCalendar: ComponentProps<
    typeof LocalCompose
  >["availabilityCalendar"];
  onRequestAvailability?: (() => void) | undefined;
  onActiveDate?: ((date: string) => void) | undefined;
  bookingPages?: ComponentProps<typeof LocalCompose>["bookingPages"];
  onSaveBookingPage?: ComponentProps<typeof LocalCompose>["onSaveBookingPage"];
  onMarkBookingPageUsed?: ComponentProps<
    typeof LocalCompose
  >["onMarkBookingPageUsed"];
  onCreateBookingLink?: ComponentProps<
    typeof LocalCompose
  >["onCreateBookingLink"];
  gmailConnected: boolean | undefined;
  gmailCanWrite: boolean | undefined;
  gmailDraftThreading: GmailDraftThreading | null;
  composeDraft: LocalMailDraft;
  composeMode: MailComposeMode;
  composeInThread: boolean;
  focusReplySubject: boolean;
  initialReplyExpanded?: boolean | undefined;
  onReplyExpanded?: (() => void) | undefined;
  selectedItem: InboxThreadItem | null;
  searchOpen: boolean;
  autoFocusComposeRecipient: boolean;
  autoFocusInlineBody?: boolean;
  focusComposeBody?: boolean;
  sampleMode: boolean;
  threadId: string | null;
  localDraftId: string | null;
  onSaveDraftNow?: () => Promise<boolean>;
  dataSource: string | undefined;
  openSnippetPicker: (() => void) | undefined;
  snippetToInsert: LocalMailSnippet | null;
  snippetSender: { name: string; email: string };
  clearInsertedSnippet: (id: string) => void;
  onWriteWithAi?: (() => void) | undefined;
  onComposeRecipientChange?: (recipient: string) => void;
  setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
  setComposeNotice: Dispatch<SetStateAction<string>>;
  discardCompose: () => Promise<void>;
  saveLocalDraft: (
    draft: LocalMailDraft,
    recipients?: LocalComposeRecipients,
    attachments?: File[],
  ) => Promise<boolean>;
  autoBccAddresses: readonly string[];
  setFocusedComposerField: (field: LocalComposeField | null) => void;
  sendLocal: (
    draft: LocalMailDraft,
    recipients: LocalComposeRecipients,
    markDone?: boolean,
    attachments?: File[],
  ) => void;
  scheduleSend?: (
    draft: LocalMailDraft,
    recipients: LocalComposeRecipients,
    scheduledAt: Date,
  ) => void;
  composeNotice: string;
  isSaving: boolean;
  sendInFlight?: boolean | undefined;
  composeCc: string[];
  composeFrom?: string | null | undefined;
  setComposeFrom?: ((email: string | null) => void) | undefined;
  composeBcc: string[];
  setComposeCc: Dispatch<SetStateAction<string[]>>;
  setComposeBcc: Dispatch<SetStateAction<string[]>>;
  onAttachmentsTooLarge: () => void;
}) {
  const snippetsLab = useMailLab("snippets");
  const t = useT();
  const [localDraft, setLocalDraft] = useState(composeDraft);
  const localDraftRef = useRef(localDraft);
  const syncedDraftRef = useRef(composeDraft);
  const [localPendingRecipients, setLocalPendingRecipients] =
    useState(pendingRecipients);
  const localPendingRecipientsRef = useRef(localPendingRecipients);
  const syncedPendingRecipientsRef = useRef(pendingRecipients);
  const cancelDraftSyncRef = useRef<(() => void) | null>(null);
  const outgoingCc = useRef(composeCc);
  const outgoingBcc = useRef(composeBcc);
  const incomingCc = useRef(composeCc);
  const incomingBcc = useRef(composeBcc);
  if (incomingCc.current !== composeCc) {
    incomingCc.current = composeCc;
    outgoingCc.current = composeCc;
  }
  if (incomingBcc.current !== composeBcc) {
    incomingBcc.current = composeBcc;
    outgoingBcc.current = composeBcc;
  }
  localDraftRef.current = localDraft;
  localPendingRecipientsRef.current = localPendingRecipients;
  useEffect(() => {
    if (syncedDraftRef.current === composeDraft) return;
    syncedDraftRef.current = composeDraft;
    localDraftRef.current = composeDraft;
    setLocalDraft(composeDraft);
  }, [composeDraft]);
  useEffect(() => {
    if (syncedPendingRecipientsRef.current === pendingRecipients) return;
    syncedPendingRecipientsRef.current = pendingRecipients;
    localPendingRecipientsRef.current = pendingRecipients;
    setLocalPendingRecipients(pendingRecipients);
  }, [pendingRecipients]);
  const flushDraft = useCallback(
    (draft = localDraftRef.current) => {
      cancelDraftSyncRef.current?.();
      cancelDraftSyncRef.current = null;
      // A parent update can arrive after the next keystroke. Ignore the
      // editor's own values, but accept a draft normalized by Close or Send.
      syncedDraftRef.current = localDraftRef.current;
      syncedPendingRecipientsRef.current = localPendingRecipientsRef.current;
      localDraftRef.current = draft;
      setPendingRecipients(localPendingRecipientsRef.current);
      setComposeDraft(draft);
      setComposeNotice("");
    },
    [setComposeDraft, setComposeNotice, setPendingRecipients],
  );
  const scheduleDraftSync = useCallback(() => {
    cancelDraftSyncRef.current?.();
    let cancelAfterPaint: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      cancelAfterPaint = scheduleAfterPaint(() => flushDraft());
    }, 180);
    cancelDraftSyncRef.current = () => {
      window.clearTimeout(timer);
      cancelAfterPaint?.();
    };
  }, [flushDraft]);
  const changePendingRecipient = useCallback(
    (field: "to" | "cc" | "bcc", value: string) => {
      const next = { ...localPendingRecipientsRef.current, [field]: value };
      localPendingRecipientsRef.current = next;
      setLocalPendingRecipients(next);
      scheduleDraftSync();
    },
    [scheduleDraftSync],
  );
  const changeDraft = useCallback(
    (draft: LocalMailDraft) => {
      if (draft.to !== localDraftRef.current.to) {
        onComposeRecipientChange?.(draft.to);
      }
      localDraftRef.current = draft;
      setLocalDraft(draft);
      scheduleDraftSync();
    },
    [onComposeRecipientChange, scheduleDraftSync],
  );
  useEffect(() => () => cancelDraftSyncRef.current?.(), []);
  useEffect(() => {
    const onFlush = () => {
      if (cancelDraftSyncRef.current) flushDraft();
    };
    window.addEventListener(FLUSH_COMPOSE_INPUT, onFlush);
    return () => window.removeEventListener(FLUSH_COMPOSE_INPUT, onFlush);
  }, [flushDraft]);
  useEffect(() => {
    const onFocusOut = (event: FocusEvent) => {
      if (!cancelDraftSyncRef.current) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(".mail-compose-overlay") &&
        !(
          event.relatedTarget instanceof Node &&
          target.closest(".mail-compose-overlay")?.contains(event.relatedTarget)
        )
      ) {
        flushDraft();
      }
    };
    document.addEventListener("focusout", onFocusOut, true);
    return () => document.removeEventListener("focusout", onFocusOut, true);
  }, [flushDraft]);
  const { recordSnippetUse } = useMailSnippetMutations();
  // A `;name` token open in the body, and the snippet picked from its list. The
  // pick goes through LocalCompose's snippetToInsert path, which swaps the
  // token for the body.
  const [inlineQuery, setInlineQuery] =
    useState<LocalComposeInlineQuery | null>(null);
  const [pickedSnippet, setPickedSnippet] = useState<LocalMailSnippet | null>(
    null,
  );
  const pickInlineSnippet = useCallback(
    (snippet: LocalMailSnippet) =>
      setPickedSnippet({
        ...snippet,
        id: `inline-${snippet.id}-${Date.now()}`,
        sourceSnippetId: snippet.id,
      }),
    [],
  );
  // A reply draft in a real conversation can be link-shared with it. The draft
  // needs a saved id, and the shared text is what is in the composer now.
  // Opened from Drafts there is no thread in the route; the draft's own
  // threading names it.
  const shareThreadId = threadId ?? gmailDraftThreading?.threadId ?? null;
  const draftShareable = Boolean(
    !sampleMode &&
    gmailConnected &&
    gmailAccountEmail &&
    (localDraftId || (gmailCanWrite && onSaveDraftNow)),
  );
  // A draft typed a moment ago has no provider id until its autosave lands;
  // the shortcut saves it now and opens the sheet once the id arrives.
  const [shareRequested, setShareRequested] = useState(false);
  useEffect(() => {
    if (!shareRequested || !localDraftId) return;
    setShareRequested(false);
    setShareDialogOpen(true);
  }, [shareRequested, localDraftId]);
  const draftShare = useMailShare({
    kind: "draft",
    accountEmail: gmailAccountEmail,
    threadId: shareThreadId,
    draft: localDraftId
      ? {
          draftId: localDraftId,
          subject: composeDraft.subject,
          to: composeDraft.to,
          body: composeDraft.body,
        }
      : null,
    enabled: draftShareable && Boolean(localDraftId),
  });
  const sharingDraftId =
    sampleMode && localDraftId
      ? localDraftId.startsWith("sample-draft-")
        ? localDraftId
        : `sample-draft-${localDraftId}`
      : localDraftId;
  const draftSharing = useDraftSharing({
    draftId: sharingDraftId,
    enabled: sampleMode && Boolean(sharingDraftId),
  });
  const readOnlySharedDraft =
    !draftSharing.isResolved || draftSharing.status === "team-shared";
  const sharedByName =
    draftSharing.sharing?.name?.trim() || draftSharing.sharing?.by.trim() || "";
  const readOnlyLabel = readOnlySharedDraft
    ? sharedByName
      ? t("mail.compose.sharedBy", { name: sharedByName })
      : t("mail.compose.sharedDraft")
    : undefined;
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const { signatureText } = useMailSettings();
  const accountSignature = useAccountSignature(
    gmailAccountEmail ?? "",
    signatureText,
    { sampleMode, immediate: true },
  );
  const openedSavedDraftRef = useRef(Boolean(localDraftId));
  // A composer opened in its own window (?popout=1, from Pop Out Compose) is the
  // whole page, so it takes the pop-out frame.
  const popout =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("popout") === "1";
  const embedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("embedded") === "1";
  const autoFocusRecipient =
    popout && composeMode === "new" && !localDraftId
      ? true
      : autoFocusComposeRecipient;
  return (
    <ComposeRecipientLookupContext.Provider value={recipientLookup}>
      <LocalCompose
        draft={localDraft}
        readOnly={readOnlySharedDraft}
        readOnlyLabel={readOnlyLabel}
        windowMode={
          standalone || popout || embedded
            ? "pop-out"
            : composeInThread
              ? "inline"
              : "pane"
        }
        showSubject={composeMode !== "reply"}
        composeKind={
          composeMode === "reply"
            ? "reply"
            : composeMode === "forward"
              ? "forward"
              : "new"
        }
        expandRecipientsOnOpen={composeMode === "forward"}
        initialFocusSubject={focusReplySubject}
        initialReplyExpanded={initialReplyExpanded}
        onReplyExpanded={onReplyExpanded}
        replySubject={
          selectedItem ? composeSubject(selectedItem.subject, "reply") : ""
        }
        showTitle={false}
        searchSurface={searchOpen}
        undoSend={sampleMode}
        reminder={composeReminder}
        scheduledSendAt={composeScheduledSend}
        onScheduledSendChange={onComposeScheduledSendChange}
        fromAliases={fromAliases}
        replyAddresses={replyAddresses}
        quotedReplyMessage={quotedReplyMessage}
        availabilityCalendar={availabilityCalendar}
        onRequestAvailability={onRequestAvailability}
        onActiveDate={onActiveDate}
        bookingPages={bookingPages}
        onSaveBookingPage={onSaveBookingPage}
        onMarkBookingPageUsed={onMarkBookingPageUsed}
        onCreateBookingLink={onCreateBookingLink}
        recipientSuggestions={recipientSuggestions}
        recipientNames={recipientNames}
        accountEmail={gmailAccountEmail ?? snippetSender.email}
        accountSignature={accountSignature}
        skipSignature={openedSavedDraftRef.current}
        autoFocusRecipient={autoFocusRecipient}
        autoFocusInlineBody={autoFocusInlineBody}
        initialFocusBody={focusComposeBody}
        showSampleSuggestions={sampleMode}
        recipientHistoryKey={`${composeMode}:${threadId ?? "new"}:${localDraftId ?? "unsaved"}`}
        onOpenSnippetPicker={openSnippetPicker}
        snippetToInsert={pickedSnippet ?? snippetToInsert}
        onInlineSnippetLookup={setInlineQuery}
        snippetSender={snippetSender}
        onSnippetInserted={(id) => {
          const usedSnippetId =
            pickedSnippet?.id === id ? pickedSnippet.sourceSnippetId : id;
          if (usedSnippetId)
            void recordSnippetUse(usedSnippetId).catch(() => {});
          if (pickedSnippet?.id === id) setPickedSnippet(null);
          else clearInsertedSnippet(id);
        }}
        onWriteWithAi={onWriteWithAi}
        onDraftChange={changeDraft}
        onDiscard={discardCompose}
        onSaveDraft={saveLocalDraft}
        onClose={(...args) => {
          flushDraft(args[0]);
          if (args[3]) {
            localPendingRecipientsRef.current = args[3];
            setPendingRecipients(args[3]);
          }
          onClose?.(...args);
        }}
        closeRequestRef={closeRequestRef}
        onHoldDetached={onHoldDetached}
        onSelectDeferredAction={
          sampleMode && selectedItem
            ? (_draft, selection) => {
                if (selection.kind === "send-later") {
                  setComposeNotice(t("mail.compose.simulatedSendNotice"));
                  return;
                }
                if (selection.kind === "remind-me") {
                  setComposeNotice("");
                  setComposeReminder(selection);
                }
              }
            : gmailConnected &&
                gmailCanWrite &&
                (composeMode !== "reply" ||
                  gmailDraftThreading ||
                  getReplyThreading(selectedItem, threadId))
              ? (draft, selection) => {
                  if (selection.kind === "send-later") {
                    scheduleSend?.(
                      draft,
                      selection.recipients,
                      selection.scheduledAt,
                    );
                    return;
                  }
                  if (selection.kind !== "remind-me") return;
                  if (
                    localDraftId &&
                    ownerEmail &&
                    gmailAccountEmail &&
                    !saveDraftReminder(
                      ownerEmail,
                      gmailAccountEmail,
                      localDraftId,
                      selection,
                    )
                  ) {
                    setComposeNotice(
                      `${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
                    );
                    return;
                  }
                  setComposeNotice("");
                  setComposeReminder(selection);
                }
              : undefined
        }
        onClearDeferredReminder={
          composeReminder
            ? () => {
                if (
                  localDraftId &&
                  ownerEmail &&
                  gmailAccountEmail &&
                  !saveDraftReminder(
                    ownerEmail,
                    gmailAccountEmail,
                    localDraftId,
                    null,
                  )
                ) {
                  setComposeNotice(
                    `${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
                  );
                  return;
                }
                setComposeNotice("");
                setComposeReminder(null);
              }
            : undefined
        }
        onFocusedFieldChange={setFocusedComposerField}
        onSendLocal={(draft, recipients, attachments) => {
          flushDraft(draft);
          sendLocal(draft, recipients, false, attachments);
        }}
        onSendAndMarkDoneLocal={(draft, recipients, attachments) => {
          flushDraft(draft);
          sendLocal(draft, recipients, true, attachments);
        }}
        // The footer's reminder control already names the chosen time (the
        // source's single `Remind: <date>` label); the notice carries only a real
        // compose error, so a set reminder is not printed a second time.
        notice={composeNotice}
        isSaving={isSaving}
        sendInFlight={sendInFlight}
        initialCc={composeCc}
        initialFrom={composeFrom}
        onFromChange={setComposeFrom}
        initialBcc={composeBcc}
        initialAttachments={composeAttachments}
        onAttachmentsChange={setComposeAttachments}
        onAttachmentsTooLarge={onAttachmentsTooLarge}
        shareDraft={
          draftShareable
            ? {
                shared: draftShare.state.status === "shared",
                onOpen: () => {
                  if (localDraftId) {
                    setShareDialogOpen(true);
                    return;
                  }
                  setShareRequested(true);
                  void onSaveDraftNow?.().then((saved) => {
                    if (!saved) setShareRequested(false);
                  });
                },
              }
            : undefined
        }
        pendingRecipients={localPendingRecipients}
        onPendingRecipientChange={changePendingRecipient}
        sendBlocked={pendingSend}
        sendProgress={sendProgress}
        retryDisabled={!sendRetryAllowed}
        onAllowRetry={onAllowRetry}
        preserveExistingDraftRecipients={Boolean(localDraftId)}
        onRecipientFieldsChange={(recipients) => {
          const cc = reuseUnchangedRecipients(
            outgoingCc.current,
            recipients.cc,
          );
          const bcc = reuseUnchangedRecipients(
            outgoingBcc.current,
            recipients.bcc,
          );
          if (cc !== outgoingCc.current) {
            outgoingCc.current = cc;
            setComposeCc(cc);
          }
          if (bcc !== outgoingBcc.current) {
            outgoingBcc.current = bcc;
            setComposeBcc(bcc);
          }
        }}
      />
      {draftShareable && localDraftId && shareDialogOpen ? (
        <Suspense fallback={null}>
          <ShareConversationDialog
            open={shareDialogOpen}
            onOpenChange={setShareDialogOpen}
            kind="draft"
            standaloneDraft={!shareThreadId}
            state={draftShare.state}
            busy={draftShare.busy}
            onShare={draftShare.share}
            onStop={draftShare.stop}
            onRetry={draftShare.refresh}
          />
        </Suspense>
      ) : null}
      {inlineQuery && snippetsLab ? (
        <InlineSnippetSuggestions
          query={inlineQuery.query}
          onPick={pickInlineSnippet}
        />
      ) : null}
    </ComposeRecipientLookupContext.Provider>
  );
}
