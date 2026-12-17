import { useInlineEmbedHeight } from "@agent-native/toolkit/app/house/inline-embed";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  calendarTimeFormatHourCycle,
  parseCalendarViewSettings,
  type CalendarDisplayTimeZone,
} from "@shared/calendar-view-settings";
import type { CalendarPayload } from "@shared/types";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router";

import {
  dateKeyAtTimeZone,
  wallTimeAt,
  zonedDayEnd,
  zonedDayStart,
} from "@/components/calendar-grid-time-zone";
import { getCalendarGridTimeZones } from "@/components/calendars/CalendarTimeZoneControls";
import { CalendarStudioGridSurface } from "@/components/views/CalendarStudioGridSurface";
import { useSession } from "@/lib/calendar-action-hooks";
import { calendarEventsForWindow } from "@/lib/calendar-event-window";
import { calendarReadFailureText } from "@/lib/calendar-read-failure";
import {
  readCalendarSwrSnapshot,
  writeCalendarSwrSnapshot,
} from "@/lib/calendar-swr-cache";
import { calendarThemeMode } from "@/lib/calendar-theme";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";
import { useThemeFamilyAttribute } from "@/lib/use-theme-family-attribute";

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function cardDayKey(value: string | null, timeZone: string): string {
  if (value && DAY_KEY.test(value)) {
    const date = new Date(value + "T00:00:00.000Z");
    if (
      Number.isFinite(date.valueOf()) &&
      date.toISOString().startsWith(value)
    ) {
      return value;
    }
  }
  return dateKeyAtTimeZone(new Date(), timeZone);
}

function openingMinute(value: string | null): number | undefined {
  const hour = Number(value ?? Number.NaN);
  return Number.isFinite(hour) && hour >= 0 && hour < 24
    ? Math.round(hour * 60)
    : undefined;
}

function formatInlineCardTimeZoneLabel(
  zone: CalendarDisplayTimeZone,
  instant: number,
  locale: string | undefined,
  fallback: string,
): string {
  const custom = zone.label?.trim();
  if (custom) return custom;
  const shortName = new Intl.DateTimeFormat(locale, {
    timeZone: zone.id,
    timeZoneName: "short",
  })
    .formatToParts(instant)
    .find((part) => part.type === "timeZoneName")
    ?.value.trim();
  return shortName || fallback;
}

