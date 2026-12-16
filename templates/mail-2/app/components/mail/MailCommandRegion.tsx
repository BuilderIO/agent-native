import { appBasePath } from "@agent-native/core/client/api-path";
import { useSession } from "@agent-native/core/client/hooks";
import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";
import { docsUrl } from "@agent-native/core/shared/docs-url";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { useModsPinnedOff } from "@agent-native/toolkit/app/house/mods-provider";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  IconAlertOctagon,
  IconArrowBack,
  IconArrowBackUp,
  IconArrowForward,
  IconArrowsMove,
  IconArrowsSplit,
  IconBraces,
  IconCalendar,
  IconCheck,
  IconClock,
  IconCornerDownRight,
  IconFilter,
  IconKeyboard,
  IconMail,
  IconMessageCircle,
  IconNote,
  IconPaperclip,
  IconPencil,
  IconPuzzle,
  IconSearch,
  IconSend,
  IconSettings,
  IconStar,
  IconTag,
  IconTagOff,
  IconTrash,
  IconUsers,
  IconUserSquareRounded,
  IconVolumeOff,
  IconWindowMaximize,
  IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import {
  hasThreadReminder,
  type InboxThreadsResult,
} from "../../../shared/inbox-threads";
import {
  isDraftShared,
  NOTE_TO_SELF_SUBJECT,
} from "../../../shared/mail-draft-collaboration.js";
import { isMailLabEnabled } from "../../../shared/mail-labs";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail.js";
import type { InboxThreadMessage } from "../../../shared/thread-detail.js";
import { useMailLab, useMailLabsKey } from "../../hooks/use-mail-lab";
import { useMailWorkflowSettings } from "../../hooks/use-mail-workflow-settings";
import {
  actionErrorMessage,
  useActionMutation,
} from "../../lib/mail-action-hooks";
import { requestMailCompose } from "../../lib/mail-compose-request";
import {
  focusComposeField,
  POP_OUT_DRAFT_AND_SEARCH_EVENT,
  requestPopOutDraftAndSearch,
  runComposeDraftCommand,
} from "../compose/compose-field-shortcut";
import {
  runComposeRecipientCommand,
  useComposeRecipientFacts,
} from "../compose/compose-recipient-bridge";
import { useDemoMode } from "../experience/DemoModeProvider";
import { MailExperienceCommands } from "../experience/MailExperienceCommands";
import { MailModsCommand } from "../experience/MailModsCommand";
import {
  saveMailSetting,
  useMailSettings,
} from "../settings/mail-settings-store";
import { DISCARD_SNIPPET_EVENT } from "../snippets/snippet-discard-event";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
  CommandShortcut,
} from "../ui/command";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import type { AssistantAccessPlatform } from "./assistant-access-state";
import {
  setLocalAssistantAccessEnabled,
  type LocalAssistantAccessState,
} from "./assistant-access-state";
import { bulkActionKeycap } from "./bulk-action-keycap";
import { BulkActionsDialog } from "./BulkActionsDialog";
import { useCalendarEventEditorMode } from "./calendar-event-editor-bridge";
import {
  PaletteBlankQueryActions,
  PaletteCandidateResults,
  PaletteCommandHeader,
  PaletteReminderResults,
  PaletteResultList,
  PaletteSelectedThreadActions,
  sampleMarkNotDoneAction,
  sampleMoveThreadAction,
} from "./command-palette";
import {
  getCommandEscapeAction,
  getCommandJumpIndex,
  getCommandNavigationKey,
  getNextCommandHighlightIndex,
  resolveLivePaletteThread,
} from "./command-palette-state";
import { localizeMailCommandLabel } from "./command-palette/command-labels";
import {
  COMPOSE_COMMAND_ALIASES,
  DEFAULT_MAIL_COMMAND_CONTEXT,
  MAIL_COMMAND_REGISTRY,
  matchScore,
  resolveMailCommandAliases,
  resolveMailCommandLabel,
} from "./command-palette/command-registry";
import { hasMultipleActionableThreads } from "./command-palette/command-thread-selection";
import { CopyConversation } from "./command-palette/CopyConversation";
import { CopyMessage } from "./command-palette/CopyMessage";
import { CopySubject } from "./command-palette/CopySubject";
import { CopySummary } from "./command-palette/CopySummary";
import {
  rsvpableInvite,
  RSVP_COMMAND_ANSWERS,
  rsvpOfflineNotice,
  type RsvpCommandId,
} from "./command-palette/invite-rsvp";
import { messageHtml, messageText } from "./command-palette/message-copy";
import {
  createPaletteRegistryActions,
  createPaletteRegistryContext,
  resolveSelfNoteRecipientEmail,
  senderDomainCanBeBlocked,
  senderDomainOf,
} from "./command-palette/palette-registry-actions";
import { PaletteAccountsResults } from "./command-palette/PaletteAccountsResults";
import { PaletteAssistantAccessResults } from "./command-palette/PaletteAssistantAccessResults";
import { PaletteCommandItem as MailPaletteCommandItem } from "./command-palette/PaletteCommandItem";
import { PaletteLocalSharingResults } from "./command-palette/PaletteLocalSharingResults";
import { PaletteMotionResults } from "./command-palette/PaletteMotionResults";
import { PaletteNavHint } from "./command-palette/PaletteNavHint";
import { PaletteNotificationQuickReplyResults } from "./command-palette/PaletteNotificationQuickReplyResults";
import { PaletteProviderNavigation } from "./command-palette/PaletteProviderNavigation";
import { PaletteRegistryResults } from "./command-palette/PaletteRegistryResults";
import { PaletteRowContent } from "./command-palette/PaletteRowContent";
import {
  attachmentsText,
  copyableAttachments,
  conversationThreadUrl,
  importanceDestinationName,
  importanceMove,
  privateLinkLabel,
  sampleThreadImportance,
  threadImportance,
} from "./command-palette/thread-command-helpers";
import {
  COMPOSE_POPOUT_PARAM,
  openComposePopoutWindow,
  popInDraft,
} from "./compose-popout-window";
import { GetMeToZeroDialog } from "./GetMeToZeroDialog";
import { resolveUnreadToggle } from "./go-to-shortcut";
import type { InboxRowSelection } from "./inbox-keyboard";
import type { InboxListProps } from "./InboxList";
import {
  setLocalSharingEnabled,
  type LocalSharingState,
} from "./local-sharing-state";
import { type LocalMailSnippet } from "./LocalCompose";
import {
  FOCUS_MEET_WITH_EVENT,
  OPEN_BOOKING_PAGE_EDITOR_EVENT,
  MESSAGE_HEADER_TOGGLE_EVENT,
  OPEN_CONTACT_US_EVENT,
  OPEN_FEEDBACK_EVENT,
  OPEN_TUTORIAL_EVENT,
  THREAD_EXPANSION_EVENT,
} from "./mail-workflow-keyboard";
import { accountShortcutModifier } from "./MailLabelPane";
import { SHARE_CONVERSATION_EVENT } from "./MailShareLayer";
import { MailSnippetCommandRegion } from "./MailSnippetCommandRegion";
import { withPastableDraft } from "./message-paste";
import { isUnsentMessage } from "./reply-all";
import { ShareConversationDialog } from "./ShareConversationDialog";
import { listRemovalLabelId } from "./spam-view";
import { useSummaryCopyCapability } from "./summary-copy-capability";
import { threadInFolder } from "./thread-folder-state";
import { printThread } from "./thread-print";
import { ThreadActionKeycap } from "./ThreadActionKeycapTooltip";
import type { InboxSplit, InboxThreadItem, MailPanel } from "./types";
import { useCalendarInvites } from "./use-calendar-invites";
import { useDraftSharing } from "./use-draft-sharing";
import { absoluteShareUrl, useMailShare } from "./use-mail-share";
import { retainClosedModalHistoryEntry } from "./use-modal-history-entry";
import type {
  MoveToLabelInput,
  ThreadFolderLabel,
} from "./use-workspace-bulk-actions";
import { useWorkspaceOnlineStatus } from "./use-workspace-online-status";
import { getCloseCalendarParams } from "./use-workspace-panel-navigation";

const THREAD_TRIAGE_COMMAND_IDS = [
  "mail.mark-done",
  "mail.remind-me",
  "mail.star",
  "mail.move",
  "mail.label",
  "mail.mark-read",
  "mail.remove-from-label",
  "mail.mute",
  "mail.trash",
  "mail.spam",
] as const;

function threadTriageIcon(
  commandId: (typeof THREAD_TRIAGE_COMMAND_IDS)[number],
) {
  switch (commandId) {
    case "mail.mark-done":
      return <IconCheck aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.remind-me":
      return <IconClock aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.star":
      return <IconStar aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.move":
      return <IconArrowsMove aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.label":
      return <IconTag aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.mark-read":
      return <IconMail aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.remove-from-label":
      return <IconTagOff aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.mute":
      return <IconVolumeOff aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.trash":
      return <IconTrash aria-hidden="true" size={16} stroke={1.75} />;
    case "mail.spam":
      return <IconAlertOctagon aria-hidden="true" size={16} stroke={1.75} />;
  }
}

export function threadTriageLabelState(
  thread: InboxThreadItem,
  folderId: string | null,
  isOpenThread = false,
) {
  return {
    ...DEFAULT_MAIL_COMMAND_CONTEXT,
    selectedThreadsAllUnread: !resolveUnreadToggle(thread, isOpenThread)
      .isUnread,
    ...(folderId === "spam"
      ? {}
      : { selectedThreadsAllDone: !thread.labels.includes("INBOX") }),
    selectedThreadsAllStarred: thread.isStarred,
    selectedThreadsAllMuted: threadInFolder(thread, "MUTE", folderId),
    selectedThreadsAllTrashed: threadInFolder(thread, "TRASH", folderId),
    selectedThreadsAllSpam: threadInFolder(thread, "SPAM", folderId),
    selectedThreadsExactSelection: true,
  };
}

const KEYBOARD_HELP_ALIASES = [
  ...(MAIL_COMMAND_REGISTRY.find(
    (command) => command.id === "mail.keyboard-shortcuts",
  )?.aliases ?? []),
];

