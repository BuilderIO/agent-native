import {
  isCalendarConnectionRequiredError,
  isCalendarPausedError,
  isCalendarRateLimitError,
  isCalendarSessionError,
} from "./calendar-event-read-retry.js";

export type CalendarReadFailureReason =
  | { kind: "paused" }
  | { kind: "reconnect" }
  | { kind: "session" }
  | { kind: "unavailable" }
  | { kind: "reachability" }
  | { kind: "timeout" }
  | { kind: "busy" }
  | { kind: "network" }
  | { kind: "message"; message: string }
  | { kind: "unknown" };

const MAX_DETAIL_LENGTH = 140;

const NETWORK_FAILURE_MESSAGE =
  /^(failed to fetch|networkerror|load failed|network request failed)\b/i;

function isCalendarUnreachableError(error: unknown): boolean {
  const code = field(error, "code") ?? field(error, "errorCode");
  if (code === "network_error") return true;
  return (
    error instanceof TypeError && NETWORK_FAILURE_MESSAGE.test(error.message)
  );
}

const GENERIC_FAILURE_MESSAGE =
  /^(something went wrong|an unexpected error occurred|unexpected error)\b[\s.!,:-]*(please\s+)?(try again( later)?)?[\s.!]*$/i;

const NETWORK_FAILURE_CODE =
  /^(network_error|connection_error|provider_network_error)$/i;
const NETWORK_FAILURE_TEXT =
  /(failed to fetch|fetch failed|network ?error|connection lost|internet connection|load failed|network connection)/i;

function field(error: unknown, key: string): unknown {
  return error && typeof error === "object"
    ? (error as Record<string, unknown>)[key]
    : undefined;
}

function isNetworkFailure(error: unknown, seen = new Set<unknown>()): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) return false;
  seen.add(error);
  const code = field(error, "errorCode") ?? field(error, "code");
  if (typeof code === "string" && NETWORK_FAILURE_CODE.test(code)) return true;
  if (error instanceof Error && error.name === "NetworkError") return true;
  const message = field(error, "message");
  if (typeof message === "string" && NETWORK_FAILURE_TEXT.test(message))
    return true;
  return isNetworkFailure(field(error, "cause"), seen);
}

/**
 * Why the visible range's event read failed, kept as a kind so the banner can localise it. An
 * unrecognised failure keeps its own message instead of collapsing into a generic one.
 */
export function describeCalendarReadFailure(
  error: unknown,
): CalendarReadFailureReason {
  if (isCalendarPausedError(error)) return { kind: "paused" };
  if (isCalendarConnectionRequiredError(error)) return { kind: "reconnect" };
  if (isCalendarSessionError(error)) return { kind: "session" };
  if (isCalendarUnreachableError(error)) return { kind: "reachability" };
  const status = field(error, "status") ?? field(error, "statusCode");
  if (status === 504 || status === 408) return { kind: "timeout" };
  if (typeof status === "number" && status >= 500 && status < 600)
    return { kind: "unavailable" };
  if (isCalendarRateLimitError(error)) return { kind: "busy" };
  if (
    (error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")) ||
    /time(d)? ?out/i.test(String(field(error, "message") ?? ""))
  ) {
    return { kind: "timeout" };
  }
  if (isNetworkFailure(error)) return { kind: "network" };
  const message = field(error, "message");
  if (
    typeof message === "string" &&
    message.trim() &&
    !GENERIC_FAILURE_MESSAGE.test(message.trim())
  ) {
    return {
      kind: "message",
      message: message.trim().slice(0, MAX_DETAIL_LENGTH),
    };
  }
  return { kind: "unknown" };
}

/**
 * "New event" needs a calendar to create into, which only a successful read provides. A failed
 * read keeps the button live so pressing it can say why and retry. While the first read is still
 * in flight the button stays live too: the press is queued and opens once the list arrives, so
 * "not loaded yet" is never treated as "zero calendars".
 */
export function calendarCreateGate(input: {
  calendarsLoaded: boolean;
  calendarCount: number;
  maintenance: boolean;
  readFailed: boolean;
  /**
 * False until this document has read and applied the saved view settings, which hold the default
 * calendar. A restored week already lists calendars, so a create before then would pick the
 * primary calendar and ignore the saved default.
 */
  settingsReady?: boolean;
}): "open" | "queue" | "blocked" {
  if (input.maintenance) return "blocked";
  if (input.settingsReady === false) return "queue";
  if (input.calendarCount > 0) return "open";
  if (input.readFailed) return "open";
  return input.calendarsLoaded ? "blocked" : "queue";
}

export function calendarCanCreateEvent(
  input: Parameters<typeof calendarCreateGate>[0],
): boolean {
  return calendarCreateGate(input) !== "blocked";
}

type CalendarReadFailureKey =
  | "calendarStudio.eventsLoadFailedPaused"
  | "calendarStudio.eventsLoadFailedReconnect"
  | "calendarStudio.eventsLoadFailedSession"
  | "calendarStudio.eventsLoadFailedUnavailable"
  | "calendarStudio.eventsLoadFailedReachability"
  | "calendarStudio.eventsLoadFailedTimeout"
  | "calendarStudio.eventsLoadFailedBusy"
  | "calendarStudio.eventsLoadFailedNetwork"
  | "calendarStudio.eventsLoadFailedUnknown";

export function calendarReadFailureText(
  t: (key: CalendarReadFailureKey) => string,
  error: unknown,
): string {
  const reason = describeCalendarReadFailure(error);
  switch (reason.kind) {
    case "paused":
      return t("calendarStudio.eventsLoadFailedPaused");
    case "reconnect":
      return t("calendarStudio.eventsLoadFailedReconnect");
    case "session":
      return t("calendarStudio.eventsLoadFailedSession");
    case "unavailable":
      return t("calendarStudio.eventsLoadFailedUnavailable");
    case "reachability":
      return t("calendarStudio.eventsLoadFailedReachability");
    case "timeout":
      return t("calendarStudio.eventsLoadFailedTimeout");
    case "busy":
      return t("calendarStudio.eventsLoadFailedBusy");
    case "network":
      return t("calendarStudio.eventsLoadFailedNetwork");
    case "message":
      return reason.message;
    case "unknown":
      return t("calendarStudio.eventsLoadFailedUnknown");
  }
}
