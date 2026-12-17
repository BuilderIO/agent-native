import { useT } from "@agent-native/core/client/i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { IconAlertTriangle } from "@tabler/icons-react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CalendarStudioGrid } from "@/components/views/CalendarStudioGrid";

type CalendarStudioGridSurfaceProps = ComponentProps<
  typeof CalendarStudioGrid
> & {
  periodLengthControl?: ReactNode;
  bootPending?: boolean;
  schedule?: ReactNode;
  yearOverview?: ReactNode;
  /** Localised reason the visible range's event read failed; absent when the read is healthy. */
  readFailure?: string | undefined;
  hasIncompleteEvents?: boolean;
  retryingPartialRead?: boolean;
  sessionExpired?: boolean;
  retryDisabled?: boolean;
  onRetry: () => void;
  onReconnect?: () => void;
  onSignIn?: () => void;
};

export function CalendarStudioGridSurface({
  periodLengthControl,
  bootPending,
  schedule,
  yearOverview,
  readFailure,
  hasIncompleteEvents,
  retryingPartialRead,
  sessionExpired,
  retryDisabled,
  onRetry,
  onReconnect,
  onSignIn,
  ...gridProps
}: CalendarStudioGridSurfaceProps) {
  const t = useT();

  if (schedule) return schedule;
  if (yearOverview) return yearOverview;
  if (bootPending)
    return (
      <div
        aria-hidden="true"
        className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      />
    );

  const calendarView = (
    <div className="calendar-view-wrap">
      <CalendarStudioGrid {...gridProps} />
      {periodLengthControl}
    </div>
  );
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {retryingPartialRead ? (
        <div
          role="status"
          title={readFailure}
          className="flex shrink-0 items-center justify-center gap-2 border-b border-border bg-muted px-3 py-2 text-sm"
        >
          <IconAlertTriangle
            size={16}
            aria-hidden="true"
            className="shrink-0"
          />
          {t("calendarStudio.unreadableEvents")}
        </div>
      ) : readFailure ? (
        <Alert
          variant="destructive"
          role="alert"
          className="absolute inset-x-0 top-3 z-[320] mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 bg-background py-2 shadow-lg"
        >
          <IconAlertTriangle size={16} aria-hidden="true" />
          <AlertDescription>
            {t("calendarStudio.eventsLoadFailed", { reason: readFailure })}
          </AlertDescription>
          <Button
            variant="outline"
            size="sm"
            disabled={retryDisabled}
            onClick={onRetry}
          >
            {t("calendarStudio.retry")}
          </Button>
          {onReconnect ? (
            <Button variant="ghost" size="sm" onClick={onReconnect}>
              {t("calendarStudio.reconnectGoogleCalendar")}
            </Button>
          ) : null}
          {sessionExpired && onSignIn ? (
            <Button variant="ghost" size="sm" onClick={onSignIn}>
              {t("calendarStudio.sessionSignIn")}
            </Button>
          ) : null}
        </Alert>
      ) : null}
      {hasIncompleteEvents && !readFailure && !retryingPartialRead ? (
        <div
          role="alert"
          className="absolute inset-x-0 bottom-3 z-[320] mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-lg border border-border bg-muted px-3 py-2 text-sm shadow-lg"
        >
          <span>{t("calendarStudio.unreadableEvents")}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={retryDisabled}
            onClick={onRetry}
          >
            {t("calendarStudio.retry")}
          </Button>
        </div>
      ) : null}
      {calendarView}
    </div>
  );
}
