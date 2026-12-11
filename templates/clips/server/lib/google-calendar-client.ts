/**
 * Minimal Google Calendar v3 client.
 *
 * Hand-rolled fetch-only — no `googleapis` SDK. We use this for two narrow
 * operations:
 *   1. Exchange / refresh OAuth tokens.
 *   2. List events for a connected calendar account.
 *
 * Tokens themselves live in `app_secrets` (see `connect-calendar.ts` /
 * `sync-calendars.ts`); this module never persists them.
 *
 * Endpoints (Google has kept these stable since 2014):
 *   Auth:    https://accounts.google.com/o/oauth2/v2/auth
 *   Token:   https://oauth2.googleapis.com/token
 *   Events:  https://www.googleapis.com/calendar/v3/calendars/{calId}/events
 *   Userinfo: https://www.googleapis.com/oauth2/v2/userinfo
 */

import {
  GOOGLE_PRIMARY_PROVIDER_CREDENTIAL_KEYS,
  resolveGoogleProviderCredentialCandidatesWithReader,
} from "@agent-native/core/server";

import {
  detectMeetingPlatform,
  extractMeetingJoinUrl,
} from "../../shared/meeting-platform.js";

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_USERINFO_URL =
  "https://www.googleapis.com/oauth2/v2/userinfo";
export const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
export const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.readonly",
];

export interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  id_token?: string;
}

export interface GoogleUserInfo {
  id: string;
  email: string;
  verified_email?: boolean;
  name?: string;
  picture?: string;
}

export interface CalendarEvent {
  id: string;
  iCalUID?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
  organizer?: { email?: string; displayName?: string };
  attendees?: Array<{
    email?: string;
    displayName?: string;
    responseStatus?: string;
    self?: boolean;
  }>;
  conferenceData?: {
    entryPoints?: Array<{
      entryPointType?: string;
      uri?: string;
      label?: string;
    }>;
  };
  updated?: string;
  recurringEventId?: string;
}

