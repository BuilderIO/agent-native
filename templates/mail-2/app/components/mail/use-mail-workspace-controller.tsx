import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import {
  readClientAppState,
  setClientAppState,
} from "@agent-native/core/client/application-state";
import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import { usePersistentSidebarCollapsed } from "@agent-native/toolkit/app-shell";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import {
  useModsConfirmedOff,
  useModsOn,
} from "@agent-native/toolkit/app/house/mods-provider";
import { subscribeStarterMods } from "@agent-native/toolkit/app/house/starter-mods";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import type { SampleSharedDraftFixture } from "../../../server/lib/draft-sharing-state";
import type { listGmailDrafts } from "../../../server/lib/gmail-draft-list";
import type { BookingPage } from "../../../shared/booking-pages";
import { insertWhisperDraft } from "../../../shared/bot-whisper";
import { MAIL_BOT_WHISPER } from "../../../shared/feature-flags";
import { INBOX_SEARCH_QUERY_MAX_LENGTH } from "../../../shared/inbox-threads";
import {
  MAIL_LOCAL_FIRST,
  MAIL_COMPOSE_DOCK,
  MAIL_IMPORTANCE_INBOX,
  MAIL_REFERENCE_PHONE_HOME_BAR,
  MAIL_SPLIT_READING_PANE,
  MAIL_UNANSWERED_QUESTIONS,
} from "../../../shared/mail-feature-flags";
import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import { discoverBracketedAutoLabelMappings } from "../../../shared/mail-message-split-query";
import { isAiSplitDefinition } from "../../../shared/mail-split-definition";
import { SAMPLE_LABELS } from "../../../shared/sample-labels.js";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail";
import { getSampleThreadPresentation } from "../../../shared/sample-thread-presentation";
import { useAgentComposeWrite } from "../../hooks/use-agent-compose-write";
import { useAgentSends } from "../../hooks/use-agent-sends";
import { useCompactMailViewport } from "../../hooks/use-compact-mail-viewport";
import {
  useLocalComposeDrafts,
  type DraftListState,
  type LocalComposeDraftRow,
} from "../../hooks/use-local-compose-drafts";
import { useMailComposeNavigationRequest } from "../../hooks/use-mail-compose-navigation-request";
import { isLocalDraftOpenInAnotherTab } from "../../hooks/use-mail-compose-recovery";
import { captureDraftList } from "../../hooks/use-mail-draft-session";
import { useMailLabsKey } from "../../hooks/use-mail-lab";
import { useMailOutbox } from "../../hooks/use-mail-outbox";
import { useMailPreferencesSync } from "../../hooks/use-mail-preferences";
import { useMailSearchPathState } from "../../hooks/use-mail-search-path-state";
import { useMailSyncState } from "../../hooks/use-mail-sync-state";
import { useProviderSearchQuery } from "../../hooks/use-provider-search-query";
import { useQueuedOutboxRetry } from "../../hooks/use-queued-outbox-retry";
import { useScheduledSends } from "../../hooks/use-scheduled-sends";
import { useSeededLocalFirstFlag } from "../../hooks/use-seeded-local-first-flag";
import { bookingPageAbsoluteUrl } from "../../lib/booking-pages-client";
import { useOpenInboxFirstPaintWhen } from "../../lib/inbox-first-paint";
import {
  registerKeyHandler,
  useBaseKeyContext,
  useKeyContext,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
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
  MAIL_AGENT_MUTATION_EVENT,
  MAIL_INBOX_PUSH_EVENT,
} from "../../lib/mail-inbox-push-events";
import { localModifiersFromOutbox } from "../../lib/mail-local-modifiers";
import { MailCacheClosedError } from "../../lib/mail-local-store";
import { resolveMailSummaryViewerScope } from "../../lib/mail-summary-identity";
import { requestThreadSummary } from "../../lib/mail-summary-request";
import { useNeighbourBodyPrefetch } from "../../lib/mail-thread-prefetch";
import { shouldDefaultQaMailboxToSample } from "../../lib/qa-sample-fallback";
import { TAB_ID } from "../../lib/tab-id";
import { isViewerQueryKeyScopeReady } from "../../lib/viewer-query-scope";
import { useAccountSignature } from "../compose/use-account-signature";
import { useDemoMode } from "../experience/DemoModeProvider";
import { useMailExperience } from "../experience/MailExperienceProvider";
import { MailAdvancedSearch } from "../search/MailAdvancedSearch";
import {
  MailWorkspaceSearchInput,
  useMailSearchHistory,
} from "../search/MailWorkspaceSearchInput";
import type { SearchContact } from "../search/search-suggestions";
import { SearchAssistHint } from "../search/SearchAssistHint";
import { splitSearchQuery } from "../search/SearchField";
import { useSearchContacts } from "../search/use-search-contacts";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import {
  setAccountPreferencesScope,
  useAccountPreferences,
} from "./account-preferences";
import { useAppSwitchShortcut } from "./app-switch-shortcut";
import { applyAiSplitStreamCount } from "./apply-ai-split-count";
import { useArchiveUndoStore } from "./archive-undo-store";
import {
  INITIAL_LOCAL_ASSISTANT_ACCESS_STATE,
  type LocalAssistantAccessState,
} from "./assistant-access-state";
import { copyBookingLink } from "./booking-link-copy";
import {
  isCommandPaletteShortcut,
  getCommandPaletteShortcutAction,
  resolvePaletteCommandThread,
  withQueuedOutbox,
} from "./command-palette-state";
import {
  discardDraftBatch,
  discardableDraftIds,
  useDiscardedDraftBatch,
  discardedDraftRestoreInput,
} from "./discarded-draft-batch";
import { filterVisibleDrafts } from "./DraftsList";
import {
  advanceFolderPaneHandoff,
  FOLDER_PANE_COLLAPSED_STORAGE_KEY,
  focusDockedFolderPane,
  folderPaneDockableNow,
  folderPaneDocksFor,
  folderPaneKeepsOpenOnNarrow,
  shouldDockFolderPaneOverlay,
  useFolderPaneDockable,
} from "./folder-pane-layout";
import {
  resolveUnreadToggle,
  shouldJumpToTopOnGoHome,
  useGoToShortcut,
} from "./go-to-shortcut";
import { computeInboxComplete } from "./inbox-completeness";
import {
  EMPTY_INBOX_ROW_SELECTION,
  isAskAiNewConversationShortcut,
} from "./inbox-keyboard";
import {
  isVerifiedMailViewer,
  mailSessionViewerId,
  prefetchSampleThread,
} from "./inbox-query-cache";
import { withFolderRowDates } from "./inbox-row-date";
import { toLabelCatalogEntry, withRowLabelChips } from "./inbox-row-labels";
import {
  inboxRowPendingStatuses,
  offlineSendThreads,
} from "./inbox-row-pending";
import { sentRowIsListed, type PendingSentRow } from "./InboxList";
import {
  leaveThreadToList,
  leaveThreadWithParams,
} from "./leave-thread-params";
import { createLatestLeaveWhenIdle } from "./leave-when-idle";
import {
  EMPTY_LOCAL_SHARING_STATE,
  type LocalSharingState,
} from "./local-sharing-state";
import type { LocalMailSnippet } from "./LocalCompose";
import { inboxCategoryForFolder } from "./mail-inbox-categories";
import { isWitnessedTriageKey, recordMailKey } from "./mail-key-witness";
import {
  getModsOffParams,
  getPrioritySortStartupParams,
  getPrioritySortToggleParams,
  readPriorityReturnSplit,
  readSelectedMailSplit,
  restoreSelectedMailSplit,
  writePriorityReturnSplit,
} from "./mail-navigation-state";
import {
  publishAccountSwitch,
  useMailSignOutExit,
  type MailPendingWorkSnapshot,
} from "./mail-signout";
import { mailSyncScanForDisplay, useMailSyncMessage } from "./mail-sync-status";
import {
  isMailEditableTarget,
  OPEN_BOOKING_PAGE_EDITOR_EVENT,
  resolveConversationTriageShortcut,
  resolveMultiSelectBulkTriageAction,
  type MailListReplyShortcut,
} from "./mail-workflow-keyboard";
import {
  GMAIL_FOLDER_SEARCH,
  isRemoteMailFolder,
  parseWorkspaceRoute,
  readMailSearchPath,
  readOpenThreadIdFromLocation,
} from "./mail-workspace-route";
import { nextReplyBinding, type ReplyBinding } from "./mail-workspace-utils";
import { MailDeferredComposeRegion } from "./MailDeferredComposeRegion";
import { MailSendFailureDialog } from "./MailSendFailureDialog";
import {
  createSampleSplitConfiguration,
  MailSplitSettingsContent,
  MailSplitSettingsSample,
  resolveSplitSettingsConnectionStatus,
} from "./MailSplitSettingsRemote";
import { MailWorkspaceDraftList } from "./MailWorkspaceDraftList";
import { MailWorkspaceInbox } from "./MailWorkspaceInbox";
import { type PastedDraft, usePasteToDraft } from "./message-paste";
import {
  buildMoveRequest,
  isMoveShortcut,
  moveMessageKeys,
  resolveMoveCurrentLabel,
  sampleMoveTriagePatch,
  type MailLabelDialogMode,
  type MoveDestination,
} from "./move-transition";
import {
  planPendingOpenThreadShortcut,
  resolveOpenThreadTriageTarget,
} from "./open-thread-triage-target";
import {
  nextTriageTarget,
  type TriageCursorMemory,
} from "./pending-triage-target";
import {
  removeAllLabelIds,
  removeAllLabelsMessageKey,
  sampleRemoveAllLabelsPatch,
} from "./remove-all-labels";
import { isStandaloneDraftItem } from "./search-local";
import {
  PROVIDER_SEARCH_PREFIX,
  shouldUseProviderSearch,
} from "./search-results";
import {
  folderSearchSeed,
  getSearchLabelSuggestion,
  hasUnfinishedSearchOperator,
  hasSearchLozengeValue,
  normalizeSearchQueryForMatching,
} from "./search-state";
import { isActiveSendDraft } from "./send-draft-identity";
import {
  isSpamListView,
  listRemovalLabelId,
  spamNeedsConfirmation,
} from "./spam-view";
import { shouldExitThreadForMissingAccount } from "./thread-route-account-exit";
import type { InboxSplit, InboxThreadItem } from "./types";
import { useAgentMultiSelection } from "./use-agent-multi-selection";
import { useAiSplitCounts } from "./use-ai-split-counts";
import { useAiSplitStream } from "./use-ai-split-stream";
import { useAutoArchiveFeedback } from "./use-auto-archive-feedback";
import { useAutoReminder } from "./use-auto-reminder";
import { useBookingPages } from "./use-booking-pages";
import { useEmbeddedRailHidden } from "./use-embedded-rail-hidden";
import { useMailAutoAdvance } from "./use-mail-auto-advance";
import {
  useMailComposeController,
  useComposeDraftMutation,
  isGmailDraftDetail,
  isInboxThreadDetail,
  type DiscardedDraftBatchItem,
  type GmailDraftDetail,
} from "./use-mail-compose-controller";
import { useMailComposeRecoveryController } from "./use-mail-compose-recovery-controller";
import { useMailComposeState } from "./use-mail-compose-state";
import { useMailCustomView } from "./use-mail-custom-view";
import { useMailImportanceInbox } from "./use-mail-importance-inbox";
import {
  useDesktopViewport,
  useFloatingMailShell,
  useMediaQuery,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import { useMissingThreadExit } from "./use-missing-thread-exit";
import { useOpenedThreadMetadata } from "./use-opened-thread-metadata";
import { useOptimisticSend } from "./use-optimistic-send";
import { usePendingThreadReply } from "./use-pending-thread-reply";
import { usePublishVisibleThreads } from "./use-publish-visible-threads";
import { useRememberedMailAccount } from "./use-remembered-mail-account";
import { useSampleTriageQueueFlush } from "./use-sample-triage-queue-flush";
import { useServerSplitCounts } from "./use-server-split-counts";
import {
  CONTEXT_SETTLE_MS,
  useSettledContextItem,
} from "./use-settled-context-item";
import { useStableOpenThreadItem } from "./use-stable-open-thread-item";
import { useThreadComposeRecovery } from "./use-thread-compose-recovery";
import { useWorkspaceAssistantReset } from "./use-workspace-assistant-reset";
import { useWorkspaceBodyCache } from "./use-workspace-body-cache";
import {
  supersedeUndoOffer,
  useWorkspaceBulkActions,
  type UndoMutationRecords,
  type WorkspaceArchiveUndo,
} from "./use-workspace-bulk-actions";
import { useWorkspaceCalendar } from "./use-workspace-calendar";
import {
  useCloseCommandPaletteOnHistoryPop,
  useWorkspaceCommandPalette,
} from "./use-workspace-command-palette";
import { useWorkspaceComposeNavigation } from "./use-workspace-compose-navigation";
import { useWorkspaceDraftQueries } from "./use-workspace-draft-queries";
import { useWorkspaceFilteredItems } from "./use-workspace-filtered-items";
import { useWorkspaceFilters } from "./use-workspace-filters";
import { useWorkspaceFocusRestore } from "./use-workspace-focus-restore";
import { useWorkspaceFolderNavigation } from "./use-workspace-folder-navigation";
import { useWorkspaceGmailOAuth } from "./use-workspace-gmail-oauth";
import { useWorkspaceInboxQueries } from "./use-workspace-inbox-queries";
import { useWorkspaceItemNavigation } from "./use-workspace-item-navigation";
import { useWorkspaceLabelFolder } from "./use-workspace-label-folder";
import { useWorkspaceNavigation } from "./use-workspace-navigation";
import { useWorkspaceOnlineStatus } from "./use-workspace-online-status";
import { useWorkspaceOpenRead } from "./use-workspace-open-read";
import { useWorkspaceOverlaySync } from "./use-workspace-overlay-sync";
import { useWorkspacePanelNavigation } from "./use-workspace-panel-navigation";
import {
  resolveInboxNavigationCursor,
  unseededCursorThreadId,
  useWorkspaceRouteReconciliation,
} from "./use-workspace-route-reconciliation";
import {
  resolveSearchResultsFocus,
  useWorkspaceSearchFocus,
} from "./use-workspace-search-focus";
import { useWorkspaceSelectionSync } from "./use-workspace-selection-sync";
import { useWorkspaceThreadFocus } from "./use-workspace-thread-focus";
import { useWorkspaceThreadQueries } from "./use-workspace-thread-queries";
import { useWorkspaceTriage } from "./use-workspace-triage";
import { useWorkspaceVisibleSplits } from "./use-workspace-visible-splits";
import {
  resolveSelectedMailThreadId,
  resolveWorkspaceAccountContext,
} from "./workspace-account-context";
import { accountSwitchParams } from "./workspace-account-shortcuts";
import { handleWorkspaceComposerShortcut } from "./workspace-composer-shortcut";
import { handleWorkspaceListShortcut } from "./workspace-list-shortcut";
import { handleWorkspaceNavigationShortcut } from "./workspace-navigation-shortcut";
import { settleWorkspaceOutbox } from "./workspace-outbox-settlement";
import { composerLeavesWithThread } from "./workspace-rail-back";
import { handleWorkspaceSelectionShortcut } from "./workspace-selection-shortcut";

const EMPTY_ITEMS: InboxThreadItem[] = [];
const SAMPLE_UNIFIED_INBOX_KEY = "mail-2.sample-unified-inbox";
const OPEN_CONVERSATION_BACKGROUND_PAUSE_MS = 4_000;

export function useMailWorkspaceController() {
  // The route parse reads the calendar lab synchronously; re-parse when it flips.
  useMailLabsKey();
  const experience = useMailExperience()?.data;
  const modsOn = useModsOn();
  const modsConfirmedOff = useModsConfirmedOff();
  const native = experience?.profile === "agent-native";
  const [splitSettingsDirty, setSplitSettingsDirty] = useState(false);
  const [splitSettingsSaving, setSplitSettingsSaving] = useState(false);
  const [sampleSplitConfiguration, setSampleSplitConfiguration] = useState(
    () => {
      const configuration = createSampleSplitConfiguration();
      if (typeof window !== "undefined") {
        const stored = window.sessionStorage.getItem(SAMPLE_UNIFIED_INBOX_KEY);
        if (stored === "true" || stored === "false") {
          configuration.settings.unifiedInbox = stored === "true";
        }
      }
      return configuration;
    },
  );
  const online = useWorkspaceOnlineStatus();
  const t = useT();
  const { locale } = useLocale();
  const { session, status: sessionStatus } = useSession();
  const accountPreferencesViewerId =
    session?.authUserId ?? session?.userId ?? session?.email ?? null;
  setAccountPreferencesScope(accountPreferencesViewerId);
  const {
    searchParams,
    location,
    navigate,
    canMoveBackStack,
    updateParams,
    isNavigating,
  } = useWorkspaceNavigation();
  const routeSearchParams = useMemo(() => {
    if (
      searchParams.has("cv") ||
      searchParams.has("split") ||
      typeof window === "undefined"
    )
      return searchParams;
    try {
      return restoreSelectedMailSplit(searchParams, window.localStorage);
    } catch {
      return searchParams;
    }
  }, [searchParams]);
  const selectRestoredThread = useCallback(
    (threadId: string) =>
      updateParams({ selected: threadId }, true, undefined, true),
    [updateParams],
  );
  const { resolvedTheme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  useEffect(
    () =>
      subscribeStarterMods(() => {
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-feature-flags"],
        });
      }),
    [queryClient],
  );
  const searchInputRef = useRef<HTMLTextAreaElement>(null);
  const {
    commandInputRef,
    commandDialogPortalRef,
    highlightedCommandItemRef,
    commandStartsUnhighlightedRef,
    pointerHoveredCommandItemRef,
    keyboardPointerPriorityItemRef,
    commandQuery,
    setCommandQuery,
    commandOpen,
    setCommandOpen,
    highlightedPaletteId,
    commandThread,
    setCommandThread,
    getVisibleCommandItems,
    setHighlightedCommandItem,
    highlightFirstCommandItem,
    closeCommandPalette,
  } = useWorkspaceCommandPalette();
  useCloseCommandPaletteOnHistoryPop(commandOpen, closeCommandPalette);
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [queryText, setQueryText] = useState(() => {
    const path = readMailSearchPath(location.pathname);
    return path.kind === "search" ? path.query : "";
  });
  const [searchSuggestionsOpen, setSearchSuggestionsOpen] = useState(false);
  const [searchSuggestionSelected, setSearchSuggestionSelected] =
    useState(false);
  const [searchHistoryContact, setSearchHistoryContact] =
    useState<SearchContact | null>(null);
  const [labelPaneOpen, setLabelPaneOpen] = useState(false);
  const [selectedFolderQuery, setSelectedFolderQuery] = useState<string | null>(
    null,
  );
  const [keyboardHelpOpen, setKeyboardHelpOpen] = useState(false);
  const [goMenuOpen, setGoMenuOpen] = useState(false);
  // A committed search lives in the canonical `/search/<encoded query>` path.
  // Direct load, reload and back/forward restore from it, and a submit
  // publishes it; draft typing stays local until then. The submit ref is
  // assigned during render so the restoration effect can call the provider
  // submit without depending on effect ordering; it is only read from effects
  // and handlers, never to dispatch a request during render.
  const submitSearchRef = useRef<(next: string) => void>(() => {});
  const restoreSearchQuery = useCallback((next: string) => {
    setQueryText(next);
    submitSearchRef.current(next);
  }, []);
  const {
    searchPath,
    committedQuery,
    effectiveQueryText,
    restoring,
    publishSearch,
    exitSearch,
    clearToBlankSearch,
  } = useMailSearchPathState({
    restore: restoreSearchQuery,
    draftQuery: queryText,
  });
  const {
    providerQuery: rawProviderSearchQuery,
    submit: submitProviderSearch,
    reset: resetProviderSearch,
  } = useProviderSearchQuery(effectiveQueryText);
  submitSearchRef.current = submitProviderSearch;
  // Keep the restore render consistent with the normal submit path, including
  // whitespace and smart-quote normalization.
  const providerSearchQuery = restoring
    ? normalizeSearchQueryForMatching(effectiveQueryText.trim())
    : rawProviderSearchQuery;
  // An empty field in a committed-search workspace stays blank, including
  // while editing or closing a named search before navigation has committed.
  const blankCommittedSearch =
    searchPath.kind === "search" && !effectiveQueryText.trim();
  const [pendingSentRows, setPendingSentRows] = useState<
    Array<PendingSentRow & { scope: string; mutationId: string | null }>
  >([]);
  const [draftSelection, setDraftSelection] = useState(
    EMPTY_INBOX_ROW_SELECTION,
  );
  const selectedDraftIds = new Set(draftSelection.selectedThreadIds);
  const setSelectedDraftIds: Dispatch<SetStateAction<Set<string>>> =
    useCallback((next) => {
      setDraftSelection((current) => {
        const ids =
          typeof next === "function"
            ? next(new Set(current.selectedThreadIds))
            : next;
        return ids.size
          ? { ...current, selectedThreadIds: ids }
          : EMPTY_INBOX_ROW_SELECTION;
      });
    }, []);
  const undoOwner = useRef({ scope: "", generation: 0 });
  const archiveUndoStore = useArchiveUndoStore();
  const setArchiveUndo = archiveUndoStore.setOffer;
  const setArchiveUndoError = archiveUndoStore.setError;
  const supersedeComposeArchiveUndo = useCallback(() => {
    supersedeUndoOffer(setArchiveUndo, setArchiveUndoError);
  }, [setArchiveUndo, setArchiveUndoError]);
  const composeState = useMailComposeState(
    searchParams.get("thread") ? "reply" : "new",
    supersedeComposeArchiveUndo,
  );
  const {
    composeReminder,
    setComposeReminder,
    composeDraft,
    setComposeDraft,
    setFocusReplySubject,
    composeCc,
    setComposeCc,
    setComposeFrom,
    composeBcc,
    setComposeBcc,
    setComposeAttachments,
    setPendingRecipients,
    setProviderAttachmentFingerprint,
    setProviderMessageId,
    pendingSend,
    pendingSends,
    hydratedDraftIdRef,
    setSnippetToInsert,
    localDraftId,
    setLocalDraftId,
    setGmailDraftThreading,
    setGmailDraftOriginal,
    setGmailDraftOriginalRecipients,
    setGmailDraftHasAttachments,
    composeMode,
    setComposeMode,
    setComposeReplyAll,
    discardedDraft,
    setDiscardedDraft,
    composeNotice,
    composeNoticeKey,
    setComposeNoticeState,
    activeSendFailure,
    setActiveSendFailure,
    setComposeNotice,
    isSendingGmail,
    isSavingComposeDraft,
    composeCloseGateRef,
    sendingGmailRef,
    activeSendsRef,
    pendingCreateRef,
    savingGmailDraftRef,
    liveProviderWritesRef,
    setAutoFocusComposeRecipient,
    setAutoFocusInlineBody,
  } = composeState;

  const bulkTriagePendingRef = useRef(false);
  const bulkOutboxMutationIds = useRef(new Set<string>());
  const undoMutationRecords = useRef(new Map()) as UndoMutationRecords;
  const [gmailActionError, setGmailActionError] = useState("");
  const [isChangingAccount, setIsChangingAccount] = useState(false);
  const changingAccountRef = useRef(false);
  const readSignOutWork = useCallback(
    (): MailPendingWorkSnapshot => ({
      // Only a genuinely in-flight provider request blocks the exit. A durable
      // queued/scheduled/uncertain send is not proof of a live request and must
      // stay confirmable, never a lockout.
      activeProviderWork:
        liveProviderWritesRef.current > 0 ||
        sendingGmailRef.current ||
        savingGmailDraftRef.current ||
        isSendingGmail ||
        isSavingComposeDraft,
      persistedSend: pendingSend !== null,
      // Sign-out clears the viewer/org local scope (all accounts) and the local
      // compose drafts, so both are always part of the confirmation.
      clearsAllAccounts: true,
      clearsLocalDrafts: true,
    }),
    [isSendingGmail, isSavingComposeDraft, pendingSend],
  );
  const { control: signOutControl, busyRef: signOutBusyRef } =
    useMailSignOutExit({
      readWork: readSignOutWork,
      translate: t,
    });
  // Read through a call so a guard earlier in the same function cannot narrow
  // the ref to `false` and hide a later entry-point guard.
  const signOutBusy = useCallback(
    () => signOutBusyRef.current,
    [signOutBusyRef],
  );
  const [listKeyboardFocused, setListKeyboardFocused] = useState(false);
  const removalDirectionRef = useRef<1 | -1>(1);
  const pendingTriageRef = useRef(new Set<string>());
  const triageCursorRef = useRef<TriageCursorMemory>({
    order: [],
    acted: new Set<string>(),
  });
  const pendingOpenStarRef = useRef<string | null>(null);
  const [focusedThreadMessage, setFocusedThreadMessageState] = useState<{
    threadId: string;
    messageId: string;
  } | null>(null);
  const setFocusedThreadMessage = useCallback(
    (next: SetStateAction<typeof focusedThreadMessage>) =>
      setFocusedThreadMessageState((previous) => {
        const value = typeof next === "function" ? next(previous) : next;
        return value?.threadId === previous?.threadId &&
          value?.messageId === previous?.messageId
          ? previous
          : value;
      }),
    [],
  );
  const [selectedForAction, setSelectedForAction] = useState(
    EMPTY_INBOX_ROW_SELECTION,
  );
  const [localAssistantAccessState, setLocalAssistantAccessState] =
    useState<LocalAssistantAccessState>(INITIAL_LOCAL_ASSISTANT_ACCESS_STATE);
  const [localSharingState, setLocalSharingState] = useState<LocalSharingState>(
    EMPTY_LOCAL_SHARING_STATE,
  );
  const [snippetMetricsOpen, setSnippetMetricsOpen] = useState(false);
  const [labelDialogThread, setLabelDialogThread] =
    useState<InboxThreadItem | null>(null);
  const [labelDialogMode, setLabelDialogMode] =
    useState<MailLabelDialogMode>("label");

  const inboxRowRefs = useRef(new Map<string, HTMLElement>());
  const viewerScopeId =
    session?.authUserId ?? session?.userId ?? session?.email ?? "anonymous";
  const viewerScopeOrg = session?.orgId ?? "no-org";
  const viewerQueryKeyScope = useMemo(
    () => [viewerScopeId, viewerScopeOrg],
    [viewerScopeId, viewerScopeOrg],
  );

  const compactViewport = useCompactMailViewport();
  const house = useIsHouseSkin();
  const phoneViewport = usePhoneViewportQuery();
  const portrait = useMediaQuery("(orientation: portrait)");
  const {
    splitId,
    sampleMode,
    assistantAccessPlatform,
    selectedAccountEmail,
    threadId: routeThreadId,
    selectedId,
    searchOpen,
    askAiOpen: routeAskAiOpen,
    composeOpen,
    localNotificationQuickReplyOpen,
    localStandardNotification,
    localNotificationPlatform,
    activePanel: routePanel,
    returnPanel,
    destination,
    folderId,
    listFilters,
    draftsFolderOpen,
    folderLabelId,
    systemFolderQuery,
    selectedDraftId,
    openedDraftId,
    calendarDate: routeDate,
    calendarView,
  } = parseWorkspaceRoute(
    routeSearchParams,
    effectiveQueryText,
    searchPath,
    compactViewport,
    !house && experience?.values["mail-2.native-workspace"] === true,
  );
  const customViewDraftThread =
    !routeThreadId &&
    searchParams.has("cv") &&
    openedDraftId &&
    searchParams.get("cvDraftId") === openedDraftId
      ? searchParams.get("cvDraftThread")
      : null;
  const threadId = routeThreadId ?? customViewDraftThread;
  const [composeDay, setComposeDay] = useState<string | null>(null);
  useEffect(() => {
    setComposeDay(null);
  }, [composeOpen, threadId, routePanel, routeDate, destination]);
  const previewDay =
    composeOpen && destination === "mail" && routePanel !== "settings"
      ? composeDay
      : null;
  const activePanel = previewDay ? "calendar" : routePanel;
  const calendarDate = previewDay ?? routeDate;
  useEffect(() => {
    if (searchParams.get("panel") !== "contact") setSearchHistoryContact(null);
  }, [searchParams]);
  const searchWasOpen = useRef(false);
  useEffect(() => {
    const opened = searchOpen && !searchWasOpen.current;
    searchWasOpen.current = searchOpen;
    if (opened && searchPath.kind !== "search")
      setQueryText((current) => current || folderSearchSeed(folderId));
  }, [searchOpen, searchPath.kind, folderId]);
  const triageListViewKey = [
    destination,
    folderId,
    folderLabelId,
    splitId,
    searchOpen,
    effectiveQueryText,
  ].join("\u0000");
  useEffect(() => {
    pendingTriageRef.current.clear();
    triageCursorRef.current = { order: [], acted: new Set<string>() };
  }, [triageListViewKey]);
  const desktopViewport = useDesktopViewport();
  const askAiOpen =
    routeAskAiOpen && (desktopViewport || searchParams.get("askAi") === "1");
  const localFirstFlag = useSeededLocalFirstFlag(
    MAIL_LOCAL_FIRST.key,
    sessionStatus === "authenticated"
      ? (session?.authUserId ?? session?.userId)
      : null,
  );
  const localFirstProbe =
    !sampleMode && searchParams.get("mailLocalFirstProbe") === "1";
  const demoMode = useDemoMode().enabled;
  const localFirstEnabled =
    !sampleMode && !demoMode && (localFirstFlag.enabled || localFirstProbe);
  const { requestNewConversation } = useWorkspaceAssistantReset(askAiOpen);
  const [writeWithAiRequest, setWriteWithAiRequest] = useState(0);

  const writeListFilter = useCallback(
    (filter: string | null) => updateParams({ filters: filter }, false),
    [updateParams],
  );

  const publishFilteredSearch = useCallback(
    (query: string, clearListFilters = false) =>
      query.trim()
        ? publishSearch(query, threadId ?? undefined, clearListFilters)
        : clearToBlankSearch(clearListFilters),
    [publishSearch, clearToBlankSearch, threadId],
  );
  const {
    filterMatcherKey,
    starredFilter,
    unreadFilter,
    importantFilter,
    canFilterStarred,
    canFilterUnread,
    canFilterImportant,
    canFilterNoReply,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    toggleNoReply,
    anyFilterActive,
    clearFilters,
    noReplyFilter,
    setListFilters,
  } = useWorkspaceFilters({
    selectedAccountEmail,
    folderId,
    splitId,
    threadId,
    destination,
    composeOpen,
    draftsFolderOpen,
    searchOpen,
    queryText: effectiveQueryText,
    setQueryText,
    submitProviderSearch,
    publishSearch: publishFilteredSearch,
    initialListFilters: listFilters,
    writeListFilter,
  });

  const remoteFolder = isRemoteMailFolder(folderId);
  const unfinishedSearch = hasUnfinishedSearchOperator(effectiveQueryText);
  const providerSearchActive =
    !unfinishedSearch &&
    shouldUseProviderSearch(sampleMode, online, searchOpen, effectiveQueryText);
  const usingLocalInbox =
    localFirstEnabled &&
    !remoteFolder &&
    (!providerSearchActive || !providerSearchQuery);
  const {
    inboxQuery,
    connectionQuery,
    inboxReadTimedOut,
    resetInboxReadDeadline,
    reconnectableAccount,
    needsPermissionReconnect,
    localInbox,
    providerPagination,
    data,
  } = useWorkspaceInboxQueries({
    splitId,
    deferBackgroundPaging: phoneViewport && composeOpen && !threadId,
    openThreadId: threadId,
    selectedThreadId:
      destination === "mail" && threadId && selectedId === threadId
        ? threadId
        : null,
    localFirstEnabled,
    localFirstStatus: localFirstFlag.status,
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
    queryText: effectiveQueryText,
    unfinishedSearch,
    usingLocalInbox,
  });
  useOpenInboxFirstPaintWhen(
    (data?.items.length ?? 0) > 0 ||
      inboxQuery.isSuccess ||
      inboxQuery.isError ||
      (usingLocalInbox &&
        localInbox.snapshot.status !== "opening" &&
        ((localInbox.data?.items.length ?? 0) > 0 ||
          localInbox.visibleListSettled)),
  );
  useEffect(() => {
    if (!sampleMode) {
      setLocalSharingState(EMPTY_LOCAL_SHARING_STATE);
      setSnippetMetricsOpen(false);
    }
  }, [sampleMode]);
  const qaSampleFallback = shouldDefaultQaMailboxToSample({
    host: typeof window === "undefined" ? undefined : window.location.host,
    sampleMode,
    sessionStatus,
    email: session?.email,
    noGmailConnection: data?.connection.status === "not_connected",
    gmailConnected: (connectionQuery.data?.accounts ?? []).some(
      (account) => account.status === "connected",
    ),
    inboxReadRefused:
      data === undefined &&
      inboxQuery.isError &&
      connectionQuery.data !== undefined,
  });
  useEffect(() => {
    if (qaSampleFallback) updateParams({ sample: "1" });
  }, [qaSampleFallback, updateParams]);
  const searchLabelSuggestion =
    sampleMode && data?.source === "sample"
      ? getSearchLabelSuggestion(effectiveQueryText, data.items)
      : null;
  const showSampleSearchTokenUnderlay =
    sampleMode &&
    data?.source === "sample" &&
    searchSuggestionsOpen &&
    hasSearchLozengeValue(effectiveQueryText);
  const showCommittedSearchTokenUnderlay =
    !sampleMode &&
    !searchSuggestionsOpen &&
    splitSearchQuery(effectiveQueryText).some((segment) => segment.isOperator);
  const showSampleLabelSearchSuggestions =
    sampleMode &&
    data?.source === "sample" &&
    Boolean(searchLabelSuggestion) &&
    searchSuggestionsOpen;
  const showSampleEmptySearchField =
    sampleMode &&
    data?.source === "sample" &&
    searchOpen &&
    !effectiveQueryText;
  // A follower tab never fetches the saved split configuration itself (the
  // store keeps followers network-silent), so its tab bar would stay on the
  // persisted configuration. Read the saved configuration on mount and on
  // focus only: labels rarely change, and an interval poll here multiplied the
  // per-account Gmail label reads across every open tab (Steve's Gmail quota is
  // shared with every app on the account). The server-side label cache makes a
  // repeated read cheap, but the poll still re-entered it every ten seconds.
  const splitConfigQuery = useActionQuery<MailSplitConfiguration>(
    "get-mail-split-config",
    { accountEmail: selectedAccountEmail },
    {
      enabled:
        localFirstEnabled &&
        Boolean(selectedAccountEmail) &&
        reconnectableAccount?.status === "connected",
      queryKeyScope: [selectedAccountEmail],
      retry: false,
      staleTime: 10_000,
      refetchOnMount: true,
      refetchInterval: false,
      refetchOnWindowFocus: (query) =>
        Date.now() - query.state.dataUpdatedAt >= 5_000,
    },
  );
  const agentMutationSyncUntilRef = useRef(0);
  const storeAccountEmail =
    localInbox.store?.getSnapshot().configuration.accountEmail ?? "";
  const activeSyncAccountEmail = (selectedAccountEmail || storeAccountEmail)
    .trim()
    .toLowerCase();
  useEffect(() => {
    const store = localInbox.store;
    if (!store || typeof window === "undefined") return;
    const onAgentMutation = () => {
      if (store.getSnapshot().status === "closed") return;
      agentMutationSyncUntilRef.current = Date.now() + 15_000;
      void localInbox.refetch().catch(() => {});
    };
    const onPushAfterAgentMutation = (event: Event) => {
      if (Date.now() > agentMutationSyncUntilRef.current) return;
      if (store.getSnapshot().status === "closed") return;
      const detail = (
        event as CustomEvent<{ accountEmail?: unknown } | undefined>
      ).detail;
      const pushed = detail?.accountEmail;
      if (
        typeof pushed === "string" &&
        activeSyncAccountEmail &&
        pushed.toLowerCase() !== activeSyncAccountEmail
      )
        return;
      void localInbox.refetch().catch(() => {});
    };
    window.addEventListener(MAIL_AGENT_MUTATION_EVENT, onAgentMutation);
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, onPushAfterAgentMutation);
    return () => {
      window.removeEventListener(MAIL_AGENT_MUTATION_EVENT, onAgentMutation);
      window.removeEventListener(
        MAIL_INBOX_PUSH_EVENT,
        onPushAfterAgentMutation,
      );
    };
  }, [activeSyncAccountEmail, localInbox.refetch, localInbox.store]);
  const {
    hideEmptySplits,
    autoBccAddresses,
    weekStartsOn,
    signatureText,
    timezonePrimary,
  } = useMailSettings();
  const replyQuoteTimeZone = primaryMailTimeZone({ timezonePrimary });
  const initialSplitConfiguration =
    activeSyncAccountEmail &&
    splitConfigQuery.data?.accountEmail.trim().toLowerCase() ===
      activeSyncAccountEmail
      ? splitConfigQuery.data
      : undefined;
  const localSplitRevision =
    localInbox.snapshot.configuration.settings.revision;
  const { splits: serverSplitCounts, fetchedAt: serverSplitCountsFetchedAt } =
    useServerSplitCounts({
      enabled: localFirstEnabled && !remoteFolder && !sampleMode,
      accountEmail: activeSyncAccountEmail,
      settingsRevision:
        localSplitRevision || initialSplitConfiguration?.settings.revision || 0,
      viewerQueryKeyScope,
    });
  const localSplitDeltas =
    serverSplitCounts?.length && serverSplitCountsFetchedAt > 0
      ? localInbox.store?.getSplitMutationDeltasSince(
          serverSplitCountsFetchedAt,
        )
      : undefined;
  const { splits, activeSplitId, visibleSplits, allCount } =
    useWorkspaceVisibleSplits({
      data,
      serverSplitCounts,
      localSplitDeltas,
      localFirstEnabled,
      remoteFolder,
      sampleMode,
      snapshot: localInbox.snapshot,
      splitId,
      selectedAccountEmail,
      hideEmptySplits,
      initialConfiguration: initialSplitConfiguration,
    });

  const accountPreferences = useAccountPreferences();
  const accountMemory = useRememberedMailAccount({
    viewerKey: isVerifiedMailViewer(
      sessionStatus,
      session?.authUserId ?? session?.userId ?? session?.email,
      session?.orgId,
    )
      ? JSON.stringify(viewerQueryKeyScope)
      : null,
    sampleMode,
    selectedAccountEmail,
    connectionState: connectionQuery.data,
    connectionPending: connectionQuery.isPending || connectionQuery.isFetching,
    connectionPlaceholder: connectionQuery.isPlaceholderData,
    updateParams,
  });
  const {
    accountChoices,
    connectionAccountEmail,
    reconnectAccountEmail,
    gmailAccountEmail,
    draftAccount,
    gmailConnected,
    gmailCanWrite,
    mailSource,
    gmailEditable,
    outboxDisconnected,
    outboxWritable,
  } = resolveWorkspaceAccountContext({
    data,
    sampleMode,
    selectedAccountEmail,
    connectionState: connectionQuery.data,
    reconnectableAccount,
    accountOrder: accountPreferences.accountOrder,
  });
  // Compose inserts the saved signature on open; reading it here keeps it
  // cached so a new draft never opens without it while the read is in flight.
  const accountStatus =
    draftAccount?.status ??
    accountChoices?.find(
      (account) =>
        account.email.trim().toLowerCase() ===
        gmailAccountEmail?.trim().toLowerCase(),
    )?.status;
  const readableAccount =
    accountStatus === "connected" ? gmailAccountEmail : undefined;
  const accountSignature = useAccountSignature(
    readableAccount ?? "",
    signatureText,
    { immediate: composeOpen },
  );
  const automaticSignature =
    accountSignature.status === "ready" ? accountSignature.signature : "";
  const activeSplitConfiguration =
    localInbox.snapshot.configuration.settings.revision > 0
      ? localInbox.snapshot.configuration
      : splitConfigQuery.data;
  const activeSplitDefinition = activeSplitConfiguration?.settings.splits.find(
    (split) => split.externalId === activeSplitId,
  );
  const aiSplitAccountEmail =
    selectedAccountEmail || connectionAccountEmail || undefined;
  const overlayAiSplitItems = useCallback(
    (items: InboxThreadItem[]) =>
      localInbox.store ? localInbox.store.overlayStreamedItems(items) : items,
    [localInbox.store, localInbox.snapshot],
  );
  const aiSplitStream = useAiSplitStream({
    enabled:
      !sampleMode &&
      !remoteFolder &&
      !folderId &&
      !searchOpen &&
      destination === "mail" &&
      (isAiSplitDefinition(activeSplitDefinition) ||
        searchParams.get("humanSplit") === activeSplitId),
    accountEmail: aiSplitAccountEmail,
    split: activeSplitDefinition,
    humanPreview: searchParams.get("humanSplit") === activeSplitId,
    settingsRevision: activeSplitConfiguration?.settings.revision ?? 0,
    overlayItems: overlayAiSplitItems,
  });
  const aiSplitCounts = useAiSplitCounts({
    enabled:
      !sampleMode && !remoteFolder && !folderId && destination === "mail",
    accountEmail: aiSplitAccountEmail,
    splits: activeSplitConfiguration?.settings.splits ?? [],
    settingsRevision: activeSplitConfiguration?.settings.revision ?? 0,
    activeSplitId,
  });
  const [relatedSelection, setRelatedSelection] = useState<{
    accountEmail: string;
    item: InboxThreadItem;
  } | null>(null);
  const visibleSplitsWithAiCount = useMemo(
    () =>
      applyAiSplitStreamCount(
        visibleSplits,
        activeSplitId,
        aiSplitStream,
        aiSplitCounts,
      ),
    [
      visibleSplits,
      activeSplitId,
      aiSplitStream.active,
      aiSplitStream.items,
      aiSplitStream.initialLoading,
      aiSplitStream.streaming,
      aiSplitCounts,
    ],
  );
  const {
    filteredItems: baseFilteredItems,
    selectedItem: visibleSelectedItem,
    indexedSearchMatches,
  } = useWorkspaceFilteredItems({
    inboxItems: aiSplitStream.active ? aiSplitStream.items : data?.items,
    folderId,
    queryText: effectiveQueryText,
    sampleMode,
    systemFolderQuery,
    selectedFolderQuery,
    starredFilter,
    unreadFilter,
    importantFilter,
    noReplyFilter,
    searchOpen,
    blankCommittedSearch,
    providerSearchQuery,
    localFirstEnabled,
    remoteFolder,
    providerSearchActive,
    dataSource: data?.source,
    selectedId,
    data,
    localInbox,
    providerData: providerPagination.data,
    selectedAccountEmail,
    session,
    sessionStatus,
    activeSplitId,
    reconnectableAccountEmail: reconnectableAccount?.accountEmail,
    usingLocalInbox,
  });
  const botWhisperEnabled = useFeatureFlagState(MAIL_BOT_WHISPER.key).enabled;
  const composeDocked = useFeatureFlagState(MAIL_COMPOSE_DOCK.key).enabled;
  const splitReadingPane = useFeatureFlagState(
    MAIL_SPLIT_READING_PANE.key,
  ).enabled;
  const unansweredQuestionsEnabled = useFeatureFlagState(
    MAIL_UNANSWERED_QUESTIONS.key,
  ).enabled;
  const referencePhoneHomeBar = useFeatureFlagState(
    MAIL_REFERENCE_PHONE_HOME_BAR.key,
  ).enabled;
  const floatingMailShell = useFloatingMailShell(referencePhoneHomeBar);
  const railHidden = useEmbeddedRailHidden();
  const originalFloatingInbox =
    floatingMailShell &&
    experience?.profile === "reference" &&
    (!folderId || folderId === "inbox") &&
    !searchOpen;
  const importanceInboxFlag = useFeatureFlagState(MAIL_IMPORTANCE_INBOX.key);
  const defaultToPriority = importanceInboxFlag.enabled;
  const prioritySortStartupApplied = useRef(false);
  const previousPriorityDefault = useRef<boolean | undefined>(undefined);
  const previousPriorityStartupSplit = useRef<string | null>(null);
  useMailPreferencesSync(Boolean(accountPreferencesViewerId));
  const sortedByPriority = modsOn && searchParams.get("priority") === "1";
  useEffect(() => {
    if (!modsConfirmedOff || searchParams.has("cv") || searchOpen) return;
    const updates = getModsOffParams(searchParams, splitId, visibleSplits);
    if (updates) updateParams(updates, true);
  }, [
    modsConfirmedOff,
    searchOpen,
    searchParams,
    splitId,
    updateParams,
    visibleSplits,
  ]);
  const importance = useMailImportanceInbox({
    enabled:
      !searchParams.has("cv") &&
      sortedByPriority &&
      !sampleMode &&
      !folderId &&
      !searchOpen,
    items: baseFilteredItems,
    accountEmail: selectedAccountEmail || connectionAccountEmail || undefined,
    viewerScope: JSON.stringify([
      session?.orgId,
      session?.authUserId ?? session?.userId,
    ]),
  });
  useEffect(() => {
    if (
      !modsOn ||
      typeof window === "undefined" ||
      searchParams.has("cv") ||
      sampleMode ||
      folderId ||
      searchOpen
    )
      return;
    const explicitSplit = searchParams.get("split");
    const openingAllMail =
      explicitSplit === "inbox" &&
      previousPriorityStartupSplit.current !== "inbox";
    if (importanceInboxFlag.status === "loading" && !openingAllMail) return;
    const previousDefault = previousPriorityDefault.current;
    const defaultChanged =
      importanceInboxFlag.status === "ready" &&
      previousDefault !== undefined &&
      previousDefault !== defaultToPriority;
    if (importanceInboxFlag.status === "ready")
      previousPriorityDefault.current = defaultToPriority;
    const firstStartup = !prioritySortStartupApplied.current;
    prioritySortStartupApplied.current = true;
    previousPriorityStartupSplit.current = explicitSplit;
    if (!firstStartup && !openingAllMail && !defaultChanged) return;
    try {
      const savedSort = window.localStorage.getItem("mail-2.sort-mode");
      const priorityActive = searchParams.get("priority") === "1";
      if (defaultChanged && savedSort === null) {
        if (priorityActive !== defaultToPriority)
          updateParams({ priority: defaultToPriority ? "1" : null }, true);
        return;
      }
      if (!firstStartup && !openingAllMail) return;
      if (priorityActive) return;
      const updates = getPrioritySortStartupParams({
        savedSort,
        defaultToPriority,
        priorityTab: window.localStorage.getItem("mail-2.priority-tab"),
        explicitSplit,
      });
      if (updates) updateParams(updates, true);
    } catch (error) {
      console.warn("Mail sort preference could not be read", error);
    }
  }, [
    defaultToPriority,
    folderId,
    importanceInboxFlag.status,
    modsOn,
    sampleMode,
    searchOpen,
    searchParams,
    updateParams,
  ]);
  const customView = useMailCustomView({
    viewId: destination === "mail" ? searchParams.get("cv") : null,
    accountEmail: selectedAccountEmail,
    viewerScope: viewerQueryKeyScope,
    signedIn: sessionStatus === "authenticated",
    inboxRows:
      sampleMode ||
      (data?.connection.status === "connected" &&
        data.connection.accountEmail.toLowerCase() ===
          selectedAccountEmail.toLowerCase())
        ? data?.items
        : undefined,
    store: localInbox.store,
    updateParams,
  });
  const viewFilteredItems =
    customView?.mode === "highlight"
      ? importance.items
      : (customView?.items ?? importance.items);
  const filteredItems = useMemo(
    () =>
      originalFloatingInbox
        ? viewFilteredItems.filter((item) => !isStandaloneDraftItem(item))
        : viewFilteredItems,
    [originalFloatingInbox, viewFilteredItems],
  );
  const visibleMailList = {
    accountEmail: sampleMode ? SAMPLE_MAIL_ACCOUNT : selectedAccountEmail,
    items: filteredItems,
  };
  useAgentMultiSelection(
    selectedForAction.selectedThreadIds,
    (threadIds) =>
      setSelectedForAction({
        ...EMPTY_INBOX_ROW_SELECTION,
        selectedThreadIds: new Set(threadIds),
        anchorThreadId: threadIds[0] ?? null,
        focusThreadId: threadIds.at(-1) ?? null,
      }),
    destination === "mail" ? visibleMailList : undefined,
  );
  usePublishVisibleThreads({
    enabled: destination === "mail" && sessionStatus === "authenticated",
    ...visibleMailList,
  });
  const visibleInitialSelectedItem =
    (selectedId ? customView?.selectedItems.get(selectedId) : undefined) ??
    visibleSelectedItem ??
    (!sampleMode &&
    relatedSelection?.item.threadId === selectedId &&
    relatedSelection.item.threadId === threadId &&
    relatedSelection.accountEmail === (selectedAccountEmail ?? "")
      ? relatedSelection.item
      : null);
  const openThreadScopeKey =
    destination === "mail" && threadId && selectedId === threadId
      ? JSON.stringify([
          session?.orgId,
          session?.authUserId ?? session?.userId,
          gmailAccountEmail,
          sampleMode ? "sample" : mailSource,
          threadId,
        ])
      : null;
  const initialSelectedItem = useStableOpenThreadItem(
    visibleInitialSelectedItem,
    openThreadScopeKey,
  );
  useEffect(() => {
    if (
      providerSearchActive &&
      providerSearchQuery === effectiveQueryText.trim() &&
      filteredItems.length < 20 &&
      providerPagination.hasMore &&
      !providerPagination.isLoadingMore &&
      !providerPagination.loadMoreError
    ) {
      void providerPagination.loadMore();
    }
  }, [
    providerSearchActive,
    providerSearchQuery,
    effectiveQueryText,
    filteredItems.length,
    providerPagination.hasMore,
    providerPagination.isLoadingMore,
    providerPagination.loadMoreError,
    providerPagination.loadMore,
  ]);
  const selectedMailThreadId = resolveSelectedMailThreadId({
    destination,
    threadId,
    selectedId,
    initialThreadId: initialSelectedItem?.threadId,
  });
  const openMailThreadId = destination === "mail" && threadId ? threadId : null;
  const focusedMailMessageId =
    focusedThreadMessage?.threadId === selectedMailThreadId
      ? focusedThreadMessage.messageId
      : null;
  const { mailSelectionSync, mailSelectionSyncStatus, syncMailSelectionState } =
    useWorkspaceSelectionSync(
      selectedMailThreadId,
      mailSource,
      threadId ? 0 : CONTEXT_SETTLE_MS,
      openMailThreadId,
      focusedMailMessageId,
    );
  const openedThreadMetadata = useOpenedThreadMetadata({
    initialItem: initialSelectedItem,
    destination,
    source: mailSource,
    threadId,
    selectedId,
    accountEmail: gmailAccountEmail,
    connection: draftAccount,
    connectionPending: connectionQuery.isPending || connectionQuery.isFetching,
    viewerId: session?.authUserId ?? session?.userId ?? session?.email,
    orgId: session?.orgId,
    sessionStatus,
    selection: mailSelectionSync,
    onMissing: (goneThreadId) => {
      localInbox.store?.markThreadGone(goneThreadId);
      closeThread();
    },
  });
  const selectedItem = openedThreadMetadata.item;
  const contextSelection = useSettledContextItem(
    selectedItem,
    mailSelectionSync,
  );
  const retrySelectedThreadMetadata = openedThreadMetadata.retry;
  // An open reply stays bound to the conversation it was opened on. Navigating
  // elsewhere must not re-target its threading or fallback subject.
  const replyBindingRef = useRef<ReplyBinding | null>(null);
  replyBindingRef.current = nextReplyBinding(
    replyBindingRef.current,
    composeOpen && composeMode === "reply",
    selectedItem,
    threadId,
  );
  const presentationRow = sampleMode || mailSource === "sample";
  const presentationDate = selectedItem?.date;
  const threadPresentation = useMemo(
    () =>
      presentationRow
        ? getSampleThreadPresentation(threadId, presentationDate)
        : undefined,
    [presentationRow, threadId, presentationDate],
  );
  const composeRecovery = useMailComposeRecoveryController({
    state: composeState,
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
  });
  const {
    recoveryAccountEmail,
    composeStore,
    recoveryDetails,
    beginRecovery,
    recovery,
    recoveryIdentity,
    recoveryIdentityRef,
    threadDraftRef,
  } = composeRecovery;
  const [localDraftsRefreshKey, setLocalDraftsRefreshKey] = useState(0);
  const previousComposeOpenRef = useRef(composeOpen);
  useEffect(() => {
    if (previousComposeOpenRef.current && !composeOpen) {
      setLocalDraftsRefreshKey((value) => value + 1);
      setActiveSendFailure(null);
      setComposeFrom(null);
    }
    previousComposeOpenRef.current = composeOpen;
  }, [composeOpen]);
  const localDrafts = useLocalComposeDrafts({
    enabled: draftsFolderOpen && !demoMode,
    refreshKey: localDraftsRefreshKey,
    signature: automaticSignature,
    store: composeStore,
  });
  const sharedSampleDraftsQuery = useActionQuery(
    "list-shared-sample-drafts",
    {},
    {
      enabled: sampleMode && draftsFolderOpen,
      queryKeyScope: viewerQueryKeyScope,
    },
  );
  const sharedSampleDraftRows = (
    sampleMode && draftsFolderOpen
      ? (sharedSampleDraftsQuery.data?.drafts ?? [])
      : []
  ).map((draft) => ({
    draftId: draft.draftId,
    to: draft.to,
    subject: draft.subject,
    preview: draft.body,
    updatedAt: draft.updatedAt,
    attachmentCount: 0,
  }));
  const localDraftsState = mergeSampleDraftRows(
    localDrafts.state,
    sharedSampleDraftRows,
  );
  const openSharedSampleDraft = useCallback(
    (draft: SampleSharedDraftFixture) => {
      const splitAddresses = (value: string) =>
        value
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setFocusReplySubject(false);
      setComposeDraft({
        to: draft.to,
        subject: draft.subject,
        body: draft.body,
      });
      setComposeCc(splitAddresses(draft.cc));
      setComposeBcc(splitAddresses(draft.bcc));
      setLocalDraftId(draft.draftId.replace(/^sample-draft-/, ""));
      setComposeMode("new");
      setComposeReplyAll(false);
      setGmailDraftThreading(null);
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      setFocusedComposerField(null);
      setAutoFocusComposeRecipient(false);
      setDiscardedDraft(null);
      setComposeNotice("");
      updateParams({
        compose: "1",
        draftId: null,
        selectedDraft: null,
        destination: "mail",
        thread: null,
      });
    },
    [
      setComposeBcc,
      setComposeCc,
      setComposeDraft,
      setComposeMode,
      updateParams,
    ],
  );
  const openLocalDraftRef = useRef<(draftId: string) => void>(() => {});
  const openLocalDraft = useCallback(
    (draftId: string) => {
      if (
        composeCloseGateRef.current.afterClose(() => {
          void composeStore
            .read(draftId)
            .then((saved) => {
              if (saved) openLocalDraftRef.current(draftId);
            })
            .catch(() => setComposeNotice(t("mail.compose.saveDraftError")));
        })
      )
        return;
      if (
        changingAccountRef.current ||
        signOutBusy() ||
        pendingSend ||
        sendingGmailRef.current ||
        composeOpen
      ) {
        return;
      }
      const sharedSample = sharedSampleDraftsQuery.data?.drafts.find(
        (draft) => draft.draftId === draftId,
      );
      if (sharedSample) {
        openSharedSampleDraft(sharedSample);
        return;
      }
      void (async () => {
        if (
          await isLocalDraftOpenInAnotherTab(
            composeStore.scopeSignature,
            draftId,
          )
        ) {
          setComposeNotice(t("mail.compose.draftOpenElsewhere"));
          return;
        }
        try {
          recovery.reopenExact(draftId);
          pendingCreateRef.current = null;
        } catch {
          setComposeNotice(t("mail.compose.saveDraftError"));
          return;
        }
        setComposeAttachments([]);
        setPendingRecipients({ to: "", cc: "", bcc: "" });
        setFocusReplySubject(false);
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
        setFocusedComposerField(null);
        setAutoFocusComposeRecipient(false);
        setDiscardedDraft(null);
        setComposeNotice("");
        updateParams({
          compose: "1",
          draftId: null,
          selectedDraft: null,
          destination: "mail",
          thread: null,
        });
      })();
    },
    [
      composeOpen,
      composeStore,
      composeStore.scopeSignature,
      openSharedSampleDraft,
      pendingSend,
      recovery.reopenExact,
      setComposeNotice,
      sharedSampleDraftsQuery.data?.drafts,
      signOutBusy,
      t,
      updateParams,
    ],
  );
  openLocalDraftRef.current = openLocalDraft;
  useEffect(() => {
    setPendingSentRows((rows) =>
      rows.every((row) => row.scope === recoveryIdentity)
        ? rows
        : rows.filter((row) => row.scope === recoveryIdentity),
    );
  }, [recoveryIdentity]);
  const composerBusySending =
    pendingSends.some(
      ({ mutationId }) => !activeSendsRef.current.has(mutationId),
    ) ||
    (isSendingGmail && activeSendsRef.current.size === 0);
  const openThreadDraft = useCallback(
    (draftId: string, passive = false, customViewThread?: string) => {
      if (
        composerBusySending ||
        (composeOpen && !customViewThread) ||
        changingAccountRef.current
      )
        return;
      setAutoFocusInlineBody(!passive);
      beginRecovery();
      setComposeAttachments([]);
      setPendingRecipients({ to: "", cc: "", bcc: "" });
      setProviderAttachmentFingerprint(null);
      setProviderMessageId(null);
      hydratedDraftIdRef.current = null;
      setComposeNotice("");
      setGmailDraftOriginal(null);
      setGmailDraftOriginalRecipients(null);
      setGmailDraftHasAttachments(false);
      updateParams(
        customViewThread
          ? {
              draftId,
              cvDraftThread: customViewThread,
              cvDraftId: draftId,
              selected: customViewThread,
              compose: null,
            }
          : { draftId },
      );
    },
    [beginRecovery, composeOpen, composerBusySending, updateParams],
  );
  const openRecoveredThreadDraft = useCallback(
    (draftId: string) => {
      openThreadDraft(draftId, true);
    },
    [openThreadDraft],
  );
  const [threadDetailHasDraft, setThreadDetailHasDraft] = useState(false);
  const hasListedThreadDraft = useMemo(() => {
    if (!threadId || !gmailAccountEmail || sampleMode) return false;
    if (threadDetailHasDraft) return true;
    if (
      selectedItem?.threadId === threadId &&
      selectedItem.labels.includes("DRAFT")
    )
      return true;
    return filteredItems.some(
      (candidate) =>
        candidate.threadId === threadId && candidate.labels.includes("DRAFT"),
    );
  }, [
    filteredItems,
    gmailAccountEmail,
    sampleMode,
    selectedItem,
    threadDetailHasDraft,
    threadId,
  ]);
  const findThreadProviderDraft = useCallback(
    async (forThreadId: string) => {
      const known = threadDraftRef.current;
      if (known?.threadId === forThreadId) return known.draftId;
      const sending = activeSendsRef.current;
      const listedItem =
        selectedItem?.threadId === forThreadId
          ? selectedItem
          : filteredItems.find(
              (candidate) => candidate.threadId === forThreadId,
            );
      const hasDraft =
        (threadId === forThreadId && threadDetailHasDraft) ||
        Boolean(listedItem?.labels.includes("DRAFT"));
      if (sampleMode || !gmailAccountEmail || !hasDraft) return null;
      const page = await callInteractiveMailAction<
        Awaited<ReturnType<typeof listGmailDrafts>>
      >(
        "list-gmail-drafts",
        { accountEmail: gmailAccountEmail },
        { method: "GET", uiOnly: true },
      );
      const matches = page.drafts.filter(
        (draft) =>
          draft.threadId === forThreadId &&
          !isActiveSendDraft(sending, draft.draftId),
      );
      const match = matches.length === 1 ? matches[0] : undefined;
      if (!match) return null;
      threadDraftRef.current = {
        threadId: forThreadId,
        draftId: match.draftId,
      };
      return match.draftId;
    },
    [
      filteredItems,
      gmailAccountEmail,
      sampleMode,
      selectedItem,
      threadDetailHasDraft,
      threadId,
    ],
  );
  const agentSends = useAgentSends(sampleMode ? undefined : gmailAccountEmail);
  useThreadComposeRecovery({
    findProviderDraft: findThreadProviderDraft,
    openProviderDraft: openRecoveredThreadDraft,
    providerDraftHint: hasListedThreadDraft,
    isSendingDraft: (id) => isActiveSendDraft(activeSendsRef.current, id),
    threadId: destination === "mail" ? threadId : null,
    identity: recoveryIdentity,
    composeOpen,
    blocked: Boolean(
      openedDraftId ||
      pendingSend ||
      isSendingGmail ||
      isSavingComposeDraft ||
      !agentSends.settled,
    ),
    store: composeStore,
    reopenExact: recovery.reopenExact,
    onOpen: () => {
      setAutoFocusInlineBody(false);
      setComposeMode("reply");
      updateParams({ compose: "1" });
    },
    onError: () => setComposeNotice(t("mail.compose.saveDraftError")),
  });
  const activeMailAccountRef = useRef<string | undefined>(undefined);
  activeMailAccountRef.current =
    destination === "mail" ? gmailAccountEmail : undefined;
  const deliveredResultFocusRef = useRef<string | null>(null);
  const {
    focusInboxItem,
    deferSearchFocus,
    holdSearchFocus,
    cancelSearchFocus,
  } = useWorkspaceSearchFocus({
    inboxRowRefs,
    searchInputRef,
    searchOpen,
    listPage:
      searchPath.kind !== "search"
        ? "inbox"
        : committedQuery
          ? "search-results"
          : "blank-search",
    threadId,
    queryText: effectiveQueryText,
    providerSearchActive,
    providerSearchQuery,
    inboxFetching: inboxQuery.isFetching,
    resultsAvailable: providerSearchActive
      ? inboxQuery.data !== undefined
      : data !== undefined,
    indexedSearchMatches,
    filteredItems,
    setListKeyboardFocused,
  });

  const scopedPendingSentRows =
    folderId === "sent"
      ? pendingSentRows.filter((row) => row.scope === recoveryIdentity)
      : undefined;
  const cursorAccount = selectedAccountEmail || connectionAccountEmail || "";
  const searchResultsPending =
    providerSearchActive &&
    (providerSearchQuery !==
      normalizeSearchQueryForMatching(effectiveQueryText.trim()) ||
      inboxQuery.isPending ||
      inboxQuery.isPlaceholderData);
  const initialCursor = useWorkspaceRouteReconciliation({
    accountEmail: cursorAccount,
    pendingLeadingRow:
      scopedPendingSentRows?.some(
        (row) => !sentRowIsListed(row, filteredItems),
      ) ?? false,
    removalDirection: removalDirectionRef,
    isNavigating,
    searchParams,
    data,
    updateParams,
    sampleMode,
    folderId,
    initialSyncComplete: localInbox.snapshot.initialSyncComplete,
    splitId,
    destination,
    composeOpen,
    threadId,
    selectedId,
    filteredItems,
    searchOpen,
    searchCommitted:
      searchPath.kind === "search" && Boolean(effectiveQueryText.trim()),
    searchQuery: effectiveQueryText.trim(),
    searchResultsPending,
    firstResultIndexed:
      committedQuery === effectiveQueryText.trim() &&
      indexedSearchMatches.some(
        (item) => item.threadId === filteredItems[0]?.threadId,
      ),
    listPending:
      inboxQuery.isPending ||
      inboxQuery.isPlaceholderData ||
      (inboxQuery.isFetching && filteredItems.length === 0),
    draftsFolderOpen,
  });

  const searchHistory = useMailSearchHistory(
    session?.email && (sampleMode || gmailAccountEmail)
      ? `${session.email}\0${sampleMode ? "sample" : gmailAccountEmail}`
      : null,
  );
  const {
    gmailDraftsQuery,
    gmailDraftQuery,
    draftPagination,
    draftContact,
    contactDraftId,
    recentDraft,
    moveDraftSelection,
    focusDraftItem,
    toggleDraftSelection,
    selectAllDrafts,
    clearDraftSelection,
    openGmailDraft: openGmailDraftNow,
  } = useWorkspaceDraftQueries({
    gmailAccountEmail,
    draftsFolderOpen,
    sampleMode,
    viewerQueryKeyScope,
    hydratedDraftIdRef,
    beginRecovery: recovery.begin,
    pendingSend: pendingSend || isSendingGmail,
    composeOpen,
    setComposeAttachments,
    setPendingRecipients,
    setProviderAttachmentFingerprint,
    setProviderMessageId,
    destination,
    openedDraftId,
    selectedDraftId,
    updateParams,
    setComposeDraft,
    setComposeCc,
    setComposeBcc,
    setLocalDraftId,
    setComposeMode,
    setGmailDraftThreading,
    setGmailDraftOriginal,
    setGmailDraftOriginalRecipients,
    setGmailDraftHasAttachments,
    setComposeNotice,
    setListKeyboardFocused,
    setSelectedDraftIds,
    setDraftSelection,
    queryText: effectiveQueryText,
  });
  const openGmailDraftNowRef = useRef(openGmailDraftNow);
  openGmailDraftNowRef.current = openGmailDraftNow;
  const openGmailDraft = useMemo(
    () =>
      composeCloseGateRef.current.deferOpen(() => openGmailDraftNowRef.current),
    [],
  );
  const canEditMail =
    !signOutControl.busy && (data?.source === "sample" || gmailEditable);
  const reminderFailureScope = JSON.stringify([
    session?.authUserId ?? session?.userId,
    session?.orgId,
    gmailAccountEmail?.toLowerCase(),
  ]);
  const reminderFailureScopeRef = useRef(reminderFailureScope);
  reminderFailureScopeRef.current = reminderFailureScope;
  const [reminderFailures, setReminderFailures] = useState<{
    scope: string;
    threads: ReadonlyMap<string, { failed: boolean; startedAt: number }>;
  }>({ scope: "", threads: new Map() });
  const onReminderOutcome = useCallback(
    (threadId: string, failed: boolean, startedAt: number) => {
      if (reminderFailureScopeRef.current !== reminderFailureScope) return;
      setReminderFailures((previous) => {
        const threads = new Map(
          previous.scope === reminderFailureScope ? previous.threads : [],
        );
        const current = threads.get(threadId);
        if (current && current.startedAt > startedAt) return previous;
        threads.set(threadId, { failed, startedAt });
        return { scope: reminderFailureScope, threads };
      });
    },
    [reminderFailureScope],
  );
  const failedReminderThreads = useMemo(
    () =>
      new Set(
        reminderFailures.scope === reminderFailureScope
          ? [...reminderFailures.threads]
              .filter(([, outcome]) => outcome.failed)
              .map(([threadId]) => threadId)
          : [],
      ),
    [reminderFailures, reminderFailureScope],
  );

  const currentMailConnectionId = connectionQuery.data?.accounts.find(
    (account) =>
      account.status === "connected" &&
      account.accountEmail.trim().toLowerCase() ===
        gmailAccountEmail?.trim().toLowerCase(),
  )?.connectionId;
  const connectionIdRef = useRef(currentMailConnectionId);
  connectionIdRef.current = currentMailConnectionId;
  const undoScope = JSON.stringify([
    viewerQueryKeyScope,
    gmailAccountEmail ?? null,
    currentMailConnectionId ?? null,
  ]);
  const {
    batch: discardedDraftBatch,
    restoreFailed: discardedDraftRestoreFailed,
    clear: clearDiscardedDraftBatch,
    runDiscard: runDraftBatchDiscard,
    restore: restoreDiscardedDraftBatch,
  } = useDiscardedDraftBatch<DiscardedDraftBatchItem>(
    JSON.stringify([undoScope, destination, sampleMode]),
  );
  const undoScopeRef = useRef(undoScope);
  undoScopeRef.current = undoScope;
  const [moveDialogScope, setMoveDialogScope] = useState<string | null>(null);
  const openMoveDialog = useCallback(
    (thread: InboxThreadItem) => {
      if (undoScopeRef.current !== undoScope) return;
      setMoveDialogScope(undoScope);
      setGmailActionError("");
      setLabelDialogMode("move");
      setLabelDialogThread(thread);
    },
    [undoScope],
  );
  useEffect(() => {
    if (labelDialogMode === "move" && moveDialogScope !== undoScope) {
      setLabelDialogThread(null);
      setLabelDialogMode("label");
    }
  }, [undoScope, labelDialogMode, moveDialogScope]);

  if (undoOwner.current.scope !== undoScope)
    undoOwner.current = {
      scope: undoScope,
      generation: undoOwner.current.generation + 1,
    };
  const dismissArchiveUndo = () => {
    undoOwner.current.generation += 1;
    setArchiveUndo(null);
    setArchiveUndoError("");
    setComposeNoticeState("");
  };
  const previousUndoScope = useRef(undoScope);
  useEffect(() => {
    if (previousUndoScope.current === undoScope) return;
    previousUndoScope.current = undoScope;
    setArchiveUndo((current) =>
      current?.scope && current.scope !== undoScope ? null : current,
    );
  }, [undoScope]);

  useQueuedOutboxRetry({
    accountEmail: gmailAccountEmail,
    enabled: !sampleMode && mailSource === "gmail" && gmailEditable,
  });
  const mailOutbox = useMailOutbox({
    hasOutcomeOwner: (id) => {
      const record = undoMutationRecords.current.get(id);
      return (
        record?.scope === undoScopeRef.current &&
        record.owner === undoOwner.current.generation
      );
    },
    onScheduled: async (entry) => {
      if (entry.operation.type === "snooze") {
        if (localFirstEnabled && !localInbox.store)
          throw new Error(
            "Mail cache is not ready for reminder reconciliation.",
          );
        const store = localInbox.store;
        if (
          store &&
          (!store.matchesOutboxEntry(entry) ||
            (entry.connectionId &&
              entry.connectionId !== store.scope.connectionId))
        )
          throw new Error(
            "Mail account changed during reminder reconciliation.",
          );
        await store?.reconcileRejectedModifiers(entry.operation.threadIds);
        for (const id of entry.operation.threadIds)
          onReminderOutcome(id, false, entry.createdAt);
      }
    },
    onSettled: (entry, status) =>
      settleWorkspaceOutbox(entry, status, {
        store: localInbox.store,
        localFirstEnabled,
        readOutboxThreadState: (current) =>
          callAction(
            "get-gmail-outbox-thread-state",
            {
              accountEmail: current.accountEmail,
              clientMutationId: current.clientMutationId,
            },
            { method: "POST", uiOnly: true },
          ),
        undoScopeRef,
        connectionIdRef,
        undoOwner,
        undoMutationRecords,
        bulkOutboxMutationIds,
        setArchiveUndo,
        setArchiveUndoError,
        setGmailActionError,
        setComposeNoticeState,
        onReminderOutcome,
        t,
      }),
    accountEmail: gmailAccountEmail,
    connectionId: currentMailConnectionId,
    accountDisconnected: outboxDisconnected,
    canWrite: outboxWritable,
    queryKeyScope: [...viewerQueryKeyScope, destination],
    sampleMode,
    sessionStatus,
    userId: mailSessionViewerId(session),
    orgId: session?.orgId,
    isActive: destination === "mail",
  });
  const paletteSelectedItem = useMemo(
    () => withQueuedOutbox(selectedItem, mailOutbox.pendingEntries),
    [selectedItem, mailOutbox.pendingEntries],
  );
  const unseededCursorId = unseededCursorThreadId({
    destination,
    composeOpen,
    threadId,
    selectedId,
    searchOpen,
    draftsFolderOpen,
    hasData: Boolean(data),
    firstThreadId: filteredItems[0]?.threadId ?? null,
  });
  const retryingArchiveVerification = useRef(new Set<string>());
  const retryArchiveVerification = (offer: WorkspaceArchiveUndo) => {
    if (
      !offer.verificationPending ||
      !offer.mutationIds?.length ||
      offer.scope !== undoScopeRef.current ||
      offer.owner !== undoOwner.current.generation
    )
      return;
    if (offer.retryWrite) {
      offer.retryWrite();
      return;
    }
    const key = JSON.stringify([offer.scope, offer.owner]);
    if (retryingArchiveVerification.current.has(key)) return;
    retryingArchiveVerification.current.add(key);
    void mailOutbox
      .refreshServerStatuses(offer.mutationIds)
      .catch(() => {
        if (
          offer.scope === undoScopeRef.current &&
          offer.owner === undoOwner.current.generation
        )
          setArchiveUndoError(t("mail.compose.gmailActionError"));
      })
      .finally(() => retryingArchiveVerification.current.delete(key));
  };
  const backgroundPaused = localFirstEnabled
    ? localInbox.snapshot.backgroundPaused === true
    : data?.sync?.backgroundPaused === true;
  const foregroundSendOnly =
    !sampleMode &&
    (backgroundPaused ||
      (localFirstEnabled
        ? localInbox.snapshot.historyId === null
        : !data?.sync));
  const mailSyncQuery = useMailSyncState(
    !sampleMode && mailSource === "gmail" ? gmailAccountEmail : null,
  );
  const mailSyncPending =
    !sampleMode &&
    mailSource === "gmail" &&
    Boolean(gmailAccountEmail) &&
    mailSyncQuery.isPending;
  const mailSyncState =
    mailSyncQuery.data &&
    gmailAccountEmail &&
    mailSyncQuery.data.accountEmail.toLowerCase() ===
      gmailAccountEmail.toLowerCase()
      ? mailSyncQuery.data
      : undefined;
  const [failedWritesHidden, setFailedWritesHidden] = useState(false);
  const resolveFailedWrites = useActionMutation("resolve-failed-mail-writes");
  const resolveFailedMailWrites = (mode: "retry" | "dismiss") => {
    if (!gmailAccountEmail) return;
    setFailedWritesHidden(true);
    setGmailActionError("");
    resolveFailedWrites.mutate(
      { accountEmail: gmailAccountEmail, mode },
      {
        onError: () => {
          setFailedWritesHidden(false);
          setGmailActionError(t("mail.compose.gmailActionError"));
        },
        onSettled: () =>
          void mailSyncQuery.refetch().finally(() => {
            setFailedWritesHidden(false);
          }),
      },
    );
  };
  const syncStatus = useMailSyncMessage({
    // Foreground-only is the normal hosted mode: reads still work, so only a
    // full pause (reads refused) is worth a status line.
    backgroundPaused: localFirstEnabled
      ? localInbox.snapshot.providerPaused === true
      : backgroundPaused,
    online,
    scan: searchOpen
      ? null
      : mailSyncScanForDisplay({
          scan: localInbox.snapshot.scan ?? null,
          itemCount: data?.items.length ?? 0,
          sampleMode,
          filling: backgroundPaused && (data?.items.length ?? 0) < 10,
          settled: localFirstEnabled && localInbox.visibleListSettled,
        }),
    firstSync:
      !sampleMode && localFirstEnabled && localInbox.isLoading && !searchOpen,
    outboxEntries: mailOutbox.pendingEntries,
    serverPendingWrites: mailSyncState?.pendingWrites ?? 0,
  });
  useLayoutEffect(() => {
    if (!localInbox.store || !mailOutbox.isLoaded) return;
    void localInbox.store
      .replaceModifiers(
        localModifiersFromOutbox(
          mailOutbox.pendingEntries.filter((entry) =>
            localInbox.store!.acceptsOutboxOverlay(entry),
          ),
        ),
        mailOutbox.rolledBackMutationIds,
      )
      .catch((error) => {
        if (error instanceof MailCacheClosedError) return;
        console.warn("[mail-local-store] replaceModifiers failed", error);
        setGmailActionError(
          actionErrorMessage(error) ?? t("mail.compose.localActionError"),
        );
      });
  }, [
    localInbox.store,
    mailOutbox.isLoaded,
    mailOutbox.pendingEntries,
    mailOutbox.rolledBackMutationIds,
    t,
  ]);
  const {
    gmailThreadQuery,
    sampleThreadQuery,
    readyGmailDetail,
    readySampleDetail,
    threadMessages: queriedThreadMessages,
    gmailBodyLoadState,
  } = useWorkspaceThreadQueries({
    threadId,
    gmailAccountEmail,
    snapshot: localInbox.snapshot,
    destination,
    selectedItem,
    mailSelectionSync,
    selectedMailThreadId,
    mailSource,
    gmailConnected,
    viewerQueryKeyScope,
    threadPresentation,
    mailSelectionSyncStatus,
    selectedThreadMetadataLoadState: openedThreadMetadata,
  });
  const optimisticSend = useOptimisticSend({
    scope: recoveryIdentity,
    threadId,
    messages: queriedThreadMessages,
  });
  const threadMessages = optimisticSend.messages;
  useEffect(() => {
    setThreadDetailHasDraft(
      Boolean(
        threadId &&
        queriedThreadMessages?.some((message) =>
          message.labelIds?.includes("DRAFT"),
        ),
      ),
    );
  }, [queriedThreadMessages, threadId]);
  useWorkspaceThreadFocus({
    showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
    threadId,
    selectedThreadId: selectedItem?.threadId,
    threadMessages,
    setFocusedThreadMessage,
  });
  useNeighbourBodyPrefetch(
    localInbox.store,
    filteredItems,
    threadId ?? selectedId,
    Boolean(threadId),
  );
  useWorkspaceBodyCache({
    queryFetching: gmailThreadQuery.isFetching,
    detailData: isInboxThreadDetail(gmailThreadQuery.data)
      ? gmailThreadQuery.data
      : undefined,
    threadId,
    store: localInbox.store,
    setGmailActionError,
    t,
  });
  const {
    calendarSurface,
    calendarWeekSurface: rawCalendarWeekSurface,
    calendarNotice,
    calendarUndoEventId,
    clearCalendarNotice,
    createLocalCalendarEvent,
    undoCalendarCreate,
  } = useWorkspaceCalendar(
    destination,
    viewerQueryKeyScope,
    calendarDate,
    activePanel,
    calendarView,
    weekStartsOn,
    locale,
  );
  const [bookingEditorState, setBookingEditorState] = useState<{
    open: boolean;
    page: BookingPage | null;
  }>({ open: false, page: null });
  const {
    bookingPages,
    saveBookingPage,
    deleteBookingPage,
    markBookingPageUsed,
    createOneTimeLink,
  } = useBookingPages(
    (composeOpen ||
      bookingEditorState.open ||
      (destination === "calendar" && calendarView === "week")) &&
      isViewerQueryKeyScopeReady(viewerQueryKeyScope),
    viewerQueryKeyScope,
    composeOpen || destination === "calendar" || activePanel === "calendar",
  );
  const createBookingLink = useCallback(
    (slots: import("../../../shared/booking-pages").AvailabilitySlot[]) =>
      createOneTimeLink({ slots }),
    [createOneTimeLink],
  );
  useEffect(() => {
    const onOpen = () => setBookingEditorState({ open: true, page: null });
    window.addEventListener(OPEN_BOOKING_PAGE_EDITOR_EVENT, onOpen);
    return () =>
      window.removeEventListener(OPEN_BOOKING_PAGE_EDITOR_EVENT, onOpen);
  }, []);
  const copyBookingPageLink = useCallback(
    (page: BookingPage) => {
      void copyBookingLink(
        bookingPageAbsoluteUrl(page.id),
        t("mail.thread.copyFailed"),
        setComposeNotice,
      );
    },
    [setComposeNotice, t],
  );
  const calendarWeekSurface = {
    ...rawCalendarWeekSurface,
    bookingPages,
    onAddBookingPage: () => setBookingEditorState({ open: true, page: null }),
    onEditBookingPage: (page: BookingPage) =>
      setBookingEditorState({ open: true, page }),
    onCopyBookingPageLink: copyBookingPageLink,
    onDeleteBookingPage: (page: BookingPage) => {
      return deleteBookingPage(page.id);
    },
  };

  const { composeFocused, setFocusedComposerField } = useWorkspaceOverlaySync(
    commandOpen,
    composeOpen,
    localDraftId,
  );
  const gmailDraftMutation = useComposeDraftMutation();
  const gmailThreadMutation = useActionMutation("manage-gmail-thread", {
    skipActionQueryInvalidation: true,
  });
  useScheduledSends(
    gmailAccountEmail,
    !sampleMode && Boolean(gmailConnected && gmailCanWrite),
    {
      immediate: composeOpen,
      onFlushFailure: (error) =>
        setComposeNotice(
          actionErrorMessage(error) ?? t("mail.compose.scheduledSendFailed"),
        ),
    },
  );
  const folderPaneDockable = useFolderPaneDockable() && !floatingMailShell;
  const {
    collapsed: folderPaneCollapsed,
    setCollapsed: setFolderPaneCollapsed,
  } = usePersistentSidebarCollapsed({
    storageKey: FOLDER_PANE_COLLAPSED_STORAGE_KEY,
  });
  const folderPaneDocked = folderPaneDocksFor({
    dockable: folderPaneDockable,
    native,
    destination,
    threadId,
    composeOpen,
    askAiOpen,
    collapsed: folderPaneCollapsed,
  });
  const folderPaneListMode = folderPaneDocksFor({
    dockable: folderPaneDockable,
    native,
    destination,
    threadId,
    composeOpen,
    askAiOpen,
    collapsed: false,
  });
  const openFolderPane = useCallback(() => {
    if (!folderPaneListMode) {
      setLabelPaneOpen(true);
      return;
    }
    setFolderPaneCollapsed(false);
    requestAnimationFrame(() => focusDockedFolderPane());
  }, [folderPaneListMode, setFolderPaneCollapsed]);
  const toggleFolderPane = useCallback(() => {
    if (!folderPaneListMode) {
      setLabelPaneOpen((open) => !open);
      return;
    }
    if (folderPaneCollapsed) openFolderPane();
    else setFolderPaneCollapsed(true);
  }, [folderPaneListMode, folderPaneCollapsed, openFolderPane]);
  useEffect(() => {
    if (
      !shouldDockFolderPaneOverlay({
        labelPaneOpen,
        listMode: folderPaneListMode,
        dockableNow: folderPaneDockableNow(),
      })
    )
      return;
    setLabelPaneOpen(false);
    openFolderPane();
  }, [labelPaneOpen, folderPaneListMode, openFolderPane]);
  const previousFolderPaneDockable = useRef(folderPaneDockable);
  const previousFolderPaneDocked = useRef(folderPaneDocked);
  const folderPaneHadFocus = useRef(false);
  const folderPaneHandoffSuppressed = useRef(false);
  useEffect(() => {
    const wasDocked = previousFolderPaneDocked.current;
    previousFolderPaneDocked.current = folderPaneDocked;
    const handoff = advanceFolderPaneHandoff({
      settingsOpen: activePanel === "settings",
      suppressed: folderPaneHandoffSuppressed.current,
      keepsOpen: folderPaneKeepsOpenOnNarrow({
        wasDocked,
        docked: folderPaneDocked,
        dockable: folderPaneDockable,
        collapsed: folderPaneCollapsed,
        panelOpen: activePanel === "settings",
        phone: phoneViewport,
      }),
    });
    folderPaneHandoffSuppressed.current = handoff.suppressed;
    if (handoff.open) setLabelPaneOpen(true);
  }, [
    activePanel,
    folderPaneDockable,
    folderPaneDocked,
    folderPaneCollapsed,
    phoneViewport,
  ]);
  useEffect(() => {
    if (!folderPaneDocked) return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(".mail-label-pane-docked"))
        folderPaneHadFocus.current = true;
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [folderPaneDocked]);
  useEffect(() => {
    const becameDockable =
      !previousFolderPaneDockable.current && folderPaneDockable;
    previousFolderPaneDockable.current = folderPaneDockable;
    if (!becameDockable || !folderPaneDocked) return;
    if (!folderPaneHadFocus.current) return;
    folderPaneHadFocus.current = false;
    const frame = requestAnimationFrame(() => focusDockedFolderPane());
    return () => cancelAnimationFrame(frame);
  }, [folderPaneDockable, folderPaneDocked]);
  const gmailLabelsQuery = useActionQuery(
    "list-gmail-labels",
    { accountEmail: gmailAccountEmail ?? "" },
    {
      enabled:
        ((Boolean(threadId) && mailSource === "gmail") ||
          (Boolean(labelDialogThread) && mailSource === "gmail") ||
          (mailSource === "gmail" && !sampleMode) ||
          ((native ||
            labelPaneOpen ||
            folderPaneDocked ||
            Boolean(folderLabelId)) &&
            !sampleMode)) &&
        Boolean(readableAccount),
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  const { rememberLabels } = localInbox;
  const draftLabelCatalog = useMemo(
    () =>
      (gmailLabelsQuery.data?.labels ?? localInbox.cachedLabels)?.map(
        toLabelCatalogEntry,
      ),
    [gmailLabelsQuery.data?.labels, localInbox.cachedLabels],
  );
  useEffect(() => {
    const labels = gmailLabelsQuery.data?.labels;
    if (gmailAccountEmail && labels?.length)
      rememberLabels(gmailAccountEmail, labels);
  }, [gmailAccountEmail, gmailLabelsQuery.data?.labels, rememberLabels]);
  useEffect(() => {
    const store = localInbox.store;
    const configuration = splitConfigQuery.data;
    if (!store || !configuration) return;
    const labelsPayload = gmailLabelsQuery.data;
    const normalizedGmailAccount =
      gmailAccountEmail?.trim().toLowerCase() ?? "";
    const sameAccount =
      Boolean(normalizedGmailAccount) &&
      normalizedGmailAccount ===
        configuration.accountEmail.trim().toLowerCase();
    const freshProviderLabels =
      sameAccount &&
      labelsPayload &&
      !("stale" in labelsPayload) &&
      Array.isArray(labelsPayload.labels) &&
      labelsPayload.labels.length > 0
        ? labelsPayload.labels
        : null;
    let mergedConfiguration = configuration;
    if (freshProviderLabels) {
      const existingAutoLabels = configuration.autoLabels ?? [];
      const discoveredAutoLabels = discoverBracketedAutoLabelMappings(
        freshProviderLabels,
        existingAutoLabels.map((entry) => ({
          id: entry.id,
          name: entry.id,
          providerId: entry.providerId,
        })),
      );
      const mergedAutoLabels = discoveredAutoLabels.map((entry) => ({
        id: entry.id,
        providerId: entry.providerId,
      }));
      const internalAutoLabelIds = new Set(
        mergedAutoLabels.flatMap((entry) =>
          entry.providerId ? [entry.providerId] : [],
        ),
      );
      const existingById = new Map(
        configuration.labels.map((label) => [label.id, label]),
      );
      const mergedLabels: MailSplitConfiguration["labels"] = [];
      const seenIds = new Set<string>();
      for (const label of freshProviderLabels) {
        seenIds.add(label.id);
        const existing = existingById.get(label.id);
        const hidden =
          existing?.hidden === true ||
          internalAutoLabelIds.has(label.id) ||
          /^\[[^\]]+\]\/AI\//i.test(label.name);
        mergedLabels.push({
          id: label.id,
          name: label.name,
          ...(label.type ? { type: label.type } : {}),
          ...(label.color ? { color: label.color } : {}),
          ...(label.identity ? { identity: label.identity } : {}),
          hidden,
        });
      }
      for (const label of configuration.labels) {
        if (seenIds.has(label.id)) continue;
        mergedLabels.push({
          ...label,
          ...(internalAutoLabelIds.has(label.id) ? { hidden: true } : {}),
        });
      }
      mergedConfiguration = {
        ...configuration,
        labels: mergedLabels,
        autoLabels: mergedAutoLabels,
        canUseAutoLabels:
          Boolean(configuration.canUseAutoLabels) ||
          mergedAutoLabels.length > 0,
      };
    }
    const current = store.getSnapshot().configuration;
    const sameRevision =
      current.settings.revision === mergedConfiguration.settings.revision;
    const sameLabels =
      current.labels.length === mergedConfiguration.labels.length &&
      current.labels.every((label, index) => {
        const nextLabel = mergedConfiguration.labels[index];
        return (
          nextLabel !== undefined &&
          label.id === nextLabel.id &&
          label.name === nextLabel.name &&
          label.hidden === nextLabel.hidden &&
          label.identity === nextLabel.identity
        );
      });
    const currentAutoLabels = current.autoLabels ?? [];
    const nextAutoLabels = mergedConfiguration.autoLabels ?? [];
    const sameAutoLabels =
      Boolean(current.canUseAutoLabels) ===
        Boolean(mergedConfiguration.canUseAutoLabels) &&
      currentAutoLabels.length === nextAutoLabels.length &&
      currentAutoLabels.every((entry, index) => {
        const nextEntry = nextAutoLabels[index];
        return (
          nextEntry !== undefined &&
          entry.id === nextEntry.id &&
          entry.providerId === nextEntry.providerId
        );
      });
    if (sameRevision && sameLabels && sameAutoLabels) return;
    void store.setConfiguration(mergedConfiguration).catch((error: unknown) => {
      if (store.getSnapshot().status === "closed") return;
      console.warn("[mail-local-store] configuration update failed", error);
    });
  }, [
    splitConfigQuery.data,
    gmailLabelsQuery.data,
    gmailAccountEmail,
    localInbox.store,
  ]);
  useWorkspaceLabelFolder({
    folderLabelId,
    folderId,
    sampleMode,
    labelsData: gmailLabelsQuery.data,
    setSelectedFolderQuery,
    updateParams,
  });
  const sampleTriageMutation = useActionMutation("update-sample-triage", {
    errorNotification: "caller",
    onSuccess: (_result, variables) => {
      if (variables.isArchived && variables.threadId === threadId) {
        updateParams({ selected: null, thread: null });
      }
    },
  });

  const rowPendingStatus = useMemo(
    () =>
      inboxRowPendingStatuses(
        mailOutbox.pendingEntries,
        sampleTriageMutation.isPending && sampleTriageMutation.variables
          ? {
              threadId: sampleTriageMutation.variables.threadId,
              archiving: sampleTriageMutation.variables.isArchived === true,
            }
          : null,
      ),
    [
      mailOutbox.pendingEntries,
      sampleTriageMutation.isPending,
      sampleTriageMutation.variables,
    ],
  );

  const sampleTriageMutationRef = useRef(sampleTriageMutation);
  sampleTriageMutationRef.current = sampleTriageMutation;
  const composeNoticeRef = useRef(composeNotice);
  composeNoticeRef.current = composeNotice;
  const queuedOfflineNotice = t("mail.compose.queuedOffline");
  const queuedOfflineFailedNotice = t("mail.compose.queuedOfflineFailed");
  useSampleTriageQueueFlush({
    online,
    send: (entry) => sampleTriageMutationRef.current.mutateAsync(entry),
    onQueueUnavailable: () =>
      setComposeNotice(t("mail.compose.localActionError")),
    onSyncFailed: () => setComposeNotice(queuedOfflineFailedNotice),
    onSyncSucceeded: () => {
      const notice = composeNoticeRef.current;
      if (
        notice === queuedOfflineNotice ||
        notice === queuedOfflineFailedNotice
      )
        setComposeNotice("");
    },
  });

  const reportGmailActionError = useCallback(
    (error: unknown) => {
      console.warn("[mail-2] Gmail action failed", error);
      const message =
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
      setGmailActionError(message);
      return message;
    },
    [t],
  );
  const clearGmailActionError = useCallback((message: string) => {
    setGmailActionError((current) => (current === message ? "" : current));
  }, []);

  const moveAutoAdvance = useMailAutoAdvance(readableAccount);
  const {
    moveToFolder,
    moveToLabel,
    removeLabel,
    performBulkAction: applyBulkAction,
    unsubscribeBulkAction,
    openBulkLabels,
    changeBulkLabel,
    bulkLabelItems,
    setBulkLabelItems,
    canUndoBulkAction,
    undoBulkAction,
  } = useWorkspaceBulkActions({
    activeMailAccountRef,
    bulkTriagePendingRef,
    bulkOutboxMutationIds,
    undoMutationRecords,
    undoOwner,
    undoScope,
    selectRestoredThread,
    usingLocalInbox,
    mailOutbox,
    gmailThreadMutation,
    reportGmailActionError,
    setComposeNotice: setComposeNoticeState,
    canEditMail,
    mailSource,
    gmailAccountEmail,
    filteredItems,
    selectedForAction,
    setSelectedForAction,
    setGmailActionError,
    setLabelDialogThread,
    setArchiveUndo,
    setArchiveUndoError,
    queryClient,
    folderId,
    searchOpen,
    queryText: effectiveQueryText,
    sampleTriageMutation,
    t,
    threadId,
    updateParams,
    autoAdvance: moveAutoAdvance,
    labels: gmailLabelsQuery.data?.labels,
  });
  const reportAutoArchiveMistake = useAutoArchiveFeedback({
    folderId,
    accountEmail: gmailAccountEmail,
    onError: reportGmailActionError,
  });
  const performBulkAction = useCallback<typeof applyBulkAction>(
    (key, restore, items, unsubscribeBulk) => {
      applyBulkAction(key, restore, items, unsubscribeBulk);
      if (key !== "e" || !restore) return;
      reportAutoArchiveMistake(
        (
          items ??
          filteredItems.filter((item) =>
            selectedForAction.selectedThreadIds.has(item.threadId),
          )
        ).map((item) => item.threadId),
      );
    },
    [
      applyBulkAction,
      filteredItems,
      reportAutoArchiveMistake,
      selectedForAction,
    ],
  );

  useWorkspaceOpenRead({
    destination,
    preserveUnread:
      Boolean(customViewDraftThread) ||
      searchParams.get("preserveUnread") === threadId,
    threadId,
    selectedItem,
    threadMessages,
    mailSource,
    readyGmailDetail: isInboxThreadDetail(readyGmailDetail)
      ? readyGmailDetail
      : undefined,
    labelsData: gmailLabelsQuery.data,
    threadPresentation,
    readySampleDetail,
    sampleTriageMutation,
    mailOutbox,
    reportGmailActionError,
    clearGmailActionError,
    gmailEditable,
  });

  const {
    setPanel,
    toggleSettingsPanel,
    setDestination,
    navigateFromRail,
    cycleFooterCalendar,
  } = useWorkspacePanelNavigation({
    activePanel,
    returnPanel,
    destination,
    calendarDate,
    calendarView,
    updateParams,
    blocked:
      composeOpen ||
      commandOpen ||
      searchOpen ||
      labelPaneOpen ||
      Boolean(labelDialogThread) ||
      goMenuOpen ||
      keyboardHelpOpen ||
      snippetMetricsOpen,
  });

  useAppSwitchShortcut({
    blocked:
      commandOpen ||
      composeOpen ||
      searchOpen ||
      labelPaneOpen ||
      Boolean(labelDialogThread) ||
      goMenuOpen ||
      keyboardHelpOpen ||
      snippetMetricsOpen ||
      activePanel === "settings",
    destination,
    onSwitch: navigateFromRail,
  });

  // Filled once preserveComposerBeforeNavigation exists further down; the item
  // navigation hook has to run first because list shortcuts below depend on it.
  const preserveComposerRef = useRef<((navigate: () => void) => void) | null>(
    null,
  );
  const draftOpenInThread = Boolean(openedDraftId && threadId);
  const leaveThreadWithComposer = useMemo(
    () =>
      composerLeavesWithThread({ composeOpen, composeMode, draftOpenInThread })
        ? (navigate: (closeComposer: Record<string, null>) => void) => {
            const close = () =>
              navigate({ compose: null, draftId: null, selectedDraft: null });
            const preserve = preserveComposerRef.current;
            if (preserve) preserve(close);
            else close();
          }
        : undefined,
    [composeOpen, composeMode, draftOpenInThread],
  );

  const {
    openItem,
    moveSelection,
    highlightItem,
    getKeyboardHighlightedThreadId,
    keyboardHighlightedThreadId,
  } = useWorkspaceItemNavigation({
    searchOpen,
    queryText: effectiveQueryText,
    recordSearch: searchHistory.record,
    updateParams,
    filteredItems,
    selectedId: resolveInboxNavigationCursor({
      selectedId,
      initialCursorId: initialCursor?.threadId ?? null,
      unseededCursorId,
    }),
    threadId,
    focusInboxItem,
    setListKeyboardFocused,
    viewKey: JSON.stringify([
      searchParams.get("cv"),
      cursorAccount,
      splitId,
      folderId,
      effectiveQueryText,
      listFilters,
    ]),
    leaveThread: leaveThreadWithComposer,
    onOpenThread: (targetThreadId) => {
      localInbox.store?.pauseBackgroundForPaint(
        OPEN_CONVERSATION_BACKGROUND_PAUSE_MS,
      );
      void syncMailSelectionState(targetThreadId, targetThreadId);
    },
  });

  const { connectGmail, reconnectGmail } = useWorkspaceGmailOAuth({
    pathname: location.pathname,
    search: location.search,
    reconnectAccountEmail,
    beforeLeave: useCallback(
      (leave: () => void) =>
        preserveComposerRef.current
          ? preserveComposerRef.current(leave)
          : leave(),
      [],
    ),
  });

  const changeGmailAccount = useCallback(
    (email: string) => {
      // A sign-out in flight owns the session; do not switch the account under it.
      if (signOutBusy()) return;
      if (
        changingAccountRef.current ||
        email.toLowerCase() === recoveryAccountEmail?.toLowerCase()
      )
        return;
      if (sendingGmailRef.current || savingGmailDraftRef.current) {
        setComposeNotice(t("mail.compose.saving"));
        return;
      }
      changingAccountRef.current = true;
      setIsChangingAccount(true);
      const identity = recoveryIdentity;
      void (async () => {
        if (
          composeOpen &&
          (!openedDraftId || hydratedDraftIdRef.current === openedDraftId)
        ) {
          if (localDraftId) {
            await recovery.persistNow(composeDraft, recoveryDetails);
            await composeStore.save(
              `provider-recovery:${localDraftId}`,
              composeDraft,
              recoveryDetails,
            );
          } else {
            await recovery.suspend(composeDraft, recoveryDetails);
          }
        }
        // Re-check exit ownership immediately before route publication: a
        // sign-out that started during the awaited persistence owns the
        // session, so keep the draft and refuse the transition.
        publishAccountSwitch({
          identityStillOwner: recoveryIdentityRef.current === identity,
          isSignOutBusy: signOutBusy,
          publish: () => {
            setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
            setQueryText("");
            resetProviderSearch();
            setSearchSuggestionsOpen(false);
            setSearchSuggestionSelected(false);
            setSelectedFolderQuery(null);
            setSelectedDraftIds(new Set());
            let preservedSplitId: string | null = folderId
              ? null
              : activeSplitId;
            if (!preservedSplitId && typeof window !== "undefined") {
              try {
                preservedSplitId = readSelectedMailSplit(window.localStorage);
              } catch (error) {
                console.warn("Mail selected tab could not be read", error);
              }
            }
            updateParams(
              accountSwitchParams(
                email,
                searchParams.get("panel"),
                preservedSplitId,
              ),
            );
          },
        });
      })()
        .catch(() => {
          if (recoveryIdentityRef.current === identity)
            setComposeNotice(t("mail.compose.saveDraftError"));
        })
        .finally(() => {
          changingAccountRef.current = false;
          setIsChangingAccount(false);
        });
    },
    [
      activeSplitId,
      composeDraft,
      composeOpen,
      composeStore.save,
      folderId,
      localDraftId,
      openedDraftId,
      recovery.persistNow,
      recovery.suspend,
      recoveryAccountEmail,
      recoveryDetails,
      recoveryIdentity,
      resetProviderSearch,
      searchParams,
      setSelectedDraftIds,
      t,
      updateParams,
    ],
  );

  const {
    openCompose: rawOpenCompose,
    openReply: openBlankReply,
    insertDraftSuggestion,
    openForward,
  } = useWorkspaceComposeNavigation({
    beginRecovery: recovery.begin,
    pendingSend: composerBusySending,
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
    dataSource: mailSource,
    gmailAccountEmail,
    store: localInbox.store,
    selectedItem,
    threadPresentationTitle: threadPresentation?.title,
    showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
  });
  // second one (_focusExistingDraft).
  const openReply: typeof openBlankReply = useCallback(
    (messageId, options) => {
      const known = threadDraftRef.current;
      if (!composeOpen && known && known.threadId === threadId) {
        openThreadDraft(known.draftId);
        return;
      }
      openBlankReply(messageId, options);
    },
    [composeOpen, openBlankReply, openThreadDraft, threadId],
  );

  const inlineReplyThread =
    searchParams.get("inline") === "1" ? threadId : null;
  const inlineReplyOpenedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!inlineReplyThread) {
      inlineReplyOpenedRef.current = null;
      return;
    }
    if (composeOpen) {
      inlineReplyOpenedRef.current = inlineReplyThread;
      return;
    }
    if (
      inlineReplyOpenedRef.current === inlineReplyThread ||
      !canEditMail ||
      !threadMessages?.length ||
      openedDraftId ||
      pendingSend ||
      isSendingGmail
    )
      return;
    inlineReplyOpenedRef.current = inlineReplyThread;
    setAutoFocusInlineBody(false);
    openReply();
  }, [
    inlineReplyThread,
    composeOpen,
    canEditMail,
    threadMessages,
    openedDraftId,
    pendingSend,
    isSendingGmail,
    setAutoFocusInlineBody,
    openReply,
  ]);

  const queueThreadReply = usePendingThreadReply({
    scope: recoveryIdentity,
    composeOpen,
    threadId,
    threadMessages,
    focusedThreadMessage,
    showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
    dataSource: mailSource,
    accountEmail: gmailAccountEmail,
    openForward,
    openReply,
  });
  const startListReply = useCallback(
    (item: InboxThreadItem, kind: MailListReplyShortcut) => {
      queueThreadReply({
        threadId: item.threadId,
        kind,
        scope: recoveryIdentity,
      });
      openItem(item, true);
    },
    [openItem, queueThreadReply, recoveryIdentity],
  );
  // List-scope "i": open the highlighted conversation with its summary running
  // request once it mounts.
  const startListSummary = useCallback(
    (item: InboxThreadItem) => {
      requestThreadSummary(item.threadId);
      openItem(item, true);
    },
    [openItem],
  );
  const openCompose: typeof rawOpenCompose = (...args) => {
    if (
      !sampleMode &&
      !recoveryAccountEmail &&
      composeCloseGateRef.current.afterClose(() => rawOpenCompose(...args))
    )
      return;
    rawOpenCompose(...args);
  };
  const pasteToDraft = useCallback(
    (draft: PastedDraft) =>
      openCompose(draft.to, false, false, {
        subject: draft.subject,
        body: draft.body,
        cc: draft.cc,
      }),
    [openCompose],
  );
  usePasteToDraft(composeOpen ? null : pasteToDraft);
  const openNewPrefilled = useCallback(
    (seed: {
      to: string[];
      cc: string[];
      bcc?: string[] | undefined;
      subject: string;
      from?: string | undefined;
    }) => {
      rawOpenCompose(seed.to.join(", "), false, false, {
        subject: seed.subject,
      });
      setComposeCc(seed.cc);
      setComposeBcc(seed.bcc ?? []);
      setComposeFrom(seed.from ?? null);
    },
    [rawOpenCompose],
  );
  const agentWrite = useAgentComposeWrite({
    accountEmail: gmailAccountEmail,
    threadId: composeState.composeMode === "new" ? null : threadId,
    composeOpen,
    mode: composeState.composeMode,
    draftId: composeState.localDraftId,
    draft: composeDraft,
    cc: composeCc,
    bcc: composeBcc,
    attachmentCount: composeState.composeAttachments.length,
    pendingRecipients: composeState.pendingRecipients,
    signature: automaticSignature,
    autoBccAddresses,
  });
  useMailComposeNavigationRequest({
    composeOpen,
    threadId,
    threadMessages,
    focusedThreadMessage,
    dataSource: mailSource,
    gmailAccountEmail,
    showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
    recoveryIdentity,
    openForward,
    openReply,
    openNew: openNewPrefilled,
    setComposeDraft,
    setComposeCc,
    setComposeBcc,
    setComposeFrom,
    setComposeReplyAll,
    getIdentityAliases: () => localInbox.store?.getIdentityAliases(),
    agentWrite,
  });

  const [latestLeaveWhenIdle] = useState(createLatestLeaveWhenIdle);
  // Sending closes the editor before the router drops the compose parameter.
  const composeClosedForSend =
    composeRecovery.sendClosedLocationKey === composeRecovery.locationKey;
  const composeOwnsNavigation = composeOpen && !composeClosedForSend;
  const preserveComposerBeforeNavigation = useCallback(
    (navigate: () => void) => {
      if (!composeOwnsNavigation) {
        navigate();
        return;
      }
      if (pendingSend || changingAccountRef.current) return;
      if (sendingGmailRef.current || savingGmailDraftRef.current) {
        // A draft that was just opened autosaves; a Back click in that window
        // waits for the write instead of being dropped. If the reader has
        // moved to another thread meanwhile, the late leave must not pull
        // them back to the list.
        const leavingThreadId = currentThreadIdRef.current;
        void latestLeaveWhenIdle(
          () => sendingGmailRef.current || savingGmailDraftRef.current,
          () => {
            if (currentThreadIdRef.current !== leavingThreadId) return;
            preserveComposerRef.current?.(navigate);
          },
        ).then((outcome) => {
          if (outcome === "timed-out")
            setComposeNotice(t("mail.compose.saving"));
        });
        return;
      }
      changingAccountRef.current = true;
      setIsChangingAccount(true);
      const identity = recoveryIdentity;
      void (async () => {
        if (!openedDraftId || hydratedDraftIdRef.current === openedDraftId) {
          if (localDraftId) {
            await recovery.persistNow(composeDraft, recoveryDetails);
            await composeStore.save(
              `provider-recovery:${localDraftId}`,
              composeDraft,
              recoveryDetails,
            );
          } else {
            await recovery.suspend(composeDraft, recoveryDetails);
          }
        }
        if (recoveryIdentityRef.current === identity) navigate();
      })()
        .catch(() => {
          if (recoveryIdentityRef.current === identity)
            setComposeNotice(t("mail.compose.saveDraftError"));
        })
        .finally(() => {
          changingAccountRef.current = false;
          setIsChangingAccount(false);
        });
    },
    [
      composeOwnsNavigation,
      pendingSend,
      recoveryIdentity,
      openedDraftId,
      localDraftId,
      recovery.persistNow,
      recovery.suspend,
      composeDraft,
      recoveryDetails,
      composeStore.save,
      t,
    ],
  );

  preserveComposerRef.current = preserveComposerBeforeNavigation;

  const {
    goToDrafts: navigateToDrafts,
    goToInbox: navigateToInbox,
    goToSplit: navigateToSplit,
    selectGmailFolder: navigateToGmailFolder,
  } = useWorkspaceFolderNavigation({
    setQueryText,
    resetProviderSearch,
    setSearchSuggestionsOpen,
    setSearchSuggestionSelected,
    setSelectedFolderQuery,
    setSelectedDraftIds,
    setSelectedForAction,
    setListKeyboardFocused,
    setLabelPaneOpen,
    updateParams,
  });

  const goToDrafts = useCallback(
    () => preserveComposerBeforeNavigation(navigateToDrafts),
    [preserveComposerBeforeNavigation, navigateToDrafts],
  );
  const goToInbox = useCallback(
    () => preserveComposerBeforeNavigation(navigateToInbox),
    [preserveComposerBeforeNavigation, navigateToInbox],
  );
  const selectGmailFolder = useCallback(
    (folder: string, query: string) =>
      preserveComposerBeforeNavigation(() =>
        navigateToGmailFolder(folder, query),
      ),
    [preserveComposerBeforeNavigation, navigateToGmailFolder],
  );

  const goToFolder = useCallback(
    (folder: string) =>
      selectGmailFolder(folder, GMAIL_FOLDER_SEARCH[folder] ?? ""),
    [selectGmailFolder],
  );

  const goToSplit = useCallback(
    (splitId: string) =>
      preserveComposerBeforeNavigation(() => navigateToSplit(splitId)),
    [preserveComposerBeforeNavigation, navigateToSplit],
  );
  const knownCustomSplits = useRef<{
    account: string;
    revision: number;
    ids: Set<string>;
  } | null>(null);
  const configuredSplits = localInbox.snapshot.configuration.settings.splits;
  const configuredRevision =
    localInbox.snapshot.configuration.settings.revision;
  const splitSwitchAccount =
    selectedAccountEmail || connectionAccountEmail || "";
  useEffect(() => {
    if (!localFirstEnabled || !splitSwitchAccount) return;
    const current = new Set(
      configuredSplits
        .filter((split) => split.type === "custom" && !split.isDisabled)
        .map((split) => split.externalId),
    );
    const known = knownCustomSplits.current;
    knownCustomSplits.current = {
      account: splitSwitchAccount,
      revision: configuredRevision,
      ids: current,
    };
    if (
      !known ||
      known.account !== splitSwitchAccount ||
      known.revision === 0 ||
      configuredRevision <= known.revision
    )
      return;
    const added = [...current].filter((id) => !known.ids.has(id));
    if (added.length === 1) goToSplit(added[0]!);
  }, [
    configuredRevision,
    configuredSplits,
    goToSplit,
    localFirstEnabled,
    splitSwitchAccount,
  ]);
  const goToAccountHome = useCallback(() => {
    if (signOutBusy()) return;
    const home = localInbox.snapshot.configuration.settings.unifiedInbox
      ? "inbox"
      : "important";
    preserveComposerBeforeNavigation(() => {
      if (!signOutBusy()) navigateToSplit(home);
    });
  }, [
    preserveComposerBeforeNavigation,
    navigateToSplit,
    localInbox.snapshot.configuration.settings.unifiedInbox,
  ]);
  const jumpToListTop = useCallback(() => {
    const first = filteredItems[0];
    if (!first || destination !== "mail" || threadId || composeOpen)
      return false;
    if (draftsFolderOpen) return false;
    setListKeyboardFocused(true);
    updateParams({ selected: first.threadId }, true);
    focusInboxItem(first.threadId);
    return true;
  }, [
    filteredItems,
    destination,
    threadId,
    composeOpen,
    draftsFolderOpen,
    focusInboxItem,
    updateParams,
  ]);
  const openImportantSplit = useCallback(() => {
    // Going home from Important itself returns to the top row.
    const alreadyHome = shouldJumpToTopOnGoHome({
      destination,
      folderId,
      searchOpen,
      threadId,
      composeOpen,
      draftsFolderOpen,
      activeSplitId,
      home: "important",
    });
    goToSplit("important");
    if (alreadyHome) jumpToListTop();
  }, [
    goToSplit,
    jumpToListTop,
    destination,
    folderId,
    searchOpen,
    threadId,
    composeOpen,
    draftsFolderOpen,
    activeSplitId,
  ]);
  const openOtherSplit = useCallback(() => goToSplit("other"), [goToSplit]);

  const openGoToPalette = useCallback(() => {
    commandStartsUnhighlightedRef.current = false;
    setCommandThread(null);
    setCommandQuery("go to ");
    setCommandOpen(true);
  }, []);

  const [goMenuDrawerOpen, setGoMenuDrawerOpen] = useState(false);
  const handleGoMenuChange = useCallback(
    (visible: boolean) => {
      if (
        visible &&
        experience?.profile === "reference" &&
        floatingMailShell &&
        !draftsFolderOpen
      ) {
        setGoMenuDrawerOpen(true);
        setLabelPaneOpen(true);
        return;
      }
      setGoMenuOpen(visible);
    },
    [experience?.profile, floatingMailShell, draftsFolderOpen],
  );
  useEffect(() => {
    if (!labelPaneOpen) setGoMenuDrawerOpen(false);
  }, [labelPaneOpen]);

  useGoToShortcut({
    openGoToPalette,
    immediateMenu: experience?.profile === "reference" && floatingMailShell,
    onGoMenuChange: handleGoMenuChange,
    allowInLabelPane: goMenuDrawerOpen,
    blocked: commandOpen || (labelPaneOpen && !goMenuDrawerOpen),
    listAllowed: !composeOpen,
    threadOpen: Boolean(threadId),
    openList: () => {
      setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      leaveThreadToList({
        leaveThread: leaveThreadWithComposer,
        updateParams,
        threadId,
      });
    },
    openDrafts: goToDrafts,
    openFolder: goToFolder,
    openImportantSplit,
    openOtherSplit,
    onJumpToTop: jumpToListTop,
  });

  const openKnowledgeBase = useCallback(() => {
    selectGmailFolder("knowledge-base", "");
  }, [selectGmailFolder]);
  const addKnowledge = useCallback(
    (kind: "file" | "link" | "text") => {
      preserveComposerBeforeNavigation(() =>
        navigateToGmailFolder("knowledge-base", "", { knowledgeEntry: kind }),
      );
    },
    [preserveComposerBeforeNavigation, navigateToGmailFolder],
  );

  const openSnippetPicker = useCallback(() => {
    commandStartsUnhighlightedRef.current = false;
    setCommandThread(null);
    setCommandQuery("Insert snippet");
    setCommandOpen(true);
  }, []);

  const onInsertSnippet = useCallback(
    (snippet: LocalMailSnippet) => {
      setSnippetToInsert(snippet);
      if (!composeOpen) openCompose();
    },
    [composeOpen, openCompose],
  );

  const clearInsertedSnippet = useCallback((snippetId: string) => {
    setSnippetToInsert((current) =>
      current?.id === snippetId ? null : current,
    );
  }, []);
  const reminderSettings = useMailSettings();
  useAutoReminder({
    enabled: reminderSettings.reminderAutoEnabled,
    composeOpen,
    sessionKey: `${composeMode}:${threadId ?? ""}`,
    to: composeDraft.to,
    cc: composeCc,
    bcc: composeBcc,
    senderEmail: gmailAccountEmail ?? "",
    reminder: composeReminder,
    setReminder: setComposeReminder,
    defaults: {
      days: reminderSettings.reminderDays,
      time: reminderSettings.reminderTime,
      weekdaysOnly: reminderSettings.reminderWeekdaysOnly,
      replyRule: reminderSettings.reminderReplyRule,
    },
    locale,
  });

  const undoDiscardedDraftBatch = useCallback(() => {
    if (!discardedDraftBatch.length) return;
    setComposeNotice("");
    void (async () => {
      const canRetry = await restoreDiscardedDraftBatch(
        (item) =>
          gmailDraftMutation.mutateAsync(
            discardedDraftRestoreInput(item.detail, item.accountEmail),
          ),
        reportGmailActionError,
      );
      if (canRetry === undefined) return;
      if (canRetry) setComposeNotice(t("mail.compose.saveDraftError"));
      void invalidateForegroundActionQueries(
        queryClient,
        { queryKey: ["action", "list-gmail-drafts"] },
        true,
        { cancelRefetch: false },
      );
    })();
  }, [
    discardedDraftBatch,
    restoreDiscardedDraftBatch,
    gmailDraftMutation,
    queryClient,
    reportGmailActionError,
    t,
  ]);

  const {
    updateThreadTriage: applyThreadTriage,
    changeGmailLabel,
    leaveOpenThread,
  } = useWorkspaceTriage({
    needsReconnect: accountStatus !== "connected",
    triageScope: undoScope,
    undoMutationRecords,
    undoOwner,
    localFirstEnabled,
    mailOutbox,
    sampleTriageMutation,
    data,
    filteredItems,
    mailSource,
    gmailAccountEmail,
    gmailThreadMutation,
    reportGmailActionError,
    queryClient,
    queryKeyScope: [...viewerQueryKeyScope, destination],
    selectedItem,
    t,
    threadId,
    updateParams,
    setArchiveUndo,
    setArchiveUndoError,
    setGmailActionError,
    setComposeNotice: setComposeNoticeState,
    labelDialogThread,
    setLabelDialogThread,
    onReminderOutcome,
  });
  const updateThreadTriage = useCallback<typeof applyThreadTriage>(
    (patch, triagedId, isUndo, ...rest) => {
      const target = triagedId ?? selectedItem?.threadId;
      if (patch.isArchived === false && !isUndo && target)
        reportAutoArchiveMistake([target]);
      return applyThreadTriage(patch, triagedId, isUndo, ...rest);
    },
    [applyThreadTriage, reportAutoArchiveMistake, selectedItem?.threadId],
  );

  useEffect(() => {
    const pendingThreadId = pendingOpenStarRef.current;
    if (!pendingThreadId) return;
    if (threadId !== pendingThreadId) {
      pendingOpenStarRef.current = null;
      return;
    }
    if (selectedItem?.threadId === pendingThreadId) {
      pendingOpenStarRef.current = null;
      void updateThreadTriage(
        { isStarred: !selectedItem.isStarred },
        pendingThreadId,
      );
    } else if (openedThreadMetadata.error) {
      pendingOpenStarRef.current = null;
      setGmailActionError(t("mail.compose.gmailActionError"));
    }
  }, [
    threadId,
    selectedItem,
    openedThreadMetadata.error,
    updateThreadTriage,
    t,
  ]);

  const moveThreadTo = useCallback(
    async (destination: MoveDestination) => {
      const thread = labelDialogThread;
      if (
        !thread ||
        moveDialogScope !== undoScope ||
        undoScopeRef.current !== undoScope
      )
        throw new Error(t("mail.thread.moveError"));
      if (mailSource === "sample") {
        const patch = sampleMoveTriagePatch(destination);
        if (!patch) throw new Error(t("mail.thread.moveError"));
        await sampleTriageMutation.mutateAsync({
          threadId: thread.threadId,
          ...patch,
        });
        setLabelDialogThread(null);
        return;
      }
      if (mailSource !== "gmail" || !canEditMail)
        throw new Error(t("mail.thread.moveError"));
      const current = resolveMoveCurrentLabel({
        folderId,
        folderLabelId,
        splitId,
        searchOpen,
      });
      const { forward, inverse } = buildMoveRequest({
        thread,
        current,
        destination,
      });
      if (!forward.addLabelIds.length && !forward.removeLabelIds.length) return;
      await moveToLabel({
        thread,
        forward,
        inverse,
        ...moveMessageKeys(current, destination),
      });
    },
    [
      canEditMail,
      mailSource,
      folderId,
      folderLabelId,
      labelDialogThread,
      moveDialogScope,
      undoScope,
      splitId,
      searchOpen,
      t,
      moveToLabel,
      sampleTriageMutation,
    ],
  );

  const removeAllLabels = useCallback(
    async (...threads: InboxThreadItem[]) => {
      if (!canEditMail || undoScopeRef.current !== undoScope) return;
      if (mailSource === "sample") {
        await Promise.all(
          threads.flatMap((thread) => {
            const patch = sampleRemoveAllLabelsPatch(thread.labels);
            return patch ? [updateThreadTriage(patch, thread.threadId)] : [];
          }),
        );
        return;
      }
      if (mailSource !== "gmail") return;
      const catalog = gmailLabelsQuery.data?.labels?.map(toLabelCatalogEntry);
      const [first, ...additional] = threads.flatMap((thread) => {
        const removeLabelIds = removeAllLabelIds(thread.labels, catalog);
        return removeLabelIds.length
          ? [
              {
                thread,
                forward: { addLabelIds: [], removeLabelIds },
                inverse: { addLabelIds: removeLabelIds, removeLabelIds: [] },
              },
            ]
          : [];
      });
      if (!first) return;
      await moveToLabel({
        ...first,
        ...(threads.length > 1 ? { additional } : {}),
        message: removeAllLabelsMessageKey(
          [first, ...additional].flatMap((move) => move.forward.removeLabelIds),
        ),
      });
    },
    [
      canEditMail,
      mailSource,
      undoScope,
      updateThreadTriage,
      moveToLabel,
      gmailLabelsQuery.data?.labels,
    ],
  );
  const {
    failedSendViewRef,
    discardCompose,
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
  } = useMailComposeController({
    state: composeState,
    onActiveDate:
      destination === "mail" && routePanel !== "settings"
        ? setComposeDay
        : undefined,
    recoveryController: composeRecovery,
    agentSends,
    agentWrite,
    ComposeRegion: MailDeferredComposeRegion,
    onWriteWithAi: () => {
      setWriteWithAiRequest((request) => request + 1);
      updateParams({ askAi: "1" });
    },
    onFocusedComposerFieldChange: setFocusedComposerField,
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
    localFirstEnabled,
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
    clearInsertedSnippet,
  });

  const openedCustomViewRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      !customView?.id ||
      customView.mode === "highlight" ||
      openedCustomViewRef.current === customView.id
    )
      return;
    if (openedDraftId || composeOpen || pendingSend || routeThreadId) {
      openedCustomViewRef.current = customView.id;
      return;
    }
    const draft = customView.items
      .flatMap((item) =>
        customView.drafts.filter(
          (candidate) => candidate.threadId === item.threadId,
        ),
      )
      .at(0);
    if (!draft?.threadId || !gmailCanWrite) return;
    openedCustomViewRef.current = customView.id;
    openThreadDraft(draft.draftId, true, draft.threadId);
  }, [
    customView,
    openedDraftId,
    composeOpen,
    pendingSend,
    routeThreadId,
    gmailCanWrite,
    openThreadDraft,
  ]);

  function openCustomViewDraft(draftId: string, draftThreadId: string) {
    if (
      !gmailCanWrite ||
      pendingSend ||
      isSendingGmail ||
      draftId === openedDraftId
    )
      return;
    const open = () => openThreadDraft(draftId, false, draftThreadId);
    if (composeOpen) {
      requestComposeClose();
      composeCloseGateRef.current.afterClose(open);
      return;
    }
    open();
  }

  const inboxComplete = computeInboxComplete({
    pageHasMore: data?.page?.hasMore,
    sync: data?.sync,
    usingLocalInbox,
    localLoadingMore: localInbox.loadingMore,
    localLoading: localInbox.isLoading,
    localError: Boolean(localInbox.error),
    providerHasMore: providerPagination.hasMore,
    providerLoadingMore: providerPagination.isLoadingMore,
    providerFetching: inboxQuery.isFetching,
    providerError: inboxQuery.isError,
  });

  useWorkspaceFocusRestore({
    surfacesOpen:
      searchOpen ||
      commandOpen ||
      composeOpen ||
      keyboardHelpOpen ||
      Boolean(labelDialogThread),
    threadId,
    selectedId,
    inboxRowRefs,
    setListKeyboardFocused,
  });

  useBaseKeyContext(
    destination === "calendar" ? "calendar" : threadId ? "thread" : "list",
  );
  useKeyContext("overlay", commandOpen || Boolean(labelDialogThread));
  useKeyContext("overlay", labelPaneOpen);

  const discardSelectedDrafts =
    draftsFolderOpen && gmailCanWrite && gmailAccountEmail && !sampleMode
      ? (requestedIds: string[]) => {
          const accountEmail = gmailAccountEmail;
          const draftIds = discardableDraftIds(
            requestedIds,
            filterVisibleDrafts(draftPagination.drafts, effectiveQueryText),
          );
          if (!draftIds.length) return;
          const drafts = captureDraftList(
            queryClient,
            accountEmail,
            viewerQueryKeyScope,
            destination,
          );
          void runDraftBatchDiscard(async (isCurrent) => {
            const { discarded: details, failed } = await discardDraftBatch(
              draftIds,
              {
                isCurrent,
                readDraft: async (id) => {
                  try {
                    const read =
                      await callInteractiveMailAction<GmailDraftDetail>(
                        "get-gmail-draft",
                        { accountEmail, id },
                        { method: "GET", uiOnly: true },
                      );
                    if (!isGmailDraftDetail(read))
                      return { status: "unreadable" };
                    return read.hasAttachments
                      ? { status: "attachments" }
                      : { status: "ok", detail: read };
                  } catch {
                    return { status: "unreadable" };
                  }
                },
                deleteDraft: (id) =>
                  gmailDraftMutation.mutateAsync({
                    operation: "delete",
                    accountEmail,
                    id,
                  }),
                forgetDraft: (id) => drafts?.forget(id),
                reportError: reportGmailActionError,
              },
            );
            if (!isCurrent()) return [];
            const discarded: DiscardedDraftBatchItem[] = details.map(
              (detail) => ({ accountEmail, detail }),
            );
            setSelectedDraftIds(failed);
            if (discarded.length) {
              setComposeNotice(t("mail.compose.draftDiscarded"));
            } else if (failed.size) {
              setComposeNotice(t("mail.compose.discardDraftError"));
            }
            void invalidateForegroundActionQueries(
              queryClient,
              { queryKey: ["action", "list-gmail-drafts"] },
              true,
              { cancelRefetch: false },
            );
            return discarded;
          });
        }
      : undefined;

  const visibleDraftIds = useMemo(
    () =>
      draftsFolderOpen
        ? filterVisibleDrafts(draftPagination.drafts, effectiveQueryText).map(
            (draft) => draft.draftId,
          )
        : [],
    [draftPagination.drafts, draftsFolderOpen, effectiveQueryText],
  );

  useEffect(() => {
    const handler = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (event.defaultPrevented) return;

      const editable = isMailEditableTarget(event.target);
      const command = event.metaKey || event.ctrlKey;
      const target = event.target instanceof Element ? event.target : null;
      const focusedRow = Boolean(
        target?.closest(
          ".mail-density-list, .compiled-inbox-list, .mail-draft-row-shell",
        ),
      );
      const defaultListFocus = activePanel !== "settings";
      const listControlK =
        navigator.platform.includes("Mac") &&
        !editable &&
        event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k" &&
        destination === "mail" &&
        !threadId &&
        !composeOpen &&
        !commandOpen &&
        !labelPaneOpen &&
        (listKeyboardFocused || defaultListFocus || focusedRow);

      if (
        isCommandPaletteShortcut(
          event.key,
          event.metaKey,
          event.ctrlKey,
          event.shiftKey,
          event.altKey,
        ) &&
        !listControlK
      ) {
        const shortcutAction = getCommandPaletteShortcutAction(
          commandOpen,
          Boolean(labelDialogThread) || labelPaneOpen,
        );
        if (shortcutAction === "ignore") return;
        event.preventDefault();
        if (shortcutAction === "close") {
          closeCommandPalette();
          return;
        }
        // The palette acts on the open conversation, or on the highlighted row
        // when none is open. Nothing else reads this value: `commandThread`
        // is consumed only by the palette surface, which gates every
        // open-reader-only row on `threadId === commandThread.threadId`.
        // A full-page composer hides the list and reader, so the selected row
        // is not on screen and its conversation actions must not lead.
        const composerCoversThread =
          composeOpen && !(threadId && composeMode === "reply");
        const activeThread = composerCoversThread
          ? null
          : resolvePaletteCommandThread(
              paletteSelectedItem ??
                filteredItems.find(
                  (row) => row.threadId === unseededCursorId,
                ) ??
                null,
              threadId,
            );
        commandStartsUnhighlightedRef.current = Boolean(
          data?.source === "sample" &&
          !activeThread &&
          !composeOpen &&
          !selectedItem &&
          !listKeyboardFocused &&
          commandQuery.length === 0,
        );
        setCommandThread(activeThread);
        setCommandOpen(true);
        return;
      }

      if (commandOpen || labelDialogThread) return;
      if (labelPaneOpen) return;
      if (info.overlayOpen) return;

      if (
        handleWorkspaceSelectionShortcut(event, {
          editable,
          destination,
          threadId,
          composeOpen,
          draftsFolderOpen,
          listKeyboardFocused,
          activePanel,
          filteredItems,
          visibleDraftIds,
          selectedId,
          selectedDraftId,
          setSelectedForAction,
          setDraftSelection,
          inboxComplete,
          draftsComplete:
            gmailDraftsQuery.isSuccess &&
            !gmailDraftsQuery.isFetching &&
            !draftPagination.hasMore,
          // Commit the row highlight with the URL before focus moves to a
          // virtualized row that may not be mounted yet.
          updateParams: (updates, replace) =>
            updateParams(updates, replace, undefined, true),
          setListKeyboardFocused,
          focusInboxItem,
          highlightInboxItem: highlightItem,
          focusDraftItem,
          moveSelection,
          moveDraftSelection,
          inboxRowRefs,
        })
      )
        return;

      handleWorkspaceNavigationShortcut(event, {
        searchInput: searchInputRef.current,
        draftsFolderOpen,
        moveDraftSelection,
        moveSelection,
        editable,
        command,
        destination,
        threadId,
        composeOpen: composeOwnsNavigation,
        setLabelPaneOpen,
        setKeyboardHelpOpen,
        updateParams,
        askAiOpen,
        listKeyboardFocused,
        selectedDraftId,
        toggleDraftSelection,
        selectedId,
        setSelectedForAction,
        drafts: draftPagination.drafts,
        openGmailDraft,
        filteredItems,
        openItem,
        selectedDraftIds,
        setSelectedDraftIds,
        discardSelectedDrafts,
        selectedForAction,
        queryText: effectiveQueryText,
        searchOpen,
        setListKeyboardFocused,
        setQueryText,
        clearCommittedSearch: () => {
          if (searchPath.kind === "search" && committedQuery) exitSearch(true);
          else updateParams({ search: null });
        },
        exitCommittedSearch: () => {
          if (searchPath.kind === "search") exitSearch(true);
          else updateParams({ search: null });
        },
        modsOn,
        splits: visibleSplits,
        activeSplitId,
        store: localInbox.store,
        draftSelection,
        setDraftSelection,
        visibleDraftIds,
        focusInboxItem,
        focusDraftItem,
        canEditMail,
        dataSource: mailSource,
        onBulkAction: performBulkAction,
        onBulkLabels: openBulkLabels,
        activePanel,
        returnPanel,
        closeCompose: requestComposeClose,
        filtersActive: anyFilterActive,
        clearFilters,
        goHome: folderId && !searchOpen ? goToAccountHome : undefined,
        goMenuOpen,
      });
      if (event.defaultPrevented) return;

      if (
        handleWorkspaceListShortcut(event, {
          editable,
          searchInput: searchInputRef.current,
          destination,
          composeOpen,
          draftsFolderOpen,
          searchOpen,
          setQueryText,
          setSearchSuggestionsOpen,
          setSearchSuggestionSelected,
          updateParams,
          closeCommittedSearch: () => {
            if (searchPath.kind === "search") exitSearch();
            else updateParams({ search: null });
          },
          selectedItem,
          focusedItem: threadId
            ? null
            : (filteredItems.find(
                (item) =>
                  item.threadId ===
                  (getKeyboardHighlightedThreadId() ?? selectedId),
              ) ?? null),
          selectedRowItem:
            threadId || selectedForAction.selectedThreadIds.size !== 1
              ? null
              : (filteredItems.find((item) =>
                  selectedForAction.selectedThreadIds.has(item.threadId),
                ) ?? null),
          openLabelPicker: (thread) => {
            setGmailActionError("");
            setLabelDialogMode("label");
            setLabelDialogThread(thread);
          },
          openMovePicker: openMoveDialog,
          startListSummary,
          t,
          threadId,
          folderId,
          activeSplitId,
          queryText: effectiveQueryText,
          submitProviderSearch,
          setListFilters,
          filterMatcherKey,
          canFilterStarred,
          toggleStarred,
          toggleUnread,
          toggleImportant,
          canFilterNoReply,
          toggleNoReply,
          activePanel,
          cancelSearchFocus,
          platform: navigator.platform.includes("Mac") ? "mac" : "other",
          rowSelectionActive: filteredItems.some((item) =>
            selectedForAction.selectedThreadIds.has(item.threadId),
          ),
          clearRowSelection: () =>
            setSelectedForAction(EMPTY_INBOX_ROW_SELECTION),
        })
      )
        return;

      if (isAskAiNewConversationShortcut(event)) {
        event.preventDefault();
        requestNewConversation();
        if (!askAiOpen) updateParams({ askAi: "1" });
        return;
      }

      if (
        handleWorkspaceComposerShortcut(event, {
          showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
          editable,
          composeOpen,
          threadId,
          selectedItem,
          threadMessages,
          focusedThreadMessage,
          canEditMail,
          composeDisabled: Boolean(inboxQuery.confirmedNoGmailAccounts),
          dataSource: mailSource,
          gmailAccountEmail,
          store: localInbox.store,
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
          multiSelect: filteredItems.some((row) =>
            selectedForAction.selectedThreadIds.has(row.threadId),
          ),
          startListReply,
          queueReply: (queuedThreadId, kind = "reply") => {
            queueThreadReply({
              threadId: queuedThreadId,
              kind,
              scope: recoveryIdentity,
              originOpen: true,
              focusedMessageId:
                focusedThreadMessage?.threadId === queuedThreadId
                  ? focusedThreadMessage.messageId
                  : undefined,
            });
          },
        })
      )
        return;

      if (
        mailSource === "gmail" &&
        canEditMail &&
        !editable &&
        !composeOpen &&
        !commandOpen &&
        !labelDialogThread &&
        !labelPaneOpen &&
        !(
          event.target instanceof Element &&
          event.target.closest('[role="menu"], [role="dialog"]')
        ) &&
        isMoveShortcut(event) &&
        threadId &&
        selectedItem?.threadId === threadId
      ) {
        event.preventDefault();
        openMoveDialog(selectedItem);
        return;
      }

      const triageShortcut = resolveConversationTriageShortcut(event, {
        editable,
        commandOpen:
          event.target instanceof Element &&
          Boolean(event.target.closest('[role="menu"], [role="dialog"]')),
        composeOpen,
      });
      const witness = (outcome: string, detail?: string) =>
        recordMailKey({ key: event.key, outcome, threadId, detail });
      if (!triageShortcut && isWitnessedTriageKey(event.key)) {
        witness(
          "ignored",
          editable
            ? "editable-focus"
            : composeOpen
              ? "compose-open"
              : "unbound-or-menu-open",
        );
      }
      if (triageShortcut) {
        if (mailSource === "gmail" && !canEditMail)
          return void witness("ignored", "read-only-mail");
        if (
          (triageShortcut === "mark-done" ||
            triageShortcut === "mark-not-done") &&
          isSpamListView({
            folderId,
            searchOpen,
            queryText: effectiveQueryText,
          })
        )
          return void witness("ignored", "spam-view");
        const browserOpenThreadId =
          typeof window === "undefined"
            ? null
            : readOpenThreadIdFromLocation({
                pathname: window.location.pathname,
                search: window.location.search,
              });
        const openTarget = resolveOpenThreadTriageTarget({
          threadId,
          browserThreadId: browserOpenThreadId,
          selectedItem,
        });
        witness(triageShortcut, `target:${openTarget.kind}`);
        if (openTarget.kind === "pending") {
          event.preventDefault();
          const plan = planPendingOpenThreadShortcut(triageShortcut);
          if (plan.kind === "replay-star") {
            // The toggle direction comes from the open thread's metadata,
            // which has not resolved yet; replay once it does (see the effect
            // above).
            pendingOpenStarRef.current = openTarget.threadId;
          } else if (plan.kind === "write") {
            void updateThreadTriage(
              plan.patch,
              openTarget.threadId,
              false,
              false,
              null,
            );
            if (plan.closeReader) {
              setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
              setListKeyboardFocused(false);
              leaveThreadToList({
                leaveThread: leaveThreadWithComposer,
                updateParams,
                threadId: openTarget.threadId,
              });
            }
          } else witness("ignored", "thread-loading");
          return;
        }
        const openThread = openTarget.kind === "open" ? openTarget.item : null;
        const selectedVisibleTargets = filteredItems.filter((row) =>
          selectedForAction.selectedThreadIds.has(row.threadId),
        );
        const targets = openThread
          ? [openThread]
          : selectedVisibleTargets.length
            ? selectedVisibleTargets
            : (() => {
                const row = nextTriageTarget(
                  filteredItems,
                  selectedId ?? filteredItems[0]?.threadId ?? null,
                  pendingTriageRef.current,
                  triageCursorRef.current,
                );
                return row ? [row] : [];
              })();
        const usesCursor = !openThread && !selectedVisibleTargets.length;
        if (
          !targets.length &&
          threadId &&
          threadId === selectedId &&
          (triageShortcut === "mark-done" || triageShortcut === "mark-not-done")
        ) {
          event.preventDefault();
          void updateThreadTriage(
            { isArchived: triageShortcut === "mark-done" },
            threadId,
            false,
            false,
          );
          return;
        }
        if (!targets.length) return void witness("ignored", "no-target");
        event.preventDefault();
        if (triageShortcut === "remove-all-labels") {
          void (async () => {
            await removeAllLabels(...targets);
          })().catch((error) => {
            setGmailActionError(
              actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
            );
          });
          return;
        }
        if (
          triageShortcut === "remove-label" ||
          triageShortcut === "remove-label-next" ||
          triageShortcut === "remove-label-previous"
        ) {
          removalDirectionRef.current =
            triageShortcut === "remove-label-previous" ? -1 : 1;
          const listLabelId = listRemovalLabelId({ folderLabelId, folderId });
          if (listLabelId) void removeLabel(targets, listLabelId);
          else if (!openThread && selectedVisibleTargets.length > 0)
            performBulkAction("e", false, selectedVisibleTargets);
          else
            for (const target of targets)
              if (target.labels.includes("INBOX"))
                updateThreadTriage(
                  { isArchived: true },
                  target.threadId,
                  false,
                  false,
                  target,
                );
          return;
        }
        if (
          triageShortcut === "mark-spam" &&
          targets[0] &&
          spamNeedsConfirmation({
            source: mailSource,
            spamView: isSpamListView({
              folderId,
              searchOpen,
              queryText: effectiveQueryText,
            }),
            targets,
          })
        ) {
          commandStartsUnhighlightedRef.current = false;
          setCommandThread(targets[0]);
          setCommandQuery("Mark Spam");
          setCommandOpen(true);
          return;
        }
        const folderLabel = {
          trash: "TRASH",
          "mark-spam": "SPAM",
          mute: "MUTE",
        } as const;
        if (triageShortcut in folderLabel) {
          const label = folderLabel[triageShortcut as keyof typeof folderLabel];
          const pending = pendingTriageRef.current;
          const ids = usesCursor ? targets.map((row) => row.threadId) : [];
          for (const id of ids) {
            pending.add(id);
            triageCursorRef.current.acted.add(id);
          }
          const clear = () => {
            for (const id of ids) pending.delete(id);
          };
          moveToFolder(targets, label, false, undefined, clear);
          return;
        }
        if (!openThread && selectedVisibleTargets.length > 0) {
          const bulkTriage = resolveMultiSelectBulkTriageAction(triageShortcut);
          if (bulkTriage) {
            performBulkAction(
              bulkTriage.key,
              bulkTriage.shiftKey,
              selectedVisibleTargets,
            );
            return;
          }
        }
        for (const target of targets) {
          if (triageShortcut === "mark-done") {
            const pending = pendingTriageRef.current;
            if (usesCursor) {
              pending.add(target.threadId);
              triageCursorRef.current.acted.add(target.threadId);
            }
            const action = updateThreadTriage(
              { isArchived: true },
              target.threadId,
              false,
              false,
              target,
            );
            if (usesCursor) {
              const clear = () => {
                pending.delete(target.threadId);
              };
              void Promise.resolve(action).then(clear, clear);
            }
          } else if (triageShortcut === "mark-not-done")
            updateThreadTriage(
              { isArchived: false },
              target.threadId,
              false,
              false,
              target,
            );
          else if (triageShortcut === "toggle-star")
            updateThreadTriage(
              { isStarred: !target.isStarred },
              target.threadId,
            );
          else {
            const toggle = resolveUnreadToggle(target, Boolean(openThread));
            updateThreadTriage({ isUnread: toggle.isUnread }, target.threadId);
            if (openThread && toggle.closeReader) {
              setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
              setListKeyboardFocused(false);
              leaveThreadToList({
                leaveThread: leaveThreadWithComposer,
                updateParams,
                threadId: openThread.threadId,
              });
            }
          }
        }
      }
    };

    const handleFocus = (event: FocusEvent) => {
      if (!(event.target instanceof Element)) return;
      const inList = Boolean(
        event.target.closest(
          ".mail-density-list, .compiled-inbox-list, .mail-draft-row-shell",
        ),
      );
      if (!inList) setListKeyboardFocused(false);
    };
    const unregister = registerKeyHandler(handler, { editable: true });
    window.addEventListener("focusin", handleFocus);
    return () => {
      unregister();
      window.removeEventListener("focusin", handleFocus);
    };
  }, [
    activeSplitId,
    anyFilterActive,
    clearFilters,
    goToAccountHome,
    canFilterStarred,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    canFilterNoReply,
    toggleNoReply,
    filterMatcherKey,
    folderId,
    submitProviderSearch,
    canEditMail,
    inboxQuery.confirmedNoGmailAccounts,
    setGmailActionError,
    setLabelDialogMode,
    setLabelDialogThread,
    focusedThreadMessage,
    gmailAccountEmail,
    localInbox.store,
    threadMessages,
    askAiOpen,
    commandOpen,
    requestNewConversation,
    draftsFolderOpen,
    destination,
    composeOpen,
    composeOwnsNavigation,
    composeMode,
    data?.items,
    data?.source,
    mailSource,
    filteredItems,
    draftPagination.drafts,
    goToDrafts,
    labelPaneOpen,
    moveDraftSelection,
    visibleDraftIds,
    openGmailDraft,
    listKeyboardFocused,
    discardCompose,
    selectedDraftId,
    selectedDraftIds,
    toggleDraftSelection,
    moveSelection,
    openCompose,
    openReply,
    startListReply,
    openItem,
    effectiveQueryText,
    searchPath.kind,
    committedQuery,
    exitSearch,
    searchOpen,
    selectedForAction,
    cancelSearchFocus,
    selectedItem,
    selectedId,
    splits,
    threadPresentation?.replyToEmail,
    threadId,
    t,
    updateParams,
    updateThreadTriage,
    draftSelection,
    focusInboxItem,
    highlightItem,
    focusDraftItem,
    performBulkAction,
    moveToFolder,
    removeLabel,
    folderLabelId,
    openBulkLabels,
    activePanel,
    goMenuOpen,
    labelDialogThread,
    openMoveDialog,
    data,
    usingLocalInbox,
    localInbox.loadingMore,
    localInbox.isLoading,
    localInbox.error,
    providerPagination.hasMore,
    providerPagination.isLoadingMore,
    inboxQuery.isFetching,
    inboxQuery.isError,
    inboxComplete,
    gmailDraftsQuery.isSuccess,
    gmailDraftsQuery.isFetching,
    draftPagination.hasMore,
  ]);

  const toggleSearch = () => {
    if (threadId) {
      leaveThreadWithParams({
        leaveThread: leaveThreadWithComposer,
        updateParams,
        extra: { search: "1" },
        replace: false,
      });
      return;
    }
    if (searchOpen) {
      setQueryText("");
      setSearchSuggestionsOpen(false);
      setSearchSuggestionSelected(false);
      if (searchPath.kind === "search") exitSearch();
      else updateParams({ search: null });
    } else {
      setQueryText(folderSearchSeed(folderId));
      updateParams({ search: "1" }, false);
    }
  };

  const closeThread = () => {
    setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
    setListKeyboardFocused(false);
    // An inline reply stays open under Escape, so leaving the conversation
    // keeps its draft and closes the composer with it.
    leaveThreadWithParams({
      leaveThread: leaveThreadWithComposer,
      updateParams,
    });
  };
  const threadRouteLacksAccount = shouldExitThreadForMissingAccount({
    destination,
    threadId,
    sampleMode,
    sessionStatus,
    connectionPending: connectionQuery.isPending || connectionQuery.isFetching,
    connectionLoaded: connectionQuery.data !== undefined,
    accountRestoring: accountMemory.pending,
    accountEmail: gmailAccountEmail,
  });
  const exitedUnreadableThreadRef = useRef<string | null>(null);
  useEffect(() => {
    if (!threadId) {
      exitedUnreadableThreadRef.current = null;
      return;
    }
    if (!threadRouteLacksAccount) return;
    if (exitedUnreadableThreadRef.current === threadId) return;
    exitedUnreadableThreadRef.current = threadId;
    closeThread();
  }, [closeThread, threadId, threadRouteLacksAccount]);
  useMissingThreadExit({
    threadId,
    error: gmailThreadQuery.error,
    onGone: (deadThreadId) => {
      localInbox.store?.markThreadGone(deadThreadId);
      closeThread();
    },
  });
  const folderTitleKeys: Record<string, string> = {
    inbox: "mail.workspace.folderInbox",
    all: "mail.workspace.folderAllMail",
    starred: "mail.workspace.folderStarred",
    sent: "mail.workspace.folderSent",
    done: "mail.workspace.folderDone",
    "auto-archived": "mail.workspace.folderAutoArchived",
    scheduled: "mail.workspace.folderScheduled",
    reminders: "mail.workspace.folderReminders",
    snoozed: "mail.workspace.folderSnoozed",
    snippets: "mail.workspace.folderSnippets",
    "knowledge-base": "mail.workspace.folderKnowledgeBase",
    muted: "mail.workspace.folderMuted",
    spam: "mail.workspace.folderSpam",
    trash: "mail.workspace.folderTrash",
  };
  const listSearchActive = searchOpen && Boolean(effectiveQueryText.trim());
  const listItems = useMemo(
    () =>
      withRowLabelChips(
        withFolderRowDates(filteredItems, folderId, listSearchActive),
        sampleMode ? SAMPLE_LABELS : gmailLabelsQuery.data?.labels,
        {
          folderId,
          activeLabelId: folderLabelId,
          searching: listSearchActive,
        },
        {
          muted: t("mail.workspace.folderMuted"),
          spam: t("mail.workspace.folderSpam"),
          trash: t("mail.workspace.folderTrash"),
        },
      ),
    [
      filteredItems,
      gmailLabelsQuery.data?.labels,
      sampleMode,
      folderId,
      folderLabelId,
      listSearchActive,
      t,
    ],
  );
  const openThreadId = threadId;
  useEffect(() => {
    if (!openThreadId) return;
    const index = listItems.findIndex((row) => row.threadId === openThreadId);
    if (index < 0) return;
    const neighbours = [listItems[index + 1], listItems[index - 1]].filter(
      (row): row is (typeof listItems)[number] => row !== undefined,
    );
    if (sampleMode) {
      for (const row of neighbours)
        void prefetchSampleThread(
          queryClient,
          row.threadId,
          viewerQueryKeyScope,
          row.date,
        );
      return;
    }
    localInbox.store?.prefetchBodiesFirst(
      neighbours.map((row) => row.threadId),
    );
  }, [
    openThreadId,
    listItems,
    sampleMode,
    queryClient,
    viewerQueryKeyScope,
    localInbox.store,
  ]);
  const activeUserLabel = folderLabelId
    ? gmailLabelsQuery.data?.labels.find((label) => label.id === folderLabelId)
    : undefined;
  const queryLabelTitle = /^label:"([^"]+)"$/i.exec(effectiveQueryText)?.[1];
  const activeFolderTitle = folderLabelId
    ? activeUserLabel?.name
    : folderId
      ? t(
          inboxCategoryForFolder(folderId)?.labelKey ??
            folderTitleKeys[folderId] ??
            "mail.workspace.folderInbox",
        )
      : queryLabelTitle;
  const searchLabel = draftsFolderOpen
    ? t("mail.workspace.search")
    : folderId
      ? t("mail.workspace.searchFolder")
      : sampleMode
        ? t("mail.workspace.searchSampleSplit")
        : t("mail.workspace.searchSplit");
  const splitTranslationKeys: Partial<Record<string, string>> = {
    important: "mail.inbox.splitImportant",
    other: "mail.inbox.splitOther",
  };
  const splitLabel = (split: InboxSplit) => {
    const key = splitTranslationKeys[split.id];
    return key ? t(key) : split.name;
  };
  const isDark = resolvedTheme !== "light";
  const acceptSearchLabelSuggestion = () => {
    if (!searchLabelSuggestion) return;

    setQueryText(searchLabelSuggestion.query);
    setSearchSuggestionsOpen(false);
    setSearchSuggestionSelected(false);
    updateParams({ search: null }, true, searchLabelSuggestion.query);
    searchInputRef.current?.focus();
    return searchLabelSuggestion.query;
  };
  const searchContacts = useSearchContacts(
    data?.items ?? EMPTY_ITEMS,
    filteredItems,
    selectedAccountEmail,
  );
  const fixedSearchParts = [
    systemFolderQuery,
    selectedFolderQuery,
    PROVIDER_SEARCH_PREFIX,
  ].filter(Boolean);
  const searchInputMaxLength = Math.max(
    0,
    INBOX_SEARCH_QUERY_MAX_LENGTH -
      fixedSearchParts.join(" ").length -
      (fixedSearchParts.length > 0 ? 1 : 0),
  );
  const submitSearch = (
    nextQuery = effectiveQueryText,
    scope: "current" | "mailbox" = "current",
  ) => {
    const published = publishSearch(
      nextQuery,
      scope === "current" ? (threadId ?? undefined) : undefined,
      scope === "mailbox",
      scope,
    );
    if (published === "rejected") return published;
    submitProviderSearch(nextQuery);
    const repeatedProviderQuery =
      (sessionStatus === "authenticated" || sampleMode) &&
      providerSearchActive &&
      normalizeSearchQueryForMatching(nextQuery.trim()) ===
        providerSearchQuery &&
      actionErrorCode(inboxQuery.error) !== "gmail_reconnect_required" &&
      inboxQuery.isError;
    if (repeatedProviderQuery) void inboxQuery.refetch();
    return published;
  };
  const searchInput = (
    <MailWorkspaceSearchInput
      inputRef={searchInputRef}
      maxQueryLength={searchInputMaxLength}
      deliveredResultFocusRef={deliveredResultFocusRef}
      resultFocusRequest={
        searchPath.kind === "search" &&
        typeof location.state?.mailSearchFocusRequest === "string"
          ? location.state.mailSearchFocusRequest
          : null
      }
      searchLabel={searchLabel}
      sampleMode={sampleMode}
      onOpenAssistant={
        data?.source !== "sample" || localAssistantAccessState.enabled
          ? (query) => {
              sendToAgentChat({
                message: query,
                context: JSON.stringify({
                  app: "mail-2",
                  source: "mail-search",
                  intent: "semantic-search",
                }),
                submit: true,
                openSidebar: true,
              });
            }
          : undefined
      }
      showSampleLabelSearchSuggestions={showSampleLabelSearchSuggestions}
      searchSuggestionSelected={searchSuggestionSelected}
      searchSuggestionsOpen={searchSuggestionsOpen}
      searchHistory={searchHistory.queries}
      searchHistoryContacts={searchHistory.contacts}
      searchHistoryError={searchHistory.error}
      searchContacts={searchContacts}
      recordSearch={searchHistory.record}
      openAskAi={{
        label: t("mail.askAi.title"),
        onOpen: () => updateParams({ askAi: "1" }),
        aboutLabel: (query) => t("mail.askAi.about", { query }),
      }}
      onOpenContact={(contact) => {
        setSearchHistoryContact(contact);
        setPanel("contact");
      }}
      queryText={effectiveQueryText}
      setQueryText={setQueryText}
      submitSearch={submitSearch}
      focusSearchResults={(nextQuery = effectiveQueryText) => {
        const targetQuery = nextQuery.trim();
        if (!targetQuery) return;
        const item =
          filteredItems.find((row) => row.threadId === selectedId) ??
          filteredItems[0];
        const decision = resolveSearchResultsFocus({
          targetQuery,
          committedQuery: effectiveQueryText.trim(),
          providerSearchActive,
          providerSearchSettled:
            inboxQuery.data !== undefined &&
            providerSearchQuery ===
              normalizeSearchQueryForMatching(targetQuery) &&
            !inboxQuery.isFetching,
          localDataReady: data !== undefined,
          hasRow: item !== undefined,
          hasIndexedMatch: indexedSearchMatches.some(
            (match) => match.threadId === item?.threadId,
          ),
        });
        if (decision === "defer") {
          deferSearchFocus(targetQuery);
        } else if (decision === "focus-row" && item) {
          holdSearchFocus(targetQuery);
          setListKeyboardFocused(true);
          focusInboxItem(item.threadId);
        }
      }}
      setSearchSuggestionsOpen={setSearchSuggestionsOpen}
      setSearchSuggestionSelected={setSearchSuggestionSelected}
      updateSearch={(open) => {
        if (open) {
          if (!searchOpen) updateParams({ search: "1" }, false);
          return;
        }
        // Escape leaves a committed search for the list it was opened from.
        if (searchPath.kind === "search") {
          exitSearch();
          return;
        }
        updateParams({ search: null });
      }}
      acceptSearchLabelSuggestion={acceptSearchLabelSuggestion}
      showSampleEmptySearchField={showSampleEmptySearchField}
      showSampleSearchTokenUnderlay={showSampleSearchTokenUnderlay}
      showCommittedSearchTokenUnderlay={showCommittedSearchTokenUnderlay}
      searchPlaceholder={t("mail.workspace.search")}
      searchRejectedMessage={t("mail.workspace.searchQueryTooLong")}
    />
  );

  const draftsContent = (
    <MailWorkspaceDraftList
      compactOriginal={
        experience?.profile === "reference" && floatingMailShell && portrait
      }
      labelCatalog={draftLabelCatalog}
      searchOpen={searchOpen}
      searchLabel={searchLabel}
      searchInput={searchInput}
      openCompose={openCompose}
      toggleSearch={toggleSearch}
      draftAccount={draftAccount}
      sampleMode={sampleMode}
      connectionQuery={connectionQuery}
      gmailAccountEmail={gmailAccountEmail}
      gmailDraftsQuery={gmailDraftsQuery}
      gmailDraftQuery={gmailDraftQuery}
      draftPagination={draftPagination}
      selectedDraftId={selectedDraftId}
      selectedDraftIds={selectedDraftIds}
      queryText={effectiveQueryText}
      openedDraftId={openedDraftId}
      setLabelPaneOpen={setLabelPaneOpen}
      onToggleFolderPane={toggleFolderPane}
      connectGmail={connectGmail}
      reconnectGmail={reconnectGmail}
      setListKeyboardFocused={setListKeyboardFocused}
      updateParams={updateParams}
      openGmailDraft={openGmailDraft}
      toggleDraftSelection={toggleDraftSelection}
      onSelectAllDrafts={selectAllDrafts}
      onClearDraftSelection={clearDraftSelection}
      localDraftsState={localDraftsState}
      onOpenLocalDraft={openLocalDraft}
      onRetryLocalDrafts={localDrafts.refresh}
      onNotice={setComposeNotice}
    />
  );

  const splitSettingsAccountEmail = gmailAccountEmail ?? selectedAccountEmail;
  const splitSettingsConnectionStatus =
    data?.connection.status ??
    resolveSplitSettingsConnectionStatus(
      connectionQuery.data,
      splitSettingsAccountEmail,
    );
  const splitSettingsContent = sampleMode ? (
    <MailSplitSettingsSample
      configuration={sampleSplitConfiguration}
      onSave={async (settings) => {
        const saved = {
          ...sampleSplitConfiguration,
          settings: {
            ...settings,
            revision: sampleSplitConfiguration.settings.revision + 1,
          },
        };
        window.sessionStorage.setItem(
          SAMPLE_UNIFIED_INBOX_KEY,
          String(settings.unifiedInbox),
        );
        setSampleSplitConfiguration(saved);
        return saved;
      }}
      onDirtyChange={setSplitSettingsDirty}
      onSavingChange={setSplitSettingsSaving}
    />
  ) : (
    <MailSplitSettingsContent
      localFirstEnabled={localFirstEnabled}
      localInbox={localInbox}
      connectionStatus={splitSettingsConnectionStatus}
      connectionPending={!data && connectionQuery.isPending}
      connectionError={
        !data && connectionQuery.isError ? connectionQuery.error : undefined
      }
      onRetryConnection={() => void connectionQuery.refetch()}
      flagLoading={localFirstFlag.status === "loading"}
      accountEmail={splitSettingsAccountEmail}
      onConnect={connectGmail}
      onDirtyChange={setSplitSettingsDirty}
      onSavingChange={setSplitSettingsSaving}
    />
  );

  const inboxContent = (
    <MailWorkspaceInbox
      inline={searchParams.get("inline") === "1"}
      customView={customView}
      customViewDraftId={customViewDraftThread ? openedDraftId : null}
      customViewCompose={customViewDraftThread ? localCompose : null}
      onOpenCustomViewDraft={openCustomViewDraft}
      onArchiveCustomSection={(items) => performBulkAction("e", false, items)}
      recentDraft={
        recentDraft &&
        destination === "mail" &&
        experience?.profile === "reference" &&
        desktopViewport &&
        !floatingMailShell &&
        !sampleMode &&
        !folderId &&
        !searchOpen &&
        !composeOpen &&
        activeSplitId === "important" &&
        !sortedByPriority &&
        !pendingSend &&
        !isSendingGmail
          ? { draft: recentDraft, open: () => openGmailDraft(recentDraft) }
          : undefined
      }
      pendingInboxDelivery={
        !native &&
        !originalFloatingInbox &&
        !folderId &&
        !searchOpen &&
        Boolean(gmailAccountEmail) &&
        pendingSentRows.some(
          (row) =>
            row.scope === recoveryIdentity &&
            !row.providerThreadId &&
            !row.providerMessageId &&
            row.recipients.toLowerCase() === gmailAccountEmail?.toLowerCase(),
        )
      }
      pendingSentRows={scopedPendingSentRows}
      mailSyncPending={mailSyncPending}
      {...(mailSyncState
        ? {
            mailSync: failedWritesHidden
              ? { ...mailSyncState, failedWrites: 0, failedWriteGroups: [] }
              : mailSyncState,
          }
        : {})}
      onRetryFailedWrites={() => resolveFailedMailWrites("retry")}
      onDismissFailedWrites={() => resolveFailedMailWrites("dismiss")}
      onRetryMailSync={() => void mailSyncQuery.refetch()}
      rowPendingStatus={rowPendingStatus}
      failedReminderThreads={failedReminderThreads}
      offlineSendThreads={offlineSendThreads(mailOutbox.pendingEntries, online)}
      aiSplitStream={aiSplitStream}
      online={online}
      localFirstEnabled={localFirstEnabled}
      remoteFolder={remoteFolder}
      sampleMode={sampleMode}
      data={data}
      queryText={effectiveQueryText}
      generatedShellRequested={searchParams.get("shell") === "gen"}
      searchOpen={searchOpen}
      threadOpen={Boolean(threadId)}
      searchEditorVisible={!threadId}
      inboxReadTimedOut={inboxReadTimedOut}
      resetInboxReadDeadline={resetInboxReadDeadline}
      searchHint={
        searchOpen &&
        !threadId &&
        !effectiveQueryText.trim() &&
        searchHistory.queries.length === 0 ? (
          <SearchAssistHint />
        ) : null
      }
      blankCommittedSearch={blankCommittedSearch}
      searchResultsPending={searchResultsPending}
      setListKeyboardFocused={setListKeyboardFocused}
      updateParams={updateParams}
      setQueryText={setQueryText}
      setSelectedFolderQuery={setSelectedFolderQuery}
      setSelectedForAction={setSelectedForAction}
      setSearchSuggestionsOpen={setSearchSuggestionsOpen}
      setSearchSuggestionSelected={setSearchSuggestionSelected}
      localInbox={localInbox}
      openItem={openItem}
      onPrefetchThread={(item) => {
        if (sampleMode) {
          void prefetchSampleThread(
            queryClient,
            item.threadId,
            viewerQueryKeyScope,
            item.date,
          );
          return;
        }
        localInbox.store?.prefetchBodiesFirst([item.threadId]);
      }}
      filteredItems={listItems}
      listFilterActive={anyFilterActive}
      activeFilterLabels={[
        unreadFilter ? t("mail.commandLabels.unread") : null,
        importantFilter ? t("mail.commandLabels.important") : null,
        starredFilter ? t("mail.commandLabels.starred") : null,
        noReplyFilter ? t("mail.commandLabels.noReply") : null,
      ].filter((label): label is string => label !== null)}
      onClearFilters={clearFilters}
      sortMode={sortedByPriority ? "priority" : "recent"}
      priorityStatus={importance.status}
      highPriorityCount={importance.counts.high}
      highPriorityCollapsed={importance.collapsed.has("high")}
      onToggleHighPriority={() => importance.toggleBucket("high")}
      onArchiveHighPriority={
        importance.groups.high.length > 0
          ? () => performBulkAction("e", false, importance.groups.high)
          : undefined
      }
      mediumPriorityCount={importance.counts.medium}
      mediumPriorityCollapsed={importance.collapsed.has("medium")}
      onToggleMediumPriority={() => importance.toggleBucket("medium")}
      onArchiveMediumPriority={
        importance.groups.medium.length > 0
          ? () => performBulkAction("e", false, importance.groups.medium)
          : undefined
      }
      lowPriorityCount={importance.counts.low}
      lowPriorityCollapsed={importance.collapsed.has("low")}
      onToggleLowPriority={() => importance.toggleBucket("low")}
      onArchiveLowPriority={
        importance.groups.low.length > 0
          ? () => performBulkAction("e", false, importance.groups.low)
          : undefined
      }
      noisePriorityCount={importance.counts.noise}
      noisePriorityCollapsed={importance.collapsed.has("noise")}
      onToggleNoisePriority={() => importance.toggleBucket("noise")}
      onArchiveNoisePriority={
        importance.groups.noise.length > 0
          ? () => performBulkAction("e", false, importance.groups.noise)
          : undefined
      }
      onSortModeChange={
        modsOn && !customView && !sampleMode && !folderId && !searchOpen
          ? () => {
              const mode = sortedByPriority ? "recent" : "priority";
              let priorityTab: string | null = null;
              let returnSplit: string | null = null;
              try {
                priorityTab = window.localStorage.getItem(
                  "mail-2.priority-tab",
                );
                returnSplit = readPriorityReturnSplit(window.sessionStorage);
              } catch (error) {
                console.warn("Mail sort preference could not be read", error);
              }
              const toggle = getPrioritySortToggleParams({
                sortedByPriority,
                currentSplit: activeSplitId,
                priorityTab,
                returnSplit,
              });
              try {
                writePriorityReturnSplit(
                  window.sessionStorage,
                  toggle.returnSplit,
                );
              } catch (error) {
                console.warn("Mail sort split could not be saved", error);
              }
              updateParams(toggle.params, true);
              try {
                window.localStorage.setItem("mail-2.sort-mode", mode);
              } catch (error) {
                console.warn("Mail sort preference could not be saved", error);
              }
              void readClientAppState<Record<string, unknown>>(
                `navigation:${TAB_ID}`,
              )
                .then(
                  (navigation) =>
                    navigation &&
                    setClientAppState(
                      `navigation:${TAB_ID}`,
                      { ...navigation, sortMode: mode },
                      { requestSource: TAB_ID },
                    ),
                )
                .catch((error: unknown) =>
                  console.error("Mail sort state could not be saved", error),
                );
            }
          : undefined
      }
      commandStartsUnhighlightedRef={commandStartsUnhighlightedRef}
      setCommandThread={setCommandThread}
      setCommandOpen={setCommandOpen}
      locale={locale}
      visibleSplits={visibleSplitsWithAiCount}
      allCount={allCount}
      activeSplitId={activeSplitId}
      usingLocalInbox={usingLocalInbox}
      providerPagination={providerPagination}
      activeFolderTitle={activeFolderTitle}
      isSentView={folderId === "sent"}
      isSpamView={folderId === "spam"}
      labelPaneOpen={labelPaneOpen || folderPaneDocked}
      onToggleFolderPane={toggleFolderPane}
      askAiOpen={askAiOpen}
      selectedItem={selectedItem}
      selectedId={
        keyboardHighlightedThreadId ??
        selectedId ??
        (activePanel === "settings"
          ? (listItems[0]?.threadId ?? null)
          : (initialCursor?.threadId ?? null))
      }
      selectedForAction={selectedForAction}
      inboxRowRefs={inboxRowRefs}
      localFirstStatus={localFirstFlag.status}
      inboxQuery={inboxQuery}
      connectionQuery={connectionQuery}
      folderLabelId={folderLabelId}
      gmailLabelsQuery={gmailLabelsQuery}
      needsPermissionReconnect={needsPermissionReconnect}
      accountRestoring={accountMemory.pending}
      accountChoices={accountChoices}
      selectedAccountEmail={selectedAccountEmail}
      connectionAccountEmail={connectionAccountEmail}
      reconnectableAccount={reconnectableAccount}
      connectGmail={connectGmail}
      reconnectGmail={reconnectGmail}
      isDark={resolvedTheme === "dark"}
      onSetTheme={setTheme}
      onSignOut={() => signOutControl.request()}
      changeGmailAccount={changeGmailAccount}
      canEditMail={canEditMail}
      updateThreadTriage={updateThreadTriage}
      onBulkAction={performBulkAction}
      selectionScope={undoScope}
      toggleSearch={toggleSearch}
      clearSearch={clearToBlankSearch}
      openCompose={openCompose}
      searchLabel={searchLabel}
      showSampleEmptySearchField={showSampleEmptySearchField}
      showSampleSearchTokenUnderlay={showSampleSearchTokenUnderlay}
      showCommittedSearchTokenUnderlay={showCommittedSearchTokenUnderlay}
      splitSettingsContent={splitSettingsContent}
      splitSettingsDirty={splitSettingsDirty}
      splitSettingsSaving={splitSettingsSaving}
      searchInput={searchInput}
      showSampleLabelSearchSuggestions={showSampleLabelSearchSuggestions}
      searchSuggestionSelected={searchSuggestionSelected}
      acceptSearchLabelSuggestion={acceptSearchLabelSuggestion}
      searchLabelSuggestion={searchLabelSuggestion}
      setLabelPaneOpen={setLabelPaneOpen}
      providerSearchActive={providerSearchActive}
    />
  );

  const insertBotWhisper = useCallback(
    (reply: string) => {
      if (!botWhisperEnabled || !canEditMail || pendingSend || isSendingGmail)
        return;
      if (composeOpen) {
        if (composeInThread)
          setComposeDraft((draft) => ({
            ...draft,
            body: insertWhisperDraft(draft.body, reply),
          }));
        return;
      }
      openBlankReply(undefined, { body: insertWhisperDraft("", reply) });
    },
    [
      botWhisperEnabled,
      canEditMail,
      pendingSend,
      isSendingGmail,
      composeOpen,
      composeInThread,
      setComposeDraft,
      openBlankReply,
    ],
  );
  const advancedSearchDialog = advancedSearchOpen ? (
    <MailAdvancedSearch
      labels={(sampleMode
        ? SAMPLE_LABELS
        : (gmailLabelsQuery.data?.labels ?? [])
      ).filter((label) => label.type === "user")}
      onClose={() => setAdvancedSearchOpen(false)}
      onSearch={(query) => {
        if (submitSearch(query, "mailbox") === "rejected") return false;
        setSearchSuggestionsOpen(false);
        setSearchSuggestionSelected(false);
        return true;
      }}
    />
  ) : null;

  return {
    advancedSearchDialog,
    openAdvancedSearch: () => setAdvancedSearchOpen(true),
    accountChoices,
    accountMemory,
    discardCompose,
    discardSelectedDrafts,
    selectedDraftIds,
    viewerId: accountPreferencesViewerId,
    summaryScope: resolveMailSummaryViewerScope({
      status: sessionStatus,
      actorEmail: session?.email,
      actorId: session?.authUserId ?? session?.userId,
      orgId: session?.orgId,
      accountEmail: gmailAccountEmail,
      connectionId: currentMailConnectionId,
    }),
    activePanel,
    archiveUndoStore,
    dismissArchiveUndo,
    retryArchiveVerification,
    askAiOpen,
    writeWithAiRequest,
    assistantAccessPlatform,
    calendarDate,
    calendarNotice,
    calendarUndoEventId,
    clearCalendarNotice,
    undoCalendarCreate,
    calendarView,
    calendarWeekSurface,
    bookingEditorState,
    closeBookingEditor: () =>
      setBookingEditorState({ open: false, page: null }),
    saveBookingPage,
    canEditMail,
    mailSource,
    canFilterStarred,
    canFilterUnread,
    canFilterImportant,
    canFilterNoReply,
    canMoveBackStack,
    changeGmailAccount,
    changeGmailLabel,
    closeCommandPalette,
    closeThread,
    requestComposeClose,
    commandDialogPortalRef,
    commandInputRef,
    commandOpen,
    commandQuery,
    commandStartsUnhighlightedRef,
    commandThread,
    composeNotice,
    composeNoticeKey,
    composeOpen,
    composeClosedForSend,
    connectGmail,
    replyRefreshFailed: Boolean(replyRefreshFailure),
    retryReplyRefresh,
    dismissReplyRefresh,
    connectionQuery,
    createLocalCalendarEvent,
    cycleFooterCalendar,
    data,
    destination,
    discardedDraft,
    draftsContent,
    draftsFolderOpen,
    filteredItems,
    focusedThreadMessage,
    composeFocused,
    folderId,
    getVisibleCommandItems,
    gmailAccountEmail,
    gmailActionError,
    gmailBodyLoadState,
    retrySelectedThreadMetadata,
    sampleInboxLoading:
      sampleMode && !inboxQuery.isSuccess && !inboxQuery.isError,
    gmailConnected,
    gmailLabelsQuery,
    gmailThreadMutation,
    gmailThreadQuery,
    goMenuOpen,
    goMenuDrawerOpen,
    goToDrafts,
    goToFolder,
    goToInbox,
    goToSplit,
    goToAccountHome,
    highlightFirstCommandItem,
    highlightedCommandItemRef,
    highlightedPaletteId,
    inboxComplete,
    inboxContent,
    insertDraftSuggestion,
    isDark,
    keyboardHelpOpen,
    keyboardPointerPriorityItemRef,
    labelDialogThread,
    labelDialogMode,
    labelPaneOpen,
    folderPaneDocked,
    toggleFolderPane,
    listKeyboardFocused,
    keyboardHighlightedThreadId,
    localAssistantAccessState,
    calendarSurface,
    setPreviewDay: previewDay ? setComposeDay : undefined,
    customViewDraftThread,
    localCompose,
    detachedSendNotice,
    sendFailureDialog: (
      <MailSendFailureDialog
        alert={activeSendFailure}
        onAction={(alert) => {
          setActiveSendFailure(null);
          if (alert.focusCompose) {
            failedSendViewRef.current?.();
            failedSendViewRef.current = null;
          }
        }}
      />
    ),
    composeDraft,
    composeRecipient,
    botWhisperEnabled,
    insertBotWhisper:
      (!composeOpen || composeInThread) && !pendingSend && !isSendingGmail
        ? insertBotWhisper
        : undefined,
    composeInThread,
    composeDocked,
    splitReadingPane,
    unansweredQuestionsEnabled,
    draftOpenInThread,
    localDraftId,
    localFirstEnabled,
    localInbox,
    localNotificationPlatform,
    localNotificationQuickReplyOpen,
    localSharingState,
    localStandardNotification,
    mailSelectionSyncStatus,
    contactDraftId:
      draftsFolderOpen && !sampleMode && !threadId && !composeOpen
        ? contactDraftId
        : null,
    // The row already has the sender. Contact reads still wait for selection sync.
    contextSelection:
      draftsFolderOpen && !sampleMode && !threadId && !composeOpen
        ? { item: draftContact, ready: false }
        : initialCursor && !contextSelection.item
          ? { item: initialCursor, ready: false }
          : contextSelection,
    navigate,
    navigateFromRail,
    online,
    onInsertSnippet,
    openCompose,
    openForward,
    forwardIdentity: recoveryIdentity,
    moveSelection,
    moveToFolder,
    moveToLabel,
    removeAllLabels,
    moveThreadTo,
    openMoveDialog,
    moveDialogScope,
    moveDialogCurrentScope: undoScope,
    moveCurrentLabel: resolveMoveCurrentLabel({
      folderId,
      folderLabelId,
      splitId,
      searchOpen,
    }),
    removeLabel,
    folderLabelId,
    openItem,
    openKnowledgeBase,
    addKnowledge,
    openReply,
    openSnippetPicker,
    pointerHoveredCommandItemRef,
    queryText: effectiveQueryText,
    committedQuery,
    reconnectGmail,
    returnPanel,
    sampleMode,
    sampleThreadQuery,
    searchOpen,
    searchHistoryContact,
    searchParams,
    weekStartsOn,
    selectGmailFolder,
    selectedAccountEmail,
    selectedForAction,
    selectedItem,
    paletteSelectedItem,
    selectedMailThreadId,
    setRelatedSelection,
    setArchiveUndo,
    setCommandOpen,
    setCommandQuery,
    setComposeNotice,
    setDestination,
    setFocusedThreadMessage,
    setGmailActionError,
    setGoMenuOpen,
    setHighlightedCommandItem,
    setKeyboardHelpOpen,
    setLabelDialogMode,
    setLabelDialogThread,
    setLabelPaneOpen,
    setListKeyboardFocused,
    setLocalAssistantAccessState,
    setLocalSharingState,
    setPanel,
    setQueryText,
    setSelectedForAction,
    setSnippetMetricsOpen,
    setTheme,
    snippetMetricsOpen,
    splitLabel,
    splits,
    visibleSplits,
    activeSplitId,
    activeFolderTitle,
    setArchiveUndoError,
    performBulkAction,
    unsubscribeBulkAction,
    openBulkLabels,
    changeBulkLabel,
    bulkLabelItems,
    setBulkLabelItems,
    canUndoBulkAction,
    undoBulkAction,
    splitSettingsContent,
    splitSettingsDirty,
    splitSettingsSaving,
    syncMailSelectionState,
    syncStatus:
      desktopViewport && !house && searchOpen && syncStatus.leaving
        ? { message: null, leaving: false }
        : syncStatus,
    mailSyncPhase: mailSyncState?.phase,
    writeHeldCode: mailOutbox.writeHeldCode,
    signOut: signOutControl,
    t,
    threadId,
    threadMessages,
    threadPresentation,
    toggleSettingsPanel,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    toggleNoReply,
    anyFilterActive,
    clearFilters,
    undoDiscard,
    hasDiscardedDraftBatch: discardedDraftBatch.length > 0,
    discardedDraftRestoreFailed,
    updateParams,
    // B (Create Event) routes its request through the URL so the workspace,
    // which owns the create-event dialog, opens it without reaching across hooks.
    createEventRequest: searchParams.get("createEvent") === "1",
    referencePhoneHomeBar,
    floatingMailShell,
    railHidden,
    updateThreadTriage,
  };
}

function mergeSampleDraftRows(
  state: DraftListState,
  sampleRows: LocalComposeDraftRow[],
): DraftListState {
  if (sampleRows.length === 0) return state;
  switch (state.kind) {
    case "disabled":
      return {
        kind: "ready",
        signature: state.signature ?? "sample",
        drafts: sampleRows,
      };
    case "waiting-for-store":
      return {
        kind: "reading",
        signature: state.signature,
        run: 0,
        previousDrafts: sampleRows,
      };
    case "reading":
      return {
        kind: "reading",
        signature: state.signature,
        run: state.run,
        previousDrafts: [...sampleRows, ...(state.previousDrafts ?? [])],
      };
    case "ready":
      return {
        kind: "ready",
        signature: state.signature,
        drafts: [...sampleRows, ...state.drafts],
      };
    case "failed":
      return state;
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
