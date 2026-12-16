import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useQueryClient, type QueryFilters } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";

import type {
  getGmailDraft,
  listGmailDrafts,
} from "../../../server/lib/gmail-draft-list";
import type {
  EnqueueGmailOutboxResult,
  FlushGmailOutboxResult,
} from "../../../server/lib/gmail-outbox";
import {
  attachmentKey,
  isSameAddressedMail,
  isSentComposeRequest,
  sameSentMail,
  type AgentSend,
} from "../../../shared/agent-sent-reply";
import type { AvailabilitySlot } from "../../../shared/booking-pages";
import {
  GmailSendMessageSchema,
  type GmailOutboxStatus,
} from "../../../shared/gmail-outbox";
import {
  isDefaultInboxSplitId,
  type InboxThreadsResult,
} from "../../../shared/inbox-threads";
import type { MailSyncThreadResult } from "../../../shared/mail-local-types";
import type { InboxThreadDetailResult } from "../../../shared/thread-detail";
import type { InboxThreadMessage } from "../../../shared/thread-detail";
import type { useAgentComposeWrite } from "../../hooks/use-agent-compose-write";
import type { useAgentSends } from "../../hooks/use-agent-sends";
import { useComposeSenderAliases } from "../../hooks/use-compose-sender-aliases";
import { type PendingMailSend } from "../../hooks/use-mail-compose-drafts";
import { captureDraftList } from "../../hooks/use-mail-draft-session";
import { useMailOutbox } from "../../hooks/use-mail-outbox";
import {
  AGENT_DRAFT_DISCARD,
  AGENT_DRAFT_NAVIGATION,
  AGENT_DRAFT_MATCH,
  FLUSH_COMPOSE_INPUT,
  type AgentDraftDiscard,
  type AgentDraftNavigation,
} from "../../lib/agent-draft-navigation";
import { restoreComposeDraft } from "../../lib/compose-draft-body";
import {
  outgoingComposeBody,
  remoteComposeDraft,
  sameComposeBody,
} from "../../lib/compose-draft-body";
import {
  createDraftReplayingOnce,
  resolveDraftSaveTarget,
  DraftGoneDuringAutosave,
  recreateDraftCheckpointed,
  updateDraftRecreatingWhenGone,
  type PendingDraftCreate,
} from "../../lib/draft-create-reconcile";
import {
  nextSendMutationId,
  releasedSendFor,
  shouldReleaseUnrecordedSend,
  statusReadFailureAllowsRetry,
} from "../../lib/held-send-release";
import {
  actionErrorCode,
  actionErrorMessage,
  callAction,
  callInteractiveMailAction,
  invalidateForegroundActionQueries,
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import {
  clearMailComposeRequest,
  peekMailComposeRequest,
} from "../../lib/mail-compose-request";
import { replyQuoteMessage, withReplyQuote } from "../../lib/reply-quote";
import { isMailDraftWriteRead } from "../../lib/sync-invalidation";
import { isViewerQueryKeyScopeReady } from "../../lib/viewer-query-scope";
import {
  decodeMailAttachments,
  encodeMailAttachments,
} from "../compose/attachment-encoding";
import { replyAddresseesFor } from "../compose/compose-reply-from";
import {
  isDiscardableCompose,
  replyFallbackSubject,
} from "../compose/mail-draft-content";
import { deriveRecipientSuggestions } from "../compose/recipient-suggestions";
import {
  createUndoSendDeadline,
  UndoSendNotice,
} from "../compose/UndoSendNotice";
import {
  loadDraftReminder,
  saveDraftReminder,
} from "../reminders/compose-draft-reminder";
import { useMailSettings } from "../settings/mail-settings-store";
import {
  deferAfterAutosave,
  discardGate,
  sendGate,
} from "./after-autosave-gate";
import { AgentDraftRefreshCoordinator } from "./agent-draft-refresh-coordinator";
import { sameAgentDraftSnapshot } from "./agent-draft-snapshot";
import {
  acknowledgedProviderSnapshot,
  copyAgentDraftSnapshot,
  type AgentDraftSnapshot,
} from "./agent-draft-snapshot";
import { useArchiveUndoStore } from "./archive-undo-store";
import { withoutAutomaticBcc } from "./auto-bcc";
import {
  closeComposeThenSave,
  saveThenCloseCompose,
  settleComposeClose,
  shouldApplyComposeSaveToComposer,
} from "./compose-close-order";
import {
  loadDraftSendLater,
  saveDraftSendLater,
} from "./compose-draft-send-later";
import { withPendingRecipient } from "./compose-recipient-pending";
import { composeRecoveryCheckpoint } from "./compose-recovery-checkpoint";
import { composeContentReady } from "./compose-render-gate";
import {
  clearDetachedSendHandoff,
  detachedSendPollDelayMs,
  flushDetachedSendOnPageHide,
  handoffToPendingSend,
  isDetachedSendHandoffExpired,
  readDetachedSendHandoff,
  type DetachedSendFlushEntry,
} from "./detached-send-handoff";
import { readDraftDeferred } from "./draft-deferred-client";
import {
  draftBlockedNoticeKey,
  draftPreservationBlocked,
} from "./draft-preservation-guard";
import {
  mergeConcurrentComposeBody,
  saveWithFenceRecovery,
  type KnownDraftContent,
} from "./draft-save-fence";
import { isTransientRefreshError } from "./inbox-refresh-error";
import type { PendingSentRow } from "./InboxList";
import type {
  LocalCompose,
  LocalComposeField,
  LocalMailDraft,
} from "./LocalCompose";
import { runReservedProviderWrite } from "./mail-signout";
import {
  GMAIL_FOLDER_SEARCH,
  parseWorkspaceRoute,
} from "./mail-workspace-route";
import {
  getReplyThreading,
  parseRecipients,
  type ReplyBinding,
} from "./mail-workspace-utils";
import {
  MailComposeRecoveryPlaceholder,
  showsComposeRecoveryPlaceholder,
} from "./MailComposeRecoveryPlaceholder";
import type { MailComposeRegion } from "./MailComposeRegion";
import { MailSendStatusNotice } from "./MailSendStatusNotice";
import { participantNames } from "./message-participants";
import {
  discardProviderDraft,
  discardedProviderRecoveryRecords,
  draftWriteAffectsComposer,
  shouldFinalizeCloseComposer,
} from "./provider-draft-discard";
import { takeProviderDraftRecovery } from "./provider-draft-recovery";
import {
  captureReplyBaseline,
  consumeReplyRefreshFailure,
  createReplyRefreshSequencer,
  refreshThreadAfterReply,
  replyVerificationForAttempt,
  shouldRetryReplyRefresh,
  verifyReplyForThread,
  type ReplyRefreshOwner,
  type ReplyVerification,
} from "./reply-refresh";
import { scheduledSendNotice } from "./scheduled-send-notice";
import {
  settleSendDraftIdentity,
  type SendDraftIdentity,
} from "./send-draft-identity";
import {
  attachmentsTooLargeAlert,
  foregroundSendFailureDisposition,
  offlineUnknownSendAction,
  sendRequestOutcomeUnknown,
} from "./send-failure-alert";
import { sendThreadToMarkDone } from "./send-mark-done";
import { finishSimulatedSend } from "./simulated-send";
import type { InboxThreadItem } from "./types";
import { useBookingPages } from "./use-booking-pages";
import { useForeignDraftVersionGuard } from "./use-foreign-draft-version-guard";
import { useMailComposeRecoveryController } from "./use-mail-compose-recovery-controller";
import { useMailComposeState } from "./use-mail-compose-state";
import { useMissingDraftGuard } from "./use-missing-draft-guard";
import { useOptimisticSend } from "./use-optimistic-send";
import {
  useProviderDraftAutosave,
  type ProviderDraftSaveResult,
} from "./use-provider-draft-autosave";
import { type DiscardedMailDraft } from "./use-workspace-compose-navigation";
import { useWorkspaceComposerSync } from "./use-workspace-composer-sync";
import { useWorkspaceDraftQueries } from "./use-workspace-draft-queries";
import { useWorkspaceInboxQueries } from "./use-workspace-inbox-queries";
import { useWorkspaceNavigation } from "./use-workspace-navigation";
import { useWorkspaceThreadQueries } from "./use-workspace-thread-queries";
import { useWorkspaceTriage } from "./use-workspace-triage";
import { WaitingSendNotice } from "./WaitingSendNotice";
import { sentNoticeKey, withUnresolvedScheduleId } from "./workspace-send";

export type GmailDraftDetail = Awaited<ReturnType<typeof getGmailDraft>>;
type GmailDraftsResult = Awaited<ReturnType<typeof listGmailDrafts>>;

export type DiscardedDraftBatchItem = {
  accountEmail: string;
  detail: GmailDraftDetail;
};

export function isGmailDraftDetail(value: unknown): value is GmailDraftDetail {
  if (typeof value !== "object" || value === null) return false;
  return (
    "draftId" in value &&
    typeof value.draftId === "string" &&
    "messageId" in value &&
    typeof value.messageId === "string" &&
    "to" in value &&
    Array.isArray(value.to) &&
    "subject" in value &&
    typeof value.subject === "string" &&
    "bodyText" in value &&
    typeof value.bodyText === "string"
  );
}

export function isInboxThreadDetail(
  value: unknown,
): value is InboxThreadDetailResult {
  if (typeof value !== "object" || value === null) return false;
  return (
    "threadId" in value &&
    typeof value.threadId === "string" &&
    "messages" in value &&
    Array.isArray(value.messages)
  );
}

export type GmailDraftMutationResult =
  | { deleted: true }
  | {
      draft: {
        id: string;
        messageId?: string;
        attachmentFingerprint?: string;
        threadId?: string;
      };
    };

type SendGmailMessageResult = Omit<EnqueueGmailOutboxResult, "status"> & {
  status: GmailOutboxStatus | "not_found";
  result: FlushGmailOutboxResult["results"][number] | undefined;
  sentThread?: MailSyncThreadResult;
  reminderStatus?:
    | "scheduled"
    | "cancelled"
    | "completed"
    | "queued"
    | "processing"
    | "awaiting_send"
    | "failed";
};

const composeContentKey = (value: AgentDraftSnapshot) =>
  JSON.stringify([
    value.draft.to,
    value.draft.subject,
    value.draft.body,
    value.cc,
    value.bcc,
    value.attachments.map((file) => attachmentKey(file.name, file.size)),
    value.pendingRecipients,
  ]);

export function useComposeDraftMutation() {
  const queryClient = useQueryClient();
  return useActionMutation<GmailDraftMutationResult>("manage-gmail-draft", {
    skipActionQueryInvalidation: true,
    onSuccess: () => {
      void invalidateForegroundActionQueries(
        queryClient,
        { predicate: (query) => isMailDraftWriteRead(query.queryKey) },
        true,
      );
    },
  });
}

type MailComposeControllerInput = {
  agentSends?: ReturnType<typeof useAgentSends>;
  agentWrite?: ReturnType<typeof useAgentComposeWrite>;
  state: ReturnType<typeof useMailComposeState>;
  onWriteWithAi?: () => void;
  onActiveDate?: ((date: string) => void) | undefined;
  onFocusedComposerFieldChange?: (field: LocalComposeField | null) => void;
  recoveryController: ReturnType<typeof useMailComposeRecoveryController>;
  optimisticSend: ReturnType<typeof useOptimisticSend>;
  composeOpen: ReturnType<typeof parseWorkspaceRoute>["composeOpen"];
  gmailAccountEmail: string | undefined;
  gmailConnected: boolean;
  gmailCanWrite: boolean;
  sampleMode: ReturnType<typeof parseWorkspaceRoute>["sampleMode"];
  session: ReturnType<typeof useSession>["session"];
  data: Pick<InboxThreadsResult, "source" | "items"> | undefined;
  viewerQueryKeyScope: string[];
  threadId: ReturnType<typeof parseWorkspaceRoute>["threadId"];
  t: ReturnType<typeof useT>;
  replyBindingRef: RefObject<ReplyBinding | null>;
  selectedItem: InboxThreadItem | null;
  signOutBusy: () => boolean;
  gmailDraftMutation: ReturnType<typeof useComposeDraftMutation>;
  gmailDraftQuery: Pick<
    ReturnType<typeof useWorkspaceDraftQueries>["gmailDraftQuery"],
    "data" | "error"
  >;
  setGmailActionError: Dispatch<SetStateAction<string>>;
  queryClient: ReturnType<typeof useQueryClient>;
  reportGmailActionError: (error: unknown) => void;
  automaticSignature: string;
  destination: ReturnType<typeof parseWorkspaceRoute>["destination"];
  openedDraftId: ReturnType<typeof parseWorkspaceRoute>["openedDraftId"];
  updateParams: ReturnType<typeof useWorkspaceNavigation>["updateParams"];
  folderId: ReturnType<typeof parseWorkspaceRoute>["folderId"];
  folderLabelId: ReturnType<typeof parseWorkspaceRoute>["folderLabelId"];
  splitId: ReturnType<typeof parseWorkspaceRoute>["splitId"];
  searchOpen: ReturnType<typeof parseWorkspaceRoute>["searchOpen"];
  effectiveQueryText: string;
  clearDiscardedDraftBatch: () => void;
  searchParams: URLSearchParams;
  discardedDraftBatch: readonly DiscardedDraftBatchItem[];
  undoDiscardedDraftBatch: () => void;
  localInbox?: Pick<
    ReturnType<typeof useWorkspaceInboxQueries>["localInbox"],
    "store" | "refetch"
  >;
  setPendingSentRows?: Dispatch<
    SetStateAction<
      Array<PendingSentRow & { scope: string; mutationId: string | null }>
    >
  >;
  localFirstEnabled?: boolean;
  mailOutbox?: Pick<
    ReturnType<typeof useMailOutbox>,
    "status" | "enqueue" | "flushPending" | "flushServerOutbox"
  >;
  gmailThreadQuery: Pick<
    ReturnType<typeof useWorkspaceThreadQueries>["gmailThreadQuery"],
    "refetch"
  >;
  undoScope: string;
  sessionStatus: ReturnType<typeof useSession>["status"];
  foregroundSendOnly: boolean;
  isChangingAccount: boolean;
  updateThreadTriage: ReturnType<
    typeof useWorkspaceTriage
  >["updateThreadTriage"];
  setArchiveUndo: ReturnType<typeof useArchiveUndoStore>["setOffer"];
  setArchiveUndoError: ReturnType<typeof useArchiveUndoStore>["setError"];
  leaveOpenThread: ReturnType<typeof useWorkspaceTriage>["leaveOpenThread"];
  setFocusedThreadMessage: Dispatch<
    SetStateAction<{ threadId: string; messageId: string } | null>
  >;
  threadMessages: InboxThreadMessage[] | undefined;
  locale: ReturnType<typeof useLocale>["locale"];
  replyQuoteTimeZone: string | undefined;
  readyGmailDetail: ReturnType<
    typeof useWorkspaceThreadQueries
  >["readyGmailDetail"];
  online: boolean;
  changingAccountRef: RefObject<boolean>;
  autoBccAddresses: ReturnType<typeof useMailSettings>["autoBccAddresses"];
  bookingPages: ReturnType<typeof useBookingPages>["bookingPages"];
  saveBookingPage: ReturnType<typeof useBookingPages>["saveBookingPage"];
  markBookingPageUsed: ReturnType<
    typeof useBookingPages
  >["markBookingPageUsed"];
  createBookingLink: (
    slots: AvailabilitySlot[],
  ) => ReturnType<ReturnType<typeof useBookingPages>["createOneTimeLink"]>;
  openSnippetPicker?: () => void;
  standalone?: boolean;
  ComposeRegion: ComponentType<ComponentProps<typeof MailComposeRegion>>;
  clearInsertedSnippet: (snippetId: string) => void;
};

type WaitingSend = {
  mutationId: string;
  scope: string | null;
  resume: () => void;
  undo: () => void;
};

// Gmail fingerprints the attachment list even when it is empty.
const EMPTY_ATTACHMENT_FINGERPRINT =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export function useMailComposeController({
  state,
  agentSends,
  agentWrite,
  onWriteWithAi,
  onActiveDate,
  onFocusedComposerFieldChange,
  recoveryController,
  optimisticSend,
  composeOpen,
  gmailAccountEmail,
  gmailConnected,
  gmailCanWrite,
  sampleMode,
  session,
  data,
  viewerQueryKeyScope,
  threadId,
  t,
  replyBindingRef,
  selectedItem,
  signOutBusy,
  gmailDraftMutation,
  gmailDraftQuery,
  setGmailActionError,
  queryClient,
  reportGmailActionError,
  automaticSignature,
  destination,
  openedDraftId,
  updateParams,
  folderId,
  folderLabelId,
  splitId,
  searchOpen,
  effectiveQueryText,
  clearDiscardedDraftBatch,
  searchParams,
  discardedDraftBatch,
  undoDiscardedDraftBatch,
  localInbox,
  setPendingSentRows,
  localFirstEnabled = false,
  mailOutbox,
  gmailThreadQuery,
  undoScope,
  sessionStatus,
  foregroundSendOnly,
  isChangingAccount,
  updateThreadTriage,
  setArchiveUndo,
  setArchiveUndoError,
  leaveOpenThread,
  setFocusedThreadMessage,
  threadMessages,
  locale,
  replyQuoteTimeZone,
  readyGmailDetail,
  online,
  changingAccountRef,
  autoBccAddresses,
  bookingPages,
  saveBookingPage,
  markBookingPageUsed,
  createBookingLink,
  openSnippetPicker,
  standalone = false,
  ComposeRegion,
  clearInsertedSnippet,
}: MailComposeControllerInput) {
  const captureDrafts = useCallback(
    () =>
      sampleMode
        ? undefined
        : captureDraftList(
            queryClient,
            gmailAccountEmail,
            viewerQueryKeyScope,
            destination,
          ),
    [
      sampleMode,
      queryClient,
      gmailAccountEmail,
      viewerQueryKeyScope,
      destination,
    ],
  );
  const {
    activeSendFailure,
    setFocusedComposerField: setStandaloneFocusedComposerField,
    setAutoFocusComposeRecipient,
    setFocusComposeBody,
    pendingRecipients,
    setComposeReminder,
    setComposeScheduledSend,
    restoredComposeReminderRef,
    composeMode,
    localDraftId,
    skipDraftReminderLoadRef,
    composeScheduledSend,
    setComposeDeferredReady,
    composeDeferredReady,
    composeReminder,
    closingComposeSessionRef,
    draftRefreshLockRef,
    savingGmailDraftRef,
    sendingGmailRef,
    composeCc,
    composeBcc,
    setComposeNotice,
    draftIdentityRef,
    gmailDraftOriginalRecipients,
    providerMessageId,
    gmailDraftOriginal,
    providerAttachmentFingerprint,
    gmailDraftHasAttachments,
    gmailDraftThreading,
    autosavingRef,
    setIsAutosavingComposeDraft,
    setIsSavingComposeDraft,
    pendingCreateRef,
    setLocalDraftId,
    setProviderMessageId,
    setProviderAttachmentFingerprint,
    savedDraftLogRef,
    setComposeDraft,
    autoCreatedDraftIdRef,
    acknowledgedDraftRef,
    setGmailDraftOriginal,
    setGmailDraftOriginalRecipients,
    setAutosaveSettled,
    pendingSend,
    composeAttachments,
    composeDraft,
    draftRefreshRevision,
    hydratedDraftIdRef,
    setComposeCc,
    setComposeBcc,
    setComposeAttachments,
    setPendingRecipients,
    setComposeMode,
    setGmailDraftThreading,
    setGmailDraftHasAttachments,
    draftRefreshReleasePendingRef,
    setDraftRefreshRevision,
    pendingDiscardRef,
    afterAutosaveRef,
    composeReplyAll,
    setDiscardedDraft,
    setComposeReplyAll,
    isAutosavingComposeDraft,
    discardedDraft,
    pendingSends,
    setPendingSends,
    addPendingSend,
    isSendingGmail,
    setSendProgress,
    setSendRetryAllowed,
    setIsCheckingSend,
    liveProviderWritesRef,
    showSendFailure,
    statusReadFailuresRef,
    sendRequestRejectedRef,
    releasedSendsRef,
    activeSendsRef,
    composerSendRef,
    unsavedRestoreRef,
    setActiveSendFailure,
    setComposeFrom,
    restoredSendDraftGateRef,
    setFocusReplySubject,
    setSendStatusDismissed,
    acquireActiveSend,
    autosaveIdleWaitersRef,
    releaseActiveSend,
    isSavingComposeDraft,
    autosaveSettled,
    setIsAttachmentRecoverySaving,
    composeCloseGateRef,
    sendStatusDismissed,
    sendProgress,
    composeNotice,
    focusReplySubject,
    autoFocusComposeRecipient,
    autoFocusInlineBody,
    focusComposeBody,
    snippetToInsert,
    sendRetryAllowed,
    isCheckingSend,
    isAttachmentRecoverySaving,
    composeFrom,
  } = state;
  const setFocusedComposerField =
    onFocusedComposerFieldChange ?? setStandaloneFocusedComposerField;
  const {
    recoveryIdentityRef,
    composeSession,
    recoveryIdentity,
    recovery,
    recoveryDetails,
    composeStore,
    cleanupComposeStore,
    composerPendingSend,
    threadDraftRef,
    recoveryAccountEmail,
    setSendClosedLocationKey,
    composeContext,
    locationKey,
    sendClosedLocationKey,
    reopenedFromHistory,
    restoredTextRef,
    recoveryUnavailable,
    persistComposeAttachments,
  } = recoveryController;
  const composeAttachmentSummaries = useMemo(
    () =>
      composeAttachments.map((file) => ({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
      })),
    [composeAttachments],
  );
  const composeSenderAliases = useComposeSenderAliases({
    accountEmail: gmailAccountEmail,
    enabled: composeOpen && Boolean(gmailConnected && gmailCanWrite),
    sampleMode,
    viewerEmail: session?.email,
  });
  const draftFrom =
    composeFrom?.toLowerCase() === gmailAccountEmail?.toLowerCase()
      ? undefined
      : composeFrom?.toLowerCase();
  const approvedDraftFrom = composeSenderAliases?.find(
    (alias) => alias.active && alias.email.toLowerCase() === draftFrom,
  )?.email;
  const liveDraftSnapshot: AgentDraftSnapshot = {
    draft: composeDraft,
    cc: composeCc,
    bcc: composeBcc,
    from: draftFrom,
    attachments: composeAttachments,
    pendingRecipients,
    mode: composeMode,
    threading: gmailDraftThreading,
    providerMessageId,
    providerAttachmentFingerprint,
  };
  const agentSentDraftIdsRef = useRef(new Set<string>());
  const liveDraftSnapshotRef = useRef(liveDraftSnapshot);
  liveDraftSnapshotRef.current = liveDraftSnapshot;
  useWorkspaceComposerSync({
    composeOpen,
    composeMode,
    replyAll: composeReplyAll,
    threadId,
    draftId: openedDraftId ?? localDraftId,
    messageId:
      localDraftId &&
      (openedDraftId ?? localDraftId) === localDraftId &&
      sameAgentDraftSnapshot(acknowledgedDraftRef.current, liveDraftSnapshot)
        ? providerMessageId
        : null,
    text: composeDraft.body,
    to: withPendingRecipient(composeDraft.to, pendingRecipients.to),
    cc: withPendingRecipient(composeCc.join(", "), pendingRecipients.cc),
    bcc: withPendingRecipient(composeBcc.join(", "), pendingRecipients.bcc),
    from: approvedDraftFrom ?? gmailAccountEmail ?? session?.email ?? null,
    subject: composeDraft.subject,
    attachments: composeAttachmentSummaries,
  });
  useEffect(() => {
    const draft = gmailDraftQuery.data;
    if (draftRefreshLockRef.current) return;
    if (
      composeOpen &&
      !recovery.ready &&
      !composeStore.storageFailed &&
      !recoveryUnavailable
    )
      return;
    if (!openedDraftId) {
      hydratedDraftIdRef.current = null;
      acknowledgedDraftRef.current = null;
      return;
    }
    if (!isGmailDraftDetail(draft)) return;
    if (
      draft.draftId !== openedDraftId ||
      hydratedDraftIdRef.current === draft.draftId
    ) {
      return;
    }
    if (restoredSendDraftGateRef.current.consume(draft.draftId)) {
      hydratedDraftIdRef.current = draft.draftId;
      return;
    }
    if (!composeStore.ready && !composeStore.storageFailed) return;
    let active = true;
    const hydrate = async () => {
      let local: Awaited<ReturnType<typeof composeStore.read>>;
      let cached: Awaited<ReturnType<typeof composeStore.read>> = null;
      try {
        if (!composeStore.ready)
          throw new Error("Draft recovery is unavailable.");
        local = await takeProviderDraftRecovery({
          store: composeStore,
          draft,
        });
        if (draft.attachmentDataUnavailable)
          cached = await composeStore.read(`provider:${draft.draftId}`);
      } catch {
        if (active) {
          setGmailDraftHasAttachments(true);
          setComposeNotice(t("mail.compose.saveDraftError"));
        }
        return;
      }
      if (!active || draftRefreshLockRef.current) return;
      if (!local && agentSentDraftIdsRef.current.has(draft.draftId)) {
        updateParams({ draftId: null, selectedDraft: null });
        return;
      }
      const cachedAttachments =
        cached !== null &&
        cached.providerMessageId === draft.messageId &&
        cached.providerDraftId === draft.draftId &&
        cached.providerAttachmentFingerprint &&
        Array.isArray(cached.attachments) &&
        cached.attachments.length
          ? cached.attachments
          : null;
      const remoteDraft = remoteComposeDraft(draft);
      const nextDraft = local ? restoreComposeDraft(local) : remoteDraft;
      const nextAttachments =
        local?.attachments ??
        cachedAttachments ??
        decodeMailAttachments(draft.attachments ?? []);
      const nextMode = local?.mode ?? (draft.threading ? "reply" : "new");
      const nextThreading = local?.threading ?? draft.threading ?? null;
      const nextFingerprint =
        local?.providerAttachmentFingerprint ??
        draft.attachmentFingerprint ??
        (cachedAttachments ? cached?.providerAttachmentFingerprint : null) ??
        null;
      const nextMessageId = local?.providerMessageId ?? draft.messageId;
      const nextPending = local?.pendingRecipients ?? {
        to: "",
        cc: "",
        bcc: "",
      };
      acknowledgedDraftRef.current = local
        ? null
        : copyAgentDraftSnapshot({
            draft: nextDraft,
            cc: draft.cc,
            bcc: draft.bcc,
            from: draft.from,
            attachments: nextAttachments,
            pendingRecipients: nextPending,
            mode: nextMode,
            threading: nextThreading,
            providerMessageId: nextMessageId,
            providerAttachmentFingerprint: nextFingerprint,
          });
      hydratedDraftIdRef.current = draft.draftId;
      restoredTextRef.current = true;
      setComposeDraft(nextDraft);
      setComposeCc(local?.cc ?? draft.cc);
      setComposeBcc(local?.bcc ?? draft.bcc);
      setComposeFrom(draft.from ?? null);
      setLocalDraftId(draft.draftId);
      setComposeMode(nextMode);
      setComposeReplyAll(local?.replyAll ?? false);
      setGmailDraftThreading(nextThreading);
      setGmailDraftOriginal(remoteDraft);
      setGmailDraftOriginalRecipients({
        cc: draft.cc,
        bcc: draft.bcc,
        from: draft.from,
      });
      setGmailDraftHasAttachments(
        draftPreservationBlocked({ draft, local, cachedAttachments }),
      );
      setProviderAttachmentFingerprint(nextFingerprint);
      setProviderMessageId(nextMessageId);
      setComposeAttachments(nextAttachments);
      setPendingRecipients(nextPending);
      setComposeNotice("");
      updateParams({ compose: "1" });
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, [
    gmailDraftQuery.data,
    openedDraftId,
    updateParams,
    composeOpen,
    recovery.ready,
    composeStore.ready,
    composeStore.read,
    cleanupComposeStore,
    composeStore.storageFailed,
    recoveryUnavailable,
    t,
  ]);
  const missingOpenedDraftId =
    openedDraftId &&
    actionErrorCode(gmailDraftQuery.error) === "gmail_resource_not_found"
      ? openedDraftId
      : null;
  const isSentCopy = (
    sent: AgentSend,
    held: {
      draft: { subject: string; body: string; bodyHtml?: string };
      to: string[];
      cc: string[];
      bcc: string[];
      attachments: File[];
    },
  ) =>
    sameSentMail(
      sent,
      {
        to: held.to,
        cc: held.cc,
        bcc: held.bcc,
        subject: held.draft.subject,
        bodyText: outgoingComposeBody(held.draft).bodyText,
        attachments: held.attachments.map((file) =>
          attachmentKey(file.name, file.size),
        ),
      },
      { autoBccAddresses, signatures: [automaticSignature] },
    );
  const matchesLiveCopy = (send: AgentSend, live: AgentDraftSnapshot) =>
    !Object.values(live.pendingRecipients).some((value) => value.trim()) &&
    isSentCopy(send, {
      draft: live.draft,
      to: parseRecipients(live.draft.to) ?? [live.draft.to],
      cc: live.cc,
      bcc: live.bcc,
      attachments: live.attachments,
    });
  const hasComposeContent =
    composeAttachments.length > 0 ||
    [
      composeDraft.to,
      composeDraft.subject,
      composeDraft.body,
      ...composeCc,
      ...composeBcc,
      ...Object.values(pendingRecipients),
    ].some((value) => value.trim());
  const recoverySettled =
    recovery.ready || composeStore.storageFailed || recoveryUnavailable;
  const sentAtAddress =
    openedDraftId &&
    agentSends?.accountSends.find(
      (send) => send.outcome === "sent" && send.draftId === openedDraftId,
    );
  const sentAddressHasNoEdits = Boolean(
    sentAtAddress &&
    (!localDraftId || localDraftId === openedDraftId) &&
    !composerPendingSend &&
    (!hasComposeContent || matchesLiveCopy(sentAtAddress, liveDraftSnapshot)),
  );
  useMissingDraftGuard({
    missingDraftId:
      recoverySettled && !agentSends?.unread && !sentAddressHasNoEdits
        ? missingOpenedDraftId
        : null,
    localDraftId,
    busy:
      isSendingGmail ||
      isSavingComposeDraft ||
      isAutosavingComposeDraft ||
      Boolean(composerPendingSend),
    hasUnsavedEdits: () =>
      !sameAgentDraftSnapshot(
        acknowledgedDraftRef.current,
        liveDraftSnapshotRef.current,
      ),
    onUnbound: () => updateParams({ draftId: null }, true),
    onDetach: () => {
      acknowledgedDraftRef.current = null;
      if (missingOpenedDraftId)
        savedDraftLogRef.current.forget(missingOpenedDraftId);
      draftIdentityRef.current = {
        localDraftId: null,
        providerMessageId: null,
      };
      setLocalDraftId(null);
      setProviderMessageId(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setProviderAttachmentFingerprint(null);
      updateParams({ draftId: null }, true);
    },
    onGone: (draftId) => {
      recovery.clear();
      acknowledgedDraftRef.current = null;
      draftIdentityRef.current = {
        localDraftId: null,
        providerMessageId: null,
      };
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setComposeDraft({ to: "", subject: "", body: "" });
      setComposeCc([]);
      setComposeBcc([]);
      setLocalDraftId(null);
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      setComposeMode("new");
      setComposeReplyAll(false);
      captureDrafts()?.forget(draftId);
      void Promise.allSettled([
        composeStore.remove(`provider:${draftId}`),
        composeStore.remove(`provider-recovery:${draftId}`),
      ]);
      updateParams({ compose: null, draftId: null, selectedDraft: null }, true);
    },
  });
  const ignoredDraftVersionRef = useForeignDraftVersionGuard({
    remote: isGmailDraftDetail(gmailDraftQuery.data)
      ? gmailDraftQuery.data
      : null,
    openedDraftId,
    localDraftId,
    providerMessageId,
    saving: isSavingComposeDraft || isAutosavingComposeDraft,
    onForeignVersion: () => setGmailDraftHasAttachments(true),
  });
  const [draftToRestore, setDraftToRestore] = useState<{
    open: (navigate: typeof updateParams) => void;
  } | null>(null);
  const detachedSendFlushRef = useRef<DetachedSendFlushEntry | null>(null);
  const failedSendViewRef = useRef<(() => void) | null>(null);
  const clearPendingSend = useCallback(
    (mutationId: string) =>
      setPendingSends((sends) =>
        sends.filter((send) => send.mutationId !== mutationId),
      ),
    [],
  );
  const [waitingSends, setWaitingSends] = useState<WaitingSend[]>([]);
  const [endedSends, setEndedSends] = useState(0);
  const forgetActiveSend = useCallback((mutationId: string) => {
    if (activeSendsRef.current.delete(mutationId))
      setEndedSends((count) => count + 1);
  }, []);
  const endUnsentSend = useCallback(
    (mutationId: string): (() => void) | null => {
      const inComposer =
        composeSession.isOpen() && composerSendRef.current === mutationId;
      if (inComposer) composerSendRef.current = null;
      clearPendingSend(mutationId);
      const send = activeSendsRef.current.get(mutationId);
      if (!send || send.scope !== recoveryIdentityRef.current) return null;
      if (send.overlayId) optimisticSend.remove(send.overlayId);
      forgetActiveSend(mutationId);
      return inComposer ? null : send.restore;
    },
    [clearPendingSend, composeSession, forgetActiveSend, optimisticSend.remove],
  );
  const failSend = useCallback(
    (mutationId: string, code?: string) => {
      failedSendViewRef.current = endUnsentSend(mutationId);
      showSendFailure(code);
    },
    [endUnsentSend, showSendFailure],
  );
  const unfinishedRef = useRef({ pendingSends, activeSendFailure });
  unfinishedRef.current = { pendingSends, activeSendFailure };
  const hasEarlierSend = useCallback((mutationId: string) => {
    for (const [id, send] of activeSendsRef.current) {
      if (id === mutationId) break;
      if (send.scope === recoveryIdentityRef.current) return true;
    }
    return (
      unfinishedRef.current.activeSendFailure !== null ||
      unfinishedRef.current.pendingSends.length > 0
    );
  }, []);
  useEffect(() => {
    const ready = waitingSends.filter(
      (send) =>
        send.scope !== recoveryIdentity ||
        !activeSendsRef.current.has(send.mutationId) ||
        !hasEarlierSend(send.mutationId),
    );
    if (!ready.length) return;
    setWaitingSends((sends) => sends.filter((send) => !ready.includes(send)));
    for (const send of ready) send.resume();
  }, [
    waitingSends,
    endedSends,
    pendingSends,
    activeSendFailure,
    recoveryIdentity,
    hasEarlierSend,
  ]);
  useEffect(() => {
    if (!composeOpen) {
      setFocusedComposerField(null);
      setAutoFocusComposeRecipient(false);
      setFocusComposeBody(false);
    }
  }, [composeOpen]);
  const composeOwnAddresses = useMemo(
    () => [
      gmailAccountEmail ?? session?.email ?? "",
      ...(composeSenderAliases?.map((alias) => alias.email) ?? []),
    ],
    [gmailAccountEmail, session?.email, composeSenderAliases],
  );
  const localRecipientSuggestions = useMemo(
    () =>
      deriveRecipientSuggestions(
        composeOpen ? data?.items : undefined,
        composeOwnAddresses,
      ),
    [composeOpen, data?.items, composeOwnAddresses],
  );
  const recipientNames = useMemo(
    () => participantNames(threadMessages),
    [threadMessages],
  );
  const recipientLookup = useMemo(
    () =>
      !sampleMode && gmailConnected && gmailAccountEmail
        ? {
            accountEmail: gmailAccountEmail,
            ownAddresses: composeOwnAddresses,
            queryKeyScope: viewerQueryKeyScope,
          }
        : null,
    [
      composeOwnAddresses,
      gmailAccountEmail,
      gmailConnected,
      sampleMode,
      viewerQueryKeyScope,
    ],
  );
  const [availabilityRequested, setAvailabilityRequested] = useState(false);
  const requestAvailability = useCallback(
    () => setAvailabilityRequested(true),
    [],
  );
  const availabilityQuery = useActionQuery(
    "list-local-calendar-events",
    {},
    {
      enabled:
        composeOpen &&
        (!standalone || availabilityRequested) &&
        isViewerQueryKeyScopeReady(viewerQueryKeyScope),
      queryKeyScope: viewerQueryKeyScope,
    },
  );
  const availabilityCalendar: ComponentProps<
    typeof LocalCompose
  >["availabilityCalendar"] = availabilityQuery.isError
    ? { status: "error" }
    : availabilityQuery.data
      ? {
          status: "ready",

          events: availabilityQuery.data.events,
        }
      : { status: "loading" };
  const recentDraftAttemptsRef = useRef<KnownDraftContent[]>([]);
  const gmailSendMutation = useActionMutation<SendGmailMessageResult>(
    "send-gmail-message",
    {
      skipActionQueryInvalidation: true,
    },
  );
  const gmailScheduleMutation = useActionMutation("schedule-gmail-send", {
    skipActionQueryInvalidation: true,
  });
  const gmailSendStatus = useActionMutation("get-gmail-outbox-status", {
    interactive: false,
    skipActionQueryInvalidation: true,
  });
  const gmailCancelQueuedSend = useActionMutation("flush-gmail-outbox", {
    interactive: false,
    skipActionQueryInvalidation: true,
  });
  useEffect(() => {
    if (!composeOpen) {
      setComposeReminder(null);
      setComposeScheduledSend(null);
      return;
    }
    const restored = restoredComposeReminderRef.current;
    restoredComposeReminderRef.current = null;
    setComposeReminder(restored?.reminder ?? null);
  }, [composeOpen, composeMode, threadId]);
  useEffect(() => {
    if (composeOpen && localDraftId && session?.email && gmailAccountEmail) {
      if (skipDraftReminderLoadRef.current === localDraftId) {
        skipDraftReminderLoadRef.current = null;
        return;
      }
      setComposeReminder(
        loadDraftReminder(session.email, gmailAccountEmail, localDraftId),
      );
    }
  }, [
    composeOpen,
    composeMode,
    threadId,
    localDraftId,
    session?.email,
    gmailAccountEmail,
  ]);
  useEffect(() => {
    if (composeOpen && localDraftId && session?.email && gmailAccountEmail) {
      const stored = loadDraftSendLater(
        session.email,
        gmailAccountEmail,
        localDraftId,
      );

      if (stored) setComposeScheduledSend(stored);
    }
  }, [composeOpen, localDraftId, session?.email, gmailAccountEmail]);
  const composeScheduledSendRef = useRef(composeScheduledSend);
  composeScheduledSendRef.current = composeScheduledSend;
  useEffect(() => {
    const scheduledAt = composeScheduledSendRef.current;
    if (
      composeOpen &&
      localDraftId &&
      scheduledAt &&
      session?.email &&
      gmailAccountEmail
    )
      saveDraftSendLater(
        session.email,
        gmailAccountEmail,
        localDraftId,
        scheduledAt,
      );
  }, [composeOpen, localDraftId, session?.email, gmailAccountEmail]);
  const changeComposeScheduledSend = useCallback(
    (scheduledAt: Date | null) => {
      setComposeScheduledSend(scheduledAt);
      if (localDraftId && session?.email && gmailAccountEmail)
        saveDraftSendLater(
          session.email,
          gmailAccountEmail,
          localDraftId,
          scheduledAt,
        );
    },
    [localDraftId, session?.email, gmailAccountEmail],
  );
  useEffect(() => {
    if (!composeOpen || !localDraftId || !gmailAccountEmail) {
      setComposeDeferredReady(false);
      return;
    }
    setComposeDeferredReady(false);
    let cancelled = false;
    void readDraftDeferred(gmailAccountEmail, localDraftId)
      .then((stored) => {
        if (cancelled) return;
        const serverReminder = stored.reminder;
        if (serverReminder) {
          const scheduledAt = new Date(serverReminder.scheduledAt);
          if (Number.isFinite(scheduledAt.getTime()))
            setComposeReminder(
              (current) =>
                current ?? {
                  kind: "remind-me" as const,
                  scheduledAt,
                  condition: serverReminder.condition,
                },
            );
        }
        const sendLaterAt = stored.sendLaterAt
          ? new Date(stored.sendLaterAt)
          : null;
        if (sendLaterAt && Number.isFinite(sendLaterAt.getTime()))
          setComposeScheduledSend((current) => current ?? sendLaterAt);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setComposeDeferredReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [composeOpen, localDraftId, gmailAccountEmail]);
  useEffect(() => {
    if (
      !composeDeferredReady ||
      !composeOpen ||
      !localDraftId ||
      !gmailAccountEmail
    )
      return;
    void callAction("update-mail-draft-deferred", {
      accountEmail: gmailAccountEmail,
      draftId: localDraftId,
      reminder: composeReminder
        ? {
            scheduledAt: composeReminder.scheduledAt.toISOString(),
            condition: composeReminder.condition,
          }
        : null,
      sendLaterAt: composeScheduledSend?.toISOString() ?? null,
    }).catch(() => {});
  }, [
    composeDeferredReady,
    composeOpen,
    localDraftId,
    gmailAccountEmail,
    composeReminder,
    composeScheduledSend,
  ]);
  const composerIsSending = () =>
    sendingGmailRef.current && composerSendRef.current !== null;
  const agentSentDraftRef = useRef<string | null>(null);
  const saveLocalDraft = useCallback(
    async (
      draft: LocalMailDraft,
      pendingRecipients?: { to: string[]; cc: string[]; bcc: string[] },
      attachments: File[] = [],
      {
        quiet = false,
        deferTransient = false,
        owner,
        closing,
        replyBinding,
      }: {
        quiet?: boolean;
        deferTransient?: boolean;
        owner?: { generation: number; draftId: string | null };
        closing?: {
          session: number;
          identity: SendDraftIdentity;
          pendingCreate: PendingDraftCreate | null;
        };
        replyBinding?: ReplyBinding | null;
      } = {},
    ) => {
      if (
        (quiet &&
          (!composeSession.isOpen() ||
            discardedComposeSessionRef.current === composeSession.current() ||
            closingComposeSessionRef.current === composeSession.current())) ||
        draftRefreshLockRef.current ||
        savingGmailDraftRef.current ||
        composerIsSending()
      )
        return false;
      let savedSnapshot = copyAgentDraftSnapshot({
        ...liveDraftSnapshotRef.current,
        draft,
        cc: pendingRecipients?.cc ?? composeCc,
        bcc: pendingRecipients?.bcc ?? composeBcc,
        from: approvedDraftFrom?.toLowerCase(),
        attachments,
      });
      const to = parseRecipients(draft.to);
      const cc = parseRecipients(
        (pendingRecipients?.cc ?? composeCc).join(", "),
      );
      const bcc = parseRecipients(
        (pendingRecipients?.bcc ?? composeBcc).join(", "),
      );
      if (!to || !cc || !bcc) {
        setComposeNotice(t("mail.compose.invalidRecipients"));
        return false;
      }
      if (sampleMode) return false;
      const {
        localDraftId: targetDraftId,
        providerMessageId: targetMessageId,
      } = closing?.identity ?? draftIdentityRef.current;
      const recipientsUnchanged =
        gmailDraftOriginalRecipients !== null &&
        draftFrom === gmailDraftOriginalRecipients.from &&
        (pendingRecipients?.cc ?? composeCc).length ===
          gmailDraftOriginalRecipients.cc.length &&
        (pendingRecipients?.cc ?? composeCc).every(
          (email, index) => email === gmailDraftOriginalRecipients.cc[index],
        ) &&
        (pendingRecipients?.bcc ?? composeBcc).length ===
          gmailDraftOriginalRecipients.bcc.length &&
        (pendingRecipients?.bcc ?? composeBcc).every(
          (email, index) => email === gmailDraftOriginalRecipients.bcc[index],
        );
      const contentUnchanged =
        targetMessageId === providerMessageId &&
        gmailDraftOriginal !== null &&
        draft.to === gmailDraftOriginal.to &&
        draft.subject === gmailDraftOriginal.subject &&
        sameComposeBody(draft, gmailDraftOriginal) &&
        recipientsUnchanged &&
        !attachments.length &&
        (!providerAttachmentFingerprint ||
          providerAttachmentFingerprint === EMPTY_ATTACHMENT_FINGERPRINT);
      if (targetDraftId && gmailDraftHasAttachments) {
        return false;
      }
      if (targetDraftId && contentUnchanged) {
        if (
          composeReminder &&
          (!session?.email ||
            !gmailAccountEmail ||
            !saveDraftReminder(
              session.email,
              gmailAccountEmail,
              targetDraftId,
              composeReminder,
            ))
        ) {
          setComposeNotice(t("mail.compose.saveDraftError"));
          return false;
        }
        return true;
      }
      if (!gmailCanWrite || !gmailAccountEmail) {
        setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }
      if (targetDraftId && !targetMessageId) {
        setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }
      if (draftFrom && !composeSenderAliases) {
        if (!quiet) setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }
      const binding = replyBinding ?? replyBindingRef.current;
      const threading =
        composeMode === "reply"
          ? (gmailDraftThreading ??
            binding?.threading ??
            getReplyThreading(selectedItem, threadId))
          : null;
      if (composeMode === "reply" && !threading) {
        setComposeNotice(t("mail.compose.saveDraftError"));
        return false;
      }

      const draftSubject =
        composeMode === "reply"
          ? replyFallbackSubject(
              draft.subject,
              binding?.threadId === threading?.threadId
                ? binding?.subject
                : selectedItem?.threadId === threading?.threadId
                  ? selectedItem?.subject
                  : "",
            )
          : draft.subject;
      if (signOutBusy()) return false;
      savingGmailDraftRef.current = true;
      if (quiet) {
        autosavingRef.current = true;
        setIsAutosavingComposeDraft(true);
      } else setIsSavingComposeDraft(true);
      const saveIdentity = recoveryIdentity;
      const draftList = captureDrafts();
      const saveSession = closing?.session ?? composeSession.current();
      const saveOwner = owner ?? recovery.getOwner();
      let rebasedDraft: LocalMailDraft | undefined;
      const ownsComposer = () =>
        shouldApplyComposeSaveToComposer({
          isCurrentSession: composeSession.isCurrent(saveSession),
          ownerGeneration: saveOwner.generation,
          currentGeneration: recovery.getOwner().generation,
        });
      try {
        const encodedAttachments = await encodeMailAttachments(attachments);
        if (recoveryIdentityRef.current !== saveIdentity) return false;
        const saveTarget = resolveDraftSaveTarget(
          targetDraftId,
          closing
            ? closing.pendingCreate
            : ownsComposer()
              ? pendingCreateRef.current
              : null,
          () => crypto.randomUUID(),
        );
        if (saveTarget.operation === "create") {
          const createCheckpoint = {
            clientCreateId: saveTarget.clientCreateId,
            attemptedAt: new Date().toISOString(),
            recipients: to,
            subject: draftSubject,
          };
          if (closing) closing.pendingCreate = createCheckpoint;
          const checkpointDetails = composeRecoveryCheckpoint(
            recoveryDetails,
            createCheckpoint,
            { cc, bcc },
            attachments,
            threading,
          );
          if (ownsComposer()) pendingCreateRef.current = createCheckpoint;
          await recovery.persistForOwner(saveOwner, draft, checkpointDetails);
          if (recoveryIdentityRef.current !== saveIdentity) return false;
        }
        const createDraft = (target: {
          clientCreateId: string;
          createRetry?: boolean;
        }) =>
          gmailDraftMutation.mutateAsync({
            operation: "create",
            clientCreateId: target.clientCreateId,
            ...(target.createRetry ? { createRetry: true } : {}),
            accountEmail: gmailAccountEmail,
            to,
            cc,
            bcc,
            ...(approvedDraftFrom ? { from: approvedDraftFrom } : {}),
            subject: draftSubject,
            ...outgoingComposeBody(draft),
            attachments: encodedAttachments,
            ...(threading ?? {}),
          });
        const result =
          saveTarget.operation === "update"
            ? await (async () => {
                const body = outgoingComposeBody(draft);
                const attemptRemote = remoteComposeDraft({
                  to,
                  subject: draftSubject,
                  bodyText: body.bodyText,
                  ...(body.bodyHtml !== undefined
                    ? { bodyHtml: body.bodyHtml }
                    : {}),
                });
                const attempt: KnownDraftContent = {
                  to,
                  cc,
                  bcc,
                  from: approvedDraftFrom?.toLowerCase(),
                  subject: draftSubject,
                  bodyText: body.bodyText,
                  ...(body.bodyHtml !== undefined
                    ? {
                        composeBody: {
                          body: attemptRemote.body,
                          ...(attemptRemote.bodyHtml !== undefined
                            ? { bodyHtml: attemptRemote.bodyHtml }
                            : {}),
                        },
                      }
                    : {}),
                };
                recentDraftAttemptsRef.current = [
                  attempt,
                  ...recentDraftAttemptsRef.current,
                ].slice(0, 3);
                return updateDraftRecreatingWhenGone(
                  () =>
                    saveWithFenceRecovery({
                      save: (fence, bodyOverride) => {
                        const draftToSave = bodyOverride
                          ? { ...draft, ...bodyOverride }
                          : draft;
                        if (bodyOverride) rebasedDraft = draftToSave;
                        const saveBody = outgoingComposeBody(draftToSave);
                        const fingerprint = fence
                          ? providerAttachmentFingerprint
                            ? fence.attachmentFingerprint
                            : null
                          : providerAttachmentFingerprint;
                        const messageId = fence?.messageId ?? targetMessageId;
                        return gmailDraftMutation.mutateAsync({
                          operation: "update",
                          accountEmail: gmailAccountEmail,
                          id: saveTarget.id,
                          to,
                          cc,
                          bcc,
                          ...(approvedDraftFrom
                            ? { from: approvedDraftFrom }
                            : {}),
                          subject: draftSubject,
                          ...saveBody,
                          attachments: encodedAttachments,
                          ...(fingerprint
                            ? { expectedAttachmentFingerprint: fingerprint }
                            : {}),
                          ...(messageId
                            ? { expectedMessageId: messageId }
                            : {}),
                          ...(threading ?? {}),
                        });
                      },
                      fetchCurrent: async () => {
                        const current =
                          await callInteractiveMailAction<GmailDraftDetail>(
                            "get-gmail-draft",
                            {
                              accountEmail: gmailAccountEmail,
                              id: saveTarget.id,
                            },
                            { method: "GET", uiOnly: true },
                          );
                        if (!isGmailDraftDetail(current))
                          throw new Error("Invalid draft response.");
                        return current;
                      },
                      known: () => [
                        ...recentDraftAttemptsRef.current,
                        ...(gmailDraftOriginal && gmailDraftOriginalRecipients
                          ? [
                              {
                                to:
                                  parseRecipients(gmailDraftOriginal.to) ?? [],
                                cc: gmailDraftOriginalRecipients.cc,
                                bcc: gmailDraftOriginalRecipients.bcc,
                                from: gmailDraftOriginalRecipients.from,
                                subject: gmailDraftOriginal.subject,
                                composeBody: gmailDraftOriginal,
                              },
                            ]
                          : []),
                      ],
                      rebase: (current) => {
                        if (
                          !gmailDraftOriginal ||
                          !gmailDraftOriginalRecipients ||
                          attachments.length ||
                          providerAttachmentFingerprint ||
                          current.attachmentFingerprint
                        )
                          return null;
                        const originalTo = parseRecipients(
                          gmailDraftOriginal.to,
                        );
                        const sameList = (left: string[], right: string[]) =>
                          left.length === right.length &&
                          left.every((value, index) => value === right[index]);
                        if (
                          !originalTo ||
                          draftSubject !== gmailDraftOriginal.subject ||
                          !sameList(to, originalTo) ||
                          !sameList(cc, gmailDraftOriginalRecipients.cc) ||
                          !sameList(bcc, gmailDraftOriginalRecipients.bcc) ||
                          current.subject !== gmailDraftOriginal.subject ||
                          draftFrom !== gmailDraftOriginalRecipients.from ||
                          current.from !== gmailDraftOriginalRecipients.from ||
                          !sameList(current.to, originalTo) ||
                          !sameList(
                            current.cc,
                            gmailDraftOriginalRecipients.cc,
                          ) ||
                          !sameList(
                            current.bcc,
                            gmailDraftOriginalRecipients.bcc,
                          )
                        )
                          return null;
                        const merged = mergeConcurrentComposeBody(
                          gmailDraftOriginal,
                          draft,
                          remoteComposeDraft(current),
                        );
                        if (merged) rebasedDraft = { ...draft, ...merged };
                        return merged;
                      },
                    }),
                  async () => {
                    const clientCreateId = crypto.randomUUID();
                    const createCheckpoint = {
                      clientCreateId,
                      attemptedAt: new Date().toISOString(),
                      recipients: to,
                      subject: draftSubject,
                    };
                    if (closing) {
                      closing.identity = {
                        localDraftId: null,
                        providerMessageId: null,
                      };
                      closing.pendingCreate = createCheckpoint;
                    }
                    return recreateDraftCheckpointed({
                      persistCheckpoint: async () => {
                        const checkpointDetails = composeRecoveryCheckpoint(
                          {
                            ...recoveryDetails,
                            providerDraftId: null,
                            providerMessageId: null,
                            providerAttachmentFingerprint: null,
                            providerUnsynced: false,
                          },
                          createCheckpoint,
                          { cc, bcc },
                          attachments,
                          threading,
                        );
                        if (ownsComposer()) {
                          await recovery.persistNowIfReady(
                            draft,
                            checkpointDetails,
                          );
                          pendingCreateRef.current = createCheckpoint;
                          setLocalDraftId(null);
                          setProviderMessageId(null);
                          setProviderAttachmentFingerprint(null);
                        } else if (saveOwner.draftId) {
                          await composeStore.save(
                            saveOwner.draftId,
                            draft,
                            checkpointDetails,
                          );
                        }
                      },
                      create: () => createDraft({ clientCreateId }),
                      cleanupStale: () => {
                        void cleanupComposeStore(
                          `provider-recovery:${saveTarget.id}`,
                        );
                        void cleanupComposeStore(`provider:${saveTarget.id}`);
                      },
                    });
                  },
                  (error) =>
                    actionErrorCode(error) === "gmail_resource_not_found",
                  {
                    autosave:
                      quiet && agentSentDraftRef.current !== saveTarget.id,
                  },
                );
              })()
            : await createDraft(saveTarget);
        if (recoveryIdentityRef.current !== saveIdentity) return false;
        if (!("draft" in result) || !result.draft.id)
          throw new Error("The draft save returned no draft ID.");
        savedDraftLogRef.current.record({
          draftId: result.draft.id,
          baseMessageId: targetMessageId,
          messageId: result.draft.messageId ?? null,
          session: saveSession,
          ownerGeneration: saveOwner.generation,
        });
        const savedDraft = rebasedDraft ?? draft;
        if (rebasedDraft) {
          savedSnapshot = copyAgentDraftSnapshot({
            ...liveDraftSnapshotRef.current,
            draft: savedDraft,
            cc,
            bcc,
            from: approvedDraftFrom?.toLowerCase(),
            attachments,
          });
          if (ownsComposer()) setComposeDraft(savedDraft);
        }
        const stillOwnsComposer = ownsComposer();
        if (stillOwnsComposer) {
          draftIdentityRef.current = {
            localDraftId: result.draft.id,
            providerMessageId: result.draft.messageId ?? null,
          };
          pendingCreateRef.current = null;
        }
        if (
          composeReminder &&
          (!session?.email ||
            !saveDraftReminder(
              session.email,
              gmailAccountEmail,
              result.draft.id,
              composeReminder,
            ))
        ) {
          if (stillOwnsComposer) {
            if (result.draft.id !== localDraftId) {
              skipDraftReminderLoadRef.current = result.draft.id;
              setLocalDraftId(result.draft.id);
            }
            setComposeNotice(t("mail.compose.saveDraftError"));
          }
          return false;
        }
        if ("draft" in result && result.draft.id) {
          const currentDraft = isGmailDraftDetail(gmailDraftQuery.data)
            ? gmailDraftQuery.data
            : undefined;
          await cleanupComposeStore(`provider-recovery:${result.draft.id}`);
          if (
            threading?.threadId &&
            ![...activeSendsRef.current.values()].some(
              (send) => send.session === saveSession,
            )
          )
            threadDraftRef.current = {
              threadId: threading.threadId,
              draftId: result.draft.id,
            };
          if (ownsComposer()) {
            if (currentDraft?.draftId === result.draft.id)
              ignoredDraftVersionRef.current = {
                draftId: result.draft.id,
                messageId: currentDraft.messageId,
              };
            if (quiet && result.draft.id !== localDraftId)
              autoCreatedDraftIdRef.current = result.draft.id;
            setLocalDraftId(result.draft.id);
            setProviderAttachmentFingerprint(
              result.draft.attachmentFingerprint ?? null,
            );
            setProviderMessageId(result.draft.messageId ?? null);
            if (result.draft.messageId) {
              acknowledgedDraftRef.current = acknowledgedProviderSnapshot(
                savedSnapshot,
                result.draft.messageId,
                result.draft.attachmentFingerprint ?? null,
              );
              setGmailDraftOriginal(savedDraft);
              setGmailDraftOriginalRecipients({
                cc: [...cc],
                bcc: [...bcc],
                from: approvedDraftFrom?.toLowerCase(),
              });
            }
          }
          if (
            attachments.length &&
            result.draft.messageId &&
            result.draft.attachmentFingerprint
          ) {
            await composeStore.save(`provider:${result.draft.id}`, savedDraft, {
              cc,
              bcc,
              attachments,
              providerDraftId: result.draft.id,
              providerMessageId: result.draft.messageId,
              providerAttachmentFingerprint: result.draft.attachmentFingerprint,
            });
            if (recoveryIdentityRef.current !== saveIdentity) return false;
          } else if (!attachments.length) {
            void cleanupComposeStore(`provider:${result.draft.id}`);
          } else if (
            attachments.some((file) => file.size > 3 * 1024 * 1024 - 1024)
          ) {
            throw new Error(
              "The saved draft could not be prepared for recovery.",
            );
          }
        }
        setGmailActionError("");
        if ("draft" in result && result.draft.id)
          draftList?.remember(
            {
              draftId: result.draft.id,
              messageId: result.draft.messageId ?? "",
              ...(threading?.threadId ? { threadId: threading.threadId } : {}),
              from: gmailAccountEmail,
              to: to.join(", "),
              subject: draftSubject,
              snippet: outgoingComposeBody(savedDraft).bodyText.slice(0, 200),
              date: new Date().toISOString(),
            },
            composeMode === "new" && !targetDraftId,
          );
        if (
          !quiet &&
          (ownsComposer() ||
            (!composeSession.isOpen() &&
              recovery.getOwner().generation === saveOwner.generation))
        )
          setComposeNotice(t("mail.compose.draftSavedToGmail"));
        void invalidateForegroundActionQueries(
          queryClient,
          { queryKey: ["action", "list-gmail-drafts"] },
          true,
          { cancelRefetch: false },
        );
        return true;
      } catch (error) {
        if (recoveryIdentityRef.current !== saveIdentity) return false;
        if (error instanceof DraftGoneDuringAutosave) {
          if (ownsComposer()) setComposeNotice(t(error.noticeKey));
          return false;
        }
        if (!ownsComposer()) return false;
        if (quiet && deferTransient && isTransientRefreshError(error)) {
          transientAutosaveFailureRef.current = true;
          return false;
        }
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.saveDraftError"),
        );
        return false;
      } finally {
        savingGmailDraftRef.current = false;
        if (quiet) {
          autosavingRef.current = false;
          setIsAutosavingComposeDraft(false);
        } else {
          setIsSavingComposeDraft(false);
        }
        setAutosaveSettled((count) => count + 1);
      }
    },
    [
      composeBcc,
      composeCc,
      composeMode,
      composeReminder,
      composeSession,
      sampleMode,
      session?.email,
      composeStore.save,
      cleanupComposeStore,
      gmailCanWrite,
      gmailAccountEmail,
      gmailDraftMutation,
      gmailDraftQuery.data,
      draftFrom,
      approvedDraftFrom,
      composeSenderAliases,
      gmailDraftOriginal,
      gmailDraftOriginalRecipients,
      gmailDraftHasAttachments,
      gmailDraftThreading,
      localDraftId,
      providerAttachmentFingerprint,
      providerMessageId,
      recoveryDetails,
      recoveryIdentity,
      captureDrafts,
      queryClient,
      reportGmailActionError,
      selectedItem,
      t,
      threadId,
    ],
  );
  const transientAutosaveFailureRef = useRef(false);
  const autosaveProviderDraft = useCallback(
    async (
      draft: LocalMailDraft,
      recipients?: { cc: string[]; bcc: string[] },
      options?: { finalAttempt: true },
    ): Promise<ProviderDraftSaveResult> => {
      const readTransientFailure = () => transientAutosaveFailureRef.current;
      transientAutosaveFailureRef.current = false;
      const saved = await saveLocalDraft(
        { ...draft, to: withPendingRecipient(draft.to, pendingRecipients.to) },
        recipients ? { to: [], ...recipients } : undefined,
        [],
        { quiet: true, deferTransient: !options?.finalAttempt },
      );
      return !saved && readTransientFailure() ? "retry" : saved;
    },
    [pendingRecipients.to, saveLocalDraft],
  );
  useProviderDraftAutosave({
    enabled:
      composeOpen &&
      !composerPendingSend &&
      !composeAttachments.length &&
      !gmailDraftHasAttachments,
    providerDraftId: localDraftId,
    canCreate:
      !sampleMode &&
      gmailConnected &&
      gmailCanWrite &&
      Boolean(gmailAccountEmail) &&
      (composeMode !== "reply" ||
        Boolean(
          gmailDraftThreading || getReplyThreading(selectedItem, threadId),
        )),
    unsaved: () => unsavedRestoreRef.current === recovery.getOwner().generation,
    draft: composeDraft,
    recipients: { cc: composeCc, bcc: composeBcc },
    from: approvedDraftFrom?.toLowerCase(),
    saving: () =>
      (!localDraftId &&
        !recovery.failed &&
        !composeStore.storageFailed &&
        !recoveryUnavailable &&
        (!recovery.ready || !composeStore.ready)) ||
      draftRefreshLockRef.current ||
      savingGmailDraftRef.current ||
      composerIsSending(),
    revision: draftRefreshRevision,
    signature: automaticSignature,
    save: autosaveProviderDraft,
  });
  const recordAgentWrite = agentWrite?.record;
  const refreshCoordinatorRef = useRef(new AgentDraftRefreshCoordinator());
  const refreshOwnerRef = useRef({ key: "", generation: 0 });
  const refreshOwnerKey = JSON.stringify([
    recoveryIdentity,
    destination,
    openedDraftId,
    localDraftId,
    composeOpen,
  ]);
  if (refreshOwnerRef.current.key !== refreshOwnerKey) {
    refreshOwnerRef.current = {
      key: refreshOwnerKey,
      generation: refreshOwnerRef.current.generation + 1,
    };
  }
  const refreshContextRef = useRef({
    recoveryIdentity,
    gmailAccountEmail,
    openedDraftId,
    localDraftId,
    composeOpen,
    pendingSend,
    viewerQueryKeyScope,
    destination,
  });
  refreshContextRef.current = {
    recoveryIdentity,
    gmailAccountEmail,
    openedDraftId,
    localDraftId,
    composeOpen,
    pendingSend,
    viewerQueryKeyScope,
    destination,
  };
  useEffect(() => {
    const coordinator = refreshCoordinatorRef.current;
    const onDraftNavigation = (event: Event) => {
      const command = (
        event as CustomEvent<AgentDraftNavigation & { intercepted: boolean }>
      ).detail;
      if (!command.intercepted) return;
      const context = refreshContextRef.current;
      if (
        !context.recoveryIdentity ||
        !context.gmailAccountEmail ||
        context.gmailAccountEmail.toLowerCase() !==
          command.accountEmail.toLowerCase() ||
        (context.localDraftId ?? context.openedDraftId) !== command.draftId
      ) {
        setComposeNotice(t("mail.compose.draftChangedElsewhere"));
        return;
      }
      const readCurrent = () => ({
        identity: `${refreshContextRef.current.recoveryIdentity}:${refreshOwnerRef.current.generation}`,
        draftId:
          refreshContextRef.current.localDraftId ??
          refreshContextRef.current.openedDraftId ??
          "",
        snapshot: liveDraftSnapshotRef.current,
        acknowledged: acknowledgedDraftRef.current,
        busy:
          savingGmailDraftRef.current ||
          sendingGmailRef.current ||
          Boolean(refreshContextRef.current.pendingSend),
        hydrated:
          hydratedDraftIdRef.current === command.draftId ||
          (refreshContextRef.current.localDraftId === command.draftId &&
            acknowledgedDraftRef.current !== null),
        composeOpen: refreshContextRef.current.composeOpen,
      });
      const draftQueryKey = [
        "action",
        "get-gmail-draft",
        { accountEmail: command.accountEmail, id: command.draftId },
        ...context.viewerQueryKeyScope,
        context.destination,
      ];
      void coordinator.refresh({
        readCurrent,
        ...(command.messageId ? { expectedMessageId: command.messageId } : {}),
        fetchDraft: async (signal) => {
          const result = await callInteractiveMailAction<GmailDraftDetail>(
            "get-gmail-draft",
            { accountEmail: command.accountEmail, id: command.draftId },
            { method: "GET", uiOnly: true, signal },
          );
          if (!isGmailDraftDetail(result))
            throw new Error("Invalid draft response.");
          return result;
        },
        readRecovery: async () => {
          if (!composeStore.ready)
            throw new Error("Draft recovery is unavailable.");
          return composeStore.read(`provider-recovery:${command.draftId}`);
        },
        readAttachmentCache: () =>
          composeStore.read(`provider:${command.draftId}`),
        cancelQuery: () =>
          queryClient.cancelQueries({ queryKey: draftQueryKey, exact: true }),
        apply: (draft, cached) => {
          const cachedAttachments =
            cached?.providerDraftId === draft.draftId &&
            cached.providerMessageId === draft.messageId &&
            cached.providerAttachmentFingerprint &&
            Array.isArray(cached.attachments) &&
            cached.attachments.length
              ? cached.attachments
              : null;
          const next: AgentDraftSnapshot = {
            draft: remoteComposeDraft(draft),
            cc: draft.cc,
            bcc: draft.bcc,
            from: draft.from,
            attachments:
              cachedAttachments ??
              decodeMailAttachments(draft.attachments ?? []),
            pendingRecipients: { to: "", cc: "", bcc: "" },
            mode: draft.threading ? "reply" : "new",
            threading: draft.threading ?? null,
            providerMessageId: draft.messageId,
            providerAttachmentFingerprint:
              draft.attachmentFingerprint ??
              (cachedAttachments
                ? cached?.providerAttachmentFingerprint
                : null) ??
              null,
          };
          acknowledgedDraftRef.current = copyAgentDraftSnapshot(next);
          liveDraftSnapshotRef.current = copyAgentDraftSnapshot(next);
          hydratedDraftIdRef.current = draft.draftId;
          restoredTextRef.current = true;
          setComposeDraft(next.draft);
          setComposeCc(next.cc);
          setComposeBcc(next.bcc);
          setComposeFrom(next.from ?? null);
          setComposeAttachments(next.attachments);
          setPendingRecipients(next.pendingRecipients);
          setComposeMode(next.mode);
          setGmailDraftThreading(next.threading);
          setProviderMessageId(next.providerMessageId);
          setProviderAttachmentFingerprint(next.providerAttachmentFingerprint);
          setGmailDraftOriginal(next.draft);
          setGmailDraftOriginalRecipients({
            cc: next.cc,
            bcc: next.bcc,
            from: next.from,
          });
          setGmailDraftHasAttachments(
            draftPreservationBlocked({ draft, local: null, cachedAttachments }),
          );
          setLocalDraftId(draft.draftId);
          setComposeNotice("");
          ignoredDraftVersionRef.current = {
            draftId: draft.draftId,
            messageId: draft.messageId,
          };
          queryClient.setQueryData(draftQueryKey, draft);
          draftRefreshReleasePendingRef.current = true;
          recordAgentWrite?.(next.mode, next.draft.body);
          setDraftRefreshRevision((value) => value + 1);
          updateParams({ compose: "1", draftId: draft.draftId });
        },
        conflict: () =>
          setComposeNotice(t("mail.compose.draftChangedElsewhere")),
        failed: () => setComposeNotice(t("mail.compose.saveDraftError")),
        setLocked: (locked) => {
          if (locked) draftRefreshReleasePendingRef.current = false;
          if (locked || !draftRefreshReleasePendingRef.current)
            draftRefreshLockRef.current = locked;
        },
      });
    };
    const onDraftMatch = (event: Event) => {
      const target = (event as CustomEvent<AgentDraftNavigation>).detail;
      const current = refreshContextRef.current;
      if (
        current.composeOpen &&
        current.localDraftId === target.draftId &&
        current.gmailAccountEmail?.toLowerCase() ===
          target.accountEmail.toLowerCase()
      )
        event.preventDefault();
    };
    window.addEventListener(AGENT_DRAFT_MATCH, onDraftMatch);
    window.addEventListener(AGENT_DRAFT_NAVIGATION, onDraftNavigation);
    return () => {
      window.removeEventListener(AGENT_DRAFT_MATCH, onDraftMatch);
      window.removeEventListener(AGENT_DRAFT_NAVIGATION, onDraftNavigation);
      coordinator.cancel();
    };
  }, [
    composeStore.read,
    composeStore.ready,
    ignoredDraftVersionRef,
    queryClient,
    recordAgentWrite,
    t,
    updateParams,
  ]);
  const discardNavigation = JSON.stringify([
    destination,
    threadId,
    folderId,
    folderLabelId,
    splitId,
    searchOpen,
    effectiveQueryText,
  ]);
  const discardNavigationRef = useRef(discardNavigation);
  discardNavigationRef.current = discardNavigation;
  const discardedComposeSessionRef = useRef<number | null>(null);
  const composeEditorRef = useRef(0);
  const composeEditor = composeEditorRef.current;
  const changeComposeDraft = useCallback<typeof setComposeDraft>(
    (next) => {
      if (composeEditor === composeEditorRef.current) setComposeDraft(next);
    },
    [composeEditor, setComposeDraft],
  );
  const forgetThreadDraft = (draftId = threadDraftRef.current?.draftId) => {
    if (threadDraftRef.current?.draftId === draftId)
      threadDraftRef.current = null;
  };
  const openComposeLocations = useRef(
    new Map<
      string,
      {
        draftId: string | null;
        threadId: string | null;
        snapshot: AgentDraftSnapshot;
      }
    >(),
  );
  const sentComposeLocations = useRef(new Set<string>());
  useLayoutEffect(() => {
    if (composeOpen)
      openComposeLocations.current.set(locationKey, {
        draftId: openedDraftId ?? localDraftId,
        threadId,
        snapshot: liveDraftSnapshotRef.current,
      });
    else openComposeLocations.current.clear();
  });
  const emptyComposer = () => {
    composeEditorRef.current += 1;
    recovery.clear();
    setComposeAttachments([]);
    setPendingRecipients({ to: "", cc: "", bcc: "" });
    setComposeDraft({ to: "", subject: "", body: "" });
    setComposeCc([]);
    setComposeBcc([]);
    setLocalDraftId(null);
    setGmailDraftThreading(null);
    setGmailDraftOriginal(null);
    setGmailDraftOriginalRecipients(null);
    setGmailDraftHasAttachments(false);
    setProviderAttachmentFingerprint(null);
    setProviderMessageId(null);
    setComposeMode("new");
    setComposeReplyAll(false);
    updateParams({ compose: null, draftId: null, selectedDraft: null });
  };
  const discardCompose = useCallback(async () => {
    const discardSession = composeSession.current();
    const draftList = captureDrafts();
    if (
      signOutBusy() ||
      !composeSession.isOpen() ||
      discardedComposeSessionRef.current === discardSession
    )
      return;
    const gate = discardGate(pendingDiscardRef.current !== null, {
      autosaving: autosavingRef.current,
      sending: composerIsSending(),
      saving: savingGmailDraftRef.current,
      pendingSend: Boolean(composerPendingSend),
    });
    if (gate === "queue") {
      deferAfterAutosave(
        afterAutosaveRef,
        () => void discardComposeRef.current(),
      );
      return;
    }
    if (gate === "refuse") return;
    const draftToRestore: DiscardedMailDraft = {
      draft: composeDraft,
      cc: composeCc,
      bcc: composeBcc,
      attachments: composeAttachments,
      pendingRecipients,
      mode: composeMode,
      replyAll: composeReplyAll,
      threading: gmailDraftThreading,
      accountEmail: gmailAccountEmail ?? null,
      identity: recoveryIdentity,
      providerSaved: Boolean(localDraftId),
      reminder: composeReminder,
    };
    const close = () => {
      discardedComposeSessionRef.current = discardSession;
      emptyComposer();
      clearDiscardedDraftBatch();
      setDiscardedDraft(gmailDraftHasAttachments ? null : draftToRestore);
      setComposeNotice(t("mail.compose.draftDiscarded"));
    };
    const pending = localDraftId ? null : pendingCreateRef.current;
    if (!localDraftId && !pending) {
      close();
      return;
    }
    if (!gmailCanWrite || !gmailAccountEmail) {
      setComposeNotice(t("mail.compose.discardDraftError"));
      return;
    }
    if (localDraftId && !providerMessageId) {
      setComposeNotice(t("mail.compose.discardDraftError"));
      return;
    }
    if (signOutBusy()) return;
    savingGmailDraftRef.current = true;
    setIsSavingComposeDraft(true);
    const discardIdentity = recoveryIdentity;
    const discardOwner = recovery.getOwner();
    const discardTransaction = {
      identity: discardIdentity,
      generation: discardOwner.generation,
    };
    pendingDiscardRef.current = discardTransaction;
    const originalNavigation = discardNavigationRef.current;
    const originalRoute = {
      compose: "1",
      draftId: searchParams.get("draftId"),
      selectedDraft: searchParams.get("selectedDraft"),
    };
    const isCurrentScope = () =>
      recoveryIdentityRef.current === discardIdentity;
    const ownsComposer = () =>
      recovery.getOwner().generation === discardOwner.generation;
    try {
      let discardId = localDraftId;
      await discardProviderDraft({
        persist: async () => {
          await recovery.persistNow(composeDraft, recoveryDetails);
          if (localDraftId)
            await composeStore.save(
              `provider-recovery:${localDraftId}`,
              composeDraft,
              recoveryDetails,
            );
        },
        hide: () => {
          // Keep an interrupted save recoverable until the provider confirms its identity.
          if (!pending)
            updateParams(
              { compose: null, draftId: null, selectedDraft: null },
              true,
              undefined,
              true,
            );
        },
        remove: async () => {
          if (pending) {
            const replyThread =
              gmailDraftThreading?.threadId ??
              replyBindingRef.current?.threadId ??
              recoveryDetails.contextThreadId;
            if (
              !ownsComposer() ||
              !composeSession.isCurrent(discardSession) ||
              discardNavigationRef.current !== originalNavigation ||
              pendingCreateRef.current !== pending ||
              (composeMode === "reply" && !replyThread)
            )
              throw new Error(t("mail.compose.discardDraftError"));
            // Never replay a create on Discard. The provider may already have saved it.
            const result = await callInteractiveMailAction<{ draftId: string }>(
              "discard-pending-mail-draft",
              {
                accountEmail: gmailAccountEmail,
                clientCreateId: pending.clientCreateId,
                ...(composeMode === "reply" && replyThread
                  ? { threadId: replyThread }
                  : {}),
              },
              { method: "POST", uiOnly: true },
            );
            discardId = result.draftId;
            draftToRestore.providerSaved = true;
            return;
          }
          if (!localDraftId || !providerMessageId)
            throw new Error(t("mail.compose.discardDraftError"));
          await gmailDraftMutation.mutateAsync({
            operation: "delete",
            accountEmail: gmailAccountEmail,
            id: localDraftId,
            expectedMessageId: providerMessageId,
          });
        },
        isCurrentScope,
        ownsComposer,
        hasOriginalNavigation: () =>
          discardNavigationRef.current === originalNavigation,
        onSuccess: async () => {
          if (!discardId) throw new Error(t("mail.compose.discardDraftError"));
          draftList?.forget(discardId);
          await Promise.all(
            discardedProviderRecoveryRecords({
              providerDraftId: discardId,
              discardedOwner: discardOwner,
              currentOwner: recovery.getOwner(),
              currentProviderDraftId: refreshContextRef.current.localDraftId,
            }).map((id) => composeStore.remove(id)),
          );
          if (!isCurrentScope()) return;
          if (session?.email) {
            saveDraftReminder(
              session.email,
              gmailAccountEmail,
              discardId,
              null,
            );
            saveDraftSendLater(
              session.email,
              gmailAccountEmail,
              discardId,
              null,
            );
          }
          setGmailActionError("");
          void invalidateForegroundActionQueries(
            queryClient,
            { queryKey: ["action", "list-gmail-drafts"] },
            true,
            { cancelRefetch: false },
          );
          if (ownsComposer()) close();
        },
        onFailure: (error, restore) => {
          reportGmailActionError(error);
          if (ownsComposer())
            setComposeNotice(
              actionErrorMessage(error) ?? t("mail.compose.discardDraftError"),
            );
          if (restore && !pending)
            updateParams(originalRoute, true, undefined, true);
        },
      });
    } finally {
      if (pendingDiscardRef.current === discardTransaction) {
        pendingDiscardRef.current = null;
        savingGmailDraftRef.current = false;
        setIsSavingComposeDraft(false);
      }
    }
  }, [
    composeSession,
    composeDraft,
    composeCc,
    composeBcc,
    composeAttachments,
    composeMode,
    composeReminder,
    pendingRecipients,
    composeStore.remove,
    composeStore.save,
    recoveryDetails,
    recovery.getOwner,
    recovery.persistNow,
    captureDrafts,
    searchParams,
    gmailCanWrite,
    gmailDraftHasAttachments,
    gmailDraftThreading,
    gmailAccountEmail,
    gmailDraftMutation,
    localDraftId,
    providerMessageId,
    queryClient,
    reportGmailActionError,
    t,
    updateParams,
    recovery.clear,
    recoveryIdentity,
    pendingSend,
    isAutosavingComposeDraft,
    session?.email,
  ]);
  const discardComposeRef = useRef(discardCompose);
  discardComposeRef.current = discardCompose;
  const discardCurrentDraft = useCallback(() => {
    flushSync(() => window.dispatchEvent(new Event(FLUSH_COMPOSE_INPUT)));
    return discardComposeRef.current();
  }, []);
  useEffect(() => {
    const onAgentDraftDiscard = (event: Event) => {
      const target = (event as CustomEvent<AgentDraftDiscard>).detail;
      if (
        gmailAccountEmail?.toLowerCase() === target.accountEmail.toLowerCase()
      )
        captureDrafts()?.forget(target.draftId);
      const current = refreshContextRef.current;
      if (
        current.composeOpen &&
        current.localDraftId === target.draftId &&
        current.gmailAccountEmail?.toLowerCase() ===
          target.accountEmail.toLowerCase()
      )
        void discardComposeRef.current();
    };
    window.addEventListener(AGENT_DRAFT_DISCARD, onAgentDraftDiscard);
    return () =>
      window.removeEventListener(AGENT_DRAFT_DISCARD, onAgentDraftDiscard);
  }, [captureDrafts, gmailAccountEmail]);
  const autosaveProviderDraftRef = useRef(autosaveProviderDraft);
  autosaveProviderDraftRef.current = autosaveProviderDraft;
  const agentSendAttemptRef = useRef<{
    mutationId: string;
    session: number;
    content: string;
  } | null>(null);
  const deleteSentDraft = async (id: string, expectedMessageId: string) => {
    if (!gmailAccountEmail) return;
    const identity = recoveryIdentity;
    const draftList = captureDrafts();
    try {
      await gmailDraftMutation.mutateAsync({
        operation: "delete",
        accountEmail: gmailAccountEmail,
        id,
        expectedMessageId,
      });
      draftList?.forget(id);
    } catch (error) {
      if (
        actionErrorCode(error) !== "gmail_draft_conflict" &&
        recoveryIdentityRef.current === identity
      )
        reportGmailActionError(error);
    }
  };
  const removeRecoveredCopies = async (
    sent: AgentSend,
    keep: string | null,
  ) => {
    for (const id of await composeStore.list()) {
      if (id === keep) continue;
      const saved = await composeStore.read(id);
      if (
        !saved ||
        saved.pendingSend ||
        Object.values(saved.pendingRecipients ?? {}).some((value) =>
          value.trim(),
        ) ||
        (sent.threadId
          ? saved.mode !== "reply" ||
            (saved.threading?.threadId ?? saved.contextThreadId) !==
              sent.threadId
          : saved.mode === "reply" || saved.mode === "forward")
      )
        continue;
      const draft = restoreComposeDraft(saved);
      const held = {
        draft,
        cc: saved.cc,
        bcc: saved.bcc ?? [],
        attachments: saved.attachments ?? [],
      };
      const revisedByAgent =
        (Boolean(sent.threadId) ||
          draft.subject.trim() === sent.subject.trim()) &&
        isSameAddressedMail(
          sent,
          { to: draft.to, cc: saved.cc, draftId: saved.providerDraftId },
          gmailAccountEmail,
        ) &&
        Boolean(
          agentWrite?.holdsWrite({
            ...held,
            attachmentCount: held.attachments.length,
            accountEmail: gmailAccountEmail,
            threadId: sent.threadId ?? null,
            pendingRecipients: { to: "", cc: "", bcc: "" },
          }),
        );
      if (
        !revisedByAgent &&
        !isSentCopy(sent, { ...held, to: parseRecipients(draft.to) ?? [] })
      )
        continue;
      await cleanupComposeStore(id);
      if (
        revisedByAgent &&
        saved.providerDraftId &&
        saved.providerMessageId &&
        gmailAccountEmail
      )
        await deleteSentDraft(saved.providerDraftId, saved.providerMessageId);
    }
  };
  const removeAgentDraft = async (sent: AgentSend) => {
    const write = agentWrite?.lastWrite();
    if (
      !write ||
      !gmailAccountEmail ||
      write.accountEmail !== gmailAccountEmail ||
      !isSameAddressedMail(sent, write, gmailAccountEmail) ||
      (sent.threadId
        ? write.threadId !== sent.threadId || write.kind === "forward"
        : write.threadId !== null ||
          write.subject.trim() !== sent.subject.trim())
    )
      return;
    const draftIds = write.draftId
      ? [write.draftId]
      : (
          await callInteractiveMailAction<GmailDraftsResult>(
            "list-gmail-drafts",
            { accountEmail: gmailAccountEmail },
            { method: "GET", uiOnly: true },
          )
        ).drafts
          .filter((draft) =>
            sent.threadId
              ? draft.threadId === sent.threadId
              : draft.subject.trim() === sent.subject.trim(),
          )
          .map((draft) => draft.draftId);
    const isOpenDraft = (draftId: string) =>
      composeSession.isOpen() &&
      draftIdentityRef.current.localDraftId === draftId;
    const baseSubject = (subject: string) =>
      subject.trim().replace(/^(?:re:\s*)+/i, "");
    for (const draftId of draftIds) {
      if (isOpenDraft(draftId)) continue;
      const saved = await callInteractiveMailAction<GmailDraftDetail>(
        "get-gmail-draft",
        { accountEmail: gmailAccountEmail, id: draftId },
        { method: "GET", uiOnly: true },
      ).catch((error: unknown) => {
        if (actionErrorCode(error) === "gmail_resource_not_found") return null;
        throw error;
      });
      if (!saved || isOpenDraft(draftId)) continue;
      const isAgentText = (
        draft: { to: string; subject: string; body: string },
        held: Pick<
          Parameters<NonNullable<typeof agentWrite>["holdsWrite"]>[0],
          "cc" | "bcc" | "attachmentCount" | "pendingRecipients"
        >,
      ) =>
        Boolean(
          agentWrite?.holdsWrite({
            ...held,
            accountEmail: gmailAccountEmail,
            threadId: write.threadId,
            draft:
              sent.threadId !== undefined &&
              !write.subject.trim() &&
              baseSubject(draft.subject) === baseSubject(sent.subject)
                ? { ...draft, subject: write.subject }
                : draft,
          }),
        );
      const noPending = { to: "", cc: "", bcc: "" };
      if (
        !isAgentText(remoteComposeDraft(saved), {
          cc: saved.cc,
          bcc: saved.bcc,
          attachmentCount: saved.hasAttachments ? 1 : 0,
          pendingRecipients: noPending,
        })
      )
        continue;
      const recoveryKey = `provider-recovery:${draftId}`;
      const kept = await composeStore.read(recoveryKey);
      if (
        kept &&
        !isAgentText(restoreComposeDraft(kept), {
          cc: kept.cc,
          bcc: kept.bcc ?? [],
          attachmentCount: kept.attachments?.length ?? 0,
          pendingRecipients: kept.pendingRecipients ?? noPending,
        })
      )
        continue;
      await cleanupComposeStore(recoveryKey);
      await cleanupComposeStore(`provider:${draftId}`);
      await deleteSentDraft(draftId, saved.messageId);
    }
  };
  const retireAgentSend = async (sent: AgentSend): Promise<boolean> => {
    await Promise.resolve();
    if (sent.outcome === "sent") {
      if (sent.draftId) agentSentDraftIdsRef.current.add(sent.draftId);
      const request = peekMailComposeRequest();
      if (
        request &&
        isSentComposeRequest(sent, {
          ...request,
          compose: request.kind,
          path:
            request.kind === "new"
              ? "/home"
              : `/home?${new URLSearchParams({ thread: request.threadId })}`,
        })
      )
        clearMailComposeRequest();
    }
    flushSync(() => window.dispatchEvent(new Event(FLUSH_COMPOSE_INPUT)));
    const live = liveDraftSnapshotRef.current;
    const atSend = { ...draftIdentityRef.current };
    const liveThreadId =
      live.mode === "reply"
        ? (live.threading?.threadId ??
          replyBindingRef.current?.threadId ??
          threadId)
        : null;
    const isSameMail =
      composeSession.isOpen() &&
      (sent.threadId
        ? liveThreadId === sent.threadId
        : (live.mode === "new" &&
            live.draft.subject.trim() === sent.subject.trim()) ||
          (sent.draftId !== undefined && atSend.localDraftId === sent.draftId));
    const session = composeSession.current();
    const owner = recovery.getOwner();
    if (!isSameMail || !gmailAccountEmail) {
      if (sent.outcome === "unknown") return false;
      await removeRecoveredCopies(
        sent,
        composeSession.isOpen() ? owner.draftId : null,
      );
      await removeAgentDraft(sent);
      return true;
    }
    const unchanged = matchesLiveCopy(sent, live);
    const seqAtClose = savedDraftLogRef.current.seq();
    const settledDraft = async () => {
      while (autosavingRef.current || savingGmailDraftRef.current)
        await new Promise<void>((resolve) =>
          autosaveIdleWaitersRef.current.push(resolve),
        );
      return (
        savedDraftLogRef.current.findForClose({
          session,
          ownerGeneration: owner.generation,
          seqAtClose,
          atClose: atSend,
        }) ?? atSend
      );
    };
    const revisedByAgent =
      !unchanged &&
      isSameAddressedMail(
        sent,
        { to: live.draft.to, cc: live.cc, draftId: atSend.localDraftId },
        gmailAccountEmail,
      ) &&
      Boolean(agentWrite?.readUnchanged());
    if (!unchanged && sent.outcome === "unknown") return false;
    if (!unchanged && !revisedByAgent) {
      if (!atSend.localDraftId) return true;
      const { localDraftId: draftId } = await settledDraft();
      if (!composeSession.isCurrent(session)) return true;
      agentSentDraftRef.current = draftId;
      const edited = liveDraftSnapshotRef.current;
      await autosaveProviderDraftRef.current(
        edited.draft,
        { cc: edited.cc, bcc: edited.bcc },
        { finalAttempt: true },
      );
      return true;
    }
    if (sent.outcome === "unknown") {
      agentSendAttemptRef.current = {
        mutationId: sent.mutationId,
        session,
        content: composeContentKey(live),
      };
      const outgoing = outgoingComposeBody(live.draft);
      const settled = await settledDraft();
      if (!composeSession.isCurrent(session)) return false;
      composerSendRef.current = sent.mutationId;
      addPendingSend({
        mutationId: sent.mutationId,
        accountEmail: gmailAccountEmail,
        composeMode: live.mode,
        markDoneThreadId: null,
        providerDraftId: settled.localDraftId,
        providerMessageId: settled.providerMessageId,
        attachments: live.attachments,
        message: {
          to: sent.to,
          cc: sent.cc,
          bcc: sent.bcc,
          subject: sent.subject,
          ...outgoing,
          ...(live.threading ?? {}),
        },
      });
      setComposeNotice(t("mail.compose.sendStatusUnknown"));
      return true;
    }
    closingComposeSessionRef.current = session;
    for (const [key, entry] of openComposeLocations.current) {
      if (
        key === locationKey ||
        (entry.threadId === threadId &&
          ((entry.draftId &&
            (entry.draftId === atSend.localDraftId ||
              entry.draftId === sent.draftId)) ||
            matchesLiveCopy(sent, entry.snapshot)))
      )
        sentComposeLocations.current.add(key);
    }
    emptyComposer();
    forgetThreadDraft();
    setComposeNotice(t(sentNoticeKey(live.mode, false)));
    const { localDraftId: draftId, providerMessageId: expectedMessageId } =
      await settledDraft();
    await removeRecoveredCopies(sent, null);
    if (owner.draftId) await cleanupComposeStore(owner.draftId);
    if (!draftId || !expectedMessageId) {
      await removeAgentDraft(sent);
      return true;
    }
    forgetThreadDraft(draftId);
    await Promise.all([
      cleanupComposeStore(`provider:${draftId}`),
      cleanupComposeStore(`provider-recovery:${draftId}`),
    ]);
    await deleteSentDraft(draftId, expectedMessageId);
    return true;
  };
  const retireAgentSendRef = useRef(retireAgentSend);
  retireAgentSendRef.current = retireAgentSend;
  const retiringAgentSendRef = useRef(false);
  const pendingAgentSends = agentSends?.sends;
  const pendingAgentSendsRef = useRef(pendingAgentSends);
  pendingAgentSendsRef.current = pendingAgentSends;
  const [agentSendPass, setAgentSendPass] = useState(0);
  const canRetireAgentSend =
    !pendingSend &&
    !isSendingGmail &&
    (composeStore.storageFailed ||
      (composeStore.ready && (!composeOpen || recovery.ready)));
  const markAgentSendHandled = agentSends?.markHandled;
  useEffect(() => {
    if (
      !pendingAgentSends?.length ||
      !markAgentSendHandled ||
      !canRetireAgentSend ||
      retiringAgentSendRef.current
    )
      return;
    retiringAgentSendRef.current = true;
    void (async () => {
      for (const send of pendingAgentSends) {
        const handled = await retireAgentSendRef
          .current(send)
          .catch((error: unknown) => {
            console.error("Retiring the agent's sent copy failed", error);
            return true;
          });
        if (handled) markAgentSendHandled(send);
      }
      retiringAgentSendRef.current = false;
      const seen = new Set(pendingAgentSends);
      if (pendingAgentSendsRef.current?.some((send) => !seen.has(send)))
        setAgentSendPass((pass) => pass + 1);
    })();
  }, [
    pendingAgentSends,
    agentSendPass,
    canRetireAgentSend,
    composeOpen,
    markAgentSendHandled,
    threadId,
  ]);
  const undoDiscard = useCallback(() => {
    if (discardedDraftBatch.length) {
      undoDiscardedDraftBatch();
      return;
    }
    if (
      !discardedDraft ||
      refreshContextRef.current.composeOpen ||
      savingGmailDraftRef.current ||
      sendingGmailRef.current ||
      discardedDraft.identity !== recoveryIdentityRef.current
    )
      return;
    recovery.begin();
    const undoOwner = recovery.getOwner();
    const ownsUndoComposer = () =>
      recovery.getOwner().generation === undoOwner.generation &&
      composeSession.isOpen();
    restoredComposeReminderRef.current = {
      reminder: discardedDraft.reminder ?? null,
    };
    setComposeReminder(discardedDraft.reminder ?? null);
    setComposeAttachments(discardedDraft.attachments);
    setPendingRecipients(discardedDraft.pendingRecipients);
    setComposeDraft(discardedDraft.draft);
    setComposeCc(discardedDraft.cc);
    setComposeBcc(discardedDraft.bcc);
    setDiscardedDraft(null);
    setFocusComposeBody(true);
    setLocalDraftId(null);
    setGmailDraftThreading(discardedDraft.threading);
    setGmailDraftOriginal(null);
    setGmailDraftOriginalRecipients(null);
    setGmailDraftHasAttachments(false);
    setProviderAttachmentFingerprint(null);
    setProviderMessageId(null);
    setComposeMode(discardedDraft.mode);
    setComposeReplyAll(discardedDraft.replyAll);
    setComposeNotice("");
    updateParams({
      compose: "1",
      draftId: null,
      selectedDraft: null,
      destination: "mail",
    });
    if (!discardedDraft.providerSaved) return;
    const accountEmail = discardedDraft.accountEmail;
    const to = parseRecipients(discardedDraft.draft.to);
    if (
      !accountEmail ||
      !gmailCanWrite ||
      !to ||
      (discardedDraft.mode === "reply" && !discardedDraft.threading)
    ) {
      setComposeNotice(t("mail.compose.saveDraftError"));
      return;
    }

    if (signOutBusy()) return;
    savingGmailDraftRef.current = true;
    setIsSavingComposeDraft(true);
    void (async () => {
      const attachments = await encodeMailAttachments(
        discardedDraft.attachments,
      );
      const result = await createDraftReplayingOnce(
        ({ clientCreateId, createRetry }) =>
          gmailDraftMutation.mutateAsync({
            operation: "create",
            clientCreateId,
            ...(createRetry ? { createRetry: true } : {}),
            accountEmail,
            to,
            cc: discardedDraft.cc,
            bcc: discardedDraft.bcc,
            subject: discardedDraft.draft.subject,
            ...outgoingComposeBody(discardedDraft.draft),
            attachments,
            ...(discardedDraft.threading ?? {}),
          }),
        () => crypto.randomUUID(),
        sendRequestOutcomeUnknown,
      );
      if (recoveryIdentityRef.current !== discardedDraft.identity) return;
      if (!("draft" in result) || !result.draft.id)
        throw new Error("The draft save returned no draft ID.");
      const reminderSaved =
        !discardedDraft.reminder ||
        Boolean(
          session?.email &&
          saveDraftReminder(
            session.email,
            accountEmail,
            result.draft.id,
            discardedDraft.reminder,
          ),
        );
      if (ownsUndoComposer()) {
        if (!reminderSaved) skipDraftReminderLoadRef.current = result.draft.id;
        setLocalDraftId(result.draft.id);
        setProviderMessageId(result.draft.messageId ?? null);
        draftIdentityRef.current = {
          localDraftId: result.draft.id,
          providerMessageId: result.draft.messageId ?? null,
        };
        setProviderAttachmentFingerprint(
          result.draft.attachmentFingerprint ?? null,
        );
        setGmailDraftOriginal(discardedDraft.draft);
        setGmailDraftOriginalRecipients({
          cc: discardedDraft.cc,
          bcc: discardedDraft.bcc,
        });
      }
      if (!reminderSaved)
        throw new Error("The draft reminder could not be restored.");
      if (
        discardedDraft.attachments.length &&
        result.draft.messageId &&
        result.draft.attachmentFingerprint
      ) {
        await composeStore.save(
          `provider:${result.draft.id}`,
          discardedDraft.draft,
          {
            cc: discardedDraft.cc,
            bcc: discardedDraft.bcc,
            attachments: discardedDraft.attachments,
            providerDraftId: result.draft.id,
            providerMessageId: result.draft.messageId,
            providerAttachmentFingerprint: result.draft.attachmentFingerprint,
          },
        );
      }
      if (recoveryIdentityRef.current !== discardedDraft.identity) return;
      if (ownsUndoComposer())
        setComposeNotice(t("mail.compose.draftSavedToGmail"));
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
    })()
      .catch(() => {
        if (
          recoveryIdentityRef.current === discardedDraft.identity &&
          ownsUndoComposer()
        )
          setComposeNotice(t("mail.compose.saveDraftError"));
      })
      .finally(() => {
        savingGmailDraftRef.current = false;
        setIsSavingComposeDraft(false);
      });
  }, [
    discardedDraft,
    discardedDraftBatch,
    undoDiscardedDraftBatch,
    session?.email,
    updateParams,
    recovery.begin,
    gmailCanWrite,
    gmailDraftMutation,
    composeStore.save,
    queryClient,
    t,
  ]);
  const finalizeSuccessfulSend = useCallback(
    async (
      attempt: PendingMailSend,
      sentThread?: MailSyncThreadResult,
    ): Promise<boolean> => {
      const identity = recoveryIdentityRef.current;
      const draftList = captureDrafts();
      if (
        !identity ||
        recoveryAccountEmail?.toLowerCase() !==
          attempt.accountEmail.toLowerCase()
      )
        return false;
      if (sentThread && localInbox?.store) {
        const providerThreadId = sentThread.threadId;
        setPendingSentRows?.((rows) =>
          rows.map((row) =>
            row.mutationId === attempt.mutationId
              ? { ...row, providerThreadId }
              : row,
          ),
        );
        try {
          await localInbox.store.applyConfirmedSentThread(sentThread);
        } catch (error) {
          console.warn("Publishing the confirmed Sent thread failed", error);
        }
      } else if (
        !localFirstEnabled &&
        sentThread?.accountEmail.toLowerCase() ===
          attempt.accountEmail.toLowerCase()
      ) {
        const item = sentThread.thread?.item;
        if (
          item?.threadId === sentThread.threadId &&
          item.labels.includes("SENT")
        ) {
          const account = attempt.accountEmail.toLowerCase();
          const sentPage = {
            queryKey: [
              "action",
              "list-inbox-threads",
              { sample: false, searchQuery: GMAIL_FOLDER_SEARCH.sent },
              ...viewerQueryKeyScope,
              "mail",
            ],
            predicate: ({ queryKey: [, , params] }) => {
              const { accountEmail, cursor, splitId } = params as {
                accountEmail?: string;
                cursor?: string;
                splitId?: string;
              };
              return (
                !cursor &&
                (splitId === "inbox" || isDefaultInboxSplitId(splitId)) &&
                accountEmail?.toLowerCase() === account
              );
            },
          } satisfies QueryFilters;
          const publish = (page: InboxThreadsResult | undefined) =>
            page?.source === "gmail" &&
            page.connection.status === "connected" &&
            page.connection.accountEmail.toLowerCase() === account
              ? {
                  ...page,
                  items: [
                    item,
                    ...page.items.filter(
                      (row) => row.threadId !== item.threadId,
                    ),
                  ],
                }
              : page;
          const cache = queryClient.getQueryCache();
          // Let a cold read provide the real page and cursor before adding the delivery.
          for (const query of cache.findAll({
            ...sentPage,
            fetchStatus: "fetching",
          })) {
            if (query.state.data !== undefined) continue;
            void query.promise?.then(
              () => {
                if (
                  recoveryIdentityRef.current === identity &&
                  cache.get(query.queryHash) === query
                )
                  queryClient.setQueryData<InboxThreadsResult>(
                    query.queryKey,
                    publish,
                  );
              },
              () => {
                // The inbox query owns the read error.
              },
            );
          }
          // A warm read started before delivery can still return the old page.
          const warmSentPage: QueryFilters = {
            ...sentPage,
            predicate: (query) =>
              query.state.data !== undefined && sentPage.predicate(query),
          };
          await queryClient.cancelQueries(warmSentPage);
          if (recoveryIdentityRef.current !== identity) return false;
          queryClient.setQueriesData<InboxThreadsResult>(warmSentPage, publish);
        }
      }
      setPendingSentRows?.((rows) =>
        rows.some((row) => row.mutationId === attempt.mutationId)
          ? rows.filter((row) => row.mutationId !== attempt.mutationId)
          : rows,
      );

      const targetThreadId = attempt.message?.threadId;
      if (targetThreadId && localInbox?.store) {
        try {
          await localInbox.store.discardBody(targetThreadId);
        } catch (error) {
          console.warn("Discarding the pre-reply cached body failed", error);
        }
      }
      if (recoveryIdentityRef.current !== identity) return false;
      setGmailActionError("");
      if (localFirstEnabled && localInbox?.store) {
        void localInbox.refetch().catch((error) => {
          if (recoveryIdentityRef.current === identity)
            reportGmailActionError(error);
        });
      }
      let markedDone = attempt.markDoneThreadId === null;
      if (attempt.markDoneThreadId) {
        try {
          if (mailOutbox) {
            const archive = await mailOutbox.enqueue({
              type: "archive",
              threadIds: [attempt.markDoneThreadId],
            });
            await mailOutbox.flushPending();
            await mailOutbox.flushServerOutbox([archive.clientMutationId]);
            const readback = await gmailSendStatus.mutateAsync({
              accountEmail: attempt.accountEmail,
              clientMutationIds: [archive.clientMutationId],
            });
            markedDone = readback.items.some(
              (item) =>
                item.clientMutationId === archive.clientMutationId &&
                item.status === "completed",
            );
          } else {
            const result = await callInteractiveMailAction<{
              status: string;
            }>(
              "manage-gmail-thread",
              {
                accountEmail: attempt.accountEmail,
                operation: {
                  type: "archive",
                  threadIds: [attempt.markDoneThreadId],
                },
              },
              { method: "POST" },
            );
            markedDone = result.status === "completed";
          }
        } catch (error) {
          if (recoveryIdentityRef.current === identity)
            reportGmailActionError(error);
        }
      }
      let draftRemoved = !attempt.providerDraftId;
      if (attempt.providerDraftId) {
        if (
          gmailAccountEmail?.toLowerCase() ===
          attempt.accountEmail.toLowerCase()
        )
          draftList?.forget(attempt.providerDraftId);
        try {
          await gmailDraftMutation.mutateAsync({
            operation: "delete",
            accountEmail: attempt.accountEmail,
            id: attempt.providerDraftId,
            ...(attempt.providerMessageId
              ? { expectedMessageId: attempt.providerMessageId }
              : {}),
          });
          draftRemoved = true;
        } catch (error) {
          draftRemoved = false;
          if (recoveryIdentityRef.current === identity)
            reportGmailActionError(error);
        }
      }
      if (recoveryIdentityRef.current !== identity) return false;
      if (attempt.providerDraftId) {
        await cleanupComposeStore(`provider:${attempt.providerDraftId}`);
        await cleanupComposeStore(
          `provider-recovery:${attempt.providerDraftId}`,
        );
      }
      if (attempt.providerDraftId && session?.email)
        saveDraftReminder(
          session.email,
          attempt.accountEmail,
          attempt.providerDraftId,
          null,
        );
      const send = activeSendsRef.current.get(attempt.mutationId);
      const agentAttempt = agentSendAttemptRef.current;
      if (agentAttempt?.mutationId === attempt.mutationId)
        flushSync(() => window.dispatchEvent(new Event(FLUSH_COMPOSE_INPUT)));
      const closeComposer =
        agentAttempt?.mutationId === attempt.mutationId
          ? composeSession.isCurrent(agentAttempt.session) &&
            agentAttempt.content ===
              composeContentKey(liveDraftSnapshotRef.current)
          : send
            ? composerSendRef.current === attempt.mutationId
            : shouldFinalizeCloseComposer({
                composeOpen: composeSession.isOpen(),
                attemptProviderDraftId: attempt.providerDraftId,
                currentLocalDraftId: draftIdentityRef.current.localDraftId,
              });
      if (send?.recoveryDraftId) void cleanupComposeStore(send.recoveryDraftId);
      if (closeComposer) {
        setComposeReminder(null);
        setLocalDraftId(null);
        recovery.clear();
      }
      clearPendingSend(attempt.mutationId);
      const sent = t(
        sentNoticeKey(
          attempt.composeMode,
          attempt.markDoneThreadId !== null && markedDone,
        ),
      );
      setComposeNotice(
        !markedDone
          ? `${sent} ${t("mail.compose.gmailActionError")}`
          : draftRemoved
            ? sent
            : `${sent} ${t("mail.compose.discardDraftError")}`,
      );
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
      if (closeComposer) {
        updateParams({ compose: null, draftId: null, selectedDraft: null });
      }
      return true;
    },
    [
      gmailDraftMutation.mutateAsync,
      cleanupComposeStore,
      captureDrafts,
      gmailAccountEmail,
      queryClient,
      recovery.clear,
      recoveryAccountEmail,
      session?.email,
      reportGmailActionError,
      t,
      updateParams,
      mailOutbox?.enqueue,
      mailOutbox?.flushPending,
      mailOutbox?.flushServerOutbox,
      gmailSendStatus.mutateAsync,
      localFirstEnabled,
      localInbox?.refetch,
      localInbox?.store,
      viewerQueryKeyScope,
    ],
  );
  const currentThreadIdRef = useRef(threadId);
  currentThreadIdRef.current = threadId;
  const gmailThreadRefetchRef = useRef(gmailThreadQuery.refetch);
  gmailThreadRefetchRef.current = gmailThreadQuery.refetch;
  const [replyRefreshFailure, setReplyRefreshFailure] = useState<{
    owner: ReplyRefreshOwner;
    actor: { key: string };
    threadId: string;
    verification: ReplyVerification;
  } | null>(null);
  const replyRefreshFailureRef = useRef(replyRefreshFailure);
  replyRefreshFailureRef.current = replyRefreshFailure;
  const replyActorKey = `${undoScope}|${sessionStatus}|${gmailCanWrite}|${threadId ?? ""}`;
  const replyActorRef = useRef<{ key: string }>({ key: replyActorKey });
  const replyRefreshSequencerRef = useRef(createReplyRefreshSequencer());
  const [replyActorKeyState, setReplyActorKeyState] = useState(replyActorKey);
  const [replyComposeOpenState, setReplyComposeOpenState] =
    useState(composeOpen);
  if (replyActorRef.current.key !== replyActorKey) {
    replyActorRef.current = { key: replyActorKey };
    replyRefreshFailureRef.current = null;
    replyRefreshSequencerRef.current.next(replyActorRef.current);
  }
  if (replyActorKeyState !== replyActorKey) {
    setReplyActorKeyState(replyActorKey);
    setReplyRefreshFailure(null);
  }
  if (replyComposeOpenState !== composeOpen) {
    setReplyComposeOpenState(composeOpen);
    if (composeOpen) {
      replyActorRef.current = { key: replyActorKey };
      replyRefreshFailureRef.current = null;
      replyRefreshSequencerRef.current.next(replyActorRef.current);
      setReplyRefreshFailure(null);
    }
  }
  const refreshCompletedReply = useCallback(
    (
      targetThreadId: string,
      verification: ReplyVerification,
      actor: { key: string },
    ) => {
      if (replyActorRef.current !== actor) return;
      const owner = replyRefreshSequencerRef.current.next(actor);

      replyRefreshFailureRef.current = null;
      setReplyRefreshFailure(null);

      return refreshThreadAfterReply({
        refetch: () => gmailThreadRefetchRef.current(),
        stillSelected: () =>
          replyActorRef.current === actor &&
          replyRefreshSequencerRef.current.isCurrent(owner, actor) &&
          currentThreadIdRef.current === targetThreadId,
        hasSentMessage: (detail) =>
          verifyReplyForThread(detail, verification, targetThreadId),
        onFailure: () => {
          if (
            replyActorRef.current !== actor ||
            !replyRefreshSequencerRef.current.isCurrent(owner, actor) ||
            currentThreadIdRef.current !== targetThreadId
          )
            return;
          const descriptor = {
            owner,
            actor,
            threadId: targetThreadId,
            verification,
          };
          replyRefreshFailureRef.current = descriptor;
          setReplyRefreshFailure(descriptor);
        },
      });
    },
    [],
  );
  const completeReplySend = useCallback(
    (
      attempt: PendingMailSend,
      sentMessageId: string | null | undefined,
      actor: { key: string },
    ) => {
      const send = activeSendsRef.current.get(attempt.mutationId);
      if (send?.scope === recoveryIdentityRef.current) {
        if (send.overlayId)
          optimisticSend.confirm(send.overlayId, sentMessageId ?? undefined);
        forgetActiveSend(attempt.mutationId);
      }
      const message = attempt.message;
      if (message?.threadId === undefined) return;

      const expected = message.inReplyToRfc822Id
        ? {
            fromEmail: message.from?.trim() || attempt.accountEmail,
            bodyText: message.bodyText,
            inReplyTo: message.inReplyToRfc822Id,
          }
        : undefined;
      const verification = replyVerificationForAttempt({
        sentMessageId,
        baselineMessageIds: attempt.replyBaselineMessageIds,
        expected,
      });
      const targetThreadId = message.threadId;
      void refreshCompletedReply(targetThreadId, verification, actor);
    },
    [refreshCompletedReply, forgetActiveSend, optimisticSend.confirm],
  );
  const completeReplySendRef = useRef(completeReplySend);
  completeReplySendRef.current = completeReplySend;
  const dismissReplyRefresh = useCallback(() => {
    replyRefreshFailureRef.current = null;
    setReplyRefreshFailure(null);

    replyRefreshSequencerRef.current.next(replyActorRef.current);
  }, []);
  const retryReplyRefresh = useCallback(() => {
    const failure = replyRefreshFailureRef.current;
    const sequencer = replyRefreshSequencerRef.current;
    if (
      !shouldRetryReplyRefresh({
        failure,
        liveActor: replyActorRef.current,
        isCurrentOwner: (owner) =>
          sequencer.isCurrent(owner, replyActorRef.current),
      })
    ) {
      replyRefreshFailureRef.current = null;
      setReplyRefreshFailure(null);
      return;
    }
    const consumed = consumeReplyRefreshFailure(replyRefreshFailureRef);
    setReplyRefreshFailure(null);
    if (!consumed) return;

    void refreshCompletedReply(
      consumed.threadId,
      consumed.verification,
      consumed.actor,
    );
  }, [refreshCompletedReply]);
  const sendStatusRef = useRef(gmailSendStatus.mutateAsync);
  const sendMutationRef = useRef(gmailSendMutation.mutateAsync);
  const cancelQueuedSendRef = useRef(gmailCancelQueuedSend.mutateAsync);
  const finalizeSendRef = useRef(finalizeSuccessfulSend);
  const sendErrorTextRef = useRef(t("mail.compose.gmailActionError"));
  const reminderRecoveryNotice = `${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`;
  const reminderRecoveryNoticeRef = useRef(reminderRecoveryNotice);
  reminderRecoveryNoticeRef.current = reminderRecoveryNotice;
  sendStatusRef.current = gmailSendStatus.mutateAsync;
  sendMutationRef.current = gmailSendMutation.mutateAsync;
  cancelQueuedSendRef.current = gmailCancelQueuedSend.mutateAsync;
  finalizeSendRef.current = finalizeSuccessfulSend;
  sendErrorTextRef.current = t("mail.compose.gmailActionError");
  useEffect(() => {
    if (
      !pendingSend ||
      isSendingGmail ||
      recoveryAccountEmail?.toLowerCase() !==
        pendingSend.accountEmail.toLowerCase()
    )
      return;
    if (foregroundSendOnly) {
      setSendProgress(null);
      setSendRetryAllowed(true);
      return;
    }

    const attempt = pendingSend;
    const completionActor = replyActorRef.current;
    const controller = new AbortController();
    const isCancelled = () => controller.signal.aborted;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      setIsCheckingSend(true);
      let queued = false;
      try {
        const response = await sendStatusRef.current({
          accountEmail: attempt.accountEmail,
          clientMutationIds: [attempt.mutationId],
        });
        if (!!isCancelled()) return;
        const item = response.items.find(
          (item) => item.clientMutationId === attempt.mutationId,
        );
        let status: string | undefined = item?.status;
        let errorCode = item?.lastErrorCode;
        let sentMessageId: string | undefined = item?.sentMessageId;
        if (
          status === "queued" &&
          attempt.message &&
          Array.isArray(attempt.attachments)
        ) {
          queued = true;
          setSendRetryAllowed(false);
          const message = attempt.message;
          const files = await encodeMailAttachments(attempt.attachments);
          if (!!isCancelled()) return;

          const resumed = await runReservedProviderWrite({
            liveProviderWrites: liveProviderWritesRef,
            isSignOutBusy: signOutBusy,
            write: () =>
              sendMutationRef.current({
                accountEmail: attempt.accountEmail,
                clientMutationId: attempt.mutationId,
                ...(attempt.reminder ? { reminder: attempt.reminder } : {}),
                message: {
                  ...message,
                  ...(files.length ? { attachments: files } : {}),
                },
              }),
          });
          if (!resumed.started) return;
          if (!!isCancelled()) return;
          status = resumed.value.result?.status ?? resumed.value.status;
          errorCode = resumed.value.result?.errorCode;
          sentMessageId = resumed.value.result?.sentMessageId;
        }
        if (status === "completed") {
          const finalized = await runReservedProviderWrite({
            liveProviderWrites: liveProviderWritesRef,
            isSignOutBusy: signOutBusy,
            write: () => finalizeSendRef.current(attempt),
          });

          if (!finalized.started) return;
          if (finalized.value) {
            completeReplySendRef.current(
              attempt,
              sentMessageId,
              completionActor,
            );

            if (attempt.reminder)
              setComposeNotice(
                (notice) => `${notice} ${reminderRecoveryNoticeRef.current}`,
              );
          }
        } else if (status === "failed" || status === "cancelled") {
          failSend(attempt.mutationId, errorCode);
        } else if (
          (status === "queued" &&
            pendingSend.message &&
            Array.isArray(pendingSend.attachments)) ||
          status === "processing" ||
          status === "scheduled" ||
          status === "retrying"
        ) {
          setSendProgress((previous) =>
            status === "retrying" || (status === "queued" && errorCode)
              ? "retrying"
              : (previous ?? "sending"),
          );
          statusReadFailuresRef.current = 0;
          setSendRetryAllowed(false);
          timer = setTimeout(() => void check(), 25_000);
        } else if (
          shouldReleaseUnrecordedSend({
            status,
            rejectedMutationId: sendRequestRejectedRef.current,
            mutationId: attempt.mutationId,
          })
        ) {
          sendRequestRejectedRef.current = null;
          const released = activeSendsRef.current.get(attempt.mutationId);
          if (released)
            releasedSendsRef.current.push({
              mutationId: attempt.mutationId,
              content: released.content,
              generation:
                composerSendRef.current === attempt.mutationId
                  ? recovery.getOwner().generation
                  : null,
              draftId: attempt.providerDraftId,
            });
          endUnsentSend(attempt.mutationId)?.();
          setComposeNotice(t("mail.compose.sendNotSent"));
          return;
        } else {
          setSendProgress(null);
          statusReadFailuresRef.current += 1;
          setSendRetryAllowed(
            statusReadFailureAllowsRetry(statusReadFailuresRef.current),
          );
          timer = setTimeout(() => void check(), 25_000);
        }
      } catch (error) {
        if (!isCancelled()) setSendProgress(null);
        if (
          !isCancelled() &&
          queued &&
          actionErrorCode(error) === "gmail_write_scope_required"
        ) {
          try {
            const cancelled = await runReservedProviderWrite({
              liveProviderWrites: liveProviderWritesRef,
              isSignOutBusy: signOutBusy,
              write: () =>
                cancelQueuedSendRef.current({
                  accountEmail: pendingSend.accountEmail,
                  clientMutationIds: [pendingSend.mutationId],
                  clientSendMutationIds: [pendingSend.mutationId],
                }),
            });
            if (!cancelled.started || !!isCancelled()) return;
            if (
              cancelled.value.results.some(
                (item) =>
                  item.clientMutationId === pendingSend.mutationId &&
                  item.status === "cancelled",
              )
            ) {
              endUnsentSend(attempt.mutationId)?.();
              setComposeNotice(
                actionErrorMessage(error) ?? sendErrorTextRef.current,
              );
              return;
            }
          } catch {}
        }
        if (!isCancelled()) {
          statusReadFailuresRef.current += 1;
          setSendRetryAllowed(
            statusReadFailureAllowsRetry(statusReadFailuresRef.current),
          );
          timer = setTimeout(() => void check(), 25_000);
        }
      } finally {
        if (!isCancelled()) setIsCheckingSend(false);
      }
    };
    void check();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [pendingSend, isSendingGmail, recoveryAccountEmail, foregroundSendOnly]);
  useEffect(() => {
    if (!recoveryIdentity || !recoveryAccountEmail) return;
    const handoff = readDetachedSendHandoff(
      recoveryIdentity,
      recoveryAccountEmail,
    );
    if (!handoff) return;
    const attempt = handoffToPendingSend(handoff);
    let active = true;
    const isActive = () => active;
    let pollCount = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const response = await sendStatusRef.current({
          accountEmail: handoff.accountEmail,
          clientMutationIds: [handoff.mutationId],
        });
        if (!isActive() || recoveryIdentityRef.current !== handoff.scope)
          return;
        const item = response.items.find(
          (entry) => entry.clientMutationId === handoff.mutationId,
        );
        const status = item?.status;
        if (status === "completed") {
          clearDetachedSendHandoff(handoff.mutationId);
          const finalized = await runReservedProviderWrite({
            liveProviderWrites: liveProviderWritesRef,
            isSignOutBusy: signOutBusy,
            write: () => finalizeSendRef.current(attempt),
          });
          if (
            !isActive() ||
            !finalized.started ||
            recoveryIdentityRef.current !== handoff.scope
          )
            return;
          if (finalized.value && handoff.threadId) {
            void invalidateForegroundActionQueries(
              queryClient,
              { queryKey: ["action", "get-gmail-thread"] },
              true,
              { cancelRefetch: false },
            );
            completeReplySendRef.current(
              attempt,
              item?.sentMessageId,
              replyActorRef.current,
            );
          }
          return;
        }
        if (status === "failed" || status === "cancelled") {
          clearDetachedSendHandoff(handoff.mutationId);
          showSendFailure(item?.lastErrorCode);
          return;
        }
      } catch (error) {
        if (!isActive()) return;
        if (isDetachedSendHandoffExpired(handoff)) {
          clearDetachedSendHandoff(handoff.mutationId);
          reportGmailActionError(error);
          return;
        }
      }
      if (!isActive()) return;
      if (isDetachedSendHandoffExpired(handoff)) {
        clearDetachedSendHandoff(handoff.mutationId);
        return;
      }
      pollCount += 1;
      timer = setTimeout(
        () => void check(),
        detachedSendPollDelayMs(pollCount),
      );
    };
    void check();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [
    recoveryIdentity,
    recoveryAccountEmail,
    queryClient,
    showSendFailure,
    reportGmailActionError,
    signOutBusy,
  ]);
  const agentSendsUnread = !sampleMode && agentSends?.unread === true;
  const refusedUnreadRef = useRef(false);
  const mayHaveBeenSentByAgent = () => {
    if (!agentSendsUnread || !restoredTextRef.current) return false;
    refusedUnreadRef.current = true;
    setComposeNotice(t("mail.compose.sendStatusUnknown"));
    return true;
  };
  useEffect(() => {
    if (agentSendsUnread || !refusedUnreadRef.current) return;
    refusedUnreadRef.current = false;
    setComposeNotice((notice) =>
      notice === t("mail.compose.sendStatusUnknown") ? "" : notice,
    );
  }, [agentSendsUnread, setComposeNotice, t]);
  const sendLocal = (
    draft: Parameters<ComponentProps<typeof LocalCompose>["onSendLocal"]>[0],
    recipients: Parameters<
      ComponentProps<typeof LocalCompose>["onSendLocal"]
    >[1],
    markDone = false,
    attachments: File[] = [],
  ) => {
    if (signOutBusy() || isChangingAccount || mayHaveBeenSentByAgent()) return;
    const gate = sendGate({
      autosaving: autosavingRef.current,
      sending: composerIsSending(),
      saving: savingGmailDraftRef.current,
      pendingSend: Boolean(composerPendingSend),
    });
    if (gate === "refuse") return;
    const awaitAutosave = gate === "queue";
    if (
      !recipients.to.length &&
      !recipients.cc.length &&
      !recipients.bcc.length
    ) {
      setComposeNotice(t("mail.compose.invalidRecipient"));
      return;
    }
    if (sampleMode) {
      finishSimulatedSend({
        markDone,
        selectedItem,
        composeReminder,
        updateThreadTriage,
        setComposeReminder,
        setLocalDraftId,
        clearRecovery: () => recovery.clear(),
        setComposeNotice,
        notice: t("mail.compose.simulatedSendNotice"),
        updateParams,
      });
      return;
    }
    if (!gmailConnected) {
      setComposeNotice(t("mail.workspace.noAccountConnected"));
      return;
    }
    if (!gmailCanWrite || !gmailAccountEmail) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    if (localDraftId && gmailDraftHasAttachments) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    if (
      draftIdentityRef.current.localDraftId &&
      !draftIdentityRef.current.providerMessageId
    ) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    const threading =
      composeMode === "reply"
        ? (gmailDraftThreading ??
          replyBindingRef.current?.threading ??
          getReplyThreading(selectedItem, threadId))
        : null;
    if (composeMode === "reply" && !threading) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }

    const subject =
      composeMode === "reply"
        ? replyFallbackSubject(
            draft.subject,
            replyBindingRef.current?.threadId === threading?.threadId
              ? replyBindingRef.current?.subject
              : selectedItem?.threadId === threading?.threadId
                ? selectedItem?.subject
                : "",
          )
        : draft.subject;
    if (attachments.length > 100) {
      setActiveSendFailure(attachmentsTooLargeAlert());
      return;
    }
    const scope = recoveryIdentity;
    const draftList = captureDrafts();
    const sentThreadId = threading?.threadId ?? null;
    const sentMessageId = `pending-${crypto.randomUUID()}`;
    const outgoingBody = outgoingComposeBody(draft);
    if (scope) {
      setPendingSentRows?.((rows) => [
        {
          id: sentMessageId,
          subject,
          recipients: recipients.to.join(", "),
          snippet: outgoingBody.bodyText.slice(0, 200),
          scope,
          mutationId: null,
        },
        ...rows.filter((row) => row.scope === scope),
      ]);
    }
    const overlayId = sentThreadId
      ? optimisticSend.stage({
          threadId: sentThreadId,
          consumedMessageId: draftIdentityRef.current.providerMessageId,
          message: {
            id: sentMessageId,
            from: session?.name || recipients.from || gmailAccountEmail,
            fromEmail: recipients.from || gmailAccountEmail,
            to: recipients.to.join(", "),
            cc: recipients.cc.join(", "),
            bcc: recipients.bcc.join(", "),
            subject,
            date: new Date().toISOString(),
            ...outgoingBody,
            ...(draft.bodyHtml
              ? {
                  untrustedBodyHtml: draft.bodyHtml,
                  htmlStatus: "available" as const,
                }
              : {}),
            inSent: true,
            labelIds: ["SENT"],
            ...(threading?.inReplyToRfc822Id
              ? { inReplyTo: threading.inReplyToRfc822Id }
              : {}),
          },
        })
      : null;

    const atClick = { ...draftIdentityRef.current };
    const content = JSON.stringify([
      sentThreadId,
      recipients.to,
      recipients.cc,
      recipients.bcc,
      subject,
      draft.body,
      attachments.map(({ name, size, lastModified }) => [
        name,
        size,
        lastModified,
      ]),
    ]);
    const mutationId = nextSendMutationId(
      releasedSendFor(releasedSendsRef.current, {
        content,
        generation: recovery.getOwner().generation,
        draftId: atClick.localDraftId,
      }),
      () => crypto.randomUUID(),
    );
    let sentDraftId = atClick.localDraftId;
    let sentMessageIdAtProvider = atClick.providerMessageId;
    const clickSession = composeSession.current();
    const seqAtClick = savedDraftLogRef.current.seq();
    const sendOwner = recovery.getOwner();
    const settleDraftIdentity = async () => {
      const settled = await settleSendDraftIdentity({
        atClick,
        session: clickSession,
        seqAtClick,
        log: savedDraftLogRef.current,
        waitForSaveIdle: async () => {
          while (autosavingRef.current || savingGmailDraftRef.current)
            await new Promise<void>((resolve) =>
              autosaveIdleWaitersRef.current.push(resolve),
            );
        },
      });
      const changed =
        settled.localDraftId !== sentDraftId ||
        settled.providerMessageId !== sentMessageIdAtProvider;
      sentDraftId = settled.localDraftId;
      sentMessageIdAtProvider = settled.providerMessageId;
      if (sentDraftId) draftList?.forget(sentDraftId);
      const send = activeSendsRef.current.get(mutationId);
      if (send) send.providerDraftId = sentDraftId;
      if (changed && overlayId)
        optimisticSend.consume(overlayId, sentMessageIdAtProvider);
      return changed;
    };
    let recoveryWrite: Promise<unknown> = Promise.resolve();
    const persistSentDraft = (attempt: PendingMailSend | null) => {
      const details = {
        ...recoveryDetails,
        providerDraftId: sentDraftId,
        providerMessageId: sentMessageIdAtProvider,
        cc: recipients.cc,
        bcc: recipients.bcc,
        attachments,
        pendingRecipients: { to: "", cc: "", bcc: "" },
        pendingSend: attempt,
      };
      const write = recovery.persistForOwner(sendOwner, draft, details);
      recoveryWrite = write.catch(() => undefined);
      return write;
    };
    const restoreDraft = (navigate: typeof updateParams, notice?: string) => {
      if (recoveryIdentityRef.current !== scope) return;
      recovery.begin();
      const { generation } = recovery.getOwner();
      unsavedRestoreRef.current = sentDraftId ? null : generation;
      for (const released of releasedSendsRef.current)
        if (released.mutationId === mutationId)
          released.generation = generation;
      if (activeSendsRef.current.has(mutationId))
        composerSendRef.current = mutationId;
      else if (sendOwner.draftId)
        setReplacedRecovery({
          generation,
          draftId: sendOwner.draftId,
          written: recoveryWrite,
        });
      const draftUnchanged =
        sentMessageIdAtProvider === atClick.providerMessageId;
      setGmailDraftOriginal(draftUnchanged ? gmailDraftOriginal : null);
      setGmailDraftOriginalRecipients(
        draftUnchanged ? gmailDraftOriginalRecipients : null,
      );
      setGmailDraftHasAttachments(false);
      setProviderAttachmentFingerprint(providerAttachmentFingerprint);
      setComposeReplyAll(composeReplyAll);
      acknowledgedDraftRef.current = null;
      if (sentThreadId && sentDraftId)
        threadDraftRef.current = {
          threadId: sentThreadId,
          draftId: sentDraftId,
        };
      setComposeDraft(draft);
      setComposeCc(recipients.cc);
      setComposeBcc(recipients.bcc);
      setComposeFrom(recipients.from ?? null);
      setComposeAttachments(attachments);
      setComposeMode(composeMode);
      setLocalDraftId(sentDraftId);
      setProviderMessageId(sentMessageIdAtProvider);
      setGmailDraftThreading(threading);
      restoredSendDraftGateRef.current.mark(sentDraftId);
      restoredComposeReminderRef.current = { reminder: composeReminder };
      setComposeReminder(composeReminder);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setAutoFocusComposeRecipient(false);
      setFocusReplySubject(false);
      setFocusComposeBody(true);
      setFocusedComposerField("body");
      if (notice) setComposeNotice(notice);
      setSendClosedLocationKey(null);
      navigate({
        compose: "1",
        thread: sentThreadId,
        selected: sentThreadId,
        draftId: sentDraftId,
        selectedDraft: null,
      });
    };
    const restore = (notice?: string) => {
      if (recoveryIdentityRef.current !== scope) return;
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
      setComposeNotice("");
      const open = () =>
        setDraftToRestore({
          open: (navigate) => restoreDraft(navigate, notice),
        });
      if (awaitAutosave) void settleDraftIdentity().then(open);
      else open();
    };
    activeSendsRef.current.set(mutationId, {
      scope,
      overlayId,
      session: clickSession,
      recoveryDraftId: sendOwner.draftId,
      providerDraftId: sentDraftId,
      content,
      restore: () => restore(),
    });
    if (sentDraftId) draftList?.forget(sentDraftId);
    composerSendRef.current = mutationId;
    if (threadDraftRef.current?.threadId === sentThreadId)
      threadDraftRef.current = null;
    setArchiveUndo(null);
    setArchiveUndoError("");
    setComposeNotice("");
    setSendStatusDismissed(false);
    let requestStarted = false;
    const flushState: {
      cancelled: boolean;
      entry: DetachedSendFlushEntry | null;
    } = {
      cancelled: false,
      entry: null,
    };
    const isSendStopped = () =>
      flushState.cancelled || Boolean(flushState.entry?.flushed);
    const cancelFlushEntry = () => {
      setPendingSentRows?.((rows) =>
        rows.filter((row) => row.id !== sentMessageId),
      );
      if (flushState.entry) {
        flushState.entry.cancelled = true;
        if (detachedSendFlushRef.current === flushState.entry) {
          detachedSendFlushRef.current = null;
        }
      }
      clearDetachedSendHandoff(mutationId);
    };
    let undoSend: (notice?: string) => void = () => {};
    const proceedAfterUndo = new Promise<boolean>((resolve) => {
      undoSend = (notice) => {
        flushState.cancelled = true;
        cancelFlushEntry();
        endUnsentSend(mutationId);
        restore(notice);
        resolve(false);
      };
      holdDetached({
        run: () => resolve(true),
        sendId: sentMessageId,
        markDone,
        deadline: createUndoSendDeadline(),
        undo: () =>
          undoSend(
            t(
              markDone
                ? "mail.compose.sendingUndoneMarkDone"
                : "mail.compose.sendingUndone",
            ),
          ),
        scope,
        cancel: () => {
          flushState.cancelled = true;
          cancelFlushEntry();
          resolve(false);
        },
      });
    });
    composeContext.restore(recoveryDetails);
    setSendClosedLocationKey(locationKey);
    updateParams(
      { compose: null, draftId: null, selectedDraft: null },
      true,
      undefined,
      true,
    );
    if (markDone && sentThreadId) leaveOpenThread(sentThreadId);
    else if (sentThreadId) {
      setFocusedThreadMessage({
        threadId: sentThreadId,
        messageId: sentMessageId,
      });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>(
              `[data-thread-message-focus="${sentMessageId}"]`,
            )
            ?.focus();
        }),
      );
    }
    let holdingSendLock = true;
    acquireActiveSend();
    setActiveSendFailure(null);
    const sendIdentity = recoveryIdentity;

    const replyActor = replyActorRef.current;
    const prepareSendAttempt = (
      encodedAttachments: Awaited<ReturnType<typeof encodeMailAttachments>>,
    ) => {
      const message = {
        to: recipients.to,
        cc: recipients.cc,
        bcc: recipients.bcc,
        subject,
        ...withReplyQuote(
          outgoingComposeBody(draft),
          composeMode === "reply" ? threadMessages : undefined,
          threading,
          locale,
          replyQuoteTimeZone,
        ),
        ...(recipients.from ? { from: recipients.from } : {}),
        ...(sentDraftId && sentMessageIdAtProvider
          ? {
              expectedDraft: {
                id: sentDraftId,
                messageId: sentMessageIdAtProvider,
              },
            }
          : {}),
        ...(threading ?? {}),
      };
      const outgoing = {
        ...message,
        ...(encodedAttachments.length
          ? { attachments: encodedAttachments }
          : {}),
      };

      const valid = GmailSendMessageSchema.safeParse(outgoing).success;
      const attempt: PendingMailSend = {
        mutationId,
        accountEmail: gmailAccountEmail,
        composeMode,
        markDoneThreadId: sendThreadToMarkDone({
          markDone,
          composeMode,
          replyThreadId: threading?.threadId,
          sourceThreadId: selectedItem?.threadId ?? threadId,
        }),
        providerDraftId: sentDraftId,
        providerMessageId: sentMessageIdAtProvider,
        ...(composeReminder
          ? {
              reminder: {
                until: composeReminder.scheduledAt.toISOString(),
                replyRule: composeReminder.condition,
              },
            }
          : {}),
        attachments,

        replyBaselineMessageIds:
          composeMode === "reply" && threading?.threadId
            ? captureReplyBaseline(
                isInboxThreadDetail(readyGmailDetail)
                  ? readyGmailDetail
                  : undefined,
                threading.threadId,
              )
            : undefined,
        message,
      };
      return { outgoing, attempt, valid };
    };
    const armFlushEntry = (
      outgoing: ReturnType<typeof prepareSendAttempt>["outgoing"],
      attempt: PendingMailSend,
    ) => {
      if (!scope || flushState.cancelled) return;
      setPendingSentRows?.((rows) =>
        rows.map((row) =>
          row.id === sentMessageId
            ? { ...row, mutationId: attempt.mutationId }
            : row,
        ),
      );
      flushState.entry = {
        scope,
        accountEmail: gmailAccountEmail,
        attempt,
        outgoing,
        cancelled: false,
        flushed: false,
        persistFallbackPendingSend: () => {
          void persistSentDraft(attempt);
        },
      };
      const held = detachedHoldRef.current;
      if (!held || held.sendId === sentMessageId)
        detachedSendFlushRef.current = flushState.entry;
    };
    const preparedSync =
      !awaitAutosave && attachments.length === 0
        ? prepareSendAttempt([])
        : null;
    if (preparedSync?.valid) {
      armFlushEntry(preparedSync.outgoing, preparedSync.attempt);
    }
    void (async () => {
      let prepared = preparedSync;
      let encodedForSend: Awaited<ReturnType<typeof encodeMailAttachments>> =
        [];
      if (!prepared) {
        if (awaitAutosave) {
          await settleDraftIdentity();
          if (
            flushState.cancelled ||
            recoveryIdentityRef.current !== sendIdentity
          )
            return;
        }
        const encodedAttachments = await encodeMailAttachments(attachments);
        encodedForSend = encodedAttachments;
        prepared = prepareSendAttempt(encodedAttachments);
        if (prepared.valid) armFlushEntry(prepared.outgoing, prepared.attempt);
      }
      if (!prepared.valid) {
        cancelFlushEntry();
        throw new Error(t("mail.compose.invalidMessage"));
      }
      const saved = await persistSentDraft(null);
      if (recoveryIdentityRef.current !== sendIdentity || isSendStopped())
        return;
      holdingSendLock = false;
      releaseActiveSend();
      if (saved && flushState.entry) {
        setDetachedHold((held) =>
          held?.sendId === sentMessageId
            ? { ...held, confirmation: sentNoticeKey(composeMode, false) }
            : held,
        );
      }
      const proceed = await proceedAfterUndo;
      if (!proceed || isSendStopped() || recoveryIdentityRef.current !== scope)
        return;
      if (hasEarlierSend(mutationId))
        await new Promise<void>((resume) =>
          setWaitingSends((sends) => [
            ...sends,
            { mutationId, scope, resume, undo: () => undoSend() },
          ]),
        );
      if (isSendStopped() || recoveryIdentityRef.current !== scope) return;
      const identityChanged = await settleDraftIdentity();
      if (isSendStopped() || recoveryIdentityRef.current !== scope) return;
      if (identityChanged) {
        prepared = prepareSendAttempt(encodedForSend);
        if (!prepared.valid) {
          cancelFlushEntry();
          throw new Error(t("mail.compose.invalidMessage"));
        }
        armFlushEntry(prepared.outgoing, prepared.attempt);
      }
      const { outgoing, attempt } = prepared;
      acquireActiveSend();
      holdingSendLock = true;
      addPendingSend(attempt);
      await persistSentDraft(attempt);
      if (isSendStopped() || recoveryIdentityRef.current !== scope) return;
      if (flushState.entry) {
        flushState.entry.flushed = true;
        if (detachedSendFlushRef.current === flushState.entry) {
          detachedSendFlushRef.current = null;
        }
      }
      let result: Awaited<ReturnType<typeof gmailSendMutation.mutateAsync>>;
      try {
        requestStarted = true;
        releasedSendsRef.current = releasedSendsRef.current.filter(
          (released) => released.mutationId !== mutationId,
        );
        result = await gmailSendMutation.mutateAsync({
          accountEmail: gmailAccountEmail,
          clientMutationId: attempt.mutationId,
          ...(attempt.reminder ? { reminder: attempt.reminder } : {}),
          ...(recipients.managedAutoBcc?.length
            ? { autoBccManaged: recipients.managedAutoBcc }
            : {}),
          message: outgoing,
        });
      } catch (error) {
        sendRequestRejectedRef.current = attempt.mutationId;
        throw error;
      }
      if (recoveryIdentityRef.current !== sendIdentity) return;
      const status = result.result?.status ?? result.status;
      if (
        status === "retrying" ||
        status === "queued" ||
        status === "processing"
      )
        setSendProgress(status === "retrying" ? "retrying" : "sending");
      if (status === "completed") {
        const finalized = await finalizeSendRef.current(
          attempt,
          result.sentThread,
        );
        if (finalized)
          completeReplySend(attempt, result.result?.sentMessageId, replyActor);
        if (
          attempt.reminder &&
          ![
            "scheduled",
            "cancelled",
            "completed",
            "queued",
            "processing",
          ].includes(result.reminderStatus ?? "")
        )
          setComposeNotice(
            `${t(sentNoticeKey(attempt.composeMode, attempt.markDoneThreadId !== null))} ${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
          );
      } else if (status === "failed" || status === "cancelled") {
        failSend(mutationId, result.result?.errorCode ?? result.errorCode);
      }
    })()
      .catch(async (error) => {
        if (
          recoveryIdentityRef.current !== sendIdentity ||
          flushState.cancelled
        )
          return;
        if (!requestStarted) {
          if (detachedHoldRef.current?.sendId === sentMessageId) {
            detachedHoldRef.current = null;
            setDetachedHold(null);
          }
          undoSend();
          showSendFailure(actionErrorCode(error));
          return;
        }
        setSendProgress(null);
        if (foregroundSendOnly) {
          const code = actionErrorCode(error);
          if (foregroundSendFailureDisposition(code) === "unknown") {
            setComposeNotice(t("mail.compose.sendStatusUnknown"));
            return;
          }
          failSend(mutationId, code);
          if (code === "gmail_send_result_uncertain") {
            setComposeNotice(t("mail.compose.sendStatusUnknown"));
            return;
          }
        } else if (sendRequestOutcomeUnknown(error)) {
          const queuedEntry = flushState.entry;
          const offlineOutcome = offlineUnknownSendAction({
            online,
            outboxReady: mailOutbox?.status === "ready",
            hasEntry: Boolean(queuedEntry),
          });
          if (offlineOutcome === "queue" && queuedEntry && mailOutbox) {
            try {
              await mailOutbox.enqueue(
                { ...queuedEntry.outgoing, type: "send" as const },
                undefined,
                undefined,
                mutationId,
              );
              if (recoveryIdentityRef.current !== sendIdentity) return;
              sendRequestRejectedRef.current = null;
              clearPendingSend(mutationId);
              forgetActiveSend(mutationId);
              setComposeNotice(
                composeMode === "reply"
                  ? t("mail.compose.sendingOfflineReply")
                  : composeMode === "forward"
                    ? t("mail.compose.sendingOfflineForward")
                    : t("mail.compose.sendingOffline"),
              );
            } catch {
              setSendProgress("sending");
            }
            return;
          }
          if (offlineOutcome === "report") {
            setComposeNotice(t("mail.compose.sendStatusUnknown"));
            return;
          }
          setSendProgress("sending");
          return;
        }
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
        );
      })
      .finally(() => {
        if (holdingSendLock) {
          holdingSendLock = false;
          releaseActiveSend();
        }
      });
  };
  const scheduleLocal = (
    draft: Parameters<ComponentProps<typeof LocalCompose>["onSendLocal"]>[0],
    recipients: Parameters<
      ComponentProps<typeof LocalCompose>["onSendLocal"]
    >[1],
    scheduledAt: Date,
  ) => {
    if (signOutBusy() || mayHaveBeenSentByAgent()) return;
    const gate = sendGate({
      autosaving: autosavingRef.current,
      sending: composerIsSending(),
      saving: savingGmailDraftRef.current,
      pendingSend: Boolean(composerPendingSend),
    });
    if (gate === "queue") {
      deferAfterAutosave(afterAutosaveRef, () =>
        scheduleLocal(draft, recipients, scheduledAt),
      );
      return;
    }
    if (gate === "refuse") return;
    if (
      !recipients.to.length &&
      !recipients.cc.length &&
      !recipients.bcc.length
    ) {
      setComposeNotice(t("mail.compose.invalidRecipient"));
      return;
    }
    if (sampleMode) {
      setComposeNotice(t("mail.compose.simulatedSendNotice"));
      return;
    }
    if (
      !gmailConnected ||
      !gmailCanWrite ||
      !gmailAccountEmail ||
      gmailDraftHasAttachments
    ) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    const threading =
      composeMode === "reply"
        ? (gmailDraftThreading ??
          replyBindingRef.current?.threading ??
          getReplyThreading(selectedItem, threadId))
        : null;
    if (composeMode === "reply" && !threading) {
      setComposeNotice(t("mail.compose.gmailActionError"));
      return;
    }
    const subject =
      composeMode === "reply"
        ? replyFallbackSubject(
            draft.subject,
            replyBindingRef.current?.threadId === threading?.threadId
              ? replyBindingRef.current?.subject
              : selectedItem?.threadId === threading?.threadId
                ? selectedItem?.subject
                : "",
          )
        : draft.subject;
    const message = {
      to: recipients.to,
      cc: recipients.cc,
      bcc: recipients.bcc,
      subject,
      ...withReplyQuote(
        outgoingComposeBody(draft),
        composeMode === "reply" ? threadMessages : undefined,
        threading,
        locale,
        replyQuoteTimeZone,
      ),
      ...(recipients.from ? { from: recipients.from } : {}),
      ...(threading ?? {}),
    };
    if (!GmailSendMessageSchema.safeParse(message).success) {
      setComposeNotice(t("mail.compose.invalidMessage"));
      return;
    }
    const scheduleId = crypto.randomUUID();
    composerSendRef.current = scheduleId;
    acquireActiveSend();
    const scheduleIdentity = recoveryIdentity;
    const draftList = captureDrafts();
    const previousDraftId = localDraftId;
    const previousMessageId = providerMessageId;
    const scheduleInput = {
      accountEmail: gmailAccountEmail,
      sendAt: scheduledAt.toISOString(),
      message,
    };
    void (async () => {
      await withUnresolvedScheduleId(
        scheduleInput,
        async (clientMutationId) => {
          const input = { ...scheduleInput, clientMutationId };
          try {
            await gmailScheduleMutation.mutateAsync(input);
          } catch (error) {
            if (!sendRequestOutcomeUnknown(error)) throw error;
            await gmailScheduleMutation.mutateAsync(input);
          }
        },
      );

      let draftRemoved = !previousDraftId;
      if (previousDraftId && previousMessageId) {
        try {
          await gmailDraftMutation.mutateAsync({
            operation: "delete",
            accountEmail: gmailAccountEmail,
            id: previousDraftId,
            expectedMessageId: previousMessageId,
          });
          draftRemoved = true;
        } catch (error) {
          reportGmailActionError(error);
        }
      }
      if (recoveryIdentityRef.current !== scheduleIdentity) return;
      if (draftRemoved && previousDraftId) {
        draftList?.forget(previousDraftId);
        void cleanupComposeStore(`provider:${previousDraftId}`);
        void cleanupComposeStore(`provider-recovery:${previousDraftId}`);
      }
      setGmailActionError("");
      setComposeReminder(null);
      setLocalDraftId(null);
      recovery.clear();
      setComposeNotice(scheduledSendNotice(t, draftRemoved));
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-scheduled-gmail-sends"],
      });
      updateParams({ compose: null, draftId: null, selectedDraft: null });
    })()
      .catch((error) => {
        if (recoveryIdentityRef.current !== scheduleIdentity) return;
        reportGmailActionError(error);
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
        );
      })
      .finally(() => {
        if (composerSendRef.current === scheduleId)
          composerSendRef.current = null;
        releaseActiveSend();
      });
  };
  useLayoutEffect(() => {
    draftIdentityRef.current = { localDraftId, providerMessageId };
    if (localDraftId) unsavedRestoreRef.current = null;
    const { generation } = recovery.getOwner();
    for (const released of releasedSendsRef.current)
      if (localDraftId && released.generation === generation)
        released.draftId = localDraftId;
  }, [composeOpen, localDraftId, providerMessageId]);
  const sendLocalRef = useRef(sendLocal);
  sendLocalRef.current = sendLocal;
  useEffect(() => {
    if (isAutosavingComposeDraft || autosavingRef.current) return;
    if (savingGmailDraftRef.current) return;
    const next = afterAutosaveRef.current;
    afterAutosaveRef.current = null;
    next?.();
    const waiters = autosaveIdleWaitersRef.current;
    autosaveIdleWaitersRef.current = [];
    for (const wake of waiters) wake();
  }, [isAutosavingComposeDraft, isSavingComposeDraft, autosaveSettled]);
  const retryForegroundSend = () => {
    const attempt = composerPendingSend;
    if (
      !attempt?.message ||
      sendingGmailRef.current ||
      signOutBusy() ||
      recoveryAccountEmail?.toLowerCase() !== attempt.accountEmail.toLowerCase()
    )
      return;
    const message = attempt.message;
    const identity = recoveryIdentity;
    const actor = replyActorRef.current;
    acquireActiveSend();
    setSendRetryAllowed(false);
    void (async () => {
      const attachments = await encodeMailAttachments(
        attempt.attachments ?? [],
      );
      if (recoveryIdentityRef.current !== identity) return;
      const result = await gmailSendMutation.mutateAsync({
        accountEmail: attempt.accountEmail,
        clientMutationId: attempt.mutationId,
        ...(attempt.reminder ? { reminder: attempt.reminder } : {}),
        message: { ...message, ...(attachments.length ? { attachments } : {}) },
      });
      if (recoveryIdentityRef.current !== identity) return;
      if ((result.result?.status ?? result.status) === "completed") {
        if (await finalizeSuccessfulSend(attempt, result.sentThread))
          completeReplySend(attempt, result.result?.sentMessageId, actor);
        if (attempt.reminder && result.reminderStatus === "failed")
          setComposeNotice(
            `${t(sentNoticeKey(attempt.composeMode, attempt.markDoneThreadId !== null))} ${t("mail.compose.remindMe")}: ${t("mail.compose.gmailActionError")}`,
          );
      }
    })()
      .catch((error) => {
        if (recoveryIdentityRef.current !== identity) return;
        const code = actionErrorCode(error);
        const disposition = foregroundSendFailureDisposition(code);
        if (disposition === "unknown") {
          setComposeNotice(t("mail.compose.sendStatusUnknown"));
          return;
        }
        failSend(attempt.mutationId, code);
        setComposeNotice(
          disposition === "uncertain"
            ? t("mail.compose.sendStatusUnknown")
            : (actionErrorMessage(error) ?? t("mail.compose.gmailActionError")),
        );
      })
      .finally(() => {
        releaseActiveSend();
      });
  };
  const closeCompose: ComponentProps<typeof LocalCompose>["onClose"] = (
    draft,
    recipients,
    attachments = [],
    unfinishedRecipients = { to: "", cc: "", bcc: "" },
  ) => {
    if (changingAccountRef.current) return;
    const closeSession = composeSession.current();
    if (closingComposeSessionRef.current === closeSession) return;
    const saveAttachmentsBeforeClose = !gmailCanWrite && attachments.length > 0;
    if (!saveAttachmentsBeforeClose)
      closingComposeSessionRef.current = closeSession;
    if (
      !localDraftId &&
      !Object.values(unfinishedRecipients).some((value) => value.trim()) &&
      isDiscardableCompose({
        mode: composeMode,
        draft,
        signature: automaticSignature,
        extraRecipients: [
          ...recipients.cc,
          ...withoutAutomaticBcc(recipients.bcc, autoBccAddresses),
        ],
        hasAttachments: attachments.length > 0,
        hasReminder: composeReminder !== null,
      })
    ) {
      recovery.clear();
      updateParams({ compose: null, draftId: null, selectedDraft: null });
      return;
    }

    const closeOwner = recovery.getOwner();
    const closing = {
      session: closeSession,
      identity: draftIdentityRef.current,
      pendingCreate: pendingCreateRef.current,
    };
    const closeSaveSequence = savedDraftLogRef.current.seq();
    const closeReplyBinding = replyBindingRef.current;
    const closeIdentity = recoveryIdentity;
    const closeDetails = recoveryDetails;
    const closeHasAttachments = gmailDraftHasAttachments;
    const ownsRecovery = () =>
      recovery.getOwner().generation === closeOwner.generation;
    const navigate = () =>
      updateParams(
        { compose: null, draftId: null, selectedDraft: null },
        true,
        undefined,
        true,
      );
    const save = async () => {
      while (autosavingRef.current || savingGmailDraftRef.current)
        await new Promise<void>((resolve) =>
          autosaveIdleWaitersRef.current.push(resolve),
        );
      if (recoveryIdentityRef.current !== closeIdentity) return;
      const settledIdentity = savedDraftLogRef.current.findForClose({
        session: closing.session,
        ownerGeneration: closeOwner.generation,
        seqAtClose: closeSaveSequence,
        atClose: closing.identity,
      });
      if (settledIdentity) closing.identity = settledIdentity;
      const saved =
        !Object.values(unfinishedRecipients).some((value) => value.trim()) &&
        !closeHasAttachments &&
        (await saveLocalDraft(draft, recipients, attachments, {
          owner: closeOwner,
          closing,
          replyBinding: closeReplyBinding,
        }));
      if (recoveryIdentityRef.current !== closeIdentity) return;
      const closeLocalDraftId = closing.identity.localDraftId;
      const details = {
        ...closeDetails,
        ...(settledIdentity ||
        closeDetails.providerDraftId !== closeLocalDraftId
          ? {
              providerDraftId: closeLocalDraftId,
              providerMessageId: closing.identity.providerMessageId,
              providerUnsynced: closeLocalDraftId !== null,
            }
          : {}),
        pendingCreate: closeLocalDraftId ? null : closing.pendingCreate,
        cc: recipients.cc,
        bcc: recipients.bcc,
        attachments,
        pendingRecipients: unfinishedRecipients,
      };
      await settleComposeClose({
        saved,
        owner: closeOwner,
        ownsRecovery,
        clearActive: () => recovery.clear(closeOwner.generation),
        removeDetached: (id) => cleanupComposeStore(id),
        preserveActive: async () => {
          if (closeLocalDraftId) {
            await recovery.persistNow(draft, details);
            await composeStore.save(
              `provider-recovery:${closeLocalDraftId}`,
              draft,
              details,
            );
          } else {
            await recovery.suspend(draft, details);
          }
        },
        preserveDetached: async () => {
          if (closeLocalDraftId) {
            await composeStore.save(
              `provider-recovery:${closeLocalDraftId}`,
              draft,
              details,
            );
          }
          if (closeOwner.draftId) {
            await composeStore.save(closeOwner.draftId, draft, details);
          }
        },
        onSavedLocally: () => {
          if (recoveryIdentityRef.current === closeIdentity)
            setComposeNotice(t("mail.compose.draftSavedLocally"));
        },
      });
    };
    const closeUrl = window.location.href;
    const closePromise = (
      saveAttachmentsBeforeClose
        ? saveThenCloseCompose(
            navigate,
            save,
            () =>
              ownsRecovery() &&
              recoveryIdentityRef.current === closeIdentity &&
              window.location.href === closeUrl,
            setIsAttachmentRecoverySaving,
          )
        : closeComposeThenSave(navigate, save)
    ).catch(() => {
      if (
        recoveryIdentityRef.current === closeIdentity &&
        (ownsRecovery() || !composeSession.isOpen())
      )
        setComposeNotice(t("mail.compose.saveDraftError"));
    });
    composeCloseGateRef.current.track(closePromise);
  };
  const composeInThread = Boolean(
    destination !== "calendar" &&
    threadId &&
    selectedItem &&
    composeMode === "reply",
  );
  const expandedReplyRef = useRef<{
    session: number;
    threadId: string | null | undefined;
  } | null>(null);
  const markReplyExpanded = useCallback(() => {
    expandedReplyRef.current = { session: composeSession.current(), threadId };
  }, [composeSession, threadId]);
  const [detachedHold, setDetachedHold] = useState<{
    run: () => void;
    markDone: boolean;
    deadline: number;
    scheduled?: boolean;
    sendId?: string;
    confirmation?: ReturnType<typeof sentNoticeKey>;
    undo?: () => void;
    cancel?: () => void;
    scope?: string | null;
  } | null>(null);
  const detachedHoldRef = useRef(detachedHold);
  detachedHoldRef.current = detachedHold;
  const holdDetached = useCallback(
    (hold: {
      run: () => void;
      markDone: boolean;
      deadline: number;
      scheduled?: boolean;
      sendId?: string;
      confirmation?: ReturnType<typeof sentNoticeKey>;
      undo?: () => void;
      cancel?: () => void;
      scope?: string | null;
    }) => {
      detachedHoldRef.current?.run();
      detachedHoldRef.current = hold;
      setDetachedHold(hold);
    },
    [],
  );
  useEffect(
    () => () => {
      const held = detachedHoldRef.current;
      detachedHoldRef.current = null;
      held?.run();
    },
    [],
  );
  useEffect(() => {
    const held = detachedHoldRef.current;
    if (held?.scope && held.scope !== recoveryIdentity) {
      detachedHoldRef.current = null;
      setDetachedHold(null);
      held.cancel?.();
    }
    activeSendsRef.current.clear();
    failedSendViewRef.current = null;
    const pendingFlush = detachedSendFlushRef.current;
    if (pendingFlush && pendingFlush.scope !== recoveryIdentity) {
      pendingFlush.cancelled = true;
      detachedSendFlushRef.current = null;
    }
  }, [recoveryIdentity]);
  useEffect(() => {
    const flushOnPageHide = () => {
      const entry = detachedSendFlushRef.current;
      if (!entry || hasEarlierSend(entry.attempt.mutationId)) return;
      const result = flushDetachedSendOnPageHide(entry);
      if (result.dispatched) {
        if (detachedSendFlushRef.current === entry) {
          detachedSendFlushRef.current = null;
        }
        detachedHoldRef.current = null;
      }
    };
    const syncAfterBfcache = (event: PageTransitionEvent) => {
      if (event.persisted && !detachedHoldRef.current) {
        setDetachedHold(null);
      }
    };
    window.addEventListener("pagehide", flushOnPageHide);
    window.addEventListener("pageshow", syncAfterBfcache);
    return () => {
      window.removeEventListener("pagehide", flushOnPageHide);
      window.removeEventListener("pageshow", syncAfterBfcache);
    };
  }, []);
  useEffect(() => {
    if (!detachedHold && !waitingSends.length) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [detachedHold, waitingSends.length]);
  const waitingSend = waitingSends.at(-1);
  const earlierSend =
    pendingSend && activeSendsRef.current.get(pendingSend.mutationId);
  const detachedSendNotice =
    detachedHold &&
    (!detachedHold.scope || detachedHold.scope === recoveryIdentity) ? (
      <UndoSendNotice
        key={detachedHold.deadline}
        className="mail-detached-undo-send fixed bottom-4 left-1/2 z-[1000] -translate-x-1/2"
        dismissLabel={t("mail.accounts.close")}
        isScheduled={detachedHold.scheduled === true}
        messageLabel={t(
          detachedHold.scheduled
            ? "mail.compose.schedulingMessage"
            : (detachedHold.confirmation ?? "mail.compose.sendingMessage"),
        )}
        offlineMessageLabel={t(
          detachedHold.scheduled
            ? "mail.compose.sendingOfflineScheduled"
            : composeMode === "reply"
              ? "mail.compose.sendingOfflineReply"
              : composeMode === "forward"
                ? "mail.compose.sendingOfflineForward"
                : "mail.compose.sendingOffline",
        )}
        undoLabel={t("mail.compose.undo")}
        undoingLabel={t("mail.compose.undoing")}
        undoFailedLabel={t("mail.compose.undoFailed")}
        undoFailedTitle={t("mail.compose.undoFailedTitle")}
        okLabel={t("mail.compose.ok")}
        undoneLabel={
          detachedHold.undo
            ? ""
            : t(
                detachedHold.scheduled
                  ? "mail.compose.schedulingUndone"
                  : detachedHold.markDone
                    ? "mail.compose.sendingUndoneMarkDone"
                    : "mail.compose.sendingUndone",
              )
        }
        acceleratedLabel={t("mail.compose.sendAccelerated")}
        deadline={detachedHold.deadline}
        onNotice={setComposeNotice}
        onUndo={() => {
          const held = detachedHoldRef.current;
          detachedHoldRef.current = null;
          setDetachedHold(null);
          held?.undo?.();
        }}
        onExpire={() => {
          const held = detachedHoldRef.current;
          detachedHoldRef.current = null;
          setDetachedHold(null);
          held?.run();
        }}
      />
    ) : waitingSend && waitingSend.scope === recoveryIdentity ? (
      <WaitingSendNotice
        unconfirmed={sendRetryAllowed}
        onSeeEarlier={
          earlierSend && composerPendingSend !== pendingSend
            ? earlierSend.restore
            : undefined
        }
        onUndo={waitingSend.undo}
      />
    ) : (
      <MailSendStatusNotice
        composeOpen={composeOpen}
        dismissed={sendStatusDismissed}
        failed={Boolean(activeSendFailure)}
        sending={isSendingGmail}
        pending={Boolean(pendingSend)}
        retrying={sendProgress === "retrying"}
        composeNotice={composeNotice}
        onDismiss={() => setSendStatusDismissed(true)}
        onSeeMessage={() => {
          const sends = activeSendsRef.current;
          const send = pendingSend
            ? sends.get(pendingSend.mutationId)
            : [...sends.values()].at(-1);
          send?.restore();
        }}
      />
    );
  const [recipientChange, setRecipientChange] = useState<{
    draft: LocalMailDraft;
    recipient: string;
  } | null>(null);
  const onComposeRecipientChange = useCallback(
    (recipient: string) => {
      setRecipientChange(
        recipient === composeDraft.to
          ? null
          : { draft: composeDraft, recipient },
      );
    },
    [composeDraft],
  );
  const composeRecipient =
    recipientChange?.draft === composeDraft
      ? recipientChange.recipient
      : composeDraft.to;
  const composeCloseRef = useRef<(() => void) | null>(null);
  const requestComposeClose = useCallback(
    () => composeCloseRef.current?.(),
    [],
  );
  const hasUnsentMail =
    Boolean(openedDraftId || localDraftId || composerPendingSend) ||
    hasComposeContent;
  const unsentMailShownAtRef = useRef<string | null>(null);
  if (composeOpen && hasUnsentMail) unsentMailShownAtRef.current = locationKey;
  else if (unsentMailShownAtRef.current !== locationKey)
    unsentMailShownAtRef.current = null;
  const composeShownLocations = useRef(new Set<string>());
  const previousComposeLocationRef = useRef({
    open: composeOpen,
    key: locationKey,
  });
  if (!composeOpen && previousComposeLocationRef.current.open)
    composeShownLocations.current.add(previousComposeLocationRef.current.key);
  previousComposeLocationRef.current = { open: composeOpen, key: locationKey };
  const nothingToReopen =
    composeOpen &&
    (sentAddressHasNoEdits ||
      (reopenedFromHistory &&
        (sentComposeLocations.current.has(locationKey) ||
          (composeShownLocations.current.has(locationKey) &&
            unsentMailShownAtRef.current !== locationKey))));
  useEffect(() => {
    if (nothingToReopen && recoverySettled)
      updateParams({ compose: null, draftId: null, selectedDraft: null }, true);
  }, [nothingToReopen, recoverySettled, updateParams]);
  const composerSending =
    composerSendRef.current !== null &&
    (gmailSendMutation.isPending || isSendingGmail || isCheckingSend);
  const [replacedRecovery, setReplacedRecovery] = useState<{
    generation: number;
    draftId: string;
    written: Promise<unknown>;
  } | null>(null);
  useEffect(() => {
    if (!replacedRecovery || !recovery.ready) return;
    setReplacedRecovery(null);
    if (recovery.getOwner().generation !== replacedRecovery.generation) return;
    void replacedRecovery.written
      .then(() => recovery.persistNowIfReady(composeDraft, recoveryDetails))
      .then((saved) => {
        if (saved) void cleanupComposeStore(replacedRecovery.draftId);
      })
      .catch(() => undefined);
  }, [replacedRecovery, recovery.ready]);
  const composeSaving =
    (isSavingComposeDraft &&
      draftWriteAffectsComposer(pendingDiscardRef.current, {
        identity: recoveryIdentity,
        generation: recovery.getOwner().generation,
      })) ||
    composerSending ||
    isChangingAccount ||
    isAttachmentRecoverySaving;
  useEffect(() => {
    if (!draftToRestore) return;
    if (!composeOpen) {
      setDraftToRestore(null);
      draftToRestore.open(updateParams);
      return;
    }
    if (composeSaving) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (composeCloseRef.current) composeCloseRef.current();
      else if (openedDraftId && hydratedDraftIdRef.current !== openedDraftId)
        updateParams({ compose: null, draftId: null, selectedDraft: null });
      else
        closeCompose(
          composeDraft,
          {
            to: parseRecipients(composeDraft.to) ?? [],
            cc: composeCc,
            bcc: composeBcc,
          },
          composeAttachments,
          pendingRecipients,
        );
    });
    return () => {
      cancelled = true;
    };
  }, [draftToRestore, composeOpen, composeSaving]);
  const composeNeedsRecovery = showsComposeRecoveryPlaceholder({
    composeOpen:
      composeOpen &&
      !nothingToReopen &&
      discardedComposeSessionRef.current !== composeSession.current(),
    locationChanged: sendClosedLocationKey !== locationKey,
    recoveryReady: recovery.ready,
    storageFailed: composeStore.storageFailed,
    recoveryUnavailable,
  });
  const localCompose =
    composeOpen &&
    !nothingToReopen &&
    sendClosedLocationKey !== locationKey &&
    composeContentReady({
      composeMode,
      recoveryReady: recovery.ready,
      recoveryPending: recovery.recoveryPending,
      storageFailed: composeStore.storageFailed,
      recoveryUnavailable,
    }) &&
    (!openedDraftId ||
      hydratedDraftIdRef.current === openedDraftId ||
      restoredSendDraftGateRef.current.holds(openedDraftId)) ? (
      <ComposeRegion
        standalone={standalone}
        backgroundPaused={foregroundSendOnly}
        closeRequestRef={composeCloseRef}
        onHoldDetached={holdDetached}
        composeReminder={composeReminder}
        composeScheduledSend={composeScheduledSend}
        onComposeScheduledSendChange={changeComposeScheduledSend}
        setComposeReminder={setComposeReminder}
        ownerEmail={session?.email}
        gmailAccountEmail={gmailAccountEmail}
        fromAliases={composeSenderAliases}
        quotedReplyMessage={
          composeMode === "reply" && composeInThread
            ? replyQuoteMessage(
                threadMessages,
                gmailDraftThreading ??
                  replyBindingRef.current?.threading ??
                  getReplyThreading(selectedItem, threadId),
              )
            : undefined
        }
        replyAddresses={
          composeMode === "reply"
            ? replyAddresseesFor(
                threadMessages,
                gmailDraftThreading?.inReplyToRfc822Id,
              )
            : undefined
        }
        availabilityCalendar={availabilityCalendar}
        onRequestAvailability={requestAvailability}
        onActiveDate={standalone ? undefined : onActiveDate}
        bookingPages={bookingPages}
        onSaveBookingPage={saveBookingPage}
        onMarkBookingPageUsed={markBookingPageUsed}
        onCreateBookingLink={createBookingLink}
        recipientSuggestions={localRecipientSuggestions}
        recipientNames={recipientNames}
        recipientLookup={recipientLookup}
        gmailConnected={gmailConnected}
        gmailCanWrite={gmailCanWrite}
        gmailDraftThreading={gmailDraftThreading}
        key={`${composeEditor}:${composeMode}:${threadId ?? "new"}:${localDraftId === autoCreatedDraftIdRef.current ? "unsaved" : localDraftId}`}
        composeDraft={composeDraft}
        onSaveDraftNow={() =>
          autosaveProviderDraft(
            composeDraft,
            { cc: composeCc, bcc: composeBcc },
            { finalAttempt: true },
          ).then((saved) => saved === true)
        }
        composeMode={composeMode}
        composeInThread={composeInThread}
        focusReplySubject={focusReplySubject}
        initialReplyExpanded={
          composeMode === "reply" &&
          expandedReplyRef.current?.session === composeSession.current() &&
          expandedReplyRef.current.threadId === threadId
        }
        onReplyExpanded={markReplyExpanded}
        selectedItem={selectedItem}
        searchOpen={searchOpen}
        autoFocusComposeRecipient={autoFocusComposeRecipient}
        autoFocusInlineBody={autoFocusInlineBody}
        focusComposeBody={focusComposeBody}
        sampleMode={sampleMode}
        threadId={threadId}
        localDraftId={localDraftId}
        dataSource={data?.source}
        openSnippetPicker={openSnippetPicker}
        snippetToInsert={snippetToInsert}
        clearInsertedSnippet={clearInsertedSnippet}
        snippetSender={{
          name: session?.name ?? "",
          email: session?.email ?? "",
        }}
        onWriteWithAi={onWriteWithAi}
        onComposeRecipientChange={onComposeRecipientChange}
        setComposeDraft={changeComposeDraft}
        setComposeNotice={setComposeNotice}
        discardCompose={discardCurrentDraft}
        saveLocalDraft={saveLocalDraft}
        autoBccAddresses={autoBccAddresses}
        setFocusedComposerField={setFocusedComposerField}
        sendLocal={sendLocal}
        scheduleSend={scheduleLocal}
        onClose={closeCompose}
        composeAttachments={composeAttachments}
        setComposeAttachments={persistComposeAttachments}
        pendingRecipients={pendingRecipients}
        setPendingRecipients={setPendingRecipients}
        pendingSend={Boolean(composerPendingSend)}
        sendProgress={
          composerSending
            ? "sending"
            : composerPendingSend && composerPendingSend === pendingSend
              ? sendProgress
              : null
        }
        sendRetryAllowed={
          sendRetryAllowed && composerPendingSend === pendingSend
        }
        onAllowRetry={() => {
          if (!sendRetryAllowed || composerPendingSend !== pendingSend) return;
          if (foregroundSendOnly) retryForegroundSend();
          else if (pendingSend) endUnsentSend(pendingSend.mutationId);
        }}
        composeNotice={
          recovery.failed || composeStore.storageFailed
            ? t("mail.compose.saveDraftError")
            : gmailDraftHasAttachments
              ? composeNotice ||
                t(
                  draftBlockedNoticeKey({
                    remote: isGmailDraftDetail(gmailDraftQuery.data)
                      ? gmailDraftQuery.data
                      : null,
                    localDraftId,
                    providerMessageId,
                  }),
                )
              : composeNotice
        }
        isSaving={composeSaving}
        sendInFlight={pendingDiscardRef.current !== null || composerSending}
        composeCc={composeCc}
        composeFrom={composeFrom}
        setComposeFrom={setComposeFrom}
        composeBcc={composeBcc}
        setComposeCc={setComposeCc}
        setComposeBcc={setComposeBcc}
        onAttachmentsTooLarge={() =>
          setActiveSendFailure(attachmentsTooLargeAlert())
        }
      />
    ) : composeNeedsRecovery ? (
      <MailComposeRecoveryPlaceholder inline={composeInThread} />
    ) : null;

  return {
    failedSendViewRef,
    discardCompose: discardCurrentDraft,
    undoDiscard,
    currentThreadIdRef,
    replyRefreshFailure,
    dismissReplyRefresh,
    retryReplyRefresh,
    composeInThread,
    detachedSendNotice,
    requestComposeClose,
    composeRecipient,
    localCompose,
  };
}
