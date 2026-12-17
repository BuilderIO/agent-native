import { WeekdayChoice } from "@agent-native/toolkit/app/house/weekday-choice";
import type { SchedulingWindow } from "@shared/calendar-scheduling";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import {
  IconArrowRight,
  IconDots,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { useId } from "react";

import { CalendarTimeCombobox } from "@/components/CalendarTimeCombobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button, Input } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { Checkbox } from "@/components/ui/checkbox";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale, is24HourCycle } from "@/lib/calendar-dates";

import {
  canAddSchedulingWindow,
  invalidAvailabilityWeekdays,
  nextAvailableWindow,
  replaceWeekdayWindows,
} from "./availability-windows";

import "./WeeklyAvailabilityEditor.css";

export type WeeklyAvailabilityEditorDay = {
  weekday: number;
  label: string;
  shortLabel: string;
};

export type WeeklyAvailabilityEditorLabels = {
  availableDays: string;
  startTime: string;
  endTime: string;
  addTime: string;
  removeTime: string;
  timeOptions: string;
  addRange: string;
  removeFirstRange: string;
  clearDay: string;
  invalidSchedule: string;
};

const WEEKLY_TIME_ANCHOR = "2026-01-05";

export function formatAvailabilityTime(
  value: string,
  hourCycle?: CalendarHourCycle,
) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return value;
  const [, hour, minute] = match;
  if (hour === undefined || minute === undefined) return value;
  const date = new Date(Date.UTC(2026, 0, 5, Number(hour), Number(minute)));
  const locale = calendarPreferredLocale();
  const use24HourTime = is24HourCycle(locale, hourCycle);
  return cachedDateTimeFormat(locale, {
    hour: use24HourTime ? "2-digit" : "numeric",
    ...(hourCycle ? { hourCycle } : {}),
    ...(use24HourTime || minute !== "00" ? { minute: "2-digit" } : {}),
    timeZone: "UTC",
  }).format(date);
}

function AvailabilityTimeInput({
  ariaLabel,
  describedBy,
  hourCycle,
  slotMinutes,
  slotStart,
  invalid,
  onValueChange,
  value,
}: {
  ariaLabel: string;
  describedBy?: string | undefined;
  hourCycle?: CalendarHourCycle | undefined;
  slotMinutes?: number | undefined;
  slotStart?: string | undefined;
  invalid: boolean;
  onValueChange: (value: string) => void;
  value: string;
}) {
  return (
    <CalendarTimeCombobox
      ariaLabel={ariaLabel}
      className="weekly-availability-time"
      slotMinutes={slotMinutes}
      slotStart={slotStart ? `${WEEKLY_TIME_ANCHOR}T${slotStart}` : undefined}
      describedBy={describedBy}
      hourCycle={hourCycle}
      icon={null}
      idleText={formatAvailabilityTime(value, hourCycle)}
      invalid={invalid}
      onCommit={(next) => onValueChange(next.slice(11, 16))}
      value={`${WEEKLY_TIME_ANCHOR}T${value}`}
    />
  );
}

