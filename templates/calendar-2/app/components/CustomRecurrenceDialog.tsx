import { WeekdayChoice } from "@agent-native/toolkit/app/house/weekday-choice";
import { useT } from "@agent-native/core/client/i18n";
import {
  Radio,
  RadioGroup,
} from "@/components/ui/base-ui/radio-group";
import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import {
  dateFromInputInZone,
  dateTimeInputInZone,
  getRecurrencePresets,
} from "@/components/calendar-event-helpers";
import { CalendarDateField } from "@/components/CalendarDateField";
import { describeRecurrence } from "@/components/event-recurrence-text";

import "./CustomRecurrenceDialog.css";

import { CalendarChoice } from "@/components/house/CalendarChoice";
import { useFormDialog } from "@/components/house/dialogs";
import { Input } from "@/components/house/forms";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { formatDateLabel } from "@/lib/calendar-dates";
import {
  parseCustomRecurrence,
  toggleRecurrenceWeekday,
  updateCustomRecurrence,
  type RecurrenceFrequency,
  type CustomRecurrence,
} from "@/lib/custom-recurrence";

const days = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const defaults = { DAILY: 7, WEEKLY: 4, MONTHLY: 12, YEARLY: 3 };

export function canEditCustomRecurrence(lines: string[], start: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) return false;
  if (
    lines.some((line) => /^RRULE;/i.test(line)) ||
    lines.filter((line) => /^RRULE:/i.test(line)).length > 1
  )
    return false;
  if (!lines.some((line) => /^RRULE:/i.test(line))) return lines.length === 0;
  try {
    const rule = parseCustomRecurrence(lines)!;
    const ruleBody = lines.find((line) => /^RRULE:/i.test(line))?.split(":")[1];
    if (ruleBody === undefined) return false;
    const fields = ruleBody.split(";");
    if (fields.some((field) => /^BY(?!DAY=|MONTHDAY=)/i.test(field)))
      return false;
    if (
      rule.frequency !== "WEEKLY" &&
      rule.frequency !== "MONTHLY" &&
      (rule.byDay || rule.byMonthDay)
    )
      return false;
    if (
      rule.frequency === "WEEKLY" &&
      (rule.byMonthDay ||
        rule.byDay?.split(",").some((day) => !days.includes(day.toUpperCase())))
    )
      return false;
    if (rule.frequency === "MONTHLY") {
      const options = getRecurrencePresets(start, []).filter(
        ([line]) => line?.includes("FREQ=MONTHLY") ?? false,
      );
      if (rule.byDay && rule.byMonthDay) return false;
      if (
        (rule.byDay || rule.byMonthDay) &&
        !options.some(
          ([line]) =>
            line
              ?.split(";")
              .includes(
                rule.byDay
                  ? `BYDAY=${rule.byDay.toUpperCase()}`
                  : `BYMONTHDAY=${rule.byMonthDay}`,
              ) ?? false,
        )
      )
        return false;
    }
    if (rule.until) {
      if (!/^\d{8}T\d{6}Z$/.test(rule.until)) return false;
      const date = new Date(
        rule.until.replace(
          /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
          "$1-$2-$3T$4:$5:$6Z",
        ),
      );
      if (
        !Number.isFinite(date.getTime()) ||
        date
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}Z$/, "Z") !== rule.until
      )
        return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function CustomRecurrenceDialog({
  returnFocus,
  lines,
  start,
  timeZone,
  weekStartsOn = 0,
  onClose,
  onSave,
}: {
  returnFocus?: React.RefObject<HTMLButtonElement | null>;
  lines: string[];
  start: string;
  timeZone: string;
  weekStartsOn?: CalendarWeekStartsOn;
  onClose: () => void;
  onSave: (lines: string[]) => void;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const EndsGroup = house ? RadioGroup : "div";
  const IntervalField = house ? Input : "input";
  const { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } =
    useFormDialog();
  const countInputRef = useRef<HTMLInputElement>(null);
  const untilOptionRef = useRef<HTMLLabelElement>(null);
  const endingMountedRef = useRef(false);
  const existing = parseCustomRecurrence(lines);
  const initialDay =
    days[new Date(`${start.slice(0, 10)}T00:00:00Z`).getUTCDay()] ?? "MO";
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    existing?.frequency ?? "WEEKLY",
  );
  const [interval, setInterval] = useState<number | "">(
    existing?.interval ?? 1,
  );
  const [weekdays, setWeekdays] = useState(
    existing?.frequency === "WEEKLY" && existing.byDay
      ? existing.byDay.toUpperCase().split(",")
      : [initialDay],
  );
  const [weekdaysTouched, setWeekdaysTouched] = useState(false);
  const monthly = getRecurrencePresets(start, []).filter(
    ([line]) => line?.includes("FREQ=MONTHLY") ?? false,
  );
  const [monthRule, setMonthRule] = useState(() =>
    monthly.findIndex(([line]) =>
      existing?.byDay
        ? (line?.includes(`BYDAY=${existing.byDay.toUpperCase()}`) ?? false)
        : existing?.byMonthDay
          ? (line?.includes(`BYMONTHDAY=${existing.byMonthDay}`) ?? false)
          : false,
    ),
  );
  const [ending, setEnding] = useState<"never" | "until" | "count">(
    existing?.until ? "until" : existing?.count ? "count" : "never",
  );
  const [explicitUntil, setUntil] = useState<string | undefined>(() =>
    existing?.until
      ? dateTimeInputInZone(
          new Date(
            existing.until.replace(
              /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
              "$1-$2-$3T$4:$5:$6Z",
            ),
          ),
          timeZone,
        ).slice(0, 10)
      : undefined,
  );
  const [explicitCount, setCount] = useState<number | "" | undefined>(
    existing?.count,
  );
  const date = new Date(`${start.slice(0, 10)}T00:00:00Z`);
  const amount = defaults[frequency];
  if (frequency === "DAILY" || frequency === "WEEKLY") {
    date.setUTCDate(
      date.getUTCDate() + amount * (frequency === "WEEKLY" ? 7 : 1),
    );
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(
      date.getUTCMonth() + amount * (frequency === "YEARLY" ? 12 : 1),
    );
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  const until = explicitUntil ?? date.toISOString().slice(0, 10);
  const count = explicitCount ?? defaults[frequency];
  const initial = useRef({
    frequency,
    interval,
    weekdays: [...weekdays],
    monthRule,
    ending,
    until,
    count,
  });
  const unchanged = () =>
    frequency === initial.current.frequency &&
    interval === initial.current.interval &&
    weekdays.join(",") === initial.current.weekdays.join(",") &&
    monthRule === initial.current.monthRule &&
    ending === initial.current.ending &&
    (ending !== "until" || until === initial.current.until) &&
    (ending !== "count" || count === initial.current.count);
  const implicitMonthly =
    existing?.frequency === "MONTHLY" &&
    !existing.byDay &&
    !existing.byMonthDay &&
    frequency === "MONTHLY";
  const intervalValid =
    typeof interval === "number" &&
    Number.isInteger(interval) &&
    interval >= 1 &&
    interval <= 10000;
  const countValid =
    typeof count === "number" &&
    Number.isInteger(count) &&
    count >= 1 &&
    count <= 365000;
  const untilValid = Boolean(until) && until >= start.slice(0, 10);
  const save = () => {
    if (!intervalValid || (ending === "count" && !countValid)) return;
    if (existing && unchanged()) {
      onSave(lines);
      return;
    }
    const end =
      ending === "until"
        ? dateFromInputInZone(`${until}T23:59`, timeZone)
        : null;
    if (ending === "until" && (!end || until < start.slice(0, 10))) return;
    if (end) end.setUTCSeconds(59);
    const monthlyLine =
      implicitMonthly && monthRule < 0
        ? ""
        : (monthly[Math.max(0, monthRule)]?.[0] ?? "");
    const changes = {
      frequency,
      interval: interval as number,
      byDay:
        frequency === "WEEKLY"
          ? existing?.frequency === "WEEKLY" &&
            !existing.byDay &&
            !weekdaysTouched
            ? undefined
            : weekdays.join(",")
          : frequency === "MONTHLY"
            ? /BYDAY=([^;]+)/.exec(monthlyLine)?.[1]
            : undefined,
      byMonthDay:
        frequency === "MONTHLY"
          ? /BYMONTHDAY=([^;]+)/.exec(monthlyLine)?.[1]
          : undefined,
      until:
        end &&
        existing?.until &&
        until ===
          dateTimeInputInZone(
            new Date(
              existing.until.replace(
                /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
                "$1-$2-$3T$4:$5:$6Z",
              ),
            ),
            timeZone,
          ).slice(0, 10)
          ? existing.until
          : end
              ?.toISOString()
              .replace(/[-:]/g, "")
              .replace(/\.\d{3}Z$/, "Z"),
      count: ending === "count" ? (count as number) : undefined,
    };
    const changed = existing
      ? (Object.fromEntries(
          Object.entries(changes).filter(([key, value]) =>
            key === "byDay" &&
            typeof value === "string" &&
            typeof existing.byDay === "string"
              ? value.toUpperCase().split(",").sort().join(",") !==
                existing.byDay.toUpperCase().split(",").sort().join(",")
              : value !== existing[key as keyof CustomRecurrence],
          ),
        ) as Partial<CustomRecurrence>)
      : changes;
    onSave(
      existing && Object.keys(changed).length === 0
        ? lines
        : updateCustomRecurrence(
            lines.length ? lines : ["RRULE:FREQ=WEEKLY"],
            changed,
          ),
    );
  };
  useEffect(() => {
    if (!endingMountedRef.current) {
      endingMountedRef.current = true;
      return;
    }
    if (ending === "count") {
      countInputRef.current?.focus();
    } else if (ending === "until") {
      untilOptionRef.current
        ?.querySelector<HTMLInputElement>('input[role="combobox"]')
        ?.focus();
    }
  }, [ending]);
  const handleMetaEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      save();
    }
  };
  // The monthly picker lists only the qualifier ("the 3rd", "the 1st Tue").
  const monthRuleLabel = (rule: string) =>
    describeRecurrence(rule, start)?.detail.replace(/^on /, "") ?? rule;
  const unit = (value: RecurrenceFrequency) =>
    t(
      `calendarStudio.repeatUnit${{ DAILY: "Day", WEEKLY: "Week", MONTHLY: "Month", YEARLY: "Year" }[value]}${(interval || 1) === 1 ? "" : "s"}` as "calendarStudio.repeatUnitDay",
    );
  const weekdayLabels = Object.fromEntries(
    days.map((day, index) => [
      day,
      formatDateLabel(new Date(2000, 0, 2 + index), {
        weekday: "short",
      }).slice(0, 2),
    ]),
  );
  const weekdayNames = Object.fromEntries(
    days.map((day, index) => [
      day,
      formatDateLabel(new Date(2000, 0, 2 + index), { weekday: "long" }),
    ]),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        {...(house && returnFocus ? { finalFocus: returnFocus } : {})}
        className="calendar-custom-recurrence"
        hideClose
      >
        <DialogHeader>
          <DialogTitle>{t("calendarStudio.customRecurrence")}</DialogTitle>
        </DialogHeader>
        <div className="calendar-custom-recurrence-body">
          <div className="calendar-custom-recurrence-row">
            <span className="calendar-custom-recurrence-label">
              {t("calendarStudio.every")}
            </span>
            <IntervalField
              aria-label={t("calendarStudio.repeatInterval")}
              className="calendar-custom-recurrence-number"
              type="number"
              aria-invalid={!intervalValid}
              min="1"
              max="10000"
              value={interval}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={handleMetaEnter}
              onChange={(e) =>
                setInterval(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
            <CalendarChoice
              value={frequency}
              onValueChange={(value) =>
                setFrequency(value as RecurrenceFrequency)
              }
              label={t("calendarStudio.frequency")}
              className="calendar-custom-recurrence-select"
              width="unit"
              items={(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const).map(
                (value) => ({ value, label: unit(value) }),
              )}
            />
          </div>
          {!intervalValid && (
            <p role="alert" className="calendar-custom-recurrence-error">
              {t("calendarStudio.invalidRepeatInterval")}
            </p>
          )}
          {frequency === "WEEKLY" && (
            <div className="calendar-custom-recurrence-row">
              <span className="calendar-custom-recurrence-label" data-wide>
                {t("calendarStudio.repeatOn")}
              </span>
              <div className="calendar-custom-recurrence-days">
                {[
                  ...days.slice(weekStartsOn),
                  ...days.slice(0, weekStartsOn),
                ].map((day) => {
                  const toggleDay = () => {
                    setWeekdaysTouched(true);
                    setWeekdays(toggleRecurrenceWeekday(weekdays, day));
                  };
                  return house ? (
                    <WeekdayChoice
                      key={day}
                      checked={weekdays.includes(day)}
                      label={weekdayNames[day] ?? day}
                      abbreviation={weekdayLabels[day] ?? day}
                      onCheckedChange={toggleDay}
                    />
                  ) : (
                    <label
                      key={day}
                      className="calendar-custom-recurrence-day"
                      data-selected={
                        weekdays.includes(day) ? "true" : undefined
                      }
                    >
                      <input
                        type="checkbox"
                        aria-label={weekdayNames[day]}
                        checked={weekdays.includes(day)}
                        onChange={toggleDay}
                      />
                      <span aria-hidden="true">{weekdayLabels[day]}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          {frequency === "MONTHLY" && (
            <div className="calendar-custom-recurrence-row">
              <span className="calendar-custom-recurrence-label" data-wide>
                {t("calendarStudio.repeatOn")}
              </span>
              <CalendarChoice
                value={String(
                  implicitMonthly && monthRule < 0
                    ? -1
                    : Math.max(0, monthRule),
                )}
                onValueChange={(value) => setMonthRule(Number(value))}
                label={t("calendarStudio.monthlySchedule")}
                width={monthly.length > 2 ? "auto" : "month"}
                className="calendar-custom-recurrence-select"
                items={[
                  ...(implicitMonthly
                    ? [
                        {
                          value: "-1",
                          label: monthRuleLabel(
                            `RRULE:FREQ=MONTHLY;BYMONTHDAY=${Number(start.slice(8, 10))}`,
                          ),
                        },
                      ]
                    : []),
                  ...monthly.flatMap(([line], i) =>
                    line
                      ? [{ value: String(i), label: monthRuleLabel(line) }]
                      : [],
                  ),
                ]}
              />
            </div>
          )}
          <EndsGroup
            {...(house
              ? {
                  value: ending,
                  onValueChange: (value: unknown) => {
                    if (
                      value === "count" ||
                      value === "until" ||
                      value === "never"
                    )
                      setEnding(value);
                  },
                }
              : {})}
            className="calendar-custom-recurrence-ends"
            role="radiogroup"
            aria-label={t("calendarStudio.ends")}
          >
            <span className="calendar-custom-recurrence-label" data-ends>
              {t("calendarStudio.ends")}
            </span>
            <label className="calendar-custom-recurrence-option">
              {house ? (
                <Radio value="never" />
              ) : (
                <input
                  type="radio"
                  name="calendar-custom-recurrence-ends"
                  value="never"
                  checked={ending === "never"}
                  onChange={() => setEnding("never")}
                />
              )}
              <span className="calendar-custom-recurrence-label" data-fixed>
                {t("calendarStudio.never")}
              </span>
            </label>
            <label
              ref={untilOptionRef}
              className="calendar-custom-recurrence-option"
            >
              {house ? (
                <Radio value="until" />
              ) : (
                <input
                  type="radio"
                  name="calendar-custom-recurrence-ends"
                  value="until"
                  checked={ending === "until"}
                  onChange={() => setEnding("until")}
                />
              )}
              <span className="calendar-custom-recurrence-label" data-fixed>
                {t("calendarStudio.onDate")}
              </span>
              <CalendarDateField
                value={until}
                ariaLabel={t("calendarStudio.endDate")}
                weekStartsOn={weekStartsOn}
                includeYear
                disabled={ending !== "until"}
                onSelectDate={setUntil}
              />
            </label>
            <label className="calendar-custom-recurrence-option">
              {house ? (
                <Radio value="count" />
              ) : (
                <input
                  type="radio"
                  name="calendar-custom-recurrence-ends"
                  value="count"
                  checked={ending === "count"}
                  onChange={() => setEnding("count")}
                />
              )}
              <span className="calendar-custom-recurrence-label" data-fixed>
                {t("calendarStudio.after")}
              </span>
              <IntervalField
                ref={countInputRef}
                aria-label={t("calendarStudio.occurrences")}
                className="calendar-custom-recurrence-number"
                aria-invalid={ending === "count" && !countValid}
                type="number"
                min="1"
                max="365000"
                disabled={ending !== "count"}
                value={count}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={handleMetaEnter}
                onChange={(e) =>
                  setCount(e.target.value === "" ? "" : Number(e.target.value))
                }
              />
              <span
                className="calendar-custom-recurrence-label"
                data-disabled={ending !== "count" ? "true" : undefined}
              >
                {t(
                  count === 1
                    ? "calendarStudio.timeOnce"
                    : "calendarStudio.timesMany",
                )}
              </span>
            </label>
          </EndsGroup>
          {ending === "until" && !untilValid && (
            <p role="alert" className="calendar-custom-recurrence-error">
              {
                // i18n-key-ignore
                t(/* i18n-key-ignore */ "calendarStudio.invalidRepeatEndDate", {
                  defaultValue: "End date must be on or after the start date.",
                })
              }
            </p>
          )}
          {ending === "count" && !countValid && (
            <p role="alert" className="calendar-custom-recurrence-error">
              {t("calendarStudio.invalidRepeatCount")}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("calendarStudio.cancel")}
          </Button>
          <Button
            disabled={
              !intervalValid ||
              (ending === "count" && !countValid) ||
              (ending === "until" && !untilValid)
            }
            onClick={save}
          >
            {t("calendarStudio.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
