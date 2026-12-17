import { useT } from "@agent-native/core/client/i18n";
import {
  MAX_CALENDAR_WORLD_CLOCK_ZONES,
  type CalendarViewSettings,
} from "@shared/calendar-view-settings";
import { IconX } from "@tabler/icons-react";
import { useMemo } from "react";

import { zoneCatalog, zoneCityLabel } from "@/components/calendar-time-zones";
import { Button } from "@/components/ui/button";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

export function CalendarWorldClockSettings({
  settings,
  onSettingsChange,
}: {
  settings: CalendarViewSettings;
  onSettingsChange: (patch: Partial<CalendarViewSettings>) => void;
}) {
  const t = useT();
  const locale = calendarPreferredLocale();
  const options = useMemo(() => {
    if (!settings.showWorldClock) return [];
    return zoneCatalog(new Date(), locale)
      .filter(({ id }) => id === "UTC" || id.includes("/"))
      .sort((a, b) => a.city.localeCompare(b.city, locale));
  }, [settings.showWorldClock, locale]);
  const zones = settings.worldClockTimeZones;

  return (
    <section
      id="calendar-settings-world-clock"
      className="calendar-settings-section"
      aria-labelledby="calendar-settings-world-clock-title"
    >
      <h2
        className="calendar-settings-heading"
        id="calendar-settings-world-clock-title"
      >
        {t("calendarStudio.settings.worldClock")}
      </h2>
      <label className="calendar-settings-field">
        <span className="calendar-settings-field-label">
          {t("calendarStudio.settings.showWorldClock")}
        </span>
        <input
          className="size-4 accent-primary"
          type="checkbox"
          checked={settings.showWorldClock}
          onChange={(event) =>
            onSettingsChange({ showWorldClock: event.currentTarget.checked })
          }
        />
      </label>
      {settings.showWorldClock ? (
        <>
          {zones.length ? (
            <ul className="mt-2 grid gap-1">
              {zones.map((zone) => (
                <li
                  className="flex items-center justify-between gap-2"
                  key={zone}
                >
                  <span>{zoneCityLabel(zone)}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t(
                      "calendarStudio.settings.removeWorldClockZone",
                      {
                        city: zoneCityLabel(zone),
                      },
                    )}
                    onClick={() =>
                      onSettingsChange({
                        worldClockTimeZones: zones.filter(
                          (item) => item !== zone,
                        ),
                      })
                    }
                  >
                    <IconX size={16} aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="calendar-settings-description">
              {t("calendarStudio.settings.worldClockEmpty")}
            </p>
          )}
          <label className="calendar-settings-field calendar-settings-field-spaced">
            <span className="calendar-settings-field-label">
              {t("calendarStudio.settings.addWorldClockZone")}
            </span>
            <select
              className="min-w-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground"
              value=""
              disabled={zones.length >= MAX_CALENDAR_WORLD_CLOCK_ZONES}
              onChange={(event) => {
                const id = event.currentTarget.value;
                if (id && !zones.includes(id)) {
                  onSettingsChange({ worldClockTimeZones: [...zones, id] });
                }
              }}
            >
              <option disabled value="">
                {t("calendarStudio.settings.chooseWorldClockZone")}
              </option>
              {options
                .filter(({ id }) => !zones.includes(id))
                .map(({ id, city }) => (
                  <option key={id} value={id}>
                    {city} ({id})
                  </option>
                ))}
            </select>
          </label>
        </>
      ) : null}
    </section>
  );
}
