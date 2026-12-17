import { appPath } from "@agent-native/core/client/api-path";
import type { CalendarSchedulingLink } from "@shared/calendar-scheduling";

import { calendarPreferredLocale } from "@/lib/calendar-dates";
import {
  formatDateTimeRange,
  type CalendarTimeRangeHourCycle,
} from "@/lib/calendar-time-range";

import {
  buildOneOffHoldsSnippetFromInstants,
  type HoldsSnippetTranslate,
} from "./holds-snippet";

type LinkLike = Pick<CalendarSchedulingLink, "id" | "slug">;

export function schedulingLinkPublicPath(link: LinkLike) {
  return appPath(
    `/schedule/${encodeURIComponent(link.id)}/${encodeURIComponent(link.slug)}`,
  );
}

/** The absolute booking URL that "Copy scheduling link" puts on the clipboard. */
export function schedulingLinkPublicUrl(link: LinkLike) {
  return new URL(schedulingLinkPublicPath(link), window.location.origin).href;
}

/**
 * The text "Copy snippet" puts on the clipboard: the availability sentence and the link.
 * Only one-off links have a snippet; a recurring link returns null.
 */
export function schedulingLinkSnippetText(
  link: Pick<
    CalendarSchedulingLink,
    | "id"
    | "slug"
    | "availabilityType"
    | "oneOffStartAt"
    | "oneOffEndAt"
    | "timeZone"
    | "durationMinutes"
  >,
  hourCycle?: CalendarTimeRangeHourCycle,
  options?: {
    locale?: string | undefined;
    translate?: HoldsSnippetTranslate | undefined;
  },
) {
  if (link.availabilityType !== "one_off") return null;
  const snippet = buildOneOffHoldsSnippetFromInstants({
    startAt: link.oneOffStartAt,
    endAt: link.oneOffEndAt,
    timeZone: link.timeZone,
    durationMinutes: link.durationMinutes,
    locale: options?.locale,
    hourCycle,
    translate: options?.translate,
  });
  const availability = snippet
    ? `${snippet.text}\n${snippet.confirmation}`
    : formatDateTimeRange(
        link.oneOffStartAt,
        link.oneOffEndAt,
        calendarPreferredLocale(),
        hourCycle,
      );
  return `${availability}\n${schedulingLinkPublicUrl(link)}`;
}
