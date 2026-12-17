import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import {
  actionErrorCode,
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { settingsPagePath } from "@agent-native/core/client/use-settings-shortcut";
import { readConnectionOAuthCallbackError } from "@agent-native/core/connections/oauth-callback-error";
import {
  useHouseAppRoot,
  useHousePart,
  useHousePortalSurface,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import { isInlineEmbed } from "@agent-native/toolkit/app/house/inline-embed";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";

import "./command-palette/palette-results.css";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { IconX } from "@tabler/icons-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router";

import { isMailLabEnabled } from "../../../shared/mail-labs";
import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import { SAMPLE_LABELS } from "../../../shared/sample-labels.js";
import type { MailThreadComment } from "../../../shared/thread-detail";
import { useMailAccountPreferencesSync } from "../../hooks/use-mail-account-preferences";
import { useMailComposePopoutRequest } from "../../hooks/use-mail-compose-navigation-request";
import { useMailLab } from "../../hooks/use-mail-lab";
import { useMailQuickTips } from "../../hooks/use-mail-quick-tips";
import {
  mailListTabName,
  useMailTabTitle,
} from "../../hooks/use-mail-tab-title";
import { useMailWorkflowSettings } from "../../hooks/use-mail-workflow-settings";
import { keepAskAiOpen } from "../../hooks/use-navigation-state";
import { useTouchOnlyInput } from "../../hooks/use-touch-only-input";
import {
  inboxDrawerCount,
  splitDrawerCount,
} from "../../lib/inbox-drawer-count";
import { pushKeyContext, registerKeyHandler } from "../../lib/key-dispatcher";
import { hasVerifiedLocalContactConnection } from "../../lib/mail-local-contact";
import { useSettingsDialogOpen } from "../../lib/settings-dialog-open";
import { useMailExperience } from "../experience/MailExperienceProvider";
import { ModStoreHost } from "../mods/ModStore";
import { matchesMailOnboardingChoiceSettings } from "../onboarding/mail-onboarding-split-choices";
import { MailFirstRunExperience } from "../onboarding/MailOnboarding";
import { MailReminderDefaultsBridge } from "../onboarding/MailReminderDefaultsBridge";
import { MailCommandReminderRegion } from "../reminders/MailCommandReminderRegion";
import { useMailSettings } from "../settings/mail-settings-store";
import { CREATE_SNIPPET_EVENT } from "../snippets/snippet-create-event";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  clearAccountLinkError,
  reportAccountLinkError,
} from "./account-link-error";
import { orderAccounts, useAccountPreferences } from "./account-preferences";
import { AutoDismissMailNotification } from "./AutoDismissMailNotification";
import type { CalendarCreateEventPayload } from "./calendar-create-when";
import { ComposeBotContext } from "./compose-bot-context";
import {
  COMPOSE_POPOUT_MESSAGE_PARAM,
  openComposePopoutWindow,
} from "./compose-popout-window";
import { ComposeContextPane } from "./ComposeContextPane";
import { GmailOAuthSetupHost } from "./GmailOAuthSetupDialog";
import { connectionCheckInFlight } from "./inbox-query-cache";
import { toLabelCatalogEntry } from "./inbox-row-labels";
import { isDoneListItem } from "./InboxList";
import { resolveLabelPaneLoading } from "./label-pane-loading";
import { LeftRail } from "./LeftRail";
import { isMailReservedBrowserShortcut } from "./mail-browser-defaults";
import { inboxCategoryForFolder } from "./mail-inbox-categories";
import { MailCircularLoader } from "./mail-loading";
import { MailNotificationProvider } from "./mail-notification-slot";
import { folderPaneOpen, hideContextPaneForCompose } from "./mail-shell-panes";
import { mailStatusBarKind, mailStatusSyncError } from "./mail-status-bar";
import {
  isMailEditableTarget,
  isUnsubscribeShortcut,
  OPEN_TUTORIAL_EVENT,
} from "./mail-workflow-keyboard";
import {
  ASK_AI_THREAD_PARAM,
  canOpenMailCalendar,
  gmailLabelQuery,
} from "./mail-workspace-route";
import {
  contactPanelViewportChange,
  type FoldedContactPanel,
} from "./mail-workspace-utils";
import { MailAddAccountsOverlay } from "./MailAddAccountsOverlay";
import { MailCommandRegion } from "./MailCommandRegion";
import { MailContactUsDialog } from "./MailContactUsDialog";
import { MailFeedbackDialog } from "./MailFeedbackDialog";
import { MailInboxCategories } from "./MailInboxCategories";
import { MailLabelDialog } from "./MailLabelDialog";
import { MailLabelPane } from "./MailLabelPane";
import { MailNotification } from "./MailNotification";
import { MailShareLayer } from "./MailShareLayer";
import { MailSignOutDialog } from "./MailSignOutRow";
import type { SnippetCreateSource } from "./MailSnippetCreateDialog";
import { MailStatusBar } from "./MailStatusBar";
import { MailWorkspaceContextPane } from "./MailWorkspaceContextPane";
import { MailWorkspaceMain } from "./MailWorkspaceMain";
import { MailWorkspaceNotification } from "./MailWorkspaceNotification";
import { PhoneAccountSwitcher } from "./PhoneAccountSwitcher";
import {
  PHONE_ASK_AI_EVENT,
  PhoneHomeActions,
  PhoneHomeBar,
  usePhoneShell,
} from "./PhoneHomeBar";
import {
  mailQuickTipsContext,
  mailQuickTipsStateFromWorkspace,
  mailQuickTipsVisible,
} from "./quick-tips";
import { QuickTipsBar } from "./QuickTipsBar";
import { RawConversationData } from "./RawConversationData";
import { ReplyVoiceRequest } from "./ReplyVoiceButton";
import { isSnippetCreateShortcut } from "./snippet-folder-shortcut";
import { SummaryCopyProvider } from "./summary-copy-capability";
import type { InboxThreadItem } from "./types";
import { useCurrentLocationCopy } from "./use-current-location-copy";
import { useEdgeSwipeBack } from "./use-edge-swipe-back";
import { restoreFocusToOpener, useFocusOpener } from "./use-focus-opener";
import { useMailComposePrefetch } from "./use-mail-compose-prefetch";
import { useMailSettingsPrefetch } from "./use-mail-settings-prefetch";
import { useMailThreadPrefetch } from "./use-mail-thread-prefetch";
import {
  TOUCH_TABLET_PORTRAIT_QUERY,
  useCompactOrDuoViewport,
  useDockedContactPanel,
  useDuoViewport,
  useMediaQuery,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import { useMailWorkspaceController } from "./use-mail-workspace-controller";
import { useMobileScrollChromeHidden } from "./use-mobile-scroll-chrome";
import { useModalHistoryEntry } from "./use-modal-history-entry";
import { useRowLongPressSelect } from "./use-row-long-press-select";
import { useSenderControls } from "./use-sender-controls";
import { usePendingNewConversation } from "./use-workspace-assistant-reset";
import {
  accountShortcutIndex,
  isAddAccountShortcut,
} from "./workspace-account-shortcuts";
import { railBackTarget } from "./workspace-rail-back";
import { getWorkspaceReminderTargets } from "./workspace-reminder-targets";

import "./mail-workspace.css";
import "./mail.css";
import "./ask-ai-sheet.css";
import "./duo-layout.css";
import "./mail-inline.css";

// The provider input permits an explicit absent type; normalize it for the label dialog.
type WorkspaceLabel = {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
};

const NO_THREAD_COMMENTS: readonly MailThreadComment[] = [];

// The Ask-AI dock is a user-triggered surface: keep its heavy chat/composer
// subtree out of the initial Mail graph until `askAiOpen` becomes true.
const AskAiDock = lazy(() =>
  import("./AskAiDock").then((module) => ({ default: module.AskAiDock })),
);

// The snippet form is user-triggered too: its editor (fields, dialog surface,
// variables) stays out of the first Mail graph until a Create Snippet command
// actually runs, instead of riding along in the workspace chunk.
const BookingPageEditorDialog = lazy(() =>
  import("../compose/BookingPageEditorDialog").then((module) => ({
    default: module.BookingPageEditorDialog,
  })),
);
const MailSampleDialogs = lazy(() =>
  import("./MailSampleDialogs").then((module) => ({
    default: module.MailSampleDialogs,
  })),
);
const CalendarCreateEventDialog = lazy(() =>
  import("./CalendarCreateEventDialog").then((module) => ({
    default: module.CalendarCreateEventDialog,
  })),
);
const MailSnippetCreateDialog = lazy(() =>
  import("./MailSnippetCreateDialog").then((module) => ({
    default: module.MailSnippetCreateDialog,
  })),
);

const ASK_AI_DOCK_SHELL_CLASS =
  "mail-ask-ai-dock LeftPane LeftPane-open flex w-[388px] max-w-[calc(100vw-40px)] shrink-0 flex-col border-r border-border/70 bg-background";

function AskAiDockLoadingShell({
  onClose,
  overlay,
}: {
  onClose: () => void;
  overlay: boolean;
}) {
  const t = useT();
  useEffect(() => {
    if (!overlay) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
      return true;
    };
    return pushKeyContext("overlay", onKey, { editable: true });
  }, [overlay, onClose]);
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-ask-ai-scrim
        className="mail-ask-ai-scrim"
        onClick={onClose}
      />
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        data-ask-ai-loading
        className={ASK_AI_DOCK_SHELL_CLASS}
      >
        <span className="sr-only">{t("agentChat.common.loading")}</span>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <MailCircularLoader size="medium" />
        </div>
      </div>
    </>
  );
}

function AskAiDockFailureShell({ onClose }: { onClose: () => void }) {
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-ask-ai-scrim
        className="mail-ask-ai-scrim"
        onClick={onClose}
      />
      <aside className={ASK_AI_DOCK_SHELL_CLASS}>
        <div className="p-4">
          <LazyChunkRetryFallback />
        </div>
      </aside>
    </>
  );
}

