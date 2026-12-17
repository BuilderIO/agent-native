import { guestBookingInputSchema } from "@shared/calendar-booking";
import type { SchedulingSlot } from "@shared/calendar-booking";

import { cachedDateTimeFormat } from "@/lib/cached-intl";

/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-CA";

export type BookingCalendarCell = {
  date: Date;
  key: string;
  inMonth: boolean;
};

export type BookingPickerView = "availability" | "details";
export type BookingHourCycle = "h12" | "h24";
export type BookingMonthRequest = { month: string; timeZone: string };

export function bookingEmailPrefill(value: string) {
  const parsed = guestBookingInputSchema.shape.guestEmail.safeParse(value);
  return parsed.success ? parsed.data : "";
}

export function formatBookingClock(
  value: string,
  timeZone: string,
  hourCycle?: BookingHourCycle,
  locale?: string,
) {
  const formatter = cachedDateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    ...(hourCycle ? { hourCycle } : {}),
  });
  return formatWithHourCycle(formatter, value, hourCycle, locale);
}

export function formatBookingSlot(
  slot: Pick<SchedulingSlot, "startAt" | "endAt">,
  timeZone: string,
  hourCycle?: BookingHourCycle,
  locale?: string,
) {
  const start = formatBookingClock(slot.startAt, timeZone, hourCycle, locale);
  const end = formatBookingClock(slot.endAt, timeZone, hourCycle, locale);
  return `${start}\u2002–\u2002${end}`;
}

export function formatBookingSelectedDate(
  dateKey: string,
  locale?: string,
  timeZone?: string,
  now = new Date(),
) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  const currentYear = bookingCalendarYearKey(now, locale, timeZone);
  const selectedYear = bookingCalendarYearKey(date, locale, "UTC");
  return cachedDateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(selectedYear === currentYear ? {} : { year: "numeric" as const }),
  }).format(date);
}

function bookingCalendarYearKey(
  date: Date,
  locale: string | undefined,
  timeZone: string | undefined,
) {
  return cachedDateTimeFormat(locale, {
    ...(timeZone ? { timeZone } : {}),
    era: "short",
    year: "numeric",
  })
    .formatToParts(date)
    .filter(({ type }) => type === "era" || type === "year")
    .map(({ type, value }) => `${type}:${value}`)
    .join("|");
}

export function formatBookingDetails(
  value: string,
  timeZone: string,
  hourCycle?: BookingHourCycle,
  locale?: string,
) {
  const formatter = cachedDateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    ...(hourCycle ? { hourCycle } : {}),
  });
  return formatWithHourCycle(formatter, value, hourCycle, locale);
}

function formatWithHourCycle(
  formatter: Intl.DateTimeFormat,
  value: string,
  hourCycle: BookingHourCycle | undefined,
  locale: string | undefined,
) {
  const date = new Date(value);
  if (hourCycle !== "h12") return formatter.format(date);

  const parts = formatter.formatToParts(date);
  const periodIndex = parts.findIndex((part) => part.type === "dayPeriod");
  if (periodIndex < 0) return formatter.format(date);

  const adjacentIndex =
    periodIndex > 0 && parts[periodIndex - 1]?.type === "literal"
      ? periodIndex - 1
      : periodIndex + 1;
  return parts
    .map((part, index) => {
      if (index === periodIndex) return part.value.toLocaleLowerCase(locale);
      if (
        index === adjacentIndex &&
        part.type === "literal" &&
        /^\s+$/u.test(part.value)
      ) {
        return "\u200a";
      }
      return part.value;
    })
    .join("");
}

export function bookingPickerView(
  selectionOnly: boolean,
  selectedSlot: SchedulingSlot | undefined,
): BookingPickerView {
  return selectedSlot && !selectionOnly ? "details" : "availability";
}

export function updateBookingPickerSelection(
  slot: SchedulingSlot | null,
  selectionOnly: boolean,
  onSelectedSlotChange?: (slot: SchedulingSlot | null) => void,
) {
  if (selectionOnly) onSelectedSlotChange?.(slot);
  return slot?.startAt ?? null;
}

export function bookingDateKey(value: string | Date, timeZone: string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const parts = cachedDateTimeFormat(DAY_KEY_LOCALE, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function calendarMonthKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
}

export function bookingMonthRequest(
  month: Date,
  timeZone: string,
): BookingMonthRequest {
  return { month: calendarMonthKey(month), timeZone };
}

export function monthBookingDates(
  slots: readonly SchedulingSlot[],
  timeZone: string,
  month: Date,
) {
  const prefix = `${calendarMonthKey(month)}-`;
  return [
    ...new Set(
      slots
        .map((slot) => bookingDateKey(slot.startAt, timeZone))
        .filter((dateKey) => dateKey.startsWith(prefix)),
    ),
  ].sort();
}

export function buildBookingCalendarCells(
  month: Date,
  weekStartsOn = 0,
): BookingCalendarCell[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const monthLength = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const cellCount = Math.ceil((offset + monthLength) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(
      month.getFullYear(),
      month.getMonth(),
      index - offset + 1,
    );
    return {
      date,
      key: localDateKey(date),
      inMonth: date.getMonth() === month.getMonth(),
    };
  });
}

export function slotsForBookingDate(
  slots: readonly SchedulingSlot[],
  dateKey: string | null,
  timeZone: string,
) {
  if (!dateKey) return [];
  return slots
    .filter((slot) => bookingDateKey(slot.startAt, timeZone) === dateKey)
    .slice()
    .sort((left, right) => left.startAt.localeCompare(right.startAt));
}

export function addCalendarMonths(month: Date, amount: number) {
  return new Date(month.getFullYear(), month.getMonth() + amount, 1);
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
