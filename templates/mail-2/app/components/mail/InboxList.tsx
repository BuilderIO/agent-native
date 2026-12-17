import { callAction } from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import {
  housePartProps,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import {
  pointState,
  usePointScroll,
} from "@agent-native/toolkit/app/house/custom-view-ui";
import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { FALLBACK_READER_LOCALE } from "@agent-native/toolkit/app/shared/reader-locale";
import { usePointerDownPrefetch } from "@agent-native/toolkit/hooks/use-pointerdown-prefetch";
import {
  IconCalendar,
  IconCheck,
  IconClock,
  IconInbox,
  IconLayoutColumns,
  IconPaperclip,
  IconPlus,
  IconStar,
  IconSquare,
  IconSquareCheck,
  IconThumbDown,
  IconThumbUp,
} from "@tabler/icons-react";
import {
  defaultRangeExtractor,
  measureElement,
  useVirtualizer,
} from "@tanstack/react-virtual";
import {
  Fragment,
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useLocation } from "react-router";

import type { GmailDraftListItem } from "../../../server/lib/gmail-draft-list";
import { orderedInboxLabels } from "../../../shared/inbox-label-order";
import {
  hasThreadReminder,
  type InboxCatchUp,
} from "../../../shared/inbox-threads";
import {
  LABEL_CHIP_FOREGROUND,
  inboxDisplayLabelColor,
  type LabelCatalogEntry,
} from "../../../shared/label-chips";
import {
  MAIL_LIST_ROW_HEIGHT,
  MAIL_LIST_DATE_HEADER_HEIGHT,
} from "../../../shared/mail-list-viewport.js";
import type { MailFailedWriteGroup } from "../../../shared/mail-sync-state";
import { useAutoLoadMore } from "../../hooks/use-auto-load-more";
import { useInboxDensity } from "../../hooks/use-inbox-density";
import { useMailInboxProgress } from "../../hooks/use-mail-inbox-progress";
import { useMailLab } from "../../hooks/use-mail-lab";
import { useTouchOnlyInput } from "../../hooks/use-touch-only-input";
import {
  primaryMailTimeZone,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Skeleton } from "../ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  inboxDateGroups,
  inboxPriorityGroups,
  zoneDateParts,
} from "./inbox-date-groups";
import {
  isDeliberatePointerMove,
  isInboxPlatformModifierClick,
} from "./inbox-keyboard";
import { findPreviewBoundaryGroups } from "./inbox-preview-budget";
import {
  inboxRowAttachmentGlyph,
  inboxRowFiles,
} from "./inbox-row-attachment-kind";
import { inboxRowCategoryTags } from "./inbox-row-category-tags.js";
import { inboxRowDateInfo } from "./inbox-row-date";
import { populateInboxRowDragData } from "./inbox-row-drag";
import { updateFocusedInboxRow } from "./inbox-row-focus";
import { inboxRowStatusLabel } from "./inbox-row-status";
import { inboxSenderLabel } from "./inbox-sender-label";
import {
  nextInboxZeroSnapshot,
  shouldRecordInboxZeroHit,
  type InboxZeroSnapshot,
} from "./inbox-zero-transition";
import { InboxPreview } from "./InboxPreview";
import { InboxRowAttachments } from "./InboxRowAttachments";
import { InboxSenderNames } from "./InboxSenderNames";
import { MailListSpinner, MailSkeleton } from "./mail-loading";
import { MailSplitSettingsIntentContext } from "./mail-split-settings-intent";
import { isMailEditableTarget } from "./mail-workflow-keyboard";
import { MailCommandGlyph } from "./MailCommandGlyph";
import { MailConfirmDialog } from "./MailConfirmDialog";
import { MailCustomViewBatchSend } from "./MailCustomViewBatchSend";
import {
  MailCustomViewDraft,
  MailCustomViewReplied,
} from "./MailCustomViewDraft";
import { MailInboxHeader } from "./MailInboxHeader";
import { MailInboxProgressDialog } from "./MailInboxProgressDialog";
import { MailInboxSectionHeader } from "./MailInboxSectionHeader";
import { MailInboxSelectAll } from "./MailInboxSelectAll";
import {
  MailInboxSelectionHint,
  type MailInboxSelectionHintKind,
  type MailInboxSelectionHintRequest,
} from "./MailInboxSelectionHint";
import { MailInboxSelectionToolbar } from "./MailInboxSelectionToolbar";
import { MailInboxZeroCelebration } from "./MailInboxZeroCelebration";
import { MailSplitSettingsDialog } from "./MailSplitSettingsDialog";
import {
  flowCollapseTargets,
  virtualCollapseTargets,
} from "./row-collapse-targets";
import { getSearchHighlightTerms, splitSearchHighlight } from "./search-state";
import type {
  InboxConnectionAccount,
  InboxSplit,
  InboxThreadItem,
} from "./types";
import { useLocalDayKey } from "./use-local-day-key";
import type { MailCustomViewState } from "./use-mail-custom-view";
import {
  TOUCH_TABLET_PORTRAIT_QUERY,
  useMediaQuery,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import { usePullDownMenu } from "./use-pull-down-menu";
import { useHeldRows, useRowCollapse } from "./use-row-collapse";
import { useRowSwipeActions } from "./use-row-swipe-actions";

import "./inbox-density.css";
import "./mail-inbox-list.css";
import "./pull-down-menu.css";
import "./phone-inbox-rows.css";

// The split-inbox settings dialog content lives in the settings UI module;
// keep its graph out of the first inbox route chunk until the dialog opens.
const MailSplitInboxSettingsContent = lazy(() =>
  import("../settings/MailSplitInboxSettingsContent").then((module) => ({
    default: module.MailSplitInboxSettingsContent,
  })),
);

export type InboxRowPendingStatus = "update" | "read-state";

/** Stable empty set so the selection-hint effect never allocates on mount. */
const EMPTY_SELECTED_THREAD_IDS: ReadonlySet<string> = new Set();

export type PendingSentRow = {
  id: string;
  subject: string;
  recipients: string;
  snippet: string;
  providerThreadId?: string;
  providerMessageId?: string;
};

export function sentRowIsListed(
  row: PendingSentRow,
  items: readonly InboxThreadItem[],
) {
  return items.some(
    (item) =>
      (row.providerThreadId && item.threadId === row.providerThreadId) ||
      (row.providerMessageId &&
        item.messageIdsByMessage?.includes(row.providerMessageId)),
  );
}

export interface InboxListProps {
  recentDraft?: { draft: GmailDraftListItem; open: () => void } | undefined;
  items: InboxThreadItem[];
  customView?: MailCustomViewState | null;
  customViewDraftId?: string | null | undefined;
  customViewCompose?: ReactNode;
  onOpenCustomViewDraft?:
    | ((draftId: string, threadId: string) => void)
    | undefined;
  inline?: boolean;
  onArchiveCustomSection?: (items: InboxThreadItem[]) => void;
  pendingInboxDelivery?: boolean;
  pendingSentRows?: readonly PendingSentRow[] | undefined;
  locale?: string;
  splits: InboxSplit[];
  canOfferFirstSplit?: boolean;
  allCount?: { total: number; complete: boolean } | undefined;
  activeSplitId: string;
  sortMode?: "recent" | "priority";
  splitCountsIncomplete?: boolean;
  /**
   * The split totals come from a different read than the rows on screen and
   * cannot be reconciled with them (a paused mirror); the tabs carry no number.
   */
  splitCountsWithheld?: boolean;
  localFirst?: boolean;
  offlineIncomplete?: boolean;
  unhydrated?: number;
  onRetryHydration?: () => void;
  retryingHydration?: boolean;
  hydrationRetryFailed?: boolean;
  undefinedSplit?: "enabled" | "disabled";
  membershipIncomplete?: boolean;
  /** Conversations mirrored so far while the first fill pages on its own. */
  backfillConversations?: number;
  syncState?:
    | "syncing"
    | "paused"
    | "partial"
    | "offline"
    | "backoff"
    | "catchingUp"
    | "stalled"
    | "error"
    | undefined;
  catchUp?: InboxCatchUp | null;
  aiSplitStatus?: {
    active: boolean;
    initialLoading: boolean;
    streaming: boolean;
    evaluatedCount: number;
    totalCandidates: number;
    aiStatus: "idle" | "ok" | "not_configured" | "failed";
    errorReason?: string | null;
    onRetry?: () => void;
  };
  askAiOpen: boolean;
  selectedThreadId: string | null;
  selectedForActionId?: string | null;
  selectedForActionIds?: ReadonlySet<string>;
  /** Demo accounts never show keyboard selection tips. */
  demoAccount?: boolean;
  /** Hint tooltips are disabled (for example while a comment input is focused). */
  hintTooltipsDisabled?: boolean;
  /**
   * The header select-all is active, so the select-all tip is hidden.
   */
  allSelectionActive?: boolean;
  selectFromRepeat?: number;
  /** Threads with a change still syncing; the row shows this instead of its date and actions. */
  rowPendingStatus?: ReadonlyMap<string, InboxRowPendingStatus>;
  failedWrites?: number;
  failedWriteGroups?: readonly MailFailedWriteGroup[];
  onRetryFailedWrites?: () => void;
  onDismissFailedWrites?: () => void;
  failedReminderThreads?: ReadonlySet<string>;
  offlineSendThreads?: ReadonlySet<string>;
  rowRefs: MutableRefObject<Map<string, HTMLElement>>;
  searchQuery: string;
  /** Saves the current search as a split tab; resolves false when it was rejected. */
  onSaveSearchAsSplit?: (query: string) => Promise<boolean>;
  isLoading: boolean;
  error: boolean;
  accessPolicyBlocked?: boolean;
  errorDetail?: string | null;
  pauseCause?: "provider" | "deployment" | undefined;
  /** Epoch ms of the mirror this page came from, when the refresh failed. */
  staleSince?: number | null;
  errorRetryAllowed?: boolean;
  toolbar?: ReactNode;
  /** Shown between the header and the rows, e.g. the empty-search hint. */
  listHint?: ReactNode;
  folderTitle?: string;
  listFilterActive?: boolean;
  activeFilterLabels?: readonly string[];
  onClearFilters?: () => void;
  isSentView?: boolean;
  isSpamView?: boolean;
  navigationLabel?: string;
  onOpenSearch?: () => void;
  searchLabel?: string;
  accountChoices?: InboxConnectionAccount[];
  accountSelectionRequired?: boolean;
  selectedAccount?: string;
  notConnected?: boolean;
  connectionError?: boolean;
  onRetryConnection?: () => void;
  needsReauth?: boolean;
  onConnect?: () => void;
  onReconnect?: () => void;
  onAccountChange?: (email: string) => void;
  isDark?: boolean;
  onSetTheme?: (theme: "light" | "dark") => void;
  onSignOut?: () => void;
  onOpenNavigation: () => void;
  onSplitChange: (splitId: string) => void;
  onOpen: (item: InboxThreadItem) => void;
  onPrefetchThread?: (item: InboxThreadItem) => void;
  onLabelClick?: (item: InboxThreadItem) => void;
  onAutoLabelClick?: (label: string, item: InboxThreadItem) => void;
  labelCatalog?: readonly LabelCatalogEntry[];
  onClearSelection?: () => void;
  onSelectAll?: () => void;
  onOpenSelectionCommand?: () => void;
  onArchiveSelection?: (restore: boolean) => void;
  onToggleReadSelection?: () => void;
  onStarSelection?: () => void;
  highPriorityCount?: number;
  highPriorityCollapsed?: boolean;
  onToggleHighPriority?: (() => void) | undefined;
  onArchiveHighPriority?: (() => void) | undefined;
  mediumPriorityCount?: number;
  mediumPriorityCollapsed?: boolean;
  onToggleMediumPriority?: (() => void) | undefined;
  onArchiveMediumPriority?: (() => void) | undefined;
  lowPriorityCount?: number;
  lowPriorityCollapsed?: boolean;
  onToggleLowPriority?: (() => void) | undefined;
  onArchiveLowPriority?: (() => void) | undefined;
  noisePriorityCount?: number;
  noisePriorityCollapsed?: boolean;
  onToggleNoisePriority?: (() => void) | undefined;
  onArchiveNoisePriority?: (() => void) | undefined;
  onRequestSelectionReminder?: (items: InboxThreadItem[]) => void;
  onToggleSelect: (
    item: InboxThreadItem,
    modifiers?: { shiftKey?: boolean },
  ) => void;
  onRowFocus: (item: InboxThreadItem) => void;
  canEditSample: boolean;
  onSetSampleTriage: (
    item: InboxThreadItem,
    patch: {
      isUnread?: boolean;
      isStarred?: boolean;
      isArchived?: boolean;
      reminderAt?: string | null;
    },
  ) => void;
  onOpenCommand: (item: InboxThreadItem) => void;
  onRetry: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  /** The last page request failed; the only time a manual retry shows. */
  loadMoreError?: boolean;
  onLoadMore?: () => void;
  splitSettingsContent?: ReactNode;
  splitSettingsDirty?: boolean;
  splitSettingsSaving?: boolean;
}

const sameYearDateFormats = new Map<string, Intl.DateTimeFormat>();
const desktopInboxRowStyles =
  "\n  @media (min-width: 1200px) and (max-resolution: 1dppx) {\n  }\n";
const THREAD_LIST_HEADER_HEIGHT = 32 + 20 + 24;
const THREAD_LIST_ITEM_HEIGHT = 36;
function originalMountedRowCount() {
  const innerHeight = typeof window === "undefined" ? 0 : window.innerHeight;
  return Math.max(
    Math.ceil(
      (innerHeight - THREAD_LIST_HEADER_HEIGHT) / THREAD_LIST_ITEM_HEIGHT,
    ),
    10,
  );
}

function sameYearDateFormat(locale: string, timeZone?: string) {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  let format = sameYearDateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      ...(timeZone ? { timeZone } : {}),
    });
    sameYearDateFormats.set(key, format);
  }
  return format;
}

const sameDayTimeFormats = new Map<string, Intl.DateTimeFormat>();
function sameDayTimeFormat(locale: string, timeZone?: string) {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  let format = sameDayTimeFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    });
    sameDayTimeFormats.set(key, format);
  }
  return format;
}

const priorYearDateFormats = new Map<string, Intl.DateTimeFormat>();
function priorYearDateFormat(locale: string, timeZone?: string) {
  const key = `${locale}\u0000${timeZone ?? ""}`;
  let format = priorYearDateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    });
    priorYearDateFormats.set(key, format);
  }
  return format;
}