export function MailWorkspace({
  showFirstRun = false,
}: {
  showFirstRun?: boolean;
}) {
  performance.mark("mail-workspace-render");
  const quickTipsLab = useMailLab("quickTips");
  const house = useIsHouseSkin();
  const touchTabletPortrait = useMediaQuery(TOUCH_TABLET_PORTRAIT_QUERY);
  const houseAppRoot = useHouseAppRoot("mail-2");
  const shellRootPart = useHousePart("shell.root");
  const commandPortalSurface = useHousePortalSurface("command", "mail-2");
  const calendarLab = useMailLab("calendar");
  const phoneShell = usePhoneShell();
  const touchOnlyInput = useTouchOnlyInput();
  const sharingLab = useMailLab("sharing");
  const copyCommandsLab = useMailLab("copyCommands");
  const experienceProfile = useMailExperience()?.data?.profile;
  const native = experienceProfile === "agent-native";
  const [nativeCollapsed, setNativeCollapsed] = useState(true);
  const [addAccountsOpen, setAddAccountsOpen] = useState(false);
  // A Get Me To Zero run outlives its dialog; the region that runs it must stay mounted.
  const [getMeToZeroRunning, setGetMeToZeroRunning] = useState(false);
  const [rawDataThreadId, setRawDataThreadId] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  useEffect(() => {
    const openTutorial = () => setTutorialOpen(true);
    window.addEventListener(OPEN_TUTORIAL_EVENT, openTutorial);
    return () => window.removeEventListener(OPEN_TUTORIAL_EVENT, openTutorial);
  }, []);
  const [gmailOAuthSetupOpen, setGmailOAuthSetupOpen] = useState(false);
  // The create-event composer (Create Empty Event): opened from the command
  // palette, mounted here so it can sit over the calendar and mail views alike.
  const [createEventOpen, setCreateEventOpen] = useState(false);
  // The draft the Create Event command turns into an event: its subject fills
  // the title and its body fills the agenda. Null opens the form blank, as
  // Create Empty Event does.
  const [createEventPrefill, setCreateEventPrefill] = useState<{
    title?: string;
    description?: string;
  } | null>(null);
  // Defer the module until first use, then keep the closed form mounted so
  // its existing close/reopen generation fence still observes each change.
  const [createEventHasOpened, setCreateEventHasOpened] = useState(false);
  useEffect(() => {
    if (createEventOpen) setCreateEventHasOpened(true);
  }, [createEventOpen]);
  // The snippet form, opened by the palette's three Create Snippet commands.
  const [snippetCreateSource, setSnippetCreateSource] =
    useState<SnippetCreateSource | null>(null);
  // Bumped by the Account Settings command so the settings panel scrolls to
  // My Account instead of opening at its current scroll position.
  const [accountRevealRequest, setAccountRevealRequest] = useState(0);
  const [phoneAccountRequest, setPhoneAccountRequest] = useState(0);
  const {
    accountChoices,
    accountMemory,
    summaryScope,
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
    calendarView,
    clearCalendarNotice,
    undoCalendarCreate,
    calendarWeekSurface,
    bookingEditorState = { open: false, page: null },
    closeBookingEditor,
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
    advancedSearchDialog,
    openAdvancedSearch,
    commandOpen,
    commandQuery,
    commandStartsUnhighlightedRef,
    commandThread,
    composeNotice,
    composeNoticeKey,
    composeDraft,
    composeRecipient,
    composeOpen,
    composeClosedForSend,
    discardCompose,
    discardSelectedDrafts,
    selectedDraftIds,
    connectGmail,
    connectionQuery,
    createLocalCalendarEvent,
    cycleFooterCalendar,
    syncStatus,
    mailSyncPhase,
    writeHeldCode,
    signOut,
    online,
    data,
    destination,
    discardedDraft,
    replyRefreshFailed,
    retryReplyRefresh,
    dismissReplyRefresh,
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
    sampleInboxLoading,
    gmailConnected,
    gmailLabelsQuery,
    gmailThreadMutation,
    gmailThreadQuery,
    goMenuOpen,
    goToDrafts,
    goToFolder,
    goToSplit,
    goToInbox,
    goToAccountHome,
    highlightFirstCommandItem,
    highlightedCommandItemRef,
    highlightedPaletteId,
    inboxComplete,
    inboxContent,
    insertDraftSuggestion,
    botWhisperEnabled,
    insertBotWhisper,
    isDark,
    keyboardHelpOpen,
    keyboardPointerPriorityItemRef,
    labelDialogThread,
    labelDialogMode,
    labelPaneOpen,
    goMenuDrawerOpen,
    folderPaneDocked,
    toggleFolderPane,
    listKeyboardFocused,
    keyboardHighlightedThreadId,
    localAssistantAccessState,
    calendarSurface,
    setPreviewDay,
    localCompose,
    customViewDraftThread,
    sendFailureDialog,
    detachedSendNotice,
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
    contextSelection,
    contactDraftId,
    navigate,
    navigateFromRail,
    onInsertSnippet,
    openCompose,
    openForward,
    forwardIdentity,
    moveSelection,
    moveToFolder,
    moveToLabel,
    moveThreadTo,
    openMoveDialog,
    moveDialogScope,
    moveDialogCurrentScope,
    moveCurrentLabel,
    removeLabel,
    removeAllLabels,
    folderLabelId,
    openItem,
    openKnowledgeBase,
    addKnowledge,
    openReply,
    openSnippetPicker,
    pointerHoveredCommandItemRef,
    committedQuery,
    queryText,
    reconnectGmail,
    returnPanel,
    sampleMode,
    sampleThreadQuery,
    searchOpen,
    searchHistoryContact,
    searchParams,
    selectGmailFolder,
    selectedAccountEmail,
    selectedForAction,
    selectedItem,
    paletteSelectedItem,
    selectedMailThreadId,
    setCommandOpen,
    setCommandQuery,
    setComposeNotice,
    setDestination,
    setFocusedThreadMessage,
    setGmailActionError,
    setGoMenuOpen,
    setRelatedSelection,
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
    hasDiscardedDraftBatch,
    discardedDraftRestoreFailed,
    updateParams,
    createEventRequest,
    referencePhoneHomeBar = false,
    floatingMailShell,
    railHidden = false,
    viewerId,
    weekStartsOn,
    updateThreadTriage,
  } = useMailWorkspaceController();
  // The palette closes as soon as a command runs. Keep its confirmation
  // mounted only while the same account and draft are still open.
  const [unshareTarget, setUnshareTarget] = useState<{
    account: typeof gmailAccountEmail;
    draftId: string;
  } | null>(null);
  const unshareDraftOpen = Boolean(
    composeOpen &&
    unshareTarget &&
    unshareTarget.account === gmailAccountEmail &&
    unshareTarget.draftId === localDraftId,
  );
  useEffect(() => {
    if (unshareTarget && !unshareDraftOpen) setUnshareTarget(null);
  }, [unshareTarget, unshareDraftOpen]);
  useMailComposePrefetch(destination === "mail");
  useMailSettingsPrefetch();
  useMailThreadPrefetch(destination === "mail");
  useMailAccountPreferencesSync(viewerId);
  const accountPreferences = useAccountPreferences();
  useRowLongPressSelect();
  useMailTabTitle({
    account: gmailAccountEmail,
    subject: threadId ? selectedItem?.subject : null,
    searching: searchOpen,
    query: committedQuery,
    listName: draftsFolderOpen
      ? t("mail.workspace.draftsTitle")
      : mailListTabName({
          folderId,
          folderTitle: activeFolderTitle,
          allMailBrowserTitle: t("mail.workspace.folderAllMailBrowserTitle"),
          activeSplitName: (() => {
            const split = splits?.find((item) => item.id === activeSplitId);
            return split ? splitLabel(split) : null;
          })(),
          inboxName: t("mail.workspace.folderInbox"),
        }),
  });
  // B (Create Event) on a highlighted conversation asks through the URL; open
  // the composer then clear the request so a reload does not reopen it.
  useEffect(() => {
    if (!createEventRequest) return;
    setCreateEventPrefill(
      composeDraft.subject || composeDraft.body
        ? { title: composeDraft.subject, description: composeDraft.body }
        : null,
    );
    setCreateEventOpen(true);
    updateParams({ createEvent: null });
  }, [createEventRequest, updateParams, composeDraft]);
  // The standalone settings page cannot host the account overlay, so its Add Accounts
  // row sends `?addAccounts=1` here; open the overlay once and clear the request.
  useEffect(() => {
    if (searchParams.get("addAccounts") !== "1") return;
    setPanel("settings");
    setAddAccountsOpen(true);
    reportAccountLinkError(searchParams.get("oauthError"));
    updateParams({ addAccounts: null, oauthError: null });
  }, [searchParams, setPanel, updateParams]);
  useEffect(() => {
    const callbackError = readConnectionOAuthCallbackError(searchParams);
    if (!callbackError) return;
    setPanel("settings");
    setAddAccountsOpen(true);
    reportAccountLinkError(callbackError.error, callbackError.account);
    updateParams({ oauth_error: null, oauth_account: null });
  }, [searchParams, setPanel, updateParams]);
  const settingsPanelShown = activePanel === "settings";
  const settingsPanelWasShown = useRef(settingsPanelShown);
  useEffect(() => {
    if (settingsPanelWasShown.current && !settingsPanelShown) {
      setAddAccountsOpen(false);
      clearAccountLinkError();
    }
    settingsPanelWasShown.current = settingsPanelShown;
  }, [settingsPanelShown]);
  useMailComposePopoutRequest({
    composeOpen,
    threadId,
    threadMessages,
    focusedThreadMessage,
    dataSource: data?.source,
    gmailAccountEmail,
    showTrashedMessageMarkers: !searchOpen && folderId !== "trash",
    mode: searchParams.get("composeMode"),
    messageId: searchParams.get(COMPOSE_POPOUT_MESSAGE_PARAM),
    openForward,
    openReply,
    clearMode: () =>
      updateParams({ composeMode: null, [COMPOSE_POPOUT_MESSAGE_PARAM]: null }),
  });
  const location = useLocation();
  const undoAwaitingSearch = useRef<{
    undo: Parameters<typeof undoBulkAction>[0];
    from: string;
  } | null>(null);
  useLayoutEffect(() => {
    const waiting = undoAwaitingSearch.current;
    if (!waiting || (!searchOpen && waiting.from === location.key)) return;
    undoAwaitingSearch.current = null;
    // Restoring the selection flushes router state, which must wait for the Search commit.
    queueMicrotask(() => undoBulkAction(waiting.undo));
  }, [searchOpen, location.key, undoBulkAction]);
  const phoneViewport = usePhoneViewportQuery();
  const duoViewport = useDuoViewport();
  const compactOrDuoViewport = useCompactOrDuoViewport();
  const contactDocked =
    useDockedContactPanel() &&
    destination === "mail" &&
    activePanel === "contact";
  const previousPhoneRef = useRef(phoneViewport);
  const foldedContactPanelRef = useRef<FoldedContactPanel>(null);
  const folderPaneIsOpen = folderPaneOpen({ overlayOpen: labelPaneOpen });
  const resolveFolderPaneOpener = useFocusOpener();
  const folderPaneOpenerRef = useRef<HTMLElement | null>(null);
  const folderPaneWasOpenRef = useRef(false);
  useLayoutEffect(() => {
    if (labelPaneOpen && !folderPaneWasOpenRef.current)
      folderPaneOpenerRef.current = resolveFolderPaneOpener();
    if (!labelPaneOpen && folderPaneWasOpenRef.current) {
      restoreFocusToOpener(folderPaneOpenerRef.current);
      folderPaneOpenerRef.current = null;
    }
    folderPaneWasOpenRef.current = labelPaneOpen;
  }, [labelPaneOpen, resolveFolderPaneOpener]);
  const closeAskAi = useCallback(() => {
    const pushed =
      location.state &&
      typeof location.state === "object" &&
      (location.state as { mailOverlayPushed?: unknown }).mailOverlayPushed ===
        "askAi";
    if (pushed) {
      void navigate(-1);
      return;
    }
    updateParams({ askAi: "0" });
  }, [location.state, navigate, updateParams]);
  const updateAskAiThread = useCallback(
    (chatThreadId: string | null, replace: boolean) => {
      const pushed = location.state?.mailOverlayPushed === "askAi";
      updateParams(
        { [ASK_AI_THREAD_PARAM]: chatThreadId },
        replace || pushed,
        undefined,
        false,
        pushed ? { mailOverlayPushed: "askAi" } : undefined,
      );
    },
    [location.state, updateParams],
  );
  const closeContextOverlay = useCallback(() => {
    const pushed =
      location.state &&
      typeof location.state === "object" &&
      (location.state as { mailOverlayPushed?: unknown }).mailOverlayPushed ===
        "contact";
    if (pushed) {
      void navigate(-1);
      return;
    }
    updateParams({ panel: null });
  }, [location.state, navigate, updateParams]);
  useEffect(() => {
    const wasPhone = previousPhoneRef.current;
    previousPhoneRef.current = phoneViewport;
    const result = contactPanelViewportChange({
      wasPhone,
      isPhone: phoneViewport,
      threadId,
      panel: searchParams.get("panel"),
      folded: foldedContactPanelRef.current,
    });
    foldedContactPanelRef.current = result.folded;
    if (result.update) updateParams(result.update, true);
  }, [phoneViewport, threadId, searchParams, updateParams]);
  const phoneContactOpen =
    phoneViewport &&
    Boolean(threadId) &&
    searchParams.get("panel") === "contact";
  const duoContextOpen =
    duoViewport &&
    !contactDocked &&
    (searchParams.get("panel") === "contact" ||
      searchParams.get("panel") === "calendar");
  useEffect(() => {
    if (!phoneContactOpen && !duoContextOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      closeContextOverlay();
      return true;
    };
    return pushKeyContext("overlay", onKey, { editable: true });
  }, [phoneContactOpen, duoContextOpen, closeContextOverlay]);
  useEffect(() => {
    const toggle = () => {
      if (askAiOpen) {
        closeAskAi();
        return;
      }
      updateParams({ askAi: "1" }, false, undefined, false, {
        mailOverlayPushed: "askAi",
      });
    };
    window.addEventListener(PHONE_ASK_AI_EVENT, toggle);
    return () => window.removeEventListener(PHONE_ASK_AI_EVENT, toggle);
  }, [askAiOpen, closeAskAi, updateParams]);
  const createLabelMutation = useActionMutation("create-gmail-label");
  const postThreadCommentMutation = useActionMutation(
    "post-mail-thread-comment",
  );
  const threadCommentsQuery = useActionQuery(
    "list-mail-thread-comments",
    { threadId: threadId ?? "", accountEmail: gmailAccountEmail ?? undefined },
    { enabled: Boolean(threadId) },
  );
  const submitThreadComment = (body: string) => {
    if (!threadId) return Promise.resolve();
    return postThreadCommentMutation
      .mutateAsync({
        threadId,
        body,
        accountEmail: gmailAccountEmail ?? undefined,
      })
      .then((comment) => {
        void threadCommentsQuery.refetch();
        return comment;
      });
  };
  const createLabelForThread = async (name: string) => {
    if (!gmailAccountEmail) return;
    return createLabelMutation
      .mutateAsync({ accountEmail: gmailAccountEmail, name })
      .then(async (created) => {
        if (bulkLabelItems) await changeBulkLabel(created.id, name);
        else await changeGmailLabel(created.id, name);
      });
  };
  const createMoveLabelForThread = async (name: string) => {
    if (!gmailAccountEmail) throw new Error("No connected account");
    const created = await createLabelMutation.mutateAsync({
      accountEmail: gmailAccountEmail,
      name,
    });
    await moveThreadTo({ role: "user", labelId: created.id, name });
  };
  const senderControls = useSenderControls(
    gmailAccountEmail,
    unsubscribeBulkAction,
  );
  const unsubscribeShortcutMessage =
    threadId && threadMessages
      ? (threadMessages.find(
          (message) =>
            focusedThreadMessage?.threadId === threadId &&
            message.id === focusedThreadMessage.messageId,
        ) ?? threadMessages.at(-1))
      : undefined;
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isUnsubscribeShortcut(event, isMailEditableTarget(event.target)))
        return;
      const listUnsubscribe = unsubscribeShortcutMessage?.listUnsubscribe;
      const senderEmail = unsubscribeShortcutMessage?.fromEmail.trim() ?? "";
      if (
        !listUnsubscribe ||
        !senderEmail ||
        !gmailAccountEmail ||
        senderEmail.toLowerCase() === gmailAccountEmail.trim().toLowerCase() ||
        destination !== "mail" ||
        commandOpen ||
        composeOpen ||
        draftsFolderOpen ||
        labelPaneOpen ||
        Boolean(labelDialogThread) ||
        goMenuOpen ||
        keyboardHelpOpen ||
        activePanel === "settings" ||
        !canEditMail ||
        data?.source !== "gmail"
      )
        return;
      event.preventDefault();
      senderControls.unsubscribe({
        sender: senderEmail,
        listUnsubscribe,
        listUnsubscribePost:
          unsubscribeShortcutMessage.listUnsubscribePost === true,
      });
    };
    return registerKeyHandler(handler, { skipWhenOverlayOpen: true });
  }, [
    unsubscribeShortcutMessage,
    gmailAccountEmail,
    destination,
    commandOpen,
    composeOpen,
    draftsFolderOpen,
    labelPaneOpen,
    labelDialogThread,
    goMenuOpen,
    keyboardHelpOpen,
    activePanel,
    canEditMail,
    data?.source,
    senderControls.unsubscribe,
  ]);
  const { copyCurrentLocation, locationCopyNotice, dismissLocationCopyNotice } =
    useCurrentLocationCopy(gmailAccountEmail);
  const selectGmailAccount = useCallback(
    (email: string) => {
      if (email.toLowerCase() === gmailAccountEmail?.toLowerCase())
        goToAccountHome();
      else changeGmailAccount(email);
    },
    [changeGmailAccount, gmailAccountEmail, goToAccountHome],
  );
  const openAddAccounts = useCallback(() => {
    setAddAccountsOpen(true);
  }, []);
  useEffect(() => {
    if (sampleMode) return;
    const handler = (event: KeyboardEvent) => {
      if (isAddAccountShortcut(event, navigator.platform)) {
        event.preventDefault();
        if (event.repeat && !isMailEditableTarget(event.target)) return;
        if (goMenuOpen) setGoMenuOpen(false);
        if (keyboardHelpOpen) setKeyboardHelpOpen(false);
        if (commandOpen) closeCommandPalette();
        openAddAccounts();
        return;
      }
      const index = accountShortcutIndex(
        event,
        navigator.platform,
        navigator.appVersion,
      );
      if (index === null) return;
      // Reserved account positions also suppress the browser when no account
      // occupies that position. Ordinary text-editing chords are unaffected.
      event.preventDefault();
      if (event.repeat && !isMailEditableTarget(event.target)) return;
      const account = accountChoices?.[index];
      if (!account) return;
      setAddAccountsOpen(false);
      if (commandOpen) closeCommandPalette();
      selectGmailAccount(account.email);
    };
    return registerKeyHandler(handler, { editable: true });
  }, [
    sampleMode,
    accountChoices,
    selectGmailAccount,
    openAddAccounts,
    setAddAccountsOpen,
    goMenuOpen,
    setGoMenuOpen,
    keyboardHelpOpen,
    setKeyboardHelpOpen,
    commandOpen,
    closeCommandPalette,
  ]);
  const { pendingNewConversation, acknowledgeNewConversation } =
    usePendingNewConversation();
  const onboardingAccountEmail = gmailAccountEmail?.trim().toLowerCase();
  const [commandReminderTarget, setCommandReminderTarget] = useState<
    InboxThreadItem | InboxThreadItem[] | null
  >(null);
  const commandReminderTargetRef = useRef(commandReminderTarget);
  useEffect(() => {
    if (commandReminderTarget)
      commandReminderTargetRef.current = commandReminderTarget;
  }, [commandReminderTarget]);
  const closeCommandReminder = useCallback(
    () => setCommandReminderTarget(null),
    [],
  );
  const restoreCommandReminder = useCallback(() => {
    const target = commandReminderTargetRef.current;
    if (target) setCommandReminderTarget(target);
  }, []);
  useModalHistoryEntry(
    Boolean(commandReminderTarget),
    closeCommandReminder,
    restoreCommandReminder,
  );
  const [commandReminderSnooze, setCommandReminderSnooze] = useState(false);
  useEffect(() => {
    commandReminderTargetRef.current = null;
    setCommandReminderTarget(null);
  }, [gmailAccountEmail, destination]);
  const pickerAccountRef = useRef(gmailAccountEmail);
  useEffect(() => {
    const previous = pickerAccountRef.current;
    pickerAccountRef.current = gmailAccountEmail;
    if (!previous || previous === gmailAccountEmail) return;
    setLabelDialogThread(null);
    setLabelDialogMode("label");
    setBulkLabelItems(null);
    setGmailActionError("");
    setRawDataThreadId(null);
  }, [
    gmailAccountEmail,
    setLabelDialogThread,
    setLabelDialogMode,
    setBulkLabelItems,
    setGmailActionError,
  ]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        isMailLabEnabled("popoutAndCelebration") &&
        destination === "mail" &&
        event.shiftKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key.toLowerCase() === "c" &&
        !composeOpen &&
        !commandOpen &&
        !isMailEditableTarget(event.target)
      ) {
        event.preventDefault();
        openComposePopoutWindow();
        return;
      }
      const handleReminder = () => {
        if (
          destination !== "mail" ||
          commandOpen ||
          (composeOpen && !composeInThread) ||
          draftsFolderOpen ||
          labelPaneOpen ||
          labelDialogThread ||
          goMenuOpen ||
          keyboardHelpOpen ||
          commandReminderTarget ||
          activePanel === "settings" ||
          (!canEditMail && data?.source !== "sample")
        )
          return;
        // The reader owns plain H in an open conversation. Its own picker must
        // not be accompanied by a second workspace picker.
        if (threadId && !event.metaKey && !event.ctrlKey) return;
        const target = event.target instanceof Element ? event.target : null;
        const atRoot = event.target === document.body;
        const inList = Boolean(
          target?.closest(
            ".mail-density-list, .compiled-inbox-list, .mail-inbox-header",
          ),
        );
        const inThread = Boolean(
          target?.closest(
            ".mail-thread-content-region, .mail-thread-header, .mail-thread-toolbar, .mail-thread-inbox > button, .mail-thread-detail-back > button, [data-thread-message-focus]",
          ),
        );
        const targets = getWorkspaceReminderTargets(event, {
          platform: navigator.platform.includes("Mac") ? "mac" : "other",
          blocked: Boolean(
            target?.closest('[role="dialog"], [role="menu"], [role="listbox"]'),
          ),
          editable: isMailEditableTarget(event.target),
          // highlighted conversation even before the reader has clicked or
          // keyed into the list. Without that, H did nothing on a freshly
          // loaded inbox that already showed a highlighted row.
          scopeAvailable: threadId
            ? inThread || atRoot
            : inList ||
              (atRoot &&
                (listKeyboardFocused ||
                  Boolean(keyboardHighlightedThreadId) ||
                  Boolean(selectedItem))),
          activeThreadId: threadId,
          selectedItem,
          visibleItems: filteredItems,
          highlightedThreadId: keyboardHighlightedThreadId,
          selectedThreadIds: selectedForAction.selectedThreadIds,
        });
        if (!targets) return;
        event.preventDefault();
        setCommandReminderSnooze(true);
        setCommandReminderTarget(targets);
      };
      handleReminder();
      // Suppress reserved browser commands after the workspace action has run.
      if (
        isMailReservedBrowserShortcut(
          event,
          navigator.platform.includes("Mac") ? "mac" : "other",
        )
      )
        event.preventDefault();
    };
    return registerKeyHandler(handler, { editable: true });
  }, [
    destination,
    commandOpen,
    composeOpen,
    draftsFolderOpen,
    labelPaneOpen,
    labelDialogThread,
    goMenuOpen,
    keyboardHelpOpen,
    commandReminderTarget,
    activePanel,
    canEditMail,
    data?.source,
    threadId,
    selectedItem,
    filteredItems,
    keyboardHighlightedThreadId,
    selectedForAction,
    listKeyboardFocused,
  ]);
  // C in the snippets folder creates a snippet instead of composing mail. The
  // capture phase keeps the composer shortcut from also seeing the key.
  useEffect(() => {
    if (
      folderId !== "snippets" ||
      destination !== "mail" ||
      composeOpen ||
      commandOpen ||
      snippetCreateSource
    )
      return;
    const handler = (event: KeyboardEvent) => {
      if (!isSnippetCreateShortcut(event, folderId)) return;
      event.preventDefault();
      window.dispatchEvent(new Event(CREATE_SNIPPET_EVENT));
    };
    return registerKeyHandler(handler, {
      priority: 10,
      skipWhenOverlayOpen: true,
    });
  }, [folderId, destination, composeOpen, commandOpen, snippetCreateSource]);
  useEffect(() => {
    if (
      !copyCommandsLab ||
      destination !== "mail" ||
      composeOpen ||
      commandOpen ||
      draftsFolderOpen ||
      labelPaneOpen ||
      labelDialogThread ||
      goMenuOpen ||
      keyboardHelpOpen ||
      commandReminderTarget ||
      activePanel === "settings" ||
      rawDataThreadId !== null
    )
      return;
    const handler = (event: KeyboardEvent) => {
      if (
        event.key !== "|" ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        event.isComposing
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        isMailEditableTarget(event.target) ||
        target?.closest('[role="dialog"], [role="menu"], [role="listbox"]')
      )
        return;
      const targetThreadId =
        threadId ||
        keyboardHighlightedThreadId ||
        selectedItem?.threadId ||
        null;
      if (!targetThreadId) return;
      if (mailSource === "gmail") {
        if (!gmailAccountEmail) return;
      } else if (mailSource !== "sample") {
        return;
      }
      event.preventDefault();
      setRawDataThreadId(targetThreadId);
    };
    return registerKeyHandler(handler);
  }, [
    copyCommandsLab,
    destination,
    composeOpen,
    commandOpen,
    draftsFolderOpen,
    labelPaneOpen,
    labelDialogThread,
    goMenuOpen,
    keyboardHelpOpen,
    commandReminderTarget,
    activePanel,
    rawDataThreadId,
    threadId,
    keyboardHighlightedThreadId,
    selectedItem,
    gmailAccountEmail,
    mailSource,
  ]);
  const railBack = railBackTarget({
    composeOpen,
    composeInThread,
    draftOpenInThread,
    canMoveBackStack,
    threadId,
    folderId,
  });
  const { sendAndDone } = useMailSettings();
  // The show/hide preference is server-backed (see `useMailQuickTips`), so the
  // bar's dismiss button and the palette command share the agent's setting.
  const { enabled: quickTipsEnabled, setEnabled: setQuickTipsEnabled } =
    useMailQuickTips();
  useMailWorkflowSettings();
  const settingsDialogOpen = useSettingsDialogOpen();
  const toggleQuickTips = () => setQuickTipsEnabled(!quickTipsEnabled);
  // The help table reflects what this account can actually do: sending that
  // also files the thread, and calendar AI actions that need AI access.
  const keyboardHelpAvailability = {
    demoAccount: sampleMode,
    gmail: data?.source === "gmail",
    sendAndDone,
    aiFeatures: !sampleMode || localAssistantAccessState.enabled,
    sharing: data?.source === "gmail" || sharingLab,
    comments: data?.source === "gmail" || sharingLab,
  };
  // Quick Tips bar: offline and provider notices take priority over the tips bar, so only one
  // bottom bar is ever shown.
  const snippetList = folderId === "snippets";
  // The drawer's Inbox row shows the inbox total and the separated-splits
  // sublabel (S-CHROME-2): totals come from the inbox splits the tabs render,
  // and only for a connected mailbox.
  const inboxTotal = inboxDrawerCount(splits, gmailAccountEmail);
  const otherTotal = splitDrawerCount(splits, "other", gmailAccountEmail);
  const unifiedInboxSetting = Boolean(
    splits?.some((split) => split.id === "inbox"),
  );
  const gmailLabels = gmailLabelsQuery.data?.labels;
  const labelCatalog = useMemo(
    () => gmailLabels?.map(toLabelCatalogEntry),
    [gmailLabels],
  );
  const inboxList =
    !snippetList &&
    (folderId == null ||
      folderId === "" ||
      folderId === "inbox" ||
      folderId === "important" ||
      folderId === "other" ||
      splits.some((split) => split.id === folderId));
  const shownSyncError = mailStatusSyncError(
    data?.sync,
    localFirstEnabled ? localInbox.data?.sync : undefined,
  );
  const selectedAccountDisabled =
    connectionQuery.data?.accounts.find(
      (account) =>
        account.accountEmail.trim().toLowerCase() ===
        gmailAccountEmail?.trim().toLowerCase(),
    )?.status === "disabled";
  const statusBarKind = mailStatusBarKind({
    online,
    accountDisabled: selectedAccountDisabled,
    providerUnreachable:
      data?.connection.status === "connected" &&
      data.connection.availability === "offline",
    ...(shownSyncError.syncErrorCode !== undefined
      ? { syncErrorCode: shownSyncError.syncErrorCode }
      : mailSyncPhase === "paused-retrying"
        ? { syncErrorCode: "gmail_rate_limited" }
        : {}),
    ...(shownSyncError.syncErrorSource !== undefined
      ? { syncErrorSource: shownSyncError.syncErrorSource }
      : {}),
  });
  const quickTipsState = mailQuickTipsStateFromWorkspace({
    quickTipsEnabled,
    destination,
    threadId,
    threadDone: selectedItem ? isDoneListItem(selectedItem) : false,
    composeOpen: composeOpen && (!composeInThread || composeFocused),
    commandOpen,
    askAiOpen,
    searchOpen,
    queryText,
    calendarOpen: destination === "calendar",
    inboxList,
    snippetList,
    listKeyboardFocused,
    inboxComplete,
    filteredItemCount: filteredItems.length,
  });
  const inline = isInlineEmbed(searchParams);
  const quickTipsContext = mailQuickTipsContext(quickTipsState);
  const quickTipsBar =
    !inline &&
    !touchOnlyInput &&
    (!house ||
      !inboxList ||
      listKeyboardFocused ||
      quickTipsContext !== "inbox-thread-list") &&
    !keyboardHelpOpen &&
    folderId !== "knowledge-base" &&
    (!native || quickTipsLab) &&
    mailQuickTipsVisible(quickTipsState) &&
    !settingsDialogOpen &&
    !statusBarKind ? (
      <QuickTipsBar context={quickTipsContext} onClose={toggleQuickTips} />
    ) : null;
  const createCalendarEvent = async (draft: CalendarCreateEventPayload) =>
    createLocalCalendarEvent({
      title: draft.title,
      startsAt: draft.startAt,
      endsAt: draft.endAt,
      ...(draft.location ? { location: draft.location } : {}),
      ...(draft.description ? { description: draft.description } : {}),
      ...(draft.recurrence ? { recurrence: draft.recurrence } : {}),
    });
  const inboxRoot =
    destination === "mail" && (!folderId || folderId === "inbox");
  const composeShellOpen =
    composeOpen && (phoneViewport || !composeClosedForSend);
  // The sheet unmounts before navigation finishes after a phone send.
  const composeVisible = composeShellOpen && !(phoneViewport && !localCompose);
  const phoneHomeBarVisible =
    !threadId &&
    !composeVisible &&
    !searchOpen &&
    activePanel !== "settings" &&
    (destination === "calendar" || !folderId || folderId === "inbox");
  const phoneDrawerNav =
    phoneShell && !referencePhoneHomeBar && !floatingMailShell;
  const floatingShellVisible =
    !threadId && !composeVisible && !askAiOpen && activePanel !== "settings";
  const calendarEnabled = canOpenMailCalendar(searchParams, calendarLab);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [duoCorner, setDuoCorner] = useState(false);
  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    if (inline || !phoneViewport || !workspace) {
      setDuoCorner(false);
      return;
    }
    const measure = () => {
      const corner = getComputedStyle(workspace).getPropertyValue(
        "--agent-native-duo-corner-width",
      );
      setDuoCorner(Number.parseFloat(corner) > 0);
    };
    measure();
    const observer = new MutationObserver(measure);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style"],
    });
    observer.observe(document.head, { childList: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [inline, phoneViewport]);
  const duoInboxHeader =
    duoCorner &&
    floatingMailShell &&
    inboxRoot &&
    !searchOpen &&
    !composeVisible &&
    !askAiOpen &&
    activePanel !== "settings" &&
    selectedForAction.selectedThreadIds.size === 0;

  const [narrowReadingLayout, setNarrowReadingLayout] = useState(false);
  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    const main = workspace?.querySelector(".mail-workspace-main");
    if (!workspace || !main || destination !== "mail") return;
    const measure = () => {
      const workspaceBounds = workspace.getBoundingClientRect();
      const mainBounds = main.getBoundingClientRect();
      const rtl = getComputedStyle(workspace).direction === "rtl";
      const availableWidth = rtl
        ? mainBounds.right - workspaceBounds.left
        : workspaceBounds.right - mainBounds.left;
      setNarrowReadingLayout(availableWidth < 1300);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(workspace);
    observer.observe(main);
    return () => observer.disconnect();
  }, [destination]);
  const drawerPreviewRef = useRef<HTMLDivElement>(null);
  const [drawerOpenedBySwipe, setDrawerOpenedBySwipe] = useState(false);
  const inboxEdgeSwipe =
    !inline &&
    phoneViewport &&
    phoneHomeBarVisible &&
    destination === "mail" &&
    !folderPaneIsOpen &&
    !folderPaneDocked &&
    !commandOpen &&
    !askAiOpen;
  useEdgeSwipeBack(
    drawerPreviewRef,
    inboxEdgeSwipe,
    () => {
      setDrawerOpenedBySwipe(true);
      setLabelPaneOpen(true);
    },
    { surfaceRef: workspaceRef, drawer: true },
  );
  useEffect(() => {
    if (!folderPaneIsOpen) setDrawerOpenedBySwipe(false);
  }, [folderPaneIsOpen]);
  const mobileChromeScrollHideActive =
    !inline &&
    phoneViewport &&
    destination === "mail" &&
    !threadId &&
    !composeOpen &&
    !searchOpen &&
    !askAiOpen &&
    !commandOpen &&
    !folderPaneIsOpen &&
    !settingsDialogOpen &&
    activePanel !== "settings" &&
    selectedForAction.selectedThreadIds.size === 0;
  const mobileChromeHidden = useMobileScrollChromeHidden({
    active: mobileChromeScrollHideActive,
    resetKey: `${destination}:${folderId}:${activeSplitId}`,
  });
  const connectedPhoneAccounts =
    accountChoices?.filter((account) => account.status === "connected") ?? [];
  const currentPhoneAccountIndex = connectedPhoneAccounts.findIndex(
    (account) =>
      account.email.toLowerCase() === gmailAccountEmail?.toLowerCase(),
  );
  const nextPhoneAccount =
    !sampleMode && connectedPhoneAccounts.length > 1
      ? connectedPhoneAccounts[
          (currentPhoneAccountIndex + 1) % connectedPhoneAccounts.length
        ]
      : undefined;
  const replyVoiceRequest = useMemo(() => ({ current: 0 }), [threadId]);
  const revealAccountSettings = () => {
    setGoMenuOpen(false);
    setKeyboardHelpOpen(false);
    setPanel("settings");
    setAccountRevealRequest((request) => request + 1);
  };

  const workspace = (
    <div
      ref={workspaceRef}
      tabIndex={-1}
      data-mail-inline={inline ? "true" : undefined}
      data-collapse-reading-contact={
        destination === "mail" &&
        Boolean(threadId) &&
        !contactDocked &&
        narrowReadingLayout
          ? ""
          : undefined
      }
      data-inbox-edge-swipe={inboxEdgeSwipe || undefined}
      data-phone-contact={
        threadId && searchParams.get("panel") === "contact" ? "open" : undefined
      }
      data-floating-mail-shell={floatingMailShell || undefined}
      data-duo-corner={duoCorner || undefined}
      data-duo-inbox-header={duoInboxHeader || undefined}
      data-mobile-chrome-hidden={
        phoneViewport ? (mobileChromeHidden ? "true" : "false") : undefined
      }
      data-mail-rail-hidden={railHidden || undefined}
      data-phone-drawer-nav={phoneDrawerNav ? "true" : undefined}
      data-phone-inbox-root={
        phoneDrawerNav && phoneHomeBarVisible && destination === "mail"
          ? "true"
          : undefined
      }
      data-contact-docked={contactDocked || undefined}
      data-duo-context={duoContextOpen ? "open" : undefined}
      data-duo-layout={duoViewport ? "true" : undefined}
      data-inbox-shell={searchParams.get("shell") === "gen" ? "gen" : "patched"}
      data-mail-cache-state={
        sampleMode
          ? undefined
          : localFirstEnabled
            ? localInbox.snapshot.status
            : "disabled"
      }
      data-mail-config-revision={
        !localFirstEnabled
          ? undefined
          : localInbox.snapshot.configuration.settings.revision
      }
      data-mail-list-complete={
        !localFirstEnabled
          ? undefined
          : data?.sync?.coverage === "complete"
            ? "true"
            : "false"
      }
      data-mail-cache-history-id={
        localFirstEnabled
          ? (localInbox.snapshot.historyId ?? undefined)
          : undefined
      }
      data-mail-search-open={searchOpen || undefined}
      data-mail-quick-tips-visible={quickTipsBar ? "true" : undefined}
      {...houseAppRoot}
      {...shellRootPart}
      className={`mail-workspace relative ${isDark ? "dark" : ""} flex h-dvh min-h-0 w-full overflow-hidden bg-background text-foreground`}
    >
      <MailReminderDefaultsBridge />
      {!inline ? (
        <>
          <PhoneHomeBar
            destination={destination}
            visible={
              floatingMailShell ? floatingShellVisible : phoneHomeBarVisible
            }
            inboxRoot={inboxRoot}
            referenceHomeBar={referencePhoneHomeBar}
            scrollHidden={mobileChromeHidden}
            actionsInList={duoInboxHeader}
            showFloatingCalendar={!house && (touchTabletPortrait || phoneShell)}
            floating={
              floatingMailShell
                ? {
                    accountEmail: sampleMode
                      ? null
                      : (gmailAccountEmail ?? null),
                    avatarUrl: accountChoices?.find(
                      (account) => account.email === gmailAccountEmail,
                    )?.avatarUrl,
                    onSwitchAccount: nextPhoneAccount
                      ? () => selectGmailAccount(nextPhoneAccount.email)
                      : undefined,
                    onOpenAccounts:
                      !nextPhoneAccount && !sampleMode && gmailAccountEmail
                        ? () => setPhoneAccountRequest((request) => request + 1)
                        : undefined,
                    searchOpen,
                    onBack:
                      destination === "mail" &&
                      folderId &&
                      folderId !== "inbox" &&
                      !searchOpen
                        ? goToInbox
                        : undefined,
                    onAskAi: () =>
                      window.dispatchEvent(new Event(PHONE_ASK_AI_EVENT)),
                    onCompose: () => openCompose(),
                    onOpenDrafts: () => goToDrafts(),
                  }
                : undefined
            }
            onMail={() => {
              if (destination !== "mail") navigateFromRail("mail");
              else if (
                floatingMailShell &&
                (searchOpen || (folderId && folderId !== "inbox"))
              )
                goToInbox();
              else if (labelPaneOpen) setLabelPaneOpen(false);
            }}
            onCalendar={() => navigateFromRail("calendar")}
            onSearch={() =>
              updateParams(
                { destination: "mail", thread: null, search: "1" },
                false,
              )
            }
            onOpenFolders={() => setLabelPaneOpen(true)}
            onOpenSettings={toggleSettingsPanel}
          />
          {phoneDrawerNav &&
          phoneHomeBarVisible &&
          destination === "mail" &&
          !sampleMode &&
          accountChoices?.length ? (
            <PhoneAccountSwitcher
              accounts={accountChoices}
              currentEmail={gmailAccountEmail}
              onSelectAccount={selectGmailAccount}
              onAddAccount={openAddAccounts}
            />
          ) : null}
          {!floatingMailShell && !railHidden ? (
            <LeftRail
              nativeCollapsed={nativeCollapsed}
              onNativeCollapsedChange={setNativeCollapsed}
              destination={destination}
              askAiOpen={askAiOpen}
              searchSurface={sampleMode && searchOpen}
              onToggleAskAi={() => {
                if (askAiOpen) {
                  closeAskAi();
                  return;
                }
                if (compactOrDuoViewport) {
                  updateParams({ askAi: "1" }, false, undefined, false, {
                    mailOverlayPushed: "askAi",
                  });
                  return;
                }
                updateParams({ askAi: "1" });
              }}
              onNavigate={navigateFromRail}
              folderSwitcherOpen={folderPaneIsOpen}
              onToggleFolderSwitcher={() => {
                setLabelPaneOpen((open) => !open);
              }}
              onToggleSettings={toggleSettingsPanel}
              settingsOpen={activePanel === "settings"}
              showBackArea={railBack !== null}
              onBack={() => {
                if (railBack === "compose") requestComposeClose();
                else if (railBack === "history") void navigate(-1);
                else if (railBack === "thread") closeThread();
                else goToInbox();
              }}
            />
          ) : null}

          {threadId && searchParams.get("panel") === "contact" ? (
            <Button
              variant="ghost"
              type="button"
              className="mail-phone-contact-close"
              aria-label={t("mail.navigation.close")}
              onClick={closeContextOverlay}
            >
              <IconX aria-hidden="true" />
            </Button>
          ) : null}
          {duoContextOpen ? (
            <Button
              variant="ghost"
              type="button"
              className="mail-duo-context-close"
              aria-label={t("mail.navigation.close")}
              onClick={closeContextOverlay}
            >
              <IconX aria-hidden="true" />
            </Button>
          ) : null}
          <ModStoreHost
            onAskAgent={(prompt) => {
              updateParams({ askAi: "1", mods: null, mod: null });
              sendToAgentChat({
                message: prompt,
                chatTarget: "local",
                newTab: true,
                openSidebar: false,
                submit: false,
              });
            }}
          />
          {askAiOpen ? (
            <LazyChunkErrorBoundary
              fallback={<AskAiDockFailureShell onClose={closeAskAi} />}
            >
              <Suspense
                fallback={
                  <AskAiDockLoadingShell
                    overlay={compactOrDuoViewport}
                    onClose={closeAskAi}
                  />
                }
              >
                <AskAiDock
                  chatThreadId={searchParams.get(ASK_AI_THREAD_PARAM)}
                  onChatThreadChange={updateAskAiThread}
                  onOpenMailLink={(path) => {
                    const mod = new URL(
                      path,
                      window.location.origin,
                    ).searchParams.get("mod");
                    if (mod) updateParams({ mod });
                    else
                      void navigate(keepAskAiOpen(path, location.search, true));
                  }}
                  pendingNewConversation={pendingNewConversation}
                  onPendingNewConversationHandled={acknowledgeNewConversation}
                  onClose={closeAskAi}
                  writeWithAiRequest={writeWithAiRequest}
                  onOpenKnowledgeBase={openKnowledgeBase}
                  openThreadId={threadId || null}
                  onInsertDraft={insertDraftSuggestion}
                  online={online}
                />
              </Suspense>
            </LazyChunkErrorBoundary>
          ) : null}

          <MailLabelPane
            swipePreviewRef={inboxEdgeSwipe ? drawerPreviewRef : undefined}
            openedBySwipe={drawerOpenedBySwipe}
            openedByShortcut={phoneViewport && goMenuDrawerOpen}
            overlay={!folderPaneDocked}
            focusOnOpen={!folderPaneDocked}
            accountOpenRequest={phoneAccountRequest}
            onOpenFolders={() => setLabelPaneOpen(true)}
            destination={destination}
            calendarEnabled={calendarEnabled}
            onNavigateMail={() => {
              setLabelPaneOpen(false);
              if (destination !== "mail") navigateFromRail("mail");
            }}
            onNavigateCalendar={() => {
              setLabelPaneOpen(false);
              navigateFromRail("calendar");
            }}
            onOpenSearch={() => {
              setLabelPaneOpen(false);
              updateParams(
                { destination: "mail", thread: null, search: "1" },
                false,
              );
            }}
            railHidden={railHidden}
            onOpenSettings={() => {
              setLabelPaneOpen(false);
              toggleSettingsPanel();
            }}
            onOpenAccountSettings={revealAccountSettings}
            onDismissDocked={toggleFolderPane}
            open={folderPaneIsOpen || folderPaneDocked}
            onOpenChange={setLabelPaneOpen}
            isDemoAccount={sampleMode}
            accounts={
              accountChoices
                ? accountChoices.map((account) => ({
                    accountEmail: account.email,
                    status: account.status,
                    canWrite: account.status === "connected",
                    ...(account.avatarUrl
                      ? { avatarUrl: account.avatarUrl }
                      : {}),
                  }))
                : orderAccounts(
                    connectionQuery.data?.accounts ?? [],
                    (account) => account.accountEmail,
                    accountPreferences.accountOrder,
                  )
            }
            accountEmail={gmailAccountEmail ?? null}
            accountsLoading={
              !sampleMode &&
              !connectionQuery.isError &&
              (connectionQuery.isLoading ||
                (!gmailAccountEmail &&
                  connectionCheckInFlight(connectionQuery)))
            }
            accountsError={!sampleMode && connectionQuery.isError}
            onRetryAccounts={() => void connectionQuery.refetch()}
            labels={gmailLabelsQuery.data?.labels ?? []}
            canCreateLabels={canEditMail}
            onOpenLabelSettings={
              sampleMode || !gmailAccountEmail
                ? undefined
                : (create) => {
                    setLabelPaneOpen(false);
                    const path = settingsPagePath("mail-settings-labels");
                    void navigate(create ? `${path}?new-label=1` : path, {
                      state: { labelSettingsMailbox: gmailAccountEmail },
                    });
                  }
            }
            labelsLoading={resolveLabelPaneLoading({
              accountEmail: gmailAccountEmail,
              native,
              isLoading: gmailLabelsQuery.isLoading,
              isPending: gmailLabelsQuery.isPending,
            })}
            labelsError={gmailLabelsQuery.isError}
            labelsNeedsReconnect={
              actionErrorCode(gmailLabelsQuery.error) ===
                "gmail_reconnect_required" ||
              actionErrorCode(gmailLabelsQuery.error) ===
                "gmail_connection_unavailable"
            }
            onReconnect={reconnectGmail}
            activeFolder={folderId ?? (destination === "mail" ? "inbox" : null)}
            inboxTotal={inboxTotal}
            otherTotal={otherTotal}
            referenceDrawer={
              experienceProfile === "reference" && floatingMailShell
            }
            onSelectOtherSplit={() => goToSplit("other")}
            splitInboxSeparated={!unifiedInboxSetting}
            onAccountChange={selectGmailAccount}
            onConnect={connectGmail}
            onAddAccount={openAddAccounts}
            onSelectFolder={selectGmailFolder}
            onSelectDrafts={goToDrafts}
            onRetryLabels={() => void gmailLabelsQuery.refetch()}
          />
        </>
      ) : null}

      <MailWorkspaceMain
        inline={inline}
        onNotice={setComposeNotice}
        onOpenFolders={() => setLabelPaneOpen(true)}
        summaryScope={summaryScope}
        destination={destination}
        threadId={customViewDraftThread ? null : threadId}
        composeOpen={customViewDraftThread ? false : composeVisible}
        calendarDate={calendarDate}
        calendarView={calendarView}
        calendarSurface={calendarSurface}
        calendarWeekSurface={calendarWeekSurface}
        weekStartsOn={weekStartsOn}
        updateParams={updateParams}
        createLocalCalendarEvent={createLocalCalendarEvent}
        calendarNotice={calendarNotice}
        calendarUndoEventId={calendarUndoEventId}
        undoCalendarCreate={undoCalendarCreate}
        closeThread={closeThread}
        requestComposeClose={requestComposeClose}
        selectedItem={paletteSelectedItem ?? selectedItem}
        data={data}
        folderId={folderId}
        searchOpen={searchOpen}
        queryText={queryText}
        threadPresentation={threadPresentation}
        commandOpen={commandOpen}
        canEditMail={canEditMail}
        mailSource={mailSource}
        openForward={openForward}
        forwardIdentity={forwardIdentity}
        setFocusedThreadMessage={setFocusedThreadMessage}
        whisperAccountEmail={
          botWhisperEnabled && canEditMail ? gmailAccountEmail : undefined
        }
        botWhisperEnabled={botWhisperEnabled && canEditMail}
        onInsertBotWhisper={insertBotWhisper}
        openReply={openReply}
        ownAliases={localInbox.store?.getIdentityAliases()}
        threadMessages={threadMessages}
        sampleThreadQuery={sampleThreadQuery}
        gmailBodyLoadState={gmailBodyLoadState}
        retrySelectedThreadMetadata={retrySelectedThreadMetadata}
        mailSelectionSyncStatus={mailSelectionSyncStatus}
        syncMailSelectionState={syncMailSelectionState}
        selectedMailThreadId={selectedMailThreadId}
        gmailThreadQuery={gmailThreadQuery}
        updateThreadTriage={updateThreadTriage}
        localCompose={customViewDraftThread ? null : localCompose}
        composeInThread={composeInThread}
        composeDocked={composeDocked}
        splitReadingPane={splitReadingPane}
        unansweredQuestionsEnabled={unansweredQuestionsEnabled}
        replyDraftBody={composeDraft.body}
        replyDraftHtml={composeDraft.bodyHtml}
        sampleMode={sampleMode}
        sampleInboxLoading={sampleInboxLoading}
        draftsFolderOpen={draftsFolderOpen}
        draftsContent={draftsContent}
        inboxHeaderActions={
          <>
            {duoInboxHeader ? (
              <PhoneHomeActions
                onOpenFolders={() => setLabelPaneOpen(true)}
                onCompose={() => openCompose()}
                scrollHidden={mobileChromeHidden && !threadId}
              />
            ) : null}
            {folderId && inboxCategoryForFolder(folderId) ? (
              <MailInboxCategories
                activeFolder={folderId}
                onSelectFolder={selectGmailFolder}
              />
            ) : null}
          </>
        }
        inboxContent={inboxContent}
        onOpenCommand={() => setCommandOpen(true)}
        onUnsubscribeBulk={unsubscribeBulkAction}
        onCommentSubmit={threadId ? submitThreadComment : undefined}
        comments={threadCommentsQuery.data?.comments ?? NO_THREAD_COMMENTS}
        onMoveThread={moveSelection}
        onOpenLabel={(labelId) => {
          const label = gmailLabelsQuery.data?.labels.find(
            (entry: WorkspaceLabel) => entry.id === labelId,
          );
          if (!label) return;
          selectGmailFolder(`label:${label.id}`, gmailLabelQuery(label.name));
        }}
        labelCatalog={labelCatalog}
      />

      <MailStatusBar
        online={online}
        accountDisabled={selectedAccountDisabled}
        syncErrorCode={shownSyncError.syncErrorCode}
        syncErrorSource={shownSyncError.syncErrorSource}
        writeHeldCode={writeHeldCode}
        providerUnreachable={
          data?.connection.status === "connected" &&
          data.connection.availability === "offline"
        }
      />

      {quickTipsBar}

      <MailSignOutDialog t={t} control={signOut} />
      <MailWorkspaceNotification
        archiveUndoStore={archiveUndoStore}
        onDismissArchive={dismissArchiveUndo}
        onRetryArchiveVerification={retryArchiveVerification}
        onUndoArchive={(undo) => {
          const markedDone =
            !undo.isArchived &&
            !undo.toggle &&
            !undo.label &&
            !undo.move &&
            !undo.moveTo &&
            !undo.reminder &&
            !undo.reminderRemoved &&
            !undo.unsubscribeBulk;
          if (
            !markedDone ||
            !floatingMailShell ||
            house ||
            searchOpen ||
            !canUndoBulkAction(undo)
          )
            return undoBulkAction(undo);
          if (undoAwaitingSearch.current) return true;
          undoAwaitingSearch.current = { undo, from: location.key };
          updateParams(
            { destination: "mail", thread: null, search: "1" },
            false,
          );
          return true;
        }}
        localStandardNotification={localStandardNotification}
        onDismissPreview={() => updateParams({ notification: null })}
        composeNotice={composeNotice}
        composeNoticeKey={composeNoticeKey}
        composeOpen={composeOpen}
        onDismissNotice={() => setComposeNotice("")}
        hasDiscardedDraft={Boolean(discardedDraft) || hasDiscardedDraftBatch}
        onUndoDiscard={undoDiscard}
        discardRestoreFailed={discardedDraftRestoreFailed}
        replyRefreshFailed={replyRefreshFailed}
        onRetryReplyRefresh={retryReplyRefresh}
        onDismissReplyRefresh={dismissReplyRefresh}
        actionError={gmailActionError}
        onDismissActionError={() => setGmailActionError("")}
        onConnectGmail={connectGmail}
      />
      {accountMemory?.error ? (
        <MailNotification
          role="alert"
          message={`${t(accountMemory.failureKind === "save" ? "mail.workspace.accountRememberError" : "mail.workspace.accountRestoreError")} ${actionErrorMessage(accountMemory.error) ?? ""}`.trim()}
          onDismiss={accountMemory.dismissError}
          action={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={accountMemory.retry}
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          }
        />
      ) : null}

      {/* The create-event composer is mounted at workspace level and opens from
 the command palette, which is available on the mail view too. The
 calendar surface renders the save notice inline; on every other
 surface the same notice is reported through the workspace's shared
 notification slot so a save is never silent. */}
      {destination !== "calendar" && calendarNotice ? (
        <AutoDismissMailNotification
          message={calendarNotice}
          onDismiss={clearCalendarNotice}
          onUndo={
            calendarUndoEventId ? () => void undoCalendarCreate() : undefined
          }
          action={
            calendarUndoEventId ? (
              <Button
                variant="ghost"
                type="button"
                onClick={() => void undoCalendarCreate()}
              >
                {t("mail.compose.undo")}
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {locationCopyNotice ? (
        <MailNotification
          message={locationCopyNotice.message}
          role={locationCopyNotice.failed ? "alert" : "status"}
          onDismiss={dismissLocationCopyNotice}
        />
      ) : null}

      {senderControls.overlay}
      {sendFailureDialog}
      {detachedSendNotice}

      {inline ? null : !addAccountsOpen &&
        hideContextPaneForCompose({
          composeOpen: composeShellOpen,
          composeInThread,
          keyboardHelpOpen,
          goMenuOpen,
          panel: searchParams.get("panel"),
        }) ? (
        <ComposeContextPane composeRecipient={composeRecipient} />
      ) : (
        <MailWorkspaceContextPane
          accountChoices={accountChoices}
          hideEmptyContactPanel={folderId === "snippets"}
          suppressPassiveContactPanel={
            (compactOrDuoViewport ||
              floatingMailShell ||
              (house && !threadId && !searchParams.has("panel"))) &&
            !contactDocked &&
            !phoneContactOpen &&
            !duoContextOpen
          }
          accountsLoad={{
            isPending: connectionQuery.isLoading,
            isError: connectionQuery.isError,
            onRetry: () => {
              void connectionQuery.refetch();
            },
          }}
          goMenuOpen={goMenuOpen}
          unifiedInbox={Boolean(splits?.some((split) => split.id === "inbox"))}
          splitSettingsContent={splitSettingsContent}
          splitSettingsDirty={splitSettingsDirty}
          splitSettingsSaving={splitSettingsSaving}
          calendarPanel={{
            ...calendarSurface,
            sidebar: true,
            date: calendarDate,
            onDateChange: setPreviewDay ?? ((date) => updateParams({ date })),
          }}
          keyboardHelpOpen={keyboardHelpOpen}
          keyboardHelpAvailability={keyboardHelpAvailability}
          setKeyboardHelpOpen={setKeyboardHelpOpen}
          searchOpen={searchOpen}
          searchHistoryContact={searchHistoryContact}
          queryText={queryText}
          hasResults={filteredItems.length > 0}
          threadId={threadId}
          panelRequested={searchParams.has("panel")}
          selectedItem={contextSelection.item}
          contactDraftId={contactDraftId}
          gmailAccountEmail={gmailAccountEmail ?? ""}
          ownAliases={localInbox.store?.getIdentityAliases()}
          contactFolder={
            folderId === "spam" || folderId === "trash" ? folderId : undefined
          }
          contactMessageId={
            threadId && focusedThreadMessage?.threadId === threadId
              ? focusedThreadMessage.messageId
              : null
          }
          selectionReady={contextSelection.ready}
          setRelatedSelection={setRelatedSelection}
          readLocalRelated={() => {
            const store = localInbox.store;
            const id = contextSelection.item?.threadId;
            if (
              !localFirstEnabled ||
              sampleMode ||
              !store ||
              !id ||
              !contextSelection.ready ||
              !hasVerifiedLocalContactConnection(
                {
                  isSuccess: connectionQuery.isSuccess,
                  isError: connectionQuery.isError,
                  isFetching: connectionQuery.isFetching,
                  ...(connectionQuery.data !== undefined
                    ? { data: connectionQuery.data }
                    : {}),
                },
                gmailAccountEmail ?? "",
              ) ||
              store.scope.accountEmail.trim().toLowerCase() !==
                (gmailAccountEmail ?? "").trim().toLowerCase()
            )
              return null;
            const related = store.getContactRelated(
              id,
              threadId,
              folderId === "spam" || folderId === "trash"
                ? folderId
                : undefined,
              threadId && focusedThreadMessage?.threadId === threadId
                ? focusedThreadMessage.messageId
                : null,
            );
            return related ? { selectedThreadId: id, ...related } : null;
          }}
          sampleMode={sampleMode}
          composeOpen={composeShellOpen}
          composeRecipient={composeRecipient}
          composeFocused={composeFocused}
          activePanel={activePanel}
          addAccountsOpen={addAccountsOpen}
          setAddAccountsOpen={setAddAccountsOpen}
          accountRevealRequest={accountRevealRequest}
          returnPanel={returnPanel}
          destination={destination}
          connection={data?.connection}
          selectedAccountEmail={selectedAccountEmail}
          setPanel={setPanel}
          cycleFooterCalendar={cycleFooterCalendar}
          syncStatus={syncStatus}
          toggleSettingsPanel={toggleSettingsPanel}
          signOut={signOut}
          connectGmail={connectGmail}
          reconnectGmail={reconnectGmail}
          changeGmailAccount={selectGmailAccount}
          setQueryText={setQueryText}
          updateParams={updateParams}
          setListKeyboardFocused={setListKeyboardFocused}
          setSelectedForAction={setSelectedForAction}
          openCompose={openCompose}
          setDestination={setDestination}
        />
      )}
      <MailFeedbackDialog />
      <GmailOAuthSetupHost
        onConfigured={connectGmail}
        onOpenChange={setGmailOAuthSetupOpen}
      />
      <MailShareLayer
        enabled={data?.source === "gmail" && sharingLab}
        accountEmail={gmailAccountEmail}
        openThreadId={threadId}
        composeOpen={composeOpen}
        onNotice={setComposeNotice}
      />
      <MailAddAccountsOverlay
        accounts={
          accountChoices ??
          (data?.connection && data.connection.status !== "not_connected"
            ? data.connection.accounts
            : [])
        }
        accountsLoadError={connectionQuery.isError}
        accountsLoading={connectionQuery.isLoading}
        onAccountChange={changeGmailAccount}
        onConnect={connectGmail}
        onOpenChange={setAddAccountsOpen}
        onRetryAccounts={() => {
          void connectionQuery.refetch();
        }}
        open={addAccountsOpen && activePanel !== "settings"}
        selectedAccount={gmailAccountEmail ?? ""}
        t={t}
      />
      {advancedSearchDialog}
      {commandOpen ||
      unshareDraftOpen ||
      getMeToZeroRunning ||
      searchParams.get("bulkActions") === "1" ||
      searchParams.get("getMeToZero") === "1" ? (
        <MailCommandRegion
          openGetMeToZeroRequested={searchParams.get("getMeToZero") === "1"}
          openBulkActionsRequested={searchParams.get("bulkActions") === "1"}
          onOpenAdvancedSearch={openAdvancedSearch}
          onViewRawData={(thread) => setRawDataThreadId(thread.threadId)}
          onGetMeToZeroRunningChange={setGetMeToZeroRunning}
          unshareDraft={{
            open: unshareDraftOpen,
            onOpenChange: (open) => {
              setUnshareTarget(
                open && localDraftId
                  ? { account: gmailAccountEmail, draftId: localDraftId }
                  : null,
              );
              if (!open && unshareDraftOpen) {
                const editor = document.getElementById("mail-compose-body");
                requestAnimationFrame(() => {
                  if (editor?.isConnected)
                    editor.focus({ preventScroll: true });
                });
              }
            },
          }}
          commandOpen={commandOpen}
          closeCommandPalette={closeCommandPalette}
          commandDialogPortalRef={commandDialogPortalRef}
          commandThread={commandThread}
          commandQuery={commandQuery}
          setCommandQuery={setCommandQuery}
          commandInputRef={commandInputRef}
          getVisibleCommandItems={getVisibleCommandItems}
          setHighlightedCommandItem={setHighlightedCommandItem}
          keyboardPointerPriorityItemRef={keyboardPointerPriorityItemRef}
          pointerHoveredCommandItemRef={pointerHoveredCommandItemRef}
          highlightedCommandItemRef={highlightedCommandItemRef}
          commandStartsUnhighlightedRef={commandStartsUnhighlightedRef}
          data={data}
          mailSource={mailSource}
          inboxComplete={inboxComplete}
          composeOpen={composeOpen}
          composeDraftEmpty={!composeDraft.body.trim()}
          sampleMode={sampleMode}
          selectedItem={paletteSelectedItem}
          listKeyboardFocused={listKeyboardFocused}
          t={t}
          highlightFirstCommandItem={highlightFirstCommandItem}
          gmailAccountEmail={gmailAccountEmail}
          gmailConnected={gmailConnected}
          onAddAccount={openAddAccounts}
          accountChoices={accountChoices ?? []}
          onChangeAccount={selectGmailAccount}
          onOpenAccountSettings={revealAccountSettings}
          onOpenSettings={(page) => {
            console.warn(
              "[f50dbg] onOpenSettings",
              page,
              house,
              touchOnlyInput,
              settingsPanelShown,
            );
            if (page || house || touchOnlyInput) {
              void navigate(settingsPagePath(page));
            } else if (!settingsPanelShown) {
              toggleSettingsPanel();
            }
          }}
          onSignOut={() => {
            setGoMenuOpen(false);
            setKeyboardHelpOpen(false);
            signOut.request();
          }}
          threadId={threadId}
          selectedForAction={selectedForAction}
          filteredItems={filteredItems}
          focusedThreadMessage={focusedThreadMessage}
          threadMessages={threadMessages}
          highlightedPaletteId={highlightedPaletteId}
          updateThreadTriage={updateThreadTriage}
          onRequestReminder={(target) => {
            setCommandReminderSnooze(true);
            setCommandReminderTarget(target);
          }}
          onBulkAction={performBulkAction}
          onBulkLabels={openBulkLabels}
          moveToFolder={moveToFolder}
          moveToLabel={moveToLabel}
          onNotice={setComposeNotice}
          removeLabel={removeLabel}
          removeAllLabels={removeAllLabels}
          folderId={folderId}
          folderLabelId={folderLabelId}
          setCommandOpen={setCommandOpen}
          openItem={openItem}
          openCompose={openCompose}
          canEditMail={canEditMail}
          quickTipsEnabled={quickTipsEnabled}
          onToggleQuickTips={toggleQuickTips}
          onCreateEvent={() => {
            setCreateEventPrefill(null);
            setCreateEventOpen(true);
          }}
          onCreateEventFromDraft={() => {
            setCreateEventPrefill(
              composeDraft.subject || composeDraft.body
                ? {
                    title: composeDraft.subject,
                    description: composeDraft.body,
                  }
                : null,
            );
            setCreateEventOpen(true);
          }}
          onCreateSnippet={setSnippetCreateSource}
          onAddKnowledge={addKnowledge}
          onDiscardDraft={() => void discardCompose()}
          selectedDraftIds={selectedDraftIds}
          onDiscardSelectedDrafts={discardSelectedDrafts}
          onCopyCurrentLocation={copyCurrentLocation}
          senderControls={senderControls}
          gmailThreadMutation={gmailThreadMutation}
          setGmailActionError={setGmailActionError}
          setLabelDialogMode={setLabelDialogMode}
          openMoveDialog={openMoveDialog}
          setLabelDialogThread={setLabelDialogThread}
          setQueryText={setQueryText}
          updateParams={updateParams}
          openSnippetPicker={openSnippetPicker}
          goToInbox={goToInbox}
          goToDrafts={goToDrafts}
          goToFolder={goToFolder}
          goToLabels={
            sampleMode
              ? [...SAMPLE_LABELS]
              : (
                  gmailLabelsQuery.data?.labels ??
                  (localInbox.snapshot.configuration.settings.revision > 0 &&
                  localInbox.snapshot.configuration.accountEmail.toLowerCase() ===
                    gmailAccountEmail?.trim().toLowerCase()
                    ? localInbox.snapshot.configuration.labels
                    : undefined)
                )?.filter((label: WorkspaceLabel) => label.type === "user")
          }
          onGoToLabel={(label) =>
            selectGmailFolder(
              `label:${label.name}`,
              gmailLabelQuery(label.name),
            )
          }
          setTheme={setTheme}
          isDark={isDark}
          destination={destination}
          calendarView={calendarView}
          setSelectedForAction={setSelectedForAction}
          openReply={openReply}
          openForward={openForward}
          setDestination={setDestination}
          setKeyboardHelpOpen={setKeyboardHelpOpen}
          localAssistantAccessState={localAssistantAccessState}
          setPanel={setPanel}
          setLocalAssistantAccessState={setLocalAssistantAccessState}
          assistantAccessPlatform={assistantAccessPlatform}
          splits={splits}
          visibleSplits={visibleSplits}
          goToSplit={goToSplit}
          splitLabel={splitLabel}
          onInsertSnippet={onInsertSnippet}
          setSnippetMetricsOpen={setSnippetMetricsOpen}
          canFilterStarred={canFilterStarred}
          canFilterUnread={canFilterUnread}
          canFilterImportant={canFilterImportant}
          canFilterNoReply={canFilterNoReply}
          toggleUnread={toggleUnread}
          toggleImportant={toggleImportant}
          toggleStarred={toggleStarred}
          toggleNoReply={toggleNoReply}
          anyFilterActive={anyFilterActive}
          clearFilters={clearFilters}
          localDraftId={localDraftId}
          localSharingState={localSharingState}
          setLocalSharingState={setLocalSharingState}
        />
      ) : null}
      {commandReminderTarget ? (
        <MailCommandReminderRegion
          target={commandReminderTarget}
          markDone={commandReminderSnooze}
          onClose={closeCommandReminder}
          onSet={(id, patch) => updateThreadTriage(patch, id, false, true)}
        />
      ) : null}
      {createEventOpen || createEventHasOpened ? (
        <Suspense fallback={null}>
          <CalendarCreateEventDialog
            open={createEventOpen}
            defaultDate={calendarDate}
            prefill={createEventPrefill}
            onClose={() => {
              setCreateEventOpen(false);
              setCreateEventPrefill(null);
            }}
            onCreate={createCalendarEvent}
          />
        </Suspense>
      ) : null}
      {snippetCreateSource ? (
        <Suspense fallback={null}>
          <MailSnippetCreateDialog
            composeDraft={composeDraft}
            message={
              threadId && focusedThreadMessage?.threadId === threadId
                ? (threadMessages?.find(
                    (message) => message.id === focusedThreadMessage.messageId,
                  ) ??
                  threadMessages?.[threadMessages.length - 1] ??
                  null)
                : null
            }
            onClose={() => setSnippetCreateSource(null)}
            source={snippetCreateSource}
            subject={commandThread?.subject ?? selectedItem?.subject ?? null}
          />
        </Suspense>
      ) : null}
      <Dialog
        open={rawDataThreadId !== null && copyCommandsLab}
        onOpenChange={(next) => {
          if (!next) setRawDataThreadId(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="mail-raw-conversation-data-dialog"
        >
          <DialogTitle className="sr-only">
            {t("mail.thread.rawDataLabel")}
          </DialogTitle>
          {rawDataThreadId && copyCommandsLab ? (
            <RawConversationData
              accountEmail={gmailAccountEmail ?? ""}
              threadId={rawDataThreadId}
              actorKey={gmailAccountEmail ?? "sample"}
              sample={mailSource === "sample"}
              onClose={() => setRawDataThreadId(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <MailLabelDialog
        scopeKey={moveDialogCurrentScope}
        openingScopeKey={moveDialogScope}
        thread={labelDialogThread}
        onClose={() => {
          setLabelDialogThread(null);
          setLabelDialogMode("label");
          setBulkLabelItems(null);
          setGmailActionError("");
        }}
        error={gmailActionError}
        labelsError={gmailLabelsQuery.isError}
        labelsErrorMessage={actionErrorMessage(gmailLabelsQuery.error)}
        labelsLoading={gmailLabelsQuery.isLoading}
        labels={
          data?.source === "sample"
            ? [...SAMPLE_LABELS]
            : gmailLabelsQuery.data?.labels?.map((label: WorkspaceLabel) => ({
                id: label.id,
                name: label.name,
                ...(label.type !== undefined ? { type: label.type } : {}),
              }))
        }
        canEditMail={canEditMail}
        mutationPending={gmailThreadMutation.isPending}
        onChangeLabel={bulkLabelItems ? changeBulkLabel : changeGmailLabel}
        {...(mailSource === "gmail"
          ? {
              onCreateLabel: createLabelForThread,
              onCreateMoveLabel: createMoveLabelForThread,
            }
          : {})}
        bulkThreads={bulkLabelItems}
        mode={bulkLabelItems ? "label" : labelDialogMode}
        onMoveTo={moveThreadTo}
        currentMoveLabel={moveCurrentLabel}
      />
      {snippetMetricsOpen || localNotificationQuickReplyOpen ? (
        <Suspense fallback={null}>
          <MailSampleDialogs
            sampleMode={sampleMode}
            snippetMetricsOpen={snippetMetricsOpen}
            setSnippetMetricsOpen={setSnippetMetricsOpen}
            localNotificationQuickReplyOpen={localNotificationQuickReplyOpen}
            localNotificationPlatform={localNotificationPlatform}
            updateParams={updateParams}
          />
        </Suspense>
      ) : null}
      {bookingEditorState.open ? (
        <Suspense fallback={null}>
          <BookingPageEditorDialog
            open={bookingEditorState.open}
            initial={bookingEditorState.page}
            onOpenChange={(open) => {
              if (!open) closeBookingEditor();
            }}
            onSave={async (input) => {
              await saveBookingPage(input);
            }}
          />
        </Suspense>
      ) : null}
      {showFirstRun &&
      !sampleMode &&
      !addAccountsOpen &&
      !gmailOAuthSetupOpen ? (
        <MailFirstRunExperience
          accountEmail={onboardingAccountEmail ?? null}
          onConnectMailbox={gmailConnected ? undefined : connectGmail}
          {...(localFirstEnabled
            ? {
                onConfigurationVerified: async (
                  configuration: MailSplitConfiguration,
                ) => {
                  const store = localInbox.store;
                  if (!store)
                    throw new Error("The Mail cache is still opening.");
                  await store.setConfiguration(configuration);
                  const snapshot = store.getSnapshot();
                  if (
                    snapshot.status === "closed" ||
                    snapshot.configuration.settings.revision <
                      configuration.settings.revision ||
                    !matchesMailOnboardingChoiceSettings(
                      configuration.settings,
                      snapshot.configuration.settings,
                    )
                  )
                    throw new Error(
                      "The saved Mail tabs are not available in the local cache yet.",
                    );
                },
              }
            : {})}
        />
      ) : null}
      {tutorialOpen ? (
        <MailFirstRunExperience
          accountEmail={onboardingAccountEmail ?? null}
          tutorialOnly
          onTutorialClose={() => setTutorialOpen(false)}
        />
      ) : null}
      <MailContactUsDialog />
      <div
        ref={commandDialogPortalRef}
        className="mail-command-dialog-portal"
        {...commandPortalSurface}
      />
    </div>
  );
  return (
    <SummaryCopyProvider
      scopeKey={summaryScope?.key ?? null}
      threadId={threadId}
    >
      <ReplyVoiceRequest.Provider value={replyVoiceRequest}>
        <ComposeBotContext.Provider
          value={
            botWhisperEnabled && canEditMail && gmailAccountEmail
              ? { accountEmail: gmailAccountEmail, threadId: threadId || null }
              : null
          }
        >
          <MailNotificationProvider>{workspace}</MailNotificationProvider>
        </ComposeBotContext.Provider>
      </ReplyVoiceRequest.Provider>
    </SummaryCopyProvider>
  );
}
