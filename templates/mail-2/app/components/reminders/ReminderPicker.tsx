import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconClock,
  IconDeviceDesktop,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import type {
  ReminderReplyRule,
  ReminderScheduleInput,
} from "./reminder-lifecycle";
import { applyReminderTime, formatReminderDateLabel } from "./reminder-query";
import {
  formatZonedTimeLabel,
  mergeTimeChoices,
  suggestTypedTimes,
} from "./time-suggestion-list";

import "../mail/compose.css";
import "./reminder-picker.css";

export interface ReminderPickerOption {
  id: string;
  label: string;
  date: string;
  reminderAt: string | null;
  keepUntilRemoved?: boolean;
  preserveReminderTime?: boolean;
}

export interface ReminderPickerLabels {
  title: string;
  hint?: string;
  ifNoReply: string;
  regardless: string;
  noResults: string;
  actionFailed: string;
  somedayDate: string;
  clear?: string | undefined;
}

export interface ReminderPickerProps {
  open: boolean;
  readOnly?: boolean | undefined;
  onOpenChange: (open: boolean) => void;
  options: readonly ReminderPickerOption[];
  hiddenOptions?: readonly ReminderPickerOption[] | undefined;
  labels: ReminderPickerLabels;
  onSelect: (
    schedule: ReminderScheduleInput,
    option: ReminderPickerOption,
  ) => void | Promise<void>;
  onClear?: (() => void | Promise<void>) | undefined;
  initialReplyRule?: ReminderReplyRule | undefined;
  onReplyRuleChange?: ((rule: ReminderReplyRule) => void) | undefined;
  locale?: string | undefined;
  now?: Date | undefined;
  defaultReminderDays?: number | undefined;
  defaultReminderTime?: string | undefined;
  defaultReminderWeekdaysOnly?: boolean | undefined;
}

export function reminderOptionKey(option: ReminderPickerOption) {
  return option.keepUntilRemoved || option.reminderAt === null
    ? "keep-until-removed"
    : String(Date.parse(option.reminderAt));
}

