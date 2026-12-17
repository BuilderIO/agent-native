import { useT } from "@agent-native/core/client/i18n";
import { SSR_MAX_AGE_HEADER } from "@agent-native/core/shared";
import {
  guestBookingInputSchema,
  guestBookingPhoneSchema,
} from "@shared/calendar-booking";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useFetcher, useLoaderData, useParams } from "react-router";
import type {
  HeadersArgs,
  LoaderFunctionArgs,
  ShouldRevalidateFunctionArgs,
} from "react-router";

import {
  formatBookingTime,
  PublicSchedulingPage,
  type PublicBookingResult,
} from "@/components/PublicSchedulingPage";
import {
  bookingMonthRequest,
  type BookingMonthRequest,
} from "@/components/scheduling/public-booking-picker-model";
import { publicSchedulingCreateErrorKey } from "@/components/scheduling/public-scheduling-error-copy";
import {
  PublicBookingAvailabilityPicker,
  type PublicBookingSelectionChange,
} from "@/components/scheduling/PublicBookingAvailabilityPicker";
import {
  PublicBookingCustomQuestions,
  type PublicBookingQuestionState,
} from "@/components/scheduling/PublicBookingCustomQuestions";
import { PublicBookingRecovery } from "@/components/scheduling/PublicBookingRecovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDurationUnderDay } from "@/lib/duration-format";
import {
  clearBookingAttempt,
  newBookingAttempt,
  readBookingAttempt,
  saveBookingAttempt,
  type BookingAttempt,
  type BookingAttemptRead,
} from "@/lib/public-booking-attempt";
import { publicBookingEndpoint } from "@/lib/public-booking-endpoint";

/** Only checks that the time zone is valid or canonical; nothing is displayed. */
const TIME_ZONE_PROBE_LOCALE = "en-US";

/**
 * A booking page shows what is open right now: a time someone just booked, a time the host just
 * filled, a link the host just deleted. The deployment's default keeps every page's HTML and route
 * data at the CDN for ten minutes and serves a stale copy for a week while it refreshes, so the page
 * and its month data ask not to be stored at all. React Router applies this export to both the page
 * and its `.data` requests.
 */
export function headers({ errorHeaders, loaderHeaders }: HeadersArgs) {
  const answer = new Headers(errorHeaders ?? loaderHeaders);
  answer.set(SSR_MAX_AGE_HEADER, "0");
  return answer;
}

function hasNoUpcomingTimes(link: {
  availabilityType: string;
  oneOffEndAt: string | null;
}) {
  return (
    link.availabilityType === "one_off" &&
    !!link.oneOffEndAt &&
    Date.parse(link.oneOffEndAt) <= Date.now()
  );
}

export async function loader({ params, request }: LoaderFunctionArgs) {
  const initialGuestEmail = guestEmailFromUrl(request);
  const availabilityRequest = bookingMonthRequestFromUrl(request);
  if (!params.id || !params.slug) {
    return { page: null, initialGuestEmail, availability: null };
  }
  const { getPublicSchedulingMonthPage, isPublicSchedulingLinkExpired } =
    await import("../../server/scheduling-link-store.js");
  if (!availabilityRequest) {
    try {
      const request = {
        month: new Date().toISOString().slice(0, 7),
        timeZone: "UTC",
      };
      const page = await getPublicSchedulingMonthPage(
        params.id,
        params.slug,
        request,
      );
      return {
        page,
        initialGuestEmail,
        availability: page ? { request, error: false } : null,
        ...(!page &&
        (await isPublicSchedulingLinkExpired(params.id, params.slug))
          ? { expired: true }
          : {}),
        ...(page && hasNoUpcomingTimes(page.link)
          ? { noUpcomingTimes: true }
          : {}),
      };
    } catch {
      return {
        page: null,
        initialGuestEmail,
        availability: null,
        pageLoadError: true,
      };
    }
  }

  try {
    const page = await getPublicSchedulingMonthPage(
      params.id,
      params.slug,
      availabilityRequest,
    );
    return {
      page,
      initialGuestEmail,
      availability: { request: availabilityRequest, error: page === null },
    };
  } catch {
    return {
      page: null,
      initialGuestEmail,
      availability: { request: availabilityRequest, error: true },
    };
  }
}

