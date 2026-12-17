const CALENDAR_LIST_SCOPE =
  "https://www.googleapis.com/auth/calendar.calendarlist";
const CALENDAR_LIST_READONLY_SCOPE =
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly";
const CALENDAR_READONLY_SCOPE =
  "https://www.googleapis.com/auth/calendar.readonly";

const CALENDAR_FULL_SCOPE = "https://www.googleapis.com/auth/calendar";

export const CALENDAR_LIST_WRITE_SCOPE = CALENDAR_LIST_SCOPE;

const CALENDAR_LIST_WRITE_SCOPES = [CALENDAR_LIST_SCOPE, CALENDAR_FULL_SCOPE];

export const CALENDAR_LIST_READ_SCOPES = [
  CALENDAR_LIST_SCOPE,
  CALENDAR_LIST_READONLY_SCOPE,
  CALENDAR_READONLY_SCOPE,
] as const;

export type OAuthScopeStatus = "granted" | "missing" | "unknown";

function statusForScopes(
  scopes: readonly string[] | undefined | null,
  required: readonly string[],
): OAuthScopeStatus {
  if (!Array.isArray(scopes)) return "unknown";
  return required.some((scope) => scopes.includes(scope))
    ? "granted"
    : "missing";
}

export function calendarListReadStatus(
  scopes: readonly string[] | undefined | null,
): OAuthScopeStatus {
  return statusForScopes(scopes, CALENDAR_LIST_READ_SCOPES);
}

export function calendarListWriteStatus(
  scopes: readonly string[] | undefined | null,
): OAuthScopeStatus {
  return statusForScopes(scopes, CALENDAR_LIST_WRITE_SCOPES);
}
