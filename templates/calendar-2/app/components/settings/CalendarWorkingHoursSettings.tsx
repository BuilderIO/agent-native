import { useT } from "@agent-native/core/client/i18n";
import {
  CALENDAR_WEEKDAYS,
  calendarWorkingHoursSchema,
  type CalendarViewSettings,
  type CalendarWeekday,
  type CalendarWorkingHours,
} from "@shared/calendar-view-settings";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

const DEFAULT_HOURS: CalendarWorkingHours = {
  enabled: false,
  periods: CALENDAR_WEEKDAYS.slice(1, 6).map((weekday) => ({
    weekday,
    start: 9 * 60,
    end: 17 * 60,
  })),
};

type Draft = {
  enabled: boolean;
  periods: Array<{
    key: number;
    weekday: CalendarWeekday;
    start: string;
    end: string;
  }>;
};

function formatTime(minutes: number) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}

function readTime(value: string) {
  if (!/^\d{2}:\d{2}$/.test(value)) return NaN;
  const [hours, minutes] = value.split(":").map(Number) as [number, number];
  return hours * 60 + minutes;
}

function createDraft(settings: CalendarWorkingHours): Draft {
  return {
    enabled: settings.enabled,
    periods: settings.periods.map(({ weekday, start, end }, key) => ({
      key,
      weekday,
      start: formatTime(start),
      end: formatTime(end),
    })),
  };
}

export function CalendarWorkingHoursSettings({
  settings,
  onSettingsChange,
}: {
  settings: CalendarViewSettings;
  onSettingsChange: (patch: Partial<CalendarViewSettings>) => void;
}) {
  const t = useT();
  const saved = settings.workingHours ?? DEFAULT_HOURS;
  const [edits, edit] = useState<Draft | null>(null);
  const draft = edits ?? createDraft(saved);
  const weekdays = [
    ...CALENDAR_WEEKDAYS.slice(settings.weekStartsOn),
    ...CALENDAR_WEEKDAYS.slice(0, settings.weekStartsOn),
  ];
  const weekdayFormatter = cachedDateTimeFormat(calendarPreferredLocale(), {
    weekday: "long",
    timeZone: "UTC",
  });
  const parsed = calendarWorkingHoursSchema.safeParse({
    enabled: draft.enabled,
    periods: draft.periods.map(({ weekday, start, end }) => ({
      weekday,
      start: readTime(start),
      end: readTime(end),
    })),
  });
  return (
    <section
      id="calendar-settings-working-hours"
      className="calendar-settings-section"
      aria-labelledby="calendar-settings-working-hours-title"
    >
      <h2
        id="calendar-settings-working-hours-title"
        className="calendar-settings-heading"
      >
        {t("calendarStudio.settings.workingHours.title")}
      </h2>
      <p className="calendar-settings-description">
        {t("calendarStudio.settings.workingHours.description")}
      </p>
      <form
        className="mt-3 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed.success) {
            onSettingsChange({ workingHours: parsed.data });
            edit(null);
          }
        }}
      >
        <label className="flex items-center gap-2">
          <input
            className="size-4 accent-primary"
            type="checkbox"
            checked={draft.enabled}
            onChange={(event) => {
              const enabled = event.currentTarget.checked;
              edit(
                enabled
                  ? { ...draft, enabled }
                  : { ...createDraft(saved), enabled },
              );
            }}
          />
          {t("calendarStudio.settings.workingHours.enable")}
        </label>
        {draft.enabled
          ? weekdays.map((weekday) => {
              const periods = draft.periods.filter(
                (period) => period.weekday === weekday,
              );
              const label = weekdayFormatter.format(
                new Date(Date.UTC(2026, 11, 13 + weekday)),
              );
              return (
                <fieldset
                  key={weekday}
                  className="min-w-0 rounded-md border p-2"
                >
                  <legend className="px-1 text-sm font-medium">{label}</legend>
                  <div className="grid gap-2">
                    {periods.map((period) => (
                      <div
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2"
                        key={period.key}
                      >
                        {(["start", "end"] as const).map((boundary) => (
                          <label
                            className="grid min-w-0 gap-1 text-xs"
                            key={boundary}
                          >
                            {t(
                              `calendarStudio.settings.workingHours.${boundary}`,
                            )}
                            <Input
                              type="time"
                              required
                              value={period[boundary]}
                              onChange={(event) => {
                                const value = event.currentTarget.value;
                                edit({
                                  ...draft,
                                  periods: draft.periods.map((item) =>
                                    item.key === period.key
                                      ? { ...item, [boundary]: value }
                                      : item,
                                  ),
                                });
                              }}
                            />
                          </label>
                        ))}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            edit({
                              ...draft,
                              periods: draft.periods.filter(
                                (item) => item.key !== period.key,
                              ),
                            })
                          }
                        >
                          {t("calendarStudio.settings.workingHours.remove")}
                        </Button>
                      </div>
                    ))}
                    {periods.length < 4 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="justify-self-start"
                        onClick={() =>
                          edit({
                            ...draft,
                            periods: [
                              ...draft.periods,
                              {
                                key:
                                  Math.max(
                                    -1,
                                    ...draft.periods.map(({ key }) => key),
                                  ) + 1,
                                weekday,
                                start: periods.length ? "" : "09:00",
                                end: periods.length ? "" : "17:00",
                              },
                            ],
                          })
                        }
                      >
                        {t("calendarStudio.settings.workingHours.add")}
                      </Button>
                    ) : null}
                  </div>
                </fieldset>
              );
            })
          : null}
        {edits && !parsed.success ? (
          <p role="status" className="text-sm text-destructive">
            {t("calendarStudio.settings.workingHours.invalid")}
          </p>
        ) : null}
        <Button
          type="submit"
          className="justify-self-start"
          disabled={!edits || !parsed.success}
        >
          {t("calendarStudio.save")}
        </Button>
      </form>
    </section>
  );
}
