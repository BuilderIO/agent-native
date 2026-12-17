/**
 * Chooses the copy for the guest-update confirmation: a new event (or added participants) asks to
 * send the invite, an edited event asks to send the update, and each offers a discard action and a
 * no-email option. The event title is interpolated into the sentence.
 */
export type GuestUpdatesDialogMode =
  | "invite"
  | "update"
  | "invite-update"
  | "invite-cancel"
  | "invite-update-cancel"
  | "update-cancel"
  | "cancel";

export type GuestUpdatesDialogCopy = {
  titleKey: string;
  descriptionKey: string;
  discardKey: string;
  secondaryKey: string;
  secondaryHintKey: string;
  primaryKey: string;
  primaryHintKey: string;
  defaultValues?: Partial<
    Record<Exclude<keyof GuestUpdatesDialogCopy, "defaultValues">, string>
  >;
};

export function resolveGuestUpdatesDialogMode({
  mode = "update",
  participantChanges = [],
  hasFieldChanges = false,
}: {
  mode?: GuestUpdatesDialogMode;
  participantChanges?: readonly {
    change: "added" | "removed" | "optional" | "required";
  }[];
  hasFieldChanges?: boolean;
}): GuestUpdatesDialogMode {
  if (mode !== "update" || participantChanges.length === 0) return mode;
  const hasAdded = participantChanges.some((item) => item.change === "added");
  const hasRemoved = participantChanges.some(
    (item) => item.change === "removed",
  );
  const hasOtherChanges =
    hasFieldChanges ||
    participantChanges.some(
      (item) => item.change === "optional" || item.change === "required",
    );
  if (hasAdded && !hasRemoved && !hasOtherChanges) return "invite";
  if (!hasAdded && hasRemoved && !hasOtherChanges) return "cancel";
  if (hasAdded && hasRemoved && hasOtherChanges) return "invite-update-cancel";
  if (hasAdded && hasRemoved) return "invite-cancel";
  if (hasAdded) return "invite-update";
  if (hasRemoved && hasOtherChanges) return "update-cancel";
  return "update";
}

export function calendarGuestUpdatesDialogCopy({
  mode,
}: {
  mode: GuestUpdatesDialogMode;
}): GuestUpdatesDialogCopy {
  if (mode === "invite") {
    return {
      titleKey: "calendarStudio.sendInviteTitle",
      descriptionKey: "calendarStudio.sendInviteDescription",
      discardKey: "calendarStudio.discardInvite",
      secondaryKey: "calendarStudio.sendInviteWithoutEmail",
      secondaryHintKey: "calendarStudio.sendInviteWithoutEmailHint",
      primaryKey: "calendarStudio.sendInvite",
      primaryHintKey: "calendarStudio.sendInviteHint",
    };
  }
  if (mode === "invite-update") {
    return {
      titleKey: "calendarStudio.sendUpdatesTitleAlt",
      descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
      discardKey: "calendarStudio.discardChange",
      secondaryKey: "calendarStudio.sendInviteUpdateWithoutEmail",
      secondaryHintKey: "calendarStudio.sendInviteUpdateWithoutEmailHint",
      primaryKey: "calendarStudio.sendInviteUpdate",
      primaryHintKey: "calendarStudio.sendInviteUpdateHint",
      defaultValues: {
        primaryKey: "Send invite & update",
        secondaryKey: "Send invite & update without email",
        primaryHintKey:
          "Email invitations to new guests and updates to existing guests.",
        secondaryHintKey:
          "Add and update Google guests without emailing them. Guests on other services still receive email.",
      },
    };
  }
  if (mode === "invite-cancel") {
    return {
      titleKey: "calendarStudio.sendUpdatesTitleAlt",
      descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
      discardKey: "calendarStudio.discardChange",
      secondaryKey: "calendarStudio.sendInviteCancelWithoutEmail",
      secondaryHintKey: "calendarStudio.sendInviteCancelWithoutEmailHint",
      primaryKey: "calendarStudio.sendInviteCancel",
      primaryHintKey: "calendarStudio.sendInviteCancelHint",
      defaultValues: {
        primaryKey: "Send invite & update",
        secondaryKey: "Send invite & update without email",
        primaryHintKey:
          "Email invitations to new guests and cancellations to removed guests.",
        secondaryHintKey:
          "Add and remove Google guests without emailing them. Guests on other services still receive email.",
      },
    };
  }
  if (mode === "invite-update-cancel") {
    return {
      titleKey: "calendarStudio.sendUpdatesTitleAlt",
      descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
      discardKey: "calendarStudio.discardChange",
      secondaryKey: "calendarStudio.sendInviteUpdateCancelWithoutEmail",
      secondaryHintKey: "calendarStudio.sendInviteUpdateCancelWithoutEmailHint",
      primaryKey: "calendarStudio.sendInviteUpdateCancel",
      primaryHintKey: "calendarStudio.sendInviteUpdateCancelHint",
      defaultValues: {
        primaryKey: "Send invite & update",
        secondaryKey: "Send invite & update without email",
        primaryHintKey:
          "Email invitations, updates, and cancellations to the affected guests.",
        secondaryHintKey:
          "Apply the guest changes without emailing Google guests. Guests on other services still receive email.",
      },
    };
  }
  if (mode === "update-cancel") {
    return {
      titleKey: "calendarStudio.sendUpdatesTitleAlt",
      descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
      discardKey: "calendarStudio.discardChange",
      secondaryKey: "calendarStudio.sendUpdateCancelWithoutEmail",
      secondaryHintKey: "calendarStudio.saveWithoutSendingHint",
      primaryKey: "calendarStudio.sendUpdateCancel",
      primaryHintKey: "calendarStudio.sendUpdatesHint",
      defaultValues: {
        primaryKey: "Send update & cancellation",
        secondaryKey: "Send update & cancellation without email",
      },
    };
  }
  if (mode === "cancel") {
    return {
      titleKey: "calendarStudio.sendCancellationTitle",
      descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
      discardKey: "calendarStudio.discardChange",
      secondaryKey: "calendarStudio.sendCancellationWithoutEmail",
      secondaryHintKey: "calendarStudio.removeParticipantsWithoutEmailHint",
      primaryKey: "calendarStudio.sendCancellation",
      primaryHintKey: "calendarStudio.removeParticipantsHint",
      defaultValues: {
        titleKey: "Do you want to send the cancellation?",
        primaryKey: "Send cancellation",
        secondaryKey: "Send cancellation without email",
        primaryHintKey: "Remove the guests and email them a cancellation.",
        secondaryHintKey:
          "Remove Google guests without emailing them. Guests on other services still receive a cancellation.",
      },
    };
  }
  return {
    titleKey: "calendarStudio.sendUpdatesTitleAlt",
    descriptionKey: "calendarStudio.sendGuestUpdatesDescription",
    discardKey: "calendarStudio.discardChange",
    secondaryKey: "calendarStudio.sendUpdatesWithoutEmail",
    secondaryHintKey: "calendarStudio.saveWithoutSendingHint",
    primaryKey: "calendarStudio.sendUpdates",
    primaryHintKey: "calendarStudio.sendUpdatesHint",
  };
}
