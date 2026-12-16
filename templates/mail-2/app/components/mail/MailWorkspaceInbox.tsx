import { actionErrorCode } from "@agent-native/core/client/hooks";
import type { useActionQuery } from "@agent-native/core/client/hooks";
import { useT, type useLocale } from "@agent-native/core/client/i18n";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { IconArrowsSort } from "@tabler/icons-react";
import type {
  Dispatch,
  JSX,
  MutableRefObject,
  ReactNode,
  RefObject,
  SetStateAction,
} from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import type { MailPriorityStatus } from "../../../shared/mail-priority.js";
import { isUndefinedMailSplit } from "../../../shared/mail-split-definition";
import type { MailSyncState } from "../../../shared/mail-sync-state";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail.js";
import { prioritizeCachedSplitPaint } from "../../lib/mail-navigation-pause";
import { MailCommandReminderRegion } from "../reminders/MailCommandReminderRegion";
import { Button } from "../ui/button";
import { aiSplitInboxState } from "./ai-split-inbox-state";
import { GeneratedInboxShell } from "./generated/GeneratedInboxShell";
import type { InboxRowSelection } from "./inbox-keyboard";
import { inboxLoadErrorDetail } from "./inbox-load-error";
import {
  inboxQueryErrorBlocksList,
  localInboxErrorBlocksList,
  useSettledRefreshError,
} from "./inbox-refresh-error";
import { toLabelCatalogEntry } from "./inbox-row-labels";
import { InboxList, sentRowIsListed, type InboxListProps } from "./InboxList";
import { MailCustomViewBar } from "./MailCustomViewBar";
import { MailPendingArchive } from "./MailPendingArchive";
import { MailSearchToolbar } from "./MailSearchToolbar";
import {
  MobileInboxShell,
  useMobileInboxShell,
} from "./mobile/MobileInboxShell";
import type { SearchLabelSuggestion } from "./search-state";
import type { InboxSplit, InboxThreadItem } from "./types";
import { useAdoptGmailConnection } from "./use-adopt-gmail-connection";
import type { AiSplitStreamState } from "./use-ai-split-stream";
import type { MailCustomViewState } from "./use-mail-custom-view";
import { useModalHistoryEntry } from "./use-modal-history-entry";
import type { useWorkspaceInboxQueries } from "./use-workspace-inbox-queries";
import type { useWorkspaceTriage } from "./use-workspace-triage";
import { createWorkspaceInboxActions } from "./workspace-inbox-actions";

type InboxQueries = ReturnType<typeof useWorkspaceInboxQueries>;
type LabelsQuery = ReturnType<
  typeof useActionQuery<undefined, "list-gmail-labels">
>;

/**
 * Whether the inbox should say more mail is still to sync. The local-first list
 * pages lazily, so its own coverage stays "recent" until a person scrolls to the
 * end; only the server mirror knows whether the mailbox itself is synced.
 */
export function inboxSyncCoverageIncomplete(input: {
  usingLocalInbox: boolean;
  serverCoverage: "recent" | "complete" | null | undefined;
  listCoverage: "recent" | "complete" | null | undefined;
  activeSplitId: string;
  splits: ReadonlyArray<{ id: string; complete?: boolean }>;
}): boolean {
  if (input.usingLocalInbox)
    return input.serverCoverage != null && input.serverCoverage !== "complete";
  if (input.listCoverage === "recent") return true;

  // The list adapter only reconciles counts for the requested split.
  if (
    input.listCoverage === "complete" &&
    input.splits.find((split) => split.id === input.activeSplitId)?.complete ===
      true
  )
    return false;

  return input.splits.some((split) => split.complete === false);
}

