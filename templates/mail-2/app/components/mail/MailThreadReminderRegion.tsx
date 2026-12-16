import { IconChevronDown, IconClock } from "@tabler/icons-react";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import { hasThreadReminder } from "../../../shared/inbox-threads.js";
import { actionErrorMessage } from "../../lib/mail-action-hooks";
import type { ReminderReplyRule } from "../reminders/reminder-lifecycle";
import {
  applyReminderTime,
  formatReminderDateLabel,
  parseReminderQuery,
  reminderSuggestionLabel,
} from "../reminders/reminder-query";
import {
  formatZonedTimeLabel,
  mergeTimeChoices,
  suggestTypedTimes,
} from "../reminders/time-suggestion-list";
import {
  saveMailSetting,
  useMailSettings,
} from "../settings/mail-settings-store";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import type { ThreadReminderOption } from "./thread-reminder-options";
import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";
import type { InboxThreadItem } from "./types";

import "../reminders/reminder-picker.css";
const iconButtonClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

interface ThreadReminderChoice {
  id: string;
  label: string;
  date: string;
  reminderAt: string | null;
}

export function MailThreadReminderRegion({
  locale = "en-US",
  reminderMenuOpen,
  openReminderPicker,
  closeReminderPicker,
  t,
  item,
  onSetTriage,
  reminderInputRef,
  reminderOptions,
  highlightedReminderIndex,
  setReminderQuery,
  setHighlightedReminderIndex,
  reminderQuery,
  triggerClassName = iconButtonClass,
}: {
  locale?: string;
  reminderMenuOpen: boolean;
  openReminderPicker: () => void;
  closeReminderPicker: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  item: InboxThreadItem;
  onSetTriage:
    | ((patch: {
        isUnread?: boolean;
        isStarred?: boolean;
        isArchived?: boolean;
        reminderAt?: string | null;
        reminderReplyRule?: ReminderReplyRule;
        reminderMoveToInbox?: boolean;
      }) => void | Promise<unknown>)
    | undefined;
  reminderInputRef: RefObject<HTMLInputElement | null>;
  reminderOptions: ThreadReminderOption[];
  highlightedReminderIndex: number;
  setReminderQuery: Dispatch<SetStateAction<string>>;
  setHighlightedReminderIndex: Dispatch<SetStateAction<number>>;
  activateReminderOption: (index: number) => void;
  reminderQuery: string;
  triggerClassName?: string;
}) {
  const {
    reminderDays,
    reminderTime,
    reminderWeekdaysOnly,
    lastReminder,
    reminderReplyRule,
  } = useMailSettings();
  const [replyRule, setReplyRule] =
    useState<ReminderReplyRule>(reminderReplyRule);
  const [ruleMenuOpen, setRuleMenuOpen] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isApplyingRef = useRef(false);
  const ruleTriggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => {
    setReplyRule(reminderReplyRule);
  }, [reminderReplyRule, reminderMenuOpen]);
  useEffect(() => {
    if (reminderMenuOpen) {
      setActionError(null);
      setRuleMenuOpen(false);
    } else {
      isApplyingRef.current = false;
      setIsApplying(false);
      setRuleMenuOpen(false);
      setActionError(null);
    }
  }, [reminderMenuOpen]);
  const now = new Date();
  const defaultTime = parseReminderQuery(
    "remind me",
    now,
    locale,
    t("mail.compose.remindSomedayDate"),
    {
      days: reminderDays,
      time: reminderTime,
      weekdaysOnly: reminderWeekdaysOnly,
    },
  );
  const lastTime = lastReminder?.keepUntilRemoved
    ? new Date(4e12)
    : lastReminder?.scheduledAt
      ? new Date(lastReminder.scheduledAt)
      : null;
  const previous =
    lastTime && Number.isFinite(lastTime.getTime()) && lastTime > now
      ? {
          id: "last-used",
          label: t("settings.mcpConnect.lastUsed").toLocaleLowerCase(locale),
          date:
            lastTime.getTime() === 4e12 || lastTime.getTime() === 5e12
              ? "¯\\_(ツ)_/¯"
              : formatReminderDateLabel(lastTime, locale, now),
          reminderAt: lastTime.toISOString(),
        }
      : null;
  const defaultReminderChoice: ThreadReminderChoice | null =
    reminderOptions.length > 0 && defaultTime?.scheduledAt
      ? {
          id: "default-reminder",
          label: reminderSuggestionLabel(
            `${reminderDays} days`,
            defaultTime.scheduledAt,
            now,
            locale,
            reminderWeekdaysOnly,
          ),
          date: defaultTime.dateLabel,
          reminderAt: defaultTime.scheduledAt,
        }
      : null;
  const defaults: ThreadReminderChoice[] = [
    ...(previous ? [previous] : []),
    ...(defaultReminderChoice ? [defaultReminderChoice] : []),
    ...reminderOptions.map((option) => {
      if (option.id === "someday" && locale === "en-US") {
        return { ...option, label: "someday", date: "¯\\_(ツ)_/¯" };
      }
      if (!option.reminderAt || option.id === "never") return option;
      const date = applyReminderTime(new Date(option.reminderAt), reminderTime);
      return {
        ...option,
        reminderAt: date.toISOString(),
        date: formatReminderDateLabel(date, locale, now),
      };
    }),
  ];
  const later = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  later.setMinutes(0, 0, 0);
  const hidden: ThreadReminderChoice[] = [
    {
      id: "forever",
      label: "forever",
      date: "¯\\_(ツ)_/¯",
      reminderAt: null,
    },
    {
      id: "few-hours",
      label: "a few hours",
      date: formatReminderDateLabel(later, locale, now),
      reminderAt: later.toISOString(),
    },
    {
      id: "later",
      label:
        later.toDateString() === now.toDateString() ? "later today" : "later",
      date: formatReminderDateLabel(later, locale, now),
      reminderAt: later.toISOString(),
    },
  ];
  const typed = suggestTypedTimes(reminderQuery, {
    now,
    locale,
    defaultTime: reminderTime,
    weekdaysOnly: reminderWeekdaysOnly,
  }).map(
    (suggestion, index): ThreadReminderChoice => ({
      id: index ? `custom-${index}` : "custom",
      label: suggestion.label,
      date: suggestion.someday
        ? "¯\\_(ツ)_/¯"
        : suggestion.timezoneConverted
          ? formatZonedTimeLabel(suggestion.date, locale)
          : formatReminderDateLabel(suggestion.date, locale, now),
      reminderAt: suggestion.someday ? null : suggestion.date.toISOString(),
    }),
  );
  const choices = mergeTimeChoices({
    query: reminderQuery,
    defaults,
    hidden,
    parsed: typed,
    title: (option) => option.label,
    key: (option) =>
      option.reminderAt === null
        ? String(4e12)
        : String(Date.parse(option.reminderAt)),
  }).map((option) => ({ option }));
  const selectedIndex = choices.length
    ? Math.min(highlightedReminderIndex, choices.length - 1)
    : -1;
  useEffect(() => {
    if (!reminderMenuOpen || selectedIndex < 0) return;
    optionRefs.current[selectedIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [reminderMenuOpen, selectedIndex]);
  const selectChoice = async (index: number) => {
    const choice = choices[index];
    if (!choice || !onSetTriage || isApplyingRef.current) return;
    isApplyingRef.current = true;
    setIsApplying(true);
    setActionError(null);
    try {
      await onSetTriage({
        reminderAt: choice.option.reminderAt ?? new Date(4e12).toISOString(),
        reminderReplyRule: replyRule,
      });
      saveMailSetting("lastReminder", {
        label:
          choice.option.id === "last-used"
            ? (lastReminder?.label ?? choice.option.label)
            : choice.option.label,
        scheduledAt: choice.option.reminderAt,
        keepUntilRemoved:
          choice.option.reminderAt === null ||
          Date.parse(choice.option.reminderAt) === 4e12,
        replyRule,
      });
      closeReminderPicker();
    } catch (error) {
      setActionError(
        actionErrorMessage(error) ??
          t("mail.workspace.reminderLibrary.actionFailed"),
      );
    } finally {
      isApplyingRef.current = false;
      setIsApplying(false);
    }
  };
  const hasReminder = hasThreadReminder(item);
  const restoreOnClear = hasReminder && !item.labels.includes("INBOX");
  const clearReminder = async () => {
    if (!onSetTriage || isApplyingRef.current) return;
    isApplyingRef.current = true;
    setIsApplying(true);
    setActionError(null);
    try {
      await onSetTriage({
        reminderAt: null,
        ...(restoreOnClear ? { reminderMoveToInbox: true } : {}),
      });
      closeReminderPicker();
    } catch (error) {
      setActionError(
        actionErrorMessage(error) ??
          t("mail.workspace.reminderLibrary.actionFailed"),
      );
    } finally {
      isApplyingRef.current = false;
      setIsApplying(false);
    }
  };
  const clearLabel = restoreOnClear
    ? `${t("mail.thread.clearReminder")} · ${t("mail.thread.markNotDoneAction")}`
    : t("mail.thread.clearReminder");
  return (
    <Dialog
      open={reminderMenuOpen}
      onOpenChange={(open) => {
        if (!open && isApplyingRef.current) return;
        if (open) openReminderPicker();
        else closeReminderPicker();
      }}
    >
      <ThreadActionKeycapTooltip
        label={t("mail.thread.remindMeAction")}
        keycaps={["H"]}
      >
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            type="button"
            aria-label={t("mail.thread.remindMeAction")}
            className={triggerClassName}
          >
            <IconClock
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.5}
            />
          </Button>
        </DialogTrigger>
      </ThreadActionKeycapTooltip>
      {reminderMenuOpen ? (
        <DialogContent
          aria-describedby={undefined}
          className="mail-reminder-picker mail-compose-options-dialog mail-compose-options-dialog--remind-me mail-compose-options-dialog--thread-remind-me"
          hideClose
          motion="instant"
          onEscapeKeyDown={(event) => {
            if (reminderQuery.length > 0 && !ruleMenuOpen) {
              event.preventDefault();
              setReminderQuery("");
              setHighlightedReminderIndex(0);
              setActionError(null);
            }
          }}
          overlayClassName="mail-compose-options-overlay"
        >
          <div className="mail-compose-options-heading">
            <IconClock aria-hidden="true" className="size-4" />
            <DialogTitle className="mail-compose-options-title">
              {t("mail.compose.remindMe")}
            </DialogTitle>
            {hasReminder ? (
              <Button
                variant="ghost"
                type="button"
                aria-label={clearLabel}
                className="mail-thread-clear-reminder ml-auto h-6 px-2 text-xs"
                disabled={!onSetTriage || isApplying}
                onClick={() => {
                  void clearReminder();
                }}
              >
                {clearLabel}
              </Button>
            ) : null}
          </div>
          <div className="mail-compose-options-divider" />
          <div className="mail-compose-options-query mail-compose-options-query--remind-me">
            <Input
              ref={reminderInputRef}
              aria-label={t("mail.compose.remindMe")}
              aria-activedescendant={
                selectedIndex >= 0 && choices[selectedIndex]
                  ? `thread-reminder-option-${choices[selectedIndex].option.id}`
                  : undefined
              }
              aria-controls="thread-reminder-options"
              autoFocus
              className="mail-compose-options-input"
              disabled={isApplying}
              onChange={(event) => {
                setReminderQuery(event.currentTarget.value);
                setHighlightedReminderIndex(0);
                setActionError(null);
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                const ctrlOnly =
                  event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  !event.shiftKey;
                const noModifiers =
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  !event.shiftKey;
                const keyLower = event.key.toLowerCase();
                const isDown =
                  event.key === "ArrowDown" ||
                  (ctrlOnly && (keyLower === "n" || keyLower === "j"));
                const isUp =
                  event.key === "ArrowUp" ||
                  (ctrlOnly && (keyLower === "p" || keyLower === "k"));

                if (
                  event.key === "Escape" &&
                  noModifiers &&
                  reminderQuery.length > 0 &&
                  !ruleMenuOpen
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  setReminderQuery("");
                  setHighlightedReminderIndex(0);
                  setActionError(null);
                  return;
                }
                if (isDown || isUp) {
                  event.preventDefault();
                  if (!choices.length) return;
                  const direction = isDown ? 1 : -1;
                  setHighlightedReminderIndex(
                    (index) =>
                      (index + direction + choices.length) % choices.length,
                  );
                } else if (
                  event.key === "Tab" &&
                  noModifiers &&
                  onSetTriage &&
                  !isApplying &&
                  choices.length > 0
                ) {
                  event.preventDefault();
                  ruleTriggerRef.current?.focus();
                  setRuleMenuOpen(true);
                } else if (
                  event.key === "ArrowRight" &&
                  noModifiers &&
                  onSetTriage &&
                  !isApplying &&
                  choices.length > 0 &&
                  event.currentTarget.selectionStart ===
                    event.currentTarget.value.length &&
                  event.currentTarget.selectionEnd ===
                    event.currentTarget.value.length
                ) {
                  event.preventDefault();
                  ruleTriggerRef.current?.focus();
                  setRuleMenuOpen(true);
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  if (event.repeat || selectedIndex < 0) return;
                  void selectChoice(selectedIndex);
                }
              }}
              placeholder={t("mail.compose.sendLaterHint")}
              value={reminderQuery}
            />
            <DropdownMenu open={ruleMenuOpen} onOpenChange={setRuleMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={ruleTriggerRef}
                  type="button"
                  variant="ghost"
                  className="mail-compose-options-condition h-auto px-0"
                  disabled={!onSetTriage || isApplying}
                >
                  <span className="mail-compose-options-condition-label">
                    {t(
                      replyRule === "if-no-reply"
                        ? "mail.compose.remindIfNoReply"
                        : "mail.workspace.reminderLibrary.regardless",
                    )}
                  </span>
                  <IconChevronDown
                    aria-hidden="true"
                    className="mail-compose-options-condition-icon size-4"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                  value={replyRule}
                  onValueChange={(value) => {
                    const next = value as ReminderReplyRule;
                    setReplyRule(next);
                    setActionError(null);
                    saveMailSetting("reminderReplyRule", next);
                  }}
                >
                  {(replyRule === "if-no-reply"
                    ? ["if-no-reply", "regardless"]
                    : ["regardless", "if-no-reply"]
                  ).map((value) => (
                    <DropdownMenuRadioItem key={value} value={value}>
                      {t(
                        value === "if-no-reply"
                          ? "mail.compose.remindIfNoReply"
                          : "mail.workspace.reminderLibrary.regardless",
                      )}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {actionError ? (
            <p className="mail-compose-options-error" role="alert">
              {actionError}
            </p>
          ) : null}
          <div
            id="thread-reminder-options"
            aria-label={t("mail.compose.remindMe")}
            className="mail-compose-options-list"
            role="listbox"
          >
            {choices.length ? (
              choices.map(({ option }, index) => {
                const highlighted = selectedIndex === index;
                return (
                  <Button
                    key={option.id}
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    id={`thread-reminder-option-${option.id}`}
                    variant="ghost"
                    type="button"
                    role="option"
                    aria-selected={highlighted}
                    className="mail-compose-options-item"
                    data-highlighted={highlighted ? "true" : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setHighlightedReminderIndex(index)}
                    disabled={!onSetTriage || isApplying}
                    onClick={() => {
                      void selectChoice(index);
                    }}
                  >
                    <span>{option.label}</span>
                    <span className="mail-compose-options-date">
                      {option.date}
                    </span>
                  </Button>
                );
              })
            ) : (
              <div
                className="mail-compose-options-item"
                role="option"
                aria-disabled="true"
              >
                <span>{t("mail.workspace.reminderLibrary.noResults")}</span>
              </div>
            )}
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