export function MailCommandRegion({
  openGetMeToZeroRequested,
  openBulkActionsRequested,
  onOpenAdvancedSearch,
  onViewRawData,
  onGetMeToZeroRunningChange,
  unshareDraft,
  commandOpen,
  closeCommandPalette,
  commandDialogPortalRef,
  commandThread: commandThreadAtOpen,
  commandQuery,
  setCommandQuery,
  commandInputRef,
  getVisibleCommandItems,
  setHighlightedCommandItem,
  keyboardPointerPriorityItemRef,
  pointerHoveredCommandItemRef,
  highlightedCommandItemRef,
  commandStartsUnhighlightedRef,
  data,
  mailSource,
  inboxComplete,
  composeOpen,
  composeDraftEmpty,
  sampleMode,
  selectedItem,
  listKeyboardFocused,
  t,
  highlightFirstCommandItem,
  gmailAccountEmail,
  gmailConnected,
  onAddAccount,
  accountChoices,
  onChangeAccount,
  onOpenAccountSettings,
  onOpenSettings,
  onSignOut,
  threadId,
  selectedForAction,
  onBulkAction,
  onBulkLabels,
  moveToFolder,
  moveToLabel,
  onNotice,
  removeLabel,
  removeAllLabels,
  folderId,
  folderLabelId,
  filteredItems,
  focusedThreadMessage,
  threadMessages,
  highlightedPaletteId,
  updateThreadTriage,
  onRequestReminder,
  setCommandOpen,
  openItem,
  openCompose,
  canEditMail,
  quickTipsEnabled,
  onToggleQuickTips,
  onCreateEvent,
  onCreateEventFromDraft,
  onCreateSnippet,
  onAddKnowledge,
  onDiscardDraft,
  selectedDraftIds,
  onDiscardSelectedDrafts,
  onCopyCurrentLocation,
  senderControls,
  gmailThreadMutation,
  setGmailActionError,
  setLabelDialogMode,
  openMoveDialog,
  setLabelDialogThread,
  setQueryText,
  updateParams,
  openSnippetPicker,
  goToInbox,
  goToDrafts,
  goToFolder,
  goToLabels,
  onGoToLabel,
  setTheme,
  isDark,
  destination,
  calendarView,
  setSelectedForAction,
  openReply,
  openForward,
  setDestination,
  setKeyboardHelpOpen,
  localAssistantAccessState,
  setPanel,
  setLocalAssistantAccessState,
  assistantAccessPlatform,
  splits,
  visibleSplits,
  goToSplit,
  splitLabel,
  onInsertSnippet,
  setSnippetMetricsOpen,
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
  localDraftId,
  localSharingState,
  setLocalSharingState,
}: {
  commandOpen: boolean;
  /** Settings opened the entry: `?getMeToZero=1` asks for the dialog. */
  openGetMeToZeroRequested?: boolean;
  /** Settings opened the Triage entry: `?bulkActions=1` asks for the history dialog. */
  openBulkActionsRequested?: boolean;
  onOpenAdvancedSearch?: () => void;
  /** The raw viewer outlives the palette, which unmounts this region on close. */
  onViewRawData: (thread: InboxThreadItem) => void;
  /** The cleanup run outlives its dialog and the palette; the workspace keeps this region mounted until it settles. */
  onGetMeToZeroRunningChange?: (running: boolean) => void;
  unshareDraft?: { open: boolean; onOpenChange: (open: boolean) => void };
  closeCommandPalette: () => void;
  commandDialogPortalRef: RefObject<HTMLDivElement | null>;
  commandThread: InboxThreadItem | null;
  commandQuery: string;
  setCommandQuery: Dispatch<SetStateAction<string>>;
  commandInputRef: RefObject<HTMLInputElement | null>;
  getVisibleCommandItems: () => HTMLElement[];
  setHighlightedCommandItem: (
    item: HTMLElement | null,
    source?: "keyboard" | "pointer",
  ) => void;
  keyboardPointerPriorityItemRef: RefObject<HTMLElement | null>;
  pointerHoveredCommandItemRef: RefObject<HTMLElement | null>;
  highlightedCommandItemRef: RefObject<HTMLElement | null>;
  commandStartsUnhighlightedRef: RefObject<boolean>;
  data: InboxThreadsResult | undefined;
  mailSource: InboxThreadsResult["source"] | undefined;
  inboxComplete: boolean;
  composeOpen: boolean;
  /**
   * The open compose draft has no body text. Passed through to the command
   * registry so `context.draft === "non-empty"` (Create Event from a draft)
   * can be satisfied; see createPaletteRegistryContext.
   */
  composeDraftEmpty?: boolean;
  sampleMode: boolean;
  selectedItem: InboxThreadItem | null;
  listKeyboardFocused: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
  highlightFirstCommandItem: () => void;
  gmailAccountEmail: string | null | undefined;
  gmailConnected: boolean;
  onAddAccount: () => void;
  /** Connected accounts listed by the Accounts palette mode (Switch Accounts). */
  accountChoices: readonly { email: string; avatarUrl?: string | undefined }[];
  /** Makes the chosen account the active one. */
  onChangeAccount: (email: string) => void;
  /** Opens the settings panel at My Account (Account Settings). */
  onOpenAccountSettings: () => void;
  onOpenSettings?: ((page?: string) => void) | undefined;
  /** Starts the confirmed sign-out flow (Sign Out). */
  onSignOut?: (() => void) | undefined;
  threadId: string | null;
  selectedForAction: InboxRowSelection;
  onBulkAction: (key: "e" | "s" | "u", restore?: boolean) => void;
  onBulkLabels: () => void;
  moveToFolder: (
    items: InboxThreadItem[],
    label: ThreadFolderLabel,
    optimistic?: boolean,
  ) => boolean | void;
  moveToLabel?: (
    input: MoveToLabelInput,
    optimistic?: boolean,
  ) => Promise<void>;
  /** Confirms a finished command in the workspace's shared notification slot. */
  onNotice?: (message: string) => void;
  removeAllLabels: (thread: InboxThreadItem) => void;
  removeLabel: (
    items: InboxThreadItem[],
    label: string,
    optimistic?: boolean,
  ) => Promise<void>;
  folderId: string | null;
  folderLabelId: string | null;
  filteredItems: InboxThreadItem[];
  focusedThreadMessage: { threadId: string; messageId: string } | null;
  threadMessages: InboxThreadMessage[] | undefined;
  highlightedPaletteId: string | null;
  updateThreadTriage: (
    // Mirrors the workspace triage patch: the base sample-triage fields plus
    // the reminder routing flags the inbox surfaces may set alongside them.
    patch: Parameters<InboxListProps["onSetSampleTriage"]>[1] & {
      reminderReplyRule?: "if-no-reply" | "regardless";
      reminderMoveToInbox?: boolean;
      reminderMarkDone?: boolean;
    },
    threadIdOverride?: string,
    isUndo?: boolean,
    awaitResult?: boolean,
    actionItem?: InboxThreadItem | null,
  ) => void;
  onRequestReminder: (item: InboxThreadItem | InboxThreadItem[]) => void;
  setCommandOpen: Dispatch<SetStateAction<boolean>>;
  openItem: (item: InboxThreadItem, replace?: boolean) => void;
  openCompose: (
    to?: string,
    keepThread?: boolean,
    autoFocusRecipient?: boolean,
    seed?: { subject?: string },
  ) => void;
  canEditMail: boolean;
  quickTipsEnabled: boolean;
  onToggleQuickTips: () => void;
  /** Opens the create-event composer (Create Empty Event). */
  onCreateEvent: () => void;
  /** Opens the create-event composer prefilled from the open draft. */
  onCreateEventFromDraft: () => void;
  /** Opens the snippet form, filled in from the draft or the focused message. */
  onCreateSnippet: (source: "blank" | "draft" | "message") => void;
  onAddKnowledge?: ((kind: "file" | "link" | "text") => void) | undefined;
  onDiscardDraft?: () => void;
  selectedDraftIds?: ReadonlySet<string>;
  onDiscardSelectedDrafts?: ((draftIds: string[]) => void) | undefined;
  onCopyCurrentLocation?: () => void;
  /** Confirming handlers for the unsubscribe and block rows, owned by the workspace. */
  senderControls?: {
    unsubscribe: (input: {
      sender: string;
      listUnsubscribe: string;
      listUnsubscribePost: boolean;
    }) => void;
    unsubscribeBulk: (input: {
      kind: "mark-done" | "trash";
      sender: string;
      listUnsubscribe: string;
      listUnsubscribePost: boolean;
    }) => void;
    blockSender: (email: string) => void;
    blockDomain: (domain: string) => void;
  };
  gmailThreadMutation: { isPending: boolean };
  setGmailActionError: Dispatch<SetStateAction<string>>;
  setLabelDialogMode: (mode: "label" | "move") => void;
  openMoveDialog: (thread: InboxThreadItem) => void;
  setLabelDialogThread: Dispatch<SetStateAction<InboxThreadItem | null>>;
  setQueryText: Dispatch<SetStateAction<string>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  openSnippetPicker: () => void;
  goToInbox: () => void;
  goToDrafts: () => void;
  goToFolder: (folder: string) => void;
  /** Provider labels that get a "go to <name>" command. */
  goToLabels?: ReadonlyArray<{ id: string; name: string }> | undefined;
  onGoToLabel?: (label: { id: string; name: string }) => void;
  setTheme: (theme: string) => void;
  isDark: boolean;
  destination: "mail" | "calendar";
  calendarView: "week" | "day";
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  openReply: (messageId?: string, options?: { all?: boolean }) => void;
  openForward: (message: InboxThreadMessage) => void;
  setDestination: (next: "mail" | "calendar") => void;
  setKeyboardHelpOpen: Dispatch<SetStateAction<boolean>>;
  localAssistantAccessState: LocalAssistantAccessState;
  setPanel: (panel: MailPanel) => void;
  setLocalAssistantAccessState: Dispatch<
    SetStateAction<LocalAssistantAccessState>
  >;
  assistantAccessPlatform: AssistantAccessPlatform;
  splits: InboxSplit[];
  visibleSplits: InboxSplit[];
  goToSplit: (splitId: string) => void;
  splitLabel: (split: InboxSplit) => string;
  onInsertSnippet: (snippet: LocalMailSnippet) => void;
  setSnippetMetricsOpen: Dispatch<SetStateAction<boolean>>;
  canFilterStarred: boolean;
  canFilterUnread: boolean;
  canFilterImportant: boolean;
  canFilterNoReply: boolean;
  toggleStarred: () => void;
  toggleUnread: () => void;
  toggleImportant: () => void;
  toggleNoReply: () => void;
  /** True while any list filter narrows the current view. */
  anyFilterActive: boolean;
  /** Drops every list filter and the operators they put in an open search. */
  clearFilters: () => void;
  localDraftId: string | null;
  localSharingState: LocalSharingState;
  setLocalSharingState: Dispatch<SetStateAction<LocalSharingState>>;
}): import("react").ReactNode {
  const isHouse = useIsHouseSkin();
  const demoMode = useDemoMode();
  const commandLabel = (
    definition: Parameters<typeof resolveMailCommandLabel>[0],
    state: Parameters<typeof resolveMailCommandLabel>[1],
  ) => localizeMailCommandLabel(t, resolveMailCommandLabel(definition, state));
  const commandThread = resolveLivePaletteThread({
    atOpen: commandThreadAtOpen,
    selectedItem,
    openThreadId: threadId,
    composeOpen,
  });
  const popoutAndCelebrationLab = useMailLab("popoutAndCelebration");
  const summaryLab = useMailLab("summary");
  const copyCommandsLab = useMailLab("copyCommands");
  const snippetsLab = useMailLab("snippets");
  const sharingLab = useMailLab("sharing");
  const workspaceOnline = useWorkspaceOnlineStatus();
  // The command registry reads every lab synchronously; re-render when any flips.
  useMailLabsKey();
  const scoring = useModsPinnedOff();
  const draftPoppedOut =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get(COMPOSE_POPOUT_PARAM) ===
      "1";
  // Cmd+/ in the composer and the palette row land here: the draft moves to its
  // own window (unless it already is one) and search opens with focus in the
  // input.
  const popOutDraftAndSearchRef = useRef<() => void>(() => undefined);
  popOutDraftAndSearchRef.current = () => {
    // Without the pop-out window there is nowhere to move the draft, and
    // leaving the thread here would close it.
    if (!popoutAndCelebrationLab) return;
    if (composeOpen && !draftPoppedOut) {
      if (threadId && canEditMail)
        openComposePopoutWindow({ threadId, mode: "reply-all" });
      else openComposePopoutWindow();
    }
    updateParams(
      threadId ? { thread: null, search: "1" } : { search: "1" },
      false,
    );
    window.requestAnimationFrame(() =>
      window.setTimeout(
        () =>
          document
            .querySelector<HTMLInputElement>("#mail-workspace-search-input")
            ?.focus(),
        0,
      ),
    );
  };
  useEffect(() => {
    const run = () => popOutDraftAndSearchRef.current();
    window.addEventListener(POP_OUT_DRAFT_AND_SEARCH_EVENT, run);
    return () =>
      window.removeEventListener(POP_OUT_DRAFT_AND_SEARCH_EVENT, run);
  }, []);
  const collaborationDraftId = composeOpen
    ? sampleMode
      ? localDraftId?.startsWith("sample-draft-")
        ? localDraftId
        : `sample-draft-${localDraftId ?? "compose"}`
      : localDraftId
    : null;
  const draftSharing = useDraftSharing({
    draftId: collaborationDraftId,
    enabled: Boolean(collaborationDraftId),
  });
  const shareable = Boolean(
    commandThread && gmailAccountEmail && mailSource === "gmail",
  );
  const threadShare = useMailShare({
    kind: "thread",
    accountEmail: gmailAccountEmail,
    threadId: commandThread?.threadId,
    enabled: shareable,
  });
  const summaryCopy = useSummaryCopyCapability();
  const [importanceMovePalette, setImportanceMovePalette] = useState<
    "important" | "other" | null
  >(null);
  useEffect(() => {
    if (!commandOpen) setImportanceMovePalette(null);
  }, [commandOpen]);
  const queryClient = useQueryClient();
  const { session, status: sessionStatus } = useSession();
  const canEditCalendarDisplay =
    sessionStatus === "authenticated" && Boolean(session?.email.trim());
  const {
    showWeekends,
    showDeclinedEvents,
    backtickEscape,
    sendAndDone: sendAndDoneEnabled,
    rsvpAndDone: rsvpAndDoneEnabled,
    convertHyphenToBullet,
    showSenderFullNames,
    remoteImagePolicy,
  } = useMailSettings();
  const mailWorkflow = useMailWorkflowSettings();
  const paletteSharingState: LocalSharingState = {
    ...localSharingState,
    draftSharing:
      collaborationDraftId && draftSharing.sharing
        ? { [collaborationDraftId]: draftSharing.sharing }
        : {},
  };
  const bulkActionThreads = filteredItems.filter((item) =>
    selectedForAction.selectedThreadIds.has(item.threadId),
  );
  const sampleLabelCommandThread =
    data?.source === "sample" && !threadId && bulkActionThreads.length === 1
      ? (bulkActionThreads[0] ?? null)
      : null;
  const bulkAllDone =
    bulkActionThreads.length > 0 &&
    bulkActionThreads.every((item) => !item.labels.includes("INBOX"));
  const bulkAllTrashed =
    bulkActionThreads.length > 0 &&
    bulkActionThreads.every((item) => threadInFolder(item, "TRASH", folderId));
  const bulkTrashCommand = MAIL_COMMAND_REGISTRY.find(
    (entry) => entry.id === "mail.trash",
  );
  const bulkAllMuted =
    bulkActionThreads.length > 0 &&
    bulkActionThreads.every((item) => threadInFolder(item, "MUTE", folderId));
  const bulkMuteCommand = MAIL_COMMAND_REGISTRY.find(
    (entry) => entry.id === "mail.mute",
  );
  const bulkAllSpam =
    bulkActionThreads.length > 0 &&
    bulkActionThreads.every((item) => threadInFolder(item, "SPAM", folderId));
  const bulkSpamCommand = MAIL_COMMAND_REGISTRY.find(
    (entry) => entry.id === "mail.spam",
  );
  // The highlight ref can outlive its element when a row remounts under the
  // same palette id; clicking the detached node is a silent no-op, so Enter
  // re-resolves the row that is on screen.
  const resolveEnterItem = () => {
    const highlighted = highlightedCommandItemRef.current;
    if (highlighted?.isConnected) return highlighted;
    const visibleItems = getVisibleCommandItems();
    return (
      visibleItems.find(
        (candidate) =>
          highlightedPaletteId !== null &&
          candidate.dataset.mailCommandId === highlightedPaletteId,
      ) ?? visibleItems[0]
    );
  };
  // Rows such as Remove Reminder only exist once the thread's state has
  // merged in, which can land after the typed query and its Enter.
  const [pendingEnterQuery, setPendingEnterQuery] = useState<string | null>(
    null,
  );
  const mouseMoveRafRef = useRef<number | null>(null);
  const pendingMouseMoveItemRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (commandOpen) return;
    if (mouseMoveRafRef.current !== null) {
      window.cancelAnimationFrame(mouseMoveRafRef.current);
      mouseMoveRafRef.current = null;
    }
    pendingMouseMoveItemRef.current = null;
  }, [commandOpen]);
  useEffect(() => {
    return () => {
      if (mouseMoveRafRef.current !== null) {
        window.cancelAnimationFrame(mouseMoveRafRef.current);
        mouseMoveRafRef.current = null;
      }
      pendingMouseMoveItemRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (pendingEnterQuery === null) return;
    if (!commandOpen || pendingEnterQuery !== commandQuery) {
      setPendingEnterQuery(null);
      return;
    }
    const runPending = () => {
      const item = resolveEnterItem();
      if (!item) return false;
      setPendingEnterQuery(null);
      item.click();
      return true;
    };
    if (runPending()) return;
    const target =
      commandInputRef.current?.closest<HTMLElement>(
        ".mail-command-dialog-content",
      ) ?? commandDialogPortalRef.current;
    if (!target) return;
    const observer = new MutationObserver(() => {
      if (runPending()) observer.disconnect();
    });
    observer.observe(target, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pendingEnterQuery, commandQuery, commandOpen]);
  useEffect(() => {
    if (!commandOpen) return;
    void import("./keyboard-help/KeyboardHelpPanel").catch(() => undefined);
  }, [commandOpen]);

  const [accountsMode, setAccountsMode] = useState(false);
  useEffect(() => {
    if (!commandOpen) setAccountsMode(false);
  }, [commandOpen]);
  const [bulkActionsOpen, setBulkActionsOpen] = useState(false);
  const listInboxThreadsForCleanup = useActionMutation("list-inbox-threads");
  const recordBulkActionMutation = useActionMutation("record-bulk-action");
  const updateBulkActionMutation = useActionMutation("update-bulk-action");
  const runGetMeToZero = async (query: string) => {
    // Confirming is the end of the request, whichever way the dialog was
    // opened: clearing only the local state leaves a URL-opened request true, so
    // the controlled dialog stayed up over the running cleanup and could be
    // confirmed again (CEN-mail-2-037).
    updateParams({ getMeToZero: null });
    onGetMeToZeroRunningChange?.(true);
    try {
      await cleanupThreads(query);
    } catch (error) {
      const message =
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
      setGmailActionError(message);
      onNotice?.(message);
    } finally {
      onGetMeToZeroRunningChange?.(false);
    }
  };
  const cleanupThreads = async (query: string) => {
    const accountEmail = sampleMode ? SAMPLE_MAIL_ACCOUNT : gmailAccountEmail;
    if (!accountEmail) {
      setGmailActionError(t("mail.compose.gmailActionError"));
      return;
    }
    const items: InboxThreadItem[] = [];
    let cursor: string | null = null;
    try {
      do {
        const page = await listInboxThreadsForCleanup.mutateAsync({
          splitId: "important",
          searchQuery: query,
          sample: sampleMode,
          ...(cursor ? { cursor } : {}),
          ...(!sampleMode && gmailAccountEmail
            ? { accountEmail: gmailAccountEmail }
            : {}),
        });
        items.push(...(page?.items ?? []));
        cursor = page?.page?.nextCursor ?? null;
      } while (cursor && items.length < 1000);
    } catch (error) {
      const message =
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError");
      setGmailActionError(message);
      onNotice?.(message);
      return;
    }
    // Record the run before its threads move, so the history dialog can list and
    // undo it even if the page closes mid-run.
    const bulkActionId = `gmtz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await recordBulkActionMutation.mutateAsync({
        id: bulkActionId,
        accountEmail,
        actionType: "getMeToZero",
        query,
        threadIds: items.map((item) => item.threadId),
        threadCount: items.length,
        totalAppliedThreadCount: items.length,
        status: "applying",
        active: true,
      });
    } catch (error) {
      setGmailActionError(
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
      );
      return;
    }
    for (const item of items)
      updateThreadTriage(
        { isArchived: true },
        item.threadId,
        false,
        false,
        item,
      );
    try {
      await updateBulkActionMutation.mutateAsync({
        id: bulkActionId,
        status: "applied",
        active: false,
        threadCount: items.length,
      });
    } catch (error) {
      setGmailActionError(
        actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
      );
    }
  };
  const restoreBulkActionThreads = (threadIds: string[]) =>
    Promise.all(
      threadIds.map((threadId) =>
        updateThreadTriage(
          { isArchived: false },
          threadId,
          false,
          true,
          filteredItems.find((candidate) => candidate.threadId === threadId),
        ),
      ),
    );
  const goToNextSplit = () => {
    const currentSplit = new URLSearchParams(window.location.search).get(
      "split",
    );
    const index = visibleSplits.findIndex((split) => split.id === currentSplit);
    const next =
      visibleSplits[((index < 0 ? 0 : index) + 1) % visibleSplits.length];
    if (next) goToSplit(next.id);
  };
  const senderMessage =
    commandThread && threadId === commandThread.threadId && threadMessages
      ? (threadMessages.find(
          (message) =>
            focusedThreadMessage?.threadId === commandThread.threadId &&
            message.id === focusedThreadMessage.messageId,
        ) ?? threadMessages.at(-1))
      : undefined;
  const senderEmail = senderMessage?.fromEmail?.trim() ?? "";
  const senderDomain = senderDomainOf(senderEmail);
  const senderIsMe =
    senderEmail.toLowerCase() === gmailAccountEmail?.trim().toLowerCase();
  const focusedMessage = senderMessage;
  const focusedAttachments = copyableAttachments(focusedMessage);
  const copyToClipboard = (
    text: string,
    successMessage: string,
    html?: string,
  ) => {
    void writeClipboardText(
      text,
      html === undefined ? undefined : { html },
    ).then(
      (copied) =>
        onNotice?.(copied ? successMessage : t("mail.workspace.copyFailed")),
      () => onNotice?.(t("mail.workspace.copyFailed")),
    );
  };
  const copyFocusedMessage = (toDraft = false) => {
    if (!commandThread || !focusedMessage) return;
    copyToClipboard(
      messageText(focusedMessage, commandThread.subject),
      t(
        toDraft
          ? "mail.workspace.copiedMessageToDraft"
          : "mail.workspace.copiedMessage",
      ),
      withPastableDraft(
        messageHtml(focusedMessage, commandThread.subject, {
          allowRemoteImages: remoteImagePolicy !== "block-all",
        }),
        focusedMessage,
        commandThread.subject,
      ),
    );
  };
  const copyFocusedAttachments = () =>
    copyToClipboard(
      attachmentsText(focusedAttachments),
      t("mail.workspace.copiedAttachments"),
    );
  const copyPrivateLink = () => {
    if (!commandThread) return;
    const link = conversationThreadUrl({
      origin: window.location.origin,
      basePath: appBasePath(),
      threadId: commandThread.threadId,
      accountEmail: mailSource === "gmail" ? (gmailAccountEmail ?? null) : null,
      sample: mailSource === "sample",
    });
    copyToClipboard(
      link,
      t("mail.workspace.copiedLink", { link: privateLinkLabel(link) }),
      `<a href="${link}">${link}</a>`,
    );
  };
  // Creates (or reuses) the link first, so the copied text is always a live
  // link and a failure says so instead of copying nothing.
  const copySharedLink = () => {
    void threadShare
      .share()
      .then(async (link) => {
        const copied = await writeClipboardText(absoluteShareUrl(link));
        onNotice?.(
          copied
            ? t("mail.workspace.sharing.linkCopiedToClipboard")
            : t("mail.workspace.copyFailed"),
        );
      })
      .catch(() => onNotice?.(t("mail.workspace.sharing.shareFailed")));
  };
  const stopSharingConversation = () => {
    void threadShare
      .stop()
      .then(() => onNotice?.(t("mail.workspace.sharing.stopped")))
      .catch(() => onNotice?.(t("mail.workspace.sharing.stopFailed")));
  };
  const openShareDialog = () => {
    if (!commandThread) return;
    window.dispatchEvent(
      new CustomEvent(SHARE_CONVERSATION_EVENT, {
        detail: { threadId: commandThread.threadId },
      }),
    );
  };
  const setSampleImportance = useActionMutation("set-sample-importance");
  const [senderMove, setSenderMove] = useState<{
    sender: string;
    destination: "important" | "other";
  } | null>(null);
  const moveSampleImportance = (
    scope: "thread" | "sender",
    key: string,
    split: "important" | "other",
  ) => {
    void setSampleImportance
      .mutateAsync({ operation: "move", scope, key, split })
      .catch((error) =>
        onNotice?.(
          actionErrorMessage(error) ?? t("mail.compose.gmailActionError"),
        ),
      );
  };
  const importance =
    commandThread &&
    mailSource === "gmail" &&
    splits.some((split) => split.id === "other")
      ? threadImportance(commandThread.labels)
      : commandThread && mailSource === "sample"
        ? sampleThreadImportance(commandThread.labels)
        : undefined;
  const moveThreadToImportance =
    canEditMail && commandThread && importance
      ? mailSource === "sample"
        ? (destination: "important" | "other") =>
            moveSampleImportance("thread", commandThread.threadId, destination)
        : moveToLabel
          ? (destination: "important" | "other") => {
              void moveToLabel(
                {
                  thread: commandThread,
                  ...importanceMove(commandThread.labels, destination),
                  message: "mail.thread.movingTo",
                  completedMessage: "mail.thread.movedTo",
                  messageValues: {
                    name: importanceDestinationName(destination),
                  },
                },
                true,
              ).catch((error) =>
                onNotice?.(
                  actionErrorMessage(error) ??
                    t("mail.compose.gmailActionError"),
                ),
              );
            }
          : null
      : null;
  const importanceMoveLabel = importanceMovePalette
    ? t("mail.thread.moveConversationTo", {
        name: importanceDestinationName(importanceMovePalette),
      })
    : null;
  const sampleMoveSender =
    mailSource === "sample" &&
    commandThread &&
    !threadInFolder(commandThread, "SPAM", folderId) &&
    !threadInFolder(commandThread, "TRASH", folderId)
      ? commandThread.fromEmail.trim().toLowerCase()
      : "";
  const senderMoveLabel =
    importanceMovePalette &&
    sampleMoveSender &&
    sampleMoveSender !== SAMPLE_MAIL_ACCOUNT
      ? t("mail.thread.splitMoveAllFrom", {
          source: sampleMoveSender,
          split: importanceDestinationName(importanceMovePalette),
        })
      : null;
  const phishingReportable = Boolean(
    commandThread &&
    canEditMail &&
    mailSource === "gmail" &&
    !threadInFolder(commandThread, "SPAM", folderId),
  );
  // Reports go to the spam folder through the same path as Mark as Spam; the
  // account has no reporting address to forward the message to.
  const reportPhishing = () => {
    if (!commandThread || !phishingReportable) return;
    if (moveToFolder([commandThread], "SPAM", true) !== false)
      onNotice?.(t("mail.workspace.phishingReported"));
  };
  const composeRecipientFacts = useComposeRecipientFacts(commandOpen);
  const calendarEventEditor = useCalendarEventEditorMode();
  const unsubscribeBulk = (kind: "mark-done" | "trash") => {
    if (!senderMessage?.listUnsubscribe || !senderEmail) return;
    senderControls?.unsubscribeBulk({
      kind,
      sender: senderEmail,
      listUnsubscribe: senderMessage.listUnsubscribe,
      listUnsubscribePost: senderMessage.listUnsubscribePost === true,
    });
  };
  const selfNoteRecipientEmail = resolveSelfNoteRecipientEmail(
    gmailAccountEmail,
    sampleMode,
  );
  const contactUsPending = useRef(false);
  const registryActions = createPaletteRegistryActions({
    ...(onAddKnowledge ? { addKnowledge: onAddKnowledge } : {}),
    close: closeCommandPalette,
    senderControls:
      senderControls && senderMessage && canEditMail && !senderIsMe
        ? {
            unsubscribe: () => {
              if (!senderMessage.listUnsubscribe) return;
              senderControls.unsubscribe({
                sender: senderEmail,
                listUnsubscribe: senderMessage.listUnsubscribe,
                listUnsubscribePost: senderMessage.listUnsubscribePost === true,
              });
            },
            unsubscribeMarkDoneAll: () => unsubscribeBulk("mark-done"),
            unsubscribeTrashAll: () => unsubscribeBulk("trash"),
            blockSender: senderEmail
              ? () => senderControls.blockSender(senderEmail)
              : null,
            blockDomain:
              senderDomain && senderDomainCanBeBlocked(senderDomain)
                ? () => senderControls.blockDomain(senderDomain)
                : null,
          }
        : null,
    calendarEventEditorOpen: calendarEventEditor !== null,
    composeDraft: composeOpen
      ? {
          focusField: focusComposeField,
          removeRecipients: runComposeRecipientCommand,
          runCommand: runComposeDraftCommand,
          domains: composeRecipientFacts.domains,
        }
      : null,
    popOutDraftAndSearch:
      composeOpen && popoutAndCelebrationLab
        ? requestPopOutDraftAndSearch
        : null,
    popOutDraft:
      threadId && canEditMail
        ? (mode) => {
            if (isMailLabEnabled("popoutAndCelebration")) {
              openComposePopoutWindow({
                threadId,
                mode,
                ...(focusedMessage && !isUnsentMessage(focusedMessage)
                  ? { messageId: focusedMessage.id }
                  : {}),
              });
            }
          }
        : null,
    popInDraft: draftPoppedOut ? () => popInDraft() : null,
    expandThread:
      commandThread && threadMessages?.length
        ? (command) => {
            if (command === "header") {
              const messageId =
                focusedThreadMessage?.threadId === commandThread.threadId
                  ? focusedThreadMessage.messageId
                  : threadMessages.at(-1)?.id;
              if (!messageId) return;
              window.requestAnimationFrame(() =>
                window.dispatchEvent(
                  new CustomEvent(MESSAGE_HEADER_TOGGLE_EVENT, {
                    detail: messageId,
                  }),
                ),
              );
              return;
            }
            window.requestAnimationFrame(() =>
              window.dispatchEvent(
                new CustomEvent(THREAD_EXPANSION_EVENT, {
                  detail: command === "all" ? "toggle-all" : "cycle-current",
                }),
              ),
            );
          }
        : null,
    goToInbox,
    goToFolder,
    goToOther: splits.some((split) => split.id === "other")
      ? () => goToSplit("other")
      : null,
    nextSplit: visibleSplits.length > 1 ? goToNextSplit : null,
    addAccount: onAddAccount,
    switchAccounts: () => {
      setCommandQuery("");
      setAccountsMode(true);
    },
    openAccountSettings: onOpenAccountSettings,
    ...(onOpenSettings ? { openSettings: onOpenSettings } : {}),
    signOut: onSignOut ?? null,
    openGetMeToZero: canEditMail
      ? () => updateParams({ getMeToZero: "1" })
      : null,
    // The dialog lives in this region, which only mounts while the palette is
    // open; a local flag would be lost when `run()` closes the palette first.
    // The URL parameter keeps the dialog mounted for its own open state.
    openBulkActions: canEditMail
      ? () => updateParams({ bulkActions: "1" })
      : null,
    openAdvancedSearch: onOpenAdvancedSearch,
    openSelfNote: selfNoteRecipientEmail
      ? () =>
          openCompose(selfNoteRecipientEmail, false, false, {
            subject: NOTE_TO_SELF_SUBJECT,
          })
      : null,
    openAskAi: () => updateParams({ askAi: "1" }),
    setTheme: (theme) => setTheme(theme),
    setCalendar: (view) => {
      if (view === null) updateParams(getCloseCalendarParams());
      else {
        updateParams({ destination: "calendar", view });
      }
    },
    removeReminder: (() => {
      if (!canEditMail) return null;
      const actionableThreads =
        !threadId && bulkActionThreads.length > 1
          ? bulkActionThreads
          : commandThread
            ? [commandThread]
            : bulkActionThreads;
      const targets = actionableThreads.filter(hasThreadReminder);
      if (!targets.length) return null;
      return () => {
        for (const target of targets) {
          updateThreadTriage(
            { reminderAt: null, reminderMoveToInbox: true },
            target.threadId,
          );
        }
      };
    })(),
    thread:
      commandThread && threadId === commandThread.threadId && canEditMail
        ? {
            reply: () => openReply(),
            replyAll: () => openReply(undefined, { all: true }),
            forward: threadMessages?.length
              ? () =>
                  openForward(
                    focusedMessage ??
                      threadMessages[threadMessages.length - 1]!,
                  )
              : null,
            toggleRead: () =>
              updateThreadTriage(
                { isUnread: !commandThread.isUnread },
                commandThread.threadId,
              ),
            removeAllLabels: () => removeAllLabels(commandThread),
          }
        : null,
    listItems: threadId || composeOpen ? null : filteredItems,
    inboxComplete,
    selection: selectedForAction,
    setSelection: setSelectedForAction,
    highlightedThreadId: selectedItem?.threadId ?? null,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    toggleNoReply,
    openFilterChooser: () => setCommandQuery("Filter "),
    toggleQuickTips: onToggleQuickTips,
    ...(demoMode.settings
      ? {
          toggleDemoMode: () =>
            void demoMode.change({ enabled: !demoMode.enabled }),
        }
      : {}),
    toggleBacktickEscape: () =>
      saveMailSetting("backtickEscape", !backtickEscape),
    toggleSendAndDone: () => {
      const next = !sendAndDoneEnabled;
      saveMailSetting("sendAndDone", next);
      void mailWorkflow
        .persist({ sendAndDone: next })
        .catch(() => saveMailSetting("sendAndDone", !next));
    },
    toggleRsvpAndDone: () =>
      saveMailSetting("rsvpAndDone", !rsvpAndDoneEnabled),
    toggleConvertHyphen: () =>
      saveMailSetting("convertHyphenToBullet", !convertHyphenToBullet),
    toggleSenderFullNames: () =>
      saveMailSetting("showSenderFullNames", !showSenderFullNames),
    openHelpDestination: (destination) =>
      window.open(
        destination === "learn" ? docsUrl("") : docsUrl("getting-started"),
        "_blank",
        "noopener,noreferrer",
      ),
    openContactUs: () => {
      contactUsPending.current = true;
    },
    openFeedback: () => window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT)),
    openTutorial: () => window.dispatchEvent(new Event(OPEN_TUTORIAL_EVENT)),
    focusMeetWith: () => window.dispatchEvent(new Event(FOCUS_MEET_WITH_EVENT)),
    openRecurringAvailability: () =>
      window.dispatchEvent(new Event(OPEN_BOOKING_PAGE_EDITOR_EVENT)),
    ...(canEditCalendarDisplay
      ? {
          toggleCalendarWeekends: () =>
            saveMailSetting("showWeekends", !showWeekends),
          toggleDeclinedEvents: () =>
            saveMailSetting("showDeclinedEvents", !showDeclinedEvents),
        }
      : {}),
    createEvent: onCreateEvent,
    createEventFromDraft: canEditMail ? onCreateEventFromDraft : null,
    // app-req-ignore: Check for Updates loads the newest deployed build, which only a document reload can do.
    checkForUpdates: () => window.location.reload(),
    forceCalendarSync: () =>
      void queryClient.refetchQueries({
        queryKey: ["action", "list-calendar-events"],
      }),
    createSnippet: canEditMail ? onCreateSnippet : null,
    useSnippet: canEditMail ? openSnippetPicker : null,
    discardDraft: !canEditMail
      ? null
      : composeOpen
        ? (onDiscardDraft ?? null)
        : selectedDraftIds?.size && onDiscardSelectedDrafts
          ? () => onDiscardSelectedDrafts([...selectedDraftIds])
          : null,
    discardSnippet: canEditMail
      ? () => window.dispatchEvent(new Event(DISCARD_SNIPPET_EVENT))
      : null,
    copyCurrentLocation: onCopyCurrentLocation,
    threadCommands: {
      ...(shareable
        ? {
            shareConversation: openShareDialog,
            copySharedLink,
            stopSharing:
              threadShare.state.status === "shared"
                ? stopSharingConversation
                : null,
          }
        : {}),
      ...(moveThreadToImportance
        ? {
            moveToImportant: () => setImportanceMovePalette("important"),
            moveToOther: () => setImportanceMovePalette("other"),
          }
        : {}),
      ...(commandThread ? { copyPrivateLink } : {}),
      ...(commandThread && threadId === commandThread.threadId
        ? {
            copyMessageToDraft: focusedMessage
              ? () => copyFocusedMessage(true)
              : null,
            copyAttachments: focusedAttachments.length
              ? copyFocusedAttachments
              : null,
            reportPhishing: phishingReportable ? reportPhishing : null,
            saveAsPdf: () => void printThread(() => undefined),
          }
        : {}),
    },
  });
  const countVisibleItems = () => getVisibleCommandItems().length;
  const registryContext = {
    multipleThreadsSelected: hasMultipleActionableThreads(
      Boolean(threadId),
      selectedForAction.selectedThreadIds,
      filteredItems.map((item) => item.threadId),
    ),
    threadPaneView: Boolean(threadId),
    platform:
      typeof navigator !== "undefined" && navigator.platform.includes("Mac")
        ? ("mac" as const)
        : ("other" as const),
    ...createPaletteRegistryContext({
      synthetic: data?.source === "sample",
      composeOpen,
      draftPoppedOut,
      ...(composeDraftEmpty !== undefined
        ? { draftEmpty: composeDraftEmpty }
        : {}),
      draftRecipients: composeRecipientFacts,
      selectedDraftCount: selectedDraftIds?.size ?? 0,
      calendarEventEditor,
      snippetsView:
        destination === "mail" && folderId === "snippets" && !threadId,
      threadOpen: Boolean(threadId),
      selectedThread: commandThread,
      selectedThreads: bulkActionThreads,
      dark: isDark,
      calendarOpen: destination === "calendar",
      calendarWeek: calendarView === "week",
      assistantAvailable:
        data?.source !== "sample" || localAssistantAccessState.enabled,
      canWrite: canEditMail,
      filterUnreadAvailable: canFilterUnread,
      filterStarredAvailable: canFilterStarred,
      filterImportantAvailable: canFilterImportant,
      filterNoReplyAvailable: canFilterNoReply,
      ...(canEditCalendarDisplay
        ? {
            calendarWeekendsVisible: showWeekends,
            declinedEventsVisible: showDeclinedEvents,
          }
        : {}),
      quickTipsEnabled,
      ...(demoMode.settings ? { demoModeEnabled: demoMode.enabled } : {}),
      backtickAsEscapeEnabled: backtickEscape,
      sendAndDoneEnabled,
      rsvpAndDoneEnabled,
      convertHyphenToBulletsEnabled: convertHyphenToBullet,
      senderFullNamesEnabled: showSenderFullNames,
      sharing: shareable
        ? { sharedByCurrentUser: threadShare.state.status === "shared" }
        : null,
      threadFacts: commandThread
        ? {
            hasSubject: Boolean(commandThread.copyableSubject),
            focusedMessageHasAttachments: focusedAttachments.length > 0,
            importance,
            phishingReportingAvailable: phishingReportable,
          }
        : null,
      sender:
        senderEmail && !senderIsMe
          ? {
              email: senderEmail,
              listUnsubscribe: senderMessage?.listUnsubscribe,
            }
          : null,
    }),
  };
  // Reply All and Forward run the reading pane's own handlers, and those read
  // the reader's `threadMessages` for `threadId`, not `commandThread`. That is
  // only the same conversation when the highlighted thread IS the open reader
  // and its messages have arrived. The palette also runs with a highlighted
  // conversation that was never opened (L on an inbox row sets `commandThread`
  // without opening its reading pane), so in that state the rows are absent
  // rather than enabled-but-inert, matching the registry's thread context
  // above, which requires the same identity.
  const commandThreadIsOpenReader = Boolean(
    commandThread && threadId === commandThread.threadId,
  );
  const commandThreadMessagesLoaded =
    commandThreadIsOpenReader && Boolean(threadMessages?.length);
  const printLabel = t("mail.thread.print");
  const exactPrintQuery =
    commandQuery.trim().toLocaleLowerCase() === printLabel.toLocaleLowerCase();
  const printCommand = commandThreadIsOpenReader ? (
    <MailPaletteCommandItem
      paletteId="thread:print"
      highlightedPaletteId={highlightedPaletteId}
      value={printLabel}
      onSelect={() => void printThread(closeCommandPalette)}
    >
      {printLabel} <span>⌘P</span>
    </MailPaletteCommandItem>
  ) : null;
  const inviteFor = useCalendarInvites(threadMessages ?? [], {
    accountEmail: gmailAccountEmail ?? undefined,
    threadId: commandThread?.threadId,
    enabled: commandThreadIsOpenReader && commandThreadMessagesLoaded,
  });
  const rsvpInvite = commandThreadIsOpenReader
    ? rsvpableInvite(
        threadMessages ?? [],
        inviteFor,
        gmailAccountEmail ?? undefined,
      )
    : null;
  const respondToInvite = useActionMutation("respond-to-calendar-invite");
  const { rsvpAndDone } = useMailSettings();
  const runRsvp = async (commandId: RsvpCommandId) => {
    if (!commandThread || !gmailAccountEmail || !rsvpInvite) return;
    const response = RSVP_COMMAND_ANSWERS[commandId];
    const shouldMarkDone =
      rsvpAndDone && commandThread.labels.includes("INBOX");
    setCommandOpen(false);
    const offlineNotice = rsvpOfflineNotice(workspaceOnline, t);
    if (offlineNotice) {
      setGmailActionError(offlineNotice);
      onNotice?.(offlineNotice);
      return;
    }
    try {
      await respondToInvite.mutateAsync({
        accountEmail: gmailAccountEmail,
        uid: rsvpInvite.uid,
        response,
        // when no scope is chosen.
        scope: "this",
        ...(rsvpInvite.occurrenceStart
          ? { occurrenceStart: rsvpInvite.occurrenceStart }
          : {}),
      });
    } catch (error) {
      setGmailActionError(
        actionErrorMessage(error) ??
          (error instanceof Error ? error.message : String(error)),
      );
      return;
    }
    onNotice?.(
      t("mail.thread.rsvpRespondedThis", {
        answer: t(
          response === "accepted"
            ? "mail.thread.rsvpAnswerYes"
            : response === "tentative"
              ? "mail.thread.rsvpAnswerMaybe"
              : "mail.thread.rsvpAnswerNo",
        ),
      }),
    );
    if (shouldMarkDone) {
      updateThreadTriage(
        { isArchived: true },
        commandThread.threadId,
        false,
        false,
        commandThread,
      );
    }
  };
  const mainNavigationGroup = (
    <CommandGroup heading={t("mail.navigation.main")}>
      <MailPaletteCommandItem
        paletteId="main:compose"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={COMPOSE_COMMAND_ALIASES.filter(
          (alias) => matchScore(alias, commandQuery.trim()) > 0,
        )}
        value="Compose"
        onSelect={() => {
          openCompose();
          setCommandOpen(false);
        }}
      >
        <PaletteRowContent
          icon={IconPencil}
          label={t("mail.commandLabels.compose")}
          shortcut="C"
        />
      </MailPaletteCommandItem>
      {popoutAndCelebrationLab ? (
        <MailPaletteCommandItem
          paletteId="main:compose-popout"
          highlightedPaletteId={highlightedPaletteId}
          className="mail-palette-result-row mail-palette-selected-thread-action"
          value={t(
            /* i18n-key-ignore */
            "mail.workspace.palettePopOutCompose" /* i18n-key-ignore */,
            {
              defaultValue: "Pop Out Compose",
            },
          )}
          onSelect={() => {
            closeCommandPalette();
            openComposePopoutWindow();
          }}
        >
          <PaletteRowContent
            icon={IconWindowMaximize}
            label={t(
              /* i18n-key-ignore */
              "mail.workspace.palettePopOutCompose" /* i18n-key-ignore */,
              {
                defaultValue: "Pop Out Compose",
              },
            )}
            shortcut="Shift+C"
          />
        </MailPaletteCommandItem>
      ) : null}
      <MailPaletteCommandItem
        paletteId="main:search"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={["Look Up"]}
        value={t("mail.workspace.search")}
        onSelect={() => {
          updateParams({ search: "1" }, false);
          setCommandOpen(false);
        }}
      >
        <PaletteRowContent
          icon={IconSearch}
          label={t("mail.workspace.search")}
          shortcut="/"
        />
      </MailPaletteCommandItem>
      {commandQuery.trim().length === 0 ? (
        <MailPaletteCommandItem
          paletteId="main:filter"
          highlightedPaletteId={highlightedPaletteId}
          className="mail-palette-result-row mail-palette-selected-thread-action"
          value="Filter Conversations"
          onSelect={() => setCommandQuery("Filter ")}
        >
          <PaletteRowContent
            icon={IconFilter}
            label={t("mail.commandLabels.filterConversations", {
              defaultValue: "Filter Conversations",
            })}
          />
        </MailPaletteCommandItem>
      ) : null}
      <MailPaletteCommandItem
        paletteId="main:mail"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={["Inbox", "go to Inbox"]}
        value={t("mail.navigation.mail")}
        onSelect={() => {
          goToInbox();
          setCommandOpen(false);
        }}
      >
        <PaletteRowContent
          icon={IconMail}
          label={t("mail.navigation.mail")}
          shortcut="G then I"
        />
      </MailPaletteCommandItem>
      <MailPaletteCommandItem
        paletteId="main:drafts"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={["go to Drafts"]}
        value={t("mail.workspace.draftsTitle")}
        onSelect={() => {
          goToDrafts();
          setCommandOpen(false);
        }}
      >
        <PaletteRowContent
          icon={IconNote}
          label={t("mail.workspace.draftsTitle")}
          shortcut="G then D"
        />
      </MailPaletteCommandItem>
      <MailPaletteCommandItem
        paletteId="main:calendar"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        value={t("mail.navigation.calendar")}
        onSelect={() => {
          setDestination("calendar");
          setCommandOpen(false);
        }}
      >
        <PaletteRowContent
          icon={IconCalendar}
          label={t("mail.navigation.calendar")}
        />
      </MailPaletteCommandItem>
      <MailPaletteCommandItem
        paletteId="main:keyboard-help"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={KEYBOARD_HELP_ALIASES}
        value="Shortcuts"
        onSelect={() => {
          closeCommandPalette();
          setKeyboardHelpOpen(true);
        }}
      >
        <PaletteRowContent
          icon={IconKeyboard}
          label={t("mail.commandLabels.shortcuts")}
        />
      </MailPaletteCommandItem>
      {data?.source !== "sample" || localAssistantAccessState.enabled ? (
        <MailPaletteCommandItem
          paletteId="main:ask-ai"
          highlightedPaletteId={highlightedPaletteId}
          className="mail-palette-result-row mail-palette-selected-thread-action"
          keywords={[
            "AI Search",
            "Semantic Search",
            "How do I…?",
            "How can I…?",
            "How to…",
            "Learn More",
          ]}
          value={t("mail.askAi.title")}
          onSelect={() => {
            updateParams({ askAi: "1" });
            setCommandOpen(false);
          }}
        >
          <span className="mail-palette-selected-thread-action-icon">
            <IconMessageCircle aria-hidden="true" size={18} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {t("mail.askAi.title")}
          </span>
          <CommandShortcut className="mail-command-shortcut">?</CommandShortcut>
        </MailPaletteCommandItem>
      ) : null}
      {isHouse && !demoMode.enabled ? (
        <MailPaletteCommandItem
          paletteId="main:mods"
          highlightedPaletteId={highlightedPaletteId}
          className="mail-palette-result-row mail-palette-selected-thread-action"
          keywords={["Mods", "Customize", "Extensions"]}
          value={t("mail.mods.title")}
          onSelect={() => {
            updateParams({ mods: "1" });
            setCommandOpen(false);
          }}
        >
          <span className="mail-palette-selected-thread-action-icon">
            <IconPuzzle aria-hidden="true" size={18} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {t("mail.mods.title")}
          </span>
        </MailPaletteCommandItem>
      ) : null}
      <MailPaletteCommandItem
        paletteId="main:settings"
        highlightedPaletteId={highlightedPaletteId}
        className="mail-palette-result-row mail-palette-selected-thread-action"
        keywords={["Preferences", "Options"]}
        value={t("mail.context.settings")}
        onSelect={() => {
          retainClosedModalHistoryEntry();
          closeCommandPalette();
          if (onOpenSettings) onOpenSettings();
          else openSettingsPage();
        }}
      >
        <PaletteRowContent
          icon={IconSettings}
          label={t("mail.context.settings")}
        />
      </MailPaletteCommandItem>
    </CommandGroup>
  );
  const splitsGroup = (
    <CommandGroup heading={t("mail.inbox.splitsLabel")}>
      {splits.map((split) => {
        const label = splitLabel(split);
        return (
          <MailPaletteCommandItem
            key={split.id}
            paletteId={`split:${split.id}`}
            highlightedPaletteId={highlightedPaletteId}
            className="mail-palette-result-row mail-palette-selected-thread-action"
            value={label}
            onSelect={() => {
              goToSplit(split.id);
              setCommandOpen(false);
            }}
          >
            <PaletteRowContent icon={IconArrowsSplit} label={label} />
            {typeof split.unread === "number" && split.unread > 0 ? (
              <CommandShortcut>{split.unread}</CommandShortcut>
            ) : null}
          </MailPaletteCommandItem>
        );
      })}
    </CommandGroup>
  );

  const commandSurface = commandOpen ? (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeCommandPalette();
      }}
    >
      <DialogContent
        aria-modal="true"
        className="mail-command-dialog-content"
        container={commandDialogPortalRef.current ?? undefined}
        hideClose
        overlayClassName="mail-command-dialog-overlay"
        onCloseAutoFocus={(event) => {
          if (!contactUsPending.current) return event.preventDefault();
          contactUsPending.current = false;
          queueMicrotask(() =>
            window.dispatchEvent(new Event(OPEN_CONTACT_US_EVENT)),
          );
        }}
        onEscapeKeyDown={(event) => {
          if (getCommandEscapeAction(commandQuery.length) === "clear-query") {
            event.preventDefault();
            setCommandQuery("");
            commandInputRef.current?.focus();
          } else if (accountsMode) {
            event.preventDefault();
            setAccountsMode(false);
            commandInputRef.current?.focus();
          }
        }}
        onFocusCapture={(event) => {
          if (event.target !== commandInputRef.current) {
            commandInputRef.current?.focus({ preventScroll: true });
          }
        }}
        onKeyDownCapture={(event) => {
          const navigation = getCommandNavigationKey({
            key: event.key,
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            altKey: event.altKey,
            shiftKey: event.shiftKey,
            isComposing: event.nativeEvent.isComposing,
          });
          if (navigation) {
            const items = getVisibleCommandItems();
            event.preventDefault();
            event.stopPropagation();

            if (items.length === 0) {
              setHighlightedCommandItem(null);
              return;
            }

            keyboardPointerPriorityItemRef.current =
              pointerHoveredCommandItemRef.current ?? items[0] ?? null;

            if (navigation.jump) {
              const jumpIndex = getCommandJumpIndex(
                items.length,
                navigation.direction,
              );
              setHighlightedCommandItem(
                jumpIndex === null ? null : (items[jumpIndex] ?? null),
              );
              return;
            }

            const currentIndex = items.indexOf(
              highlightedCommandItemRef.current as HTMLElement,
            );
            if (
              commandStartsUnhighlightedRef.current &&
              navigation.direction === "up" &&
              currentIndex <= 0
            ) {
              setHighlightedCommandItem(null);
              return;
            }

            const nextIndex = getNextCommandHighlightIndex(
              currentIndex,
              items.length,
              navigation.direction,
              commandStartsUnhighlightedRef.current,
            );
            setHighlightedCommandItem(
              nextIndex === null ? null : (items[nextIndex] ?? null),
            );
            return;
          }

          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            if (event.repeat) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (
              commandStartsUnhighlightedRef.current &&
              highlightedCommandItemRef.current === null &&
              data?.source === "sample" &&
              !commandThread &&
              !composeOpen &&
              !selectedItem &&
              !listKeyboardFocused &&
              commandQuery.length === 0
            ) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }

            const item = resolveEnterItem();
            if (!item) {
              if (commandQuery.length > 0) setPendingEnterQuery(commandQuery);
              return;
            }

            event.preventDefault();
            event.stopPropagation();
            item.click();
          }
        }}
        onMouseMoveCapture={(event) => {
          if (!(event.target instanceof HTMLElement)) return;
          const item = event.target.closest<HTMLElement>(
            ".mail-command-list [cmdk-item]",
          );
          if (
            !item ||
            item.hidden ||
            item.getAttribute("aria-disabled") === "true" ||
            item.getAttribute("data-disabled") === "true"
          ) {
            return;
          }
          pendingMouseMoveItemRef.current = item;
          if (mouseMoveRafRef.current !== null) return;
          mouseMoveRafRef.current = window.requestAnimationFrame(() => {
            mouseMoveRafRef.current = null;
            const hovered = pendingMouseMoveItemRef.current;
            pendingMouseMoveItemRef.current = null;
            if (!hovered || !hovered.isConnected) return;
            pointerHoveredCommandItemRef.current = hovered;
            if (hovered === keyboardPointerPriorityItemRef.current) return;
            keyboardPointerPriorityItemRef.current = null;
            setHighlightedCommandItem(hovered, "pointer");
          });
        }}
      >
        <DialogTitle className="sr-only">
          {accountsMode
            ? t("mail.accounts.paletteTitle")
            : t("mail.workspace.commandPlaceholder")}
        </DialogTitle>
        <Command
          loop
          disablePointerSelection
          label={t("mail.workspace.commandPlaceholder")}
          className="mail-command-root"
        >
          <div className="mail-command-content">
            <PaletteCommandHeader
              {...(accountsMode ? { icon: IconUserSquareRounded } : {})}
              productName={!accountsMode}
              title={
                accountsMode
                  ? t("mail.accounts.paletteTitle")
                  : t("mail.workspace.commandThreadTitle")
              }
            />
            <CommandInput
              autoFocus
              className={
                accountsMode
                  ? "mail-command-input sr-only"
                  : "mail-command-input"
              }
              ref={commandInputRef}
              value={commandQuery}
              readOnly={accountsMode}
              onValueChange={(value) => {
                if (accountsMode) return;
                setCommandQuery(value);
                window.requestAnimationFrame(highlightFirstCommandItem);
              }}
              placeholder={
                commandQuery.length === 0
                  ? t("mail.workspace.commandTryPlaceholder")
                  : t("mail.workspace.commandPlaceholder")
              }
            />
            <PaletteResultList onClose={closeCommandPalette}>
              {accountsMode ? (
                <CommandList className="mail-command-list">
                  <PaletteAccountsResults
                    accounts={accountChoices}
                    currentEmail={gmailAccountEmail}
                    shortcutModifier={accountShortcutModifier()}
                    addAccountLabel={t("mail.inbox.addAccount")}
                    highlightedPaletteId={highlightedPaletteId}
                    onSelectAccount={(email) => {
                      onChangeAccount(email);
                      closeCommandPalette();
                    }}
                    onAddAccount={() => {
                      closeCommandPalette();
                      onAddAccount();
                    }}
                  />
                </CommandList>
              ) : (
                <CommandList
                  className={
                    commandQuery.trim()
                      ? "mail-command-list mail-command-list-filtered"
                      : "mail-command-list"
                  }
                >
                  <CommandEmpty>
                    {commandQuery.trim()
                      ? t("mail.workspace.commandTryHint")
                      : t("mail.workspace.noMatchingCommand")}
                  </CommandEmpty>
                  {composeOpen && !commandQuery.trim() ? (
                    <CommandGroup className="mail-palette-selected-thread-actions">
                      {[
                        {
                          id: "compose:send",
                          label: t("mail.compose.send"),
                          icon: <IconSend aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "enter"],
                          onSelect: () => {
                            setCommandOpen(false);
                            runComposeDraftCommand("send");
                          },
                        },
                        {
                          id: "compose:send-later",
                          label: t("mail.commandLabels.sendLater"),
                          icon: <IconSend aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "L"],
                          onSelect: () => {
                            setCommandOpen(false);
                            runComposeDraftCommand("send-later");
                          },
                        },
                        {
                          id: "compose:remind-me",
                          label: t("mail.commandLabels.remindMe"),
                          icon: <IconClock aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "H"],
                          onSelect: () => {
                            setCommandOpen(false);
                            runComposeDraftCommand("remind-me");
                          },
                        },
                        {
                          id: "compose:share-draft",
                          label: t("mail.compose.shareDraft"),
                          icon: <IconUsers aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "S"],
                          onSelect: () => {
                            if (isDraftShared(draftSharing.sharing)) {
                              unshareDraft?.onOpenChange(true);
                            } else {
                              void draftSharing.setShared(true);
                            }
                            setCommandOpen(false);
                          },
                        },
                        {
                          id: "compose:use-snippet",
                          label: t("mail.commandLabels.useSnippet"),
                          icon: <IconBraces aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", ";"],
                          onSelect: () => {
                            setCommandOpen(false);
                            openSnippetPicker();
                          },
                        },
                        {
                          id: "compose:attach",
                          label: t("mail.compose.attachTooltip"),
                          icon: <IconPaperclip aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "U"],
                          onSelect: () => {
                            setCommandOpen(false);
                            runComposeDraftCommand("attach");
                          },
                        },
                        {
                          id: "compose:discard-draft",
                          label: t("mail.commandLabels.discardDraft"),
                          icon: <IconTrash aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", ","],
                          onSelect: () => {
                            setCommandOpen(false);
                            onDiscardDraft?.();
                          },
                        },
                        {
                          id: "compose:change-to",
                          label: t("mail.commandLabels.changeTo"),
                          icon: <IconPencil aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "O"],
                          onSelect: () => {
                            setCommandOpen(false);
                            focusComposeField("to");
                          },
                        },
                        {
                          id: "compose:change-cc",
                          label: t("mail.commandLabels.changeCC"),
                          icon: <IconPencil aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "C"],
                          onSelect: () => {
                            setCommandOpen(false);
                            focusComposeField("cc");
                          },
                        },
                        {
                          id: "compose:change-bcc",
                          label: t("mail.commandLabels.changeBCC"),
                          icon: <IconPencil aria-hidden="true" size={16} />,
                          shortcuts: ["⌘", "shift", "B"],
                          onSelect: () => {
                            setCommandOpen(false);
                            focusComposeField("bcc");
                          },
                        },
                      ].map((action) => (
                        <MailPaletteCommandItem
                          key={action.id}
                          paletteId={action.id}
                          highlightedPaletteId={highlightedPaletteId}
                          className="mail-palette-result-row mail-palette-selected-thread-action"
                          value={action.label}
                          disabled={!canEditMail}
                          onSelect={action.onSelect}
                        >
                          <span
                            aria-hidden="true"
                            className="mail-palette-selected-thread-action-icon"
                          >
                            {action.icon}
                          </span>
                          <span className="mail-palette-selected-thread-action-label">
                            {action.label}
                          </span>
                          <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                            {action.shortcuts.map((shortcutKey) => (
                              <kbd key={shortcutKey}>
                                <span className="mail-palette-key-inner">
                                  {shortcutKey}
                                </span>
                              </kbd>
                            ))}
                          </CommandShortcut>
                        </MailPaletteCommandItem>
                      ))}
                    </CommandGroup>
                  ) : null}
                  {commandThread &&
                  data?.source !== "sample" &&
                  !(composeOpen && !commandQuery.trim()) ? (
                    <CommandGroup
                      className="mail-palette-selected-thread-actions"
                      heading={`${t("mail.thread.conversationActions")} · ${commandThread.subject || t("mail.inbox.noSubject")}`}
                    >
                      {THREAD_TRIAGE_COMMAND_IDS.map((commandId) => {
                        if (
                          commandId === "mail.remove-from-label" &&
                          !commandThread.labels.includes(
                            listRemovalLabelId({ folderId, folderLabelId }) ??
                              "INBOX",
                          )
                        )
                          return null;
                        const definition = MAIL_COMMAND_REGISTRY.find(
                          (entry) => entry.id === commandId,
                        );
                        if (!definition) return null;
                        const isOpenCommandThread = Boolean(
                          threadId && commandThread.threadId === threadId,
                        );
                        const unreadToggle = resolveUnreadToggle(
                          commandThread,
                          isOpenCommandThread,
                        );
                        const labelState = threadTriageLabelState(
                          commandThread,
                          folderId,
                          isOpenCommandThread,
                        );
                        const label = commandLabel(definition, labelState);
                        const aliases = resolveMailCommandAliases(
                          definition,
                          labelState,
                        );
                        const shortcut = definition.shortcutHints[0];
                        return (
                          <MailPaletteCommandItem
                            key={commandId}
                            paletteId={`thread:${commandId}`}
                            highlightedPaletteId={highlightedPaletteId}
                            className="mail-palette-result-row mail-palette-selected-thread-action"
                            value={label}
                            keywords={[...aliases]}
                            disabled={
                              !canEditMail || gmailThreadMutation.isPending
                            }
                            onSelect={() => {
                              if (commandId === "mail.mark-read") {
                                updateThreadTriage(
                                  { isUnread: unreadToggle.isUnread },
                                  commandThread.threadId,
                                );
                              } else if (commandId === "mail.mark-done") {
                                updateThreadTriage(
                                  {
                                    isArchived:
                                      commandThread.labels.includes("INBOX"),
                                  },
                                  commandThread.threadId,
                                  false,
                                  false,
                                  commandThread,
                                );
                              } else if (commandId === "mail.star") {
                                updateThreadTriage(
                                  { isStarred: !commandThread.isStarred },
                                  commandThread.threadId,
                                );
                              } else if (
                                commandId === "mail.remove-from-label"
                              ) {
                                const labelId =
                                  listRemovalLabelId({
                                    folderId,
                                    folderLabelId,
                                  }) ?? "INBOX";
                                void removeLabel(
                                  [commandThread],
                                  labelId,
                                  true,
                                );
                              } else if (
                                commandId === "mail.mute" ||
                                commandId === "mail.trash" ||
                                commandId === "mail.spam"
                              ) {
                                const label = {
                                  "mail.mute": "MUTE",
                                  "mail.trash": "TRASH",
                                  "mail.spam": "SPAM",
                                } as const;
                                moveToFolder(
                                  [commandThread],
                                  label[commandId],
                                  true,
                                );
                              } else if (commandId === "mail.remind-me") {
                                onRequestReminder(commandThread);
                              } else if (commandId === "mail.move") {
                                openMoveDialog(commandThread);
                              } else if (commandId === "mail.label") {
                                setGmailActionError("");
                                setLabelDialogMode("label");
                                setLabelDialogThread(commandThread);
                              }
                              setCommandOpen(false);
                            }}
                          >
                            <span
                              aria-hidden="true"
                              className="mail-palette-selected-thread-action-icon"
                            >
                              {threadTriageIcon(commandId)}
                            </span>
                            <span className="mail-palette-selected-thread-action-label">
                              {label}
                            </span>
                            {shortcut ? (
                              <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                                <kbd>
                                  <span className="mail-palette-key-inner">
                                    {shortcut}
                                  </span>
                                </kbd>
                              </CommandShortcut>
                            ) : null}
                          </MailPaletteCommandItem>
                        );
                      })}
                      {!commandThreadIsOpenReader ? (
                        <MailPaletteCommandItem
                          paletteId="thread:open"
                          highlightedPaletteId={highlightedPaletteId}
                          className="mail-palette-result-row mail-palette-selected-thread-action"
                          value={t("mail.thread.openConversation")}
                          onSelect={() => {
                            openItem(commandThread, true);
                            setCommandOpen(false);
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="mail-palette-selected-thread-action-icon"
                          >
                            <IconCornerDownRight aria-hidden="true" size={16} />
                          </span>
                          <span className="mail-palette-selected-thread-action-label">
                            {t("mail.thread.openConversation")}
                          </span>
                          <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                            <kbd>
                              <span className="mail-palette-key-inner">
                                Enter
                              </span>
                            </kbd>
                          </CommandShortcut>
                        </MailPaletteCommandItem>
                      ) : null}
                      {commandThreadIsOpenReader ? (
                        <MailPaletteCommandItem
                          paletteId="thread:reply-all"
                          highlightedPaletteId={highlightedPaletteId}
                          className="mail-palette-result-row mail-palette-selected-thread-action"
                          value={t("mail.thread.replyAll")}
                          disabled={
                            !canEditMail || !commandThreadMessagesLoaded
                          }
                          onSelect={() => {
                            openReply(undefined, { all: true });
                            setCommandOpen(false);
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="mail-palette-selected-thread-action-icon"
                          >
                            <IconArrowBackUp aria-hidden="true" size={16} />
                          </span>
                          <span className="mail-palette-selected-thread-action-label">
                            {t("mail.thread.replyAll")}
                          </span>
                          <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                            <kbd>
                              <span className="mail-palette-key-inner">
                                Enter
                              </span>
                            </kbd>
                          </CommandShortcut>
                        </MailPaletteCommandItem>
                      ) : null}
                      <MailPaletteCommandItem
                        paletteId="thread:reply"
                        highlightedPaletteId={highlightedPaletteId}
                        className="mail-palette-result-row mail-palette-selected-thread-action"
                        value={t("mail.thread.reply")}
                        disabled={!canEditMail}
                        onSelect={() => {
                          if (commandThreadIsOpenReader) openReply();
                          else {
                            requestMailCompose({
                              threadId: commandThread.threadId,
                              kind: "reply",
                            });
                            openItem(commandThread, true);
                          }
                          setCommandOpen(false);
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="mail-palette-selected-thread-action-icon"
                        >
                          <IconArrowBack aria-hidden="true" size={16} />
                        </span>
                        <span className="mail-palette-selected-thread-action-label">
                          {t("mail.thread.reply")}
                        </span>
                        <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                          <kbd>
                            <span className="mail-palette-key-inner">R</span>
                          </kbd>
                        </CommandShortcut>
                      </MailPaletteCommandItem>
                      {commandThreadIsOpenReader ? (
                        <MailPaletteCommandItem
                          paletteId="thread:forward"
                          highlightedPaletteId={highlightedPaletteId}
                          className="mail-palette-result-row mail-palette-selected-thread-action"
                          value={t("mail.thread.forward")}
                          disabled={
                            !canEditMail || !commandThreadMessagesLoaded
                          }
                          onSelect={() => {
                            const targetMessage =
                              focusedMessage ?? threadMessages?.at(-1);
                            if (targetMessage) openForward(targetMessage);
                            setCommandOpen(false);
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="mail-palette-selected-thread-action-icon"
                          >
                            <IconArrowForward aria-hidden="true" size={16} />
                          </span>
                          <span className="mail-palette-selected-thread-action-label">
                            {t("mail.thread.forward")}
                          </span>
                          <CommandShortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                            <kbd>
                              <span className="mail-palette-key-inner">F</span>
                            </kbd>
                          </CommandShortcut>
                        </MailPaletteCommandItem>
                      ) : null}
                      {rsvpInvite
                        ? (
                            Object.keys(RSVP_COMMAND_ANSWERS) as RsvpCommandId[]
                          ).map((commandId) => {
                            const definition = MAIL_COMMAND_REGISTRY.find(
                              (entry) => entry.id === commandId,
                            );
                            if (!definition) return null;
                            const label = commandLabel(definition, {
                              ...threadTriageLabelState(
                                commandThread,
                                folderId,
                              ),
                              rsvpAndDoneEnabled: rsvpAndDone,
                            });
                            return (
                              <MailPaletteCommandItem
                                key={commandId}
                                paletteId={`thread:${commandId}`}
                                highlightedPaletteId={highlightedPaletteId}
                                className="mail-palette-result-row mail-palette-selected-thread-action"
                                value={label}
                                disabled={
                                  !canEditMail || respondToInvite.isPending
                                }
                                onSelect={() => void runRsvp(commandId)}
                              >
                                <span
                                  aria-hidden="true"
                                  className="mail-palette-selected-thread-action-icon"
                                >
                                  <IconCalendar aria-hidden="true" size={16} />
                                </span>
                                <span className="mail-palette-selected-thread-action-label">
                                  {label}
                                </span>
                              </MailPaletteCommandItem>
                            );
                          })
                        : null}
                      <MailPaletteCommandItem
                        paletteId="thread:search-sender"
                        highlightedPaletteId={highlightedPaletteId}
                        className="mail-palette-result-row mail-palette-selected-thread-action"
                        value={`${t("mail.context.searchConversations")} ${commandThread.from}`}
                        onSelect={() => {
                          setQueryText(commandThread.fromEmail);
                          updateParams(
                            { search: "1", selected: null, thread: null },
                            false,
                          );
                          setCommandOpen(false);
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="mail-palette-selected-thread-action-icon"
                        >
                          <IconSearch aria-hidden="true" size={16} />
                        </span>
                        <span className="mail-palette-selected-thread-action-label">
                          {t("mail.context.searchConversations")}
                        </span>
                      </MailPaletteCommandItem>
                    </CommandGroup>
                  ) : null}
                  {commandThread && !(composeOpen && !commandQuery.trim()) ? (
                    <CopySubject
                      subject={
                        data?.source === "sample"
                          ? commandThread.subject
                          : commandThread.copyableSubject
                      }
                      label={t("mail.workspace.copySubject")}
                      errorLabel={t("mail.workspace.copySubjectError")}
                      onCopied={() => {
                        closeCommandPalette();
                        onNotice?.(t("mail.workspace.copiedSubject"));
                      }}
                    />
                  ) : null}
                  {summaryLab &&
                  commandThread &&
                  threadId === commandThread.threadId &&
                  summaryCopy ? (
                    <CopySummary
                      label={t("mail.thread.copySummaryCommand")}
                      alias={t("mail.thread.copySummaryCommandAlias")}
                      copy={summaryCopy.copy}
                      onClose={closeCommandPalette}
                    />
                  ) : null}
                  {exactPrintQuery && printCommand ? (
                    <CommandGroup>{printCommand}</CommandGroup>
                  ) : null}
                  {copyCommandsLab &&
                  commandThread &&
                  threadId === commandThread.threadId &&
                  threadMessages?.length ? (
                    <CopyConversation
                      messages={threadMessages}
                      subject={commandThread.subject}
                      errorLabel={t("error.genericTitle")}
                      onCopied={() => {
                        closeCommandPalette();
                        onNotice?.(t("mail.workspace.copiedConversation"));
                      }}
                    />
                  ) : null}
                  {copyCommandsLab &&
                  commandThread &&
                  threadId === commandThread.threadId &&
                  focusedThreadMessage?.threadId === threadId ? (
                    <CopyMessage
                      message={
                        threadMessages?.find(
                          (message) =>
                            message.id === focusedThreadMessage.messageId,
                        ) ?? threadMessages![threadMessages!.length - 1]!
                      }
                      subject={commandThread.subject}
                      accountEmail={gmailAccountEmail ?? undefined}
                      contentsLabel={t("mail.workspace.copyMessageContents")}
                      recipientsLabel={t("mail.workspace.copyRecipients")}
                      errorLabel={t("error.genericTitle")}
                      onCopied={(what) => {
                        closeCommandPalette();
                        onNotice?.(
                          t(
                            what === "recipients"
                              ? "mail.workspace.copiedRecipients"
                              : "mail.workspace.copiedMessage",
                          ),
                        );
                      }}
                    />
                  ) : null}
                  {commandThread &&
                  !(composeOpen && !commandQuery.trim()) &&
                  (threadId === commandThread.threadId || copyCommandsLab) ? (
                    <CommandGroup>
                      {threadId === commandThread.threadId &&
                      threadMessages?.length ? (
                        <MailPaletteCommandItem
                          paletteId="thread:open-link"
                          highlightedPaletteId={highlightedPaletteId}
                          value={t("mail.workspace.paletteCandidateOpenLink")}
                          onSelect={() => {
                            closeCommandPalette();
                            window.requestAnimationFrame(() =>
                              window.dispatchEvent(
                                new Event("mail:open-focused-message"),
                              ),
                            );
                          }}
                        >
                          {t("mail.workspace.paletteCandidateOpenLink")}{" "}
                          <span>⌘O</span>
                        </MailPaletteCommandItem>
                      ) : null}
                      {exactPrintQuery ? null : printCommand}
                      {copyCommandsLab &&
                      (threadId !== commandThread.threadId ||
                        focusedThreadMessage?.threadId ===
                          commandThread.threadId) ? (
                        <MailPaletteCommandItem
                          paletteId="thread:view-raw-data"
                          highlightedPaletteId={highlightedPaletteId}
                          value={t("mail.thread.rawDataLabel")}
                          onSelect={() => {
                            closeCommandPalette();
                            onViewRawData(commandThread);
                          }}
                        >
                          {t("mail.thread.rawDataLabel")} <span>|</span>
                        </MailPaletteCommandItem>
                      ) : null}
                    </CommandGroup>
                  ) : null}
                  {!threadId &&
                  !composeOpen &&
                  !commandThread &&
                  filteredItems.some((item) =>
                    selectedForAction.selectedThreadIds.has(item.threadId),
                  ) ? (
                    <CommandGroup
                      heading={t("mail.thread.conversationActions")}
                    >
                      <MailPaletteCommandItem
                        paletteId="bulk:remind"
                        highlightedPaletteId={highlightedPaletteId}
                        value={t("mail.thread.remindMeAction")}
                        disabled={!canEditMail}
                        onSelect={() => {
                          onRequestReminder(
                            filteredItems.filter((item) =>
                              selectedForAction.selectedThreadIds.has(
                                item.threadId,
                              ),
                            ),
                          );
                          setCommandOpen(false);
                        }}
                      >
                        {t("mail.thread.remindMeAction")}
                      </MailPaletteCommandItem>
                      {(
                        [
                          [
                            "bulk:mark-done",
                            "mail.thread.markDoneAction",
                            "e",
                            false,
                          ],
                          [
                            "bulk:mark-not-done",
                            "mail.thread.markNotDoneAction",
                            "e",
                            true,
                          ],
                          [
                            "bulk:star",
                            filteredItems
                              .filter((item) =>
                                selectedForAction.selectedThreadIds.has(
                                  item.threadId,
                                ),
                              )
                              .every((item) => item.isStarred)
                              ? "mail.thread.unstarAction"
                              : "mail.thread.starAction",
                            "s",
                            false,
                          ],
                          [
                            "bulk:unread",
                            filteredItems
                              .filter((item) =>
                                selectedForAction.selectedThreadIds.has(
                                  item.threadId,
                                ),
                              )
                              .every((item) => item.isUnread)
                              ? "mail.thread.markAsRead"
                              : "mail.thread.markAsUnread",
                            "u",
                            false,
                          ],
                        ] as const
                      )
                        .filter(
                          ([id]) =>
                            id !==
                            (bulkAllDone
                              ? "bulk:mark-done"
                              : "bulk:mark-not-done"),
                        )
                        .map(([id, label, key, restore]) => (
                          <MailPaletteCommandItem
                            key={id}
                            paletteId={id}
                            highlightedPaletteId={highlightedPaletteId}
                            value={t(label)}
                            disabled={!canEditMail}
                            onSelect={() => {
                              onBulkAction(key, restore);
                              setCommandOpen(false);
                            }}
                          >
                            {t(label)}
                            <span className="mail-palette-keycap">
                              <ThreadActionKeycap>
                                {bulkActionKeycap(key, restore)}
                              </ThreadActionKeycap>
                            </span>
                          </MailPaletteCommandItem>
                        ))}
                      {bulkTrashCommand ? (
                        <MailPaletteCommandItem
                          paletteId="bulk:trash"
                          highlightedPaletteId={highlightedPaletteId}
                          value={commandLabel(bulkTrashCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllTrashed: bulkAllTrashed,
                          })}
                          disabled={
                            !canEditMail || gmailThreadMutation.isPending
                          }
                          onSelect={() => {
                            moveToFolder(bulkActionThreads, "TRASH", true);
                            setCommandOpen(false);
                          }}
                        >
                          {commandLabel(bulkTrashCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllTrashed: bulkAllTrashed,
                          })}
                          <span className="mail-palette-keycap">
                            <ThreadActionKeycap>#</ThreadActionKeycap>
                          </span>
                        </MailPaletteCommandItem>
                      ) : null}
                      {bulkMuteCommand ? (
                        <MailPaletteCommandItem
                          paletteId="bulk:mute"
                          highlightedPaletteId={highlightedPaletteId}
                          value={commandLabel(bulkMuteCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllMuted: bulkAllMuted,
                          })}
                          disabled={
                            !canEditMail || gmailThreadMutation.isPending
                          }
                          onSelect={() => {
                            moveToFolder(bulkActionThreads, "MUTE", true);
                            setCommandOpen(false);
                          }}
                        >
                          {commandLabel(bulkMuteCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllMuted: bulkAllMuted,
                          })}
                          <span className="mail-palette-keycap">
                            <ThreadActionKeycap>shift</ThreadActionKeycap>
                            <ThreadActionKeycap>M</ThreadActionKeycap>
                          </span>
                        </MailPaletteCommandItem>
                      ) : null}
                      {bulkSpamCommand ? (
                        <MailPaletteCommandItem
                          paletteId="bulk:spam"
                          highlightedPaletteId={highlightedPaletteId}
                          value={commandLabel(bulkSpamCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllSpam: bulkAllSpam,
                          })}
                          disabled={
                            !canEditMail || gmailThreadMutation.isPending
                          }
                          onSelect={() => {
                            moveToFolder(bulkActionThreads, "SPAM", true);
                            setCommandOpen(false);
                          }}
                        >
                          {commandLabel(bulkSpamCommand, {
                            ...DEFAULT_MAIL_COMMAND_CONTEXT,
                            selectedThreadsAllSpam: bulkAllSpam,
                          })}
                          <span className="mail-palette-keycap">
                            <ThreadActionKeycap>!</ThreadActionKeycap>
                          </span>
                        </MailPaletteCommandItem>
                      ) : null}
                      {mailSource === "gmail" ? (
                        <MailPaletteCommandItem
                          paletteId="bulk:label"
                          highlightedPaletteId={highlightedPaletteId}
                          value={t("mail.thread.labelAction")}
                          disabled={!canEditMail}
                          onSelect={() => {
                            onBulkLabels();
                            setCommandOpen(false);
                          }}
                        >
                          {t("mail.thread.labelAction")}
                        </MailPaletteCommandItem>
                      ) : null}
                    </CommandGroup>
                  ) : null}
                  {commandThread && data?.source === "sample" ? (
                    <>
                      <PaletteSelectedThreadActions
                        actions={[
                          {
                            id: "thread:reply-all",
                            label: t("mail.thread.replyAll"),
                            icon: (
                              <IconArrowBackUp aria-hidden="true" size={16} />
                            ),
                            shortcuts: ["Enter"],
                            onSelect: () => {
                              openReply(undefined, { all: true });
                              setCommandOpen(false);
                            },
                          },
                          {
                            id: "thread:reply",
                            label: t("mail.thread.reply"),
                            icon: (
                              <IconArrowBack aria-hidden="true" size={16} />
                            ),
                            shortcuts: ["R"],
                            onSelect: () => {
                              openReply();
                              setCommandOpen(false);
                            },
                          },
                          {
                            id: "thread:forward",
                            label: t("mail.thread.forward"),
                            icon: (
                              <IconArrowForward aria-hidden="true" size={16} />
                            ),
                            shortcuts: ["F"],
                            onSelect: () => {
                              const targetMessage =
                                focusedMessage ?? threadMessages?.at(-1);
                              if (targetMessage) openForward(targetMessage);
                              setCommandOpen(false);
                            },
                          },
                          sampleMarkNotDoneAction(
                            t(
                              commandThread.labels.includes("INBOX")
                                ? "mail.thread.markDoneAction"
                                : "mail.thread.markNotDoneAction",
                            ),
                            commandThread.threadId,
                            !commandThread.labels.includes("INBOX"),
                            (patch, id) =>
                              updateThreadTriage(
                                patch,
                                id,
                                false,
                                false,
                                commandThread,
                              ),
                            () => setCommandOpen(false),
                          ),
                          {
                            id: "thread:remind",
                            label: t("mail.thread.remindMeAction"),
                            icon: <IconClock aria-hidden="true" size={16} />,
                            shortcuts: ["H"],
                            onSelect: () => {
                              onRequestReminder(commandThread);
                              setCommandOpen(false);
                            },
                          },
                          {
                            id: "thread:star",
                            label: t(
                              commandThread.isStarred
                                ? "mail.thread.unstarAction"
                                : "mail.thread.starAction",
                            ),
                            icon: <IconStar aria-hidden="true" size={16} />,
                            shortcuts: ["S"],
                            onSelect: () => {
                              updateThreadTriage(
                                { isStarred: !commandThread.isStarred },
                                commandThread.threadId,
                              );
                              setCommandOpen(false);
                            },
                          },
                          sampleMoveThreadAction(
                            t("mail.thread.moveAction"),
                            commandThread,
                            openMoveDialog,
                            () => setCommandOpen(false),
                          ),
                          {
                            id: "thread:label",
                            label: t("mail.thread.labelAction"),
                            icon: <IconTag aria-hidden="true" size={16} />,
                            shortcuts: ["L"],
                            onSelect: () => {
                              setLabelDialogMode("label");
                              setLabelDialogThread(commandThread);
                              setCommandOpen(false);
                            },
                          },
                        ]}
                      />
                      {commandQuery.trim() ? (
                        <>
                          {mainNavigationGroup}
                          {splitsGroup}
                        </>
                      ) : null}
                    </>
                  ) : commandThread ? (
                    // With a conversation in focus the default list is its actions;
                    // a typed query still has to reach Compose, Drafts, Shortcuts
                    // and the rest of the main rows.
                    commandQuery.trim() ? (
                      <>
                        {mainNavigationGroup}
                        {splitsGroup}
                      </>
                    ) : null
                  ) : composeOpen &&
                    !commandQuery.trim() ? null : data?.source === "sample" &&
                    !composeOpen &&
                    !selectedItem &&
                    !listKeyboardFocused &&
                    commandQuery.length === 0 ? (
                    <PaletteBlankQueryActions
                      labels={{
                        createSnippet: t(
                          "mail.workspace.paletteCandidateCreateSnippet",
                        ),
                        createSnippetFromDraft: t(
                          /* i18n-key-ignore */
                          "mail.workspace.paletteActionCreateSnippetFromDraft",
                        ),
                        discardDraft: t(
                          /* i18n-key-ignore */
                          "mail.workspace.paletteActionDiscardDraft",
                        ),
                        markNotDone: t("mail.thread.markNotDoneAction"),
                        useSnippet: t(
                          "mail.workspace.paletteCandidateUseSnippet",
                        ),
                      }}
                      onCreateSnippet={
                        canEditMail
                          ? () => {
                              closeCommandPalette();
                              onCreateSnippet("blank");
                            }
                          : null
                      }
                      onCreateSnippetFromDraft={
                        // Match the registry twin (`snippets.create-from-draft` is
                        // eligible only with a draft open): without a draft there
                        // is nothing to fill the form from, so the row stays
                        // inert rather than opening an empty "from Draft" form.
                        canEditMail && composeOpen
                          ? () => {
                              closeCommandPalette();
                              onCreateSnippet("draft");
                            }
                          : null
                      }
                      onUseSnippet={openSnippetPicker}
                    />
                  ) : (
                    <>
                      {mainNavigationGroup}
                      {data?.source === "sample" ? (
                        <PaletteAssistantAccessResults
                          labels={{
                            activate: t(
                              "mail.workspace.paletteAssistantActivate",
                            ),
                            deactivate: t(
                              "mail.workspace.paletteAssistantDeactivate",
                            ),
                            desktopGuidance: t(
                              "mail.workspace.paletteAssistantDesktopGuidance",
                            ),
                            sampleOnly: t(
                              "mail.workspace.paletteAssistantSampleOnly",
                            ),
                          }}
                          onSetEnabled={(enabled) => {
                            if (data?.source !== "sample") return;
                            setLocalAssistantAccessState((current) =>
                              setLocalAssistantAccessEnabled(current, enabled),
                            );
                            closeCommandPalette();
                          }}
                          platform={assistantAccessPlatform}
                          query={commandQuery}
                          state={localAssistantAccessState}
                        />
                      ) : null}
                      <PaletteMotionResults
                        key={gmailAccountEmail ?? "sample"}
                        accountEmail={gmailAccountEmail ?? ""}
                        sample={data?.source === "sample"}
                        query={commandQuery}
                      />
                      {data?.source === "sample" ? (
                        <PaletteCandidateResults
                          actions={
                            sampleLabelCommandThread
                              ? {
                                  label: () => {
                                    setLabelDialogMode("label");
                                    setLabelDialogThread(
                                      sampleLabelCommandThread,
                                    );
                                    setCommandOpen(false);
                                  },
                                }
                              : {}
                          }
                          labels={{
                            newAskAiConversation: t(
                              "mail.workspace.paletteCandidateNewAskAiConversation",
                            ),
                            createEvent: t(
                              "mail.workspace.paletteCandidateCreateEvent",
                            ),
                            createEmptyEvent: t(
                              "mail.workspace.paletteCandidateCreateEmptyEvent",
                            ),
                            notificationSettingsEventNotifications: t(
                              "mail.workspace.paletteCandidateNotificationSettingsEventNotifications",
                            ),
                            showDeclinedEvents: t(
                              "mail.workspace.paletteCandidateShowDeclinedEvents",
                            ),
                            calendarSettingsEventSettings: t(
                              "mail.workspace.paletteCandidateCalendarSettingsEventSettings",
                            ),
                            shareFeedback: t(
                              "mail.workspace.paletteCandidateShareFeedback",
                            ),
                            giveFeedbackOnAutoLabel: t(
                              "mail.workspace.paletteCandidateGiveFeedbackOnAutoLabel",
                            ),
                            sendFeedbackAttachEmailData: t(
                              "mail.workspace.paletteCandidateSendFeedbackAttachEmailData",
                            ),
                            label: t("mail.workspace.paletteCandidateLabel"),
                            removeFromLabel: t(
                              "mail.workspace.paletteCandidateRemoveFromLabel",
                            ),
                            newAutoLabel: t(
                              "mail.workspace.paletteCandidateNewAutoLabel",
                            ),
                            removeAllLabels: t(
                              "mail.workspace.paletteCandidateRemoveAllLabels",
                            ),
                            popOutCompose: t(
                              "mail.workspace.paletteCandidatePopOutCompose",
                            ),
                            privacyPolicy: t(
                              "mail.workspace.paletteCandidatePrivacyPolicy",
                            ),
                            copyLinkToSharedConversation: t(
                              "mail.workspace.paletteCandidateCopyLinkToSharedConversation",
                            ),
                            openLink: t(
                              "mail.workspace.paletteCandidateOpenLink",
                            ),
                            createBookingPageBookingLink: t(
                              "mail.workspace.paletteCandidateCreateBookingPageBookingLink",
                            ),
                            shareAvailabilityInsertBookingLink: t(
                              "mail.workspace.paletteCandidateShareAvailabilityInsertBookingLink",
                            ),
                            copyTeamJoinLink: t(
                              "mail.workspace.paletteCandidateCopyTeamJoinLink",
                            ),
                            useSnippet: t(
                              "mail.workspace.paletteCandidateUseSnippet",
                            ),
                            createSnippet: t(
                              "mail.workspace.paletteCandidateCreateSnippet",
                            ),
                            goToSnippets: t(
                              "mail.workspace.paletteCandidateGoToSnippets",
                            ),
                            addToTeam: t(
                              "mail.workspace.paletteCandidateAddToTeam",
                            ),
                          }}
                          query={commandQuery}
                        />
                      ) : null}
                      {splitsGroup}
                      {data?.source === "sample" ? (
                        <PaletteReminderResults
                          labels={{
                            remindMe: t("mail.thread.remindMeAction"),
                            goToReminders: t(
                              "mail.workspace.paletteReminderGoTo",
                            ),
                            settings: t(
                              "mail.workspace.paletteReminderSettings",
                            ),
                          }}
                          query={commandQuery}
                        />
                      ) : null}
                      {snippetsLab ? (
                        <MailSnippetCommandRegion
                          t={t}
                          query={commandQuery}
                          onInsertSnippet={onInsertSnippet}
                          closeCommandPalette={closeCommandPalette}
                          setSnippetMetricsOpen={setSnippetMetricsOpen}
                          showMetrics={data?.source === "sample"}
                        />
                      ) : null}
                      {data?.source === "sample" ? (
                        <PaletteNotificationQuickReplyResults
                          labels={{
                            ios: t("mail.workspace.paletteLocalQuickReplyIos"),
                            android: t(
                              "mail.workspace.paletteLocalQuickReplyAndroid",
                            ),
                          }}
                          onOpenNotification={(platform) => {
                            closeCommandPalette();
                            updateParams({
                              notification: "quick-reply",
                              platform,
                            });
                          }}
                          query={commandQuery}
                        />
                      ) : null}
                    </>
                  )}
                  {/* The Starred filter lives in the registry group, which lists it
                    only inside the Filter Conversations chooser. */}
                  {sharingLab && (sampleMode || collaborationDraftId) ? (
                    <PaletteLocalSharingResults
                      labels={{
                        shareConversation: t(
                          "mail.workspace.paletteShareConversation",
                        ),
                        stopSharingConversation: t(
                          "mail.workspace.paletteStopSharingConversation",
                        ),
                        shareDraft: t("mail.workspace.paletteShareDraft"),
                        unshareDraft: t("mail.workspace.paletteUnshareDraft"),
                        localOnly: t("mail.workspace.paletteSharingLocalOnly"),
                      }}
                      query={commandQuery}
                      conversationId={
                        sampleMode ? (commandThread?.threadId ?? null) : null
                      }
                      draftId={collaborationDraftId}
                      state={paletteSharingState}
                      allowProviderDrafts
                      onSetShared={(target, shared) => {
                        if (target.kind === "draft") {
                          if (shared) void draftSharing.setShared(true);
                          else unshareDraft?.onOpenChange(true);
                          closeCommandPalette();
                          return;
                        }
                        if (!sampleMode) return;
                        setLocalSharingState((current) =>
                          setLocalSharingEnabled(current, target, shared),
                        );
                        closeCommandPalette();
                      }}
                    />
                  ) : null}
                  {importanceMovePalette &&
                  importanceMoveLabel &&
                  moveThreadToImportance ? (
                    <CommandGroup>
                      <MailPaletteCommandItem
                        paletteId={`thread:move-to-${importanceMovePalette}-confirm`}
                        highlightedPaletteId={highlightedPaletteId}
                        value={`${commandQuery} ${importanceMoveLabel}`}
                        interactiveRole="button"
                        onSelect={() => {
                          const destination = importanceMovePalette;
                          moveThreadToImportance(destination);
                          setImportanceMovePalette(null);
                          closeCommandPalette();
                        }}
                      >
                        {importanceMoveLabel}
                      </MailPaletteCommandItem>
                      {senderMoveLabel && (
                        <MailPaletteCommandItem
                          paletteId={`thread:move-to-${importanceMovePalette}-sender`}
                          highlightedPaletteId={highlightedPaletteId}
                          value={`${commandQuery} ${senderMoveLabel}`}
                          interactiveRole="button"
                          onSelect={() => {
                            setSenderMove({
                              sender: sampleMoveSender,
                              destination: importanceMovePalette,
                            });
                          }}
                        >
                          {senderMoveLabel}
                        </MailPaletteCommandItem>
                      )}
                    </CommandGroup>
                  ) : (
                    <PaletteRegistryResults
                      query={commandQuery}
                      context={registryContext}
                      actions={registryActions}
                      highlightedPaletteId={highlightedPaletteId}
                    />
                  )}
                  {anyFilterActive ? (
                    <CommandGroup>
                      <MailPaletteCommandItem
                        paletteId="filters:clear"
                        highlightedPaletteId={highlightedPaletteId}
                        value={t("mail.workspace.clearFilter")}
                        onSelect={() => {
                          clearFilters();
                          setCommandOpen(false);
                        }}
                      >
                        <IconX aria-hidden="true" />
                        {t("mail.workspace.clearFilter")}
                      </MailPaletteCommandItem>
                    </CommandGroup>
                  ) : null}
                  {(mailSource === "gmail" || sampleMode) &&
                  onGoToLabel &&
                  commandQuery.trim() ? (
                    <CommandGroup>
                      {goToLabels?.map((label) => (
                        <MailPaletteCommandItem
                          key={label.id}
                          paletteId={`go-to-label:${label.id}`}
                          highlightedPaletteId={highlightedPaletteId}
                          value={t("mail.workspace.paletteGoToLabel", {
                            name: label.name,
                          })}
                          onSelect={() => {
                            onGoToLabel(label);
                            setCommandOpen(false);
                          }}
                        >
                          {t("mail.workspace.paletteGoToLabel", {
                            name: label.name,
                          })}
                        </MailPaletteCommandItem>
                      ))}
                    </CommandGroup>
                  ) : null}
                  {mailSource === "gmail" &&
                  gmailAccountEmail &&
                  gmailConnected &&
                  !hasMultipleActionableThreads(
                    Boolean(threadId),
                    selectedForAction.selectedThreadIds,
                    filteredItems.map((item) => item.threadId),
                  ) ? (
                    <PaletteProviderNavigation
                      close={closeCommandPalette}
                      account={gmailAccountEmail}
                      threadPane={Boolean(
                        threadId && selectedItem?.threadId === threadId,
                      )}
                      messageId={
                        focusedThreadMessage?.threadId === threadId
                          ? focusedThreadMessage.messageId
                          : null
                      }
                      threadId={threadId}
                      labels={{
                        mail: t("mail.workspace.providerOpenMail"),
                        thread: t("mail.workspace.providerOpenThread"),
                        filters: t("mail.workspace.providerFilters"),
                        accounts: t("mail.workspace.providerAccounts"),
                        labels: t("mail.workspace.providerLabels"),
                      }}
                    />
                  ) : null}
                  {scoring ? null : (
                    <>
                      <MailExperienceCommands
                        query={commandQuery}
                        onClose={closeCommandPalette}
                        highlightedPaletteId={highlightedPaletteId}
                      />
                      <MailModsCommand
                        query={commandQuery}
                        onClose={closeCommandPalette}
                        highlightedPaletteId={highlightedPaletteId}
                      />
                    </>
                  )}
                </CommandList>
              )}
              <PaletteNavHint
                query={commandQuery}
                countVisibleItems={countVisibleItems}
              />
            </PaletteResultList>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  ) : null;
  return (
    <>
      {!senderMove && commandSurface}
      {senderMove && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setSenderMove(null);
              closeCommandPalette();
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("mail.thread.splitMoveConfirmTitle", {
                  source: senderMove.sender,
                  split: importanceDestinationName(senderMove.destination),
                })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("mail.thread.splitMoveConfirmText", {
                  source: senderMove.sender,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (canEditMail && mailSource === "sample") {
                    moveSampleImportance(
                      "sender",
                      senderMove.sender,
                      senderMove.destination,
                    );
                  }
                }}
              >
                {t("mail.thread.splitMoveConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {unshareDraft && (
        <ShareConversationDialog
          {...unshareDraft}
          kind="draft"
          confirmStopOnOpen
          state={{ status: "shared", token: "", path: "", url: "" }}
          busy={draftSharing.isSaving}
          onShare={async () => {
            throw new Error("A shared draft is already shared.");
          }}
          onStop={async () => {
            if (!(await draftSharing.setShared(false))) {
              throw new Error("Stopping the draft share failed.");
            }
          }}
          onRetry={() => {}}
        />
      )}
      <BulkActionsDialog
        open={bulkActionsOpen || Boolean(openBulkActionsRequested)}
        onClose={() => {
          setBulkActionsOpen(false);
          if (openBulkActionsRequested) updateParams({ bulkActions: null });
        }}
        onRestoreThreads={restoreBulkActionThreads}
        t={t}
      />
      <GetMeToZeroDialog
        open={Boolean(openGetMeToZeroRequested)}
        onClose={() => updateParams({ getMeToZero: null })}
        onConfirm={(query) => void runGetMeToZero(query)}
      />
    </>
  );
}
