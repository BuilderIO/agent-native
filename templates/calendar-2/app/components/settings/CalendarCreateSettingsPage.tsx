import { useT } from "@agent-native/core/client/i18n";
import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button, Input } from "@/components/house/forms";
import {
  actionErrorMessage,
  useActionMutation,
} from "@/lib/calendar-action-hooks";

import { SettingsLink } from "./SettingsControls";

export function CalendarCreateSettingsPage({
  googleConnected,
}: {
  googleConnected: boolean | undefined;
}) {
  const t = useT();
  const nameId = useId();
  const headingId = useId();
  const submitting = useRef(false);
  const [name, setName] = useState("");
  const [createdName, setCreatedName] = useState("");
  const [error, setError] = useState("");
  const create = useActionMutation("manage-calendar");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || submitting.current || googleConnected !== false) return;
    submitting.current = true;
    setCreatedName("");
    setError("");
    try {
      const calendar = await create.mutateAsync({
        operation: "create",
        name: trimmedName,
      });
      setCreatedName(calendar.name);
      setName("");
    } catch (cause) {
      setError(
        actionErrorMessage(cause) ??
          t("calendarStudio.settings.createCalendarFailed", {
            defaultValue: "Could not create the calendar. Try again.",
          }),
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section className="calendar-settings-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="calendar-settings-heading">
        {t("calendarStudio.settingsPageTitle.createCalendar")}
      </h2>
      {googleConnected ? (
        <SettingsLink
          href="https://calendar.google.com/calendar/r/settings/createcalendar"
          target="_blank"
          rel="noreferrer"
        >
          {t("calendarStudio.settings.createInGoogleCalendar", {
            defaultValue: "Create a calendar in Google Calendar",
          })}
        </SettingsLink>
      ) : googleConnected === false ? (
        <form
          className="calendar-settings-field gap-3"
          onSubmit={(event) => void submit(event)}
        >
          <label className="calendar-settings-field-label" htmlFor={nameId}>
            {t("calendarStudio.settings.newCalendarName", {
              defaultValue: "Name",
            })}
          </label>
          <Input
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={create.isPending}
            required
          />
          <Button type="submit" disabled={!name.trim() || create.isPending}>
            {t("calendarStudio.settings.createCalendarSubmit", {
              defaultValue: "Create calendar",
            })}
          </Button>
          {error && <p role="alert">{error}</p>}
          {createdName && (
            <p role="status">
              {t("calendarStudio.settings.calendarCreated", {
                defaultValue: "{{name}} was added to My calendars.",
                name: createdName,
              })}
            </p>
          )}
        </form>
      ) : (
        <p className="calendar-settings-description">
          {t("calendarStudio.settings.calendarConnectionUnavailable", {
            defaultValue: "Calendar account status is unavailable.",
          })}
        </p>
      )}
    </section>
  );
}
