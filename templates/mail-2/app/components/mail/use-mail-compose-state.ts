import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react";

import { type PendingMailSend } from "../../hooks/use-mail-compose-drafts";
import { type PendingDraftCreate } from "../../lib/draft-create-reconcile";
import { type ReleasedSend } from "../../lib/held-send-release";
import { type AgentDraftSnapshot } from "./agent-draft-snapshot";
import { createComposeCloseGate } from "./compose-close-gate";
import type { LocalComposeDeferredSelection } from "./LocalCompose";
import type {
  LocalComposeField,
  LocalMailDraft,
  LocalMailSnippet,
} from "./LocalCompose";
import { createRestoredSendDraftGate } from "./restored-send-draft";
import { createSavedDraftLog, type ActiveSend } from "./send-draft-identity";
import { sendFailureAlert, type SendFailureAlert } from "./send-failure-alert";
import {
  type MailComposeMode,
  type DiscardedMailDraft,
} from "./use-workspace-compose-navigation";
import { type GmailDraftThreading } from "./workspace-composer-shortcut";

export function useMailComposeState(
  initialMode: MailComposeMode,
  onNotice?: () => void,
  initialDraft?: LocalMailDraft,
) {
  const [composeReminder, setComposeReminder] = useState<Extract<
    LocalComposeDeferredSelection,
    { kind: "remind-me" }
  > | null>(null);
  const [composeScheduledSend, setComposeScheduledSend] = useState<Date | null>(
    null,
  );
  const [composeDeferredReady, setComposeDeferredReady] = useState(false);
  const restoredComposeReminderRef = useRef<{
    reminder: Extract<
      LocalComposeDeferredSelection,
      { kind: "remind-me" }
    > | null;
  } | null>(null);
  const skipDraftReminderLoadRef = useRef<string | null>(null);
  const [composeDraft, setComposeDraft] = useState<LocalMailDraft>(
    () => initialDraft ?? { to: "", subject: "", body: "" },
  );
  const [focusReplySubject, setFocusReplySubject] = useState(false);
  const [composeCc, setComposeCc] = useState<string[]>([]);
  const [composeFrom, setComposeFrom] = useState<string | null>(null);
  const [composeBcc, setComposeBcc] = useState<string[]>([]);
  const [composeAttachments, setComposeAttachments] = useState<File[]>([]);
  const [pendingRecipients, setPendingRecipients] = useState({
    to: "",
    cc: "",
    bcc: "",
  });
  const [providerAttachmentFingerprint, setProviderAttachmentFingerprint] =
    useState<string | null>(null);
  const [providerMessageId, setProviderMessageId] = useState<string | null>(
    null,
  );
  const [pendingSends, setPendingSends] = useState<PendingMailSend[]>([]);
  const pendingSend = pendingSends[0] ?? null;
  const addPendingSend = useCallback((attempt: PendingMailSend) => {
    setPendingSends((sends) =>
      sends.some((send) => send.mutationId === attempt.mutationId)
        ? sends.map((send) =>
            send.mutationId === attempt.mutationId ? attempt : send,
          )
        : [...sends, attempt],
    );
  }, []);
  const [sendProgress, setSendProgress] = useState<
    "sending" | "retrying" | null
  >(null);
  const [sendRetryAllowed, setSendRetryAllowed] = useState(false);
  const [isCheckingSend, setIsCheckingSend] = useState(false);
  const statusReadFailuresRef = useRef(0);
  useEffect(() => {
    statusReadFailuresRef.current = 0;
    setSendProgress(null);
    setSendRetryAllowed(false);
    setIsCheckingSend(false);
  }, [pendingSend?.mutationId]);
  const [sendStatusDismissed, setSendStatusDismissed] = useState(false);
  const hydratedDraftIdRef = useRef<string | null>(null);
  const restoredSendDraftGateRef = useRef(createRestoredSendDraftGate());
  const acknowledgedDraftRef = useRef<AgentDraftSnapshot | null>(null);
  const draftRefreshLockRef = useRef(false);
  const [draftRefreshRevision, setDraftRefreshRevision] = useState(0);
  const draftRefreshReleasePendingRef = useRef(false);
  useEffect(() => {
    if (draftRefreshReleasePendingRef.current) {
      draftRefreshReleasePendingRef.current = false;
      draftRefreshLockRef.current = false;
    }
  }, [draftRefreshRevision]);
  const [snippetToInsert, setSnippetToInsert] =
    useState<LocalMailSnippet | null>(null);
  const [localDraftId, setLocalDraftId] = useState<string | null>(null);
  const autoCreatedDraftIdRef = useRef<string | null>(null);
  if (localDraftId === null) autoCreatedDraftIdRef.current = null;
  const [gmailDraftThreading, setGmailDraftThreading] =
    useState<GmailDraftThreading | null>(null);
  const [gmailDraftOriginal, setGmailDraftOriginal] =
    useState<LocalMailDraft | null>(null);
  const [gmailDraftOriginalRecipients, setGmailDraftOriginalRecipients] =
    useState<{
      cc: string[];
      bcc: string[];
      from?: string | undefined;
    } | null>(null);
  const [gmailDraftHasAttachments, setGmailDraftHasAttachments] =
    useState(false);
  const [composeMode, setComposeMode] = useState(initialMode);
  const [composeReplyAll, setComposeReplyAll] = useState(false);
  const [discardedDraft, setDiscardedDraft] =
    useState<DiscardedMailDraft | null>(null);
  const [composeNoticeRecord, setComposeNoticeRecord] = useState({
    text: "",
    seq: 0,
  });
  const composeNotice = composeNoticeRecord.text;
  const composeNoticeKey = composeNoticeRecord.seq;
  const setComposeNoticeState = useCallback((next: SetStateAction<string>) => {
    setComposeNoticeRecord((current) => {
      const text = typeof next === "function" ? next(current.text) : next;
      return {
        text,
        seq: text ? current.seq + 1 : current.seq,
      };
    });
  }, []);
  const [activeSendFailure, setActiveSendFailure] =
    useState<SendFailureAlert | null>(null);
  const showSendFailure = useCallback((code?: string) => {
    setActiveSendFailure(sendFailureAlert(code));
  }, []);
  const setComposeNotice = useCallback(
    (notice: SetStateAction<string>) => {
      if (typeof notice === "string" && notice) {
        onNotice?.();
      }
      setComposeNoticeState(notice);
    },
    [onNotice],
  );
  const [isSendingGmail, setIsSendingGmail] = useState(false);
  const [isSavingComposeDraft, setIsSavingComposeDraft] = useState(false);
  const [isAttachmentRecoverySaving, setIsAttachmentRecoverySaving] =
    useState(false);
  const pendingDiscardRef = useRef<{
    identity: string | null;
    generation: number;
  } | null>(null);
  const [isAutosavingComposeDraft, setIsAutosavingComposeDraft] =
    useState(false);
  const afterAutosaveRef = useRef<(() => void) | null>(null);
  const autosavingRef = useRef(false);
  const autosaveIdleWaitersRef = useRef<Array<() => void>>([]);
  const savedDraftLogRef = useRef(createSavedDraftLog());
  const draftIdentityRef = useRef<{
    localDraftId: string | null;
    providerMessageId: string | null;
  }>({ localDraftId: null, providerMessageId: null });
  const [autosaveSettled, setAutosaveSettled] = useState(0);
  const composeCloseGateRef = useRef(createComposeCloseGate());
  const closingComposeSessionRef = useRef<number | null>(null);
  const sendingGmailRef = useRef(false);
  const activeSendCountRef = useRef(0);
  const acquireActiveSend = useCallback(() => {
    activeSendCountRef.current += 1;
    sendingGmailRef.current = true;
    setIsSendingGmail(true);
  }, []);
  const releaseActiveSend = useCallback(() => {
    activeSendCountRef.current = Math.max(0, activeSendCountRef.current - 1);
    const active = activeSendCountRef.current > 0;
    sendingGmailRef.current = active;
    setIsSendingGmail(active);
  }, []);
  const sendRequestRejectedRef = useRef<string | null>(null);
  const pendingCreateRef = useRef<PendingDraftCreate | null>(null);
  const releasedSendsRef = useRef<ReleasedSend[]>([]);
  const activeSendsRef = useRef(new Map<string, ActiveSend>());
  const composerSendRef = useRef<string | null>(null);
  const unsavedRestoreRef = useRef<number | null>(null);
  const savingGmailDraftRef = useRef(false);
  const liveProviderWritesRef = useRef(0);
  const [focusedComposerField, setFocusedComposerField] =
    useState<LocalComposeField | null>(null);
  const [focusComposeBody, setFocusComposeBody] = useState(false);
  const [autoFocusComposeRecipient, setAutoFocusComposeRecipient] =
    useState(false);
  const [autoFocusInlineBody, setAutoFocusInlineBody] = useState(true);
  return {
    composeReminder,
    setComposeReminder,
    composeScheduledSend,
    setComposeScheduledSend,
    composeDeferredReady,
    setComposeDeferredReady,
    restoredComposeReminderRef,
    skipDraftReminderLoadRef,
    composeDraft,
    setComposeDraft,
    focusReplySubject,
    setFocusReplySubject,
    composeCc,
    setComposeCc,
    composeFrom,
    setComposeFrom,
    composeBcc,
    setComposeBcc,
    composeAttachments,
    setComposeAttachments,
    pendingRecipients,
    setPendingRecipients,
    providerAttachmentFingerprint,
    setProviderAttachmentFingerprint,
    providerMessageId,
    setProviderMessageId,
    pendingSend,
    pendingSends,
    setPendingSends,
    addPendingSend,
    sendProgress,
    setSendProgress,
    sendRetryAllowed,
    setSendRetryAllowed,
    isCheckingSend,
    setIsCheckingSend,
    sendStatusDismissed,
    setSendStatusDismissed,
    hydratedDraftIdRef,
    restoredSendDraftGateRef,
    acknowledgedDraftRef,
    draftRefreshLockRef,
    draftRefreshRevision,
    setDraftRefreshRevision,
    draftRefreshReleasePendingRef,
    snippetToInsert,
    setSnippetToInsert,
    localDraftId,
    setLocalDraftId,
    autoCreatedDraftIdRef,
    gmailDraftThreading,
    setGmailDraftThreading,
    gmailDraftOriginal,
    setGmailDraftOriginal,
    gmailDraftOriginalRecipients,
    setGmailDraftOriginalRecipients,
    gmailDraftHasAttachments,
    setGmailDraftHasAttachments,
    composeMode,
    setComposeMode,
    composeReplyAll,
    setComposeReplyAll,
    discardedDraft,
    setDiscardedDraft,
    composeNotice,
    composeNoticeKey,
    setComposeNoticeState,
    activeSendFailure,
    setActiveSendFailure,
    showSendFailure,
    setComposeNotice,
    isSendingGmail,
    setIsSendingGmail,
    isSavingComposeDraft,
    setIsSavingComposeDraft,
    isAttachmentRecoverySaving,
    setIsAttachmentRecoverySaving,
    pendingDiscardRef,
    isAutosavingComposeDraft,
    setIsAutosavingComposeDraft,
    afterAutosaveRef,
    autosavingRef,
    autosaveIdleWaitersRef,
    savedDraftLogRef,
    draftIdentityRef,
    autosaveSettled,
    setAutosaveSettled,
    composeCloseGateRef,
    closingComposeSessionRef,
    sendingGmailRef,
    acquireActiveSend,
    releaseActiveSend,
    sendRequestRejectedRef,
    pendingCreateRef,
    releasedSendsRef,
    activeSendsRef,
    composerSendRef,
    unsavedRestoreRef,
    statusReadFailuresRef,
    savingGmailDraftRef,
    liveProviderWritesRef,
    focusedComposerField,
    setFocusedComposerField,
    focusComposeBody,
    setFocusComposeBody,
    autoFocusComposeRecipient,
    setAutoFocusComposeRecipient,
    autoFocusInlineBody,
    setAutoFocusInlineBody,
  };
}