export default function CalendarDayCardRoute() {
  const t = useT();
  const { locale } = useLocale();
  const { forcedTheme, setTheme } = useTheme();
  const [params] = useSearchParams();
  const location = useLocation();
  const themeFamily = useThemeFamilyAttribute();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const [mountTime] = useState(() => Date.now());
  const [deviceTimeZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const cardRef = useRef<HTMLDivElement>(null);
  useInlineEmbedHeight(true, cardRef);
  const dayKey = cardDayKey(params.get("date"), deviceTimeZone);
  const dayNoonUtc = Date.parse(`${dayKey}T12:00:00.000Z`);
  const readRange = {
    from: new Date(dayNoonUtc - 2 * DAY_MS).toISOString(),
    to: new Date(dayNoonUtc + 2 * DAY_MS).toISOString(),
  };
  const swrSnapshot = useMemo(
    () =>
      sessionEmail
        ? readCalendarSwrSnapshot(sessionEmail, readRange)
        : undefined,
    [sessionEmail, readRange.from, readRange.to],
  );
  const settingsQuery = useActionQuery("get-calendar-view-settings", {});
  const eventQuery = useActionQuery<CalendarPayload>("list-events", readRange, {
    queryKeyScope: [sessionEmail],
    initialData: () => swrSnapshot?.payload,
    initialDataUpdatedAt: () =>
      swrSnapshot ? Math.min(swrSnapshot.updatedAt, mountTime - 1) : undefined,
    staleTime: (query) => (query.state.dataUpdatedAt < mountTime ? 0 : 60_000),
  });
  useEffect(() => {
    if (
      !sessionEmail ||
      !eventQuery.data ||
      eventQuery.dataUpdatedAt < mountTime ||
      eventQuery.data.coverage?.complete !== true
    ) {
      return;
    }
    writeCalendarSwrSnapshot(
      sessionEmail,
      readRange,
      eventQuery.data,
      eventQuery.dataUpdatedAt,
    );
  }, [
    sessionEmail,
    readRange.from,
    readRange.to,
    eventQuery.data,
    eventQuery.dataUpdatedAt,
    mountTime,
  ]);
  const settings = parseCalendarViewSettings(settingsQuery.data);
  useEffect(() => {
    if (forcedTheme || !settingsQuery.isSuccess) return;
    setTheme(settings.interfaceTheme);
  }, [forcedTheme, setTheme, settings.interfaceTheme, settingsQuery.isSuccess]);
  const timeZones = getCalendarGridTimeZones(
    settings.displayTimeZones,
    deviceTimeZone,
    null,
  );
  const primaryTimeZoneId =
    timeZones.find((zone) => zone.role === "primary")?.id ?? deviceTimeZone;
  const hasSwrEvents = swrSnapshot?.payload.coverage?.complete === true;
  const loading =
    !hasSwrEvents && (settingsQuery.isPending || eventQuery.isPending);
  const events = loading
    ? []
    : calendarEventsForWindow(
        (eventQuery.data?.events ?? []).filter(
          (event) =>
            event.calendarVisible &&
            (settings.showDeclinedEvents ||
              !isCalendarEventDeclinedByCurrentUser(event)),
        ),
        {
          from: new Date(
            zonedDayStart(dayKey, primaryTimeZoneId),
          ).toISOString(),
          to: new Date(zonedDayEnd(dayKey, primaryTimeZoneId)).toISOString(),
        },
        primaryTimeZoneId,
      );
  const failedQuery = eventQuery.isError
    ? eventQuery
    : settingsQuery.isError
      ? settingsQuery
      : null;
  const allDayCount = events.filter((event) => event.allDay).length;
  const dayStart = zonedDayStart(dayKey, primaryTimeZoneId);
  const dayEnd = zonedDayEnd(dayKey, primaryTimeZoneId);
  const minuteAt = (timestamp: string) => {
    const time = Date.parse(timestamp);
    if (time <= dayStart) return 0;
    if (time >= dayEnd) return 1440;
    const { hour, minute } = wallTimeAt(time, primaryTimeZoneId);
    return hour * 60 + minute;
  };
  const timed = events.filter((event) => !event.allDay);
  const inferredStart = timed.length
    ? Math.max(
        0,
        Math.floor(
          Math.min(...timed.map((event) => minuteAt(event.startAt))) / 30,
        ) *
          30 -
          30,
      )
    : 9 * 60;
  const inferredEnd = timed.length
    ? Math.min(
        1440,
        Math.ceil(
          Math.max(...timed.map((event) => minuteAt(event.endAt))) / 30,
        ) *
          30 +
          30,
      )
    : 11 * 60;
  const startMinute =
    openingMinute(params.get("startHour")) ??
    openingMinute(params.get("focusHour")) ??
    inferredStart;
  const endMinute = openingMinute(params.get("endHour")) ?? inferredEnd;
  const heading = new Intl.DateTimeFormat(locale, {
    timeZone: primaryTimeZoneId,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(dayStart);
  return (
    <div
      ref={cardRef}
      className="calendar-shell calendar-inline-card flex min-h-0 w-full flex-col overflow-hidden"
    >
      <div className="flex items-baseline gap-3 px-3 pb-1 pt-2 text-sm text-muted-foreground">
        <time dateTime={dayKey}>{heading}</time>
        {allDayCount > 0 ? (
          <span className="text-xs">
            {t("calendarStudio.settings.menuBar.allDayEvents")}: {allDayCount}
          </span>
        ) : null}
      </div>
      <CalendarStudioGridSurface
        key={dayKey}
        mode="day"
        showAllDaySection={false}
        date={new Date(`${dayKey}T12:00:00`)}
        events={events}
        loading={loading}
        referenceTheme={
          calendarThemeMode(location.search, themeFamily) !== null
        }
        inlineTimeRange={{ startMinute, endMinute }}
        weekStartsOn={settings.weekStartsOn}
        showWeekNumbers={false}
        hourCycle={calendarTimeFormatHourCycle(settings.timeFormat)}
        timeZones={timeZones}
        renderTimeZoneHeader={(zone, defaultLabel, cellProps) => {
          const compactLabel = formatInlineCardTimeZoneLabel(
            zone,
            dayStart,
            locale,
            defaultLabel,
          );
          return (
            <div
              {...cellProps}
              className={`${cellProps.className ?? ""} calendar-inline-card-timezone-track`.trim()}
              data-inline-leading={
                zone.id === timeZones[0]?.id ? "true" : undefined
              }
              title={zone.label?.trim() || defaultLabel}
            >
              <span className="calendar-timezone-name">{compactLabel}</span>
            </div>
          );
        }}
        selectedEventId={undefined}
        onMoveEvent={undefined}
        canCreateEvent={false}
        canMoveEvent={() => false}
        onSelectDate={() => {}}
        onCreateAt={() => {}}
        onOpenEventPopover={() => {}}
        readFailure={
          failedQuery && !failedQuery.isFetching
            ? calendarReadFailureText(t, failedQuery.error)
            : undefined
        }
        onRetry={() => {
          void settingsQuery.refetch();
          void eventQuery.refetch();
        }}
      />
    </div>
  );
}
