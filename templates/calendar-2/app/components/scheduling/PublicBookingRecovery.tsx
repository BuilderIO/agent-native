import { useT } from "@agent-native/core/client/i18n";

import { formatBookingTime } from "@/components/PublicSchedulingPage";
import { Button } from "@/components/ui/button";
import type { BookingAttemptStatus } from "@/lib/public-booking-attempt";

export function PublicBookingRecovery({
  status,
  startAt,
  timeZone,
  pending,
  onRetry,
}: {
  status: BookingAttemptStatus;
  startAt: string;
  timeZone: string;
  pending: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  const message =
    status === "authorization_required"
      ? "calendarStudio.publicScheduling.authorizationRequired"
      : status === "provider_conflict"
        ? "calendarStudio.publicScheduling.providerConflict"
        : "calendarStudio.publicScheduling.retryPending";
  return (
    <main className="public-scheduling-page">
      <article className="public-scheduling-card">
        <section className="public-scheduling-confirmation" role="status">
          <p>{formatBookingTime(startAt, timeZone)}</p>
          <p>{t(message)}</p>
          {status === "retryable" ? (
            <Button
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={onRetry}
            >
              {t(
                pending
                  ? "calendarStudio.publicScheduling.booking"
                  : "calendarStudio.publicScheduling.retryBooking",
              )}
            </Button>
          ) : null}
        </section>
      </article>
    </main>
  );
}
