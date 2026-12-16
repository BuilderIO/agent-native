import { appBasePath } from "@agent-native/core/client/api-path";
import { defaultActionQueryRetry } from "@agent-native/core/client/use-action";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import {
  INBOX_SYNC_POLL_MS,
  type InboxThreadsResult,
} from "../../../shared/inbox-threads";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { useInboxPagination } from "../../hooks/use-inbox-pagination";
import { useInboxPreviewData } from "../../hooks/use-inbox-previews";
import { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { useRetainedInboxPreviews } from "../../hooks/use-retained-inbox-previews";
import { useSurfaceHidden } from "../../hooks/use-surface-hidden";
import {
  actionErrorCode,
  isTerminalActionError,
  useActionQuery,
  type useSession,
} from "../../lib/mail-action-hooks";
import {
  readCachedConnectionState,
  retryUnsentConnectionRead,
  writeCachedConnectionState,
} from "../../lib/mail-connection-cache";
import {
  mailListIdToSwrScope,
  readMailSwrList,
  toInboxThreadsResultFromSwr,
  toMailSwrSummaryFromInboxItem,
  writeMailSwrList,
} from "../../lib/mail-swr-cache";
import {
  INBOX_LIST_STALE_TIME_MS,
  isVerifiedMailViewer,
  readPersistedInboxList,
  resolveMailViewerIdentity,
  SAMPLE_INBOX_STALE_TIME_MS,
  writePersistedInboxList,
} from "./inbox-query-cache";
import { mirrorDrivesListFor } from "./mirror-drives-list";
import { restoredAccountInbox } from "./restored-account-inbox";
import { providerSearchRequest } from "./search-results";
import { useInboxConnectionResolution } from "./use-inbox-connection-resolution";
import { useInboxReadDeadline } from "./use-inbox-read-deadline";
import { useWorkspaceInboxData } from "./use-workspace-inbox-data";

function inboxQuotaDelay(error: unknown, failures = 1): number | null {
  const details = error as
    | { status?: unknown; retryAfterMs?: unknown }
    | null
    | undefined;
  const code = actionErrorCode(error);
  if (
    code !== "gmail_rate_limited" &&
    code !== "gmail_quota_cooldown" &&
    details?.status !== 429
  )
    return null;
  const exponent = Number.isFinite(failures)
    ? Math.max(0, Math.min(3, failures - 1))
    : 0;
  const baseDelay = Math.min(300_000, 60_000 * 2 ** exponent);
  const delay = Math.min(
    300_000,
    Math.round(baseDelay * (0.8 + Math.random() * 0.4)),
  );
  return typeof details?.retryAfterMs === "number" &&
    Number.isFinite(details.retryAfterMs) &&
    details.retryAfterMs > 0
    ? Math.max(delay, details.retryAfterMs)
    : delay;
}

export function useWorkspaceInboxQueries({
  splitId,
  deferBackgroundPaging,
  selectedThreadId,
  openThreadId,
  localFirstEnabled,
  localFirstStatus,
  localFirstProbe,
  systemFolderQuery,
  selectedFolderQuery,
  providerSearchActive,
  blankCommittedSearch,
  providerSearchQuery,
  searchOpen,
  starredFilter,
  unreadFilter,
  importantFilter,
  noReplyFilter,
  sampleMode,
  selectedAccountEmail,
  sessionStatus,
  session,
  remoteFolder,
  destination,
  draftsFolderOpen,
  folderLabelId,
  labelPaneOpen,
  viewerQueryKeyScope,
  folderId,
  queryText,
  unfinishedSearch,
  usingLocalInbox,
}: {
  splitId: string;
  deferBackgroundPaging?: boolean;
  selectedThreadId?: string | null;
  openThreadId?: string | null;
  localFirstEnabled: boolean;
  localFirstStatus: string;
  localFirstProbe: boolean;
  systemFolderQuery: string | null;
  selectedFolderQuery: string | null;
  providerSearchActive: boolean;
  blankCommittedSearch: boolean;
  providerSearchQuery: string;
  searchOpen: boolean;
  starredFilter: boolean;
  unreadFilter: boolean;
  importantFilter: boolean;
  noReplyFilter: boolean;
  sampleMode: boolean;
  selectedAccountEmail: string;
  sessionStatus: ReturnType<typeof useSession>["status"];
  session: ReturnType<typeof useSession>["session"];
  remoteFolder: boolean;
  destination: "mail" | "calendar";
  draftsFolderOpen: boolean;
  folderLabelId: string | null;
  labelPaneOpen: boolean;
  viewerQueryKeyScope: string[];
  folderId: string | null;
  queryText: string;
  unfinishedSearch: boolean;
  usingLocalInbox: boolean;
}) {
  const viewerUserId = (
    session?.authUserId ??
    session?.userId ??
    session?.email
  )?.trim();
  const verifiedViewer = isVerifiedMailViewer(
    sessionStatus,
    viewerUserId,
    session?.orgId,
  );
  // A first sign-in can precede workspace membership. Losing an established
  // scope must still stop reads, including the connection check.
  const lastVerifiedViewer = useRef<string | null>(null);
  useEffect(() => {
    if (verifiedViewer) lastVerifiedViewer.current = viewerUserId ?? null;
    else if (sessionStatus === "unauthenticated")
      lastVerifiedViewer.current = null;
  }, [verifiedViewer, viewerUserId, sessionStatus]);
  const canCheckConnection =
    verifiedViewer ||
    (sessionStatus === "authenticated" &&
      Boolean(viewerUserId) &&
      session?.orgId == null &&
      lastVerifiedViewer.current !== viewerUserId &&
      !sampleMode &&
      !selectedAccountEmail.trim());
  const viewerIdentity = resolveMailViewerIdentity(
    sessionStatus,
    viewerUserId,
    session?.orgId,
  );
  const canReadInbox =
    folderId !== "knowledge-base" &&
    sessionStatus !== "loading" &&
    sessionStatus !== "signing-out" &&
    (sampleMode || verifiedViewer);
  // Sample inbox toggles filter the selected split locally. Sending them
  // as a typed search would expand the read to every split.
  const filterSearchTerms =
    !searchOpen && folderId
      ? [
          starredFilter ? "is:starred" : "",
          unreadFilter ? "is:unread" : "",
          importantFilter ? "is:important" : "",
          noReplyFilter && !sampleMode ? "from:me" : "",
        ].filter(Boolean)
      : [];
  const requestScope = JSON.stringify([
    sessionStatus,
    session?.authUserId ?? session?.userId ?? session?.email,
    session?.orgId,
    viewerQueryKeyScope,
    destination,
    sampleMode,
    selectedAccountEmail.trim().toLowerCase(),
    splitId,
    localFirstEnabled,
    localFirstStatus,
    systemFolderQuery,
    selectedFolderQuery,
    providerSearchActive,
    providerSearchQuery,
    searchOpen,
    filterSearchTerms,
    blankCommittedSearch,
    unfinishedSearch,
    draftsFolderOpen,
    folderLabelId,
    folderId,
    Boolean(queryText.trim()),
    remoteFolder,
  ]);
  const summaryScope = JSON.stringify([
    session?.authUserId ?? session?.userId ?? session?.email,
    session?.orgId,
    viewerQueryKeyScope,
  ]);
  const refusedInboxScopes = useRef(new Set<string>());
  const refusedSummaryScopes = useRef(new Set<string>());
  const reconciliationBlocked =
    refusedInboxScopes.current.has(requestScope) ||
    refusedSummaryScopes.current.has(summaryScope);
  const onReconciliationTerminal = useCallback(
    (target: "summary" | "inbox") => {
      if (target === "summary") refusedSummaryScopes.current.add(summaryScope);
      else refusedInboxScopes.current.add(requestScope);
    },
    [requestScope, summaryScope],
  );
  const policyScope = JSON.stringify([
    session?.authUserId ?? session?.userId ?? session?.email,
    session?.orgId,
    selectedAccountEmail.trim().toLowerCase(),
    sampleMode,
  ]);
  const policyState = useRef<{ scope: string; error: unknown | null }>({
    scope: policyScope,
    error: null,
  });
  if (policyState.current.scope !== policyScope)
    policyState.current = { scope: policyScope, error: null };
  const [, notifyPolicy] = useReducer((revision: number) => revision + 1, 0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const currentReadScope = useRef({
    requestScope,
    canReadInbox,
    canReadSummary: canReadInbox,
    verifiedViewer,
    canCheckConnection,
    policyBlocked: Boolean(policyState.current.error),
  });
  currentReadScope.current = {
    requestScope,
    canReadInbox,
    canReadSummary: canReadInbox,
    verifiedViewer,
    canCheckConnection,
    policyBlocked: Boolean(policyState.current.error),
  };
  const viewerCacheOwner = verifiedViewer
    ? (session?.authUserId ?? session?.userId ?? session?.email)?.trim() || null
    : null;
  const provisionalCacheOwner =
    viewerIdentity.state === "provisional" ? viewerIdentity.userId : null;
  const connectionQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    {
      interactive: false,
      beforeSend: async () => {
        if (
          !mounted.current ||
          currentReadScope.current.requestScope !== requestScope ||
          !currentReadScope.current.canCheckConnection ||
          refusedSummaryScopes.current.has(summaryScope)
        )
          throw new DOMException(
            "Mail account verification is unavailable.",
            "AbortError",
          );
      },
      enabled:
        canCheckConnection &&
        !refusedSummaryScopes.current.has(summaryScope) &&
        destination === "mail" &&
        (!sampleMode ||
          draftsFolderOpen ||
          labelPaneOpen ||
          Boolean(folderLabelId)),
      queryKeyScope: viewerQueryKeyScope,
      retry: retryUnsentConnectionRead,
      staleTime: 0,
      placeholderData: () =>
        readCachedConnectionState(viewerCacheOwner ?? provisionalCacheOwner),
    },
  );
  useEffect(() => {
    if (!viewerCacheOwner || connectionQuery.isPlaceholderData) return;
    writeCachedConnectionState(connectionQuery.data, viewerCacheOwner);
  }, [
    connectionQuery.data,
    connectionQuery.isPlaceholderData,
    viewerCacheOwner,
  ]);

  const confirmedNoGmailAccounts =
    canCheckConnection &&
    destination === "mail" &&
    !sampleMode &&
    connectionQuery.data?.accounts.length === 0 &&
    !connectionQuery.isPending &&
    !connectionQuery.isFetching &&
    !connectionQuery.isPlaceholderData &&
    !connectionQuery.error;
  const selectedAccountListed = Boolean(
    !connectionQuery.isPlaceholderData &&
    connectionQuery.data?.accounts.some(
      (account) =>
        account.accountEmail.trim().toLowerCase() ===
        selectedAccountEmail.trim().toLowerCase(),
    ),
  );
  const selectedAccountKey = JSON.stringify([
    viewerQueryKeyScope,
    selectedAccountEmail.trim().toLowerCase(),
  ]);
  const verifiedAccountKey = useRef<string | null>(null);
  if (selectedAccountListed && !connectionQuery.isFetching)
    verifiedAccountKey.current = selectedAccountKey;
  else if (!selectedAccountListed) verifiedAccountKey.current = null;
  const selectedAccountVerified =
    sampleMode ||
    !selectedAccountEmail.trim() ||
    (selectedAccountListed &&
      verifiedAccountKey.current === selectedAccountKey);
  currentReadScope.current.canReadSummary =
    canReadInbox && !confirmedNoGmailAccounts;
  currentReadScope.current.canReadInbox =
    currentReadScope.current.canReadSummary;
  const guardRead = async (canRead: boolean) => {
    if (
      refusedInboxScopes.current.has(requestScope) ||
      refusedSummaryScopes.current.has(summaryScope)
    )
      throw new DOMException(
        "Inbox account verification was refused.",
        "AbortError",
      );
    if (
      !mounted.current ||
      currentReadScope.current.requestScope !== requestScope ||
      !canRead
    )
      throw new DOMException("Mail viewer scope is not ready.", "AbortError");
    if (currentReadScope.current.policyBlocked)
      throw Object.assign(
        new Error("Mail access is blocked by workspace policy."),
        { errorCode: "gmail_domain_policy_blocked", status: 403 },
      );
  };
  const beforeInboxRead = () =>
    guardRead(currentReadScope.current.canReadInbox);
  const beforeSummaryRead = () =>
    guardRead(currentReadScope.current.canReadSummary);
  const inboxParams = {
    splitId:
      localFirstEnabled && (folderId || searchOpen || providerSearchActive)
        ? "important"
        : splitId,
    searchQuery: [
      systemFolderQuery,
      selectedFolderQuery,
      providerSearchActive
        ? providerSearchRequest(providerSearchQuery)
        : providerSearchQuery,
      ...filterSearchTerms,
    ]
      .filter(Boolean)
      .join(" "),
    sample: sampleMode,
    deferPreviews: true,
    ...(folderId === "snoozed" ? { snoozedOnly: true } : {}),
    ...(!sampleMode &&
    folderId === "reminders" &&
    !providerSearchActive &&
    !queryText.trim()
      ? { remindersOnly: true }
      : {}),
    ...(selectedAccountEmail ? { accountEmail: selectedAccountEmail } : {}),
  };
  // The first page is issued before the route names the mailbox, so its result
  // is the same page the account-keyed query will ask for. Keep that page and
  // seed the account-keyed query with it instead of re-reading the provider.
  const accountFreeScope = JSON.stringify([
    viewerQueryKeyScope,
    { ...inboxParams, accountEmail: undefined },
  ]);
  const accountFreeResult = useRef<{
    scope: string;
    data: InboxThreadsResult;
  } | null>(null);
  const sameMailboxAccountResult =
    selectedAccountEmail &&
    selectedAccountVerified &&
    accountFreeResult.current?.scope === accountFreeScope &&
    accountFreeResult.current.data.connection.status === "connected" &&
    accountFreeResult.current.data.connection.accountEmail
      .trim()
      .toLowerCase() === selectedAccountEmail.trim().toLowerCase()
      ? accountFreeResult.current.data
      : undefined;
  const persistableInboxScope =
    !sampleMode &&
    destination === "mail" &&
    folderId !== "snoozed" &&
    !providerSearchActive &&
    !unfinishedSearch &&
    !queryText.trim() &&
    selectedAccountVerified;
  const persistedInboxRead = persistableInboxScope
    ? readPersistedInboxList(inboxParams, viewerQueryKeyScope)
    : { status: "unavailable" as const };
  const swrInboxScope =
    persistableInboxScope && !inboxParams.searchQuery.trim()
      ? mailListIdToSwrScope(
          folderId ? `folder:${folderId}` : inboxParams.splitId,
        )
      : null;
  const swrFallbackInbox =
    persistedInboxRead.status !== "ready" &&
    swrInboxScope &&
    viewerIdentity.state !== "none"
      ? (() => {
          const cached = readMailSwrList(
            {
              ownerId: viewerIdentity.userId,
              orgId: viewerIdentity.orgId,
              accountEmail: selectedAccountEmail || undefined,
            },
            swrInboxScope,
          );
          return cached
            ? toInboxThreadsResultFromSwr(
                cached.snapshot,
                cached.accountEmail,
                inboxParams.splitId,
              )
            : undefined;
        })()
      : undefined;
  const persistedInbox =
    persistedInboxRead.status === "ready"
      ? persistedInboxRead.data
      : swrFallbackInbox;
  const localInboxScopeReady =
    destination === "mail" &&
    localFirstEnabled &&
    !draftsFolderOpen &&
    !unfinishedSearch &&
    (!blankCommittedSearch || Boolean(queryText.trim()));
  const localInboxEnabled = localInboxScopeReady && selectedAccountVerified;
  const localInbox = useMailLocalInbox({
    enabled: localInboxEnabled,
    deferBackgroundPaging: deferBackgroundPaging ?? false,
    probe: localFirstProbe,
    sessionStatus,
    userId: session?.authUserId ?? session?.userId ?? session?.email,
    orgId: session?.orgId,
    accountEmail: selectedAccountEmail,
    connectionState: connectionQuery.data,
    listId: remoteFolder ? "inbox" : folderId ? `folder:${folderId}` : splitId,
    selectedThreadId: selectedThreadId ?? null,
    bodyThreadId: openThreadId ?? null,
    observeAllBodies: searchOpen && Boolean(queryText.trim()),
    searchQuery:
      remoteFolder || providerSearchActive || unfinishedSearch || searchOpen
        ? ""
        : [
            queryText,
            !searchOpen && starredFilter ? "is:starred" : "",
            !searchOpen && noReplyFilter ? "from:me" : "",
          ]
            .filter(Boolean)
            .join(" "),
  });
  // Once the local store has shown rows for a view it stays authoritative for
  // it: archiving the last thread must reach Inbox Zero, not fall back to a
  // mirror page that still lists what was just archived. On warm reload, wait
  // for IndexedDB to finish opening before enabling the mirror fallback so
  // cached views render locally without firing list-inbox-threads.
  const localSeedScope = `${
    viewerIdentity.state === "none"
      ? ""
      : JSON.stringify([viewerIdentity.userId, viewerIdentity.orgId])
  }|${selectedAccountEmail}|${folderId ?? splitId}`;
  const [seededLocalScope, setSeededLocalScope] = useState<string | null>(null);
  const localHasRows = seededLocalScope === localSeedScope;
  const inboxScopeReady =
    canReadInbox &&
    !confirmedNoGmailAccounts &&
    (sampleMode ||
      !localFirstEnabled ||
      remoteFolder ||
      providerSearchActive ||
      (usingLocalInbox &&
        localInbox.snapshot.status !== "opening" &&
        localInbox.data?.items.length === 0 &&
        localInbox.snapshot.initialSyncComplete === false) ||
      localFirstStatus !== "loading") &&
    (providerSearchActive
      ? Boolean(providerSearchQuery)
      : !blankCommittedSearch) &&
    !unfinishedSearch &&
    destination === "mail" &&
    !draftsFolderOpen &&
    (!folderLabelId || Boolean(selectedFolderQuery));
  const inboxEnabled =
    inboxScopeReady &&
    selectedAccountVerified &&
    (!usingLocalInbox ||
      (localInbox.snapshot.status !== "opening" &&
        localInbox.data?.items.length === 0 &&
        localInbox.snapshot.initialSyncComplete === false));
  const pendingPollBudget = useRef<{
    scope: string;
    since: number | null;
  }>({ scope: requestScope, since: null });
  if (pendingPollBudget.current.scope !== requestScope)
    pendingPollBudget.current = { scope: requestScope, since: null };
  const pollBudget = pendingPollBudget.current;
  const quotaPollBudget = useRef({
    scope: requestScope,
    errorCount: -1,
    failures: 0,
  });
  if (quotaPollBudget.current.scope !== requestScope)
    quotaPollBudget.current = {
      scope: requestScope,
      errorCount: -1,
      failures: 0,
    };
  const surfaceHidden = useSurfaceHidden();
  const remoteSearchActive =
    providerSearchActive ||
    Boolean(providerSearchQuery.trim()) ||
    Boolean(searchOpen && queryText.trim());
  const focusOff = sampleMode || remoteSearchActive || confirmedNoGmailAccounts;
  const pollOff = focusOff || surfaceHidden;
  const quotaBudget = quotaPollBudget.current;
  const inboxQuery = useActionQuery<InboxThreadsResult>(
    "list-inbox-threads",
    inboxParams,
    {
      method: "POST",
      beforeSend: beforeInboxRead,
      enabled: inboxEnabled && !reconciliationBlocked,
      ...(persistedInbox
        ? { initialData: persistedInbox, initialDataUpdatedAt: 0 }
        : sameMailboxAccountResult
          ? { initialData: sameMailboxAccountResult, initialDataUpdatedAt: 0 }
          : {}),
      placeholderData: (previous, previousQuery) =>
        restoredAccountInbox(previous, previousQuery?.queryKey, [
          "action",
          "list-inbox-threads",
          inboxParams,
          ...viewerQueryKeyScope,
          destination,
        ]),
      onServerResult: (result) => {
        if (persistableInboxScope) {
          writePersistedInboxList(inboxParams, viewerQueryKeyScope, result);
          const resultAccountEmail =
            result.connection.status === "connected"
              ? result.connection.accountEmail
              : selectedAccountEmail;
          if (
            swrInboxScope &&
            result.source === "gmail" &&
            resultAccountEmail &&
            viewerIdentity.state === "verified"
          ) {
            const basePath = appBasePath();
            writeMailSwrList(
              {
                ownerId: viewerIdentity.userId,
                orgId: viewerIdentity.orgId,
                accountEmail: resultAccountEmail,
              },
              swrInboxScope,
              result.items.map((item) =>
                toMailSwrSummaryFromInboxItem(
                  item,
                  resultAccountEmail,
                  basePath,
                ),
              ),
            );
          }
        }
      },
      retry: (failures, error) =>
        !sampleMode &&
        inboxQuotaDelay(error) === null &&
        defaultActionQueryRetry(failures, error),
      refetchOnReconnect: sampleMode
        ? false
        : (query) => inboxQuotaDelay(query.state.error) === null,
      refetchOnMount: sampleMode
        ? false
        : (query) => inboxQuotaDelay(query.state.error) === null,
      gcTime: 10 * 60_000,
      staleTime: sampleMode
        ? SAMPLE_INBOX_STALE_TIME_MS
        : INBOX_LIST_STALE_TIME_MS,
      // An active push watch invalidates the inbox as mail arrives, so the poll
      // is only the safety net; without a watch the fallback cadence applies.
      refetchInterval: pollOff
        ? false
        : (query) => {
            if (inboxQuotaDelay(query.state.error) !== null) {
              // Retry counters reset for each fetch. Count distinct quota
              // failures so separate polls also increase their delay.
              const errorCount = query.state.errorUpdateCount;
              if (errorCount !== quotaBudget.errorCount) {
                quotaBudget.errorCount = errorCount;
                quotaBudget.failures += 1;
              }
              return (
                inboxQuotaDelay(
                  query.state.error,
                  Number.isFinite(errorCount)
                    ? quotaBudget.failures
                    : query.state.fetchFailureCount,
                ) ?? false
              );
            }
            quotaBudget.errorCount = -1;
            quotaBudget.failures = 0;
            const data = query.state.data as InboxThreadsResult | undefined;
            const connection = data?.connection;
            if (
              connection &&
              (connection.status === "not_connected" ||
                connection.status === "selection_required")
            )
              return false;
            const sync = data?.sync;
            if (sync?.backgroundPaused) return false;
            // A push the last sync had not covered syncs now; otherwise a live
            // watch polls only as a safety net and a lapsed one uses the
            // fallback cadence.
            if (sync?.pushPending) {
              pollBudget.since ??= Date.now();
              // Pending work gets a brief burst, not a permanent fast poll
              // when a push notification remains ahead of the sync cursor.
              if (Date.now() - pollBudget.since < 15_000)
                return INBOX_SYNC_POLL_MS.pending;
            } else {
              pollBudget.since = null;
            }
            return sync?.pushWatch === "active"
              ? INBOX_SYNC_POLL_MS.pushActive
              : INBOX_SYNC_POLL_MS.fallback;
          },
      refetchIntervalInBackground: false,
      refetchOnWindowFocus: focusOff
        ? false
        : (query) =>
            !(query.state.data as InboxThreadsResult | undefined)?.sync
              ?.backgroundPaused &&
            !currentReadScope.current.policyBlocked &&
            inboxQuotaDelay(query.state.error) === null &&
            !isTerminalActionError(query.state.error) &&
            actionErrorCode(query.state.error) !== "gmail_reconnect_required" &&
            actionErrorCode(query.state.error) !==
              "gmail_domain_policy_blocked",
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  if (actionErrorCode(inboxQuery.error) === "gmail_domain_policy_blocked")
    policyState.current.error = inboxQuery.error;
  const inboxPolicyBlocked = Boolean(policyState.current.error);
  currentReadScope.current.policyBlocked = inboxPolicyBlocked;
  // The first page can resolve the mailbox before the route names it. Warm
  // the paired tab under the same account key the next click will read.
  const resolvedMailbox =
    !sampleMode &&
    inboxQuery.data?.source === "gmail" &&
    inboxQuery.data.connection.status === "connected"
      ? inboxQuery.data.connection.accountEmail
      : undefined;
  const alternateSplitId =
    splitId === "inbox"
      ? "important"
      : splitId === "important" &&
          resolvedMailbox &&
          inboxQuery.data?.splits.some((split) => split.id === "other")
        ? "other"
        : "inbox";
  const warmAlternateSplit =
    inboxEnabled &&
    !usingLocalInbox &&
    !reconciliationBlocked &&
    !inboxPolicyBlocked &&
    !inboxQuery.error &&
    !folderId &&
    !searchOpen &&
    !inboxParams.searchQuery &&
    (splitId === "inbox" || splitId === "important") &&
    (sampleMode
      ? inboxQuery.data?.source === "sample"
      : inboxQuery.data?.connection.status === "connected" &&
        (!selectedAccountEmail || selectedAccountEmail === resolvedMailbox) &&
        !inboxQuery.data.stale &&
        !inboxQuery.data.sync?.backgroundPaused);
  useActionQuery<InboxThreadsResult>(
    "list-inbox-threads",
    {
      ...inboxParams,
      splitId: alternateSplitId,
      ...(resolvedMailbox ? { accountEmail: resolvedMailbox } : {}),
    },
    {
      method: "POST",
      beforeSend: beforeInboxRead,
      enabled: (query) =>
        warmAlternateSplit &&
        query.state.data === undefined &&
        query.state.error === null,
      interactive: false,
      uiOnly: true,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      notifyOnChangeProps: [],
      gcTime: 10 * 60_000,
      staleTime: sampleMode
        ? SAMPLE_INBOX_STALE_TIME_MS
        : INBOX_LIST_STALE_TIME_MS,
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  const inboxNeedsPermissionReconnect =
    !sampleMode &&
    actionErrorCode(inboxQuery.error) === "gmail_reconnect_required";

  const reconnectableConnectedAccounts =
    connectionQuery.data?.accounts.filter(
      (account) =>
        account.status === "connected" || account.status === "needs_reauth",
    ) ?? [];
  const reconnectableAccount = selectedAccountEmail
    ? reconnectableConnectedAccounts.find(
        (account) =>
          account.accountEmail.toLocaleLowerCase() ===
          selectedAccountEmail.trim().toLocaleLowerCase(),
      )
    : reconnectableConnectedAccounts.length === 1
      ? reconnectableConnectedAccounts[0]
      : undefined;
  const needsPermissionReconnect =
    inboxNeedsPermissionReconnect && Boolean(reconnectableAccount);
  const localRowCount = localInbox.data?.items.length ?? 0;
  const localListSettled = localInbox.visibleListSettled === true;
  const localCalendarSplit =
    !folderId &&
    localInbox.data?.activeSplitId === splitId &&
    localInbox.snapshot.configuration.settings.splits.some(
      (split) =>
        split.externalId === splitId &&
        split.calendarClassification === true &&
        !split.isDisabled &&
        Boolean(split.query.trim()),
    );
  const calendarCoveragePending =
    localCalendarSplit &&
    !searchOpen &&
    localInbox.data?.connection.status === "connected" &&
    !localInbox.visibleListSettled &&
    !localInbox.data.page?.hasMore;
  const inboxReadDeadline = useInboxReadDeadline(
    (inboxEnabled && inboxQuery.isFetching && !inboxQuery.data) ||
      (usingLocalInbox &&
        localInboxScopeReady &&
        !surfaceHidden &&
        !localRowCount &&
        !localInbox.error &&
        !localInbox.profileRetryPending &&
        !localInbox.snapshot.backgroundPaused &&
        localInbox.snapshot.status !== "offline" &&
        (localInbox.isLoading ||
          localInbox.visibleFirstPagePending ||
          calendarCoveragePending ||
          (localCalendarSplit && localInbox.loadingMore))),
    requestScope,
  );
  const localSeeded = localHasRows || localListSettled;
  useEffect(() => {
    if (localRowCount > 0 || localListSettled) {
      setSeededLocalScope(localSeedScope);
    }
  }, [localRowCount, localSeedScope, localListSettled]);
  if (!verifiedViewer || inboxPolicyBlocked) accountFreeResult.current = null;
  else if (!selectedAccountEmail && inboxQuery.data)
    accountFreeResult.current = {
      scope: accountFreeScope,
      data: inboxQuery.data,
    };
  const sameMailboxResult =
    selectedAccountEmail &&
    selectedAccountVerified &&
    usingLocalInbox &&
    !inboxReadDeadline.expired &&
    (localInbox.isLoading || localInbox.visibleFirstPagePending) &&
    accountFreeResult.current?.scope === accountFreeScope &&
    accountFreeResult.current.data.connection.status === "connected" &&
    accountFreeResult.current.data.connection.accountEmail
      .trim()
      .toLowerCase() === selectedAccountEmail.trim().toLowerCase()
      ? accountFreeResult.current.data
      : undefined;
  const queryData = confirmedNoGmailAccounts
    ? undefined
    : (inboxQuery.data ?? sameMailboxResult);
  const localOwnsList = localSeeded || localCalendarSplit;
  const mirrorDriven = mirrorDrivesListFor({
    usingLocalInbox,
    localSeeded: localOwnsList,
    localRowCount,
    queryData,
  });
  const providerPagination = useInboxPagination({
    destination,
    enabled:
      canReadInbox &&
      !confirmedNoGmailAccounts &&
      !inboxPolicyBlocked &&
      (sampleMode ||
        !localFirstEnabled ||
        remoteFolder ||
        providerSearchActive ||
        mirrorDriven),
    firstPage: queryData,
    params: inboxParams,
    queryKeyScope: viewerQueryKeyScope,
  });
  if (
    actionErrorCode(providerPagination.policyError) ===
    "gmail_domain_policy_blocked"
  )
    policyState.current.error = providerPagination.policyError;
  currentReadScope.current.policyBlocked = Boolean(policyState.current.error);
  const sampleSearchPreviewActive =
    sampleMode &&
    searchOpen &&
    !providerSearchActive &&
    !unfinishedSearch &&
    Boolean(queryText.trim());
  const samplePreviewActive =
    sampleSearchPreviewActive ||
    (sampleMode &&
      !searchOpen &&
      !providerSearchActive &&
      !queryText.trim() &&
      !unreadFilter &&
      !importantFilter &&
      !noReplyFilter &&
      (folderId === "starred" || (!folderId && !starredFilter)));
  const samplePreviewFolderQuery = samplePreviewActive
    ? sampleSearchPreviewActive
      ? queryText
      : folderId === "starred"
        ? (systemFolderQuery ?? "is:starred")
        : null
    : null;
  const localStore = localInbox.store;
  const canKeep = useCallback(
    (id: string) => localStore?.routesThreadToList(id, splitId) ?? false,
    [localStore, splitId],
  );
  const data = useWorkspaceInboxData({
    sampleMode,
    queryData,
    providerData: providerPagination.data,
    canKeep:
      !folderId && !remoteSearchActive && localStore ? canKeep : undefined,
    localData: localInbox.data,
    usingLocalInbox,
    localSeeded: localOwnsList,
    inboxView: !folderId,
    splitId,
    samplePreviewSplitId: samplePreviewActive ? splitId : null,
    samplePreviewFolderQuery,
  });
  const previewData = useInboxPreviewData(
    data,
    verifiedViewer &&
      !confirmedNoGmailAccounts &&
      !currentReadScope.current.policyBlocked &&
      !sampleMode &&
      !usingLocalInbox &&
      (!selectedAccountEmail ||
        (data?.connection.status === "connected" &&
          data.connection.accountEmail.toLowerCase() ===
            selectedAccountEmail.trim().toLowerCase())),
    JSON.stringify(viewerQueryKeyScope),
    {
      beforeSend: beforeInboxRead,
      onPolicyBlocked: (error) => {
        if (
          !mounted.current ||
          policyState.current.scope !== policyScope ||
          policyState.current.error ||
          actionErrorCode(error) !== "gmail_domain_policy_blocked"
        )
          return;
        policyState.current.error = error;
        currentReadScope.current.policyBlocked = true;
        notifyPolicy();
      },
    },
  );
  const displayedData = useRetainedInboxPreviews(
    previewData,
    JSON.stringify(viewerQueryKeyScope),
  );
  const localSummaryResolution =
    usingLocalInbox &&
    canReadInbox &&
    !confirmedNoGmailAccounts &&
    !sampleMode &&
    localFirstStatus !== "loading" &&
    localInboxScopeReady;
  const connectionResolution = useInboxConnectionResolution({
    enabled:
      (localSummaryResolution || (inboxScopeReady && !sampleMode)) &&
      !inboxPolicyBlocked,
    mode: localSummaryResolution ? "local" : "provider",
    blocked: reconciliationBlocked,
    onTerminal: onReconciliationTerminal,
    scope: JSON.stringify([requestScope, inboxParams]),
    selectedAccountEmail,
    inbox: {
      data: localSummaryResolution ? localInbox.data : inboxQuery.data,
      error: localSummaryResolution ? localInbox.error : inboxQuery.error,
      isFetching: localSummaryResolution ? false : inboxQuery.isFetching,
      refetch: async () => {
        if (localSummaryResolution)
          throw new DOMException(
            "Local account checks do not fetch the provider Inbox.",
            "AbortError",
          );
        await beforeInboxRead();
        if (
          currentReadScope.current.requestScope !== requestScope ||
          refusedInboxScopes.current.has(requestScope) ||
          refusedSummaryScopes.current.has(summaryScope)
        )
          throw new DOMException(
            "Inbox request changed before reconciliation.",
            "AbortError",
          );
        return inboxQuery.refetch();
      },
    },
    connection: {
      data: connectionQuery.data,
      error: connectionQuery.error,
      isPending: connectionQuery.isPending,
      isFetching: connectionQuery.isFetching,
      refetch: async () => {
        await beforeSummaryRead();
        if (
          currentReadScope.current.requestScope !== requestScope ||
          refusedInboxScopes.current.has(requestScope) ||
          refusedSummaryScopes.current.has(summaryScope)
        )
          throw new DOMException(
            "Inbox request changed before account verification.",
            "AbortError",
          );
        return connectionQuery.refetch();
      },
    },
  });
  const disconnectedData = useMemo<InboxThreadsResult>(
    () => ({
      source: "gmail",
      connection: { status: "not_connected" },
      splits: [],
      activeSplitId: splitId,
      items: [],
    }),
    [splitId],
  );
  return {
    inboxReadTimedOut: inboxReadDeadline.expired,
    resetInboxReadDeadline: inboxReadDeadline.reset,
    inboxQuery: {
      ...inboxQuery,
      ...(connectionResolution ? { connectionResolution } : {}),
      ...(confirmedNoGmailAccounts ? { confirmedNoGmailAccounts } : {}),
      refetch: (...args: Parameters<typeof inboxQuery.refetch>) =>
        mounted.current &&
        currentReadScope.current.requestScope === requestScope &&
        currentReadScope.current.canReadInbox &&
        !currentReadScope.current.policyBlocked &&
        !refusedInboxScopes.current.has(requestScope) &&
        !refusedSummaryScopes.current.has(summaryScope)
          ? inboxQuery.refetch(...args)
          : Promise.resolve(inboxQuery),
    },
    connectionQuery: {
      ...connectionQuery,
      refetch: (...args: Parameters<typeof connectionQuery.refetch>) =>
        mounted.current &&
        currentReadScope.current.requestScope === requestScope &&
        currentReadScope.current.verifiedViewer &&
        !refusedSummaryScopes.current.has(summaryScope)
          ? connectionQuery.refetch(...args)
          : Promise.resolve(connectionQuery),
    },
    reconnectableAccount,
    needsPermissionReconnect,
    localInbox,
    providerPagination: {
      ...providerPagination,
      mirrorDriven,
      policyError: policyState.current.error,
    },
    data: confirmedNoGmailAccounts ? disconnectedData : displayedData,
  };
}
