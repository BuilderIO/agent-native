import { useT } from "@agent-native/core/client/i18n";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { formatBookingTime } from "@/components/PublicSchedulingPage";
import {
  bookingManagementFetchFailureCopy,
  bookingManagementSubmitErrorKey,
  type BookingManagementSubmitErrorCode,
} from "@/components/scheduling/public-booking-management-error-copy";
import { PublicBookingAvailabilityPicker } from "@/components/scheduling/PublicBookingAvailabilityPicker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import type { PublicBookingManagementPage as BookingPage } from "../../server/scheduling-link-store";

export type PublicBookingManagementResult =
  | { kind: "cancelled" }
  | {
      kind: "rescheduled";
      startAt: string;
      timeZone: string;
      managementPath: string;
    }
  | {
      kind: "error";
      code: BookingManagementSubmitErrorCode;
    };

export function PublicBookingManagementPage({
  page,
  loading = false,
  pending = false,
  result,
  onCancel,
  onReschedule,
}: {
  page: BookingPage | null;
  loading?: boolean;
  pending?: boolean;
  result?: PublicBookingManagementResult;
  onCancel: (reason?: string) => void;
  onReschedule: (input: { startAt: string; reason?: string }) => void;
}) {
  const t = useT();
  const [selectedStartAt, setSelectedStartAt] = useState<string | null>(null);
  const [visitorTimeZone, setVisitorTimeZone] = useState(
    page?.booking.timeZone ?? "UTC",
  );
  const [unavailableStartTimes, setUnavailableStartTimes] = useState<string[]>(
    [],
  );
  const lastSubmittedStartAt = useRef<string | null>(null);
  const [dismissedResult, setDismissedResult] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [validationError, setValidationError] = useState(false);
  useEffect(() => {
    const takenStartAt = lastSubmittedStartAt.current;
    if (
      result?.kind !== "error" ||
      result.code !== "slot_unavailable" ||
      !takenStartAt
    ) {
      return;
    }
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
    setVisitorTimeZone(page?.booking.timeZone ?? "UTC");
  }, [page?.booking.timeZone]);

  useEffect(() => {
    if (result?.kind === "cancelled" || result?.kind === "rescheduled") {
      setCancelOpen(false);
      setCancelReason("");
    } else if (result?.kind === "error") {
      // A failed cancellation must not leave the confirmation modal covering
      // the message: close it so the inline `role="alert"` is reachable and
      // announced, and keep the typed reason for a retry.
      setCancelOpen(false);
    }
    if (result?.kind === "rescheduled") setRescheduleReason("");
  }, [result]);

  if (!page && loading) {
    return (
      <main className="public-scheduling-page" aria-busy="true">
        <article className="public-scheduling-card public-booking-management-skeleton">
          <div className="public-booking-skeleton-title" />
          <div className="public-booking-skeleton-line" />
          <div className="public-booking-skeleton-line public-booking-skeleton-line-short" />
        </article>
      </main>
    );
  }

  if (!page) {
    const failure = bookingManagementFetchFailureCopy();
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

  const availableSlots = page.slots.filter(
    (slot) => !unavailableStartTimes.includes(slot.startAt),
  );
  const selectedSlot =
    availableSlots.find((slot) => slot.startAt === selectedStartAt) ?? null;
  const visibleResult = dismissedResult ? undefined : result;
  const isTerminal =
    visibleResult?.kind === "cancelled" ||
    visibleResult?.kind === "rescheduled";
  const errorMessage =
    visibleResult?.kind === "error"
      ? t(bookingManagementSubmitErrorKey(visibleResult.code))
      : validationError
        ? t("calendarStudio.publicScheduling.chooseAvailableTime")
        : null;

  return (
    <main className="public-scheduling-page">
      <article className="public-scheduling-card" aria-labelledby="page-title">
        <header className="public-scheduling-header">
          <h1 id="page-title">{page.booking.title}</h1>
        </header>

        {visibleResult?.kind === "cancelled" ? (
          <section className="public-booking-management-status" role="status">
            <p>{t("calendarStudio.publicScheduling.bookingCanceled")}</p>
          </section>
        ) : null}

        {visibleResult?.kind === "rescheduled" ? (
          <section className="public-booking-management-status" role="status">
            <p>
              {t("calendarStudio.publicScheduling.bookingUpdated")}{" "}
              {formatBookingTime(visibleResult.startAt, visibleResult.timeZone)}
            </p>
            <a href={visibleResult.managementPath}>
              {t("calendarStudio.publicScheduling.manageBooking")}
            </a>
          </section>
        ) : null}

        {errorMessage ? (
          <p className="public-scheduling-error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {!isTerminal ? (
          <>
            <section className="public-booking-management-current">
              <h2>{t("calendarStudio.publicScheduling.currentBooking")}</h2>
              <p>
                {formatBookingTime(page.booking.startAt, page.booking.timeZone)}
              </p>
            </section>

            {page.booking.canReschedule ? (
              <section className="public-booking-management-options">
                <h2>{t("calendarStudio.publicScheduling.chooseTime")}</h2>
                <PublicBookingAvailabilityPicker
                  controlledSelectionOnly
                  initialMonth={
                    new Date(availableSlots[0]?.startAt ?? page.booking.startAt)
                  }
                  labels={{
                    dateAndTime: t(
                      "calendarStudio.publicScheduling.chooseTime",
                    ),
                    guestDetails: t(
                      "calendarStudio.publicScheduling.guestDetails",
                    ),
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
                    bookMeeting: t(
                      "calendarStudio.publicScheduling.bookMeeting",
                    ),
                    booking: t("calendarStudio.publicScheduling.booking"),
                    invalidDetails: t(
                      "calendarStudio.publicScheduling.checkDetails",
                    ),
                  }}
                  onAvailabilityMonthChange={() => {
                    setSelectedStartAt(null);
                    setValidationError(false);
                    setDismissedResult(true);
                  }}
                  onSelectionChange={(next) => {
                    setSelectedStartAt(next.slot?.startAt ?? null);
                    setVisitorTimeZone(next.timeZone);
                    setValidationError(false);
                    setDismissedResult(true);
                  }}
                  onTimeZoneChange={setVisitorTimeZone}
                  selectedSlot={selectedSlot}
                  slots={availableSlots}
                  timeZone={visitorTimeZone}
                />
                <label className="public-booking-management-reason">
                  <span>
                    {t("calendarStudio.publicScheduling.rescheduleReasonLabel")}
                  </span>
                  <Textarea
                    value={rescheduleReason}
                    maxLength={1000}
                    onChange={(event) =>
                      setRescheduleReason(event.currentTarget.value)
                    }
                  />
                </label>
                <Button
                  type="button"
                  disabled={pending || !selectedSlot}
                  aria-busy={pending}
                  onClick={() => {
                    if (!selectedSlot) {
                      setValidationError(true);
                      return;
                    }
                    lastSubmittedStartAt.current = selectedSlot.startAt;
                    const input: { startAt: string; reason?: string } = {
                      startAt: selectedSlot.startAt,
                    };
                    const reason = rescheduleReason.trim();
                    if (reason.length > 0) input.reason = reason;
                    onReschedule(input);
                  }}
                >
                  {pending
                    ? t("calendarStudio.publicScheduling.reschedulingBooking")
                    : t("calendarStudio.publicScheduling.rescheduleBooking")}
                </Button>
              </section>
            ) : null}

            <div className="public-booking-management-actions">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                aria-busy={pending}
                onClick={() => setCancelOpen(true)}
              >
                {t("calendarStudio.publicScheduling.cancelBooking")}
              </Button>
            </div>
          </>
        ) : null}
      </article>

      <AlertDialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!pending) setCancelOpen(open);
        }}
      >
        <AlertDialogContent aria-busy={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("calendarStudio.publicScheduling.confirmCancelBooking")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "calendarStudio.publicScheduling.confirmCancelBookingDescription",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="public-booking-management-reason">
            <span>
              {t("calendarStudio.publicScheduling.cancellationReasonLabel")}
            </span>
            <Textarea
              value={cancelReason}
              maxLength={1000}
              onChange={(event) => setCancelReason(event.currentTarget.value)}
            />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              {t("calendarStudio.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              aria-busy={pending}
              onClick={(event) => {
                event.preventDefault();
                onCancel(cancelReason.trim() || undefined);
              }}
            >
              {t("calendarStudio.publicScheduling.confirmCancellation")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