export function ReminderPicker({
  open,
  readOnly = false,
  onOpenChange,
  options,
  hiddenOptions = [],
  labels,
  onSelect,
  onClear,
  initialReplyRule = "if-no-reply",
  onReplyRuleChange,
  locale = "en-US",
  now,
  defaultReminderTime,
  defaultReminderWeekdaysOnly,
}: ReminderPickerProps) {
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [replyRule, setReplyRule] = useState(initialReplyRule);
  const [ruleMenuOpen, setRuleMenuOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const isApplyingRef = useRef(false);
  const ruleTriggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    y: number;
    lastY: number;
    lastAt: number;
    velocity: number;
  } | null>(null);
  const [openedAt, setOpenedAt] = useState(() => now ?? new Date());
  const referenceNow = now ?? openedAt;

  useEffect(() => {
    setQuery("");
    setHighlightedIndex(0);
    setRuleMenuOpen(false);
    setActionError(null);
  }, [open]);

  useEffect(() => {
    setReplyRule(initialReplyRule);
  }, [initialReplyRule, open]);

  useEffect(() => {
    if (open && now === undefined) setOpenedAt(new Date());
  }, [now, open]);

  const visibleOptions = useMemo(() => {
    const configure = (option: ReminderPickerOption) => {
      if (
        !defaultReminderTime ||
        !option.reminderAt ||
        option.keepUntilRemoved ||
        option.preserveReminderTime
      ) {
        return option;
      }
      const scheduledAt = applyReminderTime(
        new Date(option.reminderAt),
        defaultReminderTime,
      );
      return {
        ...option,
        date: formatReminderDateLabel(scheduledAt, locale, referenceNow),
        reminderAt: scheduledAt.toISOString(),
      };
    };
    const typed = suggestTypedTimes(query, {
      now: referenceNow,
      locale,
      defaultTime: defaultReminderTime,
      weekdaysOnly: defaultReminderWeekdaysOnly,
    }).map(
      (suggestion, index): ReminderPickerOption =>
        suggestion.someday
          ? {
              id: index ? `custom-reminder-${index}` : "custom-reminder",
              label: suggestion.label,
              date: labels.somedayDate,
              reminderAt: null,
              keepUntilRemoved: true,
            }
          : {
              id: index ? `custom-reminder-${index}` : "custom-reminder",
              label: suggestion.label,
              date: suggestion.timezoneConverted
                ? formatZonedTimeLabel(suggestion.date, locale)
                : formatReminderDateLabel(
                    suggestion.date,
                    locale,
                    referenceNow,
                  ),
              reminderAt: suggestion.date.toISOString(),
              keepUntilRemoved: false,
            },
    );
    return mergeTimeChoices({
      query,
      defaults: options.map(configure),
      hidden: hiddenOptions.map(configure),
      parsed: typed,
      title: (option) => option.label,
      key: reminderOptionKey,
    });
  }, [
    defaultReminderTime,
    defaultReminderWeekdaysOnly,
    labels.somedayDate,
    hiddenOptions,
    locale,
    options,
    query,
    referenceNow,
  ]);

  const replyRuleOptions =
    replyRule === "if-no-reply"
      ? [
          { value: "if-no-reply", label: labels.ifNoReply },
          { value: "regardless", label: labels.regardless },
        ]
      : [
          { value: "regardless", label: labels.regardless },
          { value: "if-no-reply", label: labels.ifNoReply },
        ];

  async function selectOption(option: ReminderPickerOption) {
    if (readOnly || isApplyingRef.current) return;
    isApplyingRef.current = true;
    setIsApplying(true);
    setActionError(null);
    try {
      await onSelect(
        {
          scheduledAt: option.reminderAt,
          keepUntilRemoved:
            option.keepUntilRemoved ?? option.reminderAt === null,
          replyRule,
        },
        option,
      );
      onOpenChange(false);
    } catch {
      setActionError(labels.actionFailed);
    } finally {
      isApplyingRef.current = false;
      setIsApplying(false);
    }
  }

  async function clearReminder() {
    if (readOnly || !onClear || isApplyingRef.current) return;
    isApplyingRef.current = true;
    setIsApplying(true);
    setActionError(null);
    try {
      await onClear();
      onOpenChange(false);
    } catch {
      setActionError(labels.actionFailed);
    } finally {
      isApplyingRef.current = false;
      setIsApplying(false);
    }
  }

  function changeReplyRule(value: string) {
    if (readOnly) return;
    const next = value as ReminderReplyRule;
    setActionError(null);
    setReplyRule(next);
    onReplyRuleChange?.(next);
  }

  const activeIndex = visibleOptions.length
    ? Math.min(highlightedIndex, visibleOptions.length - 1)
    : -1;

  useEffect(() => {
    optionRefs.current.length = visibleOptions.length;
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open, visibleOptions.length]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isApplyingRef.current) return;
        if (nextOpen) setActionError(null);
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="mail-reminder-picker mail-compose-options-dialog mail-compose-options-dialog--remind-me mail-compose-options-dialog--thread-remind-me"
        hideClose
        ref={sheetRef}
        onEscapeKeyDown={(event) => {
          if (query.length > 0 && !ruleMenuOpen) {
            event.preventDefault();
            setQuery("");
            setHighlightedIndex(0);
            setActionError(null);
          }
        }}
        onCloseAutoFocus={() => {
          // A picker opened by a list shortcut has no opener to return focus
          // to; leave it on the highlighted row, not the page body.
          window.setTimeout(() => {
            const active = document.activeElement;
            if (active && active !== document.body) return;
            document
              .querySelector<HTMLElement>(
                '[data-mail-thread-id][data-highlighted="true"]',
              )
              ?.focus({ preventScroll: true });
          }, 0);
        }}
        overlayClassName="mail-compose-options-overlay"
      >
        <div
          className="mail-compose-options-heading"
          onPointerDown={(event) => {
            if (event.pointerType === "mouse") return;
            dragRef.current = {
              y: event.clientY,
              lastY: event.clientY,
              lastAt: performance.now(),
              velocity: 0,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || !sheetRef.current) return;
            const dy = Math.max(0, event.clientY - drag.y);
            const at = performance.now();
            drag.velocity =
              (event.clientY - drag.lastY) / Math.max(1, at - drag.lastAt);
            drag.lastY = event.clientY;
            drag.lastAt = at;
            sheetRef.current.style.transition = "none";
            sheetRef.current.style.transform = `translate3d(0, ${dy / (1 + dy / 480)}px, 0)`;
          }}
          onPointerUp={(event) => {
            const drag = dragRef.current;
            dragRef.current = null;
            if (!drag || !sheetRef.current) return;
            const dy = Math.max(0, event.clientY - drag.y);
            sheetRef.current.style.transition =
              "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";
            if (dy > 110 || drag.velocity > 0.55) onOpenChange(false);
            else sheetRef.current.style.transform = "translate3d(0, 0, 0)";
          }}
          onPointerCancel={() => {
            dragRef.current = null;
            if (sheetRef.current) {
              sheetRef.current.style.transition =
                "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";
              sheetRef.current.style.transform = "translate3d(0, 0, 0)";
            }
          }}
        >
          <Button
            aria-label="Close Remind Me"
            className="mail-reminder-close"
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            <IconX aria-hidden="true" size={18} />
          </Button>
          <DialogTitle className="mail-compose-options-title">
            {labels.title}
          </DialogTitle>
          <span className="mail-reminder-heading-spacer" />
          {onClear && labels.clear ? (
            <Button
              disabled={isApplying || readOnly}
              className="ml-auto h-6 px-2 text-xs"
              onClick={() => void clearReminder()}
              type="button"
              variant="ghost"
            >
              {labels.clear}
            </Button>
          ) : null}
        </div>
        <div className="mail-compose-options-divider" />
        <div className="mail-compose-options-query mail-compose-options-query--remind-me">
          <Input
            aria-activedescendant={
              activeIndex >= 0 && visibleOptions[activeIndex]
                ? `mail2-reminder-option-${visibleOptions[activeIndex].id}`
                : undefined
            }
            aria-controls="mail2-reminder-options"
            aria-label={labels.title}
            autoFocus
            className="mail-compose-options-input"
            disabled={isApplying}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setHighlightedIndex(0);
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

              if (event.key === "Escape" && noModifiers && query.length > 0) {
                event.preventDefault();
                event.stopPropagation();
                setQuery("");
                setHighlightedIndex(0);
                setActionError(null);
                return;
              }
              if (isDown || isUp) {
                event.preventDefault();
                if (!visibleOptions.length) return;
                const direction = isDown ? 1 : -1;
                setHighlightedIndex(
                  (index) =>
                    (index + direction + visibleOptions.length) %
                    visibleOptions.length,
                );
              } else if (
                event.key === "Tab" &&
                noModifiers &&
                !readOnly &&
                !isApplying &&
                visibleOptions.length > 0
              ) {
                event.preventDefault();
                ruleTriggerRef.current?.focus();
                setRuleMenuOpen(true);
              } else if (
                event.key === "ArrowRight" &&
                noModifiers &&
                !readOnly &&
                !isApplying &&
                visibleOptions.length > 0 &&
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
                if (event.repeat) return;
                const option =
                  activeIndex >= 0 ? visibleOptions[activeIndex] : undefined;
                if (option) void selectOption(option);
              }
            }}
            placeholder={labels.hint}
            value={query}
          />
          <DropdownMenu open={ruleMenuOpen} onOpenChange={setRuleMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                ref={ruleTriggerRef}
                aria-label={
                  replyRule === "if-no-reply"
                    ? labels.ifNoReply
                    : labels.regardless
                }
                className="mail-compose-options-condition h-auto px-0"
                disabled={isApplying || readOnly}
                type="button"
                variant="ghost"
              >
                <span className="mail-compose-options-condition-label">
                  {replyRule === "if-no-reply"
                    ? labels.ifNoReply
                    : labels.regardless}
                </span>
                <IconChevronDown
                  aria-hidden="true"
                  className="mail-compose-options-condition-icon size-4"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup
                onValueChange={changeReplyRule}
                value={replyRule}
              >
                {replyRuleOptions.map(({ value, label }) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <div
            className="mail-reminder-mobile-rules"
            aria-label="Reminder condition"
          >
            {(
              [
                ["if-no-reply", labels.ifNoReply],
                ["regardless", labels.regardless],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                aria-pressed={replyRule === value}
                className="mail-reminder-mobile-rule"
                disabled={isApplying || readOnly}
                onClick={() => changeReplyRule(value)}
                type="button"
                variant="ghost"
              >
                <span>{label}</span>
                {replyRule === value ? (
                  <IconCheck size={17} aria-hidden="true" />
                ) : null}
              </Button>
            ))}
          </div>
        </div>
        {actionError ? (
          <p className="px-4 py-2 text-sm text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}
        <div
          id="mail2-reminder-options"
          aria-label={labels.title}
          className="mail-compose-options-list"
          role="listbox"
        >
          {visibleOptions.length ? (
            visibleOptions.map((option, index) => {
              const highlighted = activeIndex === index;
              const lastUsedSeparator = option.label.indexOf(": ");
              const label =
                option.id === "last-used-reminder"
                  ? (lastUsedSeparator === -1
                      ? option.label
                      : option.label.slice(0, lastUsedSeparator)
                    ).toLocaleLowerCase(locale)
                  : option.label;
              return (
                <Button
                  key={option.id}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  id={`mail2-reminder-option-${option.id}`}
                  aria-selected={highlighted}
                  className="mail-compose-options-item"
                  data-highlighted={highlighted ? "true" : undefined}
                  disabled={isApplying || readOnly}
                  onClick={() => void selectOption(option)}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  role="option"
                  type="button"
                  variant="ghost"
                >
                  <i className="mail-reminder-option-icon" aria-hidden="true">
                    {option.label.toLowerCase().includes("desktop") ? (
                      <IconDeviceDesktop size={18} />
                    ) : (
                      <IconClock size={17} />
                    )}
                  </i>
                  <span>{label}</span>
                  <span className="mail-compose-options-date">
                    {option.date}
                  </span>
                  <IconChevronRight
                    className="mail-reminder-option-chevron"
                    size={16}
                    aria-hidden="true"
                  />
                </Button>
              );
            })
          ) : (
            <div
              className="mail-compose-options-item"
              role="option"
              aria-disabled="true"
            >
              <span>{labels.noResults}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
