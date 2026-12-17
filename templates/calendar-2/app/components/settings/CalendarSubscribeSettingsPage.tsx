import { useT } from "@agent-native/core/client/i18n";
import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button, Input } from "@/components/house/forms";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

import { SettingsLink } from "./SettingsControls";

export function CalendarSubscribeSettingsPage({
  onConnect,
}: {
  onConnect?: (() => void) | undefined;
}) {
  const { session } = useSession();
  return (
    <CalendarSubscriptionForm
      key={session?.email}
      sessionEmail={session?.email}
      onConnect={onConnect}
    />
  );
}

function CalendarSubscriptionForm({
  sessionEmail,
  onConnect,
}: {
  sessionEmail: string | undefined;
  onConnect: (() => void) | undefined;
}) {
  const t = useT();
  const headingId = useId();
  const emailId = useId();
  const accountId = useId();
  const [email, setEmail] = useState("");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const connection = useActionQuery(
    "get-google-calendar-connection",
    {},
    {
      enabled: Boolean(sessionEmail),
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const subscribe = useActionMutation("subscribe-to-calendar");
  const accounts = (connection.data?.connections ?? []).filter(
    (item) => item.status === "connected" && item.grantedToApp,
  );
  const selected =
    accounts.length === 1
      ? accounts[0]
      : accounts.find((item) => item.id === selectedAccount);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const calendarEmail = email.trim();
    if (!selected || !calendarEmail || submitting.current) return;
    submitting.current = true;
    setResult("");
    setError("");
    try {
      const saved = await subscribe.mutateAsync({
        calendarEmail,
        connectionId: selected.id,
      });
      setResult(
        t(
          saved.alreadySubscribed
            ? "calendarStudio.settings.subscription.alreadyAdded"
            : "calendarStudio.settings.subscription.added",
          { name: saved.name },
        ),
      );
      setEmail("");
    } catch (cause) {
      setError(
        actionErrorMessage(cause) ??
          t("calendarStudio.settings.subscription.failed"),
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section className="calendar-settings-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="calendar-settings-heading">
        {t("calendarStudio.settingsPageTitle.subscribeCalendar")}
      </h2>
      <p className="calendar-settings-description">
        {t("calendarStudio.settings.subscription.description")}
      </p>
      {connection.isPending ? (
        <p role="status">{t("calendarStudio.settings.subscription.loading")}</p>
      ) : connection.isError ? (
        <div className="calendar-settings-field gap-3">
          <p role="alert">
            {t("calendarStudio.settings.subscription.loadFailed")}
          </p>
          <Button onClick={() => void connection.refetch()}>
            {t("calendarStudio.retry")}
          </Button>
        </div>
      ) : accounts.length === 0 ? (
        <div className="calendar-settings-field gap-3">
          <p className="calendar-settings-description">
            {t("calendarStudio.settings.subscription.needsConnection")}
          </p>
          {onConnect && (
            <Button onClick={onConnect}>
              {t("calendarStudio.connectGoogleCalendar")}
            </Button>
          )}
        </div>
      ) : (
        <form
          className="calendar-settings-field gap-3"
          onSubmit={(event) => void submit(event)}
        >
          {accounts.length > 1 && (
            <>
              <label
                className="calendar-settings-field-label"
                htmlFor={accountId}
              >
                {t("calendarStudio.settings.subscription.account")}
              </label>
              <select
                className="min-w-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground"
                id={accountId}
                value={selected?.id ?? ""}
                onChange={(event) => setSelectedAccount(event.target.value)}
                disabled={subscribe.isPending}
                required
              >
                <option value="" disabled>
                  {t("calendarStudio.settings.subscription.chooseAccount")}
                </option>
                {accounts.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.accountLabel ?? item.label}
                  </option>
                ))}
              </select>
            </>
          )}
          <label className="calendar-settings-field-label" htmlFor={emailId}>
            {t("calendarStudio.settings.subscription.calendarEmail")}
          </label>
          <Input
            id={emailId}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={subscribe.isPending}
            maxLength={254}
            required
          />
          <Button
            type="submit"
            disabled={!selected || !email.trim() || subscribe.isPending}
          >
            {t(
              subscribe.isPending
                ? "calendarStudio.settings.subscription.submitting"
                : "calendarStudio.settings.addCalendars",
            )}
          </Button>
          {error && <p role="alert">{error}</p>}
          {result && <p role="status">{result}</p>}
          <SettingsLink
            href="https://calendar.google.com/calendar/r/settings/addcalendar"
            target="_blank"
            rel="noreferrer"
          >
            {t("calendarStudio.settings.subscription.openGoogle")}
          </SettingsLink>
        </form>
      )}
    </section>
  );
}
