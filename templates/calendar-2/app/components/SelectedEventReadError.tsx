import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  calendarReadCooldownMs,
  classifyCalendarReadFailure,
  isCalendarRateLimitError,
} from "@/lib/calendar-event-read-retry";

export function SelectedEventReadError({
  error,
  reason,
  onRetry,
}: {
  error: unknown;
  reason: string;
  onRetry: () => void;
}) {
  const t = useT();
  const [coolingDown, setCoolingDown] = useState(() =>
    isCalendarRateLimitError(error),
  );
  useEffect(() => {
    if (!isCalendarRateLimitError(error)) {
      setCoolingDown(false);
      return;
    }
    setCoolingDown(true);
    const timer = setTimeout(
      () => setCoolingDown(false),
      calendarReadCooldownMs(classifyCalendarReadFailure(error)),
    );
    return () => clearTimeout(timer);
  }, [error]);
  return (
    <div className="calendar-selected-event" role="alert">
      <p>{t("calendarStudio.openingEventFailed")}</p>
      <p>{reason}</p>
      <Button
        type="button"
        variant="ghost"
        disabled={coolingDown}
        onClick={onRetry}
      >
        {t("calendarStudio.retry")}
      </Button>
    </div>
  );
}
