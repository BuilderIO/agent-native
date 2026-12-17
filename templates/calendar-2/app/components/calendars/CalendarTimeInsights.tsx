import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent, CalendarSource } from "@shared/types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import {
  calendarInsightCategories,
  calendarTimeInsights,
} from "@/lib/calendar-time-insights";

const categoryColors = {
  oneOnOne: "bg-[hsl(var(--calendar-blue))]",
  groupMeetings: "bg-[hsl(var(--calendar-violet))]",
  needsResponse: "bg-[hsl(var(--calendar-yellow))]",
  focusTime: "bg-[hsl(var(--calendar-green))]",
};

export function CalendarTimeInsights({
  calendar,
  range,
  timeZone,
  locale,
  ownerEmail,
  events,
  state,
  onRetry,
  onClose,
}: {
  calendar: CalendarSource | undefined;
  range: { from: string; to: string };
  timeZone: string;
  locale: string;
  ownerEmail: string;
  events: readonly CalendarEvent[];
  state: "loading" | "error" | "ready";
  onRetry: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const date = cachedDateTimeFormat(locale, { dateStyle: "medium", timeZone });
  const dateRange = date.formatRange(
    Date.parse(range.from),
    Date.parse(range.to) - 1,
  );
  const insights =
    state === "ready" && calendar
      ? calendarTimeInsights(events, range, calendar, ownerEmail)
      : undefined;
  const breakdownTotal = insights
    ? Object.values(insights.breakdown).reduce((sum, amount) => sum + amount, 0)
    : 0;
  const hours = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "hour",
    unitDisplay: "short",
  });
  const minutes = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "minute",
    unitDisplay: "short",
  });
  const list = new Intl.ListFormat(locale, { style: "short", type: "unit" });
  const formatDuration = (ms: number) => {
    const totalMinutes = Math.round(ms / 60_000);
    const hourCount = Math.floor(totalMinutes / 60);
    const minuteCount = totalMinutes % 60;
    return list.format([
      ...(hourCount ? [hours.format(hourCount)] : []),
      ...(minuteCount || !hourCount ? [minutes.format(minuteCount)] : []),
    ]);
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="calendar-time-insights flex flex-col gap-4 overflow-y-auto rounded-none"
        style={{
          top: 0,
          insetInlineStart: "auto",
          insetInlineEnd: 0,
          translate: "none",
          transform: "none",
          width: "100%",
          maxWidth: "26rem",
          height: "100dvh",
        }}
      >
        <div className="grid gap-1 pe-7">
          <DialogTitle>{t("calendarStudio.insights.title")}</DialogTitle>
          <DialogDescription>{dateRange}</DialogDescription>
        </div>
        {state === "loading" ? (
          <p role="status">{t("calendarStudio.loadingEvents")}</p>
        ) : null}
        {state === "error" ? (
          <div className="grid gap-3">
            <p role="alert">{t("calendarStudio.insights.error")}</p>
            <Button
              className="justify-self-start"
              variant="outline"
              onClick={onRetry}
            >
              {t("calendarStudio.retry")}
            </Button>
          </div>
        ) : null}
        {state === "ready" && !calendar ? (
          <p>{t("calendarStudio.insights.noPrimary")}</p>
        ) : null}
        {insights ? (
          <>
            <section className="grid gap-3 rounded-lg border p-4">
              <h3 className="font-semibold">
                {t("calendarStudio.insights.meetingTime")}
              </h3>
              <p className="text-2xl font-semibold tabular-nums">
                {formatDuration(insights.meetingTime)}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("calendarStudio.insights.meetingCount", {
                  count: insights.meetings,
                })}
              </p>
            </section>
            <section className="grid gap-3 rounded-lg border p-4">
              <h3 className="font-semibold">
                {t("calendarStudio.insights.breakdown")}
              </h3>
              {breakdownTotal ? (
                <div
                  aria-hidden="true"
                  className="flex h-2 overflow-hidden rounded-full"
                >
                  {calendarInsightCategories.map((category) => (
                    <div
                      key={category}
                      className={categoryColors[category]}
                      style={{
                        width: `${(insights.breakdown[category] / breakdownTotal) * 100}%`,
                      }}
                    />
                  ))}
                </div>
              ) : null}
              <dl className="grid gap-1.5 text-sm">
                {calendarInsightCategories.map((category) => (
                  <div className="flex justify-between gap-2" key={category}>
                    <dt className="flex items-center gap-2">
                      <span
                        className={`size-2 rounded-full ${categoryColors[category]}`}
                        aria-hidden="true"
                      />
                      {t(`calendarStudio.insights.${category}`)}
                    </dt>
                    <dd className="whitespace-nowrap tabular-nums">
                      {formatDuration(insights.breakdown[category])}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="grid gap-3 rounded-lg border p-4">
              <h3 className="font-semibold">
                {t("calendarStudio.insights.people")}
              </h3>
              {insights.people.length ? (
                <ul className="grid gap-1.5 text-sm">
                  {insights.people.map((person) => (
                    <li
                      className="flex justify-between gap-2"
                      key={person.email}
                    >
                      <span className="min-w-0 truncate">{person.name}</span>
                      <span className="whitespace-nowrap tabular-nums">
                        {formatDuration(person.duration)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("calendarStudio.insights.noPeople")}
                </p>
              )}
            </section>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