export interface ExchangeCodeArgs {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface GoogleOAuthClientCredentials {
  clientId: string;
  clientSecret: string;
}

export async function resolveGoogleOAuthCredentialCandidates(): Promise<
  GoogleOAuthClientCredentials[]
> {
  return resolveGoogleProviderCredentialCandidatesWithReader({
    readCredential: (key) => process.env[key],
    credentialKeyPairs: [GOOGLE_PRIMARY_PROVIDER_CREDENTIAL_KEYS],
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function describeGoogleOAuthError(body: string): string {
  const parsed = parseJson(body) as {
    error?: unknown;
    error_description?: unknown;
  } | null;
  if (parsed && typeof parsed.error === "string") {
    return typeof parsed.error_description === "string" &&
      parsed.error_description
      ? `${parsed.error} (${parsed.error_description})`
      : parsed.error;
  }
  return body.replace(/\s+/g, " ").trim().slice(0, 300);
}

export async function exchangeCode(
  args: ExchangeCodeArgs,
): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    code: args.code,
    client_id: args.clientId,
    client_secret: args.clientSecret,
    redirect_uri: args.redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Google token exchange failed (${res.status}): ${describeGoogleOAuthError(text)}`,
    );
  }
  return (await res.json()) as GoogleTokenResponse;
}

export async function refreshAccessToken(args: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    refresh_token: args.refreshToken,
    client_id: args.clientId,
    client_secret: args.clientSecret,
    grant_type: "refresh_token",
  });
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Google token refresh failed (${res.status}): ${describeGoogleOAuthError(text)}`,
    );
  }
  return (await res.json()) as GoogleTokenResponse;
}

export function isPermanentRefreshFailure(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const lower = message.toLowerCase();
  return (
    lower.includes("invalid_grant") ||
    lower.includes("unauthorized_client") ||
    lower.includes("invalid_client")
  );
}

export async function refreshAccessTokenWithFallback(args: {
  refreshToken: string;
  credentials: GoogleOAuthClientCredentials[];
}): Promise<GoogleTokenResponse> {
  let lastError: unknown;
  for (const credentials of args.credentials) {
    try {
      return await refreshAccessToken({
        refreshToken: args.refreshToken,
        clientId: credentials.clientId,
        clientSecret: credentials.clientSecret,
      });
    } catch (error) {
      lastError = error;
      if (!isPermanentRefreshFailure(error)) throw error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Google token refresh failed.");
}

export async function revokeToken(token: string): Promise<boolean> {
  try {
    const res = await fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }).toString(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getUserInfo(
  accessToken: string,
): Promise<GoogleUserInfo> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google userinfo failed (${res.status}): ${text}`);
  }
  return (await res.json()) as GoogleUserInfo;
}

export interface ListEventsArgs {
  accessToken: string;
  calendarId?: string;
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
  singleEvents?: boolean;
  pageToken?: string;
}

export interface ListEventsResponse {
  items: CalendarEvent[];
  nextPageToken?: string;
}

export interface GetEventArgs {
  accessToken: string;
  calendarId?: string;
  eventId: string;
}

export async function getEvent(args: GetEventArgs): Promise<CalendarEvent> {
  const calId = encodeURIComponent(args.calendarId ?? "primary");
  const eventId = encodeURIComponent(args.eventId);
  const url = `${GOOGLE_CALENDAR_API}/calendars/${calId}/events/${eventId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${args.accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google calendar event failed (${res.status}): ${text}`);
  }
  return (await res.json()) as CalendarEvent;
}

async function listEventsPage(
  args: ListEventsArgs,
): Promise<ListEventsResponse> {
  const calId = encodeURIComponent(args.calendarId ?? "primary");
  const params = new URLSearchParams();
  if (args.timeMin) params.set("timeMin", args.timeMin);
  if (args.timeMax) params.set("timeMax", args.timeMax);
  params.set("maxResults", String(args.maxResults ?? 100));
  params.set("singleEvents", args.singleEvents === false ? "false" : "true");
  params.set("orderBy", "startTime");
  if (args.pageToken) params.set("pageToken", args.pageToken);
  const url = `${GOOGLE_CALENDAR_API}/calendars/${calId}/events?${params.toString()}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${args.accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google calendar list failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as {
    items?: CalendarEvent[];
    nextPageToken?: string;
  };
  return {
    items: json.items ?? [],
    nextPageToken: json.nextPageToken,
  };
}

const MAX_EVENT_PAGES = 5;
const MAX_CALENDAR_LIST_PAGES = 5;

export interface CalendarListEntry {
  id: string;
  summary?: string;
  summaryOverride?: string;
  backgroundColor?: string;
  accessRole?: string;
  primary?: boolean;
}

export async function listCalendarList(args: {
  accessToken: string;
}): Promise<CalendarListEntry[]> {
  const entries: CalendarListEntry[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_CALENDAR_LIST_PAGES; page++) {
    const params = new URLSearchParams({ maxResults: "250" });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(
      `${GOOGLE_CALENDAR_API}/users/me/calendarList?${params.toString()}`,
      { headers: { Authorization: `Bearer ${args.accessToken}` } },
    );
    if (!res.ok) {
      // coercion-ok: the thrown status reports the failure; the body only adds detail
      const text = await res.text().catch(() => "");
      throw new Error(`Google calendar list failed (${res.status}): ${text}`);
    }
    const json = (await res.json()) as {
      items?: CalendarListEntry[];
      nextPageToken?: string;
    };
    entries.push(...(json.items ?? []));
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return entries;
}

export async function listEvents(
  args: ListEventsArgs,
): Promise<ListEventsResponse> {
  const merged: CalendarEvent[] = [];
  let pageToken = args.pageToken;
  let lastNextToken: string | undefined;
  for (let page = 0; page < MAX_EVENT_PAGES; page++) {
    const res = await listEventsPage({ ...args, pageToken });
    if (res.items?.length) merged.push(...res.items);
    lastNextToken = res.nextPageToken;
    if (!lastNextToken) break;
    pageToken = lastNextToken;
  }
  return {
    items: merged,
    // Only surface a token if we exited because of the page cap — otherwise the
    // caller fetched everything available in the requested window.
    nextPageToken: lastNextToken,
  };
}

export function pickJoinUrl(event: CalendarEvent): string | undefined {
  if (event.hangoutLink) return event.hangoutLink;
  const eps = event.conferenceData?.entryPoints ?? [];
  const video = eps.find((e) => e.entryPointType === "video");
  if (video?.uri) return video.uri;
  for (const ep of eps) {
    if (ep.uri && detectMeetingPlatform(ep.uri) !== "other") {
      return ep.uri;
    }
  }
  const haystack = `${event.description ?? ""}\n${event.location ?? ""}`;
  return extractMeetingJoinUrl(haystack);
}

export function detectPlatform(
  joinUrl: string | undefined,
): "zoom" | "meet" | "teams" | "webex" | "other" {
  return detectMeetingPlatform(joinUrl);
}
