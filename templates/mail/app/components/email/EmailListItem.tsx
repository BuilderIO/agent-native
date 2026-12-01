import { useT } from "@agent-native/core/client/i18n";
import { AI_IMPORTANT_LABEL } from "@shared/ai-priority";
import { mailLabelMatches } from "@shared/gmail-labels";
import { mailSettingsRoute } from "@shared/settings-navigation";
import type { EmailMessage } from "@shared/types";
import {
  IconArchive,
  IconStarFilled,
  IconCheck,
  IconClock,
  IconMail,
  IconMailOpened,
  IconTrash,
  IconSquare,
  IconSquareCheck,
  IconSend,
  IconX,
  IconAlertCircle,
  IconSparkles,
  IconThumbDown,
  IconThumbUp,
} from "@tabler/icons-react";
import {
  memo,
  useEffect,
  useRef,
  useState,
  useCallback,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router";

import {
  ActionTooltip,
  MAIL_ACTION_KEYS,
} from "@/components/email/ActionTooltip";
import { ImportanceFeedbackMenu } from "@/components/email/ImportanceFeedbackMenu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAccountFilter } from "@/hooks/use-account-filter";
import { getLabelStyle } from "@/lib/label-colors";
import { mailLabelDisplayName } from "@/lib/label-display";
import { THREAD_PREFETCH_INTENT_MS } from "@/lib/thread-cache";
import type { ThreadSummary } from "@/lib/threads";
import { cn, formatEmailDate } from "@/lib/utils";

const INTERACTIVE_ROW_CONTROL_SELECTOR =
  'button, a, input, [role="checkbox"], [data-row-action]';

interface EmailListItemProps {
  email: EmailMessage;
  importanceScore?: number;
  labelNames?: ReadonlyMap<string, string>;
  thread?: ThreadSummary;
  isSelected: boolean;
  isFocused: boolean;
  isMultiSelected?: boolean;
  canArchive?: boolean;
  canSnooze?: boolean;
  canTrash?: boolean;
  scheduledJobId?: string | null;
  onSelect: (thread: ThreadSummary) => void;
  onToggleMultiSelect: (e: React.SyntheticEvent, thread: ThreadSummary) => void;
  onStar: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onToggleRead?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onArchive?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onSnooze?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onTrash?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onImportanceFeedback?: (decision: "important" | "not-important") => void;
  onSendNow?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onCancelSchedule?: (e: React.MouseEvent, thread: ThreadSummary) => void;
  onConfirmUncertainScheduled?: (
    e: React.MouseEvent,
    thread: ThreadSummary,
  ) => void;
  onRetryUncertainScheduled?: (
    e: React.MouseEvent,
    thread: ThreadSummary,
  ) => void;
  onPrefetch?: (thread: ThreadSummary) => void;
  onFocusRow?: (thread: ThreadSummary) => void;
  onSwipeArchive?: (thread: ThreadSummary) => void;
  onSwipeSnooze?: (thread: ThreadSummary) => void;
  highlight?: string;
  layout?: "row" | "rich";
}

function renderWithHighlight(text: string, term?: string) {
  if (!term) return text;
  const needle = term.trim();
  if (!needle) return text;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="rounded-sm bg-amber-400/40 text-foreground px-0.5"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

const SWIPE_SLOP = 10;
const SWIPE_COMMIT_THRESHOLD = 80;
const SWIPE_ICON_SNAP = 56;
const SWIPE_COMMIT_VELOCITY = 0.11;

function formatParticipants(participants: string[], maxWidth = 3): string {
  if (participants.length <= 1) return participants[0] || "";
  const firstNames = participants.map((p) => p.split(" ")[0]);
  if (firstNames.length <= maxWidth) return firstNames.join(", ");
  return `${firstNames[0]} .. ${firstNames.slice(-(maxWidth - 1)).join(", ")}`;
}

const accountDotColors = [
  "bg-blue-400",
  "bg-emerald-400",
  "bg-amber-400",
  "bg-rose-400",
  "bg-sky-400",
  "bg-cyan-400",
  "bg-orange-400",
  "bg-pink-400",
];

function getAccountColor(
  email: string,
  allAccounts: Array<{ email: string }>,
): string {
  const idx = allAccounts.findIndex((a) => a.email === email);
  return accountDotColors[(idx >= 0 ? idx : 0) % accountDotColors.length];
}

export const EmailListItem = memo(function EmailListItem({
  email,
  importanceScore,
  labelNames,
  thread,
  isSelected,
  isFocused,
  isMultiSelected,
  canArchive,
  canSnooze,
  canTrash,
  scheduledJobId,
  onSelect,
  onToggleMultiSelect,
  onStar,
  onToggleRead,
  onArchive,
  onSnooze,
  onTrash,
  onImportanceFeedback,
  onSendNow,
  onCancelSchedule,
  onConfirmUncertainScheduled,
  onRetryUncertainScheduled,
  onPrefetch,
  onFocusRow,
  onSwipeArchive,
  onSwipeSnooze,
  highlight,
  layout = "row",
}: EmailListItemProps) {
  const t = useT();
  const { allAccounts } = useAccountFilter();
  const isMultiAccount = allAccounts.length > 1;

  const showArchive = Boolean(onArchive && canArchive);
  const showSnooze = Boolean(onSnooze && canSnooze);
  const showTrash = Boolean(onTrash && canTrash);
  const scheduledJobStatus = email.scheduledJobStatus;
  const isUncertainScheduled =
    Boolean(scheduledJobId) && scheduledJobStatus === "uncertain";
  const isProcessingScheduled =
    Boolean(scheduledJobId) && scheduledJobStatus === "processing";
  const showSendNow = Boolean(
    onSendNow &&
    scheduledJobId &&
    !isUncertainScheduled &&
    !isProcessingScheduled,
  );
  const showCancelSchedule = Boolean(
    onCancelSchedule &&
    scheduledJobId &&
    !isUncertainScheduled &&
    !isProcessingScheduled,
  );

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [priorityScorePopoverOpen, setPriorityScorePopoverOpen] =
    useState(false);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    locked: "none" | "h" | "v";
    committed: boolean;
    lastX: number;
    lastT: number;
    prevX: number;
    prevT: number;
  } | null>(null);
  const didSwipeRef = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!isFocused || !row) return;
    const active = document.activeElement;
    if (
      active !== row &&
      active instanceof HTMLElement &&
      active.hasAttribute("data-mail-email-row")
    ) {
      row.focus({ preventScroll: true });
    }
  }, [isFocused]);

  const canSwipe = Boolean(onSwipeArchive || onSwipeSnooze);

  const resetSwipe = useCallback(() => {
    setDragX(0);
    setIsDragging(false);
    gestureRef.current = null;
  }, []);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!canSwipe) return;
      const t = e.touches[0];
      const now = performance.now();
      gestureRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        locked: "none",
        committed: false,
        lastX: t.clientX,
        lastT: now,
        prevX: t.clientX,
        prevT: now,
      };
      didSwipeRef.current = false;
    },
    [canSwipe],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const g = gestureRef.current;
      if (!g) return;
      const t = e.touches[0];
      const dx = t.clientX - g.startX;
      const dy = t.clientY - g.startY;

      if (g.locked === "none") {
        if (Math.abs(dx) < SWIPE_SLOP && Math.abs(dy) < SWIPE_SLOP) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          g.locked = "h";
          setIsDragging(true);
          didSwipeRef.current = true;
        } else {
          g.locked = "v";
          gestureRef.current = null;
          return;
        }
      }

      if (g.locked === "h") {
        g.prevX = g.lastX;
        g.prevT = g.lastT;
        g.lastX = t.clientX;
        g.lastT = performance.now();

        if (dx < 0 && !onSwipeArchive) {
          setDragX(0);
          return;
        }
        if (dx > 0 && !onSwipeSnooze) {
          setDragX(0);
          return;
        }
        setDragX(dx);
      }
    },
    [onSwipeArchive, onSwipeSnooze],
  );

  const handleTouchEnd = useCallback(() => {
    const g = gestureRef.current;
    if (!g || g.locked !== "h") {
      resetSwipe();
      return;
    }

    const velocity = (g.lastX - g.prevX) / Math.max(1, g.lastT - g.prevT);
    const flungLeft =
      velocity <= -SWIPE_COMMIT_VELOCITY && dragX <= -SWIPE_ICON_SNAP;
    const flungRight =
      velocity >= SWIPE_COMMIT_VELOCITY && dragX >= SWIPE_ICON_SNAP;

    if (
      (dragX <= -SWIPE_COMMIT_THRESHOLD || flungLeft) &&
      onSwipeArchive &&
      thread
    ) {
      g.committed = true;
      setIsDragging(false);
      setDragX(-window.innerWidth);
      setTimeout(() => {
        onSwipeArchive(thread);
        resetSwipe();
      }, 180);
      return;
    }

    if (
      (dragX >= SWIPE_COMMIT_THRESHOLD || flungRight) &&
      onSwipeSnooze &&
      thread
    ) {
      g.committed = true;
      onSwipeSnooze(thread);
      resetSwipe();
      return;
    }

    resetSwipe();
  }, [dragX, onSwipeArchive, onSwipeSnooze, resetSwipe, thread]);

  const handleTouchCancel = useCallback(() => {
    resetSwipe();
    didSwipeRef.current = false;
  }, [resetSwipe]);

  const handleRowClick = useCallback(() => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (thread) onSelect(thread);
  }, [onSelect, thread]);

  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPrefetch = useCallback(() => {
    if (prefetchTimerRef.current === null) return;
    clearTimeout(prefetchTimerRef.current);
    prefetchTimerRef.current = null;
  }, []);
  useEffect(() => cancelPrefetch, [cancelPrefetch]);

  const handleRowPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      // A touch pointer-down is the start of a swipe as often as a tap, and a
      // swipe must not warm every row the finger crosses. Touch opens go
      // through the explicit open path.
      if (event.pointerType === "touch") return;
      // Pointer-downs from inline controls (star, archive, select) bubble here.
      // Triage is not a request to open the thread, so they must not prefetch.
      const control =
        event.target instanceof Element
          ? event.target.closest(INTERACTIVE_ROW_CONTROL_SELECTOR)
          : null;
      if (control && event.currentTarget.contains(control)) return;
      if (thread) onPrefetch?.(thread);
    },
    [onPrefetch, thread],
  );

  const handleRowMouseEnter = useCallback(() => {
    if (!thread || !onPrefetch) return;
    cancelPrefetch();
    prefetchTimerRef.current = setTimeout(() => {
      prefetchTimerRef.current = null;
      onPrefetch(thread);
    }, THREAD_PREFETCH_INTENT_MS);
  }, [cancelPrefetch, onPrefetch, thread]);

  const handleRowFocus = useCallback(
    (e: React.FocusEvent) => {
      if (thread && e.target === e.currentTarget) onFocusRow?.(thread);
    },
    [onFocusRow, thread],
  );

  const handleRowKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!thread || e.target !== e.currentTarget) return;
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        onSelect(thread);
      }
      if (e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        onToggleMultiSelect(e, thread);
      }
    },
    [onSelect, onToggleMultiSelect, thread],
  );

  const handleToggleMultiSelectClick = useCallback(
    (e: React.SyntheticEvent) => {
      e.stopPropagation();
      if (thread) onToggleMultiSelect(e, thread);
    },
    [onToggleMultiSelect, thread],
  );

  const handleStarClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onStar(e, thread);
    },
    [onStar, thread],
  );

  const handleToggleReadClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onToggleRead?.(e, thread);
    },
    [onToggleRead, thread],
  );

  const handleArchiveClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onArchive?.(e, thread);
    },
    [onArchive, thread],
  );

  const handleSnoozeClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onSnooze?.(e, thread);
    },
    [onSnooze, thread],
  );

  const handleTrashClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onTrash?.(e, thread);
    },
    [onTrash, thread],
  );

  const handleSendNowClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onSendNow?.(e, thread);
    },
    [onSendNow, thread],
  );

  const handleCancelScheduleClick = useCallback(
    (e: React.MouseEvent) => {
      if (thread) onCancelSchedule?.(e, thread);
    },
    [onCancelSchedule, thread],
  );

  const handleConfirmUncertainScheduledClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (thread) onConfirmUncertainScheduled?.(e, thread);
    },
    [onConfirmUncertainScheduled, thread],
  );

  const handleRetryUncertainScheduledClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (thread) onRetryUncertainScheduled?.(e, thread);
    },
    [onRetryUncertainScheduled, thread],
  );

  const isThread = thread && thread.messageCount > 1;
  const senderName = isThread
    ? formatParticipants(thread.participants)
    : email.from.name || email.from.email;
  const isUnread = thread ? thread.hasUnread : !email.isRead;
  const isStarred = thread ? thread.hasStarred : email.isStarred;

  const systemLabels = new Set([
    "inbox",
    "sent",
    "drafts",
    "archive",
    "trash",
    "starred",
    "all",
    "important",
    "INBOX",
    "SENT",
    "DRAFT",
    "TRASH",
    "STARRED",
    "IMPORTANT",
    "CATEGORY_PERSONAL",
    "CATEGORY_SOCIAL",
    "CATEGORY_PROMOTIONS",
    "CATEGORY_UPDATES",
    "CATEGORY_FORUMS",
    "UNREAD",
    "updates",
    "promotions",
    "social",
    "forums",
    "personal",
    "note-to-self",
  ]);
  const allLabelIds = thread ? thread.labelIds : email.labelIds;
  const displayLabels = [...new Set(allLabelIds)].filter(
    (l) => !systemLabels.has(l),
  );

  const archiveProgress = dragX < 0 ? Math.min(1, -dragX / SWIPE_ICON_SNAP) : 0;
  const snoozeProgress = dragX > 0 ? Math.min(1, dragX / SWIPE_ICON_SNAP) : 0;
  const showSwipeBackgrounds = canSwipe && dragX !== 0;

  const selectionMarker = (
    <div
      className={cn(
        "relative me-2 flex w-5 shrink-0 items-center justify-center",
        layout === "rich" ? "h-[18px]" : "h-full",
      )}
    >
      <button
        type="button"
        aria-label={t(
          isMultiSelected
            ? "mail.selection.deselectEmail"
            : "mail.selection.selectEmail",
        )}
        onClick={handleToggleMultiSelectClick}
        className={cn(
          "absolute inset-y-0 left-1/2 flex w-6 -translate-x-1/2 items-center justify-center rounded text-muted-foreground transition-opacity hover:text-foreground",
          isMultiSelected
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
        )}
      >
        {isMultiSelected ? (
          <IconSquareCheck className="h-4 w-4 text-primary" />
        ) : (
          <IconSquare className="h-4 w-4" />
        )}
      </button>
      <div
        className={cn(
          "transition-opacity",
          isMultiSelected
            ? "opacity-0"
            : "group-hover:opacity-0 group-focus-within:opacity-0",
        )}
      >
        {isUnread ? (
          <div className="h-[7px] w-[7px] rounded-full bg-primary" />
        ) : isMultiAccount && email.accountEmail ? (
          <div
            className={cn(
              "h-[5px] w-[5px] rounded-full opacity-50",
              getAccountColor(email.accountEmail, allAccounts),
            )}
          />
        ) : null}
      </div>
    </div>
  );

  const labelBadges =
    displayLabels.length > 0 ? (
      <div data-an-mask className="flex items-center gap-1 shrink-0 me-2">
        {displayLabels.slice(0, 2).map((labelId) => {
          const labelName =
            labelNames?.get(labelId) ??
            labelId.replace(/^label:/, "").replace(/^CATEGORY_/, "");
          const isAiImportant = mailLabelMatches(labelName, AI_IMPORTANT_LABEL);
          const style = isAiImportant
            ? { bg: "bg-muted", text: "text-muted-foreground" }
            : getLabelStyle(labelId);
          const displayName = isAiImportant
            ? t("mail.aiFilter.importantMode")
            : mailLabelDisplayName(labelName);
          const sizeToContent = displayName === "automated notifications";
          return (
            <span
              key={labelId}
              className={cn(
                "label-badge",
                sizeToContent && "shrink-0",
                style.bg,
                style.text,
              )}
              style={sizeToContent ? { maxWidth: "max-content" } : undefined}
            >
              {displayName}
            </span>
          );
        })}
      </div>
    ) : null;

  const scheduledStatus = (
    <>
      {isUncertainScheduled && (
        <>
          <p
            role="alert"
            className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300"
          >
            <IconAlertCircle
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
            />
            <span>{t("mail.sendLater.deliveryUnknownWarning")}</span>
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleConfirmUncertainScheduledClick}
              aria-label={t("mail.sendLater.markSentAfterChecking")}
              className="rounded border border-border px-2 py-1 text-xs font-medium hover:bg-accent"
            >
              {t("mail.sendLater.markSentAfterChecking")}
            </button>
            <button
              type="button"
              onClick={handleRetryUncertainScheduledClick}
              aria-label={t("mail.sendLater.sendNewCopy")}
              className="rounded border border-amber-600/50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-500/10 dark:text-amber-200"
            >
              {t("mail.sendLater.sendNewCopy")}
            </button>
          </div>
        </>
      )}
      {isProcessingScheduled && (
        <p className="text-xs text-muted-foreground" role="status">
          {t("mail.sendLater.sendingStatus")}
        </p>
      )}
    </>
  );

  const actionRail = (
    <div className="row-action-rail">
      <span className="row-time text-xs text-muted-foreground tabular-nums sm:text-[12px]">
        {formatEmailDate(email.date)}
      </span>
      {importanceScore !== undefined && (
        <Popover
          open={priorityScorePopoverOpen}
          onOpenChange={setPriorityScorePopoverOpen}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
              aria-label={`${t("mail.sort.priority")} ${importanceScore.toFixed(2)}`}
              className="email-importance-score mx-1 inline-flex h-6 w-10 shrink-0 items-center justify-end rounded px-1 text-[11px] font-medium tabular-nums hover:bg-accent"
              style={
                {
                  "--mail-importance-weight": `${Math.round(importanceScore * 100)}%`,
                } as CSSProperties
              }
            >
              {importanceScore.toFixed(2)}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-56 p-2"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className="mb-1 text-xs font-medium">
              {t("mail.sort.priority")} · {importanceScore.toFixed(2)}
            </div>
            <p className="mb-2 text-xs text-muted-foreground">
              {t("mail.sort.priorityScoreHelp")}
            </p>
            <button
              type="button"
              onClick={() => {
                setPriorityScorePopoverOpen(false);
                onImportanceFeedback?.("important");
              }}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded px-2 py-1.5 text-xs hover:bg-accent"
            >
              <IconThumbUp aria-hidden="true" className="size-3.5" />
              {t("mail.aiFilter.importantMode")}
            </button>
            <button
              type="button"
              onClick={() => {
                setPriorityScorePopoverOpen(false);
                onImportanceFeedback?.("not-important");
              }}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded px-2 py-1.5 text-xs hover:bg-accent"
            >
              <IconThumbDown aria-hidden="true" className="size-3.5" />
              {t("mail.aiFilter.notImportantMode")}
            </button>
            <Link
              to={`${mailSettingsRoute("ai-filter")}#importance-rules`}
              className="mt-1 block border-t border-border/40 px-2 pt-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("mail.sort.priorityEditRules")}
            </Link>
          </PopoverContent>
        </Popover>
      )}
      <div
        className={cn(
          "hover-actions gap-0.5",
          (isUncertainScheduled || isProcessingScheduled) && "hidden",
        )}
      >
        {onToggleRead && (
          <ActionTooltip
            label={t(
              isUnread ? "mail.actions.markRead" : "mail.actions.markUnread",
            )}
            keys={MAIL_ACTION_KEYS.toggleRead}
          >
            <button
              type="button"
              onClick={handleToggleReadClick}
              aria-label={t(
                isUnread ? "mail.actions.markRead" : "mail.actions.markUnread",
              )}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {isUnread ? (
                <IconMailOpened className="h-3.5 w-3.5" />
              ) : (
                <IconMail className="h-3.5 w-3.5" />
              )}
            </button>
          </ActionTooltip>
        )}
        {showArchive && (
          <ActionTooltip
            label={t("mail.actions.archive")}
            keys={MAIL_ACTION_KEYS.archive}
          >
            <button
              type="button"
              onClick={handleArchiveClick}
              aria-label={t("mail.actions.archive")}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              <IconArchive className="h-3.5 w-3.5" />
            </button>
          </ActionTooltip>
        )}
        {showSnooze && (
          <ActionTooltip
            label={t("mail.snooze.snooze")}
            keys={MAIL_ACTION_KEYS.snooze}
          >
            <button
              type="button"
              onClick={handleSnoozeClick}
              aria-label={t("mail.snooze.snooze")}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400"
            >
              <IconClock className="h-3.5 w-3.5" />
            </button>
          </ActionTooltip>
        )}
        {showSendNow && (
          <ActionTooltip label={t("mail.sendLater.sendNow")}>
            <button
              type="button"
              onClick={handleSendNowClick}
              aria-label={t("mail.sendLater.sendNow")}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <IconSend className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </button>
          </ActionTooltip>
        )}
        {showCancelSchedule && (
          <ActionTooltip label={t("mail.sendLater.cancelScheduledSend")}>
            <button
              type="button"
              onClick={handleCancelScheduleClick}
              aria-label={t("mail.sendLater.cancelScheduledSend")}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </ActionTooltip>
        )}
        {showTrash && (
          <ActionTooltip
            label={t("mail.actions.moveToTrash")}
            keys={MAIL_ACTION_KEYS.trash}
          >
            <button
              type="button"
              onClick={handleTrashClick}
              aria-label={t("mail.actions.moveToTrash")}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <IconTrash className="h-3.5 w-3.5" />
            </button>
          </ActionTooltip>
        )}
        {onImportanceFeedback && (
          <ImportanceFeedbackMenu onFeedback={onImportanceFeedback} />
        )}
        <ActionTooltip
          label={t(isStarred ? "mail.actions.unstar" : "mail.actions.star")}
          keys={MAIL_ACTION_KEYS.star}
        >
          <button
            type="button"
            onClick={handleStarClick}
            aria-label={t(
              isStarred ? "mail.actions.unstar" : "mail.actions.star",
            )}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded transition-colors",
              isStarred
                ? "text-amber-400"
                : "text-muted-foreground hover:text-foreground hover:bg-accent",
            )}
          >
            <IconStarFilled className="h-3.5 w-3.5" />
          </button>
        </ActionTooltip>
      </div>
    </div>
  );

  return (
    <div
      className="relative overflow-hidden"
      data-thread-id={email.threadId || email.id}
    >
      {/* Swipe-reveal backgrounds — only rendered while the row is displaced
          so they never flash into the layout for non-touch interactions. */}
      {showSwipeBackgrounds && (
        <>
          {/* Snooze background — revealed under the row when swiping right */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center justify-start pl-6 bg-amber-500"
            style={{ width: Math.max(0, dragX) }}
            aria-hidden
          >
            <div
              className="flex items-center gap-2 text-white"
              style={{
                opacity: 0.4 + snoozeProgress * 0.6,
                transform: `scale(${0.85 + snoozeProgress * 0.25})`,
              }}
            >
              <IconClock className="h-5 w-5" stroke={2.25} />
            </div>
          </div>
          {/* Archive background — revealed under the row when swiping left */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 flex items-center justify-end pr-6 bg-emerald-600"
            style={{ width: Math.max(0, -dragX) }}
            aria-hidden
          >
            <div
              className="flex items-center gap-2 text-white"
              style={{
                opacity: 0.4 + archiveProgress * 0.6,
                transform: `scale(${0.85 + archiveProgress * 0.25})`,
              }}
            >
              <IconCheck className="h-5 w-5" stroke={2.5} />
            </div>
          </div>
        </>
      )}

      <div
        ref={rowRef}
        role="row"
        tabIndex={0}
        data-mail-email-row
        data-email-id={email.id}
        data-thread-key={email.threadId || email.id}
        aria-selected={isMultiSelected}
        aria-current={isFocused ? "true" : undefined}
        onClick={handleRowClick}
        onMouseEnter={handleRowMouseEnter}
        onMouseLeave={cancelPrefetch}
        onPointerDown={handleRowPointerDown}
        onFocus={handleRowFocus}
        onKeyDown={handleRowKeyDown}
        onTouchStart={canSwipe ? handleTouchStart : undefined}
        onTouchMove={canSwipe ? handleTouchMove : undefined}
        onTouchEnd={canSwipe ? handleTouchEnd : undefined}
        onTouchCancel={canSwipe ? handleTouchCancel : undefined}
        style={
          canSwipe
            ? {
                transform: `translateX(${dragX}px)`,
                transition: isDragging ? "none" : "transform 180ms ease-out",
                touchAction: "pan-y",
                ...(dragX !== 0
                  ? {
                      backgroundColor: isSelected
                        ? "hsl(var(--secondary))"
                        : isFocused
                          ? "hsl(var(--accent))"
                          : isMultiSelected
                            ? "hsl(var(--card))"
                            : "hsl(var(--background))",
                    }
                  : {}),
              }
            : undefined
        }
        className={cn(
          "email-list-row group relative flex cursor-pointer transition-colors",
          layout === "rich"
            ? "email-list-row-rich items-start border-b border-border/30 py-2.5 ps-3 pe-3.5"
            : [
                "items-center px-3",
                !isUncertainScheduled &&
                  !isProcessingScheduled &&
                  "h-[48px] sm:h-[38px]",
                isUncertainScheduled &&
                  "h-auto min-h-[96px] items-start py-2 sm:min-h-[88px]",
                isProcessingScheduled &&
                  "h-auto min-h-[56px] items-start py-2 sm:min-h-[50px]",
              ],
          isSelected && "selected",
          isFocused && !isSelected && "focused",
          isMultiSelected && "multi-selected",
        )}
      >
        {/* Multi-select left border indicator */}
        {(isMultiSelected || (layout === "rich" && isSelected)) && (
          <div className="absolute start-0 top-0 bottom-0 w-[3px] bg-primary rounded-e" />
        )}

        {selectionMarker}

        {layout === "rich" ? (
          <div className="min-w-0 flex-1">
            <div className="flex h-[18px] items-center">
              <span
                data-an-mask
                className={cn(
                  "min-w-0 flex-1 truncate text-[13px]",
                  isUnread
                    ? "font-semibold text-foreground"
                    : "font-normal text-foreground/90",
                )}
              >
                {senderName}
              </span>
              {actionRail}
            </div>
            <div
              data-an-mask
              className="mt-0.5 flex min-w-0 items-center overflow-hidden"
            >
              {labelBadges}
              <span
                className={cn(
                  "min-w-0 truncate text-[13px]",
                  isUnread
                    ? "font-medium text-foreground"
                    : "font-normal text-foreground/90",
                )}
              >
                {renderWithHighlight(email.subject, highlight)}
              </span>
            </div>
            <p
              data-an-mask
              className="mt-0.5 line-clamp-2 text-[12.5px] leading-[17px] text-muted-foreground/80"
            >
              {email.summaryLine ? (
                <>
                  <IconSparkles
                    aria-hidden
                    className="me-1 inline size-3 -translate-y-px align-middle text-muted-foreground"
                  />
                  {email.summaryLine}
                </>
              ) : (
                renderWithHighlight(email.snippet, highlight)
              )}
            </p>
            {(isUncertainScheduled || isProcessingScheduled) && (
              <div className="mt-1.5 flex flex-col items-start gap-1">
                {scheduledStatus}
              </div>
            )}
          </div>
        ) : (
          <>
            <span
              data-an-mask
              className={cn(
                "w-[100px] sm:w-[160px] shrink-0 text-sm sm:text-[13px] truncate me-3",
                isUnread
                  ? "font-semibold text-foreground"
                  : "font-normal text-foreground/90",
              )}
            >
              {senderName}
            </span>

            {labelBadges}

            <div
              className={cn(
                "row-content flex-1 min-w-0 flex items-center gap-1.5 overflow-hidden",
                (isUncertainScheduled || isProcessingScheduled) &&
                  "flex-col items-start justify-center gap-1 overflow-visible",
              )}
            >
              <div
                data-an-mask
                className="flex min-w-0 w-full items-center gap-1.5 overflow-hidden"
              >
                <span
                  className={cn(
                    "text-sm sm:text-[13px] truncate shrink-0 max-w-[75%]",
                    isUnread
                      ? "font-medium text-foreground"
                      : "font-normal text-foreground/90",
                  )}
                >
                  {renderWithHighlight(email.subject, highlight)}
                </span>
                {email.summaryLine ? (
                  <span className="flex min-w-0 items-center gap-1 text-sm sm:text-[13px] text-muted-foreground/80">
                    <IconSparkles
                      aria-hidden
                      className="size-3 shrink-0 text-muted-foreground"
                    />
                    <span className="truncate">{email.summaryLine}</span>
                  </span>
                ) : (
                  <span className="text-sm sm:text-[13px] text-muted-foreground/80 truncate">
                    {renderWithHighlight(email.snippet, highlight)}
                  </span>
                )}
              </div>
              {scheduledStatus}
            </div>

            {actionRail}
          </>
        )}
      </div>
    </div>
  );
});
