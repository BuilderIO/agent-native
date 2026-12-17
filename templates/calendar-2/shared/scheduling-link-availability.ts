import type { CalendarSchedulingLink } from "./calendar-scheduling.js";

/** Saved-link eligibility; provider and slot-reservation checks run separately. */
export function schedulingLinkAcceptsBookings(
  link: Pick<
    CalendarSchedulingLink,
    "isActive" | "expiresAt" | "singleUse" | "firstBookedAt"
  >,
  now = Date.now(),
): boolean {
  return (
    link.isActive &&
    !(link.expiresAt && !(Date.parse(link.expiresAt) > now)) &&
    !(link.singleUse && link.firstBookedAt)
  );
}
