import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router";

import type { AvailabilitySlot } from "../../../shared/booking-pages";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import type { InboxThreadDetailResult } from "../../../shared/thread-detail";
import { useMailComposePopoutRequest } from "../../hooks/use-mail-compose-navigation-request";
import {
  actionErrorMessage,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import {
  readCachedConnectionState,
  writeCachedConnectionState,
} from "../../lib/mail-connection-cache";
import { readProvisionalMailViewer } from "../../lib/mail-provisional-viewer";
import {
  readMailSwrThreadDetail,
  writeMailSwrThreadDetail,
} from "../../lib/mail-swr-cache";
import { preloadComposeRichBody } from "../compose/DeferredComposeRichBody";
import { useAccountSignature } from "../compose/use-account-signature";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { useArchiveUndoStore } from "./archive-undo-store";
import { EmbeddedComposeSurface } from "./EmbeddedComposeSurface";
import {
  GMAIL_THREAD_GC_TIME_MS,
  mailSessionViewerId,
} from "./inbox-query-cache";
import { parseWorkspaceRoute } from "./mail-workspace-route";
import { nextReplyBinding, type ReplyBinding } from "./mail-workspace-utils";
import { MailComposeRecoveryPlaceholder } from "./MailComposeRecoveryPlaceholder";
import { MailComposeRegion } from "./MailComposeRegion";
import { MailWorkspaceNotification } from "./MailWorkspaceNotification";
import { useBookingPages } from "./use-booking-pages";
import {
  useComposeDraftMutation,
  useMailComposeController,
} from "./use-mail-compose-controller";
import { useMailComposeRecoveryController } from "./use-mail-compose-recovery-controller";
import { useMailComposeState } from "./use-mail-compose-state";
import { useOptimisticSend } from "./use-optimistic-send";
import { useWorkspaceComposeNavigation } from "./use-workspace-compose-navigation";
import { useWorkspaceOnlineStatus } from "./use-workspace-online-status";
import { useWorkspaceSelectionSync } from "./use-workspace-selection-sync";
import { resolveWorkspaceAccountContext } from "./workspace-account-context";

const noWorkspaceEffect = () => {};
const isSignOutBusy = () => false;
const EMPTY_DRAFT_BATCH: readonly never[] = [];

export function MailComposeCard() {
  const t = useT();
  const { locale } = useLocale();
  const { session, status: sessionStatus } = useSession();
  const queryClient = useQueryClient();
  const online = useWorkspaceOnlineStatus();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentParams = useRef(searchParams);
  useLayoutEffect(() => {
    currentParams.current = searchParams;
  }, [searchParams]);

  const { selectedAccountEmail, threadId, openedDraftId } = parseWorkspaceRoute(
    searchParams,
    "",
  );
  const replyThreadId = threadId ?? searchParams.get("replyTo");
  const [requestedMode, setRequestedMode] = useState(() =>
    openedDraftId
      ? null
      : (searchParams.get("composeMode") ?? (replyThreadId ? "reply" : null)),
  );
  const [composeOpen, setComposeOpen] = useState(() => !requestedMode);
  useEffect(() => {
    if (openedDraftId) void preloadComposeRichBody().catch(() => {});
  }, [openedDraftId]);

  const updateParams = useCallback(
    (
      changes: Record<string, string | null>,
      replace = true,
      _query?: string,
      flushSync = false,
    ) => {
      const next = new URLSearchParams(currentParams.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (Object.hasOwn(changes, "compose"))
        setComposeOpen(changes.compose === "1");
      if (next.toString() === currentParams.current.toString()) return;
      currentParams.current = next;
      setSearchParams(next, { replace, flushSync });
    },
    [setSearchParams],
  );

  const state = useMailComposeState(
    replyThreadId ? "reply" : "new",
    undefined,
    replyThreadId || openedDraftId
      ? undefined
      : {
          to: searchParams.get("to") ?? "",
          subject: searchParams.get("subject") ?? "",
          body: searchParams.get("body") ?? "",
        },
  );
  const [mountTime] = useState(() => Date.now());
  const viewerId = mailSessionViewerId(session)?.trim() ?? "";
  const orgId = session?.orgId?.trim() ?? "";
  const viewerQueryKeyScope = useMemo(
    () => [viewerId, orgId],
    [viewerId, orgId],
  );
  const authenticated =
    sessionStatus === "authenticated" && Boolean(viewerId && orgId);
  const provisionalViewer = useMemo(
    () => (sessionStatus === "loading" ? readProvisionalMailViewer() : null),
    [sessionStatus],
  );
  const connectionCacheOwner = authenticated
    ? viewerId
    : (provisionalViewer?.userId ?? null);
  const connectionQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    {
      enabled: authenticated,
      queryKeyScope: viewerQueryKeyScope,
      interactive: false,
      placeholderData: () => readCachedConnectionState(connectionCacheOwner),
    },
  );
  useEffect(() => {
    if (!authenticated || connectionQuery.isPlaceholderData) return;
    writeCachedConnectionState(connectionQuery.data, viewerId);
  }, [
    authenticated,
    connectionQuery.data,
    connectionQuery.isPlaceholderData,
    viewerId,
  ]);
  const { gmailAccountEmail, draftAccount, gmailConnected, gmailCanWrite } =
    resolveWorkspaceAccountContext({
      data: undefined,
      selectedAccountEmail,
      connectionState: connectionQuery.data,
      reconnectableAccount: undefined,
    });
  const dataSource = gmailConnected ? ("gmail" as const) : undefined;
  const recoveryController = useMailComposeRecoveryController({
    state,
    composeOpen,
    connectionQuery,
    draftAccount,
    gmailAccountEmail,
    openedDraftId,
    sampleMode: false,
    session,
    sessionStatus,
    t,
    threadId: replyThreadId,
    updateParams,
  });
  const gmailDraftMutation = useComposeDraftMutation();
  const gmailDraftQuery = useActionQuery(
    "get-gmail-draft",
    { accountEmail: gmailAccountEmail ?? "", id: openedDraftId ?? "" },
    {
      method: "GET",
      uiOnly: true,
      enabled: authenticated && Boolean(gmailAccountEmail && openedDraftId),
      queryKeyScope: [...viewerQueryKeyScope, "mail"],
      staleTime: Infinity,
      gcTime: GMAIL_THREAD_GC_TIME_MS,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      batchRefetches: false,
      retry: false,
    },
  );

  const [focusedThreadMessage, setFocusedThreadMessage] = useState<{
    threadId: string;
    messageId: string;
  } | null>(null);
  const { mailSelectionSyncStatus, syncMailSelectionState } =
    useWorkspaceSelectionSync(
      authenticated ? replyThreadId : null,
      dataSource,
      0,
      replyThreadId,
    );
  const swrThreadSnapshot = useMemo(
    () =>
      authenticated && replyThreadId && gmailAccountEmail
        ? readMailSwrThreadDetail(
            {
              ownerId: viewerId,
              orgId,
              accountEmail: gmailAccountEmail,
            },
            replyThreadId,
          )
        : undefined,
    [authenticated, gmailAccountEmail, orgId, replyThreadId, viewerId],
  );
  const gmailThreadQuery = useActionQuery<InboxThreadDetailResult>(
    "get-gmail-thread",
    { accountEmail: gmailAccountEmail ?? "", threadId: replyThreadId ?? "" },
    {
      method: "POST",
      enabled:
        authenticated &&
        Boolean(gmailAccountEmail && replyThreadId) &&
        mailSelectionSyncStatus === "ready",
      queryKeyScope: [...viewerQueryKeyScope, "mail"],
      gcTime: GMAIL_THREAD_GC_TIME_MS,
      initialData: () => swrThreadSnapshot?.detail,
      initialDataUpdatedAt: () =>
        swrThreadSnapshot
          ? Math.min(swrThreadSnapshot.updatedAt, mountTime - 1)
          : undefined,
    },
  );
  useEffect(() => {
    if (
      !authenticated ||
      !gmailAccountEmail ||
      !gmailThreadQuery.data ||
      gmailThreadQuery.dataUpdatedAt < mountTime ||
      gmailThreadQuery.data.messages.length === 0
    ) {
      return;
    }
    writeMailSwrThreadDetail(
      {
        ownerId: viewerId,
        orgId,
        accountEmail: gmailAccountEmail,
      },
      gmailThreadQuery.data,
      gmailThreadQuery.dataUpdatedAt,
    );
  }, [
    authenticated,
    gmailAccountEmail,
    gmailThreadQuery.data,
    gmailThreadQuery.dataUpdatedAt,
    mountTime,
    orgId,
    viewerId,
  ]);
  const readyGmailDetail =
    gmailThreadQuery.data?.threadId === replyThreadId
      ? gmailThreadQuery.data
      : undefined;
  const optimisticSend = useOptimisticSend({
    scope: recoveryController.recoveryIdentity,
    threadId: replyThreadId,
    messages: readyGmailDetail?.messages,
  });
  const threadMessages = optimisticSend.messages;
  const replyBindingRef = useRef<ReplyBinding | null>(null);
  replyBindingRef.current = nextReplyBinding(
    replyBindingRef.current,
    composeOpen && state.composeMode === "reply",
    null,
    replyThreadId,
  );
  const { openReply, openForward } = useWorkspaceComposeNavigation({
    ...state,
    beginRecovery: recoveryController.recovery.begin,
    pendingSend: state.pendingSend || state.isSendingGmail,
    composeOpen,
    recoveryIdentity: recoveryController.recoveryIdentity,
    updateParams,
    threadMessages,
    threadId: replyThreadId,
    focusedThreadMessage,
    canEditMail: gmailCanWrite,
    dataSource,
    gmailAccountEmail,
    store: null,
    selectedItem: null,
    threadPresentationTitle: undefined,
  });
  const clearMode = useCallback(() => {
    setRequestedMode(null);
    updateParams({ composeMode: null, replyTo: null, thread: replyThreadId });
  }, [replyThreadId, updateParams]);
  useMailComposePopoutRequest({
    composeOpen,
    threadId: replyThreadId,
    threadMessages,
    focusedThreadMessage,
    dataSource,
    gmailAccountEmail,
    showTrashedMessageMarkers: true,
    mode: requestedMode,
    openForward,
    openReply,
    clearMode,
  });
  const prefillApplied = useRef(!replyThreadId || Boolean(openedDraftId));
  useEffect(() => {
    if (!composeOpen || openedDraftId || prefillApplied.current) return;
    prefillApplied.current = true;
    const to = searchParams.get("to");
    const subject = searchParams.get("subject");
    const body = searchParams.get("body");
    if (to === null && subject === null && body === null) return;
    state.setComposeDraft((draft) => ({
      ...draft,
      to: to ?? draft.to,
      subject: subject ?? draft.subject,
      body: body ?? draft.body,
    }));
  }, [composeOpen, openedDraftId, searchParams, state.setComposeDraft]);

  const [gmailActionError, setGmailActionError] = useState("");
  const reportGmailActionError = useCallback(
    (error: unknown) => {
      setGmailActionError(
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
      );
    },
    [t],
  );
  const archiveUndo = useArchiveUndoStore();
  const changingAccountRef = useRef(false);
  const settings = useMailSettings();
  const signature = useAccountSignature(
    gmailAccountEmail ?? session?.email ?? "",
    settings.signatureText,
  );
  const {
    bookingPages,
    saveBookingPage,
    markBookingPageUsed,
    createOneTimeLink,
  } = useBookingPages(authenticated && composeOpen, viewerQueryKeyScope);
  const createBookingLink = useCallback(
    (slots: AvailabilitySlot[]) => createOneTimeLink({ slots }),
    [createOneTimeLink],
  );
  const {
    localCompose,
    detachedSendNotice,
    undoDiscard,
    replyRefreshFailure,
    retryReplyRefresh,
    dismissReplyRefresh,
  } = useMailComposeController({
    state,
    recoveryController,
    optimisticSend,
    composeOpen,
    gmailAccountEmail,
    gmailConnected,
    gmailCanWrite,
    sampleMode: false,
    session,
    data: undefined,
    viewerQueryKeyScope,
    threadId: replyThreadId,
    t,
    replyBindingRef,
    selectedItem: null,
    signOutBusy: isSignOutBusy,
    gmailDraftMutation,
    gmailDraftQuery,
    setGmailActionError,
    queryClient,
    reportGmailActionError,
    automaticSignature: signature.status === "ready" ? signature.signature : "",
    destination: "mail",
    openedDraftId,
    updateParams,
    folderId: null,
    folderLabelId: null,
    splitId: "important",
    searchOpen: false,
    effectiveQueryText: "",
    clearDiscardedDraftBatch: noWorkspaceEffect,
    searchParams,
    discardedDraftBatch: EMPTY_DRAFT_BATCH,
    undoDiscardedDraftBatch: noWorkspaceEffect,
    gmailThreadQuery,
    undoScope: JSON.stringify([
      viewerQueryKeyScope,
      gmailAccountEmail,
      draftAccount?.connectionId,
    ]),
    sessionStatus,
    foregroundSendOnly: true,
    isChangingAccount: false,
    updateThreadTriage: () => undefined,
    setArchiveUndo: archiveUndo.setOffer,
    setArchiveUndoError: archiveUndo.setError,
    leaveOpenThread: noWorkspaceEffect,
    setFocusedThreadMessage,
    threadMessages,
    locale,
    replyQuoteTimeZone: primaryMailTimeZone(settings),
    readyGmailDetail,
    online,
    changingAccountRef,
    autoBccAddresses: settings.autoBccAddresses,
    bookingPages,
    saveBookingPage,
    markBookingPageUsed,
    createBookingLink,
    clearInsertedSnippet: noWorkspaceEffect,
    standalone: true,
    ComposeRegion: MailComposeRegion,
  });

  if (sessionStatus === "loading") {
    return (
      <EmbeddedComposeSurface>
        <MailComposeRecoveryPlaceholder />
      </EmbeddedComposeSurface>
    );
  }
  if (!authenticated) {
    return (
      <div className="p-4" role="alert">
        <Link to="/home" target="_top">
          {t("mail.accounts.connectGmail" /* i18n-key-ignore */)}
        </Link>
      </div>
    );
  }
  const threadFailed = Boolean(
    requestedMode &&
    (gmailThreadQuery.isError || mailSelectionSyncStatus === "error"),
  );
  if (
    threadFailed ||
    (openedDraftId && gmailDraftQuery.isError) ||
    connectionQuery.isError
  ) {
    return (
      <div className="grid gap-2 p-4" role="alert">
        <span>
          {t(
            threadFailed
              ? "mail.thread.loadError"
              : "mail.compose.gmailActionError",
          )}
        </span>
        <button
          type="button"
          className="justify-self-start underline"
          onClick={() => {
            if (mailSelectionSyncStatus === "error")
              void syncMailSelectionState(replyThreadId);
            else if (threadFailed) void gmailThreadQuery.refetch();
            else if (gmailDraftQuery.isError) void gmailDraftQuery.refetch();
            else void connectionQuery.refetch();
          }}
        >
          {t("mail.accounts.retry")}
        </button>
      </div>
    );
  }
  if (!connectionQuery.isPending && !gmailConnected) {
    return (
      <div className="p-4" role="alert">
        <Link to="/home" target="_top">
          {t("mail.accounts.connectGmail" /* i18n-key-ignore */)}
        </Link>
      </div>
    );
  }
  return (
    <EmbeddedComposeSurface>
      {localCompose ??
        (requestedMode ? <MailComposeRecoveryPlaceholder /> : null)}
      <div className="fixed inset-x-0 bottom-0 z-20">
        {detachedSendNotice}
        <MailWorkspaceNotification
          composeOpen={composeOpen}
          composeNotice={state.composeNotice}
          composeNoticeKey={state.composeNoticeKey}
          onDismissNotice={() => state.setComposeNotice("")}
          actionError={gmailActionError}
          onDismissActionError={() => setGmailActionError("")}
          hasDiscardedDraft={Boolean(state.discardedDraft)}
          onUndoDiscard={undoDiscard}
          onDismissArchive={noWorkspaceEffect}
          onUndoArchive={noWorkspaceEffect}
          onRetryArchiveVerification={noWorkspaceEffect}
          localStandardNotification={false}
          onDismissPreview={noWorkspaceEffect}
          replyRefreshFailed={Boolean(replyRefreshFailure)}
          onRetryReplyRefresh={retryReplyRefresh}
          onDismissReplyRefresh={dismissReplyRefresh}
        />
      </div>
    </EmbeddedComposeSurface>
  );
}
