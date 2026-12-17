import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { type CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import {
  IconArrowBackUp,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
} from "@tabler/icons-react";
import { Fragment, useId, useLayoutEffect, useRef, useState } from "react";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { Button } from "@/components/ui/button";
import {
  addDays,
  calendarPreferredLocale,
  dateKey,
  startOfWeek,
  visibleDays,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import { formatGregorianDate } from "@/lib/calendar-gregorian-locale";
import { calendarIsoWeekNumber } from "@/lib/calendar-view-settings";
import { calendarMiniWeekdayLabels } from "@/lib/calendar-weekday-label";
export function MiniMonth({
  date,
  selectedDate,
  visibleDates,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  todayDateKey = dateKeyAtTimeZone(new Date(), timeZone),
  mode,
  weekStartsOn = 0,
  showWeekends = true,
  hiddenWeekdays = [],
  showWeekNumbers = false,
  onSelectDate,
  onToday,
  hideCurrentMonthTitle = Boolean(onToday),
  arrows = "vertical",
  label,
  onPrevious,
  onNext,
}: {
  date: Date;
  selectedDate?: Date | null;
  visibleDates?: Date[];
  timeZone?: string;
  todayDateKey?: string;
  mode: CalendarViewMode;
  weekStartsOn?: CalendarWeekStartsOn;
  showWeekends?: boolean | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
  showWeekNumbers?: boolean;
  onSelectDate: (date: Date) => void;
  onToday?: () => void;
  hideCurrentMonthTitle?: boolean;
  arrows?: "vertical" | "horizontal";
  label?: string;
  onPrevious?: () => void;
  onNext?: () => void;
}) {
  const t = useT();
  const selectedDateForHighlight = selectedDate ?? date;
  const gridWeekStartsOn = weekStartsOn;
  const isCurrentMonth = dateKey(date).slice(0, 7) === todayDateKey.slice(0, 7);
  const gridStart = startOfWeek(
    new Date(date.getFullYear(), date.getMonth(), 1),
    gridWeekStartsOn,
  );
  const days = Array.from({ length: 42 }, (_, index) =>
    addDays(gridStart, index),
  );
  const selectedDateKey =
    selectedDate === null ? null : dateKey(selectedDateForHighlight);
  const [focusedDateKey, setFocusedDateKey] = useState(
    selectedDateKey ?? dateKey(date),
  );
  const [gridHasFocus, setGridHasFocus] = useState(false);
  const pendingFocusKey = useRef<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const selectedDescriptionId = useId();
  const navigationDescriptionId = useId();
  const dayKeys = new Set(days.map(dateKey));
  const tabStopKey =
    gridHasFocus && dayKeys.has(focusedDateKey)
      ? focusedDateKey
      : selectedDateKey && dayKeys.has(selectedDateKey)
        ? selectedDateKey
        : dateKey(date);
  useLayoutEffect(() => {
    const key = pendingFocusKey.current;
    if (!key) return;
    const target = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${key}"]`,
    );
    if (target) {
      pendingFocusKey.current = null;
      target.focus();
    }
  });
  const range =
    mode === "month"
      ? []
      : (visibleDates ??
        visibleDays(
          mode,
          selectedDateForHighlight,
          weekStartsOn,
          false,
          showWeekends,
          hiddenWeekdays,
        ));
  const rangeKeys = new Set(range.map(dateKey));
  const labels = calendarMiniWeekdayLabels(
    Array.from({ length: 7 }, (_, index) => (gridWeekStartsOn + index) % 7),
    calendarPreferredLocale(),
  );
  return (
    <section
      className={
        onToday ? "calendar-mini calendar-mini-sidebar" : "calendar-mini"
      }
      aria-label={label ?? t("calendarStudio.miniMonth")}
    >
      <div className="calendar-mini-head">
        <span
          data-title-hidden={
            hideCurrentMonthTitle && isCurrentMonth ? true : undefined
          }
        >
          {formatGregorianDate(date, { month: "long", year: "numeric" })}
        </span>
        <TooltipProvider>
          <div className="calendar-mini-controls">
            {onToday && !isCurrentMonth ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    className="calendar-icon-button calendar-mini-control-button"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onToday}
                    aria-label={t("calendarStudio.goBackToToday")}
                  >
                    <IconArrowBackUp size={16} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("calendarStudio.goBackToToday")}
                </TooltipContent>
              </Tooltip>
            ) : null}
            {onPrevious ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    className="calendar-icon-button calendar-mini-control-button"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onPrevious}
                    aria-label={t("calendarStudio.goToPreviousMonth")}
                  >
                    {arrows === "horizontal" ? (
                      <IconChevronLeft size={14} />
                    ) : (
                      <IconChevronUp size={14} />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("calendarStudio.goToPreviousMonth")}
                </TooltipContent>
              </Tooltip>
            ) : null}
            {onNext ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    className="calendar-icon-button calendar-mini-control-button"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onNext}
                    aria-label={t("calendarStudio.goToNextMonth")}
                  >
                    {arrows === "horizontal" ? (
                      <IconChevronRight size={14} />
                    ) : (
                      <IconChevronDown size={14} />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("calendarStudio.goToNextMonth")}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </TooltipProvider>
      </div>
      <span className="sr-only" id={selectedDescriptionId}>
        {t("calendarStudio.miniMonthSelectedDate")}
      </span>
      <span className="sr-only" id={navigationDescriptionId}>
        {t("calendarStudio.miniMonthKeyboardHelp")}
      </span>
      <div
        className="calendar-mini-grid"
        data-week-numbers={showWeekNumbers}
        ref={gridRef}
        onFocusCapture={() => setGridHasFocus(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setGridHasFocus(false);
          }
        }}
      >
        {showWeekNumbers ? (
          <span aria-hidden="true" className="calendar-mini-label" />
        ) : null}
        {labels.map((label, index) => (
          <span className="calendar-mini-label" key={index}>
            {label}
          </span>
        ))}
        {days.map((day, index) => {
          const dayKey = dateKey(day);
          const isInSelectedWeek = rangeKeys.has(dayKey);
          const isRangeStart =
            isInSelectedWeek && !rangeKeys.has(dateKey(addDays(day, -1)));
          const isRangeEnd =
            isInSelectedWeek && !rangeKeys.has(dateKey(addDays(day, 1)));
          const isSelectedDay = dayKey === selectedDateKey;
          const weekEnd = index % 7 === 0 ? days[index + 6] : undefined;
          const weekNumber =
            showWeekNumbers && weekEnd ? calendarIsoWeekNumber(weekEnd) : null;
          return (
            <Fragment key={dayKey}>
              {weekNumber === null ? null : (
                <span
                  aria-label={t("calendarStudio.weekNumber", {
                    week: weekNumber,
                  })}
                  className="calendar-mini-week-number"
                >
                  {weekNumber}
                </span>
              )}
              <button
                className="calendar-mini-day"
                data-date={dayKey}
                data-today={dayKey === todayDateKey}
                data-week-row={Math.floor(index / 7)}
                data-outside={day.getMonth() !== date.getMonth()}
                data-selected={isSelectedDay}
                data-in-week={isInSelectedWeek}
                data-range-start={isRangeStart}
                data-range-end={isRangeEnd}
                type="button"
                tabIndex={dayKey === tabStopKey ? 0 : -1}
                aria-current={dayKey === todayDateKey ? "date" : undefined}
                aria-describedby={
                  isSelectedDay
                    ? `${selectedDescriptionId} ${navigationDescriptionId}`
                    : navigationDescriptionId
                }
                onFocus={() => setFocusedDateKey(dayKey)}
                onKeyDown={(event) => {
                  const offset =
                    event.key === "ArrowLeft"
                      ? -1
                      : event.key === "ArrowRight"
                        ? 1
                        : event.key === "ArrowUp"
                          ? -7
                          : event.key === "ArrowDown"
                            ? 7
                            : event.key === "Home"
                              ? -(index % 7)
                              : event.key === "End"
                                ? 6 - (index % 7)
                                : null;
                  if (offset === null) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const nextKey = dateKey(addDays(day, offset));
                  const target =
                    gridRef.current?.querySelector<HTMLButtonElement>(
                      `[data-date="${nextKey}"]`,
                    );
                  if (target) target.focus();
                  else {
                    const changeMonth = offset < 0 ? onPrevious : onNext;
                    if (!changeMonth) return;
                    pendingFocusKey.current = nextKey;
                    changeMonth();
                  }
                }}
                onClick={() => onSelectDate(day)}
                aria-label={formatGregorianDate(day, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              >
                <span
                  className="calendar-mini-day-number"
                  style={{ pointerEvents: "none" }}
                >
                  {formatGregorianDate(day, { day: "numeric" })}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

export function shiftMonth(date: Date, offset: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth() + offset, 1);
  const lastDay = new Date(
    next.getFullYear(),
    next.getMonth() + 1,
    0,
  ).getDate();
  next.setDate(Math.min(date.getDate(), lastDay));
  return next;
}
