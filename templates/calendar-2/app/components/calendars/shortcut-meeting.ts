import {
  isSafeConferenceUrl,
  recognizeCalendarEventConferenceLinks,
} from "@shared/conference-links";
import type { CalendarEvent } from "@shared/types";

export function nativeConferenceVideoUrl(
  event: Pick<CalendarEvent, "conferenceData" | "hangoutLink"> | undefined,
): string | undefined {
  if (!event) return undefined;
  return (
    event.conferenceData?.entryPoints?.find(
      (entryPoint) =>
        entryPoint.entryPointType === "video" &&
        typeof entryPoint.uri === "string" &&
        isSafeConferenceUrl(entryPoint.uri),
    )?.uri ??
    (event.hangoutLink && isSafeConferenceUrl(event.hangoutLink)
      ? event.hangoutLink
      : undefined)
  );
}

export function calendarEventMeetingUrl(event: CalendarEvent | undefined) {
  if (!event) return undefined;
  const nativeUrl = nativeConferenceVideoUrl(event);
  const textUrl = recognizeCalendarEventConferenceLinks({
    location: event.location,
    description: event.description,
  }).find((link) => meetingProviderName(link.url))?.url;
  if (
    textUrl &&
    meetingProviderName(textUrl) !==
      (nativeUrl && meetingProviderName(nativeUrl))
  ) {
    return textUrl;
  }
  return nativeUrl ?? textUrl;
}

export function shortcutMeetingUrl(
  selectedEvent: CalendarEvent | undefined,
  upcomingEvent: CalendarEvent | undefined,
) {
  return calendarEventMeetingUrl(selectedEvent ?? upcomingEvent);
}

export function meetingProviderName(url: string): string | undefined {
  if (!URL.canParse(url)) return undefined;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password)
    return undefined;
  const host = parsed.hostname.toLowerCase().replace(/\.$/u, "");
  const path = parsed.pathname;
  const matches = (domain: string) =>
    host === domain || host.endsWith(`.${domain}`);
  if (matches("doxy.me")) return "Doxy.me";
  if (matches("meet.google.com")) return "Google Meet";
  if (
    (matches("teams.microsoft.com") || matches("teams.live.com")) &&
    (path.startsWith("/l/") || path.startsWith("/meet/"))
  )
    return "Microsoft Teams";
  if (matches("webex.com") || matches("webex.us")) return "Webex";
  if (matches("whereby.com")) return "Whereby";
  if (
    (matches("zoom.us") || matches("zoom.com.cn") || matches("zoomgov.com")) &&
    /^\/(j|w|my)\//i.test(path)
  )
    return "Zoom";
  return undefined;
}