export function WeeklyAvailabilityEditor({
  value,
  weekdays,
  labels,
  hourCycle,
  slotMinutes,
  disabled = false,
  onChange,
}: {
  value: SchedulingWindow[];
  weekdays: WeeklyAvailabilityEditorDay[];
  labels: WeeklyAvailabilityEditorLabels;
  hourCycle?: CalendarHourCycle | undefined;
  slotMinutes?: number | undefined;
  disabled?: boolean;
  onChange: (windows: SchedulingWindow[]) => void;
}) {
  const house = useIsHouseSkin();
  const instanceId = useId().replace(/:/g, "");
  const invalidWeekdays = invalidAvailabilityWeekdays(value);

  return (
    <fieldset className="weekly-availability-editor" disabled={disabled}>
      <legend>{labels.availableDays}</legend>
      <div className="weekly-availability-days">
        {weekdays.map((day) => {
          const dayWindows = value.filter(
            (window) => window.weekday === day.weekday,
          );
          const choice = {
            checked: dayWindows.length > 0,
            disabled:
              disabled ||
              (dayWindows.length === 0 && !canAddSchedulingWindow(value)),
            onCheckedChange: (checked: boolean | "indeterminate") => {
              const defaultWindow =
                checked === true
                  ? nextAvailableWindow(value, day.weekday)
                  : null;
              const nextWindows = defaultWindow === null ? [] : [defaultWindow];
              onChange(replaceWeekdayWindows(value, day.weekday, nextWindows));
            },
          };
          const dayInvalid = invalidWeekdays.has(day.weekday);
          const errorId = `${instanceId}-weekday-${day.weekday}-error`;
          const addDisabled =
            disabled ||
            !canAddSchedulingWindow(value) ||
            nextAvailableWindow(value, day.weekday) === null;
          const addNextWindow = () => {
            const nextWindow = nextAvailableWindow(value, day.weekday);
            if (!nextWindow) return;
            onChange(
              replaceWeekdayWindows(value, day.weekday, [
                ...dayWindows,
                nextWindow,
              ]),
            );
          };
          const activateEmptyTimeOnKey = (
            event: React.KeyboardEvent<HTMLInputElement>,
          ) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            addNextWindow();
          };
          const removeWindow = (index: number) =>
            onChange(
              replaceWeekdayWindows(
                value,
                day.weekday,
                dayWindows.filter((_, item) => item !== index),
              ),
            );
          const clearDay = () =>
            onChange(replaceWeekdayWindows(value, day.weekday, []));
          const addButton = () => (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="weekly-availability-add"
              aria-label={`${labels.addTime} ${day.label}`}
              disabled={addDisabled}
              onClick={addNextWindow}
            >
              <IconPlus
                className="weekly-availability-add-glyph"
                aria-hidden="true"
                size={18}
                strokeWidth={1.8}
              />
            </Button>
          );
          const dayMenu = () => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="weekly-availability-menu-trigger"
                  aria-label={`${labels.timeOptions} ${day.label}`}
                  disabled={disabled}
                >
                  <IconDots size={18} strokeWidth={1} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    disabled={addDisabled}
                    onSelect={addNextWindow}
                  >
                    {labels.addRange}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  {dayWindows.length > 1 ? (
                    <DropdownMenuItem
                      className="text-destructive"
                      onSelect={() => removeWindow(0)}
                    >
                      {labels.removeFirstRange}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    className="text-destructive"
                    disabled={dayWindows.length === 0}
                    onSelect={clearDay}
                  >
                    {labels.clearDay}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          );
          const removeButton = (index: number) => (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="weekly-availability-remove"
              aria-label={`${labels.removeTime} ${day.label} ${index + 1}`}
              disabled={disabled}
              onClick={() => removeWindow(index)}
            >
              <IconTrash size={18} strokeWidth={1} aria-hidden="true" />
            </Button>
          );

          return (
            <div
              className="weekly-availability-day"
              data-active={dayWindows.length > 0 || undefined}
              data-weekend={day.weekday === 0 || day.weekday === 6 || undefined}
              key={day.weekday}
            >
              {house ? (
                <WeekdayChoice
                  {...choice}
                  label={day.label}
                  abbreviation={day.shortLabel.slice(0, 2)}
                />
              ) : (
                <label className="weekly-availability-day-toggle">
                  <Checkbox {...choice} aria-label={day.label} />
                  <span>{day.shortLabel.slice(0, 2)}</span>
                </label>
              )}

              <div className="weekly-availability-ranges">
                {dayWindows.length === 0 ? (
                  <div
                    className="weekly-availability-range"
                    data-empty="true"
                    key={`${day.weekday}-empty`}
                  >
                    <Input
                      aria-label={`Choose start time for ${day.label}`}
                      className="weekly-availability-empty-time"
                      disabled={addDisabled}
                      onClick={addNextWindow}
                      onKeyDown={activateEmptyTimeOnKey}
                      placeholder={labels.startTime.replace(/\s+time$/i, "")}
                      readOnly
                      type="text"
                      value=""
                    />
                    <div className="weekly-availability-end-control">
                      <Input
                        aria-label={`Choose end time for ${day.label}`}
                        className="weekly-availability-empty-time"
                        disabled={addDisabled}
                        onClick={addNextWindow}
                        onKeyDown={activateEmptyTimeOnKey}
                        placeholder={labels.endTime.replace(/\s+time$/i, "")}
                        readOnly
                        type="text"
                        value=""
                      />
                      <IconArrowRight
                        aria-hidden="true"
                        className="weekly-availability-end-arrow"
                        size={18}
                        strokeWidth={1.2}
                      />
                    </div>
                    <div className="weekly-availability-range-actions">
                      {addButton()}
                      {dayMenu()}
                    </div>
                  </div>
                ) : (
                  dayWindows.map((window, index) => (
                    <div
                      className="weekly-availability-range"
                      key={`${day.weekday}-${index}`}
                    >
                      <AvailabilityTimeInput
                        ariaLabel={`${day.label} ${labels.startTime} ${index + 1}`}
                        describedBy={dayInvalid ? errorId : undefined}
                        hourCycle={hourCycle}
                        invalid={dayInvalid}
                        slotMinutes={slotMinutes}
                        value={window.startTime}
                        onValueChange={(startTime) => {
                          const nextWindows = dayWindows.map((current, item) =>
                            item === index
                              ? { ...current, startTime }
                              : current,
                          );
                          onChange(
                            replaceWeekdayWindows(
                              value,
                              day.weekday,
                              nextWindows,
                            ),
                          );
                        }}
                      />
                      <div className="weekly-availability-end-control">
                        <AvailabilityTimeInput
                          ariaLabel={`${day.label} ${labels.endTime} ${index + 1}`}
                          describedBy={dayInvalid ? errorId : undefined}
                          hourCycle={hourCycle}
                          invalid={dayInvalid}
                          slotMinutes={slotMinutes}
                          slotStart={window.startTime}
                          value={window.endTime}
                          onValueChange={(endTime) => {
                            const nextWindows = dayWindows.map(
                              (current, item) =>
                                item === index
                                  ? { ...current, endTime }
                                  : current,
                            );
                            onChange(
                              replaceWeekdayWindows(
                                value,
                                day.weekday,
                                nextWindows,
                              ),
                            );
                          }}
                        />
                        <IconArrowRight
                          aria-hidden="true"
                          className="weekly-availability-end-arrow"
                          size={18}
                          strokeWidth={1}
                        />
                      </div>
                      <div className="weekly-availability-range-actions">
                        {index === 0 ? addButton() : removeButton(index)}
                        {index === 0 ? (
                          dayMenu()
                        ) : (
                          <span
                            aria-hidden="true"
                            className="weekly-availability-range-action-spacer"
                          />
                        )}
                      </div>
                    </div>
                  ))
                )}

                {dayInvalid ? (
                  <p
                    className="weekly-availability-error"
                    id={errorId}
                    role="status"
                  >
                    {labels.invalidSchedule}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