export function formatInboxDate(
  value: string,
  locale: string = FALLBACK_READER_LOCALE,
  monthCase: "upper" | "title" = "upper",
  timeZone?: string,
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = zoneDateParts(date, timeZone);
  const nowParts = zoneDateParts(new Date(), timeZone);
  if (
    parts.year === nowParts.year &&
    parts.month === nowParts.month &&
    parts.day === nowParts.day
  ) {
    return sameDayTimeFormat(locale, timeZone).format(date);
  }

  if (parts.year !== nowParts.year) {
    return priorYearDateFormat(locale, timeZone).format(date);
  }
  const formatted = sameYearDateFormat(locale, timeZone).format(date);
  return monthCase === "upper"
    ? formatted.toLocaleUpperCase(locale)
    : formatted;
}

function highlightMatch(value: string, terms: readonly string[]) {
  if (terms.length === 0) return value;
  return splitSearchHighlight(value, terms).map((part, index) =>
    part.match ? (
      <span className="mail-row-search-match" key={index}>
        {part.text}
      </span>
    ) : (
      part.text
    ),
  );
}

export function cleanInboxPreview(value: string, normalizeWhitespace = true) {
  const separators = [
    /-{4}/,
    /_{4}/,
    /[^A-Za-z0-9]+(?=You are receiving this)/,
    /Sent (?:using|with|from|via) /,
    /On (?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), )?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/,
    /\s?\{#HS:[0-9-]+#\}\s?/,
  ];
  const cleaned = separators.reduce((preview, separator) => {
    const index = preview.search(separator);
    return index < 0 ? preview : preview.slice(0, index);
  }, value);
  return normalizeWhitespace ? cleaned.trim().replace(/\s+/g, " ") : cleaned;
}

export function isDoneListItem(item: InboxThreadItem) {
  if (item.labels.includes("INBOX") || item.labels.includes("DRAFT"))
    return false;
  if (item.labels.includes("SAMPLE_ONLY")) return !item.labels.includes("SPAM");
  const messages = item.messageLabelIdsByMessage;
  return (
    Array.isArray(messages) &&
    messages.length === item.messageCount &&
    messages.length > 0 &&
    messages.every(Array.isArray) &&
    !messages.every((labels) => labels?.includes("SPAM"))
  );
}

export function hasNoInboxSubject(item: InboxThreadItem) {
  return (
    !item.subject.replace(/\uFEFF/g, "").trimEnd() ||
    (item.subject === "(no subject)" && item.copyableSubject === "")
  );
}

export function shortenInboxSubject(subject: string) {
  // shortcut: width is clipped by CSS until the row supplies a measured text budget.
  const text = subject.replace(/\s+/g, " ").trim();
  if (text.length <= 60)
    return text.length === subject.trim().length ? text : `${text}…`;

  const sample = text.slice(0, 120);
  let bestCost = Infinity;
  let bestEnd = 0;
  findPreviewBoundaryGroups(sample).forEach(
    ({ cost: boundaryCost, positions: groupPositions }, group) => {
      const positions = [0, ...groupPositions, sample.length];
      let before = 0;
      let after = sample.length;
      for (const position of positions) {
        if (position < 60) before = position;
        else {
          after = position;
          break;
        }
      }
      const beforeCost = boundaryCost + ((60 - before) * 100) / 60;
      const afterCost = boundaryCost + ((after - 60) * 100) / 60;
      if (afterCost < beforeCost && afterCost <= bestCost) {
        bestCost = afterCost;
        bestEnd = after;
      }
      if (beforeCost <= bestCost && (before > 0 || group > 0)) {
        bestCost = beforeCost;
        bestEnd = before;
      }
    },
  );
  if (bestCost >= 90) bestEnd = 60;
  if (bestEnd >= text.length)
    return text.length === subject.trim().length ? text : `${text}…`;
  if (/[\uD800-\uDBFF]/.test(text[bestEnd - 1] ?? "")) bestEnd--;
  return `${text.slice(0, bestEnd)}…`;
}

