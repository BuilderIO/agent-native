/**
 * Chooses the confirmation toast for a committed guest save. Sending an update or an invite names
 * the recipients; choosing the no-email option says what was updated without an email. A new event
 * (invite) and an edited event read differently. When the save turns on a single person, the toast
 * names that person instead of saying "all participants".
 */
export function calendarGuestSaveToast({
  invite,
  sendUpdates,
  count = 1,
  participantName,
  t,
}: {
  invite: boolean;
  sendUpdates: "all" | "externalOnly";
  count?: number;
  /** The one person this save adds, removes or updates, when there is one. */
  participantName?: string | undefined;
  t: (key: string, options?: Record<string, unknown>) => string;
}): { title: string; description: string } {
  if (sendUpdates !== "all") {
    if (invite) {
      return {
        title: participantName
          ? t("calendarStudio.participantAdded")
          : t("calendarStudio.participantsAdded"),
        description: participantName
          ? t("calendarStudio.participantAddedWithoutEmail", {
              name: participantName,
            })
          : t("calendarStudio.participantsAddedWithoutEmail"),
      };
    }
    return {
      title:
        count > 1
          ? t("calendarStudio.eventsUpdatedWithoutEmail", { count })
          : t("calendarStudio.eventUpdated"),
      description: participantName
        ? t("calendarStudio.updatedWithoutEmailForParticipant", {
            name: participantName,
          })
        : t("calendarStudio.eventsUpdatedWithoutEmailMessage"),
    };
  }
  return {
    title: invite
      ? t("calendarStudio.inviteSent")
      : t("calendarStudio.updatesSent"),
    description: participantName
      ? t("calendarStudio.sentToParticipant", { name: participantName })
      : invite
        ? t("calendarStudio.sentToAllParticipants")
        : t("calendarStudio.sentForEvents", { count }),
  };
}
