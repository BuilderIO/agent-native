import { useT } from "@agent-native/core/client/i18n";
import {
  guestBookingInputSchema,
  type GuestBookingInput,
  type PublicSchedulingLink,
  type SchedulingSlot,
} from "@shared/calendar-booking";
import {
  isSafeConferenceUrl,
  recognizeCalendarEventConferenceLinks,
} from "@shared/conference-links";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import {
  publicSchedulingCreateErrorKey,
  publicSchedulingFetchFailureCopy,
} from "@/components/scheduling/public-scheduling-error-copy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

import "@/components/PublicSchedulingPage.css";
import { formatDurationUnderDay } from "@/lib/duration-format";

/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-CA";

export type PublicBookingResult =
  | {
      kind: "booked";
      title: string;
      startAt: string;
      endAt: string;
      timeZone: string;
      managementPath: string;
      meetingUrl: string;
    }
  | {
      kind: "error";
      code:
        | "unavailable"
        | "slot_unavailable"
        | "invalid"
        | "server"
        | "pending"
        | "authorization_required"
        | "provider_conflict";
    };

export function PublicSchedulingPage({
  link,
  hostName = "",
  slots,
  pending = false,
  linkExpired = false,
  noUpcomingTimes = false,
  result,
  onBook,
}: {
  link: PublicSchedulingLink | null;
  hostName?: string;
  slots: SchedulingSlot[];
  pending?: boolean;
  linkExpired?: boolean;
  noUpcomingTimes?: boolean;
  result?: PublicBookingResult;
  onBook: (input: GuestBookingInput) => void;
}) {
  const t = useT();
  const joinMeetingLabel = (url: string) => {
    const provider = recognizeCalendarEventConferenceLinks({
      description: "",
      location: url,
    })[0]?.provider;
    switch (provider) {
      case "google_meet":
        return t("calendarStudio.publicScheduling.joinGoogleMeet");
      case "zoom":
        return t("calendarStudio.publicScheduling.joinZoom");
      case "microsoft_teams":
        return t("calendarStudio.publicScheduling.joinTeams");
      case "webex":
        return t("calendarStudio.publicScheduling.joinWebex");
      default:
        return t("calendarStudio.publicScheduling.joinMeeting");
    }
  };
  const [selectedStartAt, setSelectedStartAt] = useState<string | null>(null);
  const [unavailableStartTimes, setUnavailableStartTimes] = useState<string[]>(
    [],
  );
  const lastSubmittedStartAt = useRef<string | null>(null);
  const [dismissedResult, setDismissedResult] = useState(false);
  const [now, setNow] = useState(0);
  const [validationError, setValidationError] = useState<
    "chooseAvailableTime" | "checkDetails" | null
  >(null);
  const expirationTimestamp = link?.expiresAt
    ? Date.parse(link.expiresAt)
    : null;
  const expired = expirationTimestamp !== null && expirationTimestamp <= now;
  const singleUseBookingCompleted =
    Boolean(link?.singleUse) && result?.kind === "booked";
  const unavailableResultStartAt =
    result?.kind === "booked" ? result.startAt : null;

  useEffect(() => {
    const takenStartAt =
      result?.kind === "booked"
        ? result.startAt
        : result?.kind === "error" && result.code === "slot_unavailable"
          ? lastSubmittedStartAt.current
          : null;
    if (!takenStartAt) return;
    setUnavailableStartTimes((current) =>
      current.includes(takenStartAt) ? current : [...current, takenStartAt],
    );
    setSelectedStartAt((current) =>
      current === takenStartAt ? null : current,
    );
  }, [result]);

  useEffect(() => {
    setDismissedResult(false);
  }, [result]);

  useEffect(() => {
    if (expirationTimestamp === null) return;
    const refreshNow = () => setNow(Date.now());
    refreshNow();
    const timer = window.setInterval(refreshNow, 30_000);
    return () => window.clearInterval(timer);
  }, [expirationTimestamp]);

  if (!link && result?.kind === "booked") {
    return (
      <main className="public-scheduling-page">
        <article
          className="public-scheduling-card"
          aria-labelledby="page-title"
        >
          <header className="public-scheduling-header">
            <h1 id="page-title">{result.title}</h1>
          </header>
          <section className="public-scheduling-confirmation" role="status">
            <h2>{t("calendarStudio.publicScheduling.meetingScheduled")}</h2>
            <p>{formatBookingTime(result.startAt, result.timeZone)}</p>
            <p>{t("calendarStudio.publicScheduling.confirmation")}</p>
            {result.meetingUrl && isSafeConferenceUrl(result.meetingUrl) ? (
              <a
                href={result.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {joinMeetingLabel(result.meetingUrl)}
              </a>
            ) : null}
            <a href={result.managementPath}>
              {t("calendarStudio.publicScheduling.manageBooking")}
            </a>
          </section>
        </article>
      </main>
    );
  }

  if (!link || (expired && result?.kind !== "booked") || noUpcomingTimes) {
    const failure = publicSchedulingFetchFailureCopy({
      expired: expired || linkExpired,
      noUpcomingTimes: Boolean(link) && noUpcomingTimes,
    });
    return (
      <main className="public-scheduling-page public-scheduling-page-centered">
        <section
          className="public-scheduling-load-error"
          aria-labelledby="page-title"
        >
          <span
            className="public-scheduling-load-error-icon"
            aria-hidden="true"
          >
            <IconAlertTriangle size={28} stroke={1.8} />
          </span>
          <div className="public-scheduling-load-error-text">
            <h1 id="page-title">{t(failure.titleKey)}</h1>
            <p>{t(failure.detailsKey)}</p>
          </div>
        </section>
      </main>
    );
  }

  const availableSlots = (
    expired || singleUseBookingCompleted ? [] : slots
  ).filter(
    (slot) =>
      !unavailableStartTimes.includes(slot.startAt) &&
      slot.startAt !== unavailableResultStartAt,
  );
  const selectedSlot =
    availableSlots.find((slot) => slot.startAt === selectedStartAt) ?? null;
  const groupedSlots = groupSlots(availableSlots, link.timeZone);
  const visibleResult = dismissedResult ? undefined : result;

  const submitBooking = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (link.expiresAt && Date.parse(link.expiresAt) <= Date.now()) {
      setNow(Date.now());
      return;
    }
    if (!selectedSlot) {
      setValidationError("chooseAvailableTime");
      return;
    }
    const form = new FormData(event.currentTarget);
    const parsed = guestBookingInputSchema.safeParse({
      startAt: selectedSlot.startAt,
      guestName: form.get("guestName"),
      guestEmail: form.get("guestEmail"),
    });
    if (!parsed.success) {
      setValidationError("checkDetails");
      return;
    }
    setValidationError(null);
    lastSubmittedStartAt.current = selectedSlot.startAt;
    onBook(parsed.data);
  };

  return (
    <main className="public-scheduling-page">
      <article
        className="public-scheduling-card"
        aria-labelledby={hostName ? "host-name page-title" : "page-title"}
      >
        <header className="public-scheduling-header">
          <h1 id="page-title">{link.title}</h1>
          {link.description ? <p>{link.description}</p> : null}
          <div className="public-scheduling-meta">
            {hostName ? <span id="host-name">{hostName}</span> : null}
            <span>{formatDurationUnderDay(link.durationMinutes, t)}</span>
            {link.location ? <span>{link.location}</span> : null}
            <span>{link.timeZone}</span>
          </div>
        </header>

        {visibleResult?.kind === "booked" && !selectedSlot ? (
          <section className="public-scheduling-confirmation" role="status">
            <h2>{t("calendarStudio.publicScheduling.meetingScheduled")}</h2>
            <p>
              {formatBookingTime(visibleResult.startAt, visibleResult.timeZone)}
            </p>
            <p>{t("calendarStudio.publicScheduling.confirmation")}</p>
            {visibleResult.meetingUrl &&
            isSafeConferenceUrl(visibleResult.meetingUrl) ? (
              <a
                href={visibleResult.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {joinMeetingLabel(visibleResult.meetingUrl)}
              </a>
            ) : null}
            <a href={visibleResult.managementPath}>
              {t("calendarStudio.publicScheduling.manageBooking")}
            </a>
          </section>
        ) : null}

        {visibleResult?.kind === "error" || validationError ? (
          <p className="public-scheduling-error" role="alert">
            {visibleResult?.kind === "error"
              ? t(publicSchedulingCreateErrorKey(visibleResult.code))
              : validationError === "chooseAvailableTime"
                ? t("calendarStudio.publicScheduling.chooseAvailableTime")
                : t("calendarStudio.publicScheduling.checkDetails")}
          </p>
        ) : null}

        {!expired && !singleUseBookingCompleted && groupedSlots.length ? (
          <section aria-labelledby="available-times-title">
            <h2 id="available-times-title">
              {t("calendarStudio.publicScheduling.chooseTime")}
            </h2>
            <div className="public-scheduling-days">
              {groupedSlots.map((group) => (
                <fieldset className="public-scheduling-day" key={group.dateKey}>
                  <legend>{group.label}</legend>
                  <div className="public-scheduling-slots">
                    {group.slots.map((slot) => (
                      <Button
                        key={slot.startAt}
                        type="button"
                        variant={
                          selectedStartAt === slot.startAt
                            ? "default"
                            : "outline"
                        }
                        aria-pressed={selectedStartAt === slot.startAt}
                        onClick={() => {
                          setSelectedStartAt(slot.startAt);
                          setValidationError(null);
                          setDismissedResult(true);
                        }}
                      >
                        {formatClockTime(slot.startAt, link.timeZone)}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>
        ) : !expired && !singleUseBookingCompleted ? (
          <p className="public-scheduling-empty">
            {t("calendarStudio.publicScheduling.noAvailableTimes")}
          </p>
        ) : null}

        {!expired && !singleUseBookingCompleted && selectedSlot ? (
          <form
            className="public-scheduling-form"
            onSubmit={submitBooking}
            aria-label={t("calendarStudio.publicScheduling.guestDetails")}
          >
            <h2>{t("calendarStudio.publicScheduling.guestDetails")}</h2>
            <label>
              <span>{t("calendarStudio.publicScheduling.name")}</span>
              <Input
                name="guestName"
                autoComplete="name"
                disabled={pending}
                required
                maxLength={120}
              />
            </label>
            <label>
              <span>{t("calendarStudio.publicScheduling.email")}</span>
              <Input
                name="guestEmail"
                type="email"
                autoComplete="email"
                disabled={pending}
                required
                maxLength={254}
              />
            </label>
            <p className="public-scheduling-selected-time">
              {formatBookingTime(selectedSlot.startAt, link.timeZone)}
            </p>
            <Button type="submit" disabled={pending} aria-busy={pending}>
              {pending
                ? t("calendarStudio.publicScheduling.booking")
                : t("calendarStudio.publicScheduling.bookMeeting")}
            </Button>
          </form>
        ) : null}
      </article>
    </main>
  );
}

export function groupSlots(slots: SchedulingSlot[], timeZone: string) {
  const safeZone = resolveValidTimeZone(timeZone);
  const groups = new Map<
    string,
    { dateKey: string; label: string; slots: SchedulingSlot[] }
  >();
  const keyFormatter = cachedDateTimeFormat(DAY_KEY_LOCALE, {
    timeZone: safeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const labelFormatter = cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: safeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  for (const slot of slots) {
    const startDate = new Date(slot.startAt);
    const dateKey = keyFormatter.format(startDate);
    const group = groups.get(dateKey) ?? {
      dateKey,
      label: labelFormatter.format(startDate),
      slots: [],
    };
    group.slots.push(slot);
    groups.set(dateKey, group);
  }
  return [...groups.values()];
}

export function formatClockTime(value: string, timeZone: string) {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: resolveValidTimeZone(timeZone),
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatBookingTime(value: string, timeZone: string) {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: resolveValidTimeZone(timeZone),
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(value));
}
