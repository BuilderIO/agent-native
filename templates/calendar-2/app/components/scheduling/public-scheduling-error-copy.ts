/**
 * Copy selection for the public guest scheduling page's two-level error surface.
 *
 * A page-open failure replaces the page with a centered title + details block.
 * A not-found / invalid-calendar / unmapped failure uses the invalid-link pair;
 * a link the client can already see has expired uses the expired-hold pair,
 * because that is the state the page reports and it is not a not-found. A create
 * failure is one inline message chosen by error class.
 *
 * The create-failure sentences for the slot and server classes end with a
 * branded support address; that brand text is intentionally omitted here
 * (UI brand copy), the actionable refresh guidance is kept.
 */

export type PublicSchedulingFetchFailureCopy = {
  titleKey: string;
  detailsKey: string;
};

export function publicSchedulingFetchFailureCopy({
  expired = false,
  noUpcomingTimes = false,
}: {
  expired?: boolean;
  noUpcomingTimes?: boolean;
} = {}): PublicSchedulingFetchFailureCopy {
  if (expired) {
    return {
      titleKey: "calendarStudio.publicScheduling.inactiveSchedulingLinkTitle",
      detailsKey:
        "calendarStudio.publicScheduling.schedulingLinkExpiredDetails",
    };
  }
  if (noUpcomingTimes) {
    return {
      titleKey: "calendarStudio.publicScheduling.schedulingLinkNoTimesTitle",
      detailsKey:
        "calendarStudio.publicScheduling.schedulingLinkNoTimesDetails",
    };
  }
  return {
    titleKey: "calendarStudio.publicScheduling.invalidSchedulingLinkTitle",
    detailsKey: "calendarStudio.publicScheduling.schedulingLinkNotFoundDetails",
  };
}

/**
 * The create result codes this module can produce. `unavailable` covers the not-found, deleted,
 * expired, and invalid-calendar group; `server` is any unmapped store failure.
 */
export type PublicSchedulingCreateErrorCode =
  | "slot_unavailable"
  | "unavailable"
  | "server"
  | "invalid"
  | "pending"
  | "authorization_required"
  | "provider_conflict";

export function publicSchedulingCreateErrorKey(
  code: PublicSchedulingCreateErrorCode,
): string {
  switch (code) {
    case "pending":
      return "calendarStudio.publicScheduling.retryPending";
    case "authorization_required":
      return "calendarStudio.publicScheduling.authorizationRequired";
    case "provider_conflict":
      return "calendarStudio.publicScheduling.providerConflict";
    case "slot_unavailable":
      return "calendarStudio.publicScheduling.invalidMeetingTimeSchedulingError";
    case "unavailable":
      return "calendarStudio.publicScheduling.meetingCreationError";
    case "server":
      return "calendarStudio.publicScheduling.meetingCreationServerError";
    case "invalid":
      return "calendarStudio.publicScheduling.checkDetails";
  }
}
