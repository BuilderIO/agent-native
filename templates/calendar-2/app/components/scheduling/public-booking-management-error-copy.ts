/**
 * Copy selection for the public booking-management (reschedule) page.
 *
 * A page-open (fetch) failure replaces the page with a centered title + details block; the
 * default/catch and not-found/deleted branches both use the invalid-link pair. A submit failure is
 * one inline message chosen by error class.
 *
 * The refresh/support sentences omit a branded support address (UI brand copy); the actionable
 * guidance is kept.
 */

export type BookingManagementFetchFailureCopy = {
  titleKey: string;
  detailsKey: string;
};

export function bookingManagementFetchFailureCopy(): BookingManagementFetchFailureCopy {
  return {
    titleKey: "calendarStudio.publicScheduling.invalidEditLinkTitle",
    detailsKey: "calendarStudio.publicScheduling.editLinkNotFoundDetails",
  };
}

export type BookingManagementSubmitErrorCode =
  | "slot_unavailable"
  | "unavailable"
  | "server"
  | "invalid";

/**
 * Only a taken slot warrants re-reading availability, and the guest is told to refresh for that
 * case. Every other submit failure keeps the loaded page so its inline message and the editable
 * form persist. Reloading on every error would replace the organizer-message branch with the
 * invalid-link screen once the reload found no booking.
 */
export function shouldRefreshBookingManagementAvailability(
  code: BookingManagementSubmitErrorCode,
): boolean {
  return code === "slot_unavailable";
}

export function bookingManagementSubmitErrorKey(
  code: BookingManagementSubmitErrorCode,
): string {
  switch (code) {
    case "slot_unavailable":
      return "calendarStudio.publicScheduling.invalidMeetingTimeEditError";
    case "unavailable":
      return "calendarStudio.publicScheduling.meetingUpdateError";
    case "server":
      return "calendarStudio.publicScheduling.meetingUpdateServerError";
    case "invalid":
      return "calendarStudio.publicScheduling.checkDetails";
  }
}
