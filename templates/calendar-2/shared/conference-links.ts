import type { CalendarEvent, CalendarEventConferenceLink } from "./types.js";

const conferencingUrlPattern = /https:\/\/[^\s<>"'`]+/giu;

export function hasEmbeddedUrlCredentials(url: URL): boolean {
  return Boolean(url.username || url.password);
}

export function isSafeConferenceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !hasEmbeddedUrlCredentials(url)
    );
  } catch {
    return false;
  }
}

function providerForHostname(hostname: string, pathname: string) {
  const host = hostname.toLowerCase().replace(/\.$/u, "");
  if (host === "doxy.me" || host.endsWith(".doxy.me"))
    return "doxy_me" as const;
  if (host === "whereby.com" || host.endsWith(".whereby.com"))
    return "whereby" as const;
  if (
    (host === "zoomgov.com" ||
      host.endsWith(".zoomgov.com") ||
      host === "zoom.com.cn" ||
      host.endsWith(".zoom.com.cn")) &&
    /^\/(j|w|my)\//iu.test(pathname)
  )
    return "zoom" as const;
  if (host === "meet.google.com") return "google_meet" as const;
  if (
    (host === "zoom.us" ||
      host.endsWith(".zoom.us") ||
      host === "zoom.com" ||
      host.endsWith(".zoom.com")) &&
    /^\/(j|w|my)\//iu.test(pathname)
  ) {
    return "zoom" as const;
  }
  if (
    (host === "teams.microsoft.com" ||
      host.endsWith(".teams.microsoft.com") ||
      host === "teams.live.com" ||
      host.endsWith(".teams.live.com")) &&
    (pathname.startsWith("/l/") || pathname.startsWith("/meet/"))
  ) {
    return "microsoft_teams" as const;
  }
  if (
    host === "webex.com" ||
    host.endsWith(".webex.com") ||
    host === "webex.us" ||
    host.endsWith(".webex.us")
  ) {
    return "webex" as const;
  }
  return undefined;
}

function urlsIn(value: string | undefined): string[] {
  return (
    value
      ?.match(conferencingUrlPattern)
      ?.map((match) => match.replace(/[),.;!?]+$/u, "")) ?? []
  );
}

function recognizedLink(urlText: string): CalendarEventConferenceLink | null {
  try {
    const url = new URL(urlText);
    if (!isSafeConferenceUrl(urlText)) return null;
    const provider = providerForHostname(url.hostname, url.pathname);
    return provider ? { provider, url: urlText } : null;
  } catch {
    return null;
  }
}

export function recognizeCalendarEventConferenceLinks(
  event: Pick<
    CalendarEvent,
    "conferenceData" | "description" | "hangoutLink" | "location"
  >,
): CalendarEventConferenceLink[] {
  const candidates = [
    event.hangoutLink,
    ...(event.conferenceData?.entryPoints ?? []).map((entry) => entry.uri),
    event.location,
    event.description?.replace(/&amp;/gi, "&"),
  ].flatMap(urlsIn);
  const seenUrls = new Set<string>();

  return candidates.flatMap((candidate) => {
    const link = recognizedLink(candidate);
    if (!link) return [];
    const key = new URL(link.url).href.replace(/%[0-9a-f]{2}/giu, (escape) =>
      escape.toUpperCase(),
    );
    if (seenUrls.has(key)) return [];
    seenUrls.add(key);
    return [link];
  });
}
