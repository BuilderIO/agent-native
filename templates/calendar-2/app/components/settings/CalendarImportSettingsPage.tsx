import { useT } from "@agent-native/core/client/i18n";
import { CALENDAR_IMPORT_MAX_BYTES } from "@shared/calendar-import";
import { useId, useRef, useState, type FormEvent } from "react";

import { Button, Input } from "@/components/house/forms";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

import { SettingsLink } from "./SettingsControls";

export function CalendarImportSettingsPage({
  googleConnected,
}: {
  googleConnected: boolean | undefined;
}) {
  const { session } = useSession();
  return (
    <CalendarImportSettingsForm
      key={session?.email}
      ownerEmail={session?.email}
      googleConnected={googleConnected}
    />
  );
}

function CalendarImportSettingsForm({
  ownerEmail,
  googleConnected,
}: {
  ownerEmail: string | undefined;
  googleConnected: boolean | undefined;
}) {
  const t = useT();
  const headingId = useId();
  const sources = useActionQuery(
    "list-exportable-calendars",
    {},
    {
      enabled: Boolean(ownerEmail),
      method: "GET",
      queryKeyScope: [ownerEmail],
    },
  );
  const calendars = sources.data?.calendars ?? [];
  const [file, setFile] = useState<File | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const calendarId = calendars.some(({ id }) => id === selectedId)
    ? selectedId
    : (calendars[0]?.id ?? "");
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
  } | null>(null);
  const runImport = useActionMutation("import-local-calendar");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!calendarId || !file || submitting.current) return;
    const format = /\.(ics|csv)$/i.exec(file.name)?.[1]?.toLowerCase();
    if (format !== "ics" && format !== "csv") {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.importCalendarFormat", {
          defaultValue: "Choose an .ics or .csv file.",
        }),
      );
      return;
    }
    if (file.size > CALENDAR_IMPORT_MAX_BYTES) {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.importCalendarSize", {
          defaultValue: "Choose a calendar file that is 256 KB or smaller.",
        }),
      );
      return;
    }
    submitting.current = true;
    setPending(true);
    setError("");
    setResult(null);
    try {
      const text = await file.text();
      const imported = await runImport.mutateAsync({
        calendarId,
        format,
        text,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setResult(imported);
    } catch (cause) {
      setError(
        actionErrorMessage(cause) ??
          t(/* i18n-key-ignore */ "calendarStudio.settings.importCalendarFailed", {
            defaultValue: "Could not import the calendar file. Try again.",
          }),
      );
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section className="calendar-settings-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="calendar-settings-heading">
        {t("calendarStudio.settingsPageTitle.importCalendar")}
      </h2>
      {sources.isError ? (
        <div className="calendar-settings-field gap-3">
          <p role="alert">
            {t(/* i18n-key-ignore */ "calendarStudio.settings.exportListFailed", {
              defaultValue: "Could not load your calendars.",
            })}
          </p>
          <Button type="button" onClick={() => void sources.refetch()}>
            {t(/* i18n-key-ignore */ "calendarStudio.settings.exportRetry", {
              defaultValue: "Try again",
            })}
          </Button>
        </div>
      ) : sources.isPending ? (
        <p role="status">{t("calendarStudio.loadingCalendar")}</p>
      ) : calendars.length === 0 ? (
        <p className="calendar-settings-description">
          {t(/* i18n-key-ignore */ "calendarStudio.settings.importNoCalendars", {
            defaultValue: "Create a local calendar before importing events.",
          })}
        </p>
      ) : (
        <form
          className="calendar-settings-field gap-3"
          onSubmit={(event) => void submit(event)}
        >
          <label className="calendar-settings-field">
            <span className="calendar-settings-field-label">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.importFileLabel", {
                defaultValue: "Calendar file (.ics or .csv)",
              })}
            </span>
            <Input
              type="file"
              accept=".ics,.csv,text/calendar,text/csv"
              disabled={pending}
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0] ?? null);
                setError("");
                setResult(null);
              }}
            />
          </label>
          <label className="calendar-settings-field">
            <span className="calendar-settings-field-label">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.importDestinationLabel", {
                defaultValue: "Add to calendar",
              })}
            </span>
            <select
              className="min-w-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground"
              value={calendarId}
              disabled={pending}
              onChange={(event) => {
                setSelectedId(event.currentTarget.value);
                setError("");
                setResult(null);
              }}
            >
              {calendars.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={!file || pending}>
            {pending
              ? t(/* i18n-key-ignore */ "calendarStudio.settings.importCalendarPending", {
                  defaultValue: "Importing…",
                })
              : t("calendarStudio.settingsPageTitle.importCalendar")}
          </Button>
          {error ? <p role="alert">{error}</p> : null}
          {result ? (
            <p role="status">
              {t(/* i18n-key-ignore */ "calendarStudio.settings.importCalendarResult", {
                defaultValue:
                  "{{imported}} imported, {{skipped}} already in this calendar.",
                ...result,
              })}
            </p>
          ) : null}
        </form>
      )}
      {googleConnected ? (
        <SettingsLink
          href="https://calendar.google.com/calendar/r/settings/import"
          target="_blank"
          rel="noreferrer"
        >
          {t(/* i18n-key-ignore */ "calendarStudio.settings.importInGoogle", {
            defaultValue: "Import into Google Calendar",
          })}
        </SettingsLink>
      ) : null}
    </section>
  );
}
