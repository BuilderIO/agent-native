import { GOOGLE_EVENT_COLORS } from "@shared/event-colors";
import type { CalendarEventReminder } from "@shared/types";

import { describeRecurrence } from "@/components/event-recurrence-text";
import { formatDateLabel } from "@/lib/calendar-dates";
import { formatReminder } from "@/lib/format-reminder";

import type { PendingChangesCopy } from "./calendar-pending-changes";

/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-CA";

type Translate = (key: string, values?: Record<string, unknown>) => string;

const VISIBILITY_KEYS: Record<string, string> = {
  default: "calendarStudio.defaultVisibility",
  public: "calendarStudio.publicVisibility",
  private: "calendarStudio.privateVisibility",
  confidential: "calendarStudio.confidentialVisibility",
};

const RESPONSE_STATUS_KEYS: Record<string, string> = {
  accepted: "calendarStudio.rsvpYes",
  declined: "calendarStudio.rsvpNo",
  tentative: "calendarStudio.rsvpMaybe",
  needsAction: "calendarStudio.responseneedsAction",
};

function dayLabel(date: Date, locale?: string, timeZone?: string): string {
  return formatDateLabel(date, {
    month: "short",
    day: "numeric",
    ...(locale ? { locale } : {}),
    ...(timeZone ? { timeZone } : {}),
  });
}

function addCalendarDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * All-day values are `YYYY-MM-DD` calendar dates, not instants: `new Date`
 * would parse them at UTC midnight and shift the day in a negative offset.
 */
function calendarDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const pendingDayKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const pendingTimeLabelFormatters = new Map<string, Intl.DateTimeFormat>();

function sameZonedDay(left: Date, right: Date, timeZone?: string): boolean {
  const cacheKey = timeZone ?? "";
  let formatter = pendingDayKeyFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(DAY_KEY_LOCALE, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      ...(timeZone ? { timeZone } : {}),
    });
    if (pendingDayKeyFormatters.size > 64) pendingDayKeyFormatters.clear();
    pendingDayKeyFormatters.set(cacheKey, formatter);
  }
  return formatter.format(left) === formatter.format(right);
}

function timeLabel(
  date: Date,
  use24Hour: boolean,
  timeZone: string | undefined,
  locale?: string,
): string {
  const cacheKey = `${locale ?? ""}|${timeZone ?? ""}|${use24Hour ? 1 : 0}`;
  let formatter = pendingTimeLabelFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: use24Hour ? "2-digit" : "numeric",
      minute: "2-digit",
      hour12: !use24Hour,
      ...(timeZone ? { timeZone } : {}),
    });
    if (pendingTimeLabelFormatters.size > 128) {
      pendingTimeLabelFormatters.clear();
    }
    pendingTimeLabelFormatters.set(cacheKey, formatter);
  }
  return formatter.format(date);
}

/**
 * Builds the labels and value formatters the pending-change rows use from the
 * active i18n catalog, 24-hour setting and time zone, reusing the calendar's
 * own recurrence, reminder, date and color helpers.
 */
