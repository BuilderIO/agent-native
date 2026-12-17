import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent, CalendarPayload } from "@shared/types";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  dateKeyAtTimeZone,
  zonedDayEnd,
  zonedDayStart,
} from "@/components/calendar-grid-time-zone";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatAgendaEventTime } from "@/components/views/calendar-agenda-event-format";
import { compareCalendarAgendaEvents } from "@/components/views/calendar-agenda-order";
import { deduplicateCalendarViewEvents } from "@/components/views/calendar-view-events";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { useActionQuery } from "@/lib/calendar-action-hooks";
import { parseDateKey } from "@/lib/calendar-dates";
import { calendarEventsForWindow } from "@/lib/calendar-event-window";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";
import { useCalendarEventReadRange } from "@/lib/use-calendar-event-read-range";

import "./CalendarPrintPreview.css";

const MAX_PRINT_DAYS = 366;
const DAY_MS = 86_400_000;

type PrintDates = { start: string; end: string };

function printWindow(dates: PrintDates, timeZone: string) {
  return {
    from: new Date(zonedDayStart(dates.start, timeZone)).toISOString(),
    to: new Date(zonedDayEnd(dates.end, timeZone)).toISOString(),
  };
}

export function calendarPrintRange(dates: PrintDates, timeZone: string) {
  const first = parseDateKey(dates.start);
  const last = parseDateKey(dates.end);
  if (
    !first ||
    !last ||
    dates.start > dates.end ||
    Date.parse(dates.end) - Date.parse(dates.start) >= DAY_MS * MAX_PRINT_DAYS
  ) {
    return null;
  }
  return printWindow(dates, timeZone);
}

function CalendarPrintPages({
  dates,
  events,
  timeZone,
  locale,
  format24HourTime,
}: {
  dates: PrintDates;
  events: CalendarEvent[];
  timeZone: string;
  locale: string;
  format24HourTime: boolean;
}) {
  const t = useT();
  const dateFormatter = cachedDateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const utcDate = (date: string) => Date.parse(date + "T00:00:00Z");
  const groups = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const start =
      event.startDate && event.allDay
        ? event.startDate
        : dateKeyAtTimeZone(Date.parse(event.startAt), timeZone);
    const groupDate = start < dates.start ? dates.start : start;
    const group = groups.get(groupDate);
    if (group) group.push(event);
    else groups.set(groupDate, [event]);
  }
  return (
    <article
      className="calendar-print-pages rounded-lg border p-4"
      aria-label={t("calendarStudio.printPreview")}
    >
      <h2 className="text-lg font-semibold">
        {dateFormatter.formatRange(utcDate(dates.start), utcDate(dates.end))}
      </h2>
      <p className="text-xs text-muted-foreground">{timeZone}</p>
      {!groups.size ? (
        <p className="mt-4">{t("calendarStudio.printEmpty")}</p>
      ) : null}
      {Array.from(groups)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, dayEvents]) => (
          <section className="mt-4" key={day}>
            <h3 className="border-b pb-1 text-sm font-semibold">
              {dateFormatter.format(utcDate(day))}
            </h3>
            <ul>
              {dayEvents.map((event) => (
                <li
                  className="calendar-print-event flex flex-wrap items-baseline gap-x-3 border-b py-1.5 text-sm"
                  key={event.id}
                >
                  <span className="min-w-24 text-muted-foreground">
                    {event.allDay
                      ? t("calendarStudio.allDay")
                      : formatAgendaEventTime(
                          event,
                          timeZone,
                          format24HourTime,
                          locale,
                        )}
                  </span>
                  <span className="min-w-0 break-words font-medium">
                    {event.title || t("calendarStudio.untitledEvent")}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </article>
  );
}

export function CalendarPrintPreview({
  initialDates,
  owner,
  timeZone,
  locale,
  format24HourTime,
  showDeclined,
  excludedIds,
  visibility,
  primaryCalendarId,
  onClose,
}: {
  initialDates: PrintDates;
  owner: string;
  timeZone: string;
  locale: string;
  format24HourTime: boolean;
  showDeclined: boolean;
  excludedIds: ReadonlySet<string>;
  visibility: ReadonlyMap<string, boolean>;
  primaryCalendarId: string;
  onClose: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [dates, setDates] = useState(initialDates);
  const [draft, setDraft] = useState(initialDates);
  const range = printWindow(dates, timeZone);
  const readRange = useCalendarEventReadRange(queryClient, range, owner);
  const query = useActionQuery<CalendarPayload>("list-events", readRange, {
    queryKeyScope: [owner],
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
    batchRefetches: false,
    foregroundRefetch: true,
  });
  const complete =
    query.isSuccess &&
    query.data.coverage?.complete === true &&
    !query.data.awaitingRead &&
    !query.data.eventReadIssues?.unreadableEvents;
  const unsaved = dates.start !== draft.start || dates.end !== draft.end;
  const events = complete
    ? deduplicateCalendarViewEvents(
        calendarEventsForWindow(query.data.events, range, timeZone).filter(
          (event) =>
            (visibility.get(event.calendarId) ?? event.calendarVisible) &&
            event.status !== "cancelled" &&
            !excludedIds.has(event.id) &&
            (showDeclined || !isCalendarEventDeclinedByCurrentUser(event)),
        ),
        primaryCalendarId,
      ).sort((left, right) =>
        compareCalendarAgendaEvents(left, right, { primaryCalendarId }),
      )
    : [];
  const validDraft = calendarPrintRange(draft, timeZone) !== null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="calendar-print-dialog flex max-h-[85dvh] max-w-3xl flex-col"
        aria-describedby={undefined}
      >
        <DialogTitle>{t("calendarStudio.printPreview")}</DialogTitle>
        <form
          className="calendar-print-controls flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (validDraft) setDates(draft);
          }}
        >
          <label className="grid gap-1 text-sm">
            {t("calendarStudio.printFrom")}
            <Input
              type="date"
              required
              value={draft.start}
              onChange={(event) =>
                setDraft({ ...draft, start: event.currentTarget.value })
              }
            />
          </label>
          <label className="grid gap-1 text-sm">
            {t("calendarStudio.endDate")}
            <Input
              type="date"
              required
              value={draft.end}
              onChange={(event) =>
                setDraft({ ...draft, end: event.currentTarget.value })
              }
            />
          </label>
          <Button
            type="submit"
            variant="secondary"
            disabled={!validDraft || !unsaved}
          >
            {t("calendarStudio.printApply")}
          </Button>
          {!validDraft ? (
            <p className="w-full text-sm text-destructive">
              {t("calendarStudio.printInvalidRange")}
            </p>
          ) : null}
        </form>
        <div className="calendar-print-content min-h-0 overflow-auto">
          {complete ? (
            <CalendarPrintPages
              dates={dates}
              events={events}
              timeZone={timeZone}
              locale={locale}
              format24HourTime={format24HourTime}
            />
          ) : query.isFetching || query.isPending ? (
            <p role="status">{t("calendarStudio.loadingEvents")}</p>
          ) : (
            <div className="flex items-center gap-3">
              <p role="alert">{t("calendarStudio.printIncomplete")}</p>
              <Button variant="outline" onClick={() => void query.refetch()}>
                {t("calendarStudio.retry")}
              </Button>
            </div>
          )}
        </div>
        <DialogFooter className="calendar-print-controls">
          <Button variant="outline" onClick={onClose}>
            {t("calendarStudio.cancel")}
          </Button>
          <Button
            onClick={() => window.print()}
            disabled={!complete || unsaved}
          >
            {t("calendarStudio.print")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