/**
 * A failed booking must not re-read the page it just failed to write. React
 * Router revalidates the loader after every submission, so an outage that also
 * affects reads would re-throw to the route boundary, and a link deleted since
 * page-open would replace the inline organizer message with the invalid-link
 * screen. Keep the loaded page and the fetcher's submission error for an error
 * result; let a successful booking revalidate as usual.
 */
export function shouldRevalidate({
  actionResult,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs): boolean {
  if (actionResult?.kind === "error") return false;
  return defaultShouldRevalidate;
}

export default function PublicSchedulingRoute() {
  const loaderData = useLoaderData<typeof loader>();
  const { page, initialGuestEmail } = loaderData;
  const linkExpired = "expired" in loaderData && loaderData.expired === true;
  const noUpcomingTimes =
    "noUpcomingTimes" in loaderData && loaderData.noUpcomingTimes === true;
  const pageLoadError =
    "pageLoadError" in loaderData && loaderData.pageLoadError === true;
  const availabilityFetcher = useFetcher<typeof loader>();
  const t = useT();
  const endpointRef = useRef<string>("");
  if (!endpointRef.current && typeof window !== "undefined") {
    endpointRef.current = publicBookingEndpoint(window.location.pathname);
  }
  const params = useParams();
  const routeId = params.id ?? "";
  const routeSlug = params.slug ?? "";
  const [attemptRead, setAttemptRead] = useState<
    BookingAttemptRead | { kind: "loading" }
  >({ kind: "loading" });
  const [result, setResult] = useState<PublicBookingResult | undefined>(
    undefined,
  );
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => {
    try {
      setAttemptRead(
        readBookingAttempt(window.sessionStorage, routeId, routeSlug),
      );
    } catch {
      setAttemptRead({ kind: "unavailable" });
    }
  }, [routeId, routeSlug]);

  const executeAttempt = async (attempt: BookingAttempt) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      const response = await fetch(endpointRef.current, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: attempt.body,
      });
      if (!response.ok) throw new Error("Booking request did not complete.");
      const value: unknown = await response.json();
      const next = parseBookingResult(value);
      if (!next) throw new Error("Booking response could not be verified.");
      if (next.kind === "booked" || next.code === "slot_unavailable") {
        if (next.kind === "error") {
          const body = JSON.parse(attempt.body) as { startAt: string };
          setLastSubmittedStartAt(body.startAt);
        }
        const cleared = clearBookingAttempt(
          window.sessionStorage,
          routeId,
          routeSlug,
        );
        setAttemptRead(
          cleared || next.kind === "booked"
            ? { kind: "empty" }
            : { kind: "unavailable" },
        );
        setResult(next);
        return;
      }
      if (
        next.code === "authorization_required" ||
        next.code === "provider_conflict"
      ) {
        const updated: BookingAttempt = { ...attempt, status: next.code };
        saveBookingAttempt(window.sessionStorage, routeId, routeSlug, updated);
        setAttemptRead({ kind: "saved", attempt: updated });
      } else {
        setAttemptRead({ kind: "saved", attempt });
      }
      setResult(next);
    } catch {
      setAttemptRead({ kind: "saved", attempt });
      setResult({ kind: "error", code: "server" });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };
  const book = async (fields: Record<string, unknown>) => {
    if (pending || attemptRead.kind !== "empty" || !routeId || !routeSlug)
      return;
    try {
      const attempt = newBookingAttempt({
        id: routeId,
        slug: routeSlug,
        fields,
        crypto: window.crypto,
      });
      if (
        !saveBookingAttempt(window.sessionStorage, routeId, routeSlug, attempt)
      ) {
        setAttemptRead({ kind: "unavailable" });
        return;
      }
      setAttemptRead({ kind: "saved", attempt });
      await executeAttempt(attempt);
    } catch {
      setAttemptRead({ kind: "unavailable" });
    }
  };
  const link = page?.link ?? null;
  const hostName = page?.hostName ?? "";
  const [selection, setSelection] = useState<PublicBookingSelectionChange>(
    () => ({
      slot: null,
      timeZone:
        loaderData.availability?.request.timeZone ?? link?.timeZone ?? "UTC",
    }),
  );
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState(initialGuestEmail);
  const [guestPhone, setGuestPhone] = useState("");
  const [bookingQuestionState, setBookingQuestionState] =
    useState<PublicBookingQuestionState>(() => ({
      answers: [],
      requiredAnswersValid: !link?.bookingQuestions.some(
        (question) => question.enabled && question.required,
      ),
    }));
  const [formError, setFormError] = useState<
    "chooseAvailableTime" | "checkDetails" | null
  >(null);
  const [dismissedResult, setDismissedResult] = useState(false);
  const [lastSubmittedStartAt, setLastSubmittedStartAt] = useState<
    string | null
  >(null);
  const [now, setNow] = useState(0);
  const [requestedAvailability, setRequestedAvailability] =
    useState<BookingMonthRequest | null>(
      loaderData.availability?.request ?? null,
    );
  const visibleMonth = useRef(new Date());
  const linkScopeRef = useRef<string | null>(null);
  const linkId = link?.id;
  const linkSlug = link?.slug;
  const loadAvailability = useCallback(
    (request: BookingMonthRequest) => {
      if (!linkId || !linkSlug) return;
      setRequestedAvailability(request);
      const search = new URLSearchParams(request);
      availabilityFetcher.load(
        `/schedule/${encodeURIComponent(linkId)}/${encodeURIComponent(linkSlug)}?${search.toString()}`,
      );
    },
    [availabilityFetcher.load, linkId, linkSlug],
  );
  const initialAvailability = loaderData.availability;
  const fetchedAvailability = availabilityFetcher.data?.availability;
  const currentAvailability =
    requestedAvailability &&
    fetchedAvailability?.request.month === requestedAvailability.month &&
    fetchedAvailability.request.timeZone === requestedAvailability.timeZone
      ? availabilityFetcher.data
      : requestedAvailability &&
          initialAvailability?.request.month === requestedAvailability.month &&
          initialAvailability.request.timeZone ===
            requestedAvailability.timeZone
        ? loaderData
        : null;
  const availabilityError = currentAvailability?.availability?.error ?? false;
  const availabilitySlots = currentAvailability?.page?.slots ?? [];

  useEffect(() => {
    if (!link) return;
    const visitorTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const timeZone = visitorTimeZone || link.timeZone;
    const month = new Date();
    visibleMonth.current = month;
    const scope = `${link.id}|${link.timeZone}`;
    const linkChanged =
      linkScopeRef.current !== null && linkScopeRef.current !== scope;
    linkScopeRef.current = scope;
    setSelection((current) =>
      linkChanged ? { slot: null, timeZone } : { ...current, timeZone },
    );
    setGuestName("");
    setGuestEmail(initialGuestEmail);
    setGuestPhone("");
    setBookingQuestionState({
      answers: [],
      requiredAnswersValid: !link.bookingQuestions.some(
        (question) => question.enabled && question.required,
      ),
    });
    setFormError(null);
    const request = bookingMonthRequest(month, timeZone);
    if (
      initialAvailability?.request.month === request.month &&
      initialAvailability.request.timeZone === request.timeZone
    ) {
      setRequestedAvailability(request);
    } else {
      loadAvailability(request);
    }
  }, [
    initialGuestEmail,
    link?.id,
    link?.timeZone,
    loadAvailability,
    initialAvailability?.request.month,
    initialAvailability?.request.timeZone,
  ]);

  useEffect(() => {
    if (!link?.expiresAt) return;
    const refreshNow = () => setNow(Date.now());
    refreshNow();
    const timer = window.setInterval(refreshNow, 30_000);
    return () => window.clearInterval(timer);
  }, [link?.expiresAt]);

  useEffect(() => {
    setDismissedResult(false);
    if (result?.kind === "error" && result.code === "slot_unavailable") {
      setSelection((current) => ({ ...current, slot: null }));
    }
  }, [result]);

  const expirationTimestamp = link?.expiresAt
    ? Date.parse(link.expiresAt)
    : null;
  const expired = expirationTimestamp !== null && expirationTimestamp <= now;

  if (attemptRead.kind === "unavailable") {
    return (
      <main className="public-scheduling-page">
        <article className="public-scheduling-card">
          <p role="alert" className="public-scheduling-error">
            {t("calendarStudio.publicScheduling.retryStorageUnavailable")}
          </p>
        </article>
      </main>
    );
  }
  if (attemptRead.kind === "saved" && result?.kind !== "booked") {
    const body = JSON.parse(attemptRead.attempt.body) as {
      startAt: string;
      timeZone: string;
    };
    return (
      <PublicBookingRecovery
        status={attemptRead.attempt.status}
        startAt={body.startAt}
        timeZone={body.timeZone}
        pending={pending}
        onRetry={() => {
          void executeAttempt(attemptRead.attempt);
        }}
      />
    );
  }
  if (pageLoadError) {
    return (
      <main className="public-scheduling-page">
        <article className="public-scheduling-card">
          <p role="alert" className="public-scheduling-error">
            {t("calendarStudio.publicScheduling.unavailable")}
          </p>
        </article>
      </main>
    );
  }
  if (!link || expired || noUpcomingTimes || result?.kind === "booked") {
    return (
      <PublicSchedulingPage
        link={link}
        hostName={hostName}
        linkExpired={linkExpired}
        noUpcomingTimes={noUpcomingTimes}
        slots={page?.slots ?? []}
        pending={pending}
        {...(result !== undefined ? { result } : {})}
        onBook={(input) => {
          void book({
            startAt: input.startAt,
            guestName: input.guestName,
            guestEmail: input.guestEmail,
            ...(input.guestPhone !== undefined
              ? { guestPhone: input.guestPhone }
              : {}),
            ...(input.bookingQuestionAnswers !== undefined
              ? { bookingQuestionAnswers: input.bookingQuestionAnswers }
              : {}),
            timeZone: link?.timeZone ?? "UTC",
          } as Record<string, unknown>);
        }}
      />
    );
  }

  const selectedSlot = selection.slot;
  const unavailableSlot =
    result?.kind === "error" && result.code === "slot_unavailable"
      ? lastSubmittedStartAt
      : null;
  const pickerSlots = availabilitySlots.filter(
    (slot) => slot.startAt !== unavailableSlot,
  );
  const visibleResult = dismissedResult ? undefined : result;
  const resultError =
    visibleResult?.kind === "error"
      ? t(publicSchedulingCreateErrorKey(visibleResult.code))
      : null;
  const hourCycle = (() => {
    const cycle = (
      Intl.DateTimeFormat().resolvedOptions() as { hourCycle?: string }
    ).hourCycle;
    return cycle === "h11" || cycle === "h12" ? "h12" : "h24";
  })();

  const submitBooking = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (link.expiresAt && Date.parse(link.expiresAt) <= Date.now()) {
      setNow(Date.now());
      return;
    }
    if (!selectedSlot) {
      setFormError("chooseAvailableTime");
      return;
    }
    if (!bookingQuestionState.requiredAnswersValid) {
      setFormError("checkDetails");
      return;
    }
    const bookingQuestionAnswers = Object.fromEntries(
      bookingQuestionState.answers.map(({ questionId, answer }) => [
        questionId,
        answer,
      ]),
    );
    const guestInput = {
      startAt: selectedSlot.startAt,
      guestName,
      guestEmail,
      ...(link.phoneCall ? { guestPhone } : {}),
      ...(Object.keys(bookingQuestionAnswers).length
        ? { bookingQuestionAnswers }
        : {}),
    };
    const parsed = guestBookingInputSchema.safeParse(guestInput);
    const parsedPhone = link.phoneCall
      ? guestBookingPhoneSchema.safeParse(guestPhone)
      : null;
    if (!parsed.success || (link.phoneCall && !parsedPhone?.success)) {
      setFormError("checkDetails");
      return;
    }
    setFormError(null);
    setLastSubmittedStartAt(selectedSlot.startAt);
    void book({
      startAt: parsed.data.startAt,
      guestName: parsed.data.guestName,
      guestEmail: parsed.data.guestEmail,
      ...(parsed.data.guestPhone !== undefined
        ? { guestPhone: parsed.data.guestPhone }
        : {}),
      ...(parsed.data.bookingQuestionAnswers
        ? { bookingQuestionAnswers: parsed.data.bookingQuestionAnswers }
        : {}),
      timeZone: selection.timeZone,
    });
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

        {resultError || formError || availabilityError ? (
          <p className="public-scheduling-error" role="alert">
            {resultError ??
              (formError
                ? t(
                    formError === "chooseAvailableTime"
                      ? "calendarStudio.publicScheduling.chooseAvailableTime"
                      : "calendarStudio.publicScheduling.checkDetails",
                  )
                : t("calendarStudio.publicScheduling.unavailable"))}
          </p>
        ) : null}

        <section aria-labelledby="available-times-title">
          <h2 id="available-times-title">
            {t("calendarStudio.publicScheduling.chooseTime")}
          </h2>
          <PublicBookingAvailabilityPicker
            controlledSelectionOnly
            initialMonth={new Date()}
            hourCycle={hourCycle}
            loading={
              requestedAvailability === null ||
              availabilityFetcher.state === "loading"
            }
            availabilityError={availabilityError}
            labels={{
              dateAndTime: t("calendarStudio.publicScheduling.chooseTime"),
              guestDetails: t("calendarStudio.publicScheduling.guestDetails"),
              name: t("calendarStudio.publicScheduling.name"),
              email: t("calendarStudio.publicScheduling.email"),
              timeZone: t("calendarStudio.timeZone"),
              searchTimeZones: t("calendarStudio.searchTimeZones"),
              noTimeZonesFound: t("calendarStudio.noResults"),
              previousMonth: t("calendarStudio.previousMonth"),
              nextMonth: t("calendarStudio.nextMonth"),
              noTimesAvailable: t(
                "calendarStudio.publicScheduling.noAvailableTimes",
              ),
              loadingTimes: t("calendarStudio.scheduling.loading"),
              back: t("calendarStudio.previous"),
              bookMeeting: t("calendarStudio.publicScheduling.bookMeeting"),
              booking: t("calendarStudio.publicScheduling.booking"),
              invalidDetails: t("calendarStudio.publicScheduling.checkDetails"),
            }}
            onAvailabilityMonthChange={(request) => {
              setSelection((current) => ({ ...current, slot: null }));
              setFormError(null);
              loadAvailability(request);
            }}
            onSelectionChange={(next) => {
              setSelection(next);
              setFormError(null);
              if (next.slot) setDismissedResult(true);
            }}
            onMonthChange={(month) => {
              visibleMonth.current = month;
            }}
            onTimeZoneChange={(timeZone) => {
              setSelection((current) => ({ ...current, timeZone }));
              loadAvailability(
                bookingMonthRequest(visibleMonth.current, timeZone),
              );
            }}
            selectedSlot={selectedSlot}
            slots={pickerSlots}
            timeZone={selection.timeZone}
          />
        </section>

        {selectedSlot ? (
          <form
            className="public-scheduling-form"
            onSubmit={submitBooking}
            aria-label={t("calendarStudio.publicScheduling.guestDetails")}
          >
            <h2>{t("calendarStudio.publicScheduling.guestDetails")}</h2>
            <label>
              <span>{t("calendarStudio.publicScheduling.name")}</span>
              <Input
                autoFocus
                autoComplete="name"
                disabled={pending}
                maxLength={120}
                name="guestName"
                onChange={(event) => setGuestName(event.target.value)}
                required
                value={guestName}
              />
            </label>
            <label>
              <span>{t("calendarStudio.publicScheduling.email")}</span>
              <Input
                autoComplete="email"
                disabled={pending}
                maxLength={254}
                name="guestEmail"
                onChange={(event) => setGuestEmail(event.target.value)}
                required
                type="email"
                value={guestEmail}
              />
            </label>
            {link.phoneCall ? (
              <label>
                <span>{t(/* i18n-key-ignore */ "calendarStudio.publicScheduling.phoneNumber")}</span>
                <Input
                  autoComplete="tel"
                  disabled={pending}
                  maxLength={50}
                  name="guestPhone"
                  onChange={(event) => {
                    setGuestPhone(event.target.value);
                    setFormError(null);
                  }}
                  required
                  type="tel"
                  value={guestPhone}
                />
              </label>
            ) : null}
            <PublicBookingCustomQuestions
              key={link.id}
              questions={link.bookingQuestions.map((question) => ({
                id: question.id,
                title: question.title,
                ...(question.placeholder !== undefined
                  ? { placeholder: question.placeholder }
                  : {}),
                type: question.type,
                required: question.required,
                enabled: question.enabled,
              }))}
              disabled={pending}
              onStateChange={setBookingQuestionState}
            />
            <p className="public-scheduling-selected-time">
              {formatBookingTime(selectedSlot.startAt, selection.timeZone)}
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

function supportedTimeZone(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  try {
    new Intl.DateTimeFormat(TIME_ZONE_PROBE_LOCALE, { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

function bookingMonthRequestFromUrl(
  request: Request,
): BookingMonthRequest | null {
  const search = new URL(request.url).searchParams;
  const month = search.get("month");
  const timeZone = supportedTimeZone(search.get("timeZone"));
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/u.test(month) || !timeZone) {
    return null;
  }
  return { month, timeZone };
}

function guestEmailFromUrl(request: Request) {
  const value = new URL(request.url).searchParams.get("email") ?? "";
  const parsed = guestBookingInputSchema.shape.guestEmail.safeParse(value);
  return parsed.success ? parsed.data : "";
}

function parseBookingResult(value: unknown): PublicBookingResult | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  if (
    result.kind === "error" &&
    typeof result.code === "string" &&
    [
      "unavailable",
      "slot_unavailable",
      "invalid",
      "server",
      "pending",
      "authorization_required",
      "provider_conflict",
    ].includes(result.code)
  ) {
    return result as PublicBookingResult;
  }
  if (
    result.kind !== "booked" ||
    typeof result.title !== "string" ||
    typeof result.startAt !== "string" ||
    typeof result.endAt !== "string" ||
    typeof result.timeZone !== "string" ||
    typeof result.meetingUrl !== "string" ||
    typeof result.managementPath !== "string" ||
    !/^(?:\/[A-Za-z0-9_-]+)*\/booking\/manage\/[A-Za-z0-9_-]{43}$/.test(
      result.managementPath,
    ) ||
    !Number.isFinite(Date.parse(result.startAt)) ||
    !Number.isFinite(Date.parse(result.endAt))
  )
    return null;
  try {
    new Intl.DateTimeFormat(TIME_ZONE_PROBE_LOCALE, {
      timeZone: result.timeZone,
    });
  } catch {
    return null;
  }
  return result as PublicBookingResult;
}