export function pendingChangesCopyFor({
  t,
  use24Hour,
  timeZone,
  locale,
}: {
  t: Translate;
  use24Hour: boolean;
  timeZone?: string | undefined;
  locale?: string | undefined;
}): PendingChangesCopy {
  const timedPoint = (date: Date, showDate: boolean): string => {
    const time = timeLabel(date, use24Hour, timeZone, locale);
    return showDate ? `${time}, ${dayLabel(date, locale, timeZone)}` : time;
  };
  return {
    added: t("calendarStudio.pendingChangesAdded"),
    changed: t("calendarStudio.pendingChangesChanged"),
    yes: t("calendarStudio.rsvpYes"),
    no: t("calendarStudio.rsvpNo"),
    free: t("calendarStudio.free"),
    busy: t("calendarStudio.busy"),
    labels: {
      title: t("calendarStudio.title"),
      time: t("calendarStudio.pendingChangesTime"),
      start: t("calendarStudio.starts"),
      end: t("calendarStudio.ends"),
      allDay: t("calendarStudio.allDay"),
      timeZone: t("calendarStudio.timeZone"),
      location: t("calendarStudio.location"),
      description: t("calendarStudio.description"),
      repeat: t("calendarStudio.recurrence"),
      conferencing: t("calendarStudio.conferencing"),
      reminders: t("calendarStudio.reminders"),
      visibility: t("calendarStudio.visibility"),
      freeBusy: t("calendarStudio.pendingChangesFreeBusy"),
      responseStatus: t("calendarStudio.pendingChangesResponseStatus"),
      color: t("calendarStudio.color"),
      attachments: t("calendarStudio.attachments"),
    },
    // Mirrors the range formatter: a start and end on the same day hide their dates, except the end
    // gains one when the start moved to a different day than the previous or current version's
    // start.
    formatTimeRange: (startAt, endAt, allDay, reference) => {
      if (allDay) {
        const start = calendarDate(startAt);
        const endExclusive = calendarDate(endAt);
        if (!start || !endExclusive) return "";
        // All-day end values are exclusive; show the last included day.
        const end =
          endExclusive.getTime() > start.getTime()
            ? addCalendarDays(endExclusive, -1)
            : endExclusive;
        const startDay = dayLabel(start, locale);
        const endDay = dayLabel(end, locale);
        return startDay === endDay ? startDay : `${startDay} – ${endDay}`;
      }
      const start = new Date(startAt);
      const end = new Date(endAt);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return "";
      }
      const otherStart = reference ? new Date(reference.startAt) : null;
      const otherEnd = reference ? new Date(reference.endAt) : null;
      const validOther =
        otherStart !== null && !Number.isNaN(otherStart.getTime());
      const validOtherEnd =
        otherEnd !== null && !Number.isNaN(otherEnd.getTime());
      const startHidesDate = sameZonedDay(start, end, timeZone);
      const startMoved =
        validOther && !sameZonedDay(start, otherStart as Date, timeZone);
      // The end also gets its date whenever it lands on a different day than the other version's
      // end, even when the start did not move.
      const endDateNeeded =
        (validOther && !sameZonedDay(otherStart as Date, start, timeZone)) ||
        (validOtherEnd && !sameZonedDay(end, otherEnd as Date, timeZone));
      return `${timedPoint(start, !startHidesDate && startMoved)} – ${timedPoint(end, endDateNeeded)}`;
    },
    formatTimePoint: (iso, allDay, reference) => {
      if (allDay) {
        const date = calendarDate(iso);
        if (!date) return "";
        return dayLabel(
          reference?.exclusiveEnd ? addCalendarDays(date, -1) : date,
          locale,
        );
      }
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return "";
      const referenceDate = reference ? new Date(reference.iso) : null;
      const showDate =
        referenceDate !== null &&
        !Number.isNaN(referenceDate.getTime()) &&
        !sameZonedDay(date, referenceDate, timeZone);
      return timedPoint(date, showDate);
    },
    formatRecurrence: (recurrence, startAt) => {
      const rule = recurrence?.[0];
      if (!rule) return "";
      // Each snapshot describes its own start; using "now" would describe a
      // different yearly recurrence than the one the edit would commit.
      const described = describeRecurrence(
        rule,
        startAt ?? new Date().toISOString(),
        new Date(),
        timeZone,
        locale,
        t,
      );
      return described
        ? [described.title, described.detail].filter(Boolean).join(", ")
        : rule;
    },
    formatReminders: (
      reminders: CalendarEventReminder[] | undefined,
      useDefault: boolean | undefined,
    ) => {
      if (useDefault || !reminders) return "";
      if (reminders.length === 0) return t("calendarStudio.noReminder");
      return reminders
        .map((reminder) => formatReminder(reminder.minutes, t))
        .join(", ");
    },
    formatVisibility: (visibility) =>
      visibility
        ? t(VISIBILITY_KEYS[visibility] ?? "calendarStudio.defaultVisibility")
        : "",
    formatResponseStatus: (status) =>
      status
        ? t(
            RESPONSE_STATUS_KEYS[status] ??
              "calendarStudio.responseneedsAction",
          )
        : "",
    formatColor: (colorId) => {
      if (!colorId) return "";
      const color = GOOGLE_EVENT_COLORS.find((item) => item.id === colorId);
      return color?.name ?? "";
    },
    formatAttachmentTitle: (title) => title || t("calendarStudio.attachments"),
    formatAttachmentCount: (count) =>
      t("calendarStudio.pendingChangesAttachmentCount", { count }),
  };
}
