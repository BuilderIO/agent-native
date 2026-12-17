import { isAgentConnectionRequiredError } from "@agent-native/core/action";

export type SchedulingProviderFailure = "authorization" | "conflict";

export function classifySchedulingProviderFailure(
  error: unknown,
): SchedulingProviderFailure | null {
  if (isAgentConnectionRequiredError(error)) return "authorization";
  if (!error || typeof error !== "object") return null;
  const value = error as {
    errorCode?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
  };
  if (
    value.status === 403 ||
    value.statusCode === 403 ||
    value.errorCode === "google_calendar_permission_denied" ||
    value.errorCode === "scheduling_provider_authorization_denied" ||
    value.errorCode === "google_calendar_connection_unavailable" ||
    value.errorCode === "MISSING_SCOPES"
  )
    return "authorization";
  if (
    value.errorCode === "scheduling_provider_conflict" ||
    value.errorCode === "google_calendar_event_conflict" ||
    value.status === 409 ||
    (typeof value.message === "string" && /\bHTTP\s*409\b/i.test(value.message))
  )
    return "conflict";
  return null;
}
