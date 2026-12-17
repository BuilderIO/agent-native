import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { saveCalendarFile } from "@/components/calendars/calendar-snapshot-download";
import { Button } from "@/components/house/forms";
import {
  actionErrorMessage,
  callInteractiveAction,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

import { SettingsLink } from "./SettingsControls";

export function CalendarExportSettingsPage({
  googleConnected,
}: {
  googleConnected: boolean | undefined;
}) {
  const { session } = useSession();
  return (
    <CalendarExportSettingsForm
      key={session?.email}
      ownerEmail={session?.email}
      googleConnected={googleConnected}
    />
  );
}

function CalendarExportSettingsForm({
  ownerEmail,
  googleConnected,
}: {
  ownerEmail: string | undefined;
  googleConnected: boolean | undefined;
}) {
  const t = useT();
  const headingId = useId();
  const choices = useActionQuery(
    "list-exportable-calendars",
    {},
    {
      enabled: Boolean(ownerEmail),
      method: "GET",
      queryKeyScope: [ownerEmail],
    },
  );
  const calendars = choices.data?.calendars ?? [];
  const [selectedId, setSelectedId] = useState("");
  const calendarId = calendars.some(({ id }) => id === selectedId)
    ? selectedId
    : (calendars[0]?.id ?? "");
  const inFlight = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!calendarId || !ownerEmail || inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setPending(true);
    setNotice(null);
    try {
      const { file } = await callInteractiveAction(
        "export-local-calendar",
        {
          calendarId,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        { method: "POST", signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (file) {
        saveCalendarFile({
          file,
          ownerEmail,
          isCurrent: () => !controller.signal.aborted,
        });
      } else {
        setNotice({
          text: t(/* i18n-key-ignore */ "calendarStudio.settings.exportCalendarEmpty", {
            defaultValue: "This calendar has no events to export.",
          }),
        });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setNotice({
          error: true,
          text:
            actionErrorMessage(error) ??
            t(/* i18n-key-ignore */ "calendarStudio.settings.exportCalendarFailed", {
              defaultValue: "Could not export the calendar. Try again.",
            }),
        });
      }
    } finally {
      inFlight.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section className="calendar-settings-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="calendar-settings-heading">
        {t("calendarStudio.settingsPageTitle.exportCalendar")}
      </h2>
      {choices.isError ? (
        <div className="calendar-settings-field gap-3">
          <p role="alert">
            {t(/* i18n-key-ignore */ "calendarStudio.settings.exportListFailed", {
              defaultValue: "Could not load your calendars.",
            })}
          </p>
          <Button type="button" onClick={() => void choices.refetch()}>
            {t(/* i18n-key-ignore */ "calendarStudio.settings.exportRetry", {
              defaultValue: "Try again",
            })}
          </Button>
        </div>
      ) : choices.isPending ? (
        <p role="status">{t("calendarStudio.loadingCalendar")}</p>
      ) : calendars.length === 0 ? (
        <p className="calendar-settings-description">
          {t(/* i18n-key-ignore */ "calendarStudio.settings.exportNoCalendars", {
            defaultValue: "You have no local calendars to export.",
          })}
        </p>
      ) : (
        <form
          className="calendar-settings-field gap-3"
          onSubmit={(event) => void submit(event)}
        >
          <label className="calendar-settings-field">
            <span className="calendar-settings-field-label">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.exportCalendarLabel", {
                defaultValue: "Calendar",
              })}
            </span>
            <select
              className="min-w-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground"
              value={calendarId}
              disabled={pending}
              onChange={(event) => {
                setSelectedId(event.currentTarget.value);
                setNotice(null);
              }}
            >
              {calendars.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={pending}>
            {pending
              ? t(/* i18n-key-ignore */ "calendarStudio.settings.exportDownloading", {
                  defaultValue: "Preparing download…",
                })
              : t(/* i18n-key-ignore */ "calendarStudio.settings.exportDownload", {
                  defaultValue: "Download .ics",
                })}
          </Button>
          {notice ? (
            <p role={notice.error ? "alert" : "status"}>{notice.text}</p>
          ) : null}
        </form>
      )}
      {googleConnected ? (
        <SettingsLink
          href="https://calendar.google.com/calendar/r/settings/export"
          target="_blank"
          rel="noreferrer"
        >
          {t(/* i18n-key-ignore */ "calendarStudio.settings.exportInGoogle", {
            defaultValue: "Export from Google Calendar",
          })}
        </SettingsLink>
      ) : null}
    </section>
  );
}
