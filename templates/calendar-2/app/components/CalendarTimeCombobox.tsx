import { useT } from "@agent-native/core/client/i18n";
import { PopoverPopup } from "@/components/ui/base-ui/popover";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import { IconClock } from "@tabler/icons-react";
import type { ReactNode, RefObject } from "react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  availabilityTimeSlots,
  endTimeSlots,
  expirationTimeSlots,
  inputFromWallMinutes,
  nudgePrecisionForKey,
  nudgeTime,
  startTimeSlots,
  suggestTimes,
  wallMinutesFromInput,
  type TimeSuggestionOptions,
  type WallMinutes,
} from "@/components/calendar-time-suggest";

import "./CalendarTimeCombobox.css";

import {
  EditorPopoverContent,
  FieldPopover as Popover,
  FieldAnchor as PopoverAnchor,
} from "@/components/CalendarEventEditorLayer";
import { Input as HouseInput } from "@/components/house/forms";
import { useCalendarHouseSurface } from "@/components/house/kit";
import { Input } from "@/components/ui/input";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import { formatDurationUnderDay } from "@/lib/duration-format";

import {
  loadReferenceTimePicker,
  type ReferenceTimePickerComponent,
  type ReferenceTimePickerMode,
} from "./time-picker-adapter";

/**
 * Which wall-minute reading the typed clock and the nudge slots are measured against.
 *
 * This field's own value always wins: a value carries its own DATE, and deriving the clock from the other
 * field's day silently moved a multi-day event's end onto the start's date (CEN-calendar-2-038). The other
 * field stays available as the duration base, which is a different question.
 */
export function endClockReference(input: {
  valueWall: number | null;
  relativeWall: number | null;
}): number | null {
  return input.valueWall ?? input.relativeWall;
}

let loadedTimePicker: ReferenceTimePickerComponent | null = null;

const timePickerViewportQuery =
  "(max-width: 1100px) and (orientation: portrait) and (pointer: coarse), (min-width: 769px) and (max-width: 960px) and (orientation: portrait) and (pointer: fine)";

function usesTimePickerDialog() {
  return (
    loadReferenceTimePicker !== null &&
    window.matchMedia(timePickerViewportQuery).matches
  );
}

// Matches the layer's CSS width; placement uses it to decide whether it fits left of the editor.
const TIME_LAYER_WIDTH = 200;

type EndMenuAnchor = {
  start: string;
  end: string;
};

interface CalendarTimeComboboxProps {
  /** The field's own time as a `YYYY-MM-DDTHH:mm` wall-clock string. */
  value: string;
  suggestionAnchor?: string | undefined;
  /** Availability suggestions follow the booking length. Typed times stay exact. */
  slotMinutes?: number | undefined;
  slotStart?: string | undefined;
  includeEndOfDay?: boolean;
  /** End field: the start the list, typed times and durations count from. */
  relativeTo?: string;
  preferSameDayEnd?: boolean;
  hourCycle?: CalendarHourCycle | undefined;
  ariaLabel: string;
  describedBy?: string | undefined;
  placeholder?: string;
  icon?: ReactNode;
  className?: string;
  invalid?: boolean | undefined;
  /** Text shown while the field is idle and not editing. */
  idleText: string;
  /** Size inline time fields to the displayed value, including uncommitted edits. */
  fitText?: boolean;
  /** Short trailing duration, e.g. `1h30m`. */
  detail?: string;
  /** The field text the trailing detail sits after; measured in the input's own font. */
  detailAfterText?: string;
  disabled?: boolean;
  readOnly?: boolean;
  takeEndMenuAnchor?: () => EndMenuAnchor | null;
  onCommit: (next: string, nextFocus?: EventTarget | null) => void;
  onInvalidChange?: (invalid: boolean) => void;
}

function wallFormatter(hourCycle?: CalendarHourCycle, showFullHour = false) {
  return (minutes: WallMinutes) => {
    const date = new Date(minutes * 60_000);
    return cachedDateTimeFormat(calendarPreferredLocale(), {
      hour: showFullHour ? "2-digit" : "numeric",
      ...(hourCycle ? { hourCycle } : {}),
      ...(showFullHour || date.getUTCMinutes() ? { minute: "2-digit" } : {}),
      timeZone: "UTC",
    }).format(date);
  };
}