function failedWriteAge(
  oldestAt: number,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  const minutes = Math.max(1, Math.floor((Date.now() - oldestAt) / 60_000));
  if (minutes < 60) return t("mail.inbox.ageMinutes", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t("mail.inbox.ageHours", { count: hours });
  return t("mail.inbox.ageDays", { count: Math.floor(hours / 24) });
}

const HOVER_SELECTION_SETTLE_MS = 200;

type InboxRowShared = {
  sortMode: InboxListProps["sortMode"];
  t: ReturnType<typeof useT>;
  locale: string;
  titleCaseDates: boolean;
  primaryTimeZone: string | undefined;
  searchQuery: string;
  selectedAccount: string | undefined;
  labelCatalog: InboxListProps["labelCatalog"];
  folderTitle: string | undefined;
  activeSplitId: string;
  activeSplitLabelIds: ReadonlySet<string>;
  reminderUnreadLabelIds: ReadonlySet<string>;
  highlightTerms: { contact: readonly string[]; text: readonly string[] };
  askAiOpen: boolean;
  touchOnlyInput: boolean;
  phoneViewport: boolean;
  isSpamView: boolean;
  canEditSample: boolean;
  canPrefetch: boolean;
  canRequestReminder: boolean;
  rowRefs: MutableRefObject<Map<string, HTMLElement>>;
  focusRow: (row: HTMLElement | null) => void;
  triggerPrefetch: (threadId: string, item: InboxThreadItem) => void;
  getSearch: () => string;
  onRowFocus: (item: InboxThreadItem) => void;
  onHoverRowFocus: (item: InboxThreadItem) => void;
  requestSelectionHint: (kind: "select" | "deselect") => void;
  onToggleSelect: InboxListProps["onToggleSelect"];
  onOpen: InboxListProps["onOpen"];
  onLabelClick: InboxListProps["onLabelClick"];
  onAutoLabelClick: InboxListProps["onAutoLabelClick"];
  onSetSampleTriage: InboxListProps["onSetSampleTriage"];
  requestReminder: (item: InboxThreadItem) => void;
  openCommand: (item: InboxThreadItem) => void;
  recordPriorityFeedback: (
    item: InboxThreadItem,
    signal: "higher" | "lower",
    note?: string,
  ) => void;
};

type InboxRowProps = {
  point?: ReturnType<typeof pointState>;
  item: InboxThreadItem;
  index: number;
  dateGroupLabel: string | undefined;
  selected: boolean;
  selectedForAction: boolean;
  anySelection: boolean;
  pendingStatus: InboxRowPendingStatus | undefined;
  failedReminder: boolean;
  offlineSend: boolean;
  shared: InboxRowShared;
};

const InboxRow = memo(function InboxRow({
  point,
  item,
  index,
  dateGroupLabel,
  selected,
  selectedForAction,
  anySelection,
  pendingStatus,
  failedReminder,
  offlineSend,
  shared,
}: InboxRowProps) {
  const isHouse = useIsHouseSkin();
  const pointerFocus = useRef(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [whyNote, setWhyNote] = useState("");
  const showPendingUpdate = pendingStatus === "update";
  const {
    sortMode,
    t,
    locale,
    titleCaseDates,
    primaryTimeZone,
    searchQuery,
    selectedAccount,
    labelCatalog,
    folderTitle,
    activeSplitId,
    activeSplitLabelIds,
    reminderUnreadLabelIds,
    highlightTerms,
    askAiOpen,
    touchOnlyInput,
    isSpamView,
    canEditSample,
    canRequestReminder,
    rowRefs,
    focusRow,
    getSearch,
    onRowFocus,
    onHoverRowFocus,
    requestSelectionHint,
    onToggleSelect,
    onOpen,
    onLabelClick,
    onAutoLabelClick,
    onSetSampleTriage,
    requestReminder,
    openCommand,
    recordPriorityFeedback,
  } = shared;
  const date = new Date(item.date);
  const isDone = isDoneListItem(item);
  const reminderUnread =
    Boolean(item.isReminderUnread) ||
    item.labels.some((id) => reminderUnreadLabelIds.has(id));
  const isStandaloneDraft =
    (item.labels.includes("DRAFT") &&
      !item.labels.includes("INBOX") &&
      !item.labels.includes("SENT")) ||
    (Boolean(item.draftRecipient) && item.messageCount <= 1);
  const statusLabel = inboxRowStatusLabel(
    {
      reminderUnread,
      isUnread: item.isUnread,
      isStarred: item.isStarred,
    },
    {
      unread: t("mail.inbox.statusUnread"),
      starred: t("mail.inbox.statusStarred"),
      unreadStarred: t("mail.inbox.statusUnreadStarred"),
      reminder: t("mail.inbox.statusReminder"),
      reminderStarred: t("mail.inbox.statusReminderStarred"),
    },
  );
  const dateInfo = inboxRowDateInfo(
    item,
    (value) =>
      formatInboxDate(
        value,
        locale,
        titleCaseDates ? "title" : "upper",
        primaryTimeZone,
      ),
    (date) =>
      t("mail.inbox.rowRemindMe", {
        date: date.toLocaleUpperCase(locale),
      }),
  );
  const noSubject = hasNoInboxSubject(item);
  const subject = noSubject
    ? t("mail.inbox.noSubject")
    : item.subject.replace(/\uFEFF/g, "").trimEnd();
  const displayedSubject = shortenInboxSubject(subject);
  const meLabel = t("mail.inbox.senderMe");
  const from =
    selectedAccount &&
    item.fromEmail.toLowerCase() === selectedAccount.toLowerCase()
      ? meLabel
      : item.from;
  const searching = Boolean(searchQuery.trim());
  const baseSenderModel = inboxSenderLabel(item, selectedAccount, meLabel);
  const senderModel =
    !searching || baseSenderModel?.draft ? baseSenderModel : null;
  const count =
    searching && selectedAccount ? item.messageCount : item.participantCount;
  const subjectCountBadge =
    searching && touchOnlyInput && !isHouse && count > 1 ? (
      <span className="mail-row-search-subject-count"> ({count})</span>
    ) : null;
  const autoChips = orderedInboxLabels(
    item.labels,
    labelCatalog,
    item.displayLabel,
    {
      includeUserLabels: !folderTitle && !searchQuery.trim(),
    },
  ).filter((chip) => !activeSplitLabelIds.has(chip.id));
  const categoryTags = inboxRowCategoryTags(item, labelCatalog ?? []);
  const displayLabelColor = inboxDisplayLabelColor(
    item.displayLabel,
    item.labels,
    labelCatalog,
  );
  const attachmentGlyph = inboxRowAttachmentGlyph(item);
  const rowFiles = inboxRowFiles(item);
  const attachmentStrip = searching && rowFiles.length ? rowFiles : null;
  // Radix mounts a provider, trigger and popper per tooltip. A 20k-thread inbox
  // draws three per visible row, and every unrelated workspace commit walks all
  // of them, so mount the per-row tooltips only on the hovered/highlighted row.
  const actionTooltipsMounted = selected;
  const doneActionButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t(
        isDone ? "mail.thread.markNotDoneAction" : "mail.thread.markDoneAction",
      )}
      disabled={!canEditSample || (!isDone && !item.labels.includes("INBOX"))}
      onClick={(event) => {
        if (event.detail > 1) return;
        onSetSampleTriage(item, {
          isArchived: !isDone,
        });
      }}
      className="mail-row-action"
      data-archived={isDone ? "true" : "false"}
    >
      <IconCheck aria-hidden="true" />
    </Button>
  );
  const remindActionButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("mail.thread.remindMeAction")}
      className="mail-row-action"
      disabled={!canEditSample || !canRequestReminder}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        requestReminder(item);
      }}
      data-snoozed={dateInfo.tone === "reminder" ? "true" : undefined}
    >
      <IconClock aria-hidden="true" strokeWidth={1.5} />
    </Button>
  );
  const commandActionButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("mail.thread.openCommand")}
      onClick={(event) => {
        event.stopPropagation();
        openCommand(item);
      }}
      className="mail-row-action"
    >
      <MailCommandGlyph className="size-4" />
    </Button>
  );
  return (
    <Fragment key={item.id}>
      {dateGroupLabel ? (
        <div className="mail-date-separator" data-date-group>
          <time dateTime={date.toISOString()}>{dateGroupLabel}</time>
        </div>
      ) : null}
      <div
        id={`thread-row-${item.threadId}`}
        className="mail-row-shell ThreadListItem"
        {...housePartProps(isHouse, "list.row", {
          active: Boolean(selected),
        })}
        data-mail-thread-id={item.threadId}
        data-point={point}
        data-unread={item.isUnread ? "true" : "false"}
        data-selected={selectedForAction ? "true" : undefined}
        data-highlighted={selected ? "true" : undefined}
        data-priority-feedback-open={whyOpen ? "true" : undefined}
        data-standalone-draft={isStandaloneDraft ? "true" : undefined}
        data-ask-ai-open={askAiOpen ? "true" : undefined}
        data-has-label={item.displayLabel ? "true" : "false"}
        data-with-attachments={attachmentStrip ? "true" : undefined}
        role="listitem"
        tabIndex={-1}
        draggable={!touchOnlyInput}
        onDragStart={(event) => {
          if (touchOnlyInput) return;
          populateInboxRowDragData(event.dataTransfer, {
            item,
            origin: window.location.origin,
            search: getSearch(),
            activeSplitId,
            selectedAccount,
          });
        }}
        onPointerMove={(event) => {
          if (
            event.buttons === 0 &&
            isDeliberatePointerMove(event) &&
            document.activeElement !== event.currentTarget &&
            !document.activeElement?.closest("[data-mail-priority-feedback]")
          ) {
            pointerFocus.current = true;
            event.currentTarget.focus({ preventScroll: true });
            pointerFocus.current = false;
          }
        }}
        onPointerDown={(event) => {
          if (event.button === 0) pointerFocus.current = true;
        }}
        onPointerUp={() => {
          pointerFocus.current = false;
        }}
        onFocus={(event) => {
          focusRow(event.currentTarget);
          if (event.target === event.currentTarget) {
            if (pointerFocus.current) {
              pointerFocus.current = false;
              onHoverRowFocus(item);
            } else onRowFocus(item);
          }
        }}
        onBlur={(event) => {
          const nextTarget = event.relatedTarget as HTMLElement | null;
          const focusInMenu = nextTarget?.closest(
            '[role="menu"], [data-radix-popper-content-wrapper]',
          );
          if (
            !event.currentTarget.contains(nextTarget) &&
            !focusInMenu &&
            nextTarget instanceof HTMLInputElement
          ) {
            focusRow(null);
          }
        }}
      >
        {touchOnlyInput ? (
          <div className="mail-row-swipe-reveal" aria-hidden="true">
            <IconCheck />
            <IconClock />
          </div>
        ) : null}
        <button
          type="button"
          aria-label={
            selectedForAction
              ? t("mail.inbox.deselectConversation")
              : t("mail.inbox.selectConversation")
          }
          aria-pressed={selectedForAction}
          title={
            selectedForAction
              ? t("mail.inbox.deselectConversation")
              : t("mail.inbox.selectConversation")
          }
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) onRowFocus(item);
          }}
          onClick={(event) => {
            event.stopPropagation();
            if (!event.shiftKey) {
              requestSelectionHint(selectedForAction ? "deselect" : "select");
            }
            onToggleSelect(item, { shiftKey: event.shiftKey });
          }}
          className="mail-row-slot mail-row-select-glyph"
        >
          {selectedForAction ? (
            <IconSquareCheck aria-hidden="true" className="size-[15px]" />
          ) : (
            <IconSquare aria-hidden="true" className="size-[15px]" />
          )}
        </button>
        <div
          ref={(element) => {
            if (element) rowRefs.current.set(item.threadId, element);
            else rowRefs.current.delete(item.threadId);
          }}
          data-mail-row-index={index}
          role="row"
          tabIndex={0}
          aria-current={selected && !selectedForAction ? "true" : undefined}
          aria-selected={selectedForAction ? true : undefined}
          aria-busy={pendingStatus === "read-state" ? true : undefined}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) onRowFocus(item);
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            if (anySelection) {
              onToggleSelect(item, { shiftKey: event.shiftKey });
              return;
            }
            onOpen(item);
          }}
          onClick={(event) => {
            if (isInboxPlatformModifierClick(event, navigator.platform)) {
              event.preventDefault();
              onToggleSelect(item);
              return;
            }
            if (event.shiftKey) {
              event.preventDefault();
              onToggleSelect(item, { shiftKey: true });
              return;
            }
            if (anySelection) {
              event.preventDefault();
              onToggleSelect(item);
              return;
            }
            onOpen(item);
          }}
          className="mail-row-hit"
        >
          {item.isUnread || reminderUnread || item.isStarred ? (
            <span
              className="mail-row-status"
              role="img"
              aria-label={statusLabel}
              title={statusLabel}
            >
              {item.isStarred ? (
                <IconStar aria-hidden="true" className="mail-row-status-star" />
              ) : null}
              {item.isUnread || reminderUnread ? (
                <span
                  className={
                    reminderUnread
                      ? "mail-row-status-unread mail-row-status-reminder"
                      : "mail-row-status-unread"
                  }
                />
              ) : null}
            </span>
          ) : null}
          <span className="mail-row-sender-group">
            {senderModel ? (
              senderModel.draft && senderModel.draftRecipients.length === 0 ? (
                <span
                  data-user-content=""
                  className="mail-row-sender"
                  title={t("mail.compose.draft")}
                >
                  <span className="mail-row-draft">
                    {t("mail.compose.draft")}
                  </span>
                </span>
              ) : (
                <InboxSenderNames model={senderModel} />
              )
            ) : (
              <span data-user-content="" className="mail-row-sender">
                {highlightMatch(from, highlightTerms.contact)}
              </span>
            )}
            {count > 1 &&
            !subjectCountBadge &&
            (!senderModel || (searching && senderModel.draft)) ? (
              <div className="mail-row-participant-count">({count})</div>
            ) : null}
          </span>
          <span className="mail-row-content">
            {item.displayLabel ? (
              <>
                <span className="mail-row-label-slot">
                  <span
                    className="mail-row-label"
                    data-label-name={item.displayLabel.trim().toLowerCase()}
                    style={
                      displayLabelColor
                        ? ({
                            background: `var(--mail-auto-label-bg, ${displayLabelColor.backgroundColor ?? "hsl(var(--mail-label-background))"})`,
                            color: `var(--mail-auto-label-fg, ${displayLabelColor.textColor ?? "hsl(var(--mail-label-foreground))"})`,
                            "--mail-chip-color": `var(--mail-auto-label-bg, ${displayLabelColor.backgroundColor ?? "hsl(var(--mail-label-background))"})`,
                          } as CSSProperties)
                        : undefined
                    }
                    role="button"
                    tabIndex={0}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (anySelection) {
                        onToggleSelect(item, {
                          shiftKey: event.shiftKey,
                        });
                      } else {
                        onLabelClick?.(item);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") {
                        return;
                      }
                      event.preventDefault();
                      event.stopPropagation();
                      if (anySelection) {
                        onToggleSelect(item, {
                          shiftKey: event.shiftKey,
                        });
                      } else {
                        onLabelClick?.(item);
                      }
                    }}
                  >
                    {item.displayLabel}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="mail-row-layout-gap mail-row-label-gap"
                />
              </>
            ) : null}
            {autoChips.length > 0 ? (
              <>
                <span className="mail-row-label-slot">
                  {autoChips.map((chip) => {
                    const goToLabel = (event: {
                      preventDefault: () => void;
                      stopPropagation: () => void;
                      metaKey: boolean;
                      ctrlKey: boolean;
                      shiftKey: boolean;
                    }) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (anySelection) {
                        onToggleSelect(item, {
                          shiftKey: event.shiftKey,
                        });
                        return;
                      }
                      onAutoLabelClick?.(chip.text, item);
                    };
                    return (
                      <span
                        key={chip.id}
                        className="mail-row-label is-auto"
                        data-label-name={chip.text.trim().toLowerCase()}
                        role="button"
                        tabIndex={0}
                        onClick={goToLabel}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" && event.key !== " ") {
                            return;
                          }
                          goToLabel(event);
                        }}
                        style={
                          {
                            background: `var(--mail-auto-label-bg, ${chip.background})`,
                            color: `var(--mail-auto-label-fg, ${chip.foreground ?? LABEL_CHIP_FOREGROUND})`,
                            "--mail-chip-color": `var(--mail-auto-label-bg, ${chip.background})`,
                          } as CSSProperties
                        }
                      >
                        {chip.text}
                      </span>
                    );
                  })}
                </span>
                <span
                  aria-hidden="true"
                  className="mail-row-layout-gap mail-row-label-gap"
                />
              </>
            ) : null}
            <div
              data-user-content=""
              className="mail-row-subject"
              aria-label={displayedSubject !== subject ? subject : undefined}
              title={displayedSubject !== subject ? subject : undefined}
            >
              {isHouse &&
                categoryTags.map((tag) => (
                  <span
                    key={tag}
                    className="mr-1 inline-flex items-center rounded border border-border/60 bg-muted/50 px-1 py-px align-middle text-[10px] font-medium leading-4 text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              {highlightMatch(displayedSubject, highlightTerms.text)}
              {subjectCountBadge}
            </div>
            <span
              aria-hidden="true"
              className="mail-row-layout-gap mail-row-preview-gap"
            />
            <InboxPreview
              text={cleanInboxPreview(item.snippet, false)}
              subject={displayedSubject}
              keepCompoundWords={!isHouse && !searching}
              labelNames={[
                ...(item.displayLabel ? [item.displayLabel] : []),
                ...autoChips.map((chip) => chip.text),
              ]}
              renderText={(value) => highlightMatch(value, highlightTerms.text)}
            />
            <span aria-hidden="true" className="mail-row-spacer" />
          </span>
          <span className="mail-row-metadata">
            {showPendingUpdate ? (
              <span className="mail-row-bulk-status" role="status">
                {t("mail.inbox.pendingUpdate")}
              </span>
            ) : null}
            {!showPendingUpdate && attachmentGlyph === "calendar" ? (
              <IconCalendar
                role="img"
                aria-label={t("mail.inbox.calendarInvite")}
                className="mail-row-attachment"
                size={14}
              />
            ) : null}
            {!showPendingUpdate && attachmentGlyph === "attachment" ? (
              <IconPaperclip
                role="img"
                aria-label={t("mail.inbox.attachment")}
                className="mail-row-attachment"
                size={14}
              />
            ) : null}
            {!showPendingUpdate &&
            isDone &&
            (!selected || selectedForAction) ? (
              <span className="mail-row-done">
                <IconCheck
                  role="img"
                  aria-label={t("mail.workspace.folderDone")}
                  size={16}
                />
              </span>
            ) : null}
            {!showPendingUpdate && failedReminder ? (
              <span className="mail-row-time" data-tone="failure" role="status">
                {t("mail.inbox.reminderCreationFailed")}
              </span>
            ) : !showPendingUpdate && offlineSend ? (
              <span className="mail-row-time" data-tone="offline" role="status">
                {t("mail.inbox.rowSendWhenOnline")}
              </span>
            ) : !showPendingUpdate ? (
              <time
                className="mail-row-time"
                data-tone={dateInfo.tone ?? undefined}
                dateTime={dateInfo.dateTime}
              >
                {dateInfo.text}
              </time>
            ) : null}
          </span>
        </div>
        {!shared.phoneViewport &&
        !showPendingUpdate &&
        !selectedForAction &&
        !isStandaloneDraft ? (
          <div className="mail-row-actions">
            {sortMode === "priority" ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("mail.inbox.priorityFeedbackHigher")}
                  title={t("mail.inbox.priorityFeedbackHigher")}
                  className="mail-row-action"
                  onClick={(event) => {
                    event.stopPropagation();
                    recordPriorityFeedback(item, "higher");
                  }}
                >
                  <IconThumbUp aria-hidden="true" size={16} />
                </Button>
                <Popover open={whyOpen} onOpenChange={setWhyOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("mail.inbox.priorityFeedbackLower")}
                      title={t("mail.inbox.priorityFeedbackLower")}
                      className="mail-row-action"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <IconThumbDown aria-hidden="true" size={16} />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    className="w-64 p-3"
                    data-mail-priority-feedback=""
                    onClick={(event) => event.stopPropagation()}
                  >
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        recordPriorityFeedback(item, "lower", whyNote);
                        setWhyNote("");
                        setWhyOpen(false);
                      }}
                      className="flex flex-col gap-2"
                    >
                      <label
                        className="text-xs font-medium"
                        htmlFor={`priority-why-${item.threadId}`}
                      >
                        {t("mail.inbox.priorityFeedbackWhy")}
                      </label>
                      <textarea
                        id={`priority-why-${item.threadId}`}
                        value={whyNote}
                        onChange={(event) =>
                          setWhyNote(event.currentTarget.value)
                        }
                        onKeyDown={(event) => {
                          if (
                            event.key !== "Enter" ||
                            event.shiftKey ||
                            event.nativeEvent.isComposing
                          )
                            return;
                          event.preventDefault();
                          event.stopPropagation();
                          event.currentTarget.form?.requestSubmit();
                        }}
                        maxLength={500}
                        rows={2}
                        className="w-full resize-y rounded-md border border-input bg-background px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Button type="submit" size="sm">
                        {t("mail.inbox.priorityFeedbackSave")}
                      </Button>
                    </form>
                  </PopoverContent>
                </Popover>
              </>
            ) : null}
            {!isSpamView ? (
              actionTooltipsMounted ? (
                <TooltipProvider delayDuration={1335}>
                  <Tooltip>
                    <TooltipTrigger asChild>{doneActionButton}</TooltipTrigger>
                    <TooltipContent align="center" side="bottom" sideOffset={6}>
                      <span>
                        {t(
                          isDone
                            ? "mail.thread.markNotDoneAction"
                            : "mail.thread.markDoneAction",
                        )}
                      </span>
                      <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        {isDone ? (
                          <kbd className="rounded border border-border/70 bg-muted/70 px-1 py-0.5 leading-none">
                            shift
                          </kbd>
                        ) : null}
                        <kbd className="rounded border border-border/70 bg-muted/70 px-1 py-0.5 leading-none">
                          E
                        </kbd>
                      </span>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                doneActionButton
              )
            ) : null}
            {actionTooltipsMounted ? (
              <TooltipProvider delayDuration={1485}>
                <Tooltip>
                  <TooltipTrigger asChild>{remindActionButton}</TooltipTrigger>
                  <TooltipContent align="center" side="bottom" sideOffset={6}>
                    <span>{t("mail.thread.remindMeAction")}</span>
                    <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                      <kbd className="rounded border border-border/70 bg-muted/70 px-1 py-0.5 leading-none">
                        H
                      </kbd>
                    </span>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              remindActionButton
            )}
            {actionTooltipsMounted ? (
              <TooltipProvider delayDuration={1538}>
                <Tooltip>
                  <TooltipTrigger asChild>{commandActionButton}</TooltipTrigger>
                  <TooltipContent align="center" side="bottom" sideOffset={6}>
                    <span>{t("mail.workspace.commandThreadTitle")}</span>
                    <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                      <kbd className="rounded border border-border/70 bg-muted/70 px-1 py-0.5 leading-none">
                        ⌘K
                      </kbd>
                    </span>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              commandActionButton
            )}
          </div>
        ) : null}
        {attachmentStrip ? (
          <InboxRowAttachments
            attachments={attachmentStrip}
            showArrows={selected && !selectedForAction}
            previousLabel={t("mail.inbox.previousAttachments")}
            nextLabel={t("mail.inbox.nextAttachments")}
            onOpen={() => onOpen(item)}
          />
        ) : null}
      </div>
    </Fragment>
  );
});

type PriorityRow = { item: InboxThreadItem; index: number };
const PHONE_PRIORITY_WINDOW = 16;
const PHONE_PRIORITY_ESTIMATE = 115;
const PHONE_PRIORITY_OVERSCAN = 4;

// Keep headers in their sticky sections. Only the rows share the inbox's
// scroll position, offset by the sections and headers above them.
function PhonePriorityRows({
  rows,
  renderRow,
  getList,
  followsWindow,
}: {
  rows: PriorityRow[];
  followsWindow: boolean;
  renderRow: (item: InboxThreadItem, index: number) => ReactNode;
  getList: () => HTMLDivElement | null;
}) {
  const body = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  // Each section has its own virtualizer. Its range clamps to row zero even
  // when the entire section is below the viewport.
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const element = body.current;
    const list = getList();
    if (
      !followsWindow ||
      !element ||
      !list ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setNearby(entry.isIntersecting);
      },
      {
        root: list,
        rootMargin: `${PHONE_PRIORITY_ESTIMATE * PHONE_PRIORITY_OVERSCAN}px 0px`,
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [followsWindow, getList]);
  useLayoutEffect(() => {
    const element = body.current;
    const list = getList();
    if (!element || !list) return;
    const update = () => {
      setScrollMargin(
        element.getBoundingClientRect().top -
          list.getBoundingClientRect().top +
          list.scrollTop,
      );
    };
    // The first resize notification also supplies the initial offset. Reading
    // it during each commit forces layout while the new rows are mounting.
    const content = element.closest('[role="list"]');
    if (!content || typeof ResizeObserver === "undefined") return update();
    const observer = new ResizeObserver(update);
    observer.observe(content);
    return () => observer.disconnect();
  }, [getList, rows]);
  const getRow = useCallback(
    (index: number) => {
      const row = rows[index];
      if (!row) throw new Error("Priority inbox row is unavailable");
      return row;
    },
    [rows],
  );
  const getItemKey = useCallback(
    (index: number) => getRow(index).item.threadId,
    [getRow],
  );
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: getList,
    getItemKey,
    scrollMargin,
    // Two lines of preview on a phone. Measure actual heights as rows mount.
    estimateSize: () => PHONE_PRIORITY_ESTIMATE,
    measureElement(element, entry, instance) {
      // The observer measures the actual border box before paint. Avoid forcing a
      // separate layout for every newly mounted row in the meantime.
      if (entry || !instance.targetWindow?.ResizeObserver) {
        return measureElement(element, entry, instance);
      }
      const index = instance.indexFromElement(element);
      const key = instance.options.getItemKey(index);
      return (
        instance.itemSizeCache.get(key) ?? instance.options.estimateSize(index)
      );
    },
    overscan: PHONE_PRIORITY_OVERSCAN,
  });
  const visibleRows =
    !followsWindow || nearby || typeof IntersectionObserver === "undefined"
      ? virtualizer.getVirtualItems()
      : [];
  return (
    <div
      ref={body}
      className="relative"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {visibleRows.map((row) => {
        const { item, index } = getRow(row.index);
        return (
          <div
            key={row.key}
            data-index={row.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{ transform: `translateY(${row.start - scrollMargin}px)` }}
          >
            {renderRow(item, index)}
          </div>
        );
      })}
    </div>
  );
}

