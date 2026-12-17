import { useT } from "@agent-native/core/client/i18n";
import type { SchedulingLinkInput } from "@shared/calendar-scheduling";
import type { CalendarSource } from "@shared/types";
import { IconHelpCircle, IconLock } from "@tabler/icons-react";

import { EventCalendarPicker } from "@/components/CalendarEventCalendarPicker";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button, Switch } from "@/components/house/forms";

import { conflictCalendarsForDestination } from "./calendar-destination-preferences";

import "./SchedulingProviderCalendarFields.css";

type Destination = NonNullable<SchedulingLinkInput["providerDestination"]>;

export function SchedulingProviderCalendarFields({
  calendars,
  value,
  preferences,
  locked = false,
  onChange,
}: {
  calendars: CalendarSource[];
  value: SchedulingLinkInput["providerDestination"];
  preferences?: Readonly<Record<string, readonly string[]>> | undefined;
  locked?: boolean;
  onChange: (destination: Destination) => void;
}) {
  const t = useT();
  const choices = calendars.filter(
    (calendar) =>
      calendar.provider === "google_calendar" &&
      calendar.removedFromList !== true,
  );
  if (choices.length === 0) return null;
  const selectedCalendar = choices.find(
    (calendar) => calendar.id === value?.calendarId,
  );
  const savedConflictIds = value?.conflictCalendarIds ?? [];
  const conflictsEnabled = savedConflictIds.length > 0;
  const checked = choices.filter((calendar) =>
    savedConflictIds.includes(calendar.id),
  );
  const chooseDestination = (calendarId: string) =>
    onChange({
      calendarId,
      conflictCalendarIds: conflictCalendarsForDestination(
        calendarId,
        preferences,
      ),
      consent: true,
    });
  const changeConflicts = (ids: string[]) => {
    if (value) onChange({ ...value, conflictCalendarIds: ids });
  };
  return (
    <section className="scheduling-provider-calendar-fields">
      <div
        className="scheduling-provider-destination"
        title={
          locked ? t("calendarStudio.scheduling.calendarLocked") : undefined
        }
      >
        <EventCalendarPicker
          calendars={choices}
          selectedCalendar={selectedCalendar}
          disabled={locked}
          isCalendarDisabled={(calendar) =>
            calendar.readOnly === true ||
            (calendar.accessRole !== "owner" &&
              calendar.accessRole !== "writer")
          }
          calendarDisabledReason={(calendar) =>
            calendar.readOnly === true ||
            (calendar.accessRole !== "owner" &&
              calendar.accessRole !== "writer")
              ? t("calendarStudio.readOnlyCalendar")
              : null
          }
          eventColorId={null}
          colorPickerEnabled={false}
          onCalendarChange={chooseDestination}
          onColorChange={() => {}}
        />
        {locked ? <IconLock size={14} aria-hidden="true" /> : null}
      </div>
      {value ? (
        <>
          <div className="scheduling-provider-conflict-toggle">
            <Switch
              checked={conflictsEnabled}
              aria-label={t("calendarStudio.scheduling.avoidConflicts")}
              onCheckedChange={(enabled) =>
                changeConflicts(enabled ? [value.calendarId] : [])
              }
            />
            <span>{t("calendarStudio.scheduling.avoidConflicts")}</span>
            <span
              title={t(
                conflictsEnabled
                  ? "calendarStudio.scheduling.avoidConflictsOnHelp"
                  : "calendarStudio.scheduling.avoidConflictsOffHelp",
              )}
            >
              <IconHelpCircle
                size={15}
                aria-label={t("calendarStudio.scheduling.avoidConflictsHelp")}
              />
            </span>
          </div>
          {conflictsEnabled ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className="scheduling-provider-conflict-picker"
                  aria-label={t(
                    "calendarStudio.scheduling.conflictCalendarsSelected",
                    { count: savedConflictIds.length },
                  )}
                >
                  <span>
                    {checked[0]?.name ??
                      t("calendarStudio.scheduling.conflictCalendarsSelected", {
                        count: savedConflictIds.length,
                      })}
                  </span>
                  {savedConflictIds.length > 1 ? (
                    <span className="scheduling-provider-conflict-detail">
                      {t("calendarStudio.scheduling.conflictCalendarsMore", {
                        count: savedConflictIds.length - 1,
                      })}
                    </span>
                  ) : null}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="left"
                align="start"
                className="max-h-72 w-64 overflow-y-auto"
              >
                {choices.map((calendar) => (
                  <DropdownMenuCheckboxItem
                    key={calendar.id}
                    checked={value.conflictCalendarIds.includes(calendar.id)}
                    onSelect={(event) => event.preventDefault()}
                    onCheckedChange={(enabled) =>
                      changeConflicts(
                        enabled
                          ? [...value.conflictCalendarIds, calendar.id]
                          : value.conflictCalendarIds.filter(
                              (id) => id !== calendar.id,
                            ),
                      )
                    }
                  >
                    {calendar.name}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
