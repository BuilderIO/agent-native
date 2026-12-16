import { useFormatters, useT } from "@agent-native/core/client/i18n";
import {
  IconCalendar,
  IconCalendarRepeat,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconExternalLink,
  IconPencil,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { type CSSProperties, useMemo, useState } from "react";
import { toast } from "sonner";

import type { BookingPage } from "../../../shared/booking-pages";
import type { CalendarListEntry } from "../../../shared/mail-calendar-events";
import { bookingPageAbsoluteUrl } from "../../lib/booking-pages-client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { addCalendarDays, type CalendarWeekStartsOn } from "./calendar-week";

function keyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12);
}

export function calendarMonthGrid(
  month: Date,
  weekStartsOn: CalendarWeekStartsOn,
) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const firstDay = weekStartsOn === "monday" ? 1 : 0;
  const offset = (first.getDay() - firstDay + 7) % 7;
  const start = keyOf(first);
  return Array.from({ length: 42 }, (_, index) =>
    addCalendarDays(start, index - offset),
  );
}

export function CalendarMiniMonth({
  date,
  today,
  weekStartsOn,
  onSelect,
}: {
  date: string;
  today: string;
  weekStartsOn: CalendarWeekStartsOn;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const { formatDate } = useFormatters();
  const selected = parseKey(date);
  const [shown, setShown] = useState(
    () => new Date(selected.getFullYear(), selected.getMonth(), 1, 12),
  );
  const selectedMonth = selected.getFullYear() * 12 + selected.getMonth();
  const [followed, setFollowed] = useState(selectedMonth);
  if (followed !== selectedMonth) {
    setFollowed(selectedMonth);
    setShown(new Date(selected.getFullYear(), selected.getMonth(), 1, 12));
  }
  const days = useMemo(
    () => calendarMonthGrid(shown, weekStartsOn),
    [shown, weekStartsOn],
  );
  const weekdayKeys = days.slice(0, 7);
  const shiftMonth = (delta: number) =>
    setShown(new Date(shown.getFullYear(), shown.getMonth() + delta, 1, 12));

  return (
    <div className="Calendar-month-view" data-testid="calendar-mini-month">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[13px] font-medium text-foreground">
          {formatDate(shown, { month: "long", year: "numeric" })}
        </span>
        <span className="flex items-center">
          <Button
            type="button"
            variant="ghost"
            aria-label={t("mail.calendar.previousMonth")}
            className="size-6 p-0 text-muted-foreground"
            onClick={() => shiftMonth(-1)}
          >
            <IconChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-label={t("mail.calendar.nextMonth")}
            className="size-6 p-0 text-muted-foreground"
            onClick={() => shiftMonth(1)}
          >
            <IconChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground">
        {weekdayKeys.map((key) => (
          <span key={key} className="py-1">
            {formatDate(parseKey(key), { weekday: "narrow" })}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center text-[12px]">
        {days.map((key) => {
          const value = parseKey(key);
          const inMonth = value.getMonth() === shown.getMonth();
          const isSelected = key === date;
          return (
            <button
              key={key}
              type="button"
              aria-label={formatDate(value, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
              aria-current={key === today ? "date" : undefined}
              aria-pressed={isSelected}
              onClick={() => onSelect(key)}
              className={`mx-auto my-0.5 flex size-7 items-center justify-center rounded-full outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                isSelected
                  ? "bg-primary text-primary-foreground"
                  : key === today
                    ? "font-semibold text-primary hover:bg-accent"
                    : inMonth
                      ? "text-foreground hover:bg-accent"
                      : "text-muted-foreground/60 hover:bg-accent"
              }`}
            >
              {formatDate(value, { day: "numeric" })}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RailHeader({
  icon,
  title,
  addLabel,
  onAdd,
}: {
  icon: React.ReactNode;
  title: string;
  addLabel: string;
  onAdd?: (() => void) | undefined;
}) {
  return (
    <div className="CalendarAccountList-header flex items-center gap-2">
      {icon}
      <h2 className="flex-1 text-[13px] font-medium text-foreground">
        {title}
      </h2>
      <Button
        type="button"
        variant="ghost"
        aria-label={addLabel}
        disabled={!onAdd}
        onClick={onAdd}
        className="size-6 p-0 text-muted-foreground"
      >
        <IconPlus aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

function groupCalendarsByAccount(calendars: readonly CalendarListEntry[]) {
  const groups = new Map<string, CalendarListEntry[]>();
  for (const entry of calendars) {
    const existing = groups.get(entry.accountEmail);
    if (existing) existing.push(entry);
    else groups.set(entry.accountEmail, [entry]);
  }
  return [...groups.entries()];
}

export function CalendarRailSections({
  bookingPages = [],
  onAddBookingPage,
  onEditBookingPage,
  onCopyBookingPageLink,
  onDeleteBookingPage,
  calendars = [],
  hiddenCalendarIds,
  onToggleCalendar,
  onAddCalendarAccount,
}: {
  bookingPages?: readonly BookingPage[];
  onAddBookingPage?: (() => void) | undefined;
  onEditBookingPage?: ((page: BookingPage) => void) | undefined;
  onCopyBookingPageLink?: ((page: BookingPage) => void) | undefined;
  onDeleteBookingPage?:
    | ((page: BookingPage) => void | Promise<unknown>)
    | undefined;
  calendars?: readonly CalendarListEntry[];
  hiddenCalendarIds?: ReadonlySet<string>;
  onToggleCalendar?: ((calendarId: string) => void) | undefined;
  onAddCalendarAccount?: (() => void) | undefined;
}) {
  const t = useT();
  const [deletingBookingPage, setDeletingBookingPage] = useState(false);
  const [collapsedAccounts, setCollapsedAccounts] = useState<
    ReadonlySet<string>
  >(new Set());
  const groupedCalendars = useMemo(
    () => groupCalendarsByAccount(calendars),
    [calendars],
  );

  const deletePage = async (page: BookingPage) => {
    if (!onDeleteBookingPage) return;
    setDeletingBookingPage(true);
    try {
      await onDeleteBookingPage(page);
    } catch {
      toast.error(t("mail.calendar.deleteBookingPageFailed"));
    } finally {
      setDeletingBookingPage(false);
    }
  };

  const toggleAccountCollapsed = (accountEmail: string) => {
    setCollapsedAccounts((previous) => {
      const next = new Set(previous);
      if (next.has(accountEmail)) next.delete(accountEmail);
      else next.add(accountEmail);
      return next;
    });
  };

  return (
    <>
      <section data-testid="calendar-booking-pages" className="flex flex-col">
        <RailHeader
          icon={
            <IconCalendarRepeat
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
          }
          title={t("mail.calendar.bookingPages")}
          addLabel={t("mail.calendar.addBookingPage")}
          onAdd={onAddBookingPage}
        />
        {bookingPages.length > 0 ? (
          <ul className="mt-1.5 flex flex-col gap-1">
            {bookingPages.map((page) => (
              <li
                key={page.id}
                data-testid={`calendar-booking-page-${page.id}`}
                className="group flex items-center gap-1 rounded px-1 py-1 text-[12px] hover:bg-accent/60"
              >
                <button
                  type="button"
                  onClick={() => onCopyBookingPageLink?.(page)}
                  className="min-w-0 flex-1 truncate text-left text-foreground/90 outline-none focus-visible:underline"
                  title={`${page.name} (${page.durationMinutes}m)`}
                >
                  {page.name}
                </button>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {page.durationMinutes}m
                </span>
                <span className="flex shrink-0 items-center">
                  {onCopyBookingPageLink ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Copy link for ${page.name}`}
                      className="size-5 p-0 text-muted-foreground"
                      onClick={() => onCopyBookingPageLink(page)}
                    >
                      <IconCopy aria-hidden="true" className="size-3.5" />
                    </Button>
                  ) : null}
                  <a
                    href={bookingPageAbsoluteUrl(page.id)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Preview ${page.name}`}
                    className="inline-flex size-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <IconExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                  {onEditBookingPage ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${page.name}`}
                      className="size-5 p-0 text-muted-foreground"
                      onClick={() => onEditBookingPage(page)}
                    >
                      <IconPencil aria-hidden="true" className="size-3.5" />
                    </Button>
                  ) : null}
                  {onDeleteBookingPage ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${page.name}`}
                          className="size-5 p-0 text-muted-foreground"
                          disabled={deletingBookingPage}
                        >
                          <IconTrash aria-hidden="true" className="size-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("mail.calendar.bookingPages")}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("mail.autoArchive.deleteTitle", {
                              name: page.name,
                            })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>
                            {t("common.cancel")}
                          </AlertDialogCancel>
                          <AlertDialogAction
                            variant="destructive"
                            onClick={() => void deletePage(page)}
                          >
                            {t("mail.calendar.deleteEvent")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <section data-testid="calendar-calendars" className="flex flex-col">
        <RailHeader
          icon={
            <IconCalendar
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
          }
          title={t("mail.calendar.calendars")}
          addLabel={t("mail.calendar.addCalendarAccount")}
          onAdd={onAddCalendarAccount}
        />
        {groupedCalendars.length > 0 ? (
          <div className="CalendarAccountList-accounts mt-2 flex flex-col gap-3">
            {groupedCalendars.map(([accountEmail, accountCalendars]) => {
              const collapsed = collapsedAccounts.has(accountEmail);
              return (
                <div
                  key={accountEmail}
                  className="CalendarAccountList-account flex flex-col gap-1"
                >
                  <button
                    type="button"
                    className="CalendarAccountList-account-header flex items-center justify-between gap-2 text-left text-[12px] font-medium text-foreground/85 outline-none focus-visible:underline"
                    aria-expanded={!collapsed}
                    onClick={() => toggleAccountCollapsed(accountEmail)}
                  >
                    <span className="CalendarAccountList-account-header-title min-w-0 truncate">
                      {accountEmail}
                    </span>
                    {collapsed ? (
                      <IconChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                    ) : (
                      <IconChevronDown
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                    )}
                  </button>
                  {!collapsed ? (
                    <ul className="CalendarAccountList-account-calendar-list flex flex-col gap-1 pl-0.5">
                      {accountCalendars.map((calendar) => {
                        const visible = !(
                          hiddenCalendarIds?.has(calendar.id) ?? false
                        );
                        return (
                          <li key={`${accountEmail}:${calendar.id}`}>
                            <label className="flex cursor-pointer items-center gap-2 py-0.5 text-[12px] text-foreground/85">
                              <input
                                type="checkbox"
                                checked={visible}
                                data-calendar-id={calendar.id}
                                onChange={() => onToggleCalendar?.(calendar.id)}
                                className="size-3.5 shrink-0 rounded border-border accent-primary"
                                style={
                                  calendar.backgroundColor
                                    ? ({
                                        "--mail-native-checkbox-accent":
                                          calendar.backgroundColor,
                                      } as CSSProperties)
                                    : undefined
                                }
                              />
                              <span
                                aria-hidden="true"
                                className="size-2 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    calendar.backgroundColor ?? "#4285f4",
                                }}
                              />
                              <span className="min-w-0 truncate">
                                {calendar.summary}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
    </>
  );
}
