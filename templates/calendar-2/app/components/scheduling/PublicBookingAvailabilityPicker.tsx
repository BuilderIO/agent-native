import { guestBookingInputSchema } from "@shared/calendar-booking";
import type {
  GuestBookingInput,
  SchedulingSlot,
} from "@shared/calendar-booking";
import {
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

import {
  addCalendarMonths,
  bookingEmailPrefill,
  bookingMonthRequest,
  bookingDateKey,
  bookingPickerView,
  buildBookingCalendarCells,
  calendarMonthKey,
  formatBookingClock,
  formatBookingDetails,
  formatBookingSelectedDate,
  formatBookingSlot,
  monthBookingDates,
  slotsForBookingDate,
  updateBookingPickerSelection,
} from "./public-booking-picker-model";

import "./PublicBookingAvailabilityPicker.css";
import type {
  BookingHourCycle,
  BookingMonthRequest,
} from "./public-booking-picker-model";

export type PublicBookingTimeZone = { id: string; label: string };

export type PublicBookingAvailabilityPickerLabels = {
  dateAndTime: string;
  guestDetails: string;
  name: string;
  email: string;
  timeZone: string;
  searchTimeZones: string;
  noTimeZonesFound: string;
  previousMonth: string;
  nextMonth: string;
  noTimesAvailable: string;
  loadingTimes: string;
  back: string;
  bookMeeting: string;
  booking: string;
  invalidDetails: string;
};

export type PublicBookingSubmission = GuestBookingInput & {
  guestPhone?: string;
};

export type PublicBookingSelectionChange = {
  slot: SchedulingSlot | null;
  timeZone: string;
};

type PublicBookingAvailabilityPickerBaseProps = {
  slots: SchedulingSlot[];
  timeZone: string;
  timeZones?: PublicBookingTimeZone[] | undefined;
  labels: PublicBookingAvailabilityPickerLabels;
  phoneBooking?: { phoneNumberLabel: string } | undefined;
  loading?: boolean | undefined;
  availabilityError?: boolean | undefined;
  pending?: boolean | undefined;
  initialMonth?: Date | undefined;
  initialGuestEmail?: string | undefined;
  weekStartsOn?: number | undefined;
  hourCycle?: BookingHourCycle | undefined;
  onMonthChange?: ((month: Date) => void) | undefined;
  onTimeZoneChange: (timeZone: string) => void;
};

export type PublicBookingAvailabilityPickerProps =
  PublicBookingAvailabilityPickerBaseProps &
    (
      | {
          controlledSelectionOnly: true;
          selectedSlot: SchedulingSlot | null;
          onSelectionChange: (selection: PublicBookingSelectionChange) => void;
          onAvailabilityMonthChange?: (request: BookingMonthRequest) => void;
          selectionOnly?: never;
          onSelectedSlotChange?: never;
          onBook?: never;
        }
      | {
          selectionOnly: true;
          controlledSelectionOnly?: never;
          selectedSlot?: never;
          onSelectionChange?: never;
          onAvailabilityMonthChange?: never;
          onSelectedSlotChange: (slot: SchedulingSlot | null) => void;
          onBook?: never;
        }
      | {
          selectionOnly?: false;
          controlledSelectionOnly?: false;
          selectedSlot?: never;
          onSelectionChange?: never;
          onAvailabilityMonthChange?: never;
          onSelectedSlotChange?: never;
          onBook: (input: PublicBookingSubmission) => void;
        }
    );

export function PublicBookingAvailabilityPicker(
  props: PublicBookingAvailabilityPickerProps,
) {
  const {
    slots,
    timeZone,
    timeZones,
    labels,
    loading = false,
    availabilityError = false,
    pending = false,
    initialMonth = new Date(),
    initialGuestEmail = "",
    weekStartsOn,
    hourCycle,
    onMonthChange,
    onTimeZoneChange,
  } = props;
  const controlledSelectionOnly = props.controlledSelectionOnly === true;
  const controlledSelectedSlot = props.controlledSelectionOnly
    ? props.selectedSlot
    : null;
  const selectionOnly = controlledSelectionOnly || props.selectionOnly === true;
  const onControlledSelectionChange = controlledSelectionOnly
    ? props.onSelectionChange
    : undefined;
  const onSelectedSlotChange =
    props.selectionOnly === true ? props.onSelectedSlotChange : undefined;
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1),
  );

  const [localSelectedStartAt, setLocalSelectedStartAt] = useState<
    string | null
  >(null);
  const selectedStartAt =
    controlledSelectedSlot?.startAt ?? localSelectedStartAt;
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState(() =>
    bookingEmailPrefill(initialGuestEmail),
  );
  const [guestPhone, setGuestPhone] = useState("");
  const [detailsError, setDetailsError] = useState(false);
  const [timeZoneMenuOpen, setTimeZoneMenuOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const timeZoneTriggerRef = useRef<HTMLButtonElement>(null);
  const safeTimeZone = resolveValidTimeZone(timeZone);
  const currentMonthKey = calendarMonthKey(visibleMonth);
  const availableDates = useMemo(
    () => monthBookingDates(slots, safeTimeZone, visibleMonth),
    [slots, safeTimeZone, currentMonthKey],
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(
    () => availableDates[0] ?? null,
  );
  const availableDateSet = useMemo(
    () => new Set(availableDates),
    [availableDates],
  );
  const availableDateSignature = availableDates.join("|");
  const resetScope = useRef(`${currentMonthKey}|${safeTimeZone}`);
  const selectedSlot = slots.find((slot) => slot.startAt === selectedStartAt);
  const view = bookingPickerView(selectionOnly, selectedSlot);
  const timeSlots = slotsForBookingDate(slots, selectedDate, safeTimeZone);
  const calendarCells = useMemo(
    () =>
      buildBookingCalendarCells(
        visibleMonth,
        weekStartsOn ?? localeWeekStart(),
      ),
    [visibleMonth, weekStartsOn],
  );
  const weekdayNames = useMemo(
    () => weekdayLabels(weekStartsOn ?? localeWeekStart()),
    [weekStartsOn],
  );
  const zoneOptions = useMemo(
    () => timeZones ?? (timeZoneMenuOpen ? defaultTimeZones(safeTimeZone) : []),
    [timeZones, safeTimeZone, timeZoneMenuOpen],
  );
  const selectedZoneLabel = useMemo(() => {
    const provided = timeZones?.find((zone) => zone.id === timeZone)?.label;
    if (provided) return provided;
    if (!timeZones && timeZone === safeTimeZone) {
      return publicTimeZoneLabel(safeTimeZone);
    }
    return timeZone;
  }, [timeZones, timeZone, safeTimeZone]);
  const isCurrentMonth =
    currentMonthKey <= bookingDateKey(new Date(), safeTimeZone).slice(0, 7);

  useEffect(() => {
    if (loading) return;
    const scope = `${currentMonthKey}|${safeTimeZone}`;
    const shouldReset = resetScope.current !== scope;
    resetScope.current = scope;
    setSelectedDate((current) =>
      !shouldReset && current && availableDateSet.has(current)
        ? current
        : (availableDates[0] ?? null),
    );
  }, [availableDateSignature, currentMonthKey, loading, safeTimeZone]);

  useEffect(() => {
    // A month, day or time zone change swaps the slot list out while the next read is in
    // flight; an empty list then is not evidence the selected slot is gone, so drop the
    // selection only against a settled list. Clearing mid-load was undoing a click the
    // person made just before the availability reload landed.
    if (loading) return;
    const selectionIsAvailable = slots.some(
      (slot) =>
        slot.startAt === selectedStartAt &&
        (!controlledSelectedSlot ||
          slot.endAt === controlledSelectedSlot.endAt),
    );

    if (selectedStartAt && !selectionIsAvailable) {
      if (controlledSelectionOnly) {
        onControlledSelectionChange?.({ slot: null, timeZone });
      } else {
        setLocalSelectedStartAt(
          updateBookingPickerSelection(
            null,
            selectionOnly,
            onSelectedSlotChange,
          ),
        );
      }
    }
  }, [
    loading,
    selectedStartAt,
    slots,
    selectionOnly,
    controlledSelectionOnly,
    onSelectedSlotChange,
    onControlledSelectionChange,
    controlledSelectedSlot?.endAt,
    timeZone,
  ]);

  useEffect(() => {
    setGuestEmail(bookingEmailPrefill(initialGuestEmail));
  }, [initialGuestEmail]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const moveMonth = (amount: number) => {
    const nextMonth = addCalendarMonths(visibleMonth, amount);
    setVisibleMonth(nextMonth);
    clearSelectedSlot();
    onMonthChange?.(nextMonth);
    if (controlledSelectionOnly) {
      props.onAvailabilityMonthChange?.(
        bookingMonthRequest(nextMonth, timeZone),
      );
    }
  };

  const clearSelectedSlot = (nextTimeZone = timeZone) => {
    if (!selectedStartAt) return;
    updateSelectedSlot(null, nextTimeZone);
  };

  const chooseSlot = (slot: SchedulingSlot) => {
    updateSelectedSlot(slot);
  };

  const updateSelectedSlot = (
    slot: SchedulingSlot | null,
    nextTimeZone = timeZone,
  ) => {
    if (controlledSelectionOnly) {
      onControlledSelectionChange?.({ slot, timeZone: nextTimeZone });
      return;
    }
    setLocalSelectedStartAt(
      updateBookingPickerSelection(slot, selectionOnly, onSelectedSlotChange),
    );
  };

  const submitDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      pending ||
      props.selectionOnly === true ||
      props.controlledSelectionOnly === true
    ) {
      return;
    }
    if (!selectedSlot) return;
    const parsed = guestBookingInputSchema.safeParse({
      startAt: selectedSlot.startAt,
      guestName,
      guestEmail,
    });
    if (!parsed.success || (props.phoneBooking && !guestPhone.trim())) {
      setDetailsError(true);
      return;
    }
    setDetailsError(false);
    props.onBook({
      startAt: parsed.data.startAt,
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      ...(props.phoneBooking ? { guestPhone: guestPhone.trim() } : {}),
    });
  };

  if (view === "details" && selectedSlot) {
    return (
      <section className="public-booking-picker public-booking-picker-details">
        <form
          className="public-booking-details"
          noValidate={Boolean(props.phoneBooking)}
          onSubmit={submitDetails}
        >
          <h2>{labels.guestDetails}</h2>
          <label>
            <span>{labels.name}</span>
            <Input
              autoComplete="name"
              autoFocus
              disabled={pending}
              maxLength={120}
              name="guestName"
              onChange={(event) => {
                setGuestName(event.target.value);
                setDetailsError(false);
              }}
              required
              value={guestName}
            />
          </label>
          <label>
            <span>{labels.email}</span>
            <Input
              autoComplete="email"
              disabled={pending}
              maxLength={254}
              name="guestEmail"
              onChange={(event) => {
                setGuestEmail(event.target.value);
                setDetailsError(false);
              }}
              required
              type="email"
              value={guestEmail}
            />
          </label>
          {props.phoneBooking ? (
            <label>
              <span>{props.phoneBooking.phoneNumberLabel}</span>
              <Input
                autoComplete="tel"
                disabled={pending}
                name="guestPhone"
                onChange={(event) => {
                  setGuestPhone(event.target.value);
                  setDetailsError(false);
                }}
                required
                type="tel"
                value={guestPhone}
              />
            </label>
          ) : null}
          <p className="public-booking-selected-time">
            {formatBookingDetails(
              selectedSlot.startAt,
              safeTimeZone,
              hourCycle,
            )}
          </p>
          {detailsError ? (
            <p className="public-booking-details-error" role="alert">
              {labels.invalidDetails}
            </p>
          ) : null}
          <footer className="public-booking-details-actions">
            <Button
              disabled={pending}
              onClick={() => {
                setLocalSelectedStartAt(null);
                setDetailsError(false);
              }}
              type="button"
              variant="ghost"
            >
              <IconChevronLeft aria-hidden="true" size={16} />
              {labels.back}
            </Button>
            <Button disabled={pending} type="submit" aria-busy={pending}>
              {pending ? labels.booking : labels.bookMeeting}
            </Button>
          </footer>
        </form>
      </section>
    );
  }

  return (
    <section className="public-booking-picker" aria-label={labels.dateAndTime}>
      <div className="public-booking-picker-calendar">
        <div className="public-booking-picker-month">
          <h2>
            {cachedDateTimeFormat(calendarPreferredLocale(), {
              month: "long",
              year: "numeric",
            }).format(visibleMonth)}
          </h2>
          <div className="public-booking-picker-month-actions">
            <Button
              aria-label={labels.previousMonth}
              className="public-booking-picker-month-button"
              disabled={pending || isCurrentMonth || !hydrated}
              onClick={() => moveMonth(-1)}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconChevronLeft aria-hidden="true" size={14} />
            </Button>
            <Button
              aria-label={labels.nextMonth}
              className="public-booking-picker-month-button"
              disabled={pending || !hydrated}
              onClick={() => moveMonth(1)}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconChevronRight aria-hidden="true" size={14} />
            </Button>
          </div>
        </div>

        <table
          className="public-booking-calendar"
          aria-label={labels.dateAndTime}
        >
          <thead>
            <tr>
              {weekdayNames.map((day, index) => (
                <th key={`${index}-${day}`} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: calendarCells.length / 7 }, (_, week) => (
              <tr key={week}>
                {calendarCells.slice(week * 7, week * 7 + 7).map((cell) => {
                  const available = availableDateSet.has(cell.key);
                  const selected = selectedDate === cell.key;
                  const today =
                    bookingDateKey(new Date(), safeTimeZone) === cell.key;

                  return (
                    <td key={cell.key}>
                      <button
                        aria-label={formatFullDate(cell.key)}
                        aria-pressed={selected}
                        className="public-booking-calendar-day"
                        data-available={available || undefined}
                        data-in-month={cell.inMonth || undefined}
                        data-selected={selected || undefined}
                        data-today={today || undefined}
                        disabled={!available || pending || !hydrated}
                        onClick={() => {
                          if (
                            selectionOnly &&
                            selectedStartAt &&
                            bookingDateKey(selectedStartAt, safeTimeZone) !==
                              cell.key
                          ) {
                            clearSelectedSlot();
                          }
                          setSelectedDate(cell.key);
                        }}
                        type="button"
                      >
                        <span>{cell.date.getDate()}</span>
                        {available ? (
                          <span
                            aria-hidden="true"
                            className="public-booking-calendar-day-dot"
                          />
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="public-booking-time-zone">
          <span>{labels.timeZone}</span>
          <Popover open={timeZoneMenuOpen} onOpenChange={setTimeZoneMenuOpen}>
            <PopoverTrigger asChild>
              <Button
                aria-label={labels.timeZone}
                className="public-booking-time-zone-trigger"
                disabled={pending || !hydrated}
                ref={timeZoneTriggerRef}
                type="button"
                variant="outline"
              >
                <span className="opacity-[0.85]">{selectedZoneLabel}</span>
                <IconChevronDown
                  aria-hidden="true"
                  className="opacity-[0.85]"
                  size={14}
                />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              avoidCollisions={false}
              className="public-booking-time-zone-menu p-0"
              onOpenAutoFocus={() => {
                timeZoneTriggerRef.current?.scrollIntoView({
                  block: "nearest",
                });
              }}
            >
              <Command>
                <CommandInput
                  aria-label={labels.searchTimeZones}
                  className="text-[13px] leading-[18px]"
                  placeholder={labels.searchTimeZones}
                />
                <CommandList>
                  <CommandEmpty>{labels.noTimeZonesFound}</CommandEmpty>
                  {zoneOptions.map((zone) => (
                    <CommandItem
                      className="text-[13px] leading-[18px]"
                      key={zone.id}
                      onSelect={() => {
                        if (selectionOnly && zone.id !== timeZone) {
                          clearSelectedSlot(zone.id);
                        }
                        onTimeZoneChange(zone.id);
                        setTimeZoneMenuOpen(false);
                      }}
                      value={`${zone.label} ${zone.id}`}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {zone.label}
                      </span>
                      {zone.id === timeZone ? (
                        <IconCheck
                          aria-hidden="true"
                          className="text-muted-foreground/40"
                          size={14}
                        />
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="public-booking-picker-times">
        {selectedDate ? (
          <h3>
            {formatBookingSelectedDate(selectedDate, undefined, safeTimeZone)}
          </h3>
        ) : null}
        <div
          aria-busy={loading}
          aria-label={loading ? labels.loadingTimes : undefined}
          className="public-booking-picker-time-list"
          role={loading ? "status" : undefined}
        >
          {loading ? (
            <div className="public-booking-picker-skeleton" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          ) : availabilityError ? null : timeSlots.length ? (
            timeSlots.map((slot) => (
              <Button
                key={slot.startAt}
                className="public-booking-picker-time"
                data-start-at={slot.startAt}
                disabled={pending || !hydrated}
                aria-label={formatBookingSlot(slot, safeTimeZone, hourCycle)}
                aria-pressed={
                  selectionOnly ? selectedStartAt === slot.startAt : undefined
                }
                onClick={() => chooseSlot(slot)}
                type="button"
                variant={
                  selectionOnly && selectedStartAt === slot.startAt
                    ? "default"
                    : "outline"
                }
              >
                {formatBookingClock(slot.startAt, safeTimeZone, hourCycle)}
              </Button>
            ))
          ) : (
            <p className="public-booking-picker-empty">
              {labels.noTimesAvailable}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

let supportedTimeZoneIds: string[] | null = null;

function platformTimeZoneIds(): string[] {
  if (!supportedTimeZoneIds) {
    const intl = Intl as typeof Intl & {
      supportedValuesOf?: (key: "timeZone") => string[];
    };
    supportedTimeZoneIds = intl.supportedValuesOf?.("timeZone") ?? [];
  }
  return supportedTimeZoneIds;
}

function publicTimeZoneLabel(id: string): string {
  return `${timeZoneOffset(id)} · ${id.replace(/_/g, " ")}`;
}

function defaultTimeZones(selectedTimeZone: string): PublicBookingTimeZone[] {
  const ids = new Set([selectedTimeZone, "UTC", ...platformTimeZoneIds()]);
  return [...ids].map((id) => ({
    id,
    label: publicTimeZoneLabel(id),
  }));
}

function timeZoneOffset(timeZone: string) {
  const safeZone = resolveValidTimeZone(timeZone);
  const value = cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: safeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  return (value ?? "GMT").replace(/^GMT/, "UTC");
}

function localeWeekStart() {
  try {
    const locale = new Intl.Locale(
      cachedDateTimeFormat(calendarPreferredLocale(), {}).resolvedOptions()
        .locale,
    ) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const firstDay =
      locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay;
    return firstDay === undefined ? 0 : firstDay % 7;
  } catch {
    return 0;
  }
}

function weekdayLabels(weekStartsOn: number) {
  const formatter = cachedDateTimeFormat(calendarPreferredLocale(), {
    weekday: "short",
    timeZone: "UTC",
  });
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(2023, 0, 1 + ((weekStartsOn + index) % 7)));
    return formatter.format(date);
  });
}

function formatFullDate(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
