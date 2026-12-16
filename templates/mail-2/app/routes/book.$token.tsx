import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";

import { validTimeZone } from "../../shared/booking-pages";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Skeleton } from "../components/ui/skeleton";
import {
  useBookPublicSlot,
  usePublicBooking,
} from "../lib/booking-pages-client";

export function meta() {
  return [{ name: "robots", content: "noindex, nofollow" }];
}

function displayTimeZone(hostTimeZone: string): string {
  return (
    validTimeZone(hostTimeZone) ??
    new Intl.DateTimeFormat().resolvedOptions().timeZone
  );
}

export function formatSlotRange(
  startAt: string,
  endAt: string,
  timeZone: string,
  locale: string,
): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const day = start.toLocaleDateString(locale, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const startTime = start.toLocaleTimeString(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  const endTime = end.toLocaleTimeString(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day}, ${startTime} – ${endTime}`;
}

export default function PublicBookingRoute() {
  const { token = "" } = useParams();
  const t = useT();
  const { locale } = useLocale();
  const query = usePublicBooking(token);
  const bookMutation = useBookPublicSlot(token);
  const submittingRef = useRef(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [confirmed, setConfirmed] = useState<{
    startAt: string;
    endAt: string;
    guestName: string;
    guestEmail: string;
  } | null>(null);

  useEffect(() => {
    document.title = t("mail.publicBooking.metaTitle");
  }, [t]);

  const result = query.data;
  let content: React.ReactNode;

  if (query.isPending) {
    content = (
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  } else if (query.isError || !result) {
    content = (
      <p role="alert" className="text-sm text-destructive">
        {t("mail.publicBooking.loadError")}
      </p>
    );
  } else if (result.status === "not-found") {
    content = (
      <div role="alert" className="space-y-2">
        <h1 className="text-lg font-semibold">
          {t("mail.publicBooking.unavailableTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("mail.publicBooking.unavailableBody")}
        </p>
      </div>
    );
  } else if (result.status === "booked" || confirmed) {
    const slot = result.status === "booked" ? result.bookedSlot : confirmed;
    const timeZone = displayTimeZone(result.timezone);
    content = slot ? (
      <section
        className="space-y-3 rounded-lg border p-6"
        data-booking-confirmed
      >
        <h1 className="text-xl font-semibold">{result.title}</h1>
        <p className="text-sm text-foreground">
          {t("mail.publicBooking.confirmedFor", {
            range: formatSlotRange(slot.startAt, slot.endAt, timeZone, locale),
          })}
        </p>
        <p className="text-sm text-muted-foreground">{timeZone}</p>
        <p className="text-sm text-muted-foreground">
          {t("mail.publicBooking.guestLine", {
            name: slot.guestName,
            email: slot.guestEmail,
          })}
        </p>
      </section>
    ) : null;
  } else {
    const chosen = result.slots[selectedIndex] ?? result.slots[0] ?? null;
    const timeZone = displayTimeZone(result.timezone);
    const submitBooking = async () => {
      if (!chosen || submittingRef.current) return;
      submittingRef.current = true;
      try {
        const booked = await bookMutation.mutateAsync({
          startAt: chosen.startAt,
          endAt: chosen.endAt,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
        });
        setConfirmed(booked);
      } finally {
        submittingRef.current = false;
      }
    };
    content = (
      <section className="space-y-6 rounded-lg border p-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">{result.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t("mail.publicBooking.detailsLine", {
              duration: result.durationMinutes,
              email: result.ownerEmail,
              timezone: timeZone,
            })}
          </p>
          {result.location ? (
            <p className="text-sm text-muted-foreground">{result.location}</p>
          ) : null}
        </header>

        {result.slots.length === 0 ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("mail.publicBooking.noSlots")}
          </p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submitBooking();
            }}
          >
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {t("mail.publicBooking.chooseTime")}
              </p>
              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {result.slots.map((slot, index) => (
                  <Button
                    key={slot.startAt}
                    type="button"
                    variant={index === selectedIndex ? "default" : "outline"}
                    className="justify-start text-left text-xs"
                    aria-pressed={index === selectedIndex}
                    onClick={() => setSelectedIndex(index)}
                  >
                    {formatSlotRange(
                      slot.startAt,
                      slot.endAt,
                      timeZone,
                      locale,
                    )}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span>{t("mail.publicBooking.yourName")}</span>
                <Input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={t("mail.publicBooking.namePlaceholder")}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span>{t("mail.publicBooking.yourEmail")}</span>
                <Input
                  required
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder={t("mail.publicBooking.emailPlaceholder")}
                />
              </label>
            </div>

            {bookMutation.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {bookMutation.error instanceof Error
                  ? bookMutation.error.message
                  : t("mail.publicBooking.bookError")}
              </p>
            ) : null}

            <Button
              type="submit"
              disabled={
                !chosen ||
                !guestName.trim() ||
                !guestEmail.trim() ||
                bookMutation.isPending
              }
            >
              {bookMutation.isPending
                ? t("mail.publicBooking.booking")
                : t("mail.publicBooking.confirmBooking")}
            </Button>
          </form>
        )}
      </section>
    );
  }

  return <main className="mx-auto w-full max-w-2xl px-4 py-10">{content}</main>;
}
