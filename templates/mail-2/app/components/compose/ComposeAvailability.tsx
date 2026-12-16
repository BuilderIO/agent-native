import { IconCalendarPlus } from "@tabler/icons-react";
import { useRef, useState } from "react";

import {
  formatAvailabilityWithLinkText,
  type AvailabilitySlot,
} from "../../../shared/booking-pages";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Skeleton } from "../ui/skeleton";
import {
  computeAvailability,
  formatAvailabilityDay,
  type BusyInterval,
} from "./availability";

export type AvailabilityCalendar =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      events: readonly BusyInterval[];
      hasRecurring?: boolean;
    };

export interface ComposeAvailabilityLabels {
  title: string;
  loading: string;
  error: string;
  noneFree: string;
  recurringOmitted: string;
  intro: string;
  insert: string;
}

export interface ComposeAvailabilityProps {
  open: boolean;
  mode?: "plainText" | "link";
  calendar: AvailabilityCalendar;
  locale: string;
  labels: ComposeAvailabilityLabels;
  now?: () => Date;
  onOpenChange: (open: boolean) => void;
  onInsert: (text: string) => void;
  onCreateBookingLink?:
    | ((slots: AvailabilitySlot[]) => Promise<string>)
    | undefined;
}

export function ComposeAvailability({
  open,
  onOpenChange,
  ...bodyProps
}: ComposeAvailabilityProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="mail-compose-options-dialog mail-compose-options-dialog--send-later mail-compose-options-dialog--availability"
        hideClose
        motion="instant"
        overlayClassName="mail-compose-options-overlay"
      >
        <AvailabilityBody onOpenChange={onOpenChange} {...bodyProps} />
      </DialogContent>
    </Dialog>
  );
}

function AvailabilityBody({
  mode = "plainText",
  calendar,
  locale,
  labels,
  now = () => new Date(),
  onOpenChange,
  onInsert,
  onCreateBookingLink,
}: Omit<ComposeAvailabilityProps, "open">) {
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [openedAt] = useState(now);
  const [submitting, setSubmitting] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const days =
    calendar.status === "ready"
      ? computeAvailability(calendar.events, openedAt).filter(
          (day) => day.ranges.length > 0,
        )
      : [];
  const chosen = days.filter((day) => !skipped.has(day.day.toISOString()));

  function toggle(dayKey: string) {
    setSkipped((previous) => {
      const next = new Set(previous);
      if (next.has(dayKey)) next.delete(dayKey);
      else next.add(dayKey);
      return next;
    });
  }

  async function insert() {
    if (submittedRef.current || !chosen.length) return;
    submittedRef.current = true;
    const plainText = [
      labels.intro,
      ...chosen.map((day) => `• ${formatAvailabilityDay(day, locale)}`),
    ].join("\n");

    if (mode === "link" && onCreateBookingLink) {
      setSubmitting(true);
      setLinkError(null);
      try {
        const slots: AvailabilitySlot[] = chosen.flatMap((day) =>
          day.ranges.map((range) => ({
            startAt: range.start.toISOString(),
            endAt: range.end.toISOString(),
          })),
        );
        const url = await onCreateBookingLink(slots);
        onInsert(formatAvailabilityWithLinkText(plainText, url));
        onOpenChange(false);
      } catch (error) {
        submittedRef.current = false;
        setLinkError(
          error instanceof Error
            ? error.message
            : "Could not create booking link.",
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    onInsert(plainText);
    onOpenChange(false);
  }

  return (
    <>
      <div className="mail-compose-options-heading">
        <IconCalendarPlus aria-hidden="true" className="size-4" />
        <DialogTitle className="mail-compose-options-title">
          {labels.title}
        </DialogTitle>
      </div>
      <div className="mail-compose-options-divider" />
      {calendar.status === "loading" ? (
        <div className="space-y-2 px-3 py-2" role="status">
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-11 w-full" />
          ))}
          <span className="sr-only">{labels.loading}</span>
        </div>
      ) : calendar.status === "error" ? (
        <p role="alert" className="mail-compose-options-empty">
          {labels.error}
        </p>
      ) : days.length === 0 ? (
        <p role="status" className="mail-compose-options-empty">
          {labels.noneFree}
        </p>
      ) : (
        <>
          <ul className="mail-compose-options-list">
            {days.map((day) => {
              const dayKey = day.day.toISOString();
              return (
                <li key={dayKey}>
                  <Button
                    aria-pressed={!skipped.has(dayKey)}
                    className="mail-compose-options-item"
                    data-highlighted={skipped.has(dayKey) ? undefined : "true"}
                    onClick={() => toggle(dayKey)}
                    type="button"
                    variant="ghost"
                  >
                    {formatAvailabilityDay(day, locale)}
                  </Button>
                </li>
              );
            })}
          </ul>
          {calendar.hasRecurring ? (
            <p className="mail-compose-options-empty">
              {labels.recurringOmitted}
            </p>
          ) : null}
          {linkError ? (
            <p role="alert" className="mail-compose-options-empty">
              {linkError}
            </p>
          ) : null}
          <div className="mail-compose-availability-actions">
            <Button
              autoFocus
              disabled={!chosen.length || submitting}
              onClick={() => void insert()}
              type="button"
            >
              {labels.insert}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
