/**
 * Chooses the title and body for the delete confirmation. A multi-event batch is
 * counted; a repeating event asks which occurrences to delete; a single event with
 * guests states that the event can be deleted with or without a cancellation email.
 */
export function calendarDeleteDialogCopy({
  recurring,
  canDeleteOccurrence,
  hasGuests,
  notifyGuests = true,
  eventTitle,
  eventCount = 1,
  asParticipant = false,
  seriesRecord = true,
  t,
}: {
  recurring: boolean;
  canDeleteOccurrence: boolean;
  hasGuests: boolean;
  notifyGuests?: boolean;
  eventTitle?: string | undefined;
  eventCount?: number;
  /** The person was invited and does not organise the event: deleting only removes it for them. */
  asParticipant?: boolean;
  seriesRecord?: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
}): {
  title: string;
  description: string;
  /**
 * The primary action, counted for a batch.
 */
  confirmLabel: string;
  confirmWithoutEmailLabel: string;
  actionHint?: string;
} {
  const actionHint = hasGuests
    ? t(
        notifyGuests
          ? "calendarStudio.deleteEventAndSendHint"
          : "calendarStudio.deleteEventAndSendWithoutEmailHint",
      )
    : undefined;
  const confirmLabel =
    eventCount > 1
      ? t("calendarStudio.deleteEventsCount", { count: eventCount })
      : t("calendarStudio.deleteEvent");
  const confirmWithoutEmailLabel =
    eventCount > 1
      ? t("calendarStudio.deleteEventsWithoutEmail", { count: eventCount })
      : t("calendarStudio.deleteEventWithoutEmail");
  if (eventCount > 1) {
    return {
      title: t("calendarStudio.deleteEventsConfirmTitle", {
        count: eventCount,
      }),
      description: t("calendarStudio.deleteEventsConfirmBody"),
      confirmLabel,
      confirmWithoutEmailLabel,
      ...(actionHint ? { actionHint } : {}),
    };
  }
  if (recurring) {
    return {
      title: eventTitle
        ? t("calendarStudio.deleteRepeatEventWithTitle", { title: eventTitle })
        : t("calendarStudio.deleteRepeatEvent"),
      description:
        canDeleteOccurrence || !seriesRecord
          ? ""
          : t("calendarStudio.deleteSeriesOnly"),
      confirmLabel,
      confirmWithoutEmailLabel,
      ...(actionHint ? { actionHint } : {}),
    };
  }
  if (asParticipant && eventTitle) {
    return {
      title: t("calendarStudio.removeEventConfirmTitle", { title: eventTitle }),
      description: "",
      confirmLabel: t("calendarStudio.removeEventAction"),
      confirmWithoutEmailLabel: t("calendarStudio.removeEventWithoutEmail"),
      ...(actionHint ? { actionHint } : {}),
    };
  }
  if (hasGuests && eventTitle) {
    return {
      title: t("calendarStudio.deleteEventConfirmTitle", { title: eventTitle }),
      description: t("calendarStudio.deleteEventConfirmBody"),
      confirmLabel,
      confirmWithoutEmailLabel,
      ...(actionHint ? { actionHint } : {}),
    };
  }
  return {
    title: t("calendarStudio.deleteEvent"),
    description: eventTitle ?? "",
    confirmLabel,
    confirmWithoutEmailLabel,
  };
}