export function InboxList({
  items: liveItems,
  pendingInboxDelivery = false,
  recentDraft,
  pendingSentRows,
  locale = FALLBACK_READER_LOCALE,
  splits,
  canOfferFirstSplit = false,
  allCount,
  activeSplitId,
  sortMode = "recent",
  splitCountsIncomplete = false,
  splitCountsWithheld = false,
  localFirst = false,
  offlineIncomplete = false,
  undefinedSplit,
  membershipIncomplete = false,
  syncState,
  catchUp,
  aiSplitStatus,
  backfillConversations,
  askAiOpen,
  selectedThreadId,
  selectedForActionId,
  selectedForActionIds,
  demoAccount = false,
  hintTooltipsDisabled = false,
  allSelectionActive = false,
  selectFromRepeat = 0,
  rowPendingStatus,
  failedReminderThreads,
  offlineSendThreads,
  failedWrites = 0,
  failedWriteGroups = [],
  onRetryFailedWrites,
  onDismissFailedWrites,
  rowRefs,
  searchQuery,
  onSaveSearchAsSplit,
  unhydrated = 0,
  onRetryHydration,
  retryingHydration = false,
  hydrationRetryFailed = false,
  isLoading,
  error,
  accessPolicyBlocked = false,
  errorRetryAllowed = true,
  errorDetail,
  pauseCause,
  staleSince,
  toolbar,
  listHint,
  customView: liveCustomView,
  customViewDraftId,
  customViewCompose,
  onOpenCustomViewDraft,
  inline = false,
  onArchiveCustomSection,
  folderTitle,
  listFilterActive = false,
  activeFilterLabels,
  onClearFilters,
  isSentView = false,
  isSpamView = false,
  navigationLabel,
  accountChoices,
  accountSelectionRequired = false,
  selectedAccount,
  notConnected: notConnectedState = false,
  connectionError = false,
  onRetryConnection,
  needsReauth = false,
  onConnect,
  onReconnect,
  onAccountChange,
  isDark,
  onSetTheme,
  onSignOut,
  onOpenNavigation,
  onSplitChange,
  onOpen,
  onPrefetchThread,
  onLabelClick,
  onAutoLabelClick,
  labelCatalog,
  onClearSelection,
  onSelectAll,
  onOpenSelectionCommand,
  onArchiveSelection,
  onToggleReadSelection,
  onStarSelection,
  highPriorityCount = 0,
  highPriorityCollapsed = false,
  onToggleHighPriority,
  onArchiveHighPriority,
  mediumPriorityCount = 0,
  mediumPriorityCollapsed = false,
  onToggleMediumPriority,
  onArchiveMediumPriority,
  lowPriorityCount = 0,
  lowPriorityCollapsed = false,
  onToggleLowPriority,
  onArchiveLowPriority,
  noisePriorityCount = 0,
  noisePriorityCollapsed = true,
  onToggleNoisePriority,
  onArchiveNoisePriority,
  onRequestSelectionReminder,
  onToggleSelect,
  onRowFocus,
  canEditSample,
  onSetSampleTriage,
  onOpenCommand,
  onRetry,
  hasMore = false,
  isLoadingMore = false,
  loadMoreError = false,
  onLoadMore,
  splitSettingsContent: configuredSplitSettings,
  splitSettingsDirty = false,
  splitSettingsSaving = false,
}: InboxListProps) {
  const popoutAndCelebrationLab = useMailLab("popoutAndCelebration");
  const t = useT();
  const notConnected = notConnectedState && !connectionError;
  const modsOn = useModsOn();
  const { formatDate: formatDateInLocale } = useFormatters();
  const primaryTimeZone = primaryMailTimeZone(useMailSettings());
  const formatDateInZone = useCallback(
    (date: Date, options: Intl.DateTimeFormatOptions) =>
      formatDateInLocale(
        date,
        primaryTimeZone ? { ...options, timeZone: primaryTimeZone } : options,
      ),
    [formatDateInLocale, primaryTimeZone],
  );
  const listRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState<number | null>(null);
  const {
    items,
    context: customView,
    removed: removedRows,
    release: releaseRemovedRows,
  } = useHeldRows(
    liveItems,
    liveCustomView,
    JSON.stringify([
      selectedAccount,
      activeSplitId,
      folderTitle,
      searchQuery,
      sortMode,
      activeFilterLabels,
      [
        highPriorityCollapsed,
        mediumPriorityCollapsed,
        lowPriorityCollapsed,
        noisePriorityCollapsed,
      ],
      liveCustomView?.id,
      liveCustomView?.sections.map(({ collapsed }) => collapsed),
    ]),
    modsOn &&
      !isLoading &&
      !error &&
      !notConnected &&
      !needsReauth &&
      !accountSelectionRequired &&
      (listHeight ?? 0) > 0,
  );
  const location = useLocation();
  const inboxDensity = useInboxDensity();
  const isHouse = useIsHouseSkin();
  const [splitSettingsOpen, setSplitSettingsOpen] = useState(false);
  const [searchSplit, setSearchSplit] = useState<{
    query: string;
    status: "saved" | "failed";
  } | null>(null);
  const trimmedSearch = searchQuery.trim();
  const searchSplitStatus =
    searchSplit?.query === trimmedSearch ? searchSplit.status : null;
  const saveSearchAsSplit = () => {
    if (!onSaveSearchAsSplit) return;
    const query = trimmedSearch;
    setSearchSplit({ query, status: "saved" });
    onSaveSearchAsSplit(query).then(
      (saved) => {
        if (!saved) setSearchSplit({ query, status: "failed" });
      },
      () => setSearchSplit({ query, status: "failed" }),
    );
  };
  const [splitSettingsOpensLibrary, setSplitSettingsOpensLibrary] =
    useState(false);
  const [discardSplitSettingsOpen, setDiscardSplitSettingsOpen] =
    useState(false);
  const splitSettingsContent = configuredSplitSettings ?? (
    <LazyChunkErrorBoundary
      fallback={
        <div className="py-2">
          <LazyChunkRetryFallback />
        </div>
      }
    >
      <Suspense
        fallback={
          <div role="status" className="min-h-[316px] space-y-3 py-1">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <span className="sr-only">Loading split settings…</span>
          </div>
        }
      >
        <MailSplitInboxSettingsContent t={t} />
      </Suspense>
    </LazyChunkErrorBoundary>
  );
  const focusedRowRef = useRef<HTMLElement | null>(null);
  const focusRow = useCallback((row: HTMLElement | null) => {
    focusedRowRef.current = updateFocusedInboxRow(focusedRowRef.current, row);
  }, []);
  const [inboxZeroAchievementsOpen, setInboxZeroAchievementsOpen] =
    useState(false);
  const activeSplit = splits.find((split) => split.id === activeSplitId);
  const activeSplitLabelKey = folderTitle
    ? ""
    : (activeSplit?.ownLabelIds ?? []).join("\n");
  const activeSplitLabelIds = useMemo(
    () => new Set(activeSplitLabelKey ? activeSplitLabelKey.split("\n") : []),
    [activeSplitLabelKey],
  );
  const selectedItems = useMemo(
    () =>
      items.filter(
        (item) =>
          selectedForActionIds?.has(item.threadId) ??
          item.threadId === selectedForActionId,
      ),
    [items, selectedForActionIds, selectedForActionId],
  );
  const selectedItemIdSet = useMemo(
    () => new Set(selectedItems.map((item) => item.threadId)),
    [selectedItems],
  );
  const allSelectedDone = useMemo(
    () => selectedItems.every(isDoneListItem),
    [selectedItems],
  );
  const allSelectedSnoozed = useMemo(
    () => selectedItems.every(hasThreadReminder),
    [selectedItems],
  );
  const hasSelection = selectedItems.length > 0;
  const allSelected = hasSelection && selectedItems.length === items.length;
  const inboxAccount = selectedAccount ?? "sample";
  // Keyboard-selection tips follow the current account, demo and focus flags.
  const selectionHintEnabled = !demoAccount && !hintTooltipsDisabled;
  const [selectionHint, setSelectionHint] = useState<
    (MailInboxSelectionHintRequest & { scope: string }) | null
  >(null);
  const selectionHintIdRef = useRef(0);
  const requestSelectionHint = useCallback(
    (kind: MailInboxSelectionHintKind) => {
      if (!selectionHintEnabled) return;
      selectionHintIdRef.current += 1;
      setSelectionHint({
        id: selectionHintIdRef.current,
        kind,
        scope: inboxAccount,
      });
    },
    [selectionHintEnabled, inboxAccount],
  );
  const dismissSelectionHint = useCallback((id: number) => {
    setSelectionHint((current) => (current?.id === id ? null : current));
  }, []);
  const priorSelectionRef = useRef<ReadonlySet<string> | null>(null);
  const priorSelectionScopeRef = useRef<string | null>(null);
  useEffect(() => {
    const current = selectedForActionIds ?? EMPTY_SELECTED_THREAD_IDS;
    if (priorSelectionScopeRef.current !== inboxAccount) {
      // A new account starts clean: prior selection never carries over and an
      // in-flight tip belongs to the account that requested it.
      priorSelectionScopeRef.current = inboxAccount;
      priorSelectionRef.current = new Set(current);
      setSelectionHint(null);
      return;
    }
    const prior = priorSelectionRef.current;
    priorSelectionRef.current = new Set(current);
    if (!prior) return;
    if (!selectionHintEnabled) {
      setSelectionHint(null);
      return;
    }
    if (allSelectionActive) return;
    let added = false;
    for (const id of current) {
      if (!prior.has(id)) {
        added = true;
        break;
      }
    }
    if (!added) return;
    // A new selection that brings the total to four or more replaces the plain
    // select tip with the select-all tip. Removals keep the deselect tip. This
    // also covers shift-range and keyboard selection, which never emit the
    // plain tip themselves.
    if (current.size >= 4) requestSelectionHint("selectAll");
  }, [
    selectedForActionIds,
    allSelectionActive,
    selectionHintEnabled,
    inboxAccount,
    requestSelectionHint,
  ]);
  const priorSelectFromRepeatRef = useRef(selectFromRepeat);
  useEffect(() => {
    const prior = priorSelectFromRepeatRef.current;
    priorSelectFromRepeatRef.current = selectFromRepeat;
    if (selectFromRepeat > prior) requestSelectionHint("unselectAll");
  }, [selectFromRepeat, requestSelectionHint]);
  const { progress: inboxProgress, recordHit: recordInboxZeroHit } =
    useMailInboxProgress(inboxAccount, {
      enabled: Boolean(selectedAccount) || demoAccount === true,
    });
  // A settled empty split only counts as an Inbox Zero when the inbox itself
  // is genuinely empty: the same states that hide the achievements affordance
  // (no selection, disconnected, reauthenticating, partial offline, an
  // undefined split, incomplete membership) are transient or blocked and must
  // not record a hit.
  // A stale or paused read is not evidence the inbox is empty: it never
  // reads as Inbox Zero, so no celebration and no "no conversations" copy.
  const readIsStaleOrPaused =
    staleSince !== undefined ||
    errorDetail === "gmail_paused" ||
    Boolean(syncState);
  const inboxHasNoRows =
    items.length === 0 &&
    (sortMode !== "priority" ||
      highPriorityCount +
        mediumPriorityCount +
        lowPriorityCount +
        noisePriorityCount ===
        0);
  const settledAtInboxZero =
    !isLoading &&
    !readIsStaleOrPaused &&
    !error &&
    !connectionError &&
    !searchQuery &&
    !folderTitle &&
    !listFilterActive &&
    !accountSelectionRequired &&
    !notConnected &&
    !needsReauth &&
    !offlineIncomplete &&
    !undefinedSplit &&
    !membershipIncomplete &&
    !hasMore &&
    inboxHasNoRows &&
    (activeSplitId === "important" || activeSplitId === "inbox");
  // The celebration shows for the default empty splits (Important / Inbox /
  // Other) and for any eligible split inbox, while the hit-recording predicate
  // above stays restricted to the splits the weekly streak belongs to. Keep
  // every transient-state guard so a blocked or loading pane never shows the
  // control.
  const showInboxZeroCelebration =
    !isLoading &&
    !readIsStaleOrPaused &&
    !error &&
    !connectionError &&
    !searchQuery &&
    !folderTitle &&
    !listFilterActive &&
    !accountSelectionRequired &&
    !notConnected &&
    !needsReauth &&
    !offlineIncomplete &&
    !undefinedSplit &&
    !membershipIncomplete &&
    !hasMore &&
    inboxHasNoRows &&
    (activeSplitId === "important" ||
      activeSplitId === "inbox" ||
      activeSplitId === "other" ||
      activeSplit !== undefined);
  const previousInboxZero = useRef<InboxZeroSnapshot>({
    accountEmail: inboxAccount,
    splitId: null,
    count: 0,
  });
  useEffect(() => {
    const splitId = activeSplitId;
    const previous = previousInboxZero.current;
    // Only a split that was cleared to zero counts as a hit; a split that is
    // already empty on load is the baseline, not a fresh Inbox Zero. The ref
    // is also keyed on the account, so switching to a different account whose
    // split is already empty cannot reuse the previous account's count.
    if (
      shouldRecordInboxZeroHit({
        previous,
        accountEmail: inboxAccount,
        splitId,
        itemCount: items.length,
        settled: settledAtInboxZero,
      })
    ) {
      void recordInboxZeroHit();
    }
    previousInboxZero.current = nextInboxZeroSnapshot({
      previous,
      accountEmail: inboxAccount,
      splitId,
      itemCount: items.length,
      isLoading: isLoading || connectionError,
    });
  }, [
    items.length,
    isLoading,
    connectionError,
    settledAtInboxZero,
    activeSplitId,
    inboxAccount,
    recordInboxZeroHit,
  ]);
  const [replied, setReplied] = useState<ReadonlySet<string>>(new Set());
  usePointScroll(listRef, customView?.pointIds ? customView.id : undefined);
  const { triggerPrefetch } = usePointerDownPrefetch(
    (item: InboxThreadItem) => onPrefetchThread?.(item),
    { cooldownMs: 4_000 },
  );
  const touchOnlyInput = useTouchOnlyInput();
  const phoneViewport = usePhoneViewportQuery();
  const touchTabletPortrait = useMediaQuery(TOUCH_TABLET_PORTRAIT_QUERY);
  const titleCaseDates = phoneViewport || touchTabletPortrait;
  const swipeItemsRef = useRef(items);
  swipeItemsRef.current = items;
  useRowSwipeActions(
    listRef,
    touchOnlyInput && canEditSample,
    (threadId, action) => {
      const item = swipeItemsRef.current.find(
        (candidate) => candidate.threadId === threadId,
      );
      if (!item) return false;
      if (action === "remind") {
        if (!onRequestSelectionReminder) return false;
        onRequestSelectionReminder([item]);
        return true;
      }
      const done = isDoneListItem(item);
      if (isSpamView || (!done && !item.labels.includes("INBOX"))) return false;
      onSetSampleTriage(item, { isArchived: !done });
      return true;
    },
  );
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const pullRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(pullRefreshTimerRef.current), []);
  const pullState = usePullDownMenu(listRef, touchOnlyInput, () => {
    setPullRefreshing(true);
    clearTimeout(pullRefreshTimerRef.current);
    pullRefreshTimerRef.current = setTimeout(
      () => setPullRefreshing(false),
      1200,
    );
    onRetry();
  });
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (pullRefreshing) list.style.setProperty("--mail-pull-h", "44px");
    else if (pullState.pull === 0) list.style.removeProperty("--mail-pull-h");
  }, [pullRefreshing, pullState.pull]);
  const headerRef = useRef<HTMLElement>(null);
  const lastHeaderControlRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    lastHeaderControlRef.current = null;
  }, [activeSplitId, folderTitle]);
  const [listScrolled, setListScrolled] = useState(false);
  // Local-first: an empty split that is not the end is still being filled
  // after a split switch, so it reads as loading until a load in this split
  // has finished and left it empty; only then does it offer Load More.
  const listScope = JSON.stringify([
    inboxAccount,
    activeSplitId,
    folderTitle,
    searchQuery,
  ]);
  const [emptyLoadSettledScope, setEmptyLoadSettledScope] = useState<
    string | null
  >(null);
  const wasLoadingMoreRef = useRef(false);
  useEffect(() => {
    if (wasLoadingMoreRef.current && !isLoadingMore && items.length === 0)
      setEmptyLoadSettledScope(listScope);
    wasLoadingMoreRef.current = Boolean(isLoadingMore);
  }, [isLoadingMore, items.length, listScope]);
  const hadItemsScopesRef = useRef<Set<string>>(new Set());
  if (items.length > 0) hadItemsScopesRef.current.add(listScope);
  const settledEmptyAfterLoad =
    !isLoading &&
    !isLoadingMore &&
    staleSince === undefined &&
    errorDetail !== "gmail_paused" &&
    (!syncState || syncState === "syncing") &&
    items.length === 0 &&
    (localFirst || !hasMore) &&
    (hadItemsScopesRef.current.has(listScope) ||
      (syncState === "syncing" && emptyLoadSettledScope === listScope));
  const getListContainer = useCallback(() => listRef.current, []);
  const resetSplitRef = useRef(activeSplitId);
  useLayoutEffect(() => {
    if (resetSplitRef.current === activeSplitId) return;
    resetSplitRef.current = activeSplitId;
    if (localFirst && listRef.current) {
      listRef.current.scrollTop = 0;
      setListScrolled(false);
    }
  }, [activeSplitId, localFirst]);
  // A provider pause is a temporary stop on Gmail requests, not a lost inbox:
  // cached rows stay on screen with a compact banner so a paused build still
  // shows the mail a person already has instead of an empty pane.
  const pauseWithCachedRows =
    errorDetail === "gmail_paused" && items.length > 0;
  const listSyncState = aiSplitStatus?.active
    ? offlineIncomplete
      ? "offline"
      : undefined
    : (syncState ??
      (errorDetail === "gmail_paused"
        ? "paused"
        : offlineIncomplete
          ? "offline"
          : // A known mirror age is said by the saved-mail banner itself; only
            // a failed refresh of unknown age adds the refresh-failed bar.
            error ||
              loadMoreError ||
              (staleSince === null && items.length === 0)
            ? "error"
            : isLoading || isLoadingMore
              ? "syncing"
              : undefined));
  const listFirstPageLoading =
    !settledEmptyAfterLoad &&
    !notConnected &&
    !needsReauth &&
    !accountSelectionRequired &&
    listSyncState !== "error" &&
    items.length === 0 &&
    (isLoading || (listSyncState === "syncing" && !isLoadingMore));
  // With rows on screen a plain background sync gets no status row: it would
  // push every thread down and back up as the sync starts and ends. The list
  // spinner at the end of the scroll area carries load-more progress instead.
  const syncLabels = {
    paused: "mail.status.backgroundPaused",
    partial: "mail.inbox.coverageIncomplete",
    offline: "mail.inbox.offlineIncomplete",
    backoff: "mail.status.rateLimitDescription",
    catchingUp: "mail.inbox.catchingUp",
    stalled: "mail.inbox.stalled",
    error: items.length
      ? "mail.inbox.refreshFailed"
      : searchQuery.trim()
        ? "mail.inbox.searchLoadError"
        : "mail.inbox.loadError",
  } as const;
  const fullPaneErrorVisible = !isLoading && error && !pauseWithCachedRows;
  const canLoadMore =
    hasMore &&
    !isLoading &&
    !loadMoreError &&
    !error &&
    !accountSelectionRequired &&
    !notConnected &&
    !needsReauth &&
    !offlineIncomplete &&
    !undefinedSplit;
  const { onScroll: handleListScroll, exhausted: autoLoadExhausted } =
    useAutoLoadMore({
      listRef,
      canLoad: canLoadMore,
      isLoadingMore,
      itemCount: items.length,
      scopeKey: listScope,
      onLoadMore,
      requireScrolled: localFirst,
    });
  // draws exactly the rows the viewport has room for. Below 120 rows we used to render every item,
  // which made the drawn row count depend on how many rows happened to be cached. A container with no
  // measured height (a test renderer) keeps the plain path, so nothing changes there.
  const useClientLayoutEffect =
    typeof window === "undefined" ? useEffect : useLayoutEffect;
  useClientLayoutEffect(() => {
    const element = listRef.current;
    if (!element) return;
    const update = () => setListHeight(element.clientHeight);
    update();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => update());
    observer?.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  const virtualized =
    !customView &&
    sortMode !== "priority" &&
    items.length > 0 &&
    (listHeight ?? 0) > 0;
  const highlightTerms = useMemo(
    () => getSearchHighlightTerms(searchQuery),
    [searchQuery],
  );
  const dayKey = useLocalDayKey(primaryTimeZone);
  const hasPendingSentRows = Boolean(pendingSentRows?.length);
  const saved =
    recentDraft &&
    !touchOnlyInput &&
    !phoneViewport &&
    !pendingInboxDelivery &&
    !hasPendingSentRows &&
    items.length > 0 &&
    !items.some((item) =>
      item.messageIdsByMessage?.includes(recentDraft.draft.messageId),
    )
      ? recentDraft
      : undefined;
  const savedDate = saved?.draft.date;
  const savedRecipient =
    saved &&
    inboxSenderLabel(
      {
        from: saved.draft.from,
        fromEmail: "",
        draftRecipient: saved.draft.to,
        labels: ["DRAFT"],
      },
      saved.draft.from,
      t("mail.thread.participantMe"),
      "full",
    );
  const hasLeadingDelivery =
    hasPendingSentRows || pendingInboxDelivery || Boolean(saved);
  const pendingSentRowHighlighted =
    hasPendingSentRows &&
    (!selectedThreadId || selectedThreadId === items[0]?.threadId);
  const groupRows = useCallback(
    (rows: readonly InboxThreadItem[]) =>
      sortMode === "priority"
        ? inboxPriorityGroups(rows, {
            high: t("mail.priority.high"),
            medium: t("mail.priority.medium"),
            low: t("mail.priority.low"),
            noise: t("mail.priority.noise"),
          })
        : searchQuery.trim()
          ? new Map<number, string>()
          : inboxDateGroups(
              hasLeadingDelivery
                ? [{ date: savedDate ?? new Date().toISOString() }, ...rows]
                : rows,
              formatDateInZone,
              new Date(),
              locale,
              {
                today: t("mail.inbox.dateToday"),
                yesterday: t("mail.inbox.dateYesterday"),
                lastSevenDays: t("mail.inbox.dateLastSevenDays"),
                earlierThisMonth: t("mail.inbox.dateEarlierThisMonth"),
                earlierIn: (month) => t("mail.inbox.dateEarlierIn", { month }),
              },
              primaryTimeZone,
            ),
    [
      formatDateInZone,
      locale,
      dayKey,
      t,
      sortMode,
      primaryTimeZone,
      hasLeadingDelivery,
      savedDate,
      searchQuery,
    ],
  );
  const dateGroups = useMemo(() => groupRows(items), [groupRows, items]);
  const dateGroupForRow = (index: number, groups = dateGroups) =>
    groups.get(index + Number(hasLeadingDelivery && sortMode !== "priority"));
  const reminderUnreadLabelIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of labelCatalog ?? []) {
      if (
        entry.identity === "reminder-unread" ||
        /^\[[^\]]+\]\/ru$/i.test(entry.name)
      ) {
        ids.add(entry.id);
      }
    }
    return ids;
  }, [labelCatalog]);
  const getVirtualItemKey = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) throw new Error("Virtualized inbox row is unavailable");
      return item.threadId;
    },
    [dateGroups, items, searchQuery],
  );
  const virtualizer = useVirtualizer({
    count: virtualized ? items.length : 0,
    getScrollElement: () => listRef.current,
    getItemKey: getVirtualItemKey,
    estimateSize: (index) =>
      MAIL_LIST_ROW_HEIGHT +
      (searchQuery.trim() && items[index]?.attachmentMetadata?.length
        ? 32
        : 0) +
      (dateGroupForRow(index) ? MAIL_LIST_DATE_HEADER_HEIGHT : 0),
    // max(ceil((innerHeight - header) / THREAD_LIST_ITEM_HEIGHT), 10) and mounts that many - so the
    // list it draws has no extra rows beyond the visible window. Our overscan added ten, which made
    overscan: 0,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      const first = indexes[0];
      const last = indexes[indexes.length - 1];
      if (first === undefined || last === undefined) return indexes;
      const wanted = Math.min(range.count, first + originalMountedRowCount());
      for (let index = last + 1; index < wanted; index += 1)
        indexes.push(index);
      if (removedRows) {
        const leaving = (index: number) => {
          const item = items[index];
          return item !== undefined && removedRows.has(item.threadId);
        };
        let gap = indexes.filter(leaving).length;
        for (
          let index = Math.max(last + 1, wanted);
          gap > 0 && index < range.count;
          index += 1
        ) {
          if (leaving(index)) continue;
          indexes.push(index);
          gap -= 1;
        }
      }
      return indexes;
    },
    enabled: virtualized,
  });
  const rowsRef = useRef<HTMLDivElement>(null);
  useRowCollapse(
    removedRows,
    releaseRemovedRows,
    () => {
      const container = rowsRef.current;
      if (!container) return [];
      const groups = groupRows(liveItems);
      const liveIndex = new Map(
        liveItems.map((item, index) => [item.threadId, index]),
      );
      const nextGroup = (threadId: string) => {
        const index = liveIndex.get(threadId);
        return index === undefined ? undefined : dateGroupForRow(index, groups);
      };
      const labels = new Set(groups.values());
      if (!virtualized)
        return flowCollapseTargets(container, {
          headingLabels: labels,
          hasNextHeading: (threadId) =>
            !inline &&
            sortMode !== "priority" &&
            nextGroup(threadId) !== undefined,
        });
      virtualizer.getTotalSize();
      return virtualCollapseTargets(
        container,
        items.map(({ threadId }, index) => {
          const label = dateGroupForRow(index);
          return {
            id: threadId,
            size:
              virtualizer.measurementsCache[index]?.size ??
              MAIL_LIST_ROW_HEIGHT,
            hasHeading: label !== undefined,
            hasNextHeading: nextGroup(threadId) !== undefined,
            headingLeaves: label !== undefined && !labels.has(label),
          };
        }),
        MAIL_LIST_DATE_HEADER_HEIGHT,
      );
    },
    (targets) => {
      if (!virtualized) return;
      const liveIndex = new Map(
        liveItems.map((item, index) => [item.threadId, index]),
      );
      for (const { id, heading, nextHeading, move } of targets) {
        const index = liveIndex.get(id);
        const element = move[0];
        if (heading === nextHeading || index === undefined) continue;
        if (element?.isConnected)
          virtualizer.resizeItem(index, element.offsetHeight);
      }
    },
  );
  const unvirtualizedItems =
    sortMode === "priority"
      ? []
      : listHeight === null
        ? items.slice(0, 40)
        : items;
  const visibleRows = virtualized
    ? virtualizer.getVirtualItems().map((row) => ({
        item: items[row.index]!,
        index: row.index,
        virtualRow: row,
      }))
    : unvirtualizedItems.map((item, index) => ({
        item,
        index,
        virtualRow: null,
      }));
  const priorityRows = useMemo(() => {
    const groups: Record<
      NonNullable<InboxThreadItem["priority"]> | "unsorted",
      PriorityRow[]
    > = {
      high: [],
      medium: [],
      low: [],
      noise: [],
      unsorted: [],
    };
    if (sortMode === "priority") {
      items.forEach((item, index) =>
        groups[item.priority ?? "unsorted"].push({ item, index }),
      );
    }
    return groups;
  }, [items, sortMode]);
  const prioritySection = (priority: "high" | "medium" | "low" | "noise") => {
    const config = {
      high: [
        highPriorityCount,
        highPriorityCollapsed,
        onToggleHighPriority,
        onArchiveHighPriority,
      ],
      medium: [
        mediumPriorityCount,
        mediumPriorityCollapsed,
        onToggleMediumPriority,
        onArchiveMediumPriority,
      ],
      low: [
        lowPriorityCount,
        lowPriorityCollapsed,
        onToggleLowPriority,
        onArchiveLowPriority,
      ],
      noise: [
        noisePriorityCount,
        noisePriorityCollapsed,
        onToggleNoisePriority,
        onArchiveNoisePriority,
      ],
    } as const;
    const [count, collapsed, onToggle, onArchive] = config[priority];
    if (!count) return null;
    return (
      <MailInboxSectionHeader
        priority={priority}
        label={t(`mail.priority.${priority}`)}
        count={count}
        collapsed={collapsed}
        onToggle={onToggle}
        onArchive={onArchive}
      />
    );
  };
  const customRows =
    customView && customView.mode !== "highlight"
      ? new Map(items.map((item, index) => [item.threadId, { item, index }]))
      : null;
  const selectionRevealRef = useRef<{
    scope: string;
    threadId: string | null;
    revealed: boolean;
  } | null>(null);
  useEffect(() => {
    let request = selectionRevealRef.current;
    if (
      !request ||
      request.scope !== listScope ||
      request.threadId !== selectedThreadId
    ) {
      request = {
        scope: listScope,
        threadId: selectedThreadId,
        revealed: false,
      };
      selectionRevealRef.current = request;
    }
    // A refreshed page must not pull a reader back to the selected row.
    // Keep an unresolved selection pending until its row has arrived.
    if (!virtualized || !selectedThreadId || request.revealed) return;
    const index = items.findIndex((item) => item.threadId === selectedThreadId);
    if (index < 0) return;
    request.revealed = true;
    virtualizer.scrollToIndex(index, { align: "auto" });
  }, [items, selectedThreadId, listScope, virtualized, virtualizer]);
  const anySelection = Boolean(
    selectedForActionIds?.size || selectedForActionId,
  );
  const latestRow = useRef({
    onRowFocus,
    onToggleSelect,
    onOpen,
    onLabelClick,
    onAutoLabelClick,
    onSetSampleTriage,
    onRequestSelectionReminder,
    onOpenSelectionCommand,
    onOpenCommand,
    requestSelectionHint,
    triggerPrefetch,
    search: location.search,
  });
  latestRow.current = {
    onRowFocus,
    onToggleSelect,
    onOpen,
    onLabelClick,
    onAutoLabelClick,
    onSetSampleTriage,
    onRequestSelectionReminder,
    onOpenSelectionCommand,
    onOpenCommand,
    requestSelectionHint,
    triggerPrefetch,
    search: location.search,
  };
  const hoverSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelHoverSync = useCallback(() => {
    if (hoverSyncTimer.current !== null) clearTimeout(hoverSyncTimer.current);
    hoverSyncTimer.current = null;
  }, []);
  useEffect(() => cancelHoverSync, [cancelHoverSync]);
  const rowHandlers = useMemo(
    () => ({
      getSearch: () => latestRow.current.search,
      triggerPrefetch: (threadId: string, item: InboxThreadItem) =>
        latestRow.current.triggerPrefetch(threadId, item),
      onRowFocus: (item: InboxThreadItem) => {
        cancelHoverSync();
        latestRow.current.onRowFocus(item);
      },
      onHoverRowFocus: (item: InboxThreadItem) => {
        cancelHoverSync();
        hoverSyncTimer.current = setTimeout(() => {
          hoverSyncTimer.current = null;
          const focused = document.activeElement?.closest(".mail-row-shell");
          if (focused?.getAttribute("data-mail-thread-id") === item.threadId)
            latestRow.current.onRowFocus(item);
        }, HOVER_SELECTION_SETTLE_MS);
      },
      requestSelectionHint: (kind: "select" | "deselect") =>
        latestRow.current.requestSelectionHint(kind),
      onToggleSelect: (...args: Parameters<InboxListProps["onToggleSelect"]>) =>
        latestRow.current.onToggleSelect(...args),
      onOpen: (item: InboxThreadItem) => {
        latestRow.current.onOpen(item);
        window.setTimeout(() => {
          latestRow.current.triggerPrefetch(item.threadId, item);
        }, 0);
        void callAction("record-priority-feedback", {
          threadId: item.threadId,
          signal: "opened",
        });
      },
      onLabelClick: (item: InboxThreadItem) =>
        latestRow.current.onLabelClick?.(item),
      onAutoLabelClick: (
        ...args: Parameters<NonNullable<InboxListProps["onAutoLabelClick"]>>
      ) => latestRow.current.onAutoLabelClick?.(...args),
      onSetSampleTriage: (
        ...args: Parameters<InboxListProps["onSetSampleTriage"]>
      ) => latestRow.current.onSetSampleTriage(...args),
      requestReminder: (item: InboxThreadItem) =>
        latestRow.current.onRequestSelectionReminder?.([item]),
      openCommand: (item: InboxThreadItem) => {
        const { onOpenSelectionCommand, onOpenCommand } = latestRow.current;
        if (onOpenSelectionCommand) onOpenSelectionCommand();
        else onOpenCommand(item);
      },
      recordPriorityFeedback: (
        item: InboxThreadItem,
        signal: "higher" | "lower",
        note?: string,
      ) => {
        void callAction("record-priority-feedback", {
          threadId: item.threadId,
          signal,
          ...(note?.trim() ? { note: note.trim() } : {}),
        });
      },
    }),
    [cancelHoverSync],
  );
  const canPrefetch = Boolean(onPrefetchThread);
  const canRequestReminder = Boolean(onRequestSelectionReminder);
  const rowShared = useMemo<InboxRowShared>(
    () => ({
      ...rowHandlers,
      sortMode,
      t,
      locale,
      titleCaseDates,
      primaryTimeZone,
      searchQuery,
      selectedAccount,
      labelCatalog,
      folderTitle,
      activeSplitId,
      activeSplitLabelIds,
      reminderUnreadLabelIds,
      highlightTerms,
      askAiOpen: Boolean(askAiOpen),
      touchOnlyInput,
      phoneViewport,
      isSpamView,
      canEditSample: Boolean(canEditSample),
      canPrefetch,
      canRequestReminder,
      rowRefs,
      focusRow,
    }),
    [
      rowHandlers,
      sortMode,
      t,
      locale,
      titleCaseDates,
      primaryTimeZone,
      searchQuery,
      selectedAccount,
      labelCatalog,
      folderTitle,
      activeSplitId,
      activeSplitLabelIds,
      reminderUnreadLabelIds,
      highlightTerms,
      askAiOpen,
      touchOnlyInput,
      phoneViewport,
      isSpamView,
      canEditSample,
      canPrefetch,
      canRequestReminder,
      rowRefs,
      focusRow,
    ],
  );
  const renderRow = (item: InboxThreadItem, index: number) => (
    <InboxRow
      key={item.id}
      point={pointState(customView?.pointIds, item.threadId)}
      item={item}
      index={index}
      dateGroupLabel={
        (inline && customView) || sortMode === "priority"
          ? undefined
          : dateGroupForRow(index)
      }
      selected={
        item.threadId === selectedThreadId &&
        (index !== 0 || !pendingSentRowHighlighted)
      }
      selectedForAction={
        selectedForActionIds?.has(item.threadId) ??
        item.threadId === selectedForActionId
      }
      anySelection={anySelection}
      pendingStatus={rowPendingStatus?.get(item.threadId)}
      failedReminder={failedReminderThreads?.has(item.threadId) ?? false}
      offlineSend={offlineSendThreads?.has(item.threadId) ?? false}
      shared={rowShared}
    />
  );
  const renderPriorityRows = (rows: PriorityRow[]) => {
    const followsWindow = (rows[0]?.index ?? 0) >= PHONE_PRIORITY_WINDOW;
    if (
      phoneViewport &&
      (rows.length > PHONE_PRIORITY_WINDOW || followsWindow)
    ) {
      // Wait for the scroll container ref before subscribing to it.
      if (listHeight === null) return null;
      return (
        <PhonePriorityRows
          followsWindow={followsWindow}
          rows={rows}
          renderRow={renderRow}
          getList={getListContainer}
        />
      );
    }
    return rows.map(({ item, index }) => renderRow(item, index));
  };
  const renderUnscoredRows = () => {
    const rows = renderPriorityRows(priorityRows.unsorted);
    if (
      !phoneViewport ||
      !priorityRows.unsorted.length ||
      highPriorityCount ||
      mediumPriorityCount ||
      lowPriorityCount ||
      noisePriorityCount
    )
      return rows;
    // A partial refresh can temporarily omit every score. Reserve the heading
    // without exposing a stale count or a bulk action on unclassified rows.
    return (
      <>
        <div className="mail-priority-section" aria-hidden="true">
          <MailSkeleton width={56} height={12} />
        </div>
        {rows}
      </>
    );
  };
  const splitHref = (splitId: string) => {
    const params = new URLSearchParams(location.search);
    params.set("split", splitId);
    params.delete("selected");
    params.delete("thread");
    params.delete("folder");
    params.delete("filters");
    params.delete("cv");
    const search = params.toString();
    return {
      pathname: location.pathname,
      search: search ? `?${search}` : "",
      hash: location.hash,
    };
  };

  return (
    <div
      className="mail-inbox-list-shell relative flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => {
        if (
          event.key.toLowerCase() !== "h" ||
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          isMailEditableTarget(event.target) ||
          !hasSelection ||
          !canEditSample ||
          !onRequestSelectionReminder
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        onRequestSelectionReminder(selectedItems);
      }}
    >
      {!inline && !trimmedSearch ? (
        <style href="mail-desktop-light-inbox-rows" precedence="default">
          {desktopInboxRowStyles}
        </style>
      ) : null}
      {!inline ? (
        <MailInboxHeader
          headerRef={headerRef}
          lastHeaderControlRef={lastHeaderControlRef}
          folderTitle={folderTitle}
          listScrolled={listScrolled}
          t={t}
          onClearSelection={onClearSelection}
          onFocusList={() => {
            const list = listRef.current;
            const row =
              list?.querySelector<HTMLElement>(
                '.mail-row-shell[data-row-focused="true"], .mail-row-shell[data-highlighted="true"]',
              ) ?? list?.querySelector<HTMLElement>(".mail-row-shell");
            if (!row) return false;
            row.focus();
            return true;
          }}
          navigationLabel={navigationLabel}
          onOpenNavigation={onOpenNavigation}
          selectionControl={
            hasSelection ? (
              <MailInboxSelectAll
                t={t}
                allSelected={allSelected}
                onToggle={() => {
                  if (allSelected) onClearSelection?.();
                  else if (onSelectAll) onSelectAll();
                  else
                    items
                      .filter((item) => !selectedItemIdSet.has(item.threadId))
                      .forEach((item) => onToggleSelect(item));
                }}
              />
            ) : undefined
          }
          splits={splits}
          allCount={allCount}
          customViewChip={customView ? listHint : undefined}
          countsUnavailable={Boolean(error) || splitCountsWithheld}
          activeSplitId={activeSplitId}
          activeFilterLabels={listFilterActive ? activeFilterLabels : undefined}
          onClearFilters={onClearFilters}
          splitCountsIncomplete={splitCountsIncomplete}
          splitHref={splitHref}
          onSplitChange={onSplitChange}
          toolbar={
            hasSelection ? (
              <MailInboxSelectionToolbar
                t={t}
                allDone={allSelectedDone}
                allSnoozed={allSelectedSnoozed}
                isSpamView={isSpamView}
                canEdit={canEditSample}
                onArchive={onArchiveSelection}
                allUnread={selectedItems.every((item) => item.isUnread)}
                allStarred={selectedItems.every((item) => item.isStarred)}
                onToggleRead={onToggleReadSelection}
                onStar={onStarSelection}
                onReminder={
                  onRequestSelectionReminder
                    ? () => onRequestSelectionReminder(selectedItems)
                    : undefined
                }
                onCommand={
                  onOpenSelectionCommand ??
                  (() => {
                    const item = selectedItems.at(0);
                    if (item) onOpenCommand(item);
                  })
                }
              />
            ) : (
              toolbar
            )
          }
          setSplitSettingsOpen={(open: SetStateAction<boolean>) => {
            setSplitSettingsOpensLibrary(false);
            setSplitSettingsOpen(open);
          }}
          onAddSplit={() => {
            setSplitSettingsOpensLibrary(true);
            setSplitSettingsOpen(true);
          }}
          showAddSplit={
            !folderTitle && (isHouse || (!demoAccount && canOfferFirstSplit))
          }
          demoAccount={demoAccount}
        />
      ) : null}

      <MailSplitSettingsDialog
        closeLabel={t("mail.accounts.close")}
        open={splitSettingsOpen}
        onOpenChange={(open) => {
          if (!open && splitSettingsSaving) return;
          if (!open && splitSettingsDirty) {
            setDiscardSplitSettingsOpen(true);
            return;
          }
          setSplitSettingsOpen(open);
        }}
        title={t("mail.workspace.paletteSplitInboxSettings")}
      >
        <MailSplitSettingsIntentContext.Provider
          value={{
            openLibrary: splitSettingsOpensLibrary,
            onSaveComplete: () => setSplitSettingsOpen(false),
          }}
        >
          {splitSettingsContent}
        </MailSplitSettingsIntentContext.Provider>
      </MailSplitSettingsDialog>

      <MailConfirmDialog
        cancelLabel={t("mail.workspace.splitEditor.cancel")}
        confirmLabel={t("mail.workspace.splitEditor.discard")}
        description={t("mail.workspace.splitEditor.discardChangesText")}
        onConfirm={() => {
          setDiscardSplitSettingsOpen(false);
          setSplitSettingsOpen(false);
        }}
        onOpenChange={setDiscardSplitSettingsOpen}
        open={discardSplitSettingsOpen}
        title={t("mail.workspace.splitEditor.discardChangesTitle")}
      />

      <MailInboxProgressDialog
        open={inboxZeroAchievementsOpen}
        onOpenChange={setInboxZeroAchievementsOpen}
        progress={inboxProgress}
        t={t}
        locale={locale}
      />

      {!inline &&
      !isLoading &&
      !error &&
      !accountSelectionRequired &&
      !needsReauth ? (
        <div className="shrink-0">
          {accountChoices
            ?.filter((account) => account.status === "needs_reauth")
            .map((account) => (
              <p
                key={account.email}
                className="border-b border-border/50 px-5 py-2 text-[11px] text-muted-foreground"
              >
                {t("mail.inbox.connectionNeedsAttention", {
                  account: account.email,
                })}
              </p>
            ))}
        </div>
      ) : null}
      {customView && !inline ? null : listHint}

      <div
        ref={listRef}
        aria-live="polite"
        aria-busy={
          isSentView && listFirstPageLoading && hasPendingSentRows
            ? "true"
            : undefined
        }
        className="mail-density-list min-h-0 flex-1 overflow-auto"
        data-search-results={trimmedSearch ? "" : undefined}
        data-mail-sent-list={isSentView && !customView ? "" : undefined}
        data-inbox-density={inboxDensity}
        data-mail-list-has-more={hasMore ? "true" : "false"}
        onKeyDown={(event) => {
          if (
            sortMode === "priority" &&
            event.shiftKey &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !isMailEditableTarget(event.target) &&
            (event.key === "ArrowUp" || event.key === "ArrowDown")
          ) {
            const focusedRow = (
              event.target as HTMLElement
            ).closest<HTMLElement>(".mail-row-shell[data-mail-thread-id]");
            const item = items.find(
              (candidate) =>
                candidate.threadId === focusedRow?.dataset.mailThreadId,
            );
            if (item) {
              event.preventDefault();
              event.stopPropagation();
              rowHandlers.recordPriorityFeedback(
                item,
                event.key === "ArrowUp" ? "higher" : "lower",
              );
              return;
            }
          }
          if (
            event.key !== "ArrowUp" ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            searchQuery.trim() ||
            !(event.target instanceof HTMLElement) ||
            event.target.closest<HTMLElement>(
              ".mail-row-shell[data-mail-thread-id]",
            )?.dataset.mailThreadId !== items[0]?.threadId
          )
            return;
          const control = lastHeaderControlRef.current;
          const fallback =
            headerRef.current?.querySelector<HTMLElement>(
              '[data-split-active="true"]',
            ) ??
            headerRef.current?.querySelector<HTMLElement>(
              "[data-split-nav-button]",
            );
          const target = control?.isConnected ? control : fallback;
          if (!target) return;
          event.preventDefault();
          event.stopPropagation();
          target.focus();
        }}
        onScroll={(event) => {
          setListScrolled(event.currentTarget.scrollTop > 0);
          handleListScroll(event);
        }}
      >
        <div
          aria-hidden="true"
          className="mail-pull-menu"
          data-armed={pullState.armed ? "true" : "false"}
          data-state={
            pullState.pull > 0
              ? "pulling"
              : pullRefreshing
                ? "refreshing"
                : "idle"
          }
          data-testid="mail-pull-menu"
        >
          <div className="mail-pull-menu-window">
            <div className="mail-pull-menu-bar">
              <span
                className="mail-pull-menu-slot"
                data-active={pullState.pull > 0 ? "true" : "false"}
                data-pull-slot="refresh"
                data-refreshing={pullRefreshing ? "true" : "false"}
              >
                <span className="mail-pull-ticks" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, index) => (
                    <i
                      key={index}
                      style={{ "--tick": index } as CSSProperties}
                    />
                  ))}
                </span>
                {t("mail.inbox.pullRefresh")}
              </span>
            </div>
          </div>
        </div>
        {saved && (
          <div
            className="mail-row-shell ThreadListItem"
            data-standalone-draft="true"
            role="listitem"
          >
            <button
              type="button"
              className="mail-row-hit"
              data-mail-draft-id={saved.draft.draftId}
              onClick={saved.open}
            >
              <span className="mail-row-sender-group">
                {savedRecipient && (
                  <InboxSenderNames compactDraft model={savedRecipient} />
                )}
              </span>
              <span className="mail-row-content">
                <span className="mail-row-subject" data-user-content="">
                  {saved.draft.subject || t("mail.inbox.noSubject")}
                </span>
                <span className="mail-row-preview" data-user-content="">
                  {saved.draft.snippet}
                </span>
              </span>
              <span className="mail-row-metadata">
                {saved.draft.date && (
                  <time className="mail-row-time" dateTime={saved.draft.date}>
                    {formatInboxDate(
                      saved.draft.date,
                      locale,
                      "upper",
                      primaryTimeZone,
                    )}
                  </time>
                )}
              </span>
            </button>
          </div>
        )}
        {/* A pending self-send reserves a row above a new date section.
 Keep today's conversations in place until the message arrives. */}
        {pendingInboxDelivery &&
        (sortMode === "priority" || !items.length || dateGroupForRow(0)) ? (
          <div aria-hidden="true" style={{ height: MAIL_LIST_ROW_HEIGHT }} />
        ) : null}
        {pendingSentRows?.map((row, index) => (
          <div
            key={row.id}
            className="mail-row-shell ThreadListItem"
            data-highlighted={
              index === 0 && pendingSentRowHighlighted ? "true" : undefined
            }
            role="listitem"
            data-mail-send-pending={
              row.providerThreadId || row.providerMessageId ? undefined : ""
            }
            data-mail-sent-thread-id={row.providerThreadId}
          >
            <div className="mail-row-hit cursor-default">
              <span className="mail-row-sender-group">
                <span className="mail-row-sender truncate" data-user-content="">
                  {row.recipients.toLowerCase() ===
                  selectedAccount?.toLowerCase()
                    ? t("mail.inbox.senderMe")
                    : row.recipients}
                </span>
              </span>
              <span className="mail-row-content">
                <span className="mail-row-subject" data-user-content="">
                  {row.subject || t("mail.inbox.noSubject")}
                </span>
                {row.snippet && (
                  <>
                    <span
                      aria-hidden="true"
                      className="mail-row-layout-gap mail-row-preview-gap"
                    />
                    <InboxPreview
                      text={cleanInboxPreview(row.snippet, false)}
                      subject={row.subject || t("mail.inbox.noSubject")}
                      keepCompoundWords={!isHouse}
                      labelNames={[]}
                      renderText={(value) => value}
                    />
                  </>
                )}
              </span>
              {!row.providerThreadId && !row.providerMessageId && (
                <span
                  className="mail-row-metadata mail-row-send-status"
                  role="status"
                >
                  <IconClock aria-hidden="true" size={14} />
                  <span className="sr-only">
                    {t("mail.compose.sendingMessage")}
                  </span>
                </span>
              )}
            </div>
          </div>
        ))}
        {listSyncState &&
        listSyncState !== "syncing" &&
        !(
          (listSyncState === "error" || listSyncState === "backoff") &&
          fullPaneErrorVisible
        ) &&
        !pauseWithCachedRows &&
        !notConnected &&
        !needsReauth &&
        !accountSelectionRequired ? (
          <div
            role={
              listSyncState === "error" ||
              listSyncState === "backoff" ||
              listSyncState === "stalled"
                ? "alert"
                : "status"
            }
            data-mail-list-sync-state={listSyncState}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
          >
            <p className="text-muted-foreground">
              {listSyncState === "catchingUp" && catchUp
                ? catchUp.threadsRemaining > 0
                  ? t("mail.inbox.catchingUpThreads", {
                      count: catchUp.threadsRemaining,
                    })
                  : t("mail.inbox.catchingUpPages", {
                      pages: catchUp.pagesProcessed,
                      lag: catchUp.lagIds ?? 0,
                    })
                : listSyncState === "stalled" && catchUp
                  ? t(
                      catchUp.stalledReason === "connection_unavailable"
                        ? "mail.inbox.stalledConnection"
                        : "mail.inbox.stalledNoProgress",
                    )
                  : t(syncLabels[listSyncState])}
            </p>{" "}
            {errorRetryAllowed &&
            listSyncState !== "catchingUp" &&
            listSyncState !== "partial" ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={
                  loadMoreError && !error && onLoadMore ? onLoadMore : onRetry
                }
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {failedWrites > 0 &&
        !notConnected &&
        !needsReauth &&
        !accountSelectionRequired ? (
          <div
            role="alert"
            data-mail-list-failed-writes={failedWrites}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
          >
            {failedWriteGroups.length > 0 ? (
              <div className="flex flex-col gap-0.5 text-muted-foreground">
                {failedWriteGroups.map((group) => (
                  <p key={group.kind} data-mail-failed-write-kind={group.kind}>
                    {group.uncertain
                      ? t("mail.inbox.failedSendUncertain", {
                          count: group.count,
                          age: failedWriteAge(group.oldestAt, t),
                        })
                      : t("mail.inbox.failedWriteGroup", {
                          count: group.count,
                          kind: t(
                            /* i18n-key-ignore */
                            "mail.inbox.writeKind." /* i18n-key-ignore */ +
                              group.kind,
                          ),
                          age: failedWriteAge(group.oldestAt, t),
                        })}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">
                {t("mail.inbox.failedWrites", { count: failedWrites })}
              </p>
            )}
            {onRetryFailedWrites &&
            (failedWriteGroups.length === 0 ||
              failedWriteGroups.some((group) => !group.uncertain)) ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRetryFailedWrites}
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            ) : null}
            {onDismissFailedWrites ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onDismissFailedWrites}
              >
                {t("mail.inbox.dismissFailedWrites")}
              </Button>
            ) : null}
          </div>
        ) : null}
        {aiSplitStatus?.active &&
        !notConnected &&
        !needsReauth &&
        !accountSelectionRequired ? (
          aiSplitStatus.initialLoading ? (
            <div
              role="status"
              data-mail-ai-split-progress="initial"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px] text-muted-foreground"
            >
              <p>{t("mail.inbox.aiFilterChecking")}</p>
            </div>
          ) : aiSplitStatus.streaming ? (
            <div
              role="status"
              data-mail-ai-split-progress="streaming"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px] text-muted-foreground"
            >
              <p>
                {t("mail.inbox.aiFilterProgress", {
                  evaluated: aiSplitStatus.evaluatedCount,
                  total: aiSplitStatus.totalCandidates,
                })}
              </p>
            </div>
          ) : aiSplitStatus.aiStatus === "not_configured" ? (
            <div
              role="status"
              data-mail-ai-split-status="not_configured"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px] text-muted-foreground"
            >
              <p>{t("mail.inbox.aiFilterNotConfigured")}</p>
            </div>
          ) : aiSplitStatus.aiStatus === "failed" ? (
            <div
              role="alert"
              data-mail-ai-split-status="failed"
              data-mail-ai-split-reason={aiSplitStatus.errorReason ?? undefined}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            >
              <p className="text-muted-foreground">
                {t("mail.inbox.aiFilterFailed")}
              </p>
              {aiSplitStatus.onRetry ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={aiSplitStatus.onRetry}
                  className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {t("mail.inbox.tryAgain")}
                </Button>
              ) : null}
            </div>
          ) : null
        ) : null}
        {!settledEmptyAfterLoad &&
        !notConnected &&
        !needsReauth &&
        !accountSelectionRequired &&
        listSyncState !== "error" &&
        items.length === 0 &&
        !pendingSentRows?.length &&
        (isLoading || (listSyncState === "syncing" && !isLoadingMore)) ? (
          <div
            role="status"
            aria-label={t("mail.status.loadingConversations")}
            aria-busy="true"
            data-mail-list-skeleton
          >
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center gap-4 border-b border-border/50 px-5 py-4"
              >
                <MailSkeleton width="20%" height={12} />
                <MailSkeleton width="50%" height={12} />
                <MailSkeleton width="10%" height={12} />
              </div>
            ))}
          </div>
        ) : null}

        {!isLoading && pauseWithCachedRows ? (
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            role="status"
            data-mail-list-sync-state="paused"
            data-inbox-pause-banner
          >
            <p className="text-foreground">
              {t("mail.inbox.providerPausedTitle")}
            </p>
            <p className="text-muted-foreground">
              {t(
                pauseCause === "deployment"
                  ? "mail.inbox.providerPausedBodyDeployment"
                  : "mail.inbox.providerPausedBody",
              )}
            </p>
            {errorRetryAllowed ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRetry}
                className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && staleSince !== undefined ? (
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-5 py-2 text-[12px]"
            data-inbox-stale-banner
          >
            <p className="text-foreground">{t("mail.inbox.staleTitle")}</p>
            {staleSince ? (
              <p className="text-muted-foreground">
                {t("mail.inbox.staleBody", {
                  since: formatDateInLocale(staleSince),
                })}
              </p>
            ) : null}
          </div>
        ) : null}

        {fullPaneErrorVisible ? (
          <div
            role="alert"
            className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center"
          >
            <p className="text-[13px] text-foreground">
              {accessPolicyBlocked
                ? t("mail.inbox.accessPolicyBlockedTitle")
                : needsReauth
                  ? t("mail.inbox.needsReconnect")
                  : errorDetail === "gmail_paused"
                    ? t("mail.inbox.providerPausedTitle")
                    : listSyncState === "backoff"
                      ? t(syncLabels.backoff)
                      : searchQuery.trim()
                        ? t("mail.inbox.searchLoadError")
                        : t("mail.inbox.loadError")}
            </p>
            {accessPolicyBlocked ? (
              <p className="text-[12px] text-muted-foreground">
                {t("mail.inbox.accessPolicyBlockedBody")}
              </p>
            ) : !needsReauth && errorDetail === "gmail_paused" ? (
              <p className="text-[12px] text-muted-foreground">
                {t(
                  pauseCause === "deployment"
                    ? "mail.inbox.providerPausedBodyDeployment"
                    : "mail.inbox.providerPausedBody",
                )}
              </p>
            ) : !needsReauth && errorDetail ? (
              <p
                className="max-w-full break-words text-[11px] text-muted-foreground"
                data-inbox-error-detail
              >
                {errorDetail}
              </p>
            ) : null}
            {!accessPolicyBlocked && needsReauth && selectedAccount ? (
              <p className="text-[12px] text-muted-foreground">
                {t("mail.inbox.connectionNeedsAttention", {
                  account: selectedAccount,
                })}
              </p>
            ) : null}
            {!accessPolicyBlocked && errorRetryAllowed ? " " : null}
            {accessPolicyBlocked || !errorRetryAllowed ? null : needsReauth ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!onReconnect}
                onClick={onReconnect}
                className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring max-md:min-h-11"
              >
                {t("mail.inbox.reconnectGmail")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRetry}
                className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {t("mail.inbox.tryAgain")}
              </Button>
            )}
          </div>
        ) : null}

        {!isLoading && !error && accountSelectionRequired ? (
          <div className="flex min-h-0 flex-1 items-center justify-center px-5 py-8">
            <section
              aria-labelledby="mail-account-picker-title"
              className="w-full max-w-[320px]"
            >
              <h2
                id="mail-account-picker-title"
                className="mb-4 text-[13px] font-medium text-foreground"
              >
                {t("mail.inbox.chooseGmailAccount")}
              </h2>
              {accountChoices && accountChoices.length > 0 ? (
                <label className="block text-[11px] text-muted-foreground">
                  {t("mail.inbox.account")}
                  <select
                    aria-label={t("mail.inbox.chooseGmailAccount")}
                    value={selectedAccount ?? ""}
                    onChange={(event) => onAccountChange?.(event.target.value)}
                    className="mt-2 h-9 w-full rounded-md border border-border bg-background px-2 text-[12px] text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="" disabled>
                      {t("mail.inbox.selectAccount")}
                    </option>
                    {accountChoices.map((account) => (
                      <option key={account.email} value={account.email}>
                        {account.status === "needs_reauth"
                          ? `${account.email} (${t("mail.inbox.needsReconnect")})`
                          : account.email}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <p className="text-[12px] text-muted-foreground">
                    {t("mail.inbox.noGmailAccounts")}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onRetry}
                    className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {t("mail.inbox.tryAgain")}
                  </Button>
                </div>
              )}
            </section>
          </div>
        ) : null}

        {!isLoading && !error && needsReauth ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center">
            <p className="text-[13px] text-foreground">
              {t("mail.inbox.needsReconnect")}
            </p>
            <p className="text-[12px] text-muted-foreground">
              {t("mail.inbox.connectionNeedsAttention", {
                account: selectedAccount,
              })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReconnect}
              className="mail-inbox-reconnect-button h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.inbox.reconnectGmail")}
            </Button>
          </div>
        ) : null}

        {!isLoading && !error && connectionError ? (
          <div
            role="alert"
            className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center"
          >
            <p className="text-[13px] text-foreground">
              {t("mail.inbox.loadError")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRetryConnection ?? onRetry}
              className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          </div>
        ) : null}

        {!error && notConnected ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center">
            <p className="text-[13px] text-foreground">
              {t("mail.workspace.gmailNotConnected")}
            </p>
            {modsOn ? (
              <p className="max-w-xs text-[12px] text-muted-foreground">
                {t("mail.workspace.gmailSignInAccess")}
              </p>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onConnect}
              className="mail-inbox-connect-button h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {t("mail.workspace.connectGmail")}
            </Button>
          </div>
        ) : null}

        {!isLoading &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        offlineIncomplete &&
        searchQuery ? (
          <div className="mail-inbox-offline-status" role="status">
            {t("mail.inbox.partialSearchOffline")}
          </div>
        ) : null}

        {!isLoading && !error && !accessPolicyBlocked && unhydrated > 0 ? (
          <div
            className="mail-search-status flex items-center gap-2"
            role="status"
          >
            {t(
              hydrationRetryFailed
                ? "mail.inbox.searchHydrationRetryFailed"
                : "mail.inbox.searchUnhydrated",
              { count: unhydrated },
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={retryingHydration}
              onClick={onRetryHydration}
            >
              {t("experience.retry")}
            </Button>
          </div>
        ) : null}

        {!isLoading &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        onSaveSearchAsSplit &&
        trimmedSearch ? (
          <div className="mail-search-status flex items-center gap-2">
            {searchSplitStatus === "saved" ? (
              <span role="status">
                <IconCheck size={14} aria-hidden />{" "}
                {t("mail.inbox.splitCreated")}
              </span>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={saveSearchAsSplit}
                >
                  <IconLayoutColumns size={14} aria-hidden />
                  {t("mail.inbox.newSplitFromSearch", {
                    query:
                      trimmedSearch.length > 40
                        ? `${trimmedSearch.slice(0, 40)}…`
                        : trimmedSearch,
                  })}
                </Button>
                {searchSplitStatus === "failed" ? (
                  <span role="alert">{t("mail.inbox.splitCreateFailed")}</span>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {!isLoading &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        !offlineIncomplete &&
        unhydrated === 0 &&
        items.length === 0 &&
        searchQuery ? (
          <div className="mail-search-status" role="status">
            {t("mail.inbox.noMatches")}
          </div>
        ) : null}

        {!isLoading &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        !offlineIncomplete &&
        items.length === 0 &&
        !pendingSentRows?.length &&
        !searchQuery &&
        (undefinedSplit || folderTitle) ? (
          <div className="mail-list-status" role="status">
            {undefinedSplit ? (
              <>
                {t(
                  undefinedSplit === "enabled"
                    ? "mail.inbox.undefinedSplit"
                    : "mail.inbox.undefinedSplitAiDisabled",
                )}{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => setSplitSettingsOpen(true)}
                >
                  {t("mail.inbox.splitSettingsLink")}
                </button>{" "}
                {t("mail.inbox.configureSplit")}
              </>
            ) : (
              t(
                membershipIncomplete
                  ? "mail.inbox.folderOffline"
                  : "mail.status.noConversationsHere",
              )
            )}
          </div>
        ) : null}

        {aiSplitStatus?.active &&
        !aiSplitStatus.initialLoading &&
        !aiSplitStatus.streaming &&
        aiSplitStatus.aiStatus === "ok" &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        !offlineIncomplete &&
        items.length === 0 &&
        !searchQuery &&
        !undefinedSplit &&
        !folderTitle ? (
          <div
            className="flex h-60 flex-col items-center justify-center gap-1 px-5 text-center text-foreground"
            role="status"
            data-mail-ai-split-empty=""
          >
            <div
              role="img"
              aria-label="Inbox Zero"
              className="grid h-40 place-items-center text-muted-foreground"
            >
              <IconInbox aria-hidden="true" size={64} stroke={1.25} />
            </div>
            <p className="text-[13px]">{t("mail.inbox.aiFilterEmpty")}</p>
            {aiSplitStatus.totalCandidates > 0 ? (
              <p className="text-[12px] text-muted-foreground">
                {t("mail.inbox.aiFilterEmptyChecked", {
                  count: aiSplitStatus.totalCandidates,
                })}
              </p>
            ) : null}
          </div>
        ) : null}

        {!aiSplitStatus?.active &&
        !error &&
        !connectionError &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        !offlineIncomplete &&
        items.length === 0 &&
        !searchQuery &&
        !undefinedSplit &&
        !folderTitle &&
        !customView &&
        (settledEmptyAfterLoad ||
          (!isLoading && !hasMore && !readIsStaleOrPaused)) ? (
          showInboxZeroCelebration ||
          (settledEmptyAfterLoad && !listFilterActive) ? (
            <div className="grid h-full min-h-60 place-items-center bg-muted/30">
              <div
                aria-hidden="true"
                className="relative grid size-36 place-items-center rounded-full border border-border bg-background text-muted-foreground"
                data-mail-inbox-zero-art=""
              >
                <IconInbox size={62} stroke={1.25} />
                <span className="absolute bottom-6 right-5 grid size-8 place-items-center rounded-full border border-border bg-background text-foreground">
                  <IconCheck size={18} stroke={2} />
                </span>
              </div>
              <p className="sr-only">{t("mail.inbox.noConversations")}</p>
            </div>
          ) : (
            <div className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center">
              <p className="text-[13px] text-foreground">
                {membershipIncomplete ? null : t("mail.inbox.noConversations")}
              </p>
              {listFilterActive && activeFilterLabels?.length ? (
                <p
                  className="text-[12px] text-muted-foreground"
                  data-mail-active-filter="true"
                >
                  {activeFilterLabels.join(", ")}
                </p>
              ) : null}
              {listFilterActive && onClearFilters ? (
                <button
                  type="button"
                  className="text-[12px] underline"
                  onClick={onClearFilters}
                >
                  {t("mail.workspace.clearFilter")}
                </button>
              ) : null}
            </div>
          )
        ) : null}

        {customView && customRows ? (
          <div
            ref={rowsRef}
            role="list"
            aria-label={customView.title}
            className="mail-custom-view-sections"
          >
            {customView.sections.map((section) => {
              const inboxItems = section.items.filter((item) =>
                item.labels.includes("INBOX"),
              );
              const viewId = customView.id;
              const remainingDrafts = customView.drafts.filter((draft) => {
                const id = draft.threadId;
                return (
                  id &&
                  draft.draftId !== customViewDraftId &&
                  customRows.has(id) &&
                  !replied.has(`${viewId}:${id}`) &&
                  !customView.repliedThreadIds.has(id)
                );
              });
              return (
                <Fragment key={section.id}>
                  <MailInboxSectionHeader
                    hideLabel={
                      customView.sections.length === 1 &&
                      section.label.trim() === customView.title?.trim()
                    }
                    label={section.label}
                    description={section.description}
                    count={section.items.length}
                    collapsed={section.collapsed}
                    onToggle={() => customView.toggleSection(section.id)}
                    onArchive={
                      inboxItems.length && onArchiveCustomSection
                        ? () => onArchiveCustomSection(inboxItems)
                        : undefined
                    }
                    extraActions={
                      <>
                        {customView.sections[0]?.id === section.id &&
                        viewId &&
                        remainingDrafts.length >= 2 ? (
                          <MailCustomViewBatchSend
                            key={viewId}
                            accountEmail={customView.accountEmail}
                            drafts={remainingDrafts}
                            onSent={(ids) =>
                              setReplied(
                                (current) =>
                                  new Set([
                                    ...current,
                                    ...ids.map((id) => `${viewId}:${id}`),
                                  ]),
                              )
                            }
                          />
                        ) : null}
                        {section.rule &&
                        customView.sections.filter(({ rule }) => rule).length >
                          1 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-6 gap-1 px-2 text-xs text-muted-foreground"
                            disabled={customView.savingSectionId !== undefined}
                            onClick={() => void customView.saveFilter(section)}
                          >
                            <IconPlus size={12} aria-hidden />
                            {t("mail.customView.saveFilter")}
                          </Button>
                        ) : null}
                      </>
                    }
                  />
                  {section.collapsed
                    ? null
                    : section.items.map((item) => {
                        const row = customRows.get(item.threadId);
                        const drafts = customView.drafts.filter(
                          (draft) => draft.threadId === item.threadId,
                        );
                        const draft =
                          drafts.length === 1 ? drafts[0] : undefined;
                        const replyKey = `${customView.id}:${item.threadId}`;

                        return row ? (
                          <Fragment key={item.threadId}>
                            {renderRow(row.item, row.index)}
                            {replied.has(replyKey) ||
                            customView.repliedThreadIds.has(item.threadId) ? (
                              <MailCustomViewReplied />
                            ) : draft && customView.id ? (
                              draft.draftId === customViewDraftId &&
                              customViewCompose ? (
                                <div className="mail-thread-reply-slot mx-4">
                                  {customViewCompose}
                                </div>
                              ) : (
                                <MailCustomViewDraft
                                  draft={draft}
                                  onOpen={() =>
                                    onOpenCustomViewDraft?.(
                                      draft.draftId,
                                      item.threadId,
                                    )
                                  }
                                />
                              )
                            ) : null}
                          </Fragment>
                        ) : null;
                      })}
                </Fragment>
              );
            })}
          </div>
        ) : (
          <>
            <div
              ref={rowsRef}
              aria-label={
                activeSplit
                  ? t("mail.inbox.splitConversations", {
                      split: activeSplit.name,
                    })
                  : t("mail.inbox.conversations")
              }
              role="list"
              style={
                virtualized
                  ? { height: virtualizer.getTotalSize(), position: "relative" }
                  : undefined
              }
            >
              {sortMode === "priority" &&
              (!error || pauseWithCachedRows) &&
              !accountSelectionRequired
                ? (["high", "medium", "low", "noise"] as const).map(
                    (priority) => {
                      const sectionItems = priorityRows[priority];
                      const collapsed =
                        priority === "high"
                          ? highPriorityCollapsed
                          : priority === "medium"
                            ? mediumPriorityCollapsed
                            : priority === "low"
                              ? lowPriorityCollapsed
                              : noisePriorityCollapsed;
                      const count =
                        priority === "high"
                          ? highPriorityCount
                          : priority === "medium"
                            ? mediumPriorityCount
                            : priority === "low"
                              ? lowPriorityCount
                              : noisePriorityCount;
                      if (!sectionItems.length && (!count || !collapsed))
                        return null;
                      return (
                        <section
                          key={priority}
                          className="mail-priority-list-section"
                          data-priority-section-wrapper={priority}
                        >
                          {prioritySection(priority)}
                          {!collapsed ? renderPriorityRows(sectionItems) : null}
                        </section>
                      );
                    },
                  )
                : null}
              {sortMode === "priority" &&
              (!error || pauseWithCachedRows) &&
              !accountSelectionRequired
                ? renderUnscoredRows()
                : sortMode !== "priority" &&
                    (!error || pauseWithCachedRows) &&
                    !accountSelectionRequired &&
                    visibleRows.length > 0
                  ? visibleRows.map(({ item, index, virtualRow }) => {
                      const row = renderRow(item, index);
                      return virtualRow ? (
                        <div
                          key={item.id}
                          ref={virtualizer.measureElement}
                          data-index={index}
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            transform: `translateY(${virtualRow.start}px)`,
                          }}
                        >
                          {row}
                        </div>
                      ) : (
                        <Fragment key={item.id}>{row}</Fragment>
                      );
                    })
                  : null}
            </div>
          </>
        )}
        {!isLoading &&
        !error &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        offlineIncomplete &&
        !searchQuery ? (
          <div className="mail-inbox-offline-status" role="status">
            {t(
              items.length
                ? "mail.inbox.earlierOffline"
                : "mail.inbox.folderOffline",
            )}
          </div>
        ) : null}
        {items.length === 0 &&
        hasMore &&
        onLoadMore &&
        !isLoading &&
        !error &&
        !loadMoreError &&
        listSyncState !== "error" &&
        !connectionError &&
        !accountSelectionRequired &&
        !notConnected &&
        !needsReauth &&
        !offlineIncomplete &&
        !undefinedSplit &&
        !settledEmptyAfterLoad ? (
          // An empty page that is not the end of the split (the store is still
          // filling it, or the automatic fill gave up) must never read as a
          // blank pane: it shows the load in progress, or a way to continue.
          <div
            className="flex h-40 flex-col items-center justify-center gap-2 px-5 text-center"
            role="status"
            data-mail-list-empty-has-more={isLoadingMore ? "loading" : "idle"}
          >
            {isLoadingMore ? (
              <MailListSpinner
                label={t("mail.status.loadingConversations")}
                getContainer={getListContainer}
              />
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onLoadMore}
              >
                {t("common.loadMore")}
              </Button>
            )}
          </div>
        ) : null}
        {canLoadMore && isLoadingMore && listScrolled && items.length > 0 ? (
          // The first-paint fill loads pages before the user has scrolled; the
          // rows are already on screen, so it stays quiet. A load the user asked
          // for (scrolled to the end) keeps its spinner.
          <MailListSpinner
            label={t("mail.status.loadingConversations")}
            getContainer={getListContainer}
          />
        ) : null}
        {items.length > 0 &&
        hasMore &&
        autoLoadExhausted &&
        onLoadMore &&
        !isLoadingMore ? (
          <div className="flex justify-center py-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onLoadMore}
            >
              {t("common.loadMore")}
            </Button>
          </div>
        ) : null}
        {hasMore &&
        loadMoreError &&
        onLoadMore &&
        !isLoading &&
        !isLoadingMore ? (
          <div className="flex justify-center py-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onLoadMore}
            >
              {t("mail.inbox.tryAgain")}
            </Button>
          </div>
        ) : null}
      </div>
      {showInboxZeroCelebration && popoutAndCelebrationLab ? (
        // The Inbox Zero Day copy, tooltip and gift show only when the account carries the
        // INBOX_ZERO_WEEK flag; Day is never derived from the calendar. No account flag feed exists
        // yet, so the celebration stays on the flag-off default until one does.
        <MailInboxZeroCelebration
          currentStreak={inboxProgress.inboxZeroStreakWeekCurrent}
          onOpen={() => setInboxZeroAchievementsOpen(true)}
        />
      ) : null}
      <MailInboxSelectionHint
        t={t}
        request={
          selectionHintEnabled && selectionHint?.scope === inboxAccount
            ? selectionHint
            : null
        }
        onDismiss={dismissSelectionHint}
      />
    </div>
  );
}