function prefers24Hour(hourCycle?: CalendarHourCycle): boolean {
  const cycle =
    hourCycle ??
    (
      cachedDateTimeFormat(calendarPreferredLocale(), {
        hour: "numeric",
      }).resolvedOptions() as { hourCycle?: string }
    ).hourCycle;
  return cycle === "h23" || cycle === "h24";
}

function AvailabilityTimePopover({
  anchor,
  children,
}: {
  anchor: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const surface = useCalendarHouseSurface("popover", "popover.surface");
  return (
    <PopoverPopup
      {...surface}
      data-app-theme="design"
      className="availability-time-popup"
      role="presentation"
      anchor={() =>
        anchor.current?.closest(".weekly-availability-range") ?? anchor.current
      }
      align="start"
      padding="1"
      width={168}
      initialFocus={false}
      finalFocus={false}
      onMouseDown={(event) => event.preventDefault()}
    >
      {children}
    </PopoverPopup>
  );
}

export function CalendarTimeCombobox({
  value,
  suggestionAnchor,
  slotMinutes,
  slotStart,
  includeEndOfDay = false,
  relativeTo,
  preferSameDayEnd = false,
  hourCycle,
  ariaLabel,
  describedBy,
  placeholder,
  icon,
  className,
  invalid = false,
  idleText,
  fitText,
  detail,
  detailAfterText,
  disabled,
  readOnly,
  takeEndMenuAnchor,
  onCommit,
  onInvalidChange,
}: CalendarTimeComboboxProps) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [listNode, setListNode] = useState<HTMLDivElement | null>(null);
  const skipBlurCommitRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [typed, setTyped] = useState(false);
  const [openingMenu, setOpeningMenu] = useState<{
    start: WallMinutes;
    end: WallMinutes;
    slots: WallMinutes[];
  } | null>(null);
  const [highlighted, setHighlighted] = useState(-1);
  const listboxId = useId();
  const [preview, setPreview] = useState<WallMinutes | null>(null);
  const [picker, setPicker] = useState<ReferenceTimePickerMode | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const valueWall = wallMinutesFromInput(value);
  const suggestionAnchorWall = suggestionAnchor
    ? wallMinutesFromInput(suggestionAnchor)
    : null;
  const suggestionReferenceWall = valueWall ?? suggestionAnchorWall;
  const relativeWall = relativeTo ? wallMinutesFromInput(relativeTo) : null;
  const slotStartWall = slotStart ? wallMinutesFromInput(slotStart) : null;
  const format = useMemo(
    () =>
      wallFormatter(
        hourCycle,
        Boolean(slotMinutes) && prefers24Hour(hourCycle),
      ),
    [hourCycle, slotMinutes],
  );

  // The clock is read against THIS field's own day, not the other field's.
  // An end on Nov 18 typed as `11am` used to resolve against the start's Nov 16 day, so a multi-day
  // event was silently shortened (CEN-calendar-2-038). `relativeTo` still anchors DURATIONS.
  const clockReference = endClockReference({ valueWall, relativeWall });
  const slots = useMemo(() => {
    if (suggestionReferenceWall === null) return [];
    if (slotMinutes && includeEndOfDay)
      return expirationTimeSlots(suggestionReferenceWall, slotMinutes);
    if (slotMinutes)
      return availabilityTimeSlots(
        suggestionReferenceWall,
        slotMinutes,
        slotStartWall,
      );
    return relativeWall !== null
      ? endTimeSlots(clockReference ?? suggestionReferenceWall, relativeWall)
      : startTimeSlots(suggestionReferenceWall);
  }, [
    clockReference,
    relativeWall,
    suggestionReferenceWall,
    slotMinutes,
    slotStartWall,
    includeEndOfDay,
  ]);

  const openingSlots = openingMenu?.slots ?? slots;
  const suggestions = useMemo(() => {
    if (!typed || draft === null || suggestionReferenceWall === null)
      return openingSlots;
    const options: TimeSuggestionOptions = {
      reference: clockReference ?? suggestionReferenceWall,
      format24Hour: prefers24Hour(hourCycle),
      preferSameDayEnd,
    };
    if (relativeWall !== null) {
      options.durationRelativeTo = relativeWall;
    }
    return suggestTimes(draft, options);
  }, [
    clockReference,
    draft,
    hourCycle,
    preferSameDayEnd,
    relativeWall,
    openingSlots,
    suggestionReferenceWall,
    typed,
  ]);

  const window = useMemo(
    () => ({
      min: slots[0] ?? suggestionReferenceWall ?? 0,
      max: slots[slots.length - 1] ?? suggestionReferenceWall ?? 0,
    }),
    [slots, suggestionReferenceWall],
  );

  // Availability measures the whole window from this row's actual start.
  // Keep the typed-time parser's reference independent of that display.
  const durationStart = slotMinutes
    ? slotStartWall
    : (openingMenu?.start ?? relativeWall);
  const durationDetail = (time: WallMinutes) =>
    durationStart === null || (slotMinutes && time <= durationStart)
      ? undefined
      : formatDurationUnderDay(Math.ceil(time - durationStart), t, {
          short: true,
          typographic: true,
        });

  const reset = (preserveDraft = false) => {
    if (!preserveDraft) setDraft(null);
    setTyped(false);
    setPreview(null);
    setOpeningMenu(null);
    setHighlighted(-1);
    setOpen(false);
    setPicker(null);
  };

  const commit = (
    next: WallMinutes | undefined,
    nextFocus?: EventTarget | null,
  ) => {
    if (next === undefined && typed && onInvalidChange) {
      onInvalidChange(true);
      reset(true);
      return;
    }
    if (next !== undefined) onInvalidChange?.(false);
    if (next !== undefined && next !== valueWall) {
      const nextValue = inputFromWallMinutes(next);
      if (nextFocus) onCommit(nextValue, nextFocus);
      else onCommit(nextValue);
    }
    reset(next === undefined && Boolean(onInvalidChange && invalid));
  };

  const selectAfterLayout = () => {
    requestAnimationFrame(() => {
      const input = inputRef.current;
      // select can refocus a field after Escape or a fast Tab.
      if (
        input &&
        (!slotMinutes || input.ownerDocument.activeElement === input)
      )
        input.select();
    });
  };

  const openList = () => {
    if (suggestionReferenceWall === null) return;
    if (!onInvalidChange || !invalid) setDraft(null);
    setTyped(false);
    const anchor = takeEndMenuAnchor?.();
    if (usesTimePickerDialog()) {
      setHighlighted(-1);
      setPicker("clock");
      return;
    }
    const openingStart = anchor ? wallMinutesFromInput(anchor.start) : null;
    const openingEnd = anchor ? wallMinutesFromInput(anchor.end) : null;
    const nextMenu =
      openingStart !== null && openingEnd !== null
        ? {
            start: openingStart,
            end: openingEnd,
            slots: endTimeSlots(openingEnd, openingStart),
          }
        : null;
    setOpeningMenu(nextMenu);
    const selected = nextMenu?.end ?? valueWall;
    setHighlighted(
      selected === null ? -1 : (nextMenu?.slots ?? slots).indexOf(selected),
    );
    setOpen(true);
    if (slotMinutes) {
      selectAfterLayout();
      return;
    }
    inputRef.current?.select();
    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (
        input &&
        input.ownerDocument.activeElement === input &&
        input.value === idleText
      )
        input.select();
    });
  };

  const highlightedWall = () => {
    if (preview !== null) return preview;
    if (typed && highlighted <= 0 && draft?.trim() === "") return undefined;
    return suggestions[highlighted];
  };

  const [TimePicker, setTimePicker] = useState(() => loadedTimePicker);
  useEffect(() => {
    if (TimePicker || !usesTimePickerDialog()) return;
    void loadReferenceTimePicker?.().then((module) => {
      loadedTimePicker = module.default;
      setTimePicker(() => module.default);
    });
  }, [TimePicker]);

  const leaveField = () => {
    const input = inputRef.current;
    const active = document.activeElement;
    if (!input) return;
    if (active !== input && !dialogRef.current?.contains(active)) return;
    if (active === input) skipBlurCommitRef.current = true;
    const form = input.closest("form");
    if (!form) return input.blur();
    form.tabIndex = -1;
    form.focus({ preventScroll: true });
  };

  const closePicker = () => {
    onInvalidChange?.(false);
    leaveField();
    reset();
  };

  const confirmPicker = (minuteOfDay: number) => {
    const base = valueWall ?? suggestionReferenceWall;
    if (base === null) return closePicker();
    const sameDay = Math.floor(base / 1440) * 1440 + minuteOfDay;
    const next =
      relativeWall !== null && sameDay <= relativeWall
        ? sameDay + 1440
        : sameDay;
    if (next !== valueWall) onCommit(inputFromWallMinutes(next));
    closePicker();
  };

  const pickerWall = highlightedWall() ?? suggestionReferenceWall;

  useEffect(() => {
    if (!open) return;
    const list = listNode;
    if (!list) return;
    let row = list.querySelector<HTMLElement>('[data-highlighted="true"]');
    // A new duration can leave the saved end between slots. Scroll near it
    // without selecting a different time or committing on focus.
    if (
      !row &&
      slotMinutes &&
      !typed &&
      suggestions.length &&
      suggestionReferenceWall !== null
    ) {
      const next = suggestions.findIndex(
        (time) => time >= suggestionReferenceWall,
      );
      row = list
        .querySelectorAll<HTMLElement>('[role="option"]')
        .item(next < 0 ? suggestions.length - 1 : next);
    }
    if (!row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    const listBottom = list.scrollTop + list.clientHeight;
    if (
      top >= list.scrollTop &&
      bottom <= listBottom &&
      (!slotMinutes || list.scrollTop > 0)
    )
      return;
    list.scrollTop = Math.max(
      0,
      top - (list.clientHeight - row.offsetHeight) / 2,
    );
  }, [
    open,
    highlighted,
    suggestions,
    listNode,
    slotMinutes,
    typed,
    suggestionReferenceWall,
  ]);

  useLayoutEffect(() => {
    if (openingMenu && preview === null) inputRef.current?.select();
  }, [openingMenu, idleText, preview]);

  const text = draft ?? idleText;
  const TimeInput = fitText || includeEndOfDay ? HouseInput : Input;

  // oracle-change(templates/calendar-2/app/components/CalendarTimeCombobox.detail-remeasure.spec.tsx): the duration now follows the end time through CSS flex layout, so no JS remeasure is left to test.
  const popupVisible = open && suggestions.length > 0 && !readOnly;

  const listbox = (
    <div
      ref={setListNode}
      id={listboxId}
      role="listbox"
      aria-label={ariaLabel}
      className="calendar-time-combobox-list"
    >
      {popupVisible
        ? suggestions.map((time, index) => {
            const detailText = durationDetail(time);
            return (
              <div
                key={time}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={time === (openingMenu?.end ?? valueWall)}
                data-highlighted={index === highlighted ? "true" : undefined}
                className="calendar-time-combobox-item"
                onMouseMove={() => {
                  if (index !== highlighted) {
                    setPreview(openingMenu ? time : null);
                    setHighlighted(index);
                  }
                }}
                onMouseDown={(event) => {
                  event.preventDefault();
                  skipBlurCommitRef.current = true;
                  commit(time);
                  inputRef.current?.blur();
                }}
              >
                <span className="calendar-time-combobox-title">
                  {format(time)}
                </span>
                {detailText ? (
                  <span className="calendar-time-combobox-detail">
                    {detailText}
                  </span>
                ) : null}
              </div>
            );
          })
        : null}
    </div>
  );
  return (
    <Popover open={popupVisible}>
      {TimePicker && picker && !readOnly && pickerWall !== null ? (
        <TimePicker
          mode={picker}
          minuteOfDay={((pickerWall % 1440) + 1440) % 1440}
          dialogRef={dialogRef}
          onModeChange={setPicker}
          onConfirm={confirmPicker}
          onCancel={closePicker}
          onBlurOutside={(next) => {
            if (next === inputRef.current) return;
            if (next instanceof Node && dialogRef.current?.contains(next))
              return;
            if (onInvalidChange && typed) commit(highlightedWall());
            else reset(Boolean(onInvalidChange && invalid));
          }}
        />
      ) : null}
      <PopoverAnchor asChild>
        <div
          ref={anchorRef}
          data-time-picker={picker ?? undefined}
          data-time-text={fitText ? text : undefined}
          data-idle-text={fitText ? idleText : undefined}
          className={["calendar-event-editor-time-field", className]
            .filter(Boolean)
            .join(" ")}
        >
          {icon === null
            ? null
            : (icon ?? <IconClock size={15} aria-hidden="true" />)}
          <TimeInput
            ref={inputRef}
            className="calendar-event-editor-time-input"
            type="text"
            inputMode="text"
            autoComplete="off"
            role="combobox"
            aria-label={ariaLabel}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            aria-expanded={popupVisible}
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-controls={popupVisible ? listboxId : undefined}
            aria-activedescendant={
              popupVisible && suggestions[highlighted]
                ? `${listboxId}-${highlighted}`
                : undefined
            }
            placeholder={placeholder}
            value={text}
            disabled={disabled}
            readOnly={readOnly}
            onFocus={() => {
              if (!readOnly) openList();
            }}
            onChange={(change) => {
              setOpeningMenu(null);
              setDraft(change.target.value);
              setTyped(true);
              setPreview(null);
              setHighlighted(0);
              if (usesTimePickerDialog()) {
                setPicker("text");
                return;
              }
              setOpen(true);
            }}
            onBlur={(blur) => {
              if (dialogRef.current?.contains(blur.relatedTarget)) return;
              if (skipBlurCommitRef.current) {
                skipBlurCommitRef.current = false;
                return;
              }
              if (draft !== null && (typed || preview !== null)) {
                commit(highlightedWall(), blur.relatedTarget);
                return;
              }
              reset(Boolean(onInvalidChange && invalid));
            }}
            onKeyDown={(key) => {
              if (picker && key.key === "Tab") {
                key.preventDefault();
                commit(typed ? highlightedWall() : undefined);
                leaveField();
                return;
              }
              if (key.key === "Escape") {
                // With no list showing, Escape belongs to the surrounding editor.
                if (popupVisible || picker) {
                  key.preventDefault();
                  key.stopPropagation();
                }
                onInvalidChange?.(false);
                reset();
                skipBlurCommitRef.current = true;
                key.currentTarget.blur();
                return;
              }
              if (key.key === "Enter") {
                key.preventDefault();
                const next =
                  openingMenu && preview === null
                    ? undefined
                    : highlightedWall();
                if (picker) {
                  commit(next);
                  leaveField();
                  return;
                }
                skipBlurCommitRef.current = true;
                commit(next);
                key.currentTarget.blur();
                return;
              }
              if (key.key !== "ArrowDown" && key.key !== "ArrowUp") return;
              key.preventDefault();
              if (!open) {
                openList();
                return;
              }
              const direction = key.key === "ArrowDown" ? 1 : -1;
              if (typed) {
                const next = Math.min(
                  suggestions.length - 1,
                  Math.max(0, highlighted + direction),
                );
                setHighlighted(next);
                return;
              }
              const base =
                (openingMenu ? valueWall : highlightedWall()) ??
                valueWall ??
                suggestionAnchorWall;
              setOpeningMenu(null);
              if (base === null || base === undefined) return;
              const precision = nudgePrecisionForKey(key);
              const nudged =
                includeEndOfDay && precision === "tick" && highlighted >= 0
                  ? (slots[highlighted + direction] ?? base)
                  : nudgeTime(base, direction, window, precision, slotMinutes);
              setPreview(nudged);
              setHighlighted(slots.indexOf(nudged));
              setDraft(format(nudged));
              selectAfterLayout();
            }}
          />
          {detail && !open && !picker ? (
            <div className="calendar-event-editor-detail">
              <span
                className="calendar-event-editor-time-measure"
                aria-hidden="true"
              >
                {fitText ? text : detailAfterText}
              </span>
              <div className="calendar-event-editor-duration">{detail}</div>
            </div>
          ) : null}
        </div>
      </PopoverAnchor>
      {slotMinutes ? (
        <AvailabilityTimePopover anchor={anchorRef}>
          {listbox}
        </AvailabilityTimePopover>
      ) : (
        <EditorPopoverContent
          anchorRef={anchorRef}
          width={TIME_LAYER_WIDTH}
          className="calendar-time-combobox !animate-none"
          role="presentation"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
        >
          {listbox}
        </EditorPopoverContent>
      )}
    </Popover>
  );
}