export function MailWorkspaceInbox({
  customView,
  customViewDraftId,
  customViewCompose,
  onOpenCustomViewDraft,
  inline = false,
  onArchiveCustomSection,
  pendingInboxDelivery,
  recentDraft,
  pendingSentRows,
  online,
  localFirstEnabled,
  remoteFolder,
  sampleMode,
  data,
  queryText,
  generatedShellRequested,
  searchOpen,
  searchEditorVisible = true,
  inboxReadTimedOut = false,
  resetInboxReadDeadline,
  searchHint,
  blankCommittedSearch,
  searchResultsPending = false,
  setListKeyboardFocused,
  updateParams,
  setQueryText,
  setSelectedFolderQuery,
  setSelectedForAction,
  setSearchSuggestionsOpen,
  setSearchSuggestionSelected,
  localInbox,
  openItem,
  onPrefetchThread,
  threadOpen = false,
  filteredItems,
  commandStartsUnhighlightedRef,
  setCommandThread,
  setCommandOpen,
  locale,
  visibleSplits,
  allCount,
  activeSplitId,
  sortMode = activeSplitId === "inbox" ? "priority" : "recent",
  priorityStatus,
  onSortModeChange,
  lowPriorityCount = 0,
  lowPriorityCollapsed = false,
  onToggleLowPriority,
  onArchiveLowPriority,
  highPriorityCount = 0,
  highPriorityCollapsed = false,
  onToggleHighPriority,
  onArchiveHighPriority,
  mediumPriorityCount = 0,
  mediumPriorityCollapsed = false,
  onToggleMediumPriority,
  onArchiveMediumPriority,
  noisePriorityCount = 0,
  noisePriorityCollapsed = true,
  onToggleNoisePriority,
  onArchiveNoisePriority,
  usingLocalInbox,
  providerPagination,
  activeFolderTitle,
  listFilterActive = false,
  activeFilterLabels,
  onClearFilters,
  isSentView,
  isSpamView,
  labelPaneOpen,
  askAiOpen,
  selectedItem,
  selectedId,
  selectedForAction,
  inboxRowRefs,
  localFirstStatus,
  inboxQuery,
  connectionQuery,
  folderLabelId,
  gmailLabelsQuery,
  needsPermissionReconnect,
  accountRestoring = false,
  mailSync,
  mailSyncPending = false,
  onRetryMailSync,
  onRetryFailedWrites,
  onDismissFailedWrites,
  accountChoices,
  selectedAccountEmail,
  connectionAccountEmail,
  reconnectableAccount,
  connectGmail,
  reconnectGmail,
  isDark,
  onSetTheme,
  onSignOut,
  changeGmailAccount,
  canEditMail,
  updateThreadTriage,
  toggleSearch,
  clearSearch,
  openCompose,
  searchLabel,
  showSampleEmptySearchField,
  showSampleSearchTokenUnderlay,
  showCommittedSearchTokenUnderlay,
  searchInput,
  showSampleLabelSearchSuggestions,
  searchSuggestionSelected,
  acceptSearchLabelSuggestion,
  searchLabelSuggestion,
  setLabelPaneOpen,
  onToggleFolderPane,
  providerSearchActive,
  splitSettingsContent,
  splitSettingsDirty,
  splitSettingsSaving,
  rowPendingStatus,
  onBulkAction,
  selectionScope,
  failedReminderThreads,
  offlineSendThreads,
  aiSplitStream,
}: {
  online: boolean;
  localFirstEnabled: boolean;
  remoteFolder: boolean;
  sampleMode: boolean;
  data: InboxThreadsResult | undefined;
  queryText: string;
  generatedShellRequested: boolean;
  searchOpen: boolean;
  searchEditorVisible?: boolean;
  inboxReadTimedOut?: boolean;
  resetInboxReadDeadline?: () => void;
  searchHint?: ReactNode;
  blankCommittedSearch: boolean;
  searchResultsPending?: boolean;
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
    searchQuery?: string,
  ) => void;
  setQueryText: Dispatch<SetStateAction<string>>;
  setSelectedFolderQuery: Dispatch<SetStateAction<string | null>>;
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
  setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
  localInbox: InboxQueries["localInbox"];
  openItem: (item: InboxThreadItem, replace?: boolean) => void;
  onPrefetchThread?: (item: InboxThreadItem) => void;
  threadOpen?: boolean;
  filteredItems: InboxThreadItem[];
  pendingInboxDelivery?: boolean;
  recentDraft?: InboxListProps["recentDraft"];
  pendingSentRows?: InboxListProps["pendingSentRows"];
  commandStartsUnhighlightedRef: RefObject<boolean>;
  setCommandThread: Dispatch<SetStateAction<InboxThreadItem | null>>;
  setCommandOpen: Dispatch<SetStateAction<boolean>>;
  locale: ReturnType<typeof useLocale>["locale"];
  visibleSplits: InboxSplit[];
  allCount?: InboxListProps["allCount"];
  activeSplitId: string;
  sortMode?: "recent" | "priority";
  priorityStatus?: MailPriorityStatus;
  onSortModeChange?: (() => void) | undefined;
  lowPriorityCount?: number;
  lowPriorityCollapsed?: boolean;
  onToggleLowPriority?: (() => void) | undefined;
  onArchiveLowPriority?: (() => void) | undefined;
  highPriorityCount?: number;
  highPriorityCollapsed?: boolean;
  onToggleHighPriority?: (() => void) | undefined;
  onArchiveHighPriority?: (() => void) | undefined;
  mediumPriorityCount?: number;
  mediumPriorityCollapsed?: boolean;
  onToggleMediumPriority?: (() => void) | undefined;
  onArchiveMediumPriority?: (() => void) | undefined;
  noisePriorityCount?: number;
  noisePriorityCollapsed?: boolean;
  onToggleNoisePriority?: (() => void) | undefined;
  onArchiveNoisePriority?: (() => void) | undefined;
  usingLocalInbox: boolean;
  providerPagination: InboxQueries["providerPagination"];
  activeFolderTitle: string | undefined;
  listFilterActive?: boolean;
  activeFilterLabels?: readonly string[];
  onClearFilters?: () => void;
  isSentView?: boolean;
  isSpamView: boolean;
  labelPaneOpen: boolean;
  askAiOpen: boolean;
  selectedItem: InboxThreadItem | null;
  selectedId?: string | null;
  selectedForAction: InboxRowSelection;
  inboxRowRefs: MutableRefObject<Map<string, HTMLElement>>;
  localFirstStatus: string;
  inboxQuery: InboxQueries["inboxQuery"];
  connectionQuery: InboxQueries["connectionQuery"];
  folderLabelId: string | null;
  gmailLabelsQuery: LabelsQuery;
  needsPermissionReconnect: boolean;
  accountRestoring?: boolean;
  mailSync?: MailSyncState;
  mailSyncPending?: boolean;
  onRetryMailSync?: () => void;
  onRetryFailedWrites?: () => void;
  onDismissFailedWrites?: () => void;
  accountChoices: InboxListProps["accountChoices"];
  selectedAccountEmail: string;
  connectionAccountEmail: string | undefined;
  reconnectableAccount: MailConnectionState["accounts"][number] | undefined;
  connectGmail: () => void;
  reconnectGmail: () => void;
  isDark?: boolean;
  onSetTheme?: (theme: "light" | "dark") => void;
  onSignOut?: () => void;
  changeGmailAccount: (email: string) => void;
  customView?: MailCustomViewState | null;
  customViewDraftId?: string | null;
  customViewCompose?: ReactNode;
  onOpenCustomViewDraft?: (draftId: string, threadId: string) => void;
  inline?: boolean;
  onArchiveCustomSection?: (items: InboxThreadItem[]) => void;
  canEditMail: boolean;
  updateThreadTriage: ReturnType<
    typeof useWorkspaceTriage
  >["updateThreadTriage"];
  toggleSearch: () => void;
  clearSearch?: () => void;
  openCompose: (
    to?: string,
    keepThread?: boolean,
    autoFocusRecipient?: boolean,
  ) => void;
  searchLabel: string;
  showSampleEmptySearchField: boolean;
  showSampleSearchTokenUnderlay: boolean;
  showCommittedSearchTokenUnderlay: boolean;
  searchInput: JSX.Element;
  showSampleLabelSearchSuggestions: boolean;
  searchSuggestionSelected: boolean;
  acceptSearchLabelSuggestion: () => string | undefined;
  searchLabelSuggestion: SearchLabelSuggestion | null;
  setLabelPaneOpen: Dispatch<SetStateAction<boolean>>;
  onToggleFolderPane?: () => void;
  providerSearchActive: boolean;
  splitSettingsContent: ReactNode;
  splitSettingsDirty: boolean;
  splitSettingsSaving: boolean;
  rowPendingStatus: InboxListProps["rowPendingStatus"];
  failedReminderThreads: InboxListProps["failedReminderThreads"];
  offlineSendThreads: InboxListProps["offlineSendThreads"];
  onBulkAction?: (
    key: "e" | "s" | "toggle-read-selection",
    restore?: boolean,
  ) => void;
  selectionScope?: string;
  aiSplitStream?: AiSplitStreamState;
}) {
  const t = useT();
  const pendingSplitIdRef = useRef<string | null>(null);
  const pendingSplitItemsRef = useRef<InboxThreadItem[] | null>(null);
  const confirmedNoGmailAccounts = inboxQuery.confirmedNoGmailAccounts;
  const heldSplitItems =
    pendingSplitIdRef.current === activeSplitId &&
    filteredItems.length === 0 &&
    (pendingSplitItemsRef.current?.length ?? 0) > 0 &&
    (inboxQuery.isFetching || localInbox.isLoading)
      ? pendingSplitItemsRef.current
      : null;
  const visibleItems =
    heldSplitItems ??
    (confirmedNoGmailAccounts && !customView ? [] : filteredItems);
  const catalogLabels =
    gmailLabelsQuery.data?.labels ?? localInbox.cachedLabels;
  const labelCatalog = useMemo(
    () => catalogLabels?.map(toLabelCatalogEntry),
    [catalogLabels],
  );
  const localPaging = usingLocalInbox && !providerPagination.mirrorDriven;
  const localPriorityCursor =
    localPaging &&
    sortMode === "priority" &&
    !customView &&
    !threadOpen &&
    !searchOpen &&
    online
      ? data?.page?.nextCursor
      : null;
  const lastPriorityPage = useRef<{
    store: typeof localInbox.store;
    cursor: string;
  } | null>(null);
  useEffect(() => {
    if (
      !localPriorityCursor ||
      !localInbox.store ||
      localInbox.loadingMore ||
      activeFolderTitle ||
      localInbox.error ||
      localInbox.isLoading ||
      (lastPriorityPage.current?.store === localInbox.store &&
        lastPriorityPage.current.cursor === localPriorityCursor)
    )
      return;
    const timer = window.setTimeout(() => {
      lastPriorityPage.current = {
        store: localInbox.store,
        cursor: localPriorityCursor,
      };
      void localInbox.loadMore();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [
    activeFolderTitle,
    localInbox.error,
    localInbox.isLoading,
    localInbox.loadMore,
    localInbox.loadingMore,
    localInbox.store,
    localPriorityCursor,
  ]);
  const localCalendarSplit =
    usingLocalInbox &&
    !activeFolderTitle &&
    !searchOpen &&
    !queryText &&
    localInbox.snapshot.configuration.settings.splits.some(
      (split) =>
        split.externalId === activeSplitId &&
        !split.isDisabled &&
        split.calendarClassification,
    );
  const calendarSplitSettled =
    localCalendarSplit && localInbox.visibleListSettled;
  const activeInboxError = confirmedNoGmailAccounts
    ? null
    : sampleMode || !localFirstEnabled || remoteFolder || providerSearchActive
      ? (providerPagination.policyError ?? inboxQuery.error)
      : localInbox.error;
  // The banners above the list use the settled error: a retryable refresh
  // failure between two good polls is not shown, so the saved-mail banner
  // cannot flash on and off with every poll.
  const bannerInboxError = useSettledRefreshError(
    activeInboxError,
    filteredItems.length > 0,
    selectedAccountEmail ||
      connectionAccountEmail ||
      reconnectableAccount?.accountEmail ||
      "",
    // A folder read has no interval poll behind it, so its failed refresh is
    // shown at once instead of leaving cached rows with no warning.
    { deferTransient: !activeFolderTitle },
  );
  const connectionResolution = inboxQuery.connectionResolution;
  // The store reports a deployment Gmail pause as a flag, not an error, so a
  // cold paused inbox with no rows would otherwise read as Inbox Zero.
  const providerPausedEmpty =
    localFirstEnabled &&
    !sampleMode &&
    !remoteFolder &&
    !providerSearchActive &&
    localInbox.snapshot.providerPaused === true &&
    filteredItems.length === 0;
  const providerPaused =
    localFirstEnabled &&
    !sampleMode &&
    !remoteFolder &&
    !providerSearchActive &&
    localInbox.snapshot.providerPaused === true;
  // Split totals come from the server's own read and the rows from the local
  // store. While paused the mirror can route zero rows to the open split even
  // though the server total counts one, so the tab number is withheld rather
  // than shown next to an empty list.
  const pausedWithoutRows =
    localFirstEnabled &&
    !sampleMode &&
    !remoteFolder &&
    !providerSearchActive &&
    (localInbox.snapshot.providerPaused === true ||
      localInbox.snapshot.backgroundPaused === true) &&
    filteredItems.length === 0;
  const accessPolicyBlocked =
    actionErrorCode(activeInboxError) === "gmail_domain_policy_blocked";
  const offlineIncomplete =
    !online &&
    localFirstEnabled &&
    !remoteFolder &&
    !sampleMode &&
    data?.source === "gmail" &&
    data.connection.status === "connected" &&
    (Boolean(queryText.trim()) || data.sync?.coverage !== "complete");
  const mobileShell = useMobileInboxShell();
  const houseSkin = useIsHouseSkin();
  const shellEligible =
    !customView &&
    !pendingSentRows?.length &&
    !searchOpen &&
    !offlineIncomplete &&
    sortMode !== "priority";
  const InboxRenderer =
    generatedShellRequested && shellEligible
      ? GeneratedInboxShell
      : mobileShell && shellEligible
        ? MobileInboxShell
        : InboxList;
  const inboxActions = createWorkspaceInboxActions({
    setListKeyboardFocused,
    updateParams,
    setQueryText,
    setSelectedFolderQuery,
    setSelectedForAction,
    setSearchSuggestionsOpen,
    setSearchSuggestionSelected,
    prioritizeSplitPaint: (nextSplitId) =>
      prioritizeCachedSplitPaint(localInbox.store, nextSplitId),
    openItem,
    threadOpen,
    activeSplitId,
    pendingSplitIdRef,
    pendingSplitItemsRef,
    filteredItems: visibleItems,
    commandStartsUnhighlightedRef,
    setCommandThread,
    setCommandOpen,
  });
  const undefinedSplit = (() => {
    if (!localFirstEnabled || remoteFolder || sampleMode || queryText)
      return undefined;
    const config = localInbox.snapshot.configuration;
    const split = config.settings.splits.find(
      (entry) => entry.externalId === activeSplitId,
    );
    if (!split || !isUndefinedMailSplit(split, config)) return undefined;
    return config.canUseAutoLabels ? "enabled" : "disabled";
  })();
  const inboxSelectedAccount =
    selectedAccountEmail ||
    connectionAccountEmail ||
    reconnectableAccount?.accountEmail;
  const reminderScope = selectionScope ?? inboxSelectedAccount ?? "sample";
  const activeReminderScope = useRef<string | null>(reminderScope);
  const [selectionReminder, setSelectionReminder] = useState<{
    scope: string;
    items: InboxThreadItem[];
  } | null>(null);
  const lastSelectionReminderRef = useRef<typeof selectionReminder>(null);
  const activeSelectionReminder = useRef<typeof selectionReminder>(null);
  const canWriteReminder = useRef(canEditMail);
  useLayoutEffect(() => {
    canWriteReminder.current = canEditMail;
    if (activeReminderScope.current !== reminderScope) {
      activeReminderScope.current = reminderScope;
      lastSelectionReminderRef.current = null;
      activeSelectionReminder.current = null;
    }
  }, [reminderScope, canEditMail]);
  useEffect(() => {
    setSelectionReminder(null);
  }, [reminderScope]);
  useEffect(
    () => () => {
      activeSelectionReminder.current = null;
    },
    [],
  );
  const closeSelectionReminder = useCallback(() => {
    if (!activeSelectionReminder.current) return;
    activeSelectionReminder.current = null;
    setSelectionReminder(null);
  }, []);
  const restoreSelectionReminder = useCallback(() => {
    const reminder = lastSelectionReminderRef.current;
    if (!reminder || reminder.scope !== reminderScope) return;
    activeSelectionReminder.current = reminder;
    setSelectionReminder(reminder);
  }, [reminderScope]);
  useModalHistoryEntry(
    Boolean(
      selectionReminder &&
      selectionReminder.scope === reminderScope &&
      activeSelectionReminder.current === selectionReminder,
    ),
    closeSelectionReminder,
    restoreSelectionReminder,
  );
  const saveSearchAsSplit = async (query: string) => {
    const { addMailSplitFromSearch } =
      await import("./MailSplitSettingsEditor");
    const result = addMailSplitFromSearch(
      localInbox.snapshot.configuration.settings,
      query,
    );
    if (!result.ok) return result.reason === "duplicate";
    await localInbox.saveConfiguration(result.settings);
    return true;
  };
  const aiSplitActive = Boolean(aiSplitStream?.active);
  const aiSplitView =
    aiSplitActive && aiSplitStream
      ? aiSplitInboxState({
          accessPolicyBlocked,
          connectionResolutionError: Boolean(connectionResolution?.error),
          connectionResolutionPending: Boolean(connectionResolution?.pending),
          accountRestoring,
          streamInitialLoading: aiSplitStream.initialLoading,
        })
      : null;
  const connectionReadFailed = connectionQuery.isError;
  const inboxNeedsReauth =
    !customView &&
    !confirmedNoGmailAccounts &&
    (connectionResolution
      ? connectionResolution.needsReauth
      : data?.connection.status === "needs_reauth" ||
        needsPermissionReconnect ||
        mailSync?.phase === "needs-reauth");
  useAdoptGmailConnection(
    inboxNeedsReauth && !sampleMode,
    () => void Promise.all([connectionQuery.refetch(), inboxQuery.refetch()]),
  );
  const inboxSyncState: InboxListProps["syncState"] = (() => {
    if (sampleMode || confirmedNoGmailAccounts) return undefined;
    if (aiSplitActive) {
      if (!online && data?.source === "gmail") return "offline";
      return undefined;
    }
    if (
      providerPaused ||
      actionErrorCode(activeInboxError) === "gmail_paused" ||
      (usingLocalInbox && localInbox.snapshot.backgroundPaused)
    )
      return "paused";
    if (!online && data?.source === "gmail") return "offline";
    if (inboxReadTimedOut) return "error";
    const code = actionErrorCode(bannerInboxError);
    if (code && /quota|rate_limit|backoff|budget|deferred/.test(code))
      return "backoff";
    if (bannerInboxError || providerPagination.loadMoreError) return "error";
    if (data?.source !== "gmail") return undefined;
    if (localCalendarSplit) {
      if (calendarSplitSettled) return undefined;
      if (mailSync?.phase === "error") return "error";
      if (
        localInbox.isLoading ||
        localInbox.visibleFirstPagePending ||
        localInbox.loadingMore
      )
        return "syncing";
      return filteredItems.length === 0 && !data.page?.hasMore
        ? "partial"
        : undefined;
    }
    if (mailSync?.phase === "error") return "error";
    if (mailSyncPending && filteredItems.length === 0) return "syncing";
    if (
      (filteredItems.length === 0 &&
        data.connection.status === "connected" &&
        (data.sync?.status === "initial" || data.sync?.status === "syncing")) ||
      (usingLocalInbox &&
        (localInbox.snapshot.status === "syncing" ||
          localInbox.loadingMore ||
          localInbox.visibleFirstPagePending)) ||
      (mailSync?.phase === "syncing" &&
        (mailSync.lastSyncedAt === null || filteredItems.length === 0))
    )
      return "syncing";
    if (mailSync?.phase === "stalled") return "stalled";
    if (mailSync?.phase === "catching-up" && filteredItems.length === 0)
      return "catchingUp";
    if (mailSync?.backfill?.running && filteredItems.length === 0)
      return "syncing";
    if (
      filteredItems.length === 0 &&
      inboxSyncCoverageIncomplete({
        usingLocalInbox,
        serverCoverage: mailSync?.coverage,
        listCoverage: data.sync?.coverage,
        activeSplitId,
        splits: visibleSplits,
      })
    )
      return "partial";
    return undefined;
  })();
  const priorityUnavailable =
    sortMode === "priority" &&
    (priorityStatus === "failed" || priorityStatus === "not_configured");
  const inboxRenderer = (
    <InboxRenderer
      {...(customView
        ? {
            customView,
            customViewDraftId,
            customViewCompose,
            onOpenCustomViewDraft,
            ...(onArchiveCustomSection && canEditMail
              ? { onArchiveCustomSection }
              : {}),
          }
        : {})}
      items={visibleItems}
      inline={inline}
      recentDraft={inline || customView || queryText ? undefined : recentDraft}
      pendingInboxDelivery={
        !inline && !customView && pendingInboxDelivery === true
      }
      pendingSentRows={(customView ? undefined : pendingSentRows)?.filter(
        (row) => !sentRowIsListed(row, visibleItems),
      )}
      locale={locale}
      splits={visibleSplits}
      canOfferFirstSplit={
        localFirstStatus !== "loading" &&
        (localFirstEnabled && !remoteFolder
          ? localInbox.snapshot.status !== "opening" &&
            localInbox.snapshot.configuration.settings.splits.every(
              (split) =>
                split.type === "important" ||
                split.type === "other" ||
                split.type === "inbox",
            )
          : Boolean(data?.splits.length) &&
            data?.splits.every(
              (split) => split.id === "important" || split.id === "other",
            ) === true)
      }
      allCount={allCount}
      activeSplitId={activeSplitId}
      sortMode={customView || priorityUnavailable ? "recent" : sortMode}
      lowPriorityCount={lowPriorityCount}
      lowPriorityCollapsed={lowPriorityCollapsed}
      onToggleLowPriority={onToggleLowPriority}
      onArchiveLowPriority={onArchiveLowPriority}
      highPriorityCount={highPriorityCount}
      highPriorityCollapsed={highPriorityCollapsed}
      onToggleHighPriority={onToggleHighPriority}
      onArchiveHighPriority={onArchiveHighPriority}
      mediumPriorityCount={mediumPriorityCount}
      mediumPriorityCollapsed={mediumPriorityCollapsed}
      onToggleMediumPriority={onToggleMediumPriority}
      onArchiveMediumPriority={onArchiveMediumPriority}
      noisePriorityCount={noisePriorityCount}
      noisePriorityCollapsed={noisePriorityCollapsed}
      onToggleNoisePriority={onToggleNoisePriority}
      onArchiveNoisePriority={onArchiveNoisePriority}
      localFirst={usingLocalInbox}
      offlineIncomplete={offlineIncomplete}
      unhydrated={data?.searchHydration?.unhydrated ?? 0}
      onRetryHydration={() => void providerPagination.retryHydration?.()}
      retryingHydration={Boolean(providerPagination.isRetryingHydration)}
      hydrationRetryFailed={Boolean(providerPagination.hydrationRetryError)}
      {...(undefinedSplit !== undefined ? { undefinedSplit } : {})}
      {...(inboxSyncState ? { syncState: inboxSyncState } : {})}
      catchUp={mailSync?.catchUp ?? null}
      {...(aiSplitActive && aiSplitStream
        ? {
            aiSplitStatus: {
              active: true,
              initialLoading: aiSplitStream.initialLoading,
              streaming: aiSplitStream.streaming,
              evaluatedCount: aiSplitStream.evaluatedCount,
              totalCandidates: aiSplitStream.totalCandidates,
              aiStatus: aiSplitStream.aiStatus,
              errorReason: aiSplitStream.errorReason,
              onRetry: aiSplitStream.retry,
            },
          }
        : {})}
      {...(mailSync?.backfill?.running && !aiSplitActive
        ? { backfillConversations: mailSync.backfill.conversationsSynced }
        : {})}
      membershipIncomplete={
        !aiSplitActive && usingLocalInbox && data?.sync?.coverage !== "complete"
      }
      splitCountsIncomplete={
        !aiSplitActive &&
        data?.source === "gmail" &&
        data.sync?.coverage !== "complete"
      }
      splitCountsWithheld={
        confirmedNoGmailAccounts ||
        pausedWithoutRows ||
        (!sampleMode && !connectionAccountEmail)
      }
      hasMore={
        customView || confirmedNoGmailAccounts || aiSplitActive
          ? false
          : localPaging
            ? Boolean(data?.page?.hasMore)
            : providerPagination.hasMore
      }
      isLoadingMore={
        customView || confirmedNoGmailAccounts || aiSplitActive
          ? false
          : localPaging
            ? localInbox.loadingMore
            : providerPagination.isLoadingMore
      }
      loadMoreError={
        !confirmedNoGmailAccounts &&
        !localPaging &&
        providerPagination.loadMoreError
      }
      onLoadMore={() =>
        void (localPaging
          ? localInbox.loadMore()
          : providerPagination.loadMoreError
            ? providerPagination.retryLoadMore()
            : providerPagination.loadMore())
      }
      splitSettingsContent={splitSettingsContent}
      splitSettingsDirty={splitSettingsDirty}
      splitSettingsSaving={splitSettingsSaving}
      {...(activeFolderTitle !== undefined
        ? { folderTitle: activeFolderTitle }
        : {})}
      listFilterActive={listFilterActive}
      {...(activeFilterLabels ? { activeFilterLabels } : {})}
      {...(onClearFilters ? { onClearFilters } : {})}
      isSentView={isSentView ?? false}
      isSpamView={isSpamView}
      navigationLabel={t("mail.navigation.switchFolders")}
      askAiOpen={askAiOpen}
      selectedThreadId={selectedId ?? selectedItem?.threadId ?? null}
      selectedForActionIds={selectedForAction.selectedThreadIds}
      demoAccount={sampleMode}
      allSelectionActive={Boolean(selectedForAction.selectAllThreadIds)}
      selectFromRepeat={selectedForAction.selectFromRepeat ?? 0}
      {...(rowPendingStatus !== undefined ? { rowPendingStatus } : {})}
      {...(failedReminderThreads !== undefined
        ? { failedReminderThreads }
        : {})}
      {...(offlineSendThreads !== undefined ? { offlineSendThreads } : {})}
      rowRefs={inboxRowRefs}
      searchQuery={queryText}
      {...(usingLocalInbox &&
      !sampleMode &&
      !remoteFolder &&
      !providerSearchActive
        ? { onSaveSearchAsSplit: saveSearchAsSplit }
        : {})}
      isLoading={
        customView
          ? customView.status === "loading"
          : !inboxReadTimedOut &&
            !connectionReadFailed &&
            filteredItems.length === 0 &&
            !confirmedNoGmailAccounts &&
            (aiSplitView
              ? aiSplitView.isLoading
              : !accessPolicyBlocked &&
                !connectionResolution?.error &&
                (accountRestoring ||
                  Boolean(connectionResolution?.pending) ||
                  (connectionQuery.isPending &&
                    actionErrorCode(inboxQuery.error) ===
                      "gmail_reconnect_required") ||
                  (!sampleMode && localFirstStatus === "loading") ||
                  (aiSplitActive && aiSplitStream
                    ? aiSplitStream.initialLoading
                    : sampleMode ||
                        !localFirstEnabled ||
                        remoteFolder ||
                        providerSearchActive
                      ? (inboxQuery.isPending &&
                          !data &&
                          !blankCommittedSearch) ||
                        searchResultsPending
                      : !calendarSplitSettled &&
                        (localInbox.isLoading ||
                          (!localCalendarSplit && inboxQuery.isLoading) ||
                          (online &&
                            !pausedWithoutRows &&
                            !localInbox.error &&
                            localInbox.visibleFirstPagePending))) ||
                  (!sampleMode &&
                    Boolean(folderLabelId && gmailLabelsQuery.isPending))))
      }
      searchLabel={searchLabel}
      error={
        !customView &&
        !confirmedNoGmailAccounts &&
        (inboxReadTimedOut ||
          (aiSplitView
            ? aiSplitView.error
            : accessPolicyBlocked ||
              providerPausedEmpty ||
              Boolean(connectionResolution?.error) ||
              ((sampleMode ||
              !localFirstEnabled ||
              remoteFolder ||
              providerSearchActive
                ? inboxQueryErrorBlocksList(
                    inboxQuery.isError,
                    inboxQuery.error,
                    filteredItems.length > 0,
                  )
                : (online || localInbox.snapshot.status !== "offline") &&
                  localInboxErrorBlocksList(
                    localInbox.error,
                    Boolean(data?.items.length),
                    localInbox.snapshot.initialSyncComplete === true &&
                      data?.sync?.coverage === "complete",
                    localInbox.store !== null &&
                      (localInbox.snapshot.status === "opening" ||
                        [...localInbox.snapshot.lists.values()].some(
                          (items) => items.length > 0,
                        )),
                  )) &&
                data?.source !== "sample" &&
                !needsPermissionReconnect) ||
              (!sampleMode &&
                Boolean(folderLabelId && gmailLabelsQuery.isError))))
      }
      pauseCause={localInbox.snapshot.providerPauseCause}
      errorDetail={
        inboxReadTimedOut
          ? null
          : providerPaused &&
              !aiSplitActive &&
              !accessPolicyBlocked &&
              !needsPermissionReconnect
            ? "gmail_paused"
            : inboxLoadErrorDetail(activeInboxError)
      }
      {...(aiSplitActive || bannerInboxError
        ? {}
        : data?.stale
          ? { staleSince: data.stale.since }
          : mailSync?.staleSince != null && data?.source === "gmail"
            ? { staleSince: mailSync.staleSince }
            : {})}
      accessPolicyBlocked={accessPolicyBlocked}
      errorRetryAllowed={
        connectionResolution
          ? connectionResolution.retryAllowed ||
            connectionResolution.needsReauth
          : true
      }
      {...(accountChoices !== undefined ? { accountChoices } : {})}
      accountSelectionRequired={
        !customView && data?.connection.status === "selection_required"
      }
      notConnected={
        !customView &&
        (confirmedNoGmailAccounts ||
          (!accountRestoring &&
            !connectionResolution &&
            data?.source === "gmail" &&
            data.connection.status === "not_connected"))
      }
      connectionError={!customView && connectionReadFailed}
      onRetryConnection={() => void connectionQuery.refetch()}
      needsReauth={inboxNeedsReauth}
      failedWrites={mailSync?.failedWrites ?? 0}
      failedWriteGroups={mailSync?.failedWriteGroups ?? []}
      {...(onRetryFailedWrites ? { onRetryFailedWrites } : {})}
      {...(onDismissFailedWrites ? { onDismissFailedWrites } : {})}
      {...(inboxSelectedAccount !== undefined
        ? { selectedAccount: inboxSelectedAccount }
        : {})}
      onConnect={connectGmail}
      onReconnect={inboxSelectedAccount ? reconnectGmail : connectGmail}
      onAccountChange={changeGmailAccount}
      {...(isDark !== undefined ? { isDark } : {})}
      {...(onSetTheme ? { onSetTheme } : {})}
      {...(onSignOut ? { onSignOut } : {})}
      onOpenNavigation={
        onToggleFolderPane ?? (() => setLabelPaneOpen((open) => !open))
      }
      onRowFocus={inboxActions.onRowFocus}
      {...(inboxActions.onLabelClick !== undefined
        ? { onLabelClick: inboxActions.onLabelClick }
        : {})}
      {...(inboxActions.onAutoLabelClick !== undefined
        ? { onAutoLabelClick: inboxActions.onAutoLabelClick }
        : {})}
      {...(labelCatalog !== undefined ? { labelCatalog } : {})}
      onSplitChange={inboxActions.onSplitChange}
      canEditSample={canEditMail}
      onOpen={inboxActions.onOpen}
      {...(onPrefetchThread ? { onPrefetchThread } : {})}
      {...(inboxActions.onClearSelection !== undefined
        ? { onClearSelection: inboxActions.onClearSelection }
        : {})}
      onToggleSelect={inboxActions.onToggleSelect}
      {...(inboxActions.onSelectAll
        ? { onSelectAll: inboxActions.onSelectAll }
        : {})}
      {...(onBulkAction
        ? {
            onArchiveSelection: (restore: boolean) =>
              onBulkAction("e", restore),
          }
        : {})}
      {...(onBulkAction && (mobileShell || houseSkin)
        ? {
            onToggleReadSelection: () => onBulkAction("toggle-read-selection"),
          }
        : {})}
      {...(onBulkAction && mobileShell
        ? {
            onStarSelection: () => {
              onBulkAction("s");
              inboxActions.onClearSelection?.();
            },
          }
        : {})}
      onRequestSelectionReminder={(items) => {
        const request = { scope: reminderScope, items };
        activeSelectionReminder.current = request;
        lastSelectionReminderRef.current = request;
        setSelectionReminder(request);
      }}
      onSetSampleTriage={(item, patch) =>
        updateThreadTriage(patch, item.threadId, false, false, item)
      }
      onOpenCommand={inboxActions.onOpenCommand}
      {...(inboxActions.onOpenSelectionCommand
        ? { onOpenSelectionCommand: inboxActions.onOpenSelectionCommand }
        : {})}
      onRetry={() => {
        if (inboxReadTimedOut) resetInboxReadDeadline?.();
        if (mailSync?.retryable) onRetryMailSync?.();
        void (connectionResolution
          ? connectionResolution.retry()
          : folderLabelId && gmailLabelsQuery.isError
            ? gmailLabelsQuery.refetch()
            : connectionQuery.isError &&
                actionErrorCode(inboxQuery.error) === "gmail_reconnect_required"
              ? Promise.all([connectionQuery.refetch(), inboxQuery.refetch()])
              : sampleMode ||
                  !localFirstEnabled ||
                  remoteFolder ||
                  providerSearchActive
                ? inboxQuery.refetch()
                : inboxReadTimedOut
                  ? localInbox.refetch({ restartRead: true })
                  : localInbox.refetch());
      }}
      onOpenSearch={toggleSearch}
      listHint={
        customView ? (
          inline &&
          (customView.status === "ok" ||
            customView.status === "loading") ? null : (
            <MailCustomViewBar view={customView} />
          )
        ) : priorityUnavailable ? (
          <p role="status" className="px-3 py-2 text-xs text-muted-foreground">
            {t("mail.priority.unavailable")}
          </p>
        ) : (
          searchHint
        )
      }
      toolbar={
        <div
          className={`mail-inbox-toolbar-group flex items-center gap-1${searchOpen ? " min-w-0 flex-1" : ""}`}
        >
          {!searchOpen && onSortModeChange ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={
                sortMode === "priority" ? "Sort by recent" : "Sort by priority"
              }
              title={sortMode === "priority" ? "Recent" : "Priority"}
              aria-pressed={sortMode === "priority"}
              data-mail-sort-mode={sortMode}
              className={`mail-inbox-sort-toggle ${
                sortMode === "priority"
                  ? "text-foreground"
                  : "text-muted-foreground"
              }`}
              onClick={onSortModeChange}
            >
              <IconArrowsSort aria-hidden="true" className="size-4" />
            </Button>
          ) : null}
          <MailSearchToolbar
            t={t}
            openCompose={openCompose}
            composeHintAccount={
              !mobileShell && !houseSkin && !sampleMode
                ? (inboxSelectedAccount ?? "")
                : ""
            }
            composeDisabled={Boolean(confirmedNoGmailAccounts)}
            searchOpen={searchOpen}
            editorVisible={searchEditorVisible}
            searchLabel={searchLabel}
            toggleSearch={toggleSearch}
            clearSearch={clearSearch}
            showSampleEmptySearchField={showSampleEmptySearchField}
            showSampleSearchTokenUnderlay={showSampleSearchTokenUnderlay}
            showCommittedSearchTokenUnderlay={showCommittedSearchTokenUnderlay}
            queryText={queryText}
            searchInput={searchInput}
            setQueryText={setQueryText}
            setSearchSuggestionsOpen={setSearchSuggestionsOpen}
            setSearchSuggestionSelected={setSearchSuggestionSelected}
            showSampleLabelSearchSuggestions={showSampleLabelSearchSuggestions}
            searchSuggestionSelected={searchSuggestionSelected}
            acceptSearchLabelSuggestion={acceptSearchLabelSuggestion}
            searchLabelSuggestion={searchLabelSuggestion}
            data={data}
            connectionError={connectionReadFailed}
          />
        </div>
      }
    />
  );
  return (
    <>
      {canEditMail ? (
        <MailPendingArchive
          accountEmail={sampleMode ? SAMPLE_MAIL_ACCOUNT : selectedAccountEmail}
        />
      ) : null}
      {inboxRenderer}
      {selectionReminder &&
      selectionReminder.scope === reminderScope &&
      activeSelectionReminder.current === selectionReminder ? (
        <MailCommandReminderRegion
          markDone
          readOnly={!canEditMail}
          target={selectionReminder.items}
          onClose={() => {
            if (activeSelectionReminder.current === selectionReminder) {
              closeSelectionReminder();
            }
          }}
          onSet={(id, patch) => {
            if (
              activeReminderScope.current !== reminderScope ||
              activeSelectionReminder.current !== selectionReminder
            ) {
              return Promise.reject(new Error("Mail account changed"));
            }
            if (!canWriteReminder.current) {
              return Promise.reject(new Error("Mail account is read-only"));
            }
            return updateThreadTriage(patch, id, false, true);
          }}
        />
      ) : null}
    </>
  );
}
