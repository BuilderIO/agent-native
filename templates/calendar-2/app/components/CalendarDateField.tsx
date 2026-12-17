import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import { IconCalendarEvent } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import "./CalendarTimeCombobox.css";

import {
  normalizeNativeDigits,
  shiftDateKey,
} from "@/components/calendar-date-parse";
import {
  EditorPopoverContent,
  FieldPopover as Popover,
  FieldAnchor as PopoverAnchor,
} from "@/components/CalendarEventEditorLayer";
import { MiniMonth, shiftMonth } from "@/components/CalendarMiniMonth";
import { Input } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import {
  calendarDateFieldLabel,
  displayDateLabel,
} from "@/lib/calendar-date-label";
import { parseCalendarDateQuery } from "@/lib/calendar-date-query";
import {
  calendarPreferredLocale,
  dateKey,
  parseDateKey,
} from "@/lib/calendar-dates";

// Matches the layer's CSS width; placement uses it to decide whether it fits left of the editor.
const DATE_LAYER_WIDTH = 252;

interface CalendarDateFieldProps {
  /** Selected day as `YYYY-MM-DD`. */
  value: string;
  ariaLabel: string;
  placeholder?: string;
  weekStartsOn: CalendarWeekStartsOn;
  includeYear?: boolean;
  leadingIcon?: boolean;
  retainFocusOnCommit?: boolean;
  disabled?: boolean;
  onSelectDate: (date: string) => void;
}

const MIN_TYPED_LENGTH = 3;

export function CalendarDateField({
  value,
  ariaLabel,
  placeholder,
  weekStartsOn,
  includeYear = false,
  leadingIcon = false,
  retainFocusOnCommit = false,
  disabled,
  onSelectDate,
}: CalendarDateFieldProps) {
  const DateInput = useIsHouseSkin() ? Input : "input";
  const inputRef = useRef<HTMLInputElement | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const skipBlurRef = useRef(false);
  const selectFrameRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const shownKey = pending ?? value;
  const shownDate = parseDateKey(shownKey) ?? new Date();
  const [visibleMonth, setVisibleMonth] = useState(shownDate);

  useEffect(() => {
    return () => {
      if (selectFrameRef.current !== null) {
        cancelAnimationFrame(selectFrameRef.current);
        selectFrameRef.current = null;
      }
    };
  }, []);

  const scheduleSelect = () => {
    if (selectFrameRef.current !== null) {
      cancelAnimationFrame(selectFrameRef.current);
    }
    selectFrameRef.current = requestAnimationFrame(() => {
      selectFrameRef.current = null;
      const input = inputRef.current;
      if (input && input.ownerDocument.activeElement === input) input.select();
    });
  };

  useEffect(() => {
    if (open) setVisibleMonth(parseDateKey(pending ?? value) ?? new Date());
  }, [open, pending, value]);

  const accessibleDate = calendarDateFieldLabel(shownDate, {
    includeYear,
  });

  const settle = () => {
    setText(null);
    setPending(null);
    setOpen(false);
  };

  const commit = (key: string | null) => {
    if (key && key !== value) onSelectDate(key);
    settle();
  };

  const preview = (key: string) => {
    const date = parseDateKey(key);
    if (!date) return;
    setPending(key);
    setText(displayDateLabel(date));
    setOpen(true);
    scheduleSelect();
  };

  return (
    <Popover open={open && !disabled}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="calendar-event-editor-date-field">
          {leadingIcon ? (
            <IconCalendarEvent size={15} aria-hidden="true" />
          ) : null}
          <DateInput
            ref={inputRef}
            className="calendar-event-editor-date-trigger"
            data-leading-icon={leadingIcon}
            type="text"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-label={
              accessibleDate ? `${ariaLabel}, ${accessibleDate}` : ariaLabel
            }
            aria-haspopup="grid"
            aria-expanded={open}
            placeholder={placeholder}
            value={text ?? displayDateLabel(parseDateKey(value) ?? new Date())}
            disabled={disabled}
            onFocus={() => {
              setOpen(true);
              scheduleSelect();
            }}
            onClick={() => {
              if (retainFocusOnCommit && !open) {
                setOpen(true);
                scheduleSelect();
              }
            }}
            onChange={(change) => {
              if (retainFocusOnCommit) setOpen(true);
              const next = change.target.value;
              // A new edit is a new commit: drop any skip flag left by a
              // previous Enter so the next blur commits this value (row 605).
              skipBlurRef.current = false;
              setText(next);
              if (next.length >= MIN_TYPED_LENGTH) {
                const now = new Date();
                const parsed = parseCalendarDateQuery(
                  normalizeNativeDigits(next),
                  dateKey(now),
                  calendarPreferredLocale(),
                  now.getHours(),
                );
                setPending(parsed ? dateKey(parsed) : null);
              } else {
                setPending(null);
              }
            }}
            onBlur={() => {
              if (skipBlurRef.current) {
                skipBlurRef.current = false;
                return;
              }
              commit(text !== null ? pending : null);
            }}
            onKeyDown={(key) => {
              if (key.nativeEvent.isComposing || key.keyCode === 229) return;
              if (key.key === "ArrowDown" || key.key === "ArrowUp") {
                key.preventDefault();
                preview(
                  shiftDateKey(shownKey, key.key === "ArrowDown" ? 1 : -1),
                );
                return;
              }
              if (key.key === "Enter") {
                key.preventDefault();
                key.stopPropagation();
                if (retainFocusOnCommit && open) {
                  commit(pending);
                  scheduleSelect();
                  return;
                }
                skipBlurRef.current = true;
                commit(pending);
                // Always blur so this Enter consumes its own skip flag; a
                // focused-open Enter used to leave the flag set and the next
                // typed date was discarded on blur (row 605).
                key.currentTarget.blur();
                return;
              }
              if (key.key === "Escape") {
                if (retainFocusOnCommit && !open) {
                  key.currentTarget.blur();
                  return;
                }
                key.preventDefault();
                key.stopPropagation();
                if (open) {
                  settle();
                  return;
                }
                skipBlurRef.current = true;
                settle();
                key.currentTarget.blur();
              }
            }}
          />
        </div>
      </PopoverAnchor>
      <EditorPopoverContent
        anchorRef={anchorRef}
        width={DATE_LAYER_WIDTH}
        className="calendar-event-date-picker !animate-none"
        role="presentation"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (
            event.target instanceof Node &&
            inputRef.current?.contains(event.target)
          ) {
            event.preventDefault();
          }
        }}
        onMouseDown={(event) => event.preventDefault()}
      >
        <MiniMonth
          date={visibleMonth}
          selectedDate={shownDate}
          mode="day"
          weekStartsOn={weekStartsOn}
          arrows="horizontal"
          hideCurrentMonthTitle={false}
          onToday={() => setVisibleMonth(new Date())}
          onSelectDate={(date) => {
            skipBlurRef.current = true;
            commit(dateKey(date));
            inputRef.current?.focus();
            scheduleSelect();
            skipBlurRef.current = false;
          }}
          onPrevious={() => setVisibleMonth((date) => shiftMonth(date, -1))}
          onNext={() => setVisibleMonth((date) => shiftMonth(date, 1))}
        />
      </EditorPopoverContent>
    </Popover>
  );
}
