import { useT } from "@agent-native/core/client/i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router";

import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { useMailComposeContext } from "../../hooks/use-mail-compose-context";
import { useMailComposeDrafts } from "../../hooks/use-mail-compose-drafts";
import { useMailComposeRecovery } from "../../hooks/use-mail-compose-recovery";
import {
  restoreComposeDraft,
  sameComposeBody,
} from "../../lib/compose-draft-body";
import { useSession } from "../../lib/mail-action-hooks";
import { nextComposeHistoryReopenKey } from "./compose-history-reopen";
import { useComposeSession } from "./compose-session";
import {
  mailComposeRecoveryIdentity,
  mailConnectionQueryIsLoading,
} from "./mail-compose-recovery-identity";
import { removeComposeStoreEntry } from "./provider-draft-discard";
import { useMailComposeState } from "./use-mail-compose-state";
import { useWorkspaceNavigation } from "./use-workspace-navigation";
function readRecoveryAccount(key: string | null): string | null | undefined {
  if (!key || typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage.getItem(key);
  } catch (error) {
    console.warn("Reading the compose recovery account failed", error);
    return undefined;
  }
}

export function useMailComposeRecoveryController({
  state,
  session,
  gmailAccountEmail,
  connectionQuery,
  sampleMode,
  draftAccount,
  t,
  sessionStatus,
  composeOpen,
  openedDraftId,
  threadId,
  updateParams,
}: {
  state: ReturnType<typeof useMailComposeState>;
  session: ReturnType<typeof useSession>["session"];
  gmailAccountEmail: string | undefined;
  connectionQuery: Parameters<
    typeof mailComposeRecoveryIdentity
  >[0]["connectionQuery"] & { data: MailConnectionState | undefined };
  sampleMode: boolean;
  draftAccount: MailConnectionState["accounts"][number] | undefined;
  t: ReturnType<typeof useT>;
  sessionStatus: ReturnType<typeof useSession>["status"];
  composeOpen: boolean;
  openedDraftId: string | null;
  threadId: string | null;
  updateParams: ReturnType<typeof useWorkspaceNavigation>["updateParams"];
}) {
  const {
    setComposeNotice,
    composeMode,
    pendingCreateRef,
    localDraftId,
    gmailDraftOriginal,
    composeDraft,
    composeCc,
    composeBcc,
    gmailDraftOriginalRecipients,
    composeAttachments,
    composeReplyAll,
    gmailDraftHasAttachments,
    providerAttachmentFingerprint,
    providerMessageId,
    pendingSends,
    pendingRecipients,
    gmailDraftThreading,
    hydratedDraftIdRef,
    acknowledgedDraftRef,
    setComposeDraft,
    setComposeCc,
    setComposeBcc,
    setComposeAttachments,
    setPendingRecipients,
    setComposeMode,
    setComposeReplyAll,
    setLocalDraftId,
    setGmailDraftThreading,
    setGmailDraftHasAttachments,
    setProviderAttachmentFingerprint,
    setProviderMessageId,
    setPendingSends,
    addPendingSend,
    restoredComposeReminderRef,
    setIsCheckingSend,
    setDiscardedDraft,
    setGmailDraftOriginal,
    setGmailDraftOriginalRecipients,
    setAutoFocusInlineBody,
    composerSendRef,
  } = state;
  const recoveryAccountKey =
    session?.orgId && (session.authUserId ?? session.userId)
      ? JSON.stringify([
          "mail-compose-account",
          session.authUserId ?? session.userId,
          session.orgId,
        ])
      : null;
  const rememberedRecoveryAccount = readRecoveryAccount(recoveryAccountKey);
  const recoveryAccountEmail = gmailAccountEmail ?? rememberedRecoveryAccount;
  const connectionLoading = mailConnectionQueryIsLoading(connectionQuery);
  const recoveryAccountDisconnected =
    !sampleMode &&
    Boolean(
      recoveryAccountEmail &&
      connectionQuery.data &&
      (draftAccount?.status === "needs_reauth" ||
        draftAccount?.status === "disabled" ||
        (!draftAccount &&
          rememberedRecoveryAccount?.toLowerCase() ===
            recoveryAccountEmail.toLowerCase())),
    );
  useEffect(() => {
    if (!recoveryAccountKey || sampleMode) return;
    try {
      if (recoveryAccountDisconnected)
        sessionStorage.removeItem(recoveryAccountKey);
      else if (draftAccount?.status === "connected" && gmailAccountEmail)
        sessionStorage.setItem(recoveryAccountKey, gmailAccountEmail);
    } catch {
      setComposeNotice(t("mail.compose.saveDraftError"));
    }
  }, [
    recoveryAccountKey,
    gmailAccountEmail,
    sampleMode,
    recoveryAccountDisconnected,
    draftAccount?.status,
    t,
  ]);
  const composeStore = useMailComposeDrafts({
    accountEmail: recoveryAccountEmail,
    accountDisconnected: recoveryAccountDisconnected,
    orgId: session?.orgId,
    sampleMode,
    sessionStatus,
    userId: session?.authUserId ?? session?.userId,
  });
  const location = useLocation();
  const navigationType = useNavigationType();
  const locationKey = location.key;
  const previousLocationKeyRef = useRef(locationKey);
  const historyReopenKeyRef = useRef<string | null>(null);
  historyReopenKeyRef.current = nextComposeHistoryReopenKey({
    navigationType,
    previousLocationKey: previousLocationKeyRef.current,
    locationKey,
    reopenKey: historyReopenKeyRef.current,
  });
  previousLocationKeyRef.current = locationKey;
  const reopenedFromHistory = historyReopenKeyRef.current === locationKey;
  const restoredTextRef = useRef(false);
  const [sendClosedLocationKey, setSendClosedLocationKey] = useState<
    string | null
  >(null);
  const composeSession = useComposeSession(composeOpen);
  const cleanupComposeStore = useCallback(
    (key: string) =>
      removeComposeStoreEntry(composeStore.remove, key, (failedKey, error) => {
        console.warn("[mail-2] Failed to remove compose store entry", {
          key: failedKey,
          error,
        });
      }),
    [composeStore.remove],
  );
  const composeContext = useMailComposeContext({
    identity: composeStore.scopeSignature,
    contextDraftId: openedDraftId,
    contextThreadId: composeMode === "forward" ? threadId : null,
  });
  const pendingCreate = pendingCreateRef.current;
  const composerPendingSend =
    pendingSends.find((send) => send.mutationId === composerSendRef.current) ??
    null;
  const providerUnsynced = Boolean(
    localDraftId &&
    (!gmailDraftOriginal ||
      composeDraft.to !== gmailDraftOriginal.to ||
      composeDraft.subject !== gmailDraftOriginal.subject ||
      !sameComposeBody(composeDraft, gmailDraftOriginal) ||
      JSON.stringify([composeCc, composeBcc]) !==
        JSON.stringify([
          gmailDraftOriginalRecipients?.cc,
          gmailDraftOriginalRecipients?.bcc,
        ])),
  );
  const recoveryDetails = useMemo(
    () => ({
      providerUnsynced,
      cc: composeCc,
      bcc: composeBcc,
      attachments: composeAttachments,
      mode: composeMode,
      replyAll: composeReplyAll,
      providerDraftId: localDraftId,
      contextDraftId: composeContext.contextDraftId,
      contextThreadId:
        composeContext.contextThreadId ??
        (composeMode === "reply" ? threadId : null),
      providerHasAttachments: gmailDraftHasAttachments,
      providerAttachmentFingerprint,
      providerMessageId,
      pendingSend: composerPendingSend,
      pendingCreate,
      pendingRecipients,
      threading: gmailDraftThreading,
    }),
    [
      composeCc,
      composeBcc,
      composeAttachments,
      composeMode,
      composeReplyAll,
      localDraftId,
      composeContext.contextDraftId,
      composeContext.contextThreadId,
      gmailDraftHasAttachments,
      providerAttachmentFingerprint,
      providerMessageId,
      composerPendingSend,
      pendingCreate,
      gmailDraftThreading,
      pendingRecipients,
      providerUnsynced,
    ],
  );
  const rawRecovery = useMailComposeRecovery({
    active: composeOpen,
    canSave: !openedDraftId || hydratedDraftIdRef.current === openedDraftId,
    draft: composeDraft,
    details: recoveryDetails,
    store: composeStore,
    onRestore: (saved) => {
      restoredTextRef.current = true;
      acknowledgedDraftRef.current = null;
      composerSendRef.current = saved.pendingSend?.mutationId ?? null;
      pendingCreateRef.current = saved.providerDraftId
        ? null
        : (saved.pendingCreate ?? null);
      composeContext.restore(saved);
      setComposeDraft(restoreComposeDraft(saved));
      setComposeCc(saved.cc);
      setComposeBcc(saved.bcc ?? []);
      setComposeAttachments(saved.attachments ?? []);
      setPendingRecipients(
        saved.pendingRecipients ?? { to: "", cc: "", bcc: "" },
      );
      setComposeMode(saved.mode ?? "new");
      setComposeReplyAll(saved.replyAll ?? false);
      setLocalDraftId(saved.providerDraftId ?? null);
      setGmailDraftThreading(saved.threading ?? null);
      setGmailDraftHasAttachments(saved.providerHasAttachments ?? false);
      setProviderAttachmentFingerprint(
        saved.providerAttachmentFingerprint ?? null,
      );
      setProviderMessageId(saved.providerMessageId ?? null);
      if (saved.pendingSend) addPendingSend(saved.pendingSend);
      if (openedDraftId) hydratedDraftIdRef.current = openedDraftId;
    },
    onError: () => setComposeNotice(t("mail.compose.saveDraftError")),
    onExactUnavailable: (reason) => {
      if (reason === "open-elsewhere")
        setComposeNotice(t("mail.compose.draftOpenElsewhere"));
      updateParams({ compose: null }, true);
    },
  });
  const persistComposeAttachments = useCallback(
    async (attachments: File[]) => {
      // Publish the composer's list before the durable write so a save that is
      // not ready yet cannot drop a supported file, and so the recovery effect
      // retries the write once the store opens.
      setComposeAttachments(attachments);
      await rawRecovery.persistNow(composeDraft, {
        ...recoveryDetails,
        attachments,
      });
    },
    [
      rawRecovery.persistNow,
      composeDraft,
      recoveryDetails,
      setComposeAttachments,
    ],
  );
  const beginRecovery = useCallback(
    (resume = false) => {
      pendingCreateRef.current = null;
      restoredTextRef.current = false;
      composerSendRef.current = null;
      composeContext.reset();
      rawRecovery.begin(resume);
    },
    [composeContext.reset, rawRecovery.begin],
  );
  const clearRecovery = useCallback(
    (expectedGeneration?: number) => {
      if (
        expectedGeneration !== undefined &&
        rawRecovery.getOwner().generation !== expectedGeneration
      ) {
        return;
      }
      pendingCreateRef.current = null;
      restoredTextRef.current = false;
      composeContext.reset();
      rawRecovery.clear(expectedGeneration);
    },
    [composeContext.reset, rawRecovery.clear, rawRecovery.getOwner],
  );
  const persistForOwner = async (
    owner: ReturnType<typeof rawRecovery.getOwner>,
    ...[draft, details]: Parameters<typeof rawRecovery.persistNowIfReady>
  ): Promise<boolean> => {
    const ownsRecovery = () =>
      rawRecovery.getOwner().generation === owner.generation;
    if (ownsRecovery()) {
      try {
        return await rawRecovery.persistNowIfReady(draft, details);
      } catch (error) {
        if (ownsRecovery()) throw error;
      }
    }
    if (!owner.draftId) {
      if (details.pendingSend)
        throw new Error("Pending send state is not durable.");
      return false;
    }
    await composeStore.save(owner.draftId, draft, details);
    return true;
  };
  const recovery = {
    ...rawRecovery,
    persistForOwner,
    begin: beginRecovery,
    clear: clearRecovery,
  };
  const previousRecoveryScope = useRef<string | null>(null);
  const recoveryIdentity = mailComposeRecoveryIdentity({
    accountEmail: recoveryAccountEmail,
    connectionQuery,
    orgId: session?.orgId,
    sampleMode,
    sessionStatus,
    userId: session?.authUserId ?? session?.userId,
  });
  const recoveryIdentityRef = useRef(recoveryIdentity);
  recoveryIdentityRef.current = recoveryIdentity;
  useEffect(() => {
    const scope = recoveryIdentity;
    if (previousRecoveryScope.current !== scope)
      pendingCreateRef.current = null;
    if (!scope) {
      restoredComposeReminderRef.current = null;
      return;
    }
    const previous = previousRecoveryScope.current;
    previousRecoveryScope.current = scope;
    if (!previous || previous === scope) return;
    restoredComposeReminderRef.current = null;
    setComposeDraft({ to: "", subject: "", body: "" });
    setComposeCc([]);
    setComposeBcc([]);
    setComposeAttachments([]);
    setPendingRecipients({ to: "", cc: "", bcc: "" });
    setPendingSends([]);
    setIsCheckingSend(false);
    setDiscardedDraft(null);
    setComposeNotice("");
    setLocalDraftId(null);
    setGmailDraftThreading(null);
    setGmailDraftOriginal(null);
    setGmailDraftOriginalRecipients(null);
    setGmailDraftHasAttachments(false);
    setProviderAttachmentFingerprint(null);
    setProviderMessageId(null);
    updateParams({ compose: null, draftId: null, selectedDraft: null });
  }, [recoveryIdentity, updateParams]);
  const recoveryUnavailable =
    sessionStatus !== "loading" &&
    !(connectionLoading && !sampleMode && !recoveryAccountEmail) &&
    (!session?.orgId ||
      !(session.authUserId ?? session.userId) ||
      recoveryAccountDisconnected);
  const threadDraftRef = useRef<{ threadId: string; draftId: string } | null>(
    null,
  );
  const previousLocalDraftIdRef = useRef<string | null>(null);
  useEffect(() => {
    const previous = previousLocalDraftIdRef.current;
    previousLocalDraftIdRef.current = localDraftId;
    if (
      previous &&
      !localDraftId &&
      threadDraftRef.current?.draftId === previous
    )
      threadDraftRef.current = null;
  }, [localDraftId]);
  useEffect(() => {
    if (!composeOpen) setAutoFocusInlineBody(true);
  }, [composeOpen]);
  return {
    recoveryAccountEmail,
    composeStore,
    locationKey,
    reopenedFromHistory,
    restoredTextRef,
    sendClosedLocationKey,
    setSendClosedLocationKey,
    composeSession,
    cleanupComposeStore,
    composeContext,
    composerPendingSend,
    recoveryDetails,
    persistComposeAttachments,
    beginRecovery,
    recovery,
    recoveryIdentity,
    recoveryIdentityRef,
    recoveryUnavailable,
    threadDraftRef,
  };
}
