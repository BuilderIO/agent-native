import { createHash, randomUUID } from "node:crypto";

import {
  AgentConnectionRequiredError,
  fail,
  isAgentConnectionRequiredError,
} from "@agent-native/core/action";
import { getWorkspaceConnectionProvider } from "@agent-native/core/connections";
import { createProviderApiRuntime } from "@agent-native/core/provider-api";
import {
  ProviderBudgetUnavailableError,
  ProviderDeferredError,
} from "@agent-native/core/provider-api/provider-budget";
import { getCredentialContext } from "@agent-native/core/server";
import {
  listWorkspaceConnectionsForUser,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import type { CalendarVisibilityUpdate } from "../shared/calendar-visibility.js";
import {
  googleEventColorForId,
  isGoogleEventColorId,
  type GoogleEventColorId,
} from "../shared/event-colors.js";
import { isEventTitleOverwrite } from "../shared/event-title.js";
import type { ParticipantPhoto } from "../shared/participant-photo.js";
import type {
  CalendarColor,
  CalendarEventDeletionResult,
  CalendarEventAttendeeInput,
  CalendarEventAutoDeclineMode,
  CalendarEventConferenceAction,
  CalendarEventCreateType,
  CalendarEventUpdateType,
  CalendarEvent,
  CalendarEventReminder,
  CalendarEventGuestUpdateMode,
  CalendarSource,
  CalendarPayload,
} from "../shared/types.js";
import { DEFAULT_CALENDAR_EVENT_LIMIT } from "../shared/types.js";
import {
  recordCalendarCall,
  type CalendarCallOutcome,
} from "./calendar-call-counters.js";
import { refuseEventTitleOverwrite } from "./calendar-event-title-conflict.js";
import {
  readOwnerEventWriteStamps,
  recordCalendarEventWrite,
} from "./calendar-event-write-stamp.js";
import {
  applyAccountCalendarPolicy,
  collapseSharedCalendars,
} from "./calendar-identity.js";
import { createMemoryIncrementalReader } from "./calendar-incremental-read.js";
import { calendarProviderEventWriteId } from "./calendar-provider-write-key.js";
import { STALE_RANGE_MAX_AGE_MS } from "./calendar-range-snapshot.js";
import {
  isDayChangingSeriesMove,
  recurringSeriesMoveTimes,
  seriesWallTimeShift,
  shiftFirstOccurrenceRecurrenceRule,
  splitSimpleRecurrenceRule,
  truncateSimpleRecurrenceRule,
  validateRecurringMoveRange,
} from "./calendar-recurring-series-move.js";
import {
  calendarListReadStatus,
  calendarListWriteStatus,
} from "./calendar-scope-capabilities.js";
import {
  calendarSyncUnavailable,
  withCalendarSyncLeases,
  type CalendarSyncFlight,
} from "./calendar-sync-flight.js";
import {
  clearAllSyncStatesForTest,
  createSyncTokenBackend,
  dropSyncMirrorEvents,
  dropSyncMirrorTruncatedSeries,
  InvalidCalendarSyncMirrorError,
  persistSyncToken,
  upsertSyncMirrorEvent,
  type PersistedSyncState,
} from "./calendar-sync-state-store.js";
import {
  applyCalendarEventPage,
  calendarEventsQuery,
  canReadIncrementally,
  emptyCalendarSyncState,
  tokenExpired,
} from "./calendar-sync-token.js";
import {
  CALENDAR_THROTTLE_COOLDOWN_MS,
  CALENDAR_THROTTLE_RETRY_MAX_MS,
  calendarThrottleRemaining,
  calendarThrottleRemainingDurable,
  hasConfirmedCalendarThrottle,
  calendarRetryDelay,
  noteCalendarThrottle,
  paceCalendarThrottle,
  parseCalendarRetryAfter,
  persistCalendarThrottle,
  resetCalendarThrottlesForTests,
} from "./calendar-throttle-cooldown.js";
import { googleContactPhoto } from "./contact-photo.js";
import {
  CalendarBatchRateLimitError,
  createEventBatch,
  calendarLimitReason,
  calendarResponseLimit,
  hasInvalidCalendarSyncToken,
  parseEventBatch,
  retryCalendarBatch,
} from "./google-calendar-batch.js";
import {
  dateOnly,
  decodeGoogleCalendarId,
  decodeGoogleEventId,
  googleScheduleValueDiffers,
  makeGoogleCalendarId,
  makeGoogleEventId,
  parseGoogleDateTime,
  toGoogleEventDateTime,
} from "./google-calendar-contract.js";
import type {
  GoogleCalendarRef,
  GoogleEventRef,
} from "./google-calendar-contract.js";
import {
  deleteDurableGoogleRead,
  ignoreDurableGoogleReadsBefore,
  readDurableGoogleRead,
  writeDurableGoogleRead,
} from "./google-durable-read-cache.js";
import { clearInventorySnapshots } from "./list-events-inventory-cache.js";
import { zonedLocalDateStart } from "./scheduling-booking.js";

/**
 * The address a calendar entry can be matched by, or null.
 *
 * Google hands the account address back as the PRIMARY calendar's id; other calendars either carry no
 * address or carry a resource address, so only an address-shaped value is surfaced. The connection's own
 * account id is the fallback.
 */
export function primaryAccountAddress(input: {
  providerCalendarId: string;
  accountId: string;
}): string | null {
  if (/@/.test(input.providerCalendarId)) return input.providerCalendarId;
  if (/@/.test(input.accountId)) return input.accountId;
  return null;
}

// Per-process view of each calendar's incremental read state, keyed by connection and calendar
// window. The durable copy lives in SQL (calendar-sync-state-store.ts): every read plans from the
// stored token and base events, so a cold start (a deploy, another instance) asks Google for
// changes instead of re-listing the window. This map is only a same-process generation marker: a
// read compares the entry it started from with the entry it finishes against, so a response that
// raced a newer read in this process is dropped instead of merged. The SQL revision does the same
// across processes.
const calendarSyncReader = createMemoryIncrementalReader();

class StaleCalendarSyncResponseError extends Error {}

// Travel through the rejected shared read so these pages never become a cached
// success. Only the matching view may consume them. Other callers get the 429.
class ThrottledCalendarView extends Error {
  // Only a parked view can use these pages. Never promote them to a sync base.
  reopened = false;

  constructor(
    readonly failure: unknown,
    readonly pages: ReadonlyMap<string, unknown[]>,
    readonly startedAt: number,
    readonly reusedAt: ReadonlyMap<string, string>,
  ) {
    super("Calendar view was throttled");
  }
}

function failCorruptCalendarSyncMirror(
  error: InvalidCalendarSyncMirrorError,
): never {
  return fail(error.message, {
    errorCode: "conflict",
    statusCode: 409,
    details: {
      reason: "google_calendar_sync_mirror_corrupt",
      retryable: false,
    },
  });
}

export function clearIncrementalReadStateForTest(): void {
  calendarSyncReader.clearAll();
}
export async function clearPersistedSyncStateForTest(): Promise<void> {
  calendarSyncReader.clearAll();
  await clearAllSyncStatesForTest();
}
import { CALENDAR_COLOR_HEX } from "../shared/calendar-color-hex.js";
import { prepareGuestInvitation } from "./calendar-guest-invite.js";
import { classifySchedulingProviderFailure } from "./scheduling-provider-errors.js";

export const CALENDAR_APP_ID = "calendar-2";
export const GOOGLE_CALENDAR_PROVIDER = "google_calendar";

export const GOOGLE_CALENDAR_EVENT_READ_CONCURRENCY = 4;

const calendarRuntimeOptions = {
  appId: CALENDAR_APP_ID,
  providerIds: [GOOGLE_CALENDAR_PROVIDER],
  getCredentialContext,
} as const;

const providerRuntime = createProviderApiRuntime(calendarRuntimeOptions);
// A multipart event read is a POST. Let the first throttle reach the
// account cooldown and stored-window fallback immediately. Otherwise the
// runtime waits out Retry-After and posts the same batch again first.
const eventBatchRuntime = createProviderApiRuntime({
  ...calendarRuntimeOptions,
  unsafeRequestPolicy: "single-attempt",
});

type ConnectionStatus =
  | "connected"
  | "not_connected"
  | "needs_grant"
  | "needs_reauth"
  | "error"
  | "disabled"
  | "checking";
type GoogleCalendarReconnectScope = "user" | "organization" | "app";
type OAuthScopeStatus = "granted" | "missing" | "unknown";

const GOOGLE_CALENDAR_EVENT_READ_SCOPE =
  "https://www.googleapis.com/auth/calendar.readonly";
const GOOGLE_CALENDAR_EVENT_WRITE_SCOPE =
  "https://www.googleapis.com/auth/calendar.events";

export interface GoogleCalendarScopeCapabilities {
  eventRead: OAuthScopeStatus;
  eventWrite: OAuthScopeStatus;
  calendarList: OAuthScopeStatus;
}

type WorkspaceConnectionRecord = Awaited<
  ReturnType<typeof listWorkspaceConnectionsForUser>
>[number];

export interface GoogleCalendarConnectionInfo {
  id: string;
  label: string;
  accountLabel: string | null;
  status: ConnectionStatus;
  grantedToApp: boolean;
  reconnectScope: GoogleCalendarReconnectScope | null;
  scopeCapabilities: GoogleCalendarScopeCapabilities;
  canReadOrganizationEvents: boolean;
}

export interface GoogleCalendarConnectionStatus {
  provider: typeof GOOGLE_CALENDAR_PROVIDER;
  appId: typeof CALENDAR_APP_ID;
  status: ConnectionStatus;
  connected: boolean;
  connections: GoogleCalendarConnectionInfo[];
}

interface GoogleCalendarRecord {
  id: string;
  summary: string;
  backgroundColor?: string | undefined;
  colorId?: string | undefined;
  hidden?: boolean;
  timeZone?: string | undefined;
  primary?: boolean;
  defaultReminders?: CalendarEventReminder[];
  accessRole: "owner" | "writer" | "reader" | "freeBusyReader";
}

interface GoogleCalendarEventRecord {
  id: string;
  etag?: string;
  extendedProperties?: { private?: Record<string, string> };
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  iCalUID?: string;
  status?: string;
  attendeesOmitted?: boolean;
  guestsCanModify?: boolean;
  guestsCanInviteOthers?: boolean;
  guestsCanSeeOtherGuests?: boolean;
  endTimeUnspecified?: boolean;
  start?: { date?: string; dateTime?: string; timeZone?: string };
  end?: { date?: string; dateTime?: string; timeZone?: string };
  attendees?: Array<Record<string, unknown>>;
  attachments?: Array<Record<string, unknown>>;
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: {
    date?: string;
    dateTime?: string;
    timeZone?: string;
  };
  visibility?: string;
  transparency?: string;
  eventType?: string;
  focusTimeProperties?: { autoDeclineMode?: string };
  outOfOfficeProperties?: { autoDeclineMode?: string };
  colorId?: string;
  hangoutLink?: string;
  conferenceData?: {
    createRequest?: { status?: { statusCode?: string } };
    entryPoints?: Array<Record<string, unknown>>;
    conferenceSolution?: Record<string, unknown>;
  };
  reminders?: {
    useDefault?: boolean;
    overrides?: Array<{ method?: string; minutes?: number }>;
  };
  organizer?: { email?: string; displayName?: string; self?: boolean };
  creator?: { email?: string; displayName?: string; self?: boolean };
}

export interface GoogleCalendarData {
  calendars: CalendarSource[];
  events: CalendarEvent[];
  coverageComplete: boolean;
  /** A keyword search stopped at its cap, so matches past it were not scanned. */
  searchIncomplete?: boolean;
  /**
 * Every Google connection this user has on record, and the ones this read
 * returned a calendar list for. A connection that is not read here (another
 * account's scoped read, or one that was unavailable) keeps the calendar
 * record a previous read left behind.
 */
  connectionIds: string[];
  catalogedConnectionIds: string[];
  eventReadIssues?: {
    unreadableEvents?: number;
    unreadableConferenceLinks?: number;
    unreadableAttachments?: number;
  };
  /**
 * Incomplete coverage during a pause. Only a stored mirror has a storedAt
 * timestamp. A first visit can show successful live pages while waiting.
 */
  providerPaused?: NonNullable<CalendarPayload["providerPaused"]>;
  connection: GoogleCalendarConnectionStatus;
}

type GoogleCalendarColor = CalendarColor;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function statusFromWorkspaceConnection(value: string): ConnectionStatus {
  return value === "connected" ||
    value === "checking" ||
    value === "needs_reauth" ||
    value === "error" ||
    value === "disabled"
    ? value
    : "error";
}

function reconnectScopeForConnection(
  connection: WorkspaceConnectionRecord,
  userEmail?: string,
): GoogleCalendarReconnectScope | null {
  if (
    userEmail &&
    connection.allowedUsers.some(
      (allowedUser) => allowedUser.toLowerCase() === userEmail.toLowerCase(),
    )
  ) {
    return "user";
  }
  if (
    connection.allowedUsers.length === 0 &&
    (connection.allowedUserGroups?.length ?? 0) > 0
  ) {
    return null;
  }
  if (
    connection.allowedApps.some(
      (allowedApp) => allowedApp.toLowerCase() === CALENDAR_APP_ID,
    )
  ) {
    return "app";
  }
  if (
    connection.allowedUsers.length === 0 &&
    (connection.allowedUserGroups?.length ?? 0) === 0
  ) {
    return "organization";
  }
  return null;
}

function requiredGoogleCalendarScopeCapabilities() {
  const oauth = getWorkspaceConnectionProvider(GOOGLE_CALENDAR_PROVIDER)?.oauth;
  const configuredScopes = oauth?.scopes;
  if (
    !configuredScopes?.includes(GOOGLE_CALENDAR_EVENT_READ_SCOPE) ||
    !configuredScopes.includes(GOOGLE_CALENDAR_EVENT_WRITE_SCOPE)
  ) {
    throw new Error(
      "Calendar-2 Google Calendar OAuth scopes are not configured.",
    );
  }
  return {
    eventRead: [GOOGLE_CALENDAR_EVENT_READ_SCOPE],
    eventWrite: [GOOGLE_CALENDAR_EVENT_WRITE_SCOPE],
  } as const;
}

function scopeStatus(
  connection: WorkspaceConnectionRecord,
  requiredScopes: readonly string[],
): OAuthScopeStatus {
  if (
    connection.config.credentialMode !== "oauth" ||
    !Array.isArray(connection.scopes)
  ) {
    return "unknown";
  }
  return requiredScopes.every((scope) => connection.scopes.includes(scope))
    ? "granted"
    : "missing";
}

function googleCalendarScopeCapabilities(
  connection: WorkspaceConnectionRecord,
): GoogleCalendarScopeCapabilities {
  if (connection.config.credentialMode !== "oauth") {
    return {
      eventRead: "unknown",
      eventWrite: "unknown",
      calendarList: "unknown",
    };
  }
  const requiredScopes = requiredGoogleCalendarScopeCapabilities();
  return {
    eventRead: scopeStatus(connection, requiredScopes.eventRead),
    eventWrite: scopeStatus(connection, requiredScopes.eventWrite),
    // The list reads under the calendar read scope the provider does request; demanding the calendar-list
    // write scope made this permanently "missing" (row 584).
    calendarList: calendarListReadStatus(connection.scopes),
  };
}

function normalizeOptionalCalendarListReauth(
  connection: WorkspaceConnectionRecord,
): WorkspaceConnectionRecord {
  if (
    connection.status !== "needs_reauth" ||
    !connection.accountId ||
    connection.lastError
  ) {
    return connection;
  }
  const capabilities = googleCalendarScopeCapabilities(connection);
  // The optional scope is the calendar-list WRITE one; the read is covered by the calendar read scope, so a
  // reauth caused only by the missing optional scope still normalizes (the capabilities' calendarList answer
  // is now the read, which a normal connect satisfies - row 584).
  return capabilities.eventRead === "granted" &&
    capabilities.eventWrite === "granted" &&
    calendarListWriteStatus(connection.scopes) !== "granted"
    ? { ...connection, status: "connected" }
    : connection;
}

function hasMissingCalendarListOAuthScope(
  connection: WorkspaceConnectionRecord,
): boolean {
  if (connection.config.credentialMode !== "oauth") return false;
  // Only the calendar-list WRITES need the write scope; the read is a different question.
  return calendarListWriteStatus(connection.scopes) !== "granted";
}

async function getConnectionRecords() {
  const connections = await listWorkspaceConnectionsForUser({
    provider: GOOGLE_CALENDAR_PROVIDER,
    includeDisabled: true,
  });
  const records = await Promise.all(
    connections.map(async (connection) => {
      const resolved = await resolveWorkspaceConnectionForApp({
        appId: CALENDAR_APP_ID,
        provider: GOOGLE_CALENDAR_PROVIDER,
        connectionId: connection.id,
        includeDisabled: true,
        requireConnected: false,
      });
      // A connection the shared resolver will not hand to this app is still the
      // user's connected Google account. Dropping it here read as "not
      // connected", which is how a completed connection ended up telling the
      // tester to connect again while the agent runs failed with "not available
      // to Calendar" (row 560). Keep it, ungranted: the read then reports the
      // missing grant this app already knows how to answer.
      return {
        connection: resolved.connection ?? connection,
        grantedToApp:
          Boolean(resolved.connection) &&
          resolved.appAccess?.available === true,
      };
    }),
  );
  return records.filter(
    (record): record is NonNullable<typeof record> => record !== null,
  );
}

function availableConnectionsFromRecords(
  records: Awaited<ReturnType<typeof getConnectionRecords>>,
): WorkspaceConnectionRecord[] {
  return records.flatMap(({ connection, grantedToApp }) => {
    const connectionForUse = normalizeOptionalCalendarListReauth(connection);
    return grantedToApp &&
      connectionForUse.status === "connected" &&
      Boolean(connectionForUse.accountId)
      ? [connectionForUse]
      : [];
  });
}

function summarizeConnectionStatus(
  connections: Array<{
    connection: WorkspaceConnectionRecord;
    grantedToApp: boolean;
  }>,
  userEmail?: string,
): GoogleCalendarConnectionStatus {
  const mapped = connections.map(
    ({ connection: sourceConnection, grantedToApp }) => {
      const connection = normalizeOptionalCalendarListReauth(sourceConnection);
      const scopeCapabilities = googleCalendarScopeCapabilities(connection);
      const missingOAuthScope =
        connection.config.credentialMode === "oauth" &&
        (scopeCapabilities.eventRead !== "granted" ||
          scopeCapabilities.eventWrite !== "granted");
      return {
        id: connection.id,
        label: connection.label,
        accountLabel: connection.accountLabel ?? connection.accountId,
        status:
          connection.status === "connected" &&
          (!connection.accountId || missingOAuthScope)
            ? ("needs_reauth" as const)
            : statusFromWorkspaceConnection(connection.status),
        grantedToApp,
        reconnectScope: reconnectScopeForConnection(connection, userEmail),
        scopeCapabilities,
        canReadOrganizationEvents:
          Array.isArray(connection.scopes) &&
          connection.scopes.includes(
            "https://www.googleapis.com/auth/directory.readonly",
          ),
      };
    },
  );
  const connected = mapped.some(
    (connection) =>
      connection.grantedToApp && connection.status === "connected",
  );
  const needsGrant = mapped.some(
    (connection) =>
      connection.status === "connected" && !connection.grantedToApp,
  );
  const status: ConnectionStatus = connected
    ? "connected"
    : mapped.some((connection) => connection.status === "needs_reauth")
      ? "needs_reauth"
      : needsGrant
        ? "needs_grant"
        : mapped.some((connection) => connection.status === "error")
          ? "error"
          : mapped.some((connection) => connection.status === "checking")
            ? "checking"
            : mapped.length > 0
              ? "disabled"
              : "not_connected";
  return {
    provider: GOOGLE_CALENDAR_PROVIDER,
    appId: CALENDAR_APP_ID,
    status,
    connected,
    connections: mapped,
  };
}

/**
 * A Google Calendar connection is personal data. Only show it to the member who
 * owns it, was explicitly allowed on it, or granted it. This is the read-time
 * guard for connections created before the connect flow recorded a user scope
 * (scope "app" or "organization" with an empty audience), which the shared
 * resolver still treats as org-wide.
 */
function connectionBelongsToViewer(
  connection: WorkspaceConnectionRecord,
  viewerEmail: string,
): boolean {
  const owner = (connection.ownerEmail ?? "").trim().toLowerCase();
  if (owner && owner === viewerEmail) return true;
  return (connection.allowedUsers ?? []).some(
    (allowedUser) => allowedUser.trim().toLowerCase() === viewerEmail,
  );
}

export async function getGoogleCalendarConnectionStatus(
  userEmail: string,
): Promise<GoogleCalendarConnectionStatus> {
  const viewerEmail = userEmail.trim().toLowerCase();
  const records = (await getConnectionRecords()).filter((record) =>
    connectionBelongsToViewer(record.connection, viewerEmail),
  );
  return summarizeConnectionStatus(records, userEmail);
}

export async function getAvailableConnections(
  requestedConnectionId?: string,
  options: { actionFailure?: boolean } = {},
): Promise<WorkspaceConnectionRecord[]> {
  if (!requestedConnectionId) {
    return availableConnectionsFromRecords(await getConnectionRecords());
  }

  const connections = await listWorkspaceConnectionsForUser({
    provider: GOOGLE_CALENDAR_PROVIDER,
    includeDisabled: true,
  });
  const connection = connections.find(
    (candidate) => candidate.id === requestedConnectionId,
  );
  if (!connection) {
    // A stale selection is different from having no connected account. Keep the
    // requested account rejected; never silently substitute another account.
    // A connection stop here would send a connected user back through OAuth.
    if (availableConnectionsFromRecords(await getConnectionRecords()).length) {
      fail(
        "The selected Google Calendar account is no longer available. Use get-google-calendar-connection to choose a current account before retrying.",
        {
          errorCode: "calendar_connection_selection_invalid",
          statusCode: 400,
        },
      );
    }
    throw new AgentConnectionRequiredError(
      "This Google Calendar account is not available to Calendar. Connect or grant it in Settings → Integrations.",
      {
        provider: GOOGLE_CALENDAR_PROVIDER,
        reason: "connect",
        appId: CALENDAR_APP_ID,
        source: {
          id: GOOGLE_CALENDAR_PROVIDER,
          kind: "workspace_connection",
          label: "Google Calendar",
        },
      },
    );
  }
  const resolved = await resolveWorkspaceConnectionForApp({
    appId: CALENDAR_APP_ID,
    provider: GOOGLE_CALENDAR_PROVIDER,
    connectionId: requestedConnectionId,
    includeDisabled: true,
  });
  if (!resolved.appAccess?.available) {
    throw new AgentConnectionRequiredError(
      "Grant Calendar access to this Google Calendar connection in Settings → Integrations.",
      {
        provider: GOOGLE_CALENDAR_PROVIDER,
        reason: "grant",
        appId: CALENDAR_APP_ID,
        source: {
          id: GOOGLE_CALENDAR_PROVIDER,
          kind: "workspace_connection",
          label: "Google Calendar",
        },
      },
    );
  }
  const sourceConnection = options.actionFailure
    ? resolved.connection
    : connection;
  if (!sourceConnection) {
    throw new Error("Resolved Google Calendar connection is missing.");
  }
  const connectionForUse =
    normalizeOptionalCalendarListReauth(sourceConnection);
  if (connectionForUse.status !== "connected") {
    const message = connectionUnavailableMessage(connectionForUse.status);
    if (
      statusFromWorkspaceConnection(connectionForUse.status) === "needs_reauth"
    ) {
      throw connectionUnavailableError(connectionForUse.status);
    }
    if (options.actionFailure) {
      fail(message, {
        errorCode: "google_calendar_connection_unavailable",
        statusCode: 409,
      });
    }
    throw connectionUnavailableError(connectionForUse.status);
  }
  if (!connectionForUse.accountId) {
    const message =
      "The Google Calendar connection is missing its account binding. Reconnect it in Settings → Integrations.";
    if (options.actionFailure) {
      fail(message, {
        errorCode: "google_calendar_account_binding_missing",
        statusCode: 409,
      });
    }
    throw new Error(message);
  }
  return [connectionForUse];
}

function connectionUnavailableMessage(status: string): string {
  const safeStatus = statusFromWorkspaceConnection(status);
  if (safeStatus === "needs_reauth") {
    return "The Google Calendar connection needs to be reauthorized in Settings → Integrations.";
  }
  if (safeStatus === "disabled") {
    return "The Google Calendar connection is disabled.";
  }
  if (safeStatus === "checking") {
    return "The Google Calendar connection is still being checked.";
  }
  return "The Google Calendar connection is unavailable. Check Settings → Integrations and retry.";
}

function connectionUnavailableError(status: string): Error {
  if (statusFromWorkspaceConnection(status) === "needs_reauth") {
    return new AgentConnectionRequiredError(
      connectionUnavailableMessage(status),
      {
        provider: GOOGLE_CALENDAR_PROVIDER,
        reason: "reauthorize",
        appId: CALENDAR_APP_ID,
        source: {
          id: GOOGLE_CALENDAR_PROVIDER,
          kind: "workspace_connection",
          label: "Google Calendar",
        },
      },
    );
  }
  return new Error(connectionUnavailableMessage(status));
}

function safeProviderFailureHint(error: unknown): string | undefined {
  const errorRecord = isRecord(error) ? error : null;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : errorRecord && typeof errorRecord.message === "string"
          ? errorRecord.message
          : "";
  const statusValue = errorRecord?.status ?? errorRecord?.statusCode;
  const status =
    typeof statusValue === "number"
      ? String(statusValue)
      : typeof statusValue === "string"
        ? statusValue
        : message.match(/\b(?:HTTP\s*)?(401|403|404|429|5\d{2})\b/i)?.[1];
  if (status && /^(401|403|404|429|5\d{2})$/.test(status)) {
    return `HTTP ${status}`;
  }
  if (/(permission|scope|forbidden|insufficient)/i.test(message)) {
    return "provider permissions";
  }
  if (/(credential|token|unauthorized|invalid_grant)/i.test(message)) {
    return "provider credentials";
  }
  if (/(quota|rate limit|too many requests)/i.test(message)) {
    return "provider rate limit";
  }
  if (/(timeout|network|fetch failed|econn|eai_again)/i.test(message)) {
    return "network error";
  }
  return undefined;
}

// The provider runtime already retried this 429 up to its own bound.
function isGovernorExhausted(response: Record<string, unknown>): boolean {
  return isRecord(response.quota) && response.quota.exhausted === true;
}

function rateLimitDetails(value: unknown) {
  const governor =
    (isRecord(value) && isGovernorExhausted(value)) ||
    (value instanceof Error &&
      value.message.includes('"provider_quota_exhausted"'));
  const retryAfterMs =
    (isRecord(value) ? responseRetryAfter(value) : undefined) ??
    collectionErrorRetryAfter(value);
  return {
    rateLimitSource: governor ? "provider-governor" : "provider-response",
    ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
  };
}

/**
 * The provider's own typed error, surfaced on a failed action. A 500 from the provider used to
 * reach the caller as a bare 502 with `details: null`, which hid the answer (row 189's group
 * probe). Only the provider's code, reason and message fields are copied; never a request body,
 * a token or a credential.
 */
function providerFailureDetails(value: unknown): Record<string, unknown> {
  const record = isRecord(value) ? value : {};
  const body = isRecord(record.json) ? record.json : record;
  const error = isRecord(body.error) ? body.error : body;
  const details: Record<string, unknown> = {};
  const code = error.errorCode ?? error.code;
  if (typeof code === "string" && code) details.providerErrorCode = code;
  else if (typeof code === "number") details.providerErrorCode = String(code);
  if (typeof error.status === "string" && error.status)
    details.providerErrorStatus = error.status;
  const reasons = Array.isArray(error.errors)
    ? error.errors
        .filter(isRecord)
        .map((item) => item.reason)
        .filter((reason): reason is string => typeof reason === "string")
    : [];
  if (reasons.length) details.providerReasons = reasons;
  if (typeof error.message === "string" && error.message)
    details.providerMessage = error.message.slice(0, 300);
  const providerDetails = error.details;
  if (typeof providerDetails === "string" && providerDetails)
    details.providerDetails = providerDetails.slice(0, 300);
  return details;
}

function isProviderRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  if (calendarResponseLimit(message)) return true;
  const detail = isRecord(error) && isRecord(error.error) ? error.error : null;
  return Boolean(
    detail &&
    Array.isArray(detail.errors) &&
    detail.errors.some(
      (item) => isRecord(item) && calendarLimitReason(item.reason),
    ),
  );
}

function isProviderMissingScopes(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  return /"reason"\s*:\s*"(?:insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT)"/.test(
    message,
  );
}

function providerHttpStatus(error: unknown): number | undefined {
  const errorRecord = isRecord(error) ? error : null;
  const statusValue = errorRecord?.status ?? errorRecord?.statusCode;
  if (typeof statusValue === "number") return statusValue;
  if (typeof statusValue === "string" && /^\d{3}$/.test(statusValue)) {
    return Number(statusValue);
  }
  const message = error instanceof Error ? error.message : "";
  const match = message.match(
    /\bHTTP\s*(400|401|403|404|409|410|429|5\d\d)\b/i,
  );
  return match ? Number(match[1]) : undefined;
}

function throwProviderAuthorizationFailure(
  status: 401 | 403,
  label: string,
): never {
  const message =
    status === 401
      ? `Google Calendar ${label} requires reauthorization. Reconnect the account in Settings → Integrations, then retry.`
      : `Google Calendar ${label} failed (HTTP 403). The connected account lacks permission for this operation.`;
  if (status === 401) {
    throw new AgentConnectionRequiredError(message, {
      provider: GOOGLE_CALENDAR_PROVIDER,
      reason: "reauthorize",
      appId: CALENDAR_APP_ID,
      source: {
        id: GOOGLE_CALENDAR_PROVIDER,
        kind: "workspace_connection",
        label: "Google Calendar",
      },
    });
  }
  fail(message, {
    errorCode: "google_calendar_permission_denied",
    statusCode: 403,
  });
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function isUncertainEventWriteStatus(status: unknown): boolean {
  return (
    typeof status !== "number" ||
    !Number.isInteger(status) ||
    status < 400 ||
    status >= 500 ||
    status === 408
  );
}

function unverifiedEventWrite(stage: string): never {
  fail(
    "Google Calendar could not verify the change. It may have been applied; refresh before retrying.",
    {
      errorCode: "google_calendar_event_write_unverified",
      statusCode: 502,
      details: { stage },
    },
  );
}

function isCalendarAdmissionError(error: unknown): boolean {
  if (
    error instanceof ProviderDeferredError ||
    error instanceof ProviderBudgetUnavailableError
  )
    return true;
  if (!(error instanceof Error)) return false;
  if ("code" in error && error.code === "google_calendar_paused") return true;
  return (
    "actionContractError" in error &&
    error.actionContractError === true &&
    "errorCode" in error &&
    (error.errorCode === "google_calendar_paused" ||
      error.errorCode === "google_calendar_rate_limited")
  );
}

async function mirrorConfirmedEventWrite(input: {
  ownerEmail: string;
  connectionId: string;
  method: string;
  path: string;
  destination: unknown;
  calendarId: string;
  written: unknown;
}) {
  const shape = /^\/calendars\/[^/]+\/events(?:\/([^/]+)(\/move)?)?$/.exec(
    input.path,
  );
  if (!shape || !isRecord(input.written)) return;
  if (input.method === "POST" && shape[1] && !shape[2]) return;
  const eventId = shape[1];
  const moved = shape[2] !== undefined && eventId !== undefined;
  const target =
    moved && typeof input.destination === "string"
      ? input.destination
      : input.calendarId;
  try {
    if (moved)
      await dropSyncMirrorEvents({
        ownerEmail: input.ownerEmail,
        connectionId: input.connectionId,
        calendarId: input.calendarId,
        eventIds: [decodeURIComponent(eventId)],
      });
    await upsertSyncMirrorEvent({
      ownerEmail: input.ownerEmail,
      connectionId: input.connectionId,
      calendarId: target,
      event: input.written,
    });
  } catch (error) {
    console.error(
      "[calendar-2] written event not applied to the stored mirror; a paused read may serve the old event",
      error instanceof Error ? error.message : String(error),
    );
  }
}

async function requestJson(options: {
  connection: WorkspaceConnectionRecord;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  label: string;
  actionFailure?: boolean;
  eventWrite?: boolean;
  maxBytes?: number;
  allowNotFound?: boolean;
  /** A 409 from the provider is returned as null, so a client-supplied id that already exists is an answer rather than a failure. */
  allowConflict?: boolean;
  /** Attribution tag; defaults to the call's own label so an unlabelled site is still attributable. */
  action?: string;
  /** A POST under a calendar's events path that changes no event (events.watch): no write stamp, no read drop. */
  notAnEventWrite?: boolean;
  skipSyncMirror?: boolean;
}): Promise<unknown> {
  // requestJson is the third Google boundary and the only one that had no counter. The other two
  // (collection reads and the event batch) are counted, which is why a 10-minute attribution read saw
  // only list-events-batch and list-calendars while Google reported ~120 Events.List/min.
  const callSample = {
    action: options.action ?? `request-json:${options.label}`,
    owner: options.connection.id,
    rangeKey: [options.query?.timeMin, options.query?.timeMax]
      .filter(Boolean)
      .join(".."),
  };
  let result: unknown;
  try {
    result = await providerRuntime.executeRequest({
      provider: GOOGLE_CALENDAR_PROVIDER,
      method: options.method ?? "GET",
      path: options.path,
      ...(options.query === undefined ? {} : { query: options.query }),
      ...(options.headers === undefined ? {} : { headers: options.headers }),
      body: options.body,
      connectionId: options.connection.id,
      accountId: options.connection.accountId,
      maxBytes: options.maxBytes ?? 2 * 1024 * 1024,
    });
    recordCalendarCall(callSample, "ok");
  } catch (error) {
    if (isAgentConnectionRequiredError(error)) throw error;
    if (isCalendarAdmissionError(error)) throw error;
    const providerStatus = providerHttpStatus(error);
    recordCalendarCall(
      callSample,
      providerStatus === 429 ||
        (providerStatus === 403 && isProviderRateLimitError(error))
        ? "rate-limited"
        : providerStatus === 403 || providerStatus === 401
          ? "forbidden"
          : providerStatus === 404 || providerStatus === 410
            ? "not-found"
            : "error",
    );
    if (
      options.allowNotFound &&
      (providerStatus === 404 || providerStatus === 410)
    )
      return null;
    if (options.allowConflict && providerStatus === 409) return null;
    if (providerStatus === 412 && options.headers?.["If-Match"]) {
      fail(
        "The event changed while you were editing it. Refresh and try again.",
        { errorCode: "google_calendar_event_conflict", statusCode: 409 },
      );
    }
    if (
      (options.label === "event search" && providerStatus === 429) ||
      (providerStatus === 403 && isProviderRateLimitError(error))
    ) {
      fail(
        `Google Calendar ${options.label} was rate limited. Retry shortly.`,
        {
          errorCode: "google_calendar_provider_failed",
          statusCode: 429,
          details: rateLimitDetails(error),
        },
      );
    }
    if (providerStatus === 401 || providerStatus === 403) {
      throwProviderAuthorizationFailure(providerStatus, options.label);
    }
    if (options.actionFailure) {
      const hint = safeProviderFailureHint(error);
      if (
        options.eventWrite &&
        hint !== "provider rate limit" &&
        isUncertainEventWriteStatus(providerStatus)
      ) {
        unverifiedEventWrite("request_outcome_unknown");
      }
      if (hint) {
        fail(
          `Google Calendar ${options.label} failed (${hint}). Check the connection and calendar permissions, then retry.`,
          {
            errorCode: "google_calendar_provider_failed",
            statusCode:
              hint === "HTTP 429" || hint === "provider rate limit" ? 429 : 502,
            ...(providerStatus === 429
              ? { details: rateLimitDetails(error) }
              : {}),
          },
        );
      }
      throw error;
    }
    if (
      error instanceof Error &&
      error.message.startsWith("Google Calendar ")
    ) {
      throw error;
    }
    throw new Error(
      `Google Calendar ${options.label} failed. Check the connection and calendar permissions, then retry.`,
    );
  }

  const response =
    isRecord(result) && isRecord(result.response) ? result.response : null;
  if (!response) {
    if (options.eventWrite) unverifiedEventWrite("response_status_unreadable");
    throw new Error(
      `Google Calendar ${options.label} failed. Check the connection and calendar permissions, then retry.`,
    );
  }
  if (response.ok === false) {
    if (
      options.allowNotFound &&
      (response.status === 404 || response.status === 410)
    )
      return null;
    if (response.status === 412 && options.headers?.["If-Match"]) {
      fail(
        "The event changed while you were editing it. Refresh and try again.",
        { errorCode: "google_calendar_event_conflict", statusCode: 409 },
      );
    }
    if (
      (options.label === "event search" && response.status === 429) ||
      (response.status === 403 &&
        (isProviderRateLimitError(response.json) ||
          calendarResponseLimit(
            typeof response.text === "string"
              ? response.text
              : JSON.stringify(response.json ?? {}),
          )))
    ) {
      fail(
        `Google Calendar ${options.label} was rate limited. Retry shortly.`,
        {
          errorCode: "google_calendar_provider_failed",
          statusCode: 429,
          details: rateLimitDetails(response),
        },
      );
    }
    if (response.status === 401 || response.status === 403) {
      throwProviderAuthorizationFailure(response.status, options.label);
    }
    if (options.eventWrite && isUncertainEventWriteStatus(response.status)) {
      unverifiedEventWrite("provider_outcome_unknown");
    }
    const status =
      typeof response.status === "number" ? ` (HTTP ${response.status})` : "";
    const message = `Google Calendar ${options.label} failed${status}. Check the connection and calendar permissions, then retry.`;
    if (options.actionFailure) {
      fail(message, {
        errorCode: "google_calendar_provider_failed",
        statusCode: response.status === 429 ? 429 : 502,
        details:
          response.status === 429
            ? rateLimitDetails(response)
            : providerFailureDetails(response),
      });
    }
    throw new Error(message);
  }
  if (response.ok !== true) {
    if (options.eventWrite) unverifiedEventWrite("response_status_unreadable");
    throw new Error(
      `Google Calendar ${options.label} failed. Check the connection and calendar permissions, then retry.`,
    );
  }
  if (response.truncated === true) {
    if (options.eventWrite) unverifiedEventWrite("response_truncated");
    const message =
      `Google Calendar ${options.label} returned an incomplete response. ` +
      "Narrow the date range and retry.";
    if (options.actionFailure) {
      fail(message, {
        errorCode: "google_calendar_provider_response_incomplete",
        statusCode: 502,
      });
    }
    throw new Error(message);
  }
  if (options.method && options.method !== "GET" && !options.notAnEventWrite) {
    const calendar = /^\/calendars\/([^/]+)\/events(?:\/|$)/.exec(options.path);
    const calendarId = calendar?.[1];
    const sourceCalendarId = calendarId ? decodeURIComponent(calendarId) : null;
    const moveDestination =
      /^\/calendars\/[^/]+\/events\/[^/]+\/move$/.test(options.path) &&
      typeof options.query?.destination === "string" &&
      options.query.destination
        ? options.query.destination
        : null;
    const affectedCalendars = sourceCalendarId
      ? moveDestination && moveDestination !== sourceCalendarId
        ? [sourceCalendarId, moveDestination]
        : [sourceCalendarId]
      : [];
    if (options.connection.accountId) {
      for (const affected of affectedCalendars) {
        invalidateSharedEventReads(
          makeGoogleCalendarId({
            connectionId: options.connection.id,
            accountId: options.connection.accountId,
            calendarId: affected,
          }),
        );
      }
    }
    const writer = getCredentialContext()?.userEmail;
    if (sourceCalendarId && writer && !options.skipSyncMirror)
      await mirrorConfirmedEventWrite({
        ownerEmail: writer,
        connectionId: options.connection.id,
        method: options.method,
        path: options.path,
        destination: options.query?.destination,
        calendarId: sourceCalendarId,
        written: response.json,
      });
    if (options.connection.accountId && writer) {
      for (const affected of affectedCalendars) {
        try {
          await recordCalendarEventWrite(
            writer,
            makeGoogleCalendarId({
              connectionId: options.connection.id,
              accountId: options.connection.accountId,
              calendarId: affected,
            }),
          );
        } catch (error) {
          // The provider write already landed; failing it here would invite a duplicate retry.
          console.error(
            "[calendar-2] event write stamp not recorded; other instances may serve a cached read until it expires",
            error instanceof Error ? error.message : String(error),
          );
        }
      }
    }
  }
  return response.json;
}

/**
 * Reads the throttle signal out of one collection response: the status and, when
 * the provider sent one, its Retry-After. Anything else is not a throttle.
 */
function collectionThrottle(
  result: unknown,
): { retryAfterMs: number | undefined; retryable: boolean } | null {
  if (!isRecord(result)) return null;
  const status = result.lastStatus;
  if (status !== 429 && status !== 403) return null;
  const limit =
    status === 403 && calendarResponseLimit(JSON.stringify(result.json ?? ""));
  if (status === 403 && !limit) return null;
  return {
    retryAfterMs: responseRetryAfter(result),
    retryable: limit !== "quota",
  };
}

function responseRetryAfter(result: Record<string, unknown>) {
  const value = isRecord(result.quota) ? result.quota.retryAfterMs : undefined;
  if (typeof value === "number" && Number.isSafeInteger(Math.ceil(value)))
    return Math.max(0, value);
  if (!isRecord(result.headers)) return undefined;
  const header = Object.entries(result.headers).find(
    ([name]) => name.toLowerCase() === "retry-after",
  );
  return parseCalendarRetryAfter(header?.[1]);
}

function collectionErrorRetryAfter(error: unknown) {
  if (!isRecord(error)) return undefined;
  return (
    responseRetryAfter(error) ??
    parseCalendarRetryAfter(
      typeof error.message === "string"
        ? error.message.match(/"retryAt"\s*:\s*"([^"]+)"/)?.[1]
        : undefined,
    )
  );
}

function hasInvalidCalendarPageToken(text: string): boolean {
  return /invalidPageToken|\b(?:invalid|expired) page token\b|\bpage token (?:is )?(?:invalid|expired)\b/i.test(
    text,
  );
}

async function parkCalendarAccount(
  connectionId: string,
  retryAfterMs?: number,
): Promise<number> {
  noteCalendarThrottle(
    connectionId,
    calendarRetryDelay(
      Math.max(retryAfterMs ?? 0, CALENDAR_THROTTLE_COOLDOWN_MS),
      0,
      250,
    ),
  );
  return persistCalendarThrottle(connectionId);
}

async function requestCollection(options: {
  connection: WorkspaceConnectionRecord;
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  itemsPath: string;
  capturePages?: boolean;
  label: string;
  maxPages?: number;
  allowTruncatedPagination?: boolean;
  assertCurrent?: () => void;
  /** The action this read belongs to, so the call counters can name the caller rather than guess. */
  action?: string;
}): Promise<{
  items: unknown[];
  truncated: boolean;
  nextSyncToken?: string;
  nextPageToken?: string;
}> {
  const sample = {
    action: options.action ?? "collection",
    owner: options.connection.id,
    rangeKey: [
      options.query?.timeMin,
      options.query?.timeMax,
      options.query?.pageToken ? "page" : "",
    ]
      .filter(Boolean)
      .join(".."),
  };
  const record = (outcome: CalendarCallOutcome) =>
    recordCalendarCall(sample, outcome);
  try {
    // A throttle is waited out here instead of being reported as a permission loss: while 403s
    // climbed on row 572's read, one throttled calendar failed the whole visible load.
    const readOnce = () =>
      providerRuntime.executeRequest({
        provider: GOOGLE_CALENDAR_PROVIDER,
        method: "GET",
        path: options.path,
        query: options.query,
        connectionId: options.connection.id,
        accountId: options.connection.accountId,
        maxBytes: 2 * 1024 * 1024,
        fetchAllPages: {
          cursorPath: "nextPageToken",
          cursorParam: "pageToken",
          ...(options.capturePages ? {} : { itemsPath: options.itemsPath }),
          maxPages: options.maxPages ?? 20,
        },
      });
    let result: unknown;
    for (let attempt = 0; ; attempt += 1) {
      const parked = await calendarThrottleRemainingDurable(
        options.connection.id,
      );
      if (parked > 0) {
        record("rate-limited");
        fail(
          `Google Calendar ${options.label} is rate limited. Retry in ${Math.ceil(parked / 1000)}s.`,
          {
            errorCode: "google_calendar_rate_limited",
            statusCode: 429,
            details: {
              retryAfterMs: parked,
              ...(attempt === 0 &&
              hasConfirmedCalendarThrottle(options.connection.id)
                ? { rateLimitSource: "calendar-cooldown" }
                : {}),
            },
          },
        );
      }
      options.assertCurrent?.();
      result = await readOnce();
      const throttle = collectionThrottle(result);
      if (!throttle) break;
      const delay = calendarRetryDelay(throttle.retryAfterMs, attempt, 250);
      if (
        !throttle.retryable ||
        attempt >= 2 ||
        delay > CALENDAR_THROTTLE_RETRY_MAX_MS ||
        (isRecord(result) && isGovernorExhausted(result))
      ) {
        await parkCalendarAccount(options.connection.id, throttle.retryAfterMs);
        break;
      }
      const remaining = await paceCalendarThrottle(
        options.connection.id,
        delay,
      );
      if (remaining > CALENDAR_THROTTLE_RETRY_MAX_MS) break;
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
    if (!isRecord(result)) {
      throw new Error(
        `Google Calendar ${options.label} returned an unreadable response.`,
      );
    }
    if (
      typeof result.lastStatus !== "number" ||
      !Number.isInteger(result.lastStatus) ||
      result.lastStatus < 100 ||
      result.lastStatus > 599
    ) {
      throw new Error(
        `Google Calendar ${options.label} returned an unreadable response.`,
      );
    }
    if (result.lastStatus === 403) {
      // A 403 is a throttle or a permission loss, and both are worth counting separately: the
      // attribution read needs to see the difference between them.
      const throttled = calendarResponseLimit(
        JSON.stringify(result.json ?? ""),
      );
      record(throttled ? "rate-limited" : "forbidden");
      if (throttled) {
        // A throttled read is not a permission loss. Saying so would fail the visible calendar load
        // for a reason the user cannot fix by reconnecting.
        fail(
          `Google Calendar ${options.label} was rate limited. Retry in a few seconds.`,
          {
            errorCode: "google_calendar_rate_limited",
            statusCode: 429,
            details: {
              retryAfterMs: await calendarThrottleRemainingDurable(
                options.connection.id,
              ),
            },
          },
        );
      }
      throwProviderAuthorizationFailure(result.lastStatus, options.label);
    }
    if (result.lastStatus === 401) {
      record("forbidden");
      throwProviderAuthorizationFailure(result.lastStatus, options.label);
    }
    if (result.lastStatus < 200 || result.lastStatus >= 300) {
      record(result.lastStatus === 429 ? "rate-limited" : "error");
      throw Object.assign(
        new Error(
          `Google Calendar ${options.label} failed (HTTP ${result.lastStatus}). Check the connection and calendar permissions, then retry.`,
        ),
        {
          status: result.lastStatus,
          quota: result.quota,
          headers: result.headers,
          invalidSyncToken:
            result.lastStatus === 400 &&
            hasInvalidCalendarSyncToken(JSON.stringify(result.json ?? "")),
          invalidPageToken:
            result.lastStatus === 400 &&
            hasInvalidCalendarPageToken(JSON.stringify(result.json ?? "")),
        },
      );
    }
    if (
      typeof result.truncated !== "boolean" ||
      !Array.isArray(result.items) ||
      typeof result.pagesRead !== "number" ||
      !Number.isSafeInteger(result.pagesRead) ||
      result.pagesRead < 1 ||
      typeof result.totalItems !== "number" ||
      !Number.isSafeInteger(result.totalItems) ||
      result.totalItems !== result.items.length ||
      (result.nextCursor !== null && typeof result.nextCursor !== "string")
    ) {
      throw new Error(
        `Google Calendar ${options.label} returned an unreadable response.`,
      );
    }
    if (
      result.truncated !== (result.nextCursor !== null) ||
      (result.truncated && !options.allowTruncatedPagination)
    ) {
      fail(
        `Google Calendar ${options.label} returned an incomplete response. Narrow the date range and retry.`,
        {
          errorCode: "google_calendar_provider_response_incomplete",
          statusCode: 502,
        },
      );
    }
    if (options.capturePages) {
      const pages = result.items;
      if (
        pages.length !== result.pagesRead ||
        pages.some(
          (page, index) =>
            !isRecord(page) ||
            (page.items !== undefined &&
              (!Array.isArray(page.items) ||
                !page.items.every(
                  (item: unknown) =>
                    isRecord(item) && typeof item.id === "string" && !!item.id,
                ))) ||
            (page.nextPageToken !== undefined &&
              (typeof page.nextPageToken !== "string" ||
                !page.nextPageToken)) ||
            (page.nextSyncToken !== undefined &&
              (typeof page.nextSyncToken !== "string" ||
                !page.nextSyncToken)) ||
            (index < pages.length - 1 &&
              (page.nextPageToken === undefined ||
                page.nextSyncToken !== undefined)) ||
            (index === pages.length - 1 &&
              (page.nextPageToken ?? null) !== result.nextCursor),
        )
      ) {
        throw new Error(
          `Google Calendar ${options.label} returned an unreadable response.`,
        );
      }
      const lastPage = pages[pages.length - 1];
      const items = pages.flatMap(
        (page) => (page as { items?: unknown[] }).items ?? [],
      );
      record(items.length === 0 ? "empty" : "ok");
      return {
        items,
        truncated: result.truncated,
        ...(typeof result.nextCursor === "string"
          ? { nextPageToken: result.nextCursor }
          : {}),
        ...(isRecord(lastPage) && typeof lastPage.nextSyncToken === "string"
          ? { nextSyncToken: lastPage.nextSyncToken }
          : {}),
      };
    }
    record(result.items.length === 0 ? "empty" : "ok");
    return { items: result.items, truncated: result.truncated };
  } catch (error) {
    if (isAgentConnectionRequiredError(error)) throw error;
    if (isCalendarAdmissionError(error)) throw error;
    if (
      isRecord(error) &&
      (error.errorCode === "google_calendar_read_retryable" ||
        error.errorCode === "google_calendar_provider_response_incomplete")
    )
      throw error;
    const providerStatus = providerHttpStatus(error);
    if (providerStatus === 403 && isProviderMissingScopes(error)) {
      fail(
        "Calendar account requires additional permissions. Reconnect account.",
        { errorCode: "MISSING_SCOPES", statusCode: 403 },
      );
    }
    if (
      providerStatus === 429 ||
      (providerStatus === 403 && isProviderRateLimitError(error))
    ) {
      const requested = collectionErrorRetryAfter(error);
      const parked = await calendarThrottleRemainingDurable(
        options.connection.id,
      );
      const retryAfterMs =
        parked > 0 && parked >= (requested ?? 0)
          ? parked
          : await parkCalendarAccount(options.connection.id, requested);
      fail(
        `Google Calendar ${options.label} was rate limited. Retry shortly.`,
        {
          errorCode: "google_calendar_provider_failed",
          statusCode: 429,
          details: {
            ...rateLimitDetails(error),
            retryAfterMs,
          },
        },
      );
    }
    if (providerStatus === 401 || providerStatus === 403) {
      throwProviderAuthorizationFailure(providerStatus, options.label);
    }
    if (
      providerStatus !== undefined &&
      providerStatus >= 500 &&
      providerStatus <= 599
    ) {
      fail(
        `Calendar provider ${options.label} is temporarily unavailable. Retry shortly.`,
        {
          errorCode: "google_calendar_read_retryable",
          statusCode: 502,
          details: { retryable: true, retryAfterMs: 1000 },
        },
      );
    }
    if (providerStatus === 400 || providerStatus === 410) {
      // Google's answer to an expired sync token. The status has to survive this wrapper: it is the
      // one failure an incremental read recovers from, by listing the window in full once.
      throw Object.assign(
        new Error(
          `Google Calendar ${options.label} failed (HTTP ${providerStatus}). Check the connection and calendar permissions, then retry.`,
        ),
        {
          status: providerStatus,
          invalidSyncToken:
            providerStatus === 400 &&
            isRecord(error) &&
            (error.invalidSyncToken === true ||
              hasInvalidCalendarSyncToken(String(error.message ?? ""))),
          invalidPageToken:
            providerStatus === 400 &&
            isRecord(error) &&
            (error.invalidPageToken === true ||
              hasInvalidCalendarPageToken(String(error.message ?? ""))),
        },
      );
    }
    if (
      error instanceof Error &&
      error.message.startsWith("Google Calendar ")
    ) {
      throw error;
    }
    const hint = safeProviderFailureHint(error);
    throw new Error(
      `Google Calendar ${options.label} failed${hint ? ` (${hint})` : ""}. Check the connection and calendar permissions, then retry.`,
    );
  }
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Google Calendar returned an unreadable ${field}.`);
  }
  return value;
}

function stringOrEmpty(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function calendarAccessRole(
  value: unknown,
): GoogleCalendarRecord["accessRole"] {
  if (
    value === "owner" ||
    value === "writer" ||
    value === "reader" ||
    value === "freeBusyReader"
  ) {
    return value;
  }
  throw new Error(
    "Google Calendar returned an unreadable calendar permission.",
  );
}

function readOnlyForRole(role: GoogleCalendarRecord["accessRole"]): boolean {
  return role === "reader" || role === "freeBusyReader";
}

export function mapGoogleColor(
  calendarId: string,
  backgroundColor?: string,
  colorId?: string,
): GoogleCalendarColor {
  const hex = backgroundColor?.match(/^#?([0-9a-f]{6})$/i)?.[1];
  if (!hex) {
    let hash = 0;
    for (let index = 0; index < calendarId.length; index += 1) {
      hash = (Math.imul(hash, 31) + calendarId.charCodeAt(index)) | 0;
    }
    const colors = Object.keys(CALENDAR_COLOR_HEX) as GoogleCalendarColor[];
    return colors[Math.abs(hash) % colors.length]!;
  }
  const normalizedHex = `#${hex.toLowerCase()}`;
  const paletteColors = Object.keys(
    CALENDAR_COLOR_HEX,
  ) as GoogleCalendarColor[];
  const exact = paletteColors.find(
    (color) => CALENDAR_COLOR_HEX[color].toLowerCase() === normalizedHex,
  );
  if (exact) return exact;
  // The write side lands each palette colour on its assigned provider entry, so
  // that entry must read back as the same colour or a recolour reverts on reload.
  for (const [color, background] of STANDARD_PROVIDER_ASSIGNMENT) {
    if (background === normalizedHex) return color;
  }
  // A provider background that is not a palette hex resolves to the palette family whose hue
  // matches it. The family is built from the hex itself, so its hue decides which family it reads
  // as (peacock #9fe1e7 reads as blue, #ff7537 as orange). A greyscale hex has no hue and keeps the
  // calendar's own Google colour id.
  const hueOf = (value: string): number | null => {
    const [r, g, b] = [0, 2, 4].map(
      (index) =>
        Number.parseInt(value.replace("#", "").slice(index, index + 2), 16) /
        255,
    ) as [number, number, number];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    if (delta === 0) return null;
    let hue =
      max === r
        ? (g - b) / delta
        : max === g
          ? (b - r) / delta + 2
          : (r - g) / delta + 4;
    hue *= 60;
    return hue < 0 ? hue + 360 : hue;
  };
  const targetHue = hueOf(normalizedHex);
  if (targetHue !== null) {
    const hueDistance = (candidate: string) => {
      const candidateHue = hueOf(candidate);
      if (candidateHue === null) return 360;
      const difference = Math.abs(candidateHue - targetHue);
      return Math.min(difference, 360 - difference);
    };
    const nearest = paletteColors
      .slice()
      .sort(
        (left, right) =>
          hueDistance(CALENDAR_COLOR_HEX[left]) -
          hueDistance(CALENDAR_COLOR_HEX[right]),
      )[0];
    if (nearest) return nearest;
  }
  if (colorId !== undefined) {
    const eventColor = googleEventColorForId(colorId);
    if (eventColor) return eventColor.displayToken;
  }
  return "gray";
}

function mapCalendar(
  value: unknown,
  connection: WorkspaceConnectionRecord,
): { record: GoogleCalendarRecord; source: CalendarSource } {
  if (!isRecord(value)) {
    throw new Error("Google Calendar returned an unreadable calendar.");
  }
  const id = requiredString(value.id, "calendar id");
  // Google's primary calendar id is the account's address; surface it so a caller can match the account
  // without decoding our composite id (the team-QA guard reads id, name and email).
  const calendarAccountAddress = primaryAccountAddress({
    providerCalendarId: id,
    accountId: connection.accountId ?? "",
  });
  const role = calendarAccessRole(value.accessRole);
  const defaultReminders = Array.isArray(value.defaultReminders)
    ? value.defaultReminders.flatMap((reminder): CalendarEventReminder[] => {
        if (
          !isRecord(reminder) ||
          (reminder.method !== "popup" && reminder.method !== "email") ||
          typeof reminder.minutes !== "number" ||
          !Number.isInteger(reminder.minutes) ||
          reminder.minutes < 0 ||
          reminder.minutes > 40_320
        ) {
          return [];
        }
        return [{ method: reminder.method, minutes: reminder.minutes }];
      })
    : undefined;
  const record: GoogleCalendarRecord = {
    id,
    summary:
      stringOrEmpty(value.summaryOverride) ||
      stringOrEmpty(value.summary) ||
      id,
    backgroundColor:
      typeof value.backgroundColor === "string"
        ? value.backgroundColor
        : undefined,
    colorId: typeof value.colorId === "string" ? value.colorId : undefined,
    hidden: value.hidden === true,
    timeZone: typeof value.timeZone === "string" ? value.timeZone : undefined,
    ...(typeof value.primary === "boolean" ? { primary: value.primary } : {}),
    ...(defaultReminders !== undefined ? { defaultReminders } : {}),
    accessRole: role,
  };
  const color = mapGoogleColor(
    record.id,
    record.backgroundColor,
    record.colorId,
  );
  return {
    record,
    source: {
      id: makeGoogleCalendarId({
        connectionId: connection.id,
        accountId: requiredString(connection.accountId, "account id"),
        calendarId: id,
      }),
      name: record.summary,
      color,
      providerCalendarColor: /^#[0-9a-f]{6}$/i.test(
        record.backgroundColor ?? "",
      )
        ? record.backgroundColor
        : CALENDAR_COLOR_HEX[color],
      visible: !record.hidden,
      provider: "google_calendar",
      connectionId: connection.id,
      accountLabel: connection.accountLabel ?? connection.accountId,
      connectionStatus: "connected",
      // (see calendarAccountAddress below)
      providerCalendarId: id,
      // Google's primary calendar id is the account's address; expose it so a caller can match the account
      // without decoding our composite id (the team-QA guard reads id, name and email).
      ...(calendarAccountAddress ? { email: calendarAccountAddress } : {}),
      ...(record.backgroundColor
        ? { providerBackgroundColor: record.backgroundColor }
        : {}),
      accessRole: role,
      readOnly: readOnlyForRole(role),
      ...(record.timeZone ? { timeZone: record.timeZone } : {}),
      ...(record.primary !== undefined ? { primary: record.primary } : {}),
      ...(record.hidden ? { hidden: true } : {}),
      ...(record.defaultReminders !== undefined
        ? { defaultReminders: record.defaultReminders }
        : {}),
    },
  };
}

function googleDateValue(
  value: unknown,
  field: string,
): {
  value: string;
  allDay: boolean;
  date?: string;
  timeZone?: string;
} {
  if (!isRecord(value)) {
    throw new Error(`Google Calendar returned an unreadable event ${field}.`);
  }
  if (value.timeZone !== undefined) {
    if (typeof value.timeZone !== "string" || !value.timeZone) {
      throw new Error(
        `Google Calendar returned an invalid event ${field} time zone.`,
      );
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value.timeZone });
    } catch (error) {
      if (error instanceof RangeError) {
        throw new Error(
          `Google Calendar returned an invalid event ${field} time zone.`,
        );
      }
      throw error;
    }
  }
  if (typeof value.date === "string") {
    const date = dateOnly(value.date, `${field} date`);
    return {
      value: `${date}T00:00:00.000Z`,
      allDay: true,
      date,
    };
  }
  if (typeof value.dateTime === "string") {
    const timeZone =
      typeof value.timeZone === "string" && value.timeZone
        ? value.timeZone
        : undefined;
    const parsed = parseGoogleDateTime(value.dateTime, timeZone);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Google Calendar returned an invalid event ${field}.`);
    }
    return {
      value: parsed.toISOString(),
      allDay: false,
      ...(timeZone ? { timeZone } : {}),
    };
  }
  throw new Error(`Google Calendar returned an unreadable event ${field}.`);
}

function mapAttendees(
  value: unknown,
  attendeesOmitted: boolean,
): CalendarEvent["attendees"] {
  if (value === undefined) return attendeesOmitted ? undefined : [];
  if (!Array.isArray(value)) {
    throw new Error("Google Calendar returned an unreadable event guest list.");
  }
  return value.map((entry) => {
    if (!isRecord(entry)) {
      throw new Error("Google Calendar returned an unreadable event attendee.");
    }
    const email = requiredString(entry.email, "attendee email");
    const responseStatus =
      entry.responseStatus === "accepted" ||
      entry.responseStatus === "declined" ||
      entry.responseStatus === "tentative" ||
      entry.responseStatus === "needsAction"
        ? entry.responseStatus
        : undefined;
    return {
      email,
      ...(typeof entry.displayName === "string"
        ? { displayName: entry.displayName }
        : {}),
      ...(typeof entry.comment === "string" ? { comment: entry.comment } : {}),
      ...(responseStatus ? { responseStatus } : {}),
      ...(typeof entry.organizer === "boolean"
        ? { organizer: entry.organizer }
        : {}),
      ...(typeof entry.self === "boolean" ? { self: entry.self } : {}),
      ...(typeof entry.resource === "boolean"
        ? { resource: entry.resource }
        : {}),
      ...(typeof entry.optional === "boolean"
        ? { optional: entry.optional }
        : {}),
    };
  });
}

function mapEventReminderSettings(
  value: unknown,
): Pick<CalendarEvent, "remindersUseDefault" | "reminders"> {
  if (value === undefined) return {};
  // Without this flag, a present reminder object cannot establish whether
  // calendar defaults still apply. Do not interpret an unknown value as off.
  if (!isRecord(value) || typeof value.useDefault !== "boolean") {
    throw new Error("Google Calendar returned unreadable event reminders.");
  }
  const overrides = value.overrides;
  if (overrides !== undefined && !Array.isArray(overrides)) {
    throw new Error("Google Calendar returned unreadable event reminders.");
  }
  const reminders: CalendarEventReminder[] = (overrides ?? []).map((entry) => {
    if (
      !isRecord(entry) ||
      (entry.method !== "popup" && entry.method !== "email") ||
      typeof entry.minutes !== "number" ||
      !Number.isInteger(entry.minutes) ||
      entry.minutes < 0 ||
      entry.minutes > 40320
    ) {
      throw new Error("Google Calendar returned an unreadable event reminder.");
    }
    return { method: entry.method, minutes: entry.minutes };
  });
  return {
    remindersUseDefault: value.useDefault,
    ...(!value.useDefault || reminders.length ? { reminders } : {}),
  };
}

function mapAttachments(value: unknown): {
  attachments: CalendarEvent["attachments"];
  unreadable: number;
} {
  if (value === undefined) return { attachments: undefined, unreadable: 0 };
  if (!Array.isArray(value)) return { attachments: [], unreadable: 1 };
  const attachments: NonNullable<CalendarEvent["attachments"]> = [];
  let unreadable = 0;
  for (const entry of value) {
    try {
      if (!isRecord(entry)) throw new Error("Unreadable attachment");
      const url = new URL(requiredString(entry.fileUrl, "attachment URL"));
      if (url.protocol !== "https:" && url.protocol !== "http:")
        throw new Error("Unsupported attachment URL");
      attachments.push({
        url: url.href,
        title:
          typeof entry.title === "string" && entry.title.trim()
            ? entry.title.trim()
            : url.hostname,
      });
    } catch {
      unreadable++;
    }
  }
  return { attachments, unreadable };
}

function mapGoogleEvent(
  value: unknown,
  source: CalendarSource,
  connection: WorkspaceConnectionRecord,
): CalendarEvent {
  const mapped = mapGoogleEventWithIssues(value, source, connection);
  if (mapped.unreadableAttachments)
    throw new Error("Google Calendar returned unreadable event attachments.");
  return mapped.event;
}

function mapWrittenGoogleEvent(
  value: unknown,
  source: CalendarSource,
  connection: WorkspaceConnectionRecord,
  verifyColorReset = false,
): CalendarEvent {
  if (verifyColorReset && isRecord(value) && value.colorId != null) {
    return unverifiedEventWrite("event_color_reset");
  }
  let mapped: ReturnType<typeof mapGoogleEventWithIssues>;
  try {
    mapped = mapGoogleEventWithIssues(value, source, connection);
  } catch {
    return unverifiedEventWrite("event_mapping");
  }
  if (mapped.unreadableConferenceLinks) {
    return unverifiedEventWrite("conference_details");
  }
  if (mapped.unreadableAttachments) return unverifiedEventWrite("attachments");
  return mapped.event;
}

function mapGoogleEventWithIssues(
  value: unknown,
  source: CalendarSource,
  connection: WorkspaceConnectionRecord,
): {
  event: CalendarEvent;
  unreadableConferenceLinks: number;
  unreadableAttachments: number;
} {
  if (!isRecord(value)) {
    throw new Error("Google Calendar returned an unreadable event.");
  }
  const event = value as unknown as GoogleCalendarEventRecord;
  const id = requiredString(event.id, "event id");
  const start = googleDateValue(event.start, "start");
  const end = googleDateValue(event.end, "end");
  const startMs = Date.parse(start.value);
  const endMs = Date.parse(end.value);
  const endTimeUnspecified =
    event.endTimeUnspecified === true ||
    (!start.allDay && !end.allDay && endMs === startMs);
  if (
    start.allDay !== end.allDay ||
    (start.allDay ? endMs < startMs : !endTimeUnspecified && endMs <= startMs)
  ) {
    throw new Error("Google Calendar returned invalid event dates.");
  }
  const role = source.accessRole ?? "reader";
  const readOnly = source.readOnly ?? true;
  const responseStatus = Array.isArray(event.attendees)
    ? event.attendees.find(
        (attendee) => isRecord(attendee) && attendee.self === true,
      )
    : undefined;
  if (
    value.attendeesOmitted !== undefined &&
    typeof value.attendeesOmitted !== "boolean"
  ) {
    throw new Error("Google Calendar returned an unreadable event guest list.");
  }
  const attendeesOmitted = value.attendeesOmitted === true;
  const attendees = mapAttendees(event.attendees, attendeesOmitted);
  const reminderSettings = mapEventReminderSettings(event.reminders);
  const idRef = {
    connectionId: connection.id,
    accountId: requiredString(connection.accountId, "account id"),
    calendarId: source.providerCalendarId ?? "",
    eventId: id,
  };
  if (!idRef.calendarId) {
    throw new Error("Google Calendar returned an unreadable calendar id.");
  }
  let unreadableConferenceLinks = 0;
  const attachmentResult = mapAttachments(event.attachments);
  let originalStartAt: string | undefined;
  if (typeof event.originalStartTime?.dateTime === "string") {
    originalStartAt = parseGoogleDateTime(
      event.originalStartTime.dateTime,
      event.originalStartTime.timeZone ??
        event.start?.timeZone ??
        source.timeZone,
    ).toISOString();
  } else if (typeof event.originalStartTime?.date === "string") {
    originalStartAt = `${dateOnly(
      event.originalStartTime.date,
      "original start date",
    )}T00:00:00.000Z`;
  }
  const mappedEvent: CalendarEvent = {
    id: makeGoogleEventId(idRef),
    providerEventId: id,
    calendarId: source.id,
    title:
      stringOrEmpty(event.summary) ||
      (role === "freeBusyReader" ? "Busy" : "(No title)"),
    ...(!stringOrEmpty(event.summary) && role !== "freeBusyReader"
      ? { titleMissing: true }
      : {}),
    startAt: start.value,
    endAt: end.value,
    allDay: start.allDay,
    ...(endTimeUnspecified ? { endTimeUnspecified: true } : {}),
    ...(start.date ? { startDate: start.date } : {}),
    ...(end.date ? { endDate: end.date } : {}),
    ...(start.timeZone ? { startTimeZone: start.timeZone } : {}),
    ...(end.timeZone ? { endTimeZone: end.timeZone } : {}),
    location: stringOrEmpty(event.location),
    description: stringOrEmpty(event.description),
    calendarName: source.name,
    calendarColor: source.color,
    ...(source.providerCalendarColor
      ? { providerCalendarColor: source.providerCalendarColor }
      : {}),
    calendarVisible: source.visible,
    provider: "google_calendar",
    connectionId: connection.id,
    accountLabel: connection.accountLabel ?? connection.accountId,
    connectionStatus: "connected",
    accessRole: role,
    readOnly,
    ...(typeof event.htmlLink === "string" ? { htmlLink: event.htmlLink } : {}),
    ...(typeof event.organizer?.self === "boolean"
      ? { organizerSelf: event.organizer.self }
      : {}),
    organizerPresent: isRecord(event.organizer),
    ...(typeof event.organizer?.email === "string" && event.organizer.email
      ? { organizerEmail: event.organizer.email }
      : {}),
    ...(typeof event.organizer?.displayName === "string" &&
    event.organizer.displayName
      ? { organizerDisplayName: event.organizer.displayName }
      : {}),
    ...(event.creator &&
    event.creator.self !== true &&
    event.creator.email !== event.organizer?.email &&
    (event.creator.displayName || event.creator.email)
      ? { createdBy: event.creator.displayName || event.creator.email }
      : {}),
    ...(typeof event.iCalUID === "string"
      ? { calendarEventUid: event.iCalUID }
      : {}),
    ...(event.status === "tentative" || event.status === "cancelled"
      ? { status: event.status }
      : event.status === "confirmed"
        ? { status: "confirmed" as const }
        : {}),
    ...(event.visibility === "default" ||
    event.visibility === "public" ||
    event.visibility === "private" ||
    event.visibility === "confidential"
      ? { visibility: event.visibility }
      : {}),
    ...(event.transparency === "transparent" || event.transparency === "opaque"
      ? { transparency: event.transparency }
      : {}),
    ...(event.eventType === "focusTime" ||
    event.eventType === "outOfOffice" ||
    event.eventType === "workingLocation" ||
    event.eventType === "birthday" ||
    event.eventType === "fromGmail"
      ? { eventType: event.eventType }
      : { eventType: "default" as const }),
    ...(() => {
      const autoDeclineMode =
        event.focusTimeProperties?.autoDeclineMode ??
        event.outOfOfficeProperties?.autoDeclineMode;
      return autoDeclineMode === "declineNone" ||
        autoDeclineMode === "declineAllConflictingInvitations" ||
        autoDeclineMode === "declineOnlyNewConflictingInvitations"
        ? { autoDeclineMode }
        : {};
    })(),
    ...(typeof event.colorId === "string" ? { colorId: event.colorId } : {}),
    ...(typeof event.hangoutLink === "string"
      ? { hangoutLink: event.hangoutLink }
      : {}),
    ...(event.conferenceData
      ? {
          conferenceData: {
            ...(event.conferenceData.createRequest?.status?.statusCode ===
              "pending" ||
            event.conferenceData.createRequest?.status?.statusCode ===
              "success" ||
            event.conferenceData.createRequest?.status?.statusCode === "failure"
              ? {
                  createRequestStatus:
                    event.conferenceData.createRequest.status.statusCode,
                }
              : {}),
            ...(Array.isArray(event.conferenceData.entryPoints)
              ? {
                  entryPoints: event.conferenceData.entryPoints.flatMap(
                    (entry) => {
                      if (!isRecord(entry)) {
                        unreadableConferenceLinks++;
                        return [];
                      }
                      return [
                        {
                          entryPointType: stringOrEmpty(entry.entryPointType),
                          uri: stringOrEmpty(entry.uri),
                          ...(typeof entry.label === "string"
                            ? { label: entry.label }
                            : {}),
                          ...(typeof entry.meetingCode === "string"
                            ? { meetingCode: entry.meetingCode }
                            : {}),
                          ...(typeof entry.password === "string"
                            ? { password: entry.password }
                            : {}),
                          ...(typeof entry.passcode === "string"
                            ? { passcode: entry.passcode }
                            : {}),
                          ...(typeof entry.pin === "string"
                            ? { pin: entry.pin }
                            : {}),
                        },
                      ];
                    },
                  ),
                }
              : {}),
            ...(isRecord(event.conferenceData.conferenceSolution)
              ? {
                  conferenceSolution: {
                    name: stringOrEmpty(
                      event.conferenceData.conferenceSolution.name,
                    ),
                    ...(typeof event.conferenceData.conferenceSolution
                      .iconUri === "string"
                      ? {
                          iconUri:
                            event.conferenceData.conferenceSolution.iconUri,
                        }
                      : {}),
                  },
                }
              : {}),
          },
        }
      : {}),
    ...reminderSettings,
    ...(Array.isArray(event.recurrence)
      ? { recurrence: event.recurrence }
      : {}),
    ...(originalStartAt ? { originalStartAt } : {}),
    ...(typeof event.recurringEventId === "string"
      ? { recurringEventId: event.recurringEventId }
      : {}),
    ...(responseStatus && isRecord(responseStatus)
      ? {
          responseStatus: [
            "accepted",
            "declined",
            "tentative",
            "needsAction",
          ].includes(String(responseStatus.responseStatus))
            ? (responseStatus.responseStatus as
                | "accepted"
                | "declined"
                | "tentative"
                | "needsAction")
            : undefined,
        }
      : {}),
    attendeesOmitted,
    ...(attendees !== undefined ? { attendees } : {}),
    attachments: attachmentResult.attachments,
    ...(typeof event.guestsCanModify === "boolean"
      ? { guestsCanModify: event.guestsCanModify }
      : {}),
    ...(typeof event.guestsCanInviteOthers === "boolean"
      ? { guestsCanInviteOthers: event.guestsCanInviteOthers }
      : {}),
    ...(typeof event.guestsCanSeeOtherGuests === "boolean"
      ? { guestsCanSeeOtherGuests: event.guestsCanSeeOtherGuests }
      : {}),
  };
  return {
    event: mappedEvent,
    unreadableConferenceLinks,
    unreadableAttachments: attachmentResult.unreadable,
  };
}

function isSparseCancelledEvent(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.status === "cancelled" &&
    (!isRecord(value.start) || !isRecord(value.end))
  );
}

async function fetchCalendarListItems(connection: WorkspaceConnectionRecord) {
  const { items } = await requestCollection({
    connection,
    path: "/users/me/calendarList",
    query: { maxResults: 250, showHidden: true },
    itemsPath: "items",
    label: "calendar list",
    action: "list-calendars",
  });
  return items;
}

async function listCalendarsForConnection(
  connection: WorkspaceConnectionRecord,
) {
  const items = await fetchCalendarListItems(connection);
  return items.map((value) => mapCalendar(value, connection));
}

// The persisted value is Google's raw item list, re-mapped on read, so a row
// that no longer maps is a miss rather than a wrong list.
const DurableCalendarListSchema = z.array(
  z.object({ id: z.string().min(1) }).passthrough(),
);

async function calendarListChangedSince(
  ownerEmail: string,
  connection: WorkspaceConnectionRecord,
  startedAt: number,
): Promise<boolean> {
  const stamps = await readOwnerEventWriteStamps(ownerEmail);
  return (
    stamps.kind === "unreadable" ||
    (stamps.byCalendar.get(calendarListStampId(connection)) ?? -Infinity) >=
      startedAt
  );
}

async function listCalendarsDurable(
  connection: WorkspaceConnectionRecord,
  ownerEmail: string,
  scope: readonly string[],
  startedAt: number,
  isCurrent: () => boolean,
): Promise<CalendarListRows> {
  const persisted = await readDurableGoogleRead({
    kind: "calendar-list",
    scope,
    schema: DurableCalendarListSchema,
    isCurrent: async (readStartedAt) =>
      !(await calendarListChangedSince(ownerEmail, connection, readStartedAt)),
  });
  if (persisted) {
    try {
      return persisted.map((value) => mapCalendar(value, connection));
    } catch {
      // A row that no longer maps is a miss.
    }
  }
  const items = await fetchCalendarListItems(connection);
  const rows = items.map((value) => mapCalendar(value, connection));
  // A change made while this read was in flight must not be overwritten with
  // the pre-change list.
  if (isCurrent()) {
    await writeDurableGoogleRead({
      kind: "calendar-list",
      scope,
      data: items,
      startedAt,
    });
  }
  return rows;
}

type CalendarListRows = Awaited<ReturnType<typeof listCalendarsForConnection>>;

// copyCalendarRows preserves the owner-scoped list record. A relist (including
// access or timezone changes) loses that identity. Keep at most one terminal
// page per record, separate from successful reads and durable sync state.
let parkedPages = new WeakMap<
  GoogleCalendarRecord,
  {
    scope: string;
    savedAt: string;
    until: number;
    events: unknown[];
  }
>();

const CALENDAR_LIST_TTL_MS = 60_000;
const SHARED_READ_MAX_ENTRIES = 64;

// Keyed by owner, org and connection so one caller's list is never served to
// another. Both maps are capped: a full inflight map just stops sharing.
const calendarListCache = new Map<
  string,
  {
    expires: number;
    startedAt: number;
    connectionId: string;
    rows: CalendarListRows;
  }
>();
const calendarListInflight = new Map<
  string,
  {
    connectionId: string;
    startedAt: number;
    request: Promise<CalendarListRows>;
  }
>();
// Bumped on every invalidation so a list that was already in flight when a
// calendar setting changed can't repopulate the cache with the old value.
let calendarListEpoch = 0;

/**
 * The account-wide throttle gate the BATCH path consults.
 *
 * `noteCalendarThrottle` was only ever read and written by the single-request path, so a batch of 30
 * calendars kept firing at a throttled account: one 403 rateLimitExceeded part in a batch answered
 * nothing, and the next read built the same 30-part batch again (the 287/min flood). A 403/429 on a
 * batch now parks the account exactly like a single request does, and every caller - batch or single -
 * sees the same remaining cooldown.
 */
export function calendarReadThrottleRemaining(
  accountId: string,
  now = Date.now(),
): number {
  return calendarThrottleRemaining(accountId, now);
}

/** Also honors a cooldown another instance persisted; use at read entry points. */
export function calendarReadThrottleRemainingDurable(
  accountId: string,
  now = Date.now(),
): Promise<number> {
  return calendarThrottleRemainingDurable(accountId, now);
}

export function noteCalendarReadThrottle(
  accountId: string,
  retryAfterMs?: number | undefined,
  now = Date.now(),
): number {
  return noteCalendarThrottle(accountId, retryAfterMs, now);
}

const eventReadsInflight = new Map<
  string,
  { request: Promise<unknown>; startedAt: number }
>();
const eventReadCalendars = new Map<string, readonly string[]>();
// A completed event read is kept for a short window. In-flight sharing only collapses reads that
// overlap in ONE process, so a burst of tabs or sessions fanned out one Events.List per visible
// calendar each and that is the 200+/min spikes row 572 measures. A 45s window collapses them to one
// fan-out and is short enough that a stale view is not visible to a user who just acted.
const EVENT_READ_TTL_MS = 45_000;
const PARTIAL_EVENT_READ_TTL_MS = 5_000;

function eventReadIsPartial(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(eventReadIsPartial);
  if (!value || typeof value !== "object") return false;
  const unreadable = (value as { unreadableEvents?: unknown }).unreadableEvents;
  if (typeof unreadable === "number" && unreadable > 0) return true;
  const results = (value as { results?: unknown }).results;
  return Array.isArray(results) && results.some(eventReadIsPartial);
}
const eventReadsCache = new Map<
  string,
  {
    expires: number;
    startedAt: number;
    value: unknown;
    calendarReadKeys?: readonly (string | null)[];
  }
>();
// Bumped on every invalidation so a read that was in flight when something changed cannot repopulate
// the cache with the pre-change value.
let eventReadEpoch = 0;

function copyCalendarRows(rows: CalendarListRows): CalendarListRows {
  return rows.map((row) => ({ ...row, source: { ...row.source } }));
}

function sharedReadKeyParts(ownerEmail?: string): unknown[] | null {
  const context = getCredentialContext();
  const owner = (ownerEmail ?? context?.userEmail)?.trim().toLowerCase();
  return owner ? [owner, context?.orgId ?? ""] : null;
}

let checkpointReuseEnabled = true;
export function setCheckpointReuseForTests(enabled: boolean) {
  checkpointReuseEnabled = enabled;
}

let deltaContinuationRounds = 4;
export function setDeltaContinuationRoundsForTests(rounds: number) {
  deltaContinuationRounds = rounds;
}

/** Forget this instance's memory only, as a fresh Lambda would start (tests). */
export function resetGoogleCalendarInstanceMemoryForTests() {
  calendarListEpoch++;
  calendarListCache.clear();
  calendarListInflight.clear();
  eventReadsInflight.clear();
  eventReadCalendars.clear();
  eventReadsCache.clear();
  eventReadEpoch++;
  resetCalendarThrottlesForTests();
}

export function clearGoogleCalendarReadCaches() {
  ignoreDurableGoogleReadsBefore();
  calendarListEpoch++;
  calendarListCache.clear();
  calendarListInflight.clear();
  eventReadsInflight.clear();
  eventReadCalendars.clear();
  eventReadsCache.clear();
  eventReadEpoch++;
}

/** Memory is cleared synchronously; the returned promise settles once the durable row is gone. */
function invalidateCalendarList(
  connection: WorkspaceConnectionRecord,
): Promise<void> {
  calendarListEpoch++;
  for (const [key, entry] of calendarListCache) {
    if (entry.connectionId === connection.id) calendarListCache.delete(key);
  }
  for (const [key, entry] of calendarListInflight) {
    if (entry.connectionId === connection.id) calendarListInflight.delete(key);
  }
  const parts = sharedReadKeyParts();
  if (!parts) return Promise.resolve();
  return Promise.all([
    deleteDurableGoogleRead({
      kind: "calendar-list",
      scope: durableCalendarListScope(parts, connection),
    }),
    recordCalendarEventWrite(
      String(parts[0]),
      calendarListStampId(connection),
    ).catch((error) => {
      console.error(
        "[calendar-2] calendar list stamp not recorded; other instances may serve a cached list until it expires",
        error instanceof Error ? error.message : String(error),
      );
    }),
  ]).then(() => undefined);
}

function calendarListStampId(connection: WorkspaceConnectionRecord): string {
  return `calendar-list:${connection.id}`;
}

function durableCalendarListScope(
  parts: unknown[],
  connection: WorkspaceConnectionRecord,
): string[] {
  return [...parts, connection.id, connection.accountId].map((part) =>
    String(part ?? ""),
  );
}

async function listCalendarsShared(
  connection: WorkspaceConnectionRecord,
  ownerEmail?: string,
): Promise<CalendarListRows> {
  const parts = sharedReadKeyParts(ownerEmail);
  if (!parts) return listCalendarsForConnection(connection);
  const key = JSON.stringify([...parts, connection.id, connection.accountId]);
  const cached = calendarListCache.get(key);
  if (cached && cached.expires > Date.now()) {
    const stale = await calendarListChangedSince(
      String(parts[0]),
      connection,
      cached.startedAt,
    );
    if (!stale) return copyCalendarRows(cached.rows);
    if (calendarListCache.get(key) === cached) calendarListCache.delete(key);
  } else {
    calendarListCache.delete(key);
  }
  let pending = calendarListInflight.get(key);
  // Joining a read that began before another instance's change serves the pre-change list.
  if (
    pending &&
    (await calendarListChangedSince(
      String(parts[0]),
      connection,
      pending.startedAt,
    ))
  ) {
    if (calendarListInflight.get(key) === pending)
      calendarListInflight.delete(key);
    pending = undefined;
  }
  if (!pending) {
    const epoch = calendarListEpoch;
    const startedAt = Date.now();
    const request: Promise<CalendarListRows> = listCalendarsDurable(
      connection,
      String(parts[0]),
      durableCalendarListScope(parts, connection),
      startedAt,
      () => epoch === calendarListEpoch,
    )
      .then((rows) => {
        if (epoch === calendarListEpoch) {
          calendarListCache.delete(key);
          calendarListCache.set(key, {
            expires: Date.now() + CALENDAR_LIST_TTL_MS,
            startedAt,
            connectionId: connection.id,
            rows,
          });
          while (calendarListCache.size > SHARED_READ_MAX_ENTRIES) {
            calendarListCache.delete(calendarListCache.keys().next().value!);
          }
        }
        return rows;
      })
      .finally(() => {
        if (calendarListInflight.get(key)?.request === request)
          calendarListInflight.delete(key);
      });
    pending = { connectionId: connection.id, startedAt, request };
    if (calendarListInflight.size >= SHARED_READ_MAX_ENTRIES) return request;
    calendarListInflight.set(key, pending);
  }
  return copyCalendarRows(await pending.request);
}

/** Invalidate only reads containing the calendar changed by a write. */
export function invalidateSharedEventReads(calendarId?: string) {
  if (!calendarId) parkedPages = new WeakMap();
  else {
    for (const { rows } of calendarListCache.values()) {
      const changed = rows.find(({ source }) => source.id === calendarId);
      if (changed) parkedPages.delete(changed.record);
    }
  }
  evictSharedEventReads(calendarId);
}

function evictSharedEventReads(calendarId?: string) {
  eventReadEpoch++;
  for (const [key, calendars] of eventReadCalendars) {
    if (calendarId && !calendars.includes(calendarId)) continue;
    eventReadsCache.delete(key);
    eventReadsInflight.delete(key);
    eventReadCalendars.delete(key);
  }
  if (!calendarId) {
    eventReadsCache.clear();
    eventReadsInflight.clear();
  }
  // Inventory pages combine all calendars; rebuild their projection after a write.
  clearInventorySnapshots();
}

/** Drops this owner's cached event reads that started before a write to one of their calendars on any instance. */
export async function dropEventReadsBeforeOwnerWrite(ownerEmail: string) {
  const prefix = JSON.stringify([ownerEmail.trim().toLowerCase()]).slice(0, -1);
  // A read still in flight counts too: joining one that began before the write serves the pre-write list.
  const ownerKeys = [
    ...new Set([...eventReadsCache.keys(), ...eventReadsInflight.keys()]),
  ].filter((key) => key.startsWith(`${prefix},`));
  if (!ownerKeys.length) return;
  const stamps = await readOwnerEventWriteStamps(ownerEmail);
  const startedBeforeWrite = (key: string, startedAt: number) =>
    stamps.kind === "unreadable" ||
    (eventReadCalendars.get(key) ?? []).some(
      (calendarId) =>
        (stamps.byCalendar.get(calendarId) ?? -Infinity) >= startedAt,
    );
  for (const key of ownerKeys) {
    const cached = eventReadsCache.get(key);
    const inflight = eventReadsInflight.get(key);
    // An unreadable stamp cannot prove a read is current, so it reads again.
    if (cached && startedBeforeWrite(key, cached.startedAt))
      eventReadsCache.delete(key);
    if (inflight && startedBeforeWrite(key, inflight.startedAt))
      eventReadsInflight.delete(key);
    if (!eventReadsCache.has(key) && !eventReadsInflight.has(key))
      eventReadCalendars.delete(key);
  }
}

function freshEventRead<T>(key: string | null): { value: T } | undefined {
  const entry = key ? eventReadsCache.get(key) : undefined;
  return entry && entry.expires > Date.now()
    ? (entry as { value: T })
    : undefined;
}

export function shareEventRead<T>(
  key: string | null,
  read: () => Promise<T>,
  calendarIds: readonly string[] = [],
  calendarReadKeys?: readonly (string | null)[],
): Promise<T> {
  if (!key) return read();
  const cached = freshEventRead<T>(key);
  if (cached) return Promise.resolve(structuredClone(cached.value));
  eventReadsCache.delete(key);
  const existing = eventReadsInflight.get(key)?.request as
    | Promise<T>
    | undefined;
  if (existing) return existing.then((value) => structuredClone(value));
  const epoch = eventReadEpoch;
  const startedAt = Date.now();
  eventReadCalendars.set(key, calendarIds);
  const request: Promise<T> = read()
    .then((value) => {
      if (epoch === eventReadEpoch) {
        eventReadsCache.delete(key);
        eventReadsCache.set(key, {
          expires:
            Date.now() +
            (eventReadIsPartial(value)
              ? PARTIAL_EVENT_READ_TTL_MS
              : EVENT_READ_TTL_MS),
          startedAt,
          value,
          ...(calendarReadKeys ? { calendarReadKeys } : {}),
        });
        while (eventReadsCache.size > SHARED_READ_MAX_ENTRIES) {
          const oldest = eventReadsCache.keys().next().value!;
          eventReadsCache.delete(oldest);
          if (!eventReadsInflight.has(oldest))
            eventReadCalendars.delete(oldest);
        }
      }
      return value;
    })
    .finally(() => {
      if (eventReadsInflight.get(key)?.request === request) {
        eventReadsInflight.delete(key);
        if (!eventReadsCache.has(key)) eventReadCalendars.delete(key);
      }
    });
  if (eventReadsInflight.size < SHARED_READ_MAX_ENTRIES) {
    eventReadsInflight.set(key, { request, startedAt });
  }
  return request;
}

export async function listAvailableGoogleCalendarSources(
  connectionIds: readonly string[],
): Promise<CalendarSource[]> {
  const connectionGroups = await mapWithConcurrency(
    [...connectionIds],
    4,
    (id) => getAvailableConnections(id),
  );
  const calendars = await mapWithConcurrency(
    connectionGroups.flat(),
    4,
    (connection) => listCalendarsShared(connection),
  );
  return calendars.flatMap((rows) => rows.map(({ source }) => source));
}

export async function listGoogleCalendarEventRefs(ownerEmail: string): Promise<
  {
    connectionId: string;
    accountId: string;
    calendarId: string;
  }[]
> {
  const connections = availableConnectionsFromRecords(
    await getConnectionRecords(),
  );
  const lists = await Promise.all(
    connections.map((connection) =>
      listCalendarsShared(connection, ownerEmail),
    ),
  );
  const visible = new Set(
    collapseSharedCalendars(lists.flat(), ownerEmail).map(
      ({ source }) => source.id,
    ),
  );
  return connections.flatMap((connection, index) => {
    const accountId = connection.accountId;
    if (typeof accountId !== "string") return [];
    return (lists[index] ?? [])
      .filter(({ source }) => visible.has(source.id))
      .map(({ record }) => ({
        connectionId: connection.id,
        accountId,
        calendarId: record.id,
      }));
  });
}

/**
 * Maps a provider-side calendar id (a Google calendar id, its account address,
 * "primary", or the signed-in user's own email) to the connected calendar's app
 * id. A model that read the address off an event or the account label otherwise
 * sends it as calendarId, and the create would land on the local path and be
 * refused. Null when nothing, or more than one calendar, answers to it.
 */
export async function resolveGoogleCalendarAlias(
  alias: string,
  ownerEmail: string,
): Promise<string | null> {
  const wanted = alias.trim().toLowerCase();
  if (!wanted) return null;
  const connections = availableConnectionsFromRecords(
    await getConnectionRecords(),
  );
  const rows = collapseSharedCalendars(
    (
      await Promise.all(
        connections.map((connection) =>
          listCalendarsShared(connection, ownerEmail),
        ),
      )
    ).flat(),
    ownerEmail,
  );
  const owner = ownerEmail.trim().toLowerCase();
  const named =
    wanted === "primary"
      ? []
      : rows.filter(
          ({ source }) =>
            source.providerCalendarId?.toLowerCase() === wanted ||
            (source.primary === true && source.email?.toLowerCase() === wanted),
        );
  if (named.length > 0)
    return named.length === 1 ? (named[0]?.source.id ?? null) : null;
  // "primary" and the signed-in user's own email both mean "my primary calendar", even when the
  // Google account address differs from the sign-in address. With several accounts connected, the
  // one whose address is the user's own is theirs; anything else is ambiguous and asks instead.
  if (wanted !== "primary" && wanted !== owner) return null;
  const primaries = rows.filter(({ source }) => source.primary === true);
  const [onlyPrimary] = primaries;
  if (primaries.length === 1 && onlyPrimary) return onlyPrimary.source.id;
  const owned = primaries.filter(
    ({ source }) =>
      source.email?.toLowerCase() === owner ||
      source.providerCalendarId?.toLowerCase() === owner,
  );
  return owned.length === 1 ? (owned[0]?.source.id ?? null) : null;
}

/**
 * The calendar a new event lands on when none is named: the connected
 * account's primary calendar, when exactly one primary calendar is writable.
 * Null when there is none or several, so the caller asks rather than guesses.
 */
export async function listWritablePrimaryGoogleCalendars(
  ownerEmail: string,
): Promise<CalendarSource[]> {
  const connections = availableConnectionsFromRecords(
    await getConnectionRecords(),
  );
  const rows = (
    await Promise.all(
      connections.map((connection) =>
        listCalendarsShared(connection, ownerEmail),
      ),
    )
  ).flat();
  return rows
    .filter(
      ({ source, record }) =>
        source.primary === true && !readOnlyForRole(record.accessRole),
    )
    .map(({ source }) => source);
}

export async function resolveDefaultGoogleCalendar(
  ownerEmail: string,
): Promise<string | null> {
  const matches = await listWritablePrimaryGoogleCalendars(ownerEmail);
  const [only] = matches;
  if (only && matches.length === 1) return only.id;
  const owner = ownerEmail.trim().toLowerCase();
  const owned = matches.filter(
    (source) =>
      source.email?.toLowerCase() === owner ||
      source.providerCalendarId?.toLowerCase() === owner,
  );
  return owned.length === 1 ? (owned[0]?.id ?? null) : null;
}

const RAW_EVENT_ID_PROBE_LIMIT = 8;

export async function resolveRawGoogleEventId(
  rawId: string,
  ownerEmail: string,
): Promise<string | null> {
  const connections = availableConnectionsFromRecords(
    await getConnectionRecords(),
  );
  // Each probe is one provider read; accounts with many subscribed calendars
  // must not turn one raw id into a burst that trips the rate limit.
  const calendarLists = await Promise.all(
    connections.map((connection) =>
      listCalendarsShared(connection, ownerEmail),
    ),
  );
  const probes: Array<{
    ref: {
      connectionId: string;
      accountId: string;
      calendarId: string;
      eventId: string;
    };
    connection: (typeof connections)[number];
    viaSeries: boolean;
  }> = [];
  const sharedWinners = new Set(
    collapseSharedCalendars(calendarLists.flat(), ownerEmail).map(
      ({ source }) => source.id,
    ),
  );
  connections.forEach((connection, index) => {
    const candidates = (calendarLists[index] ?? [])
      .filter(({ source }) => sharedWinners.has(source.id))
      .filter(({ record }) => record.accessRole !== "freeBusyReader")
      .sort(
        (left, right) =>
          Number(right.source.primary === true) -
          Number(left.source.primary === true),
      );
    for (const { source } of candidates) {
      const calendarId = source.providerCalendarId;
      if (!calendarId || !connection.accountId) continue;
      const ref = {
        connectionId: connection.id,
        accountId: connection.accountId,
        calendarId,
        eventId: rawId,
      };
      probes.push({ ref, connection, viaSeries: false });
      const seriesId = recurringSeriesIdOf(rawId);
      if (seriesId)
        probes.push({
          ref: { ...ref, eventId: seriesId },
          connection,
          viaSeries: true,
        });
    }
  });
  const budgeted = probes.slice(0, RAW_EVENT_ID_PROBE_LIMIT);
  for (let start = 0; start < budgeted.length; start += 4) {
    const chunk = budgeted.slice(start, start + 4);
    const hits = await Promise.all(
      chunk.map(({ connection, ref }) => getGoogleEventOrNull(connection, ref)),
    );
    const hitIndex = hits.findIndex(Boolean);
    if (hitIndex >= 0) {
      const { ref, viaSeries } = chunk[hitIndex]!;
      return makeGoogleEventId(viaSeries ? { ...ref, eventId: rawId } : ref);
    }
  }
  return null;
}

export async function subscribeToGoogleCalendar(input: {
  ownerEmail: string;
  connectionId: string;
  calendarEmail: string;
}): Promise<{ name: string; alreadySubscribed: boolean }> {
  const owner = input.ownerEmail.trim().toLowerCase();
  const connection = await requireConnectedConnection(input.connectionId, {
    actionFailure: true,
  });
  if (connection.ownerEmail.trim().toLowerCase() !== owner) {
    fail("Choose a Google Calendar account you own.", {
      errorCode: "calendar_subscription_account_not_owned",
      statusCode: 403,
    });
  }

  const path = "/users/me/calendarList";
  const id = input.calendarEmail.toLowerCase();
  const readSubscription = () =>
    requestJson({
      connection,
      path: `${path}/${encodePathSegment(id)}`,
      label: "calendar subscription lookup",
      allowNotFound: true,
      actionFailure: true,
    });
  const confirmedName = (value: unknown) => {
    if (
      !isRecord(value) ||
      typeof value.id !== "string" ||
      value.id.toLowerCase() !== id
    ) {
      fail("Google Calendar did not confirm the requested subscription.", {
        errorCode: "calendar_subscription_not_confirmed",
        statusCode: 502,
      });
    }
    return mapCalendar(value, connection).source.name;
  };

  const existing = await readSubscription();
  if (existing !== null) {
    return { name: confirmedName(existing), alreadySubscribed: true };
  }
  if (hasMissingCalendarListOAuthScope(connection)) {
    fail("Reconnect your Google Calendar account with calendar list access.", {
      errorCode: "calendar_subscription_scope_missing",
      statusCode: 403,
    });
  }

  await invalidateCalendarList(connection);
  try {
    const saved = await requestJson({
      connection,
      method: "POST",
      path,
      body: { id, selected: true },
      label: "calendar subscription",
      actionFailure: true,
    });
    return { name: confirmedName(saved), alreadySubscribed: false };
  } catch (error) {
    let confirmed: unknown;
    try {
      confirmed = await readSubscription();
    } catch {
      throw error;
    }
    if (confirmed === null) throw error;
    return { name: confirmedName(confirmed), alreadySubscribed: true };
  } finally {
    await invalidateCalendarList(connection);
  }
}

export async function updateGoogleCalendarVisibility(input: {
  calendarId: string;
  visible: boolean;
}): Promise<CalendarSource> {
  invalidateSharedEventReads(input.calendarId);
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) {
    fail("Choose a valid Google Calendar.", {
      errorCode: "invalid_google_calendar",
      statusCode: 400,
    });
  }

  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  if (connection.accountId !== ref.accountId) {
    fail(
      "The Google Calendar account binding has changed. Refresh calendars and retry.",
      {
        errorCode: "google_calendar_account_binding_changed",
        statusCode: 409,
      },
    );
  }
  if (hasMissingCalendarListOAuthScope(connection)) {
    throw connectionUnavailableError("needs_reauth");
  }

  // `hidden` removes a calendar from the sidebar list; the checkbox is `selected`.
  // Cleared before and after: the PATCH may land even when its response is lost.
  await invalidateCalendarList(connection);
  const saved = await requestJson({
    connection,
    method: "PATCH",
    path: `/users/me/calendarList/${encodePathSegment(ref.calendarId)}`,
    body: input.visible
      ? { selected: true, hidden: false }
      : { selected: false },
    label: "calendar visibility update",
    actionFailure: true,
  }).finally(() => invalidateCalendarList(connection));
  if (
    !isRecord(saved) ||
    saved.id !== ref.calendarId ||
    (saved.selected === true) !== input.visible ||
    (input.visible && saved.hidden === true)
  ) {
    fail("Google Calendar did not confirm the requested visibility.", {
      errorCode: "google_calendar_visibility_not_confirmed",
      statusCode: 502,
    });
  }
  return { ...mapCalendar(saved, connection).source, visible: input.visible };
}

const calendarColorOptionsCache = new Map<
  string,
  { at: number; colors: { id: string; background: string }[] }
>();
const CALENDAR_COLOR_OPTIONS_TTL_MS = 10 * 60 * 1000;

async function googleCalendarColorOptions(
  connection: WorkspaceConnectionRecord,
): Promise<{ id: string; background: string }[]> {
  const cached = calendarColorOptionsCache.get(connection.id);
  if (cached && Date.now() - cached.at < CALENDAR_COLOR_OPTIONS_TTL_MS) {
    return cached.colors;
  }
  const value = await requestJson({
    connection,
    path: "/colors",
    label: "calendar color palette",
  });
  if (!isRecord(value) || !isRecord(value.calendar)) {
    fail("Google Calendar returned no calendar color palette.", {
      errorCode: "google_calendar_color_palette_unavailable",
      statusCode: 502,
    });
  }
  const colors = Object.entries(value.calendar)
    .map(([id, entry]) => ({
      id,
      background: isRecord(entry) ? entry.background : undefined,
    }))
    .filter(
      (entry): entry is { id: string; background: string } =>
        typeof entry.background === "string" &&
        /^#[0-9a-f]{6}$/i.test(entry.background),
    );
  if (colors.length === 0) {
    fail("Google Calendar returned no calendar color palette.", {
      errorCode: "google_calendar_color_palette_unavailable",
      statusCode: 502,
    });
  }
  calendarColorOptionsCache.set(connection.id, { at: Date.now(), colors });
  if (calendarColorOptionsCache.size > 64) {
    calendarColorOptionsCache.delete(
      calendarColorOptionsCache.keys().next().value!,
    );
  }
  return colors;
}

function rgbDistance(left: string, right: string): number {
  const channels = (value: string) =>
    [1, 3, 5].map((index) =>
      Number.parseInt(value.slice(index, index + 2), 16),
    ) as [number, number, number];
  const [lr, lg, lb] = channels(left);
  const [rr, rg, rb] = channels(right);
  // Weighted for perceived difference so a near-miss hue wins over a luminance one.
  return 2 * (lr - rr) ** 2 + 4 * (lg - rg) ** 2 + 3 * (lb - rb) ** 2;
}

// Google's fixed calendar palette, as its /colors endpoint serves it.
const GOOGLE_CALENDAR_BACKGROUNDS = [
  "#ac725e",
  "#d06b64",
  "#f83a22",
  "#fa573c",
  "#ff7537",
  "#ffad46",
  "#42d692",
  "#16a765",
  "#7bd148",
  "#b3dc6c",
  "#fbe983",
  "#fad165",
  "#92e1c0",
  "#9fe1e7",
  "#9fc6e7",
  "#4986e7",
  "#9a9cff",
  "#b99aff",
  "#c2c2c2",
  "#cabdbf",
  "#cca6ac",
  "#f691b2",
  "#cd74e6",
  "#a47ae2",
];

/**
 * Pairs each palette colour with its own provider entry, closest pairs first,
 * so no two colours share an entry. Nearest-entry alone sends red and coral,
 * blue and sapphire to entries that read back as the other one.
 */
function assignProviderBackgrounds(
  backgrounds: readonly string[],
): Map<CalendarColor, string> {
  const pairs = (Object.keys(CALENDAR_COLOR_HEX) as CalendarColor[])
    .flatMap((color) =>
      backgrounds.map((background) => ({
        color,
        background,
        distance: rgbDistance(
          background,
          CALENDAR_COLOR_HEX[color].toLowerCase(),
        ),
      })),
    )
    .sort((left, right) => left.distance - right.distance);
  const assigned = new Map<CalendarColor, string>();
  const taken = new Set<string>();
  for (const pair of pairs) {
    if (assigned.has(pair.color) || taken.has(pair.background)) continue;
    assigned.set(pair.color, pair.background);
    taken.add(pair.background);
  }
  return assigned;
}

const STANDARD_PROVIDER_ASSIGNMENT = assignProviderBackgrounds(
  GOOGLE_CALENDAR_BACKGROUNDS,
);

export function googleCalendarColorIdFor(
  color: CalendarColor,
  palette: readonly { id: string; background: string }[],
): string | undefined {
  const target = CALENDAR_COLOR_HEX[color]?.toLowerCase();
  if (!target) return undefined;
  const assigned = assignProviderBackgrounds(
    palette.map((entry) => entry.background.toLowerCase()),
  ).get(color);
  const match = palette.find(
    (entry) => entry.background.toLowerCase() === assigned,
  );
  if (match) return match.id;
  return palette
    .slice()
    .sort(
      (left, right) =>
        rgbDistance(left.background.toLowerCase(), target) -
        rgbDistance(right.background.toLowerCase(), target),
    )[0]?.id;
}

export async function updateGoogleCalendarColor(input: {
  calendarId: string;
  color: CalendarColor;
}): Promise<CalendarSource> {
  invalidateSharedEventReads(input.calendarId);
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) {
    fail("Choose a valid Google Calendar.", {
      errorCode: "invalid_google_calendar",
      statusCode: 400,
    });
  }
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  if (connection.accountId !== ref.accountId) {
    fail(
      "The Google Calendar account binding has changed. Refresh calendars and retry.",
      {
        errorCode: "google_calendar_account_binding_changed",
        statusCode: 409,
      },
    );
  }
  // A connection consented before the calendar-list scope was requested lacks it;
  // the client offers Reconnect on this code rather than a generic failure.
  if (hasMissingCalendarListOAuthScope(connection)) {
    fail(
      "Google Calendar hasn't given Calendar permission to change calendar colors.",
      { errorCode: "google_calendar_color_scope_missing", statusCode: 403 },
    );
  }
  const colorId = googleCalendarColorIdFor(
    input.color,
    await googleCalendarColorOptions(connection),
  );
  if (!colorId) {
    fail("This Google Calendar color could not be matched.", {
      errorCode: "google_calendar_color_unmatched",
      statusCode: 422,
    });
  }
  // Cleared before and after: the PATCH may land even when its response is lost.
  await invalidateCalendarList(connection);
  const saved = await requestJson({
    connection,
    method: "PATCH",
    path: `/users/me/calendarList/${encodePathSegment(ref.calendarId)}`,
    body: { colorId },
    label: "calendar color update",
    actionFailure: true,
  }).finally(() => invalidateCalendarList(connection));
  if (!isRecord(saved) || saved.id !== ref.calendarId) {
    fail("Google Calendar did not confirm the requested color.", {
      errorCode: "google_calendar_color_not_confirmed",
      statusCode: 502,
    });
  }
  return mapCalendar(saved, connection).source;
}

function validateEventRange(
  startAt: string,
  endAt: string,
  startTimeZone?: string,
  endTimeZone?: string,
) {
  const start = parseGoogleDateTime(startAt, startTimeZone);
  const end = parseGoogleDateTime(endAt, endTimeZone);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end.getTime() <= start.getTime()
  ) {
    fail("End time must be after start time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
}

function readOnlyCalendarError() {
  return new Error("This Google Calendar is read-only.");
}

async function requireConnectedConnection(
  connectionId: string,
  options: { actionFailure?: boolean } = {},
): Promise<WorkspaceConnectionRecord> {
  const connections = await getAvailableConnections(connectionId, options);
  const connection = connections[0];
  if (!connection) {
    throw new AgentConnectionRequiredError(
      "Connect Google Calendar in Settings → Integrations before using this calendar.",
      {
        provider: GOOGLE_CALENDAR_PROVIDER,
        reason: "connect",
        appId: CALENDAR_APP_ID,
        source: {
          id: GOOGLE_CALENDAR_PROVIDER,
          kind: "workspace_connection",
          label: "Google Calendar",
        },
      },
    );
  }
  return connection;
}

/** Validate a scheduling calendar against the current authenticated owner and live provider permissions. */
export async function validateSchedulingGoogleCalendar(
  calendarId: string,
  ownerEmail: string,
  writable: boolean,
): Promise<void> {
  const context = getCredentialContext();
  const owner = ownerEmail.trim().toLowerCase();
  if (!context || context.userEmail.trim().toLowerCase() !== owner) {
    fail("Scheduling calendar requires the authenticated owner.", {
      errorCode: "scheduling_provider_authorization_denied",
      statusCode: 403,
    });
  }
  const ref = decodeGoogleCalendarId(calendarId);
  if (!ref) throw new Error("Choose a valid Google Calendar.");
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  if (!connectionBelongsToViewer(connection, owner)) {
    fail("This connection is not available to the scheduling owner.", {
      errorCode: "scheduling_provider_authorization_denied",
      statusCode: 403,
    });
  }
  assertCalendarAccountBinding(connection, ref.accountId);
  if (writable) {
    const access = await getCalendarAccess(connection, ref.calendarId);
    if (access.id !== ref.calendarId || access.readOnly) {
      fail("This Google Calendar is read-only or unavailable.", {
        errorCode: "scheduling_provider_authorization_denied",
        statusCode: 403,
      });
    }
  } else {
    const access = await getCalendarAccess(connection, ref.calendarId);
    if (access.id !== ref.calendarId)
      throw new Error("Calendar identity could not be verified.");
  }
}

async function getCalendarAccess(
  connection: WorkspaceConnectionRecord,
  calendarId: string,
) {
  const value = await requestJson({
    connection,
    path: `/users/me/calendarList/${encodePathSegment(calendarId)}`,
    label: "calendar permission lookup",
  });
  if (!isRecord(value)) {
    throw new Error(
      "Google Calendar returned an unreadable calendar permission.",
    );
  }
  const role = calendarAccessRole(value.accessRole);
  return {
    id: requiredString(value.id, "calendar id"),
    summary: typeof value.summary === "string" ? value.summary.trim() : "",
    primary: value.primary === true,
    backgroundColor:
      typeof value.backgroundColor === "string"
        ? value.backgroundColor
        : undefined,
    colorId: typeof value.colorId === "string" ? value.colorId : undefined,
    hidden: value.hidden === true,
    timeZone: typeof value.timeZone === "string" ? value.timeZone : undefined,
    role,
    readOnly: readOnlyForRole(role),
    /** The calendar-list entry as read, so a by-id event read can map its calendar without a list read. */
    entry: value,
  };
}

async function requireWritableCalendar(
  connection: WorkspaceConnectionRecord,
  calendarId: string,
) {
  requireVerifiedCalendarAccountId(connection);

  const access = await getCalendarAccess(connection, calendarId);
  if (access.id !== calendarId) {
    fail("Google Calendar did not confirm the requested event calendar.", {
      errorCode: "google_calendar_write_target_unverified",
      statusCode: 409,
    });
  }
  if (access.readOnly) throw readOnlyCalendarError();
  return access;
}

function assertCalendarAccountBinding(
  connection: WorkspaceConnectionRecord,
  expectedAccountId: string,
) {
  const accountId = requireVerifiedCalendarAccountId(connection);
  if (accountId !== normalizeGoogleEmail(expectedAccountId)) {
    fail(
      "The Google Calendar account binding has changed. Refresh calendars and retry.",
      {
        errorCode: "google_calendar_account_binding_changed",
        statusCode: 409,
      },
    );
  }
}

function requireVerifiedCalendarAccountId(
  connection: WorkspaceConnectionRecord,
): string {
  const accountId = normalizeGoogleEmail(connection.accountId);
  if (!accountId) {
    fail(
      "Google Calendar could not verify the connected account identity for this event write. Reconnect the account and retry.",
      {
        errorCode: "google_calendar_write_identity_unverified",
        statusCode: 409,
      },
    );
  }
  return accountId;
}

function normalizeGoogleEmail(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value.trim().toLowerCase();
}

function currentEventAttendeeEmails(
  event: GoogleCalendarEventRecord,
): string[] {
  if (event.attendeesOmitted === true) {
    fail(
      "Google Calendar did not return the full guest list, so this change cannot safely update guests or send notifications.",
      {
        errorCode: "google_calendar_attendees_unverified",
        statusCode: 409,
      },
    );
  }
  if (event.attendees === undefined) return [];
  if (!Array.isArray(event.attendees)) {
    fail("Google Calendar returned an unreadable guest list.", {
      errorCode: "google_calendar_attendees_unverified",
      statusCode: 409,
    });
  }
  return event.attendees.map((attendee) => {
    const email = isRecord(attendee)
      ? normalizeGoogleEmail(attendee.email)
      : null;
    if (!email) {
      fail("Google Calendar returned a guest without a verifiable address.", {
        errorCode: "google_calendar_attendees_unverified",
        statusCode: 409,
      });
    }
    return email;
  });
}

function birthdayRecurrence(startDate: string): string[] {
  return startDate.slice(5) === "02-29"
    ? ["RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1"]
    : ["RRULE:FREQ=YEARLY"];
}

function birthdayEventWriteBody(
  input: {
    title?: string | undefined;
    startAt?: string | undefined;
    endAt?: string | undefined;
    allDay?: boolean | undefined;
    location?: string | undefined;
    description?: string | undefined;
    timeZone?: string | undefined;
    recurrence?: string[] | undefined;
    attendees?: CalendarEventAttendeeInput[] | undefined;
    transparency?: "opaque" | "transparent" | undefined;
    visibility?: "default" | "public" | "private" | "confidential" | undefined;
    remindersUseDefault?: boolean | undefined;
    reminders?: CalendarEventReminder[] | undefined;
    conferenceAction?: CalendarEventConferenceAction | undefined;
    customConferenceUrl?: string | undefined;
    customConferenceName?: string | undefined;
    attachments?: Array<{ url: string; title: string }> | undefined;
    colorId?: GoogleEventColorId | null | undefined;
  },
  includeEventType = true,
) {
  const title = input.title?.trim();
  if (!title) throw new Error("Event title cannot be empty.");
  if (
    input.allDay !== true ||
    input.startAt === undefined ||
    input.endAt === undefined
  ) {
    throw new Error("Birthday events must span one all-day date.");
  }
  const startDate = dateOnly(input.startAt, "start date");
  const endDate = dateOnly(input.endAt, "end date");
  const expectedEndDate = new Date(
    Date.parse(`${startDate}T00:00:00.000Z`) + 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  if (endDate !== expectedEndDate) {
    throw new Error("Birthday events must span exactly one all-day date.");
  }
  const recurrence = birthdayRecurrence(startDate);
  if (
    (input.recurrence !== undefined &&
      (input.recurrence.length !== 1 ||
        input.recurrence[0] !== recurrence[0])) ||
    (input.transparency !== undefined &&
      input.transparency !== "transparent") ||
    (input.visibility !== undefined && input.visibility !== "private") ||
    input.timeZone !== undefined ||
    input.location?.trim() ||
    input.description?.trim() ||
    (input.attendees?.length ?? 0) > 0 ||
    input.attachments !== undefined ||
    input.conferenceAction !== undefined ||
    input.customConferenceUrl !== undefined ||
    input.customConferenceName !== undefined
  ) {
    throw new Error(
      "Birthday events support only a title, date, annual recurrence, visibility, availability, and reminders.",
    );
  }

  const body: Record<string, unknown> = {
    summary: title,
    start: { date: startDate },
    end: { date: endDate },
    recurrence,
    transparency: "transparent",
    visibility: "private",
  };
  if (includeEventType) body.eventType = "birthday";
  if (input.colorId !== undefined) body.colorId = input.colorId;
  if (
    input.remindersUseDefault !== undefined ||
    input.reminders !== undefined
  ) {
    if (input.remindersUseDefault && input.reminders?.length) {
      throw new Error(
        "Use default reminders or event-specific reminders, not both.",
      );
    }
    body.reminders = {
      useDefault: input.remindersUseDefault ?? false,
      overrides: input.remindersUseDefault ? [] : (input.reminders ?? []),
    };
  }
  return body;
}

function eventWriteBody(input: {
  title?: string | undefined;
  startAt?: string | undefined;
  endAt?: string | undefined;
  allDay?: boolean | undefined;
  eventType?: CalendarEventUpdateType | undefined;
  autoDeclineMode?: CalendarEventAutoDeclineMode | undefined;
  location?: string | undefined;
  description?: string | undefined;
  timeZone?: string | undefined;
  startTimeZone?: string | undefined;
  endTimeZone?: string | undefined;
  recurrence?: string[] | undefined;
  attendees?: CalendarEventAttendeeInput[] | undefined;
  transparency?: "opaque" | "transparent" | undefined;
  visibility?: "default" | "public" | "private" | "confidential" | undefined;
  remindersUseDefault?: boolean | undefined;
  reminders?: CalendarEventReminder[] | undefined;
  conferenceAction?: CalendarEventConferenceAction | undefined;
  customConferenceUrl?: string | undefined;
  customConferenceName?: string | undefined;
  attachments?: Array<{ url: string; title: string }> | undefined;
  colorId?: GoogleEventColorId | null | undefined;
}) {
  if (input.eventType === "birthday") return birthdayEventWriteBody(input);

  const isStatusEvent =
    input.eventType === "focusTime" || input.eventType === "outOfOffice";
  const usesDateOnlyStart = /^\d{4}-\d{2}-\d{2}$/.test(input.startAt ?? "");
  const usesDateOnlyEnd = /^\d{4}-\d{2}-\d{2}$/.test(input.endAt ?? "");
  if (
    isStatusEvent &&
    (input.allDay === true ||
      input.transparency === "transparent" ||
      usesDateOnlyStart ||
      usesDateOnlyEnd)
  ) {
    throw new Error(
      "Focus time and out-of-office events must be timed and block calendar availability.",
    );
  }
  const body: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    body.summary = title;
  }
  if (input.location !== undefined) body.location = input.location.trim();
  if (input.description !== undefined)
    body.description = input.description.trim();
  if (input.colorId !== undefined) body.colorId = input.colorId;
  if (input.startAt !== undefined || input.endAt !== undefined) {
    if (input.startAt === undefined || input.endAt === undefined) {
      throw new Error(
        "Provide both start and end times to update event timing.",
      );
    }
    const allDay = input.allDay ?? false;
    // Updates pass both zone keys so an absent endpoint zone stays absent.
    const hasEndpointTimeZones =
      "startTimeZone" in input || "endTimeZone" in input;
    const startTimeZone = hasEndpointTimeZones
      ? input.startTimeZone
      : input.timeZone;
    const endTimeZone = hasEndpointTimeZones
      ? input.endTimeZone
      : input.timeZone;
    validateEventRange(input.startAt, input.endAt, startTimeZone, endTimeZone);
    const start = toGoogleEventDateTime(
      input.startAt,
      allDay,
      "start date",
      startTimeZone,
    );
    const end = toGoogleEventDateTime(
      input.endAt,
      allDay,
      "end date",
      endTimeZone,
    );
    body.start =
      input.recurrence?.length && allDay && input.timeZone
        ? { ...start, timeZone: input.timeZone }
        : start;
    body.end =
      input.recurrence?.length && allDay && input.timeZone
        ? { ...end, timeZone: input.timeZone }
        : end;
  } else if (input.allDay !== undefined) {
    throw new Error(
      "Provide start and end times when changing all-day status.",
    );
  }
  if (input.recurrence !== undefined) {
    if (input.recurrence.length && !input.allDay && !input.timeZone) {
      fail("Choose a time zone for a recurring Google Calendar event.", {
        errorCode: "google_calendar_recurrence_time_zone_required",
        statusCode: 400,
      });
    }
    body.recurrence = input.recurrence;
  }
  if (input.attendees !== undefined) {
    body.attendees = input.attendees.map((attendee) => ({
      email: attendee.email.trim(),
      ...(attendee.displayName?.trim()
        ? { displayName: attendee.displayName.trim() }
        : {}),
      ...(attendee.optional !== undefined
        ? { optional: attendee.optional }
        : {}),
      ...(attendee.responseStatus
        ? { responseStatus: attendee.responseStatus }
        : {}),
    }));
  }
  if (input.attachments !== undefined) {
    body.attachments = input.attachments.map((attachment) => {
      const url = new URL(attachment.url);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("Attachments must be web links.");
      }
      return {
        fileUrl: url.href.endsWith("/") ? url.href.slice(0, -1) : url.href,
        title: attachment.title.trim() || url.hostname,
      };
    });
  }
  if (input.eventType === "focusTime") {
    body.eventType = "focusTime";
    body.focusTimeProperties = {
      autoDeclineMode: input.autoDeclineMode ?? "declineNone",
    };
    body.transparency = "opaque";
  } else if (input.eventType === "outOfOffice") {
    body.eventType = "outOfOffice";
    body.outOfOfficeProperties = {
      autoDeclineMode: input.autoDeclineMode ?? "declineNone",
    };
    body.transparency = "opaque";
  } else if (input.transparency !== undefined) {
    body.transparency = input.transparency;
  }
  if (input.visibility !== undefined) body.visibility = input.visibility;
  if (
    input.remindersUseDefault !== undefined ||
    input.reminders !== undefined
  ) {
    if (input.remindersUseDefault && input.reminders?.length) {
      throw new Error(
        "Use default reminders or event-specific reminders, not both.",
      );
    }
    body.reminders = {
      useDefault: input.remindersUseDefault ?? false,
      overrides: input.remindersUseDefault ? [] : (input.reminders ?? []),
    };
  }
  if (input.customConferenceUrl !== undefined) {
    const parsedUrl = new URL(input.customConferenceUrl);
    if (parsedUrl.protocol !== "https:") {
      throw new Error("Custom conferencing links must use https://.");
    }
    body.conferenceData = {
      conferenceSolution: {
        key: { type: "addOn" },
        name: input.customConferenceName?.trim() || "Custom conferencing",
      },
      entryPoints: [
        {
          entryPointType: "video",
          uri: input.customConferenceUrl,
          label: input.customConferenceUrl,
        },
      ],
    };
  } else if (input.conferenceAction === "create_google_meet") {
    body.conferenceData = {
      createRequest: {
        requestId: randomUUID(),
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    };
  } else if (input.conferenceAction === "remove") {
    // An empty object leaves existing fields intact in a partial update.
    body.conferenceData = null;
  }
  return body;
}

function eventResponse(
  value: unknown,
  expectedId?: string,
  afterWrite = false,
): GoogleCalendarEventRecord {
  if (!isRecord(value)) {
    if (afterWrite) unverifiedEventWrite("event_identity");
    throw new Error("Google Calendar did not return the saved event.");
  }
  if (afterWrite && (typeof value.id !== "string" || !value.id.trim()))
    unverifiedEventWrite("event_identity");
  const id = requiredString(value.id, "event id");
  if (expectedId !== undefined && id !== expectedId) {
    if (afterWrite) unverifiedEventWrite("event_identity");
    fail("Google Calendar did not confirm the requested event.", {
      errorCode: "google_calendar_event_source_unverified",
      statusCode: 409,
    });
  }
  return value as unknown as GoogleCalendarEventRecord;
}

export async function createGoogleCalendarEvent(input: {
  calendarId: string;
  /** Client-chosen Google event id: a retry of a create whose response was lost finds the event instead of adding a second. */
  eventId?: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  eventType?: CalendarEventCreateType;
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  location?: string;
  description?: string;
  colorId?: GoogleEventColorId | null;
  timeZone?: string;
  recurrence?: string[];
  attendees?: CalendarEventAttendeeInput[];
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  conferenceAction?: CalendarEventConferenceAction;
  customConferenceUrl?: string;
  customConferenceName?: string;
  attachments?: Array<{ url: string; title: string }>;
  sendUpdates?: CalendarEventGuestUpdateMode;
}): Promise<CalendarEvent> {
  if (input.colorId != null && !isGoogleEventColorId(input.colorId)) {
    throw new Error("Unsupported event color id.");
  }
  invalidateSharedEventReads(input.calendarId);
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) throw new Error("Choose a valid Google Calendar.");
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  const access = await requireWritableCalendar(connection, ref.calendarId);
  if (
    (input.eventType === "focusTime" || input.eventType === "outOfOffice") &&
    !access.primary
  ) {
    fail(
      "Focus time and out-of-office events are only supported on primary calendars.",
      {
        errorCode: "google_calendar_status_event_requires_primary_calendar",
        statusCode: 400,
      },
    );
  }
  validateEventRange(
    input.startAt,
    input.endAt,
    input.timeZone,
    input.timeZone,
  );
  const body = eventWriteBody({
    title: input.title,
    startAt: input.startAt,
    endAt: input.endAt,
    allDay: input.allDay,
    eventType: input.eventType,
    autoDeclineMode: input.autoDeclineMode,
    location: input.location,
    description: input.description,
    colorId: input.colorId,
    timeZone: input.timeZone,
    recurrence: input.recurrence,
    attendees: input.attendees,
    transparency: input.transparency,
    visibility: input.visibility,
    remindersUseDefault: input.remindersUseDefault,
    reminders: input.reminders,
    conferenceAction: input.conferenceAction,
    customConferenceUrl: input.customConferenceUrl,
    customConferenceName: input.customConferenceName,
    attachments: input.attachments,
  });
  const eventWriteId = input.eventId ?? calendarProviderEventWriteId();
  const inserted = await requestJson({
    connection,
    method: "POST",
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events`,
    query: {
      sendUpdates:
        input.sendUpdates ??
        (input.attendees && input.attendees.length > 0 ? "all" : "none"),
      conferenceDataVersion:
        input.conferenceAction || input.customConferenceUrl !== undefined
          ? 1
          : undefined,
      supportsAttachments: input.attachments !== undefined ? true : undefined,
    },
    body: eventWriteId === undefined ? body : { ...body, id: eventWriteId },
    label: "event creation",
    actionFailure: true,
    eventWrite: true,
    allowConflict: eventWriteId !== undefined,
  });
  let saved: GoogleCalendarEventRecord;
  if (inserted === null && eventWriteId !== undefined) {
    // Google 409s an insert whose id exists: the earlier attempt landed, so return that event.
    saved = await getGoogleEvent(connection, {
      ...ref,
      eventId: eventWriteId,
    });
    if (saved.status === "cancelled") {
      fail("That event id belongs to a deleted event.", {
        errorCode: "google_calendar_event_conflict",
        statusCode: 409,
      });
    }
  } else {
    saved = eventResponse(inserted, undefined, true);
  }
  const calendar = mapCalendar(
    { ...access, accessRole: access.role },
    connection,
  ).source;
  return mapWrittenGoogleEvent(saved, calendar, connection);
}

/** Creates or verifies the single provider event assigned to a persisted booking. */
export async function createSchedulingGoogleEvent(input: {
  ownerEmail: string;
  calendarId: string;
  bookingId: string;
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  location: string;
  description: string;
}): Promise<string> {
  invalidateSharedEventReads(input.calendarId);
  await validateSchedulingGoogleCalendar(
    input.calendarId,
    input.ownerEmail,
    true,
  );
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) throw new Error("Choose a valid Google Calendar.");
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const eventId = `b${createHash("sha256").update(input.bookingId).digest("hex")}`;
  const eventRef = { ...ref, eventId };
  validateEventRange(
    input.startAt,
    input.endAt,
    input.timeZone,
    input.timeZone,
  );
  let writeError: unknown;
  try {
    await requestJson({
      connection,
      method: "POST",
      path: `/calendars/${encodePathSegment(ref.calendarId)}/events`,
      query: { sendUpdates: "none" },
      body: {
        ...eventWriteBody(input),
        id: eventId,
        extendedProperties: {
          private: { schedulingBookingId: input.bookingId },
        },
      },
      label: "scheduling event creation",
      actionFailure: true,
      eventWrite: true,
    });
  } catch (error) {
    if (classifySchedulingProviderFailure(error) === "authorization")
      throw error;
    writeError = error;
  }
  let saved: GoogleCalendarEventRecord;
  try {
    saved = await getGoogleEvent(connection, eventRef);
  } catch (error) {
    if (classifySchedulingProviderFailure(writeError) === "conflict") {
      fail("The provider event conflicts with this booking.", {
        errorCode: "scheduling_provider_conflict",
        statusCode: 409,
      });
    }
    throw writeError ?? error;
  }
  if (
    saved.status === "cancelled" ||
    saved.extendedProperties?.private?.schedulingBookingId !==
      input.bookingId ||
    saved.summary !== input.title ||
    Date.parse(saved.start?.dateTime ?? "") !== Date.parse(input.startAt) ||
    Date.parse(saved.end?.dateTime ?? "") !== Date.parse(input.endAt)
  ) {
    if (classifySchedulingProviderFailure(writeError) === "conflict") {
      fail("The provider event conflicts with this booking.", {
        errorCode: "scheduling_provider_conflict",
        statusCode: 409,
      });
    }
    unverifiedEventWrite("scheduling_event_readback");
  }
  return makeGoogleEventId(eventRef);
}

async function schedulingEventBinding(input: {
  ownerEmail: string;
  calendarId: string;
  bookingId: string;
}) {
  await validateSchedulingGoogleCalendar(
    input.calendarId,
    input.ownerEmail,
    true,
  );
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) throw new Error("Choose a valid Google Calendar.");
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const eventId = `b${createHash("sha256").update(input.bookingId).digest("hex")}`;
  const eventRef = { ...ref, eventId };
  const read = async () => {
    const raw = await requestJson({
      connection,
      path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(eventId)}`,
      label: "scheduling event lookup",
      allowNotFound: true,
    });
    if (raw === null) return null;
    const event = eventResponse(raw, eventId);
    if (
      event.status !== "cancelled" &&
      event.extendedProperties?.private?.schedulingBookingId !== input.bookingId
    ) {
      throw new Error("The scheduling event binding could not be verified.");
    }
    return event;
  };
  return { connection, eventRef, read };
}

/** Idempotently remove only the event assigned to this stored booking. */
export async function cancelSchedulingGoogleEvent(input: {
  ownerEmail: string;
  calendarId: string;
  bookingId: string;
}): Promise<void> {
  const { eventRef, read } = await schedulingEventBinding(input);
  const current = await read();
  if (!current || current.status === "cancelled") return;
  let writeError: unknown;
  try {
    await deleteGoogleCalendarEvent({
      eventId: makeGoogleEventId(eventRef),
      sendUpdates: "none",
    });
  } catch (error) {
    if (classifySchedulingProviderFailure(error)) throw error;
    writeError = error;
  }
  let confirmed: GoogleCalendarEventRecord | null;
  try {
    confirmed = await read();
  } catch (error) {
    throw writeError ?? error;
  }
  if (confirmed && confirmed.status !== "cancelled") {
    if (writeError) throw writeError;
    unverifiedEventWrite("scheduling_event_delete_readback");
  }
}

/** Idempotently move only the event assigned to this stored booking. */
export async function rescheduleSchedulingGoogleEvent(input: {
  ownerEmail: string;
  calendarId: string;
  bookingId: string;
  startAt: string;
  endAt: string;
  timeZone: string;
}): Promise<void> {
  const { eventRef, read } = await schedulingEventBinding(input);
  const current = await read();
  if (!current || current.status === "cancelled")
    throw new Error("The scheduling event is unavailable.");
  const matches = (event: GoogleCalendarEventRecord) =>
    Date.parse(event.start?.dateTime ?? "") === Date.parse(input.startAt) &&
    Date.parse(event.end?.dateTime ?? "") === Date.parse(input.endAt);
  if (matches(current)) return;
  const etag = currentEtag(current);
  if (!etag)
    throw new Error("The scheduling event version could not be verified.");
  let writeError: unknown;
  try {
    await updateGoogleCalendarEvent({
      eventId: makeGoogleEventId(eventRef),
      startAt: input.startAt,
      endAt: input.endAt,
      timeZone: input.timeZone,
      ifMatch: etag,
      sendUpdates: "none",
    });
  } catch (error) {
    if (classifySchedulingProviderFailure(error) === "authorization")
      throw error;
    writeError = error;
  }
  let confirmed: GoogleCalendarEventRecord | null;
  try {
    confirmed = await read();
  } catch (error) {
    throw writeError ?? error;
  }
  if (!confirmed || confirmed.status === "cancelled" || !matches(confirmed)) {
    if (writeError) throw writeError;
    unverifiedEventWrite("scheduling_event_update_readback");
  }
}

async function listCalendarSourcesForSingleRef(
  ref: GoogleCalendarRef,
  connection: WorkspaceConnectionRecord,
  role: GoogleCalendarRecord["accessRole"],
): Promise<CalendarSource> {
  const { items } = await requestCollection({
    connection,
    path: "/users/me/calendarList",
    query: { maxResults: 250, showHidden: true },
    itemsPath: "items",
    label: "calendar list",
    action: "calendar-list:single-ref",
  });
  const item = items.find(
    (candidate) => isRecord(candidate) && candidate.id === ref.calendarId,
  );
  if (!item)
    throw new Error(
      "The Google Calendar could not be found. Refresh and retry.",
    );
  const mapped = mapCalendar(item, connection).source;
  return { ...mapped, accessRole: role, readOnly: readOnlyForRole(role) };
}

async function getGoogleEvent(
  connection: WorkspaceConnectionRecord,
  ref: GoogleEventRef,
) {
  const raw = await requestJson({
    connection,
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
    label: "event lookup",
  });
  return eventResponse(raw, ref.eventId);
}

/**
 * The same read, but "the provider no longer has this record" is an answer rather than a failure.
 *
 * A deleted single instance comes back as 404/410 from the provider once it is gone, and a caller that
 * asks for one exact id needs that told plainly: a generic 500 made a cancelled occurrence and a
 * mistyped id indistinguishable, which blocked an incident restore from qualifying its own target.
 */
async function getGoogleEventOrNull(
  connection: WorkspaceConnectionRecord,
  ref: GoogleEventRef,
): Promise<GoogleCalendarEventRecord | null> {
  const raw = await requestJson({
    connection,
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
    label: "event lookup",
    allowNotFound: true,
  });
  if (raw === null || raw === undefined) return null;
  return eventResponse(raw, ref.eventId);
}

export async function getGoogleCalendarEvent(input: {
  eventId: string;
}): Promise<CalendarEvent> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const access = await getCalendarAccess(connection, ref.calendarId);
  if (access.id !== ref.calendarId) {
    fail("Google Calendar did not confirm the requested event calendar.", {
      errorCode: "google_calendar_event_source_unverified",
      statusCode: 409,
    });
  }
  const [source, event] = await Promise.all([
    listCalendarSourcesForSingleRef(ref, connection, access.role),
    getGoogleEventOrNull(connection, ref),
  ]);
  if (!event)
    fail("Google Calendar no longer has this event.", {
      errorCode: "google_calendar_event_not_found",
      statusCode: 404,
    });
  return mapGoogleEvent(event, source, connection);
}

/** The by-id read that reports a record the provider no longer has as null instead of failing. */
export async function getGoogleCalendarEventOrNull(input: {
  eventId: string;
}): Promise<CalendarEvent | null> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const access = await getCalendarAccess(connection, ref.calendarId);
  if (access.id !== ref.calendarId)
    fail("Google Calendar did not confirm the requested event calendar.", {
      errorCode: "google_calendar_event_source_unverified",
      statusCode: 409,
    });
  // The permission lookup already returned this calendar's list entry; re-reading the whole
  // calendar list (up to 20 pages) for one event made the agent's by-id read slow enough to be
  // interrupted, and its write readbacks with it.
  const event = await getGoogleEventOrNull(connection, ref);
  if (!event) return null;
  const source = mapCalendar(access.entry, connection).source;
  return mapGoogleEvent(
    event,
    { ...source, accessRole: access.role, readOnly: access.readOnly },
    connection,
  );
}

// The recurrence rule lives on the series parent; an occurrence only names it.
function currentEtag(event: { etag?: unknown }): string | undefined {
  return typeof event.etag === "string" && event.etag ? event.etag : undefined;
}

type GoogleSeriesException = {
  originalStartAt: string;
  status: "cancelled" | "confirmed";
  startAt?: string;
};

function eventTimeValue(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const raw = value.dateTime ?? value.date;
  return typeof raw === "string" ? raw : null;
}

export async function getGoogleEventSeries(input: {
  eventId: string;
  includeOccurrences?: boolean;
}): Promise<{
  recurrence: string[] | null;
  startAt?: string;
  exceptions?: GoogleSeriesException[];
  occurrences?: string[];
  occurrencesTruncated?: boolean;
  exceptionsTruncated?: boolean;
}> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const current = await getGoogleEvent(connection, ref);
  const seriesId =
    typeof current.recurringEventId === "string"
      ? current.recurringEventId
      : Array.isArray(current.recurrence)
        ? ref.eventId
        : null;
  if (!seriesId) return { recurrence: null };
  const parent =
    seriesId === ref.eventId
      ? current
      : await getGoogleEvent(connection, { ...ref, eventId: seriesId });
  if (
    !Array.isArray(parent.recurrence) ||
    !parent.recurrence.every((line) => typeof line === "string")
  ) {
    throw new Error("Google Calendar returned an unreadable recurring series.");
  }
  const { items, truncated } = await requestCollection({
    connection,
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(seriesId)}/instances`,
    query: {
      maxResults: 250,
      showDeleted: true,
      fields: "nextPageToken,items(id,status,start,originalStartTime)",
    },
    itemsPath: "items",
    label: "series occurrences",
    action: "series-exceptions",
    maxPages: 4,
    allowTruncatedPagination: true,
  });
  const exceptions: GoogleSeriesException[] = [];
  const occurrences: string[] | undefined = input.includeOccurrences
    ? []
    : undefined;
  for (const item of items) {
    const originalStartAt = isRecord(item)
      ? eventTimeValue(item.originalStartTime)
      : null;
    if (!isRecord(item) || !originalStartAt) {
      throw new Error("Google Calendar returned an unreadable occurrence.");
    }
    if (item.status === "cancelled") {
      exceptions.push({ originalStartAt, status: "cancelled" });
      continue;
    }
    const startAt = eventTimeValue(item.start);
    if (!startAt) {
      throw new Error("Google Calendar returned an unreadable occurrence.");
    }
    occurrences?.push(startAt);
    if (Date.parse(startAt) !== Date.parse(originalStartAt)) {
      exceptions.push({ originalStartAt, status: "confirmed", startAt });
    }
  }
  const startAt = parent.start?.dateTime ?? parent.start?.date;
  return {
    recurrence: parent.recurrence,
    ...(startAt ? { startAt } : {}),
    exceptions,
    ...(occurrences
      ? {
          occurrences: occurrences.sort(
            (a, b) => Date.parse(a) - Date.parse(b),
          ),
          ...(truncated ? { occurrencesTruncated: true } : {}),
        }
      : {}),
    ...(truncated ? { exceptionsTruncated: true } : {}),
  };
}

function instanceStartMs(value: unknown): number | null {
  if (!isRecord(value) || !isRecord(value.start)) return null;
  const raw = value.start.dateTime ?? value.start.date;
  if (typeof raw !== "string") return null;
  const ms = Date.parse(value.start.dateTime ? raw : `${raw}T00:00:00Z`);
  return Number.isFinite(ms) ? ms : null;
}

// Neighbouring occurrence of a recurring series; null at either end.
export async function getGoogleAdjacentInstance(input: {
  eventId: string;
  direction: "before" | "after";
}): Promise<{ eventId: string; startAt: string } | null> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId, {
    actionFailure: true,
  });
  assertCalendarAccountBinding(connection, ref.accountId);
  const current = await getGoogleEvent(connection, ref);
  if (typeof current.recurringEventId !== "string") return null;
  const pivot = instanceStartMs(current);
  if (pivot === null) {
    throw new Error("Google Calendar returned an unreadable occurrence.");
  }
  const after = input.direction === "after";
  const { items } = await requestCollection({
    connection,
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(current.recurringEventId)}/instances`,
    query: {
      maxResults: after ? 10 : 250,
      fields: "nextPageToken,items(id,status,start)",
      ...(after
        ? { timeMin: new Date(pivot + 1000).toISOString() }
        : { timeMax: new Date(pivot).toISOString() }),
    },
    itemsPath: "items",
    label: "series occurrences",
    action: "series-occurrences",
    maxPages: after ? 1 : 12,
    allowTruncatedPagination: after,
  });
  let best: { id: string; ms: number } | null = null;
  for (const item of items) {
    if (isRecord(item) && item.status === "cancelled") continue;
    const ms = instanceStartMs(item);
    if (!isRecord(item) || ms === null || typeof item.id !== "string") {
      throw new Error("Google Calendar returned an unreadable occurrence.");
    }
    if (after ? ms <= pivot : ms >= pivot) continue;
    if (!best || (after ? ms < best.ms : ms > best.ms)) {
      best = { id: item.id, ms };
    }
  }
  if (!best) return null;
  return {
    eventId: makeGoogleEventId({ ...ref, eventId: best.id }),
    startAt: new Date(best.ms).toISOString(),
  };
}

export async function inviteGoogleEventParticipants(input: {
  eventId: string;
  emails: string[];
  sendUpdates?: "all" | "externalOnly" | "none";
}): Promise<CalendarEvent> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  const access = await requireWritableCalendar(connection, ref.calendarId);
  const current = await getGoogleEvent(connection, ref);
  const prepared = prepareGuestInvitation(current, ref.accountId, input.emails);
  const source = mapCalendar(
    { ...access, accessRole: access.role },
    connection,
  ).source;
  if (prepared.attendees.length === current.attendees?.length)
    return mapWrittenGoogleEvent(current, source, connection, false);
  const saved = eventResponse(
    await requestJson({
      connection,
      method: "PATCH",
      path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
      headers: { "If-Match": prepared.etag },
      query: {
        sendUpdates: input.sendUpdates ?? "all",
      },
      body: { attendees: prepared.attendees },
      label: "event participant invitation",
      actionFailure: true,
      eventWrite: true,
    }),
    ref.eventId,
    true,
  );
  const result = mapWrittenGoogleEvent(saved, source, connection, false);
  if (
    result.attendeesOmitted ||
    !result.attendees ||
    prepared.attendees.some(
      (attendee) =>
        !result.attendees?.some(
          (value) =>
            normalizeGoogleEmail(value.email) ===
            normalizeGoogleEmail(attendee.email),
        ),
    )
  )
    return unverifiedEventWrite("participant_invitation");
  return result;
}

async function listCancelledOccurrences(
  connection: WorkspaceConnectionRecord,
  seriesRef: GoogleEventRef,
): Promise<Array<{ eventId: string; startAt: string }>> {
  const { items } = await requestCollection({
    connection,
    path: `/calendars/${encodePathSegment(seriesRef.calendarId)}/events/${encodePathSegment(seriesRef.eventId)}/instances`,
    query: {
      showDeleted: true,
      maxResults: 250,
      fields: "nextPageToken,items(id,status,start,originalStartTime)",
    },
    itemsPath: "items",
    label: "cancelled occurrences",
    action: "cancelled-occurrences",
    maxPages: 2,
    allowTruncatedPagination: true,
  });
  const found: Array<{ eventId: string; startAt: string }> = [];
  for (const item of items) {
    if (!isRecord(item) || item.status !== "cancelled") continue;
    if (typeof item.id !== "string") continue;
    const start = isRecord(item.originalStartTime)
      ? item.originalStartTime
      : item.start;
    const startAt = isRecord(start)
      ? (start.dateTime ?? start.date)
      : undefined;
    if (typeof startAt !== "string") continue;
    found.push({
      eventId: makeGoogleEventId({ ...seriesRef, eventId: item.id }),
      startAt,
    });
  }
  return found;
}

/**
 * Restore one cancelled Google Calendar event instance by its exact id.
 *
 * Google keeps a deleted occurrence as a cancelled record; its `status` is writable, which is the
 * documented way back for a single instance (the web Trash path is not exposed to every account).
 * The guard is the provider's own state: only a record this read reports as `cancelled` is written,
 * so a typo, a live event or another calendar cannot be "restored" by accident, and the caller must
 * pass the exact event id it read.
 */
export async function restoreGoogleCalendarEvent(input: {
  eventId: string;
}): Promise<CalendarEvent> {
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  invalidateSharedEventReads(makeGoogleCalendarId(ref));
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  const access = await requireWritableCalendar(connection, ref.calendarId);
  // The provider will not always hand the record back: a deleted master answers 404/410 while its
  // occurrences still exist. Refuse with a typed answer instead of a generic 500, and never PATCH a
  // record whose cancelled state could not be confirmed first.
  const current = await getGoogleEventOrNull(connection, ref);
  if (!current) {
    // A modified occurrence that was then deleted can answer the by-id read 404/410 while its
    // series still lists it as cancelled. The series' own showDeleted listing is the provider's
    // confirmation in that case; without it nothing is written.
    const seriesId = recurringSeriesIdOf(ref.eventId);
    const cancelled = seriesId
      ? (
          await listCancelledOccurrences(connection, {
            ...ref,
            eventId: seriesId,
          })
        ).some(
          (occurrence) =>
            occurrence.eventId === makeGoogleEventId(ref) ||
            occurrence.eventId === input.eventId,
        )
      : false;
    if (!cancelled)
      fail(
        "Google Calendar no longer returns this event, so it cannot be confirmed as cancelled and was not restored.",
        {
          errorCode: "google_calendar_event_not_restorable",
          statusCode: 409,
        },
      );
    return patchRestoredGoogleEvent({ connection, ref, access });
  }
  // A series id reads as a live record, so the guard below would only say "not cancelled" and leave
  // the caller with no way to find the occurrence it meant. Name the cancelled occurrences instead.
  if (current.status !== "cancelled" && Array.isArray(current.recurrence))
    fail(
      "This is a recurring series, not a cancelled occurrence. Restore one of its cancelled occurrences by that occurrence's event id.",
      {
        errorCode: "google_calendar_restore_target_is_series",
        statusCode: 409,
        details: {
          cancelledOccurrences: await listCancelledOccurrences(connection, ref),
        },
      },
    );
  if (current.status !== "cancelled")
    fail("Only a cancelled Google Calendar event can be restored.", {
      errorCode: "google_calendar_event_not_cancelled",
      statusCode: 409,
    });
  return patchRestoredGoogleEvent({
    connection,
    ref,
    access,
    readEtag: currentEtag(current),
  });
}

/** `<seriesId>_<start>` is Google's id for one occurrence; null when the id has no such suffix. */
function recurringSeriesIdOf(eventId: string): string | null {
  const match = /^(.+)_\d{8}(?:T\d{6}Z)?$/.exec(eventId);
  return match?.[1] ?? null;
}

async function patchRestoredGoogleEvent(input: {
  connection: WorkspaceConnectionRecord;
  ref: GoogleEventRef;
  access: Awaited<ReturnType<typeof requireWritableCalendar>>;
  readEtag?: string | undefined;
}): Promise<CalendarEvent> {
  const { connection, ref, access, readEtag } = input;
  const saved = eventResponse(
    await requestJson({
      connection,
      method: "PATCH",
      path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
      ...(readEtag ? { headers: { "If-Match": readEtag } } : {}),
      query: { sendUpdates: "none" },
      body: { status: "confirmed" },
      label: "event restore",
      actionFailure: true,
      eventWrite: true,
    }),
    ref.eventId,
    true,
  );
  return mapWrittenGoogleEvent(
    saved,
    mapCalendar({ ...access, accessRole: access.role }, connection).source,
    connection,
    false,
  );
}

type GoogleCalendarUpdateInput = {
  eventId: string;
  eventType?: CalendarEventUpdateType;
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  recurrenceScope?: "all" | "following";
  ifMatch?: string;
  calendarId?: string;
  title?: string;
  expectedTitles?: string[];
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  location?: string;
  description?: string;
  colorId?: GoogleEventColorId | null;
  timeZone?: string;
  recurrence?: string[];
  attendees?: CalendarEventAttendeeInput[];
  selfResponseStatus?: "accepted" | "declined" | "tentative";
  selfResponseComment?: string;
  /** "all" also writes the answer on the series parent, so the series carries it. */
  responseScope?: "single" | "all";
  selfResponse?: "accepted" | "declined" | "tentative";
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  conferenceAction?: CalendarEventConferenceAction;
  customConferenceUrl?: string;
  customConferenceName?: string;
  attachments?: Array<{ url: string; title: string }>;
  sendUpdates?: CalendarEventGuestUpdateMode | undefined;
  refuseSeriesParentMove?: boolean;
};

export async function updateGoogleCalendarEvent(
  input: GoogleCalendarUpdateInput,
): Promise<CalendarEvent> {
  return updateGoogleCalendarEventImpl(input, false);
}

async function updateGoogleCalendarEventImpl(
  input: GoogleCalendarUpdateInput,
  verifiedSeriesMove: boolean,
): Promise<CalendarEvent> {
  const writtenCalendar = decodeGoogleEventId(input.eventId);
  if (writtenCalendar)
    invalidateSharedEventReads(makeGoogleCalendarId(writtenCalendar));
  if (input.calendarId) invalidateSharedEventReads(input.calendarId);
  if (input.colorId != null && !isGoogleEventColorId(input.colorId)) {
    throw new Error("Unsupported event color id.");
  }
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const target = input.calendarId
    ? decodeGoogleCalendarId(input.calendarId)
    : null;
  if (
    input.calendarId &&
    (!target ||
      target.connectionId !== ref.connectionId ||
      target.accountId !== ref.accountId)
  ) {
    fail("Choose a calendar in the same connected Google account.", {
      errorCode: "google_calendar_move_account_mismatch",
      statusCode: 422,
    });
  }
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  const [access, current] = await Promise.all([
    requireWritableCalendar(connection, ref.calendarId),
    getGoogleEvent(connection, ref),
  ]);
  const { expectedTitles, ...changes } = input;
  input = changes;
  if (expectedTitles && input.title !== undefined) {
    if (
      isEventTitleOverwrite(current.summary ?? "", expectedTitles, input.title)
    )
      refuseEventTitleOverwrite();
    const etag = currentEtag(current);
    if (etag && !input.recurrenceScope) input.ifMatch ??= etag;
  }
  // The same rule the create path enforces: a status event only exists on a primary calendar, so a
  // type change onto one is refused here rather than left to the provider's 400.
  if (
    (input.eventType === "focusTime" || input.eventType === "outOfOffice") &&
    !access.primary
  ) {
    fail(
      "Focus time and out-of-office events are only supported on primary calendars.",
      {
        errorCode: "google_calendar_status_event_requires_primary_calendar",
        statusCode: 400,
      },
    );
  }
  if (
    !verifiedSeriesMove &&
    !input.recurrenceScope &&
    (input.startAt !== undefined ||
      input.endAt !== undefined ||
      input.allDay !== undefined) &&
    current.recurrence?.length &&
    !current.recurringEventId
  ) {
    const currentSeriesStart = googleDateValue(current.start, "start");
    const currentSeriesEnd = googleDateValue(current.end, "end");
    const seriesTimeMoves =
      (input.startAt !== undefined &&
        googleScheduleValueDiffers(
          input.startAt,
          currentSeriesStart.value,
          currentSeriesStart.allDay,
        )) ||
      (input.endAt !== undefined &&
        googleScheduleValueDiffers(
          input.endAt,
          currentSeriesEnd.value,
          currentSeriesEnd.allDay,
        )) ||
      (input.allDay !== undefined &&
        input.allDay !== currentSeriesStart.allDay);
    if (seriesTimeMoves)
      fail(
        "This is the id of a whole recurring series. Moving it would reschedule every occurrence. Use the id of the single occurrence to move only that one, or pass recurrenceScope to move the series on purpose.",
        {
          errorCode: "google_calendar_series_move_requires_scope",
          statusCode: 422,
        },
      );
  }
  if (target && target.calendarId !== ref.calendarId) {
    if (
      (current.eventType && current.eventType !== "default") ||
      current.recurringEventId ||
      (current.recurrence?.length && current.organizer?.self !== true)
    ) {
      fail(
        "Only standard events or whole series on their organizer calendar can move.",
        {
          errorCode: "google_calendar_move_unsupported",
          statusCode: 422,
        },
      );
    }
    const currentStart = googleDateValue(current.start, "start");
    const currentEnd = googleDateValue(current.end, "end");
    const sameTime = (value: unknown, expected: typeof currentStart) =>
      typeof value === "string" &&
      (expected.allDay
        ? value.slice(0, 10) === expected.date
        : Date.parse(value) === Date.parse(expected.value));
    const unchanged: Record<string, (value: unknown) => boolean> = {
      title: (value) => value === (current.summary ?? "").trim(),
      location: (value) => value === (current.location ?? "").trim(),
      description: (value) => value === (current.description ?? "").trim(),
      startAt: (value) => sameTime(value, currentStart),
      endAt: (value) => sameTime(value, currentEnd),
      allDay: (value) => value === currentStart.allDay,
      timeZone: (value) => value === currentStart.timeZone,
      recurrenceScope: (value) =>
        value === "all" && Boolean(current.recurrence?.length),
    };
    if (
      Object.entries(input).some(
        ([key, value]) =>
          value !== undefined &&
          ![
            "ownerEmail",
            "eventId",
            "calendarId",
            "ifMatch",
            "sendUpdates",
            "refuseSeriesParentMove",
          ].includes(key) &&
          !unchanged[key]?.(value),
      )
    ) {
      fail("Save other event changes before moving it to another calendar.", {
        errorCode: "google_calendar_move_requires_separate_edits",
        statusCode: 422,
      });
    }
    const destination = await requireWritableCalendar(
      connection,
      target.calendarId,
    );
    const etag = input.ifMatch ?? currentEtag(current);
    if (!etag) {
      fail("The event version could not be verified. Refresh and try again.", {
        errorCode: "google_calendar_move_version_unverified",
        statusCode: 409,
      });
    }
    const moved = eventResponse(
      await requestJson({
        connection,
        method: "POST",
        path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}/move`,
        headers: { "If-Match": etag },
        query: {
          destination: target.calendarId,
          sendUpdates: input.sendUpdates ?? "none",
        },
        label: "event calendar move",
        actionFailure: true,
        eventWrite: true,
      }),
      ref.eventId,
      true,
    );
    return mapWrittenGoogleEvent(
      moved,
      mapCalendar({ ...destination, accessRole: destination.role }, connection)
        .source,
      connection,
    );
  }
  if (input.selfResponse !== undefined) {
    if (
      Object.entries(input).some(
        ([key, value]) =>
          value !== undefined &&
          !["ownerEmail", "eventId", "selfResponse"].includes(key),
      )
    ) {
      throw new Error("A response update cannot include other event changes.");
    }
    const self = current.attendees?.filter(
      (attendee) => isRecord(attendee) && attendee.self === true,
    );
    const email =
      self?.length === 1 ? normalizeGoogleEmail(self[0]?.email) : null;
    if (!email || !self?.[0])
      throw new Error("Google Calendar could not verify your invitation.");
    const savedSelf = self[0] as Record<string, unknown>;
    const readEtag = currentEtag(current);
    const saved = eventResponse(
      await requestJson({
        connection,
        method: "PATCH",
        path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
        ...(readEtag ? { headers: { "If-Match": readEtag } } : {}),
        query: { sendUpdates: "none" },
        body: {
          attendeesOmitted: true,
          attendees: [
            {
              email,
              ...(typeof savedSelf.displayName === "string"
                ? { displayName: savedSelf.displayName }
                : {}),
              ...(typeof savedSelf.optional === "boolean"
                ? { optional: savedSelf.optional }
                : {}),
              ...(typeof savedSelf.comment === "string"
                ? { comment: savedSelf.comment }
                : {}),
              ...(typeof savedSelf.additionalGuests === "number"
                ? { additionalGuests: savedSelf.additionalGuests }
                : {}),
              responseStatus: input.selfResponse,
            },
          ],
        },
        label: "invitation response",
        actionFailure: true,
        eventWrite: true,
      }),
      ref.eventId,
      true,
    );
    return mapWrittenGoogleEvent(
      saved,
      mapCalendar({ ...access, accessRole: access.role }, connection).source,
      connection,
      false,
    );
  }
  if (
    current.recurringEventId &&
    !input.recurrenceScope &&
    current.eventType !== "birthday" &&
    input.recurrence !== undefined
  ) {
    // The rule belongs to the series parent. Save the occurrence first: a
    // rule change can replace its instances.
    const { recurrence, ...occurrenceFields } = input;
    const occurrenceChanged = Object.entries(occurrenceFields).some(
      ([key, value]) =>
        value !== undefined &&
        !["eventId", "calendarId", "sendUpdates", "ifMatch"].includes(key),
    );
    const saved = occurrenceChanged
      ? await updateGoogleCalendarEvent(occurrenceFields)
      : mapWrittenGoogleEvent(
          current,
          mapCalendar({ ...access, accessRole: access.role }, connection)
            .source,
          connection,
          false,
        );
    await updateGoogleCalendarEvent({
      eventId: makeGoogleEventId({ ...ref, eventId: current.recurringEventId }),
      recurrence,
      sendUpdates: input.sendUpdates,
    });
    return saved;
  }
  if (
    input.recurrenceScope === "all" &&
    current.recurrence?.length &&
    !current.recurringEventId &&
    (input.startAt !== undefined ||
      input.endAt !== undefined ||
      input.allDay !== undefined)
  ) {
    delete input.recurrenceScope;
    const etag = currentEtag(current);
    if (etag) input.ifMatch ??= etag;
  }
  let selfResponseAttendee: Record<string, unknown> | undefined;
  if (
    input.selfResponseComment !== undefined &&
    input.selfResponseStatus === undefined
  ) {
    throw new Error("Choose a response when updating your note.");
  }
  if (input.selfResponseStatus !== undefined) {
    if (input.attendees !== undefined) {
      throw new Error(
        "Update your response separately from guest list changes.",
      );
    }
    const self =
      current.attendees?.filter(
        (attendee) =>
          isRecord(attendee) &&
          attendee.self === true &&
          normalizeGoogleEmail(attendee.email) ===
            normalizeGoogleEmail(ref.accountId),
      ) ?? [];
    if (
      self.length !== 1 ||
      !isRecord(self[0]) ||
      typeof self[0].email !== "string"
    ) {
      throw new Error(
        "Google Calendar could not verify your attendee response.",
      );
    }
    selfResponseAttendee = {
      email: self[0].email,
      ...(typeof self[0].displayName === "string"
        ? { displayName: self[0].displayName }
        : {}),
      ...(typeof self[0].optional === "boolean"
        ? { optional: self[0].optional }
        : {}),
      ...(typeof self[0].comment === "string"
        ? { comment: self[0].comment }
        : {}),
      ...(typeof self[0].additionalGuests === "number"
        ? { additionalGuests: self[0].additionalGuests }
        : {}),
    };
  }
  if (
    input.attendees !== undefined ||
    (input.sendUpdates !== undefined && input.sendUpdates !== "none")
  ) {
    currentEventAttendeeEmails(current);
  }
  const currentStart = googleDateValue(current.start, "start");
  const currentEnd = googleDateValue(current.end, "end");
  if (
    input.recurrenceScope &&
    (input.recurrence !== undefined || input.timeZone !== undefined)
  ) {
    return updateGoogleSeriesRuleOrZone({
      input,
      ref,
      connection,
      access,
      current,
      currentStart,
      currentEnd,
    });
  }
  if (
    input.recurrenceScope &&
    input.startAt === undefined &&
    input.endAt === undefined
  ) {
    const allowed = [
      "ownerEmail",
      "eventId",
      "recurrenceScope",
      ...SERIES_EDITABLE_FIELD_KEYS,
      "sendUpdates",
    ];
    if (
      !current.recurringEventId ||
      Object.entries(input).some(
        ([key, value]) => value !== undefined && !allowed.includes(key),
      )
    )
      throw new Error("Choose an occurrence and editable series fields.");
    const parentRef = { ...ref, eventId: current.recurringEventId };
    const parent = await getGoogleEvent(connection, parentRef);
    if (
      !Array.isArray(parent.recurrence) ||
      !parent.recurrence.length ||
      !parent.recurrence.every((line) => typeof line === "string") ||
      !parent.etag?.trim() ||
      parent.recurringEventId !== undefined ||
      parent.status === "cancelled"
    )
      throw new Error(
        "The event series could not be verified. Refresh and try again.",
      );
    const fields = extractSeriesEditableFields(input);
    if (!Object.keys(fields).length)
      throw new Error("Choose a field to update.");
    if (input.recurrenceScope === "following") {
      const parentStart = googleDateValue(parent.start, "start");
      const allDay = currentStart.allDay && currentEnd.allDay;
      if (
        currentStart.allDay !== currentEnd.allDay ||
        parentStart.allDay !== allDay ||
        (!allDay &&
          (!currentStart.timeZone ||
            currentEnd.timeZone !== currentStart.timeZone))
      )
        throw new Error(
          "Choose a timed occurrence to update following events.",
        );
      return splitGoogleRecurringEvent({
        connection,
        ref,
        current,
        parent,
        access,
        startAt: currentStart.value,
        endAt: currentEnd.value,
        timeZone: allDay ? "UTC" : currentStart.timeZone!,
        allDay,
        parentStart: parentStart.value,
        sendUpdates: input.sendUpdates,
        fields,
      });
    }
    return updateGoogleCalendarEvent({
      eventId: makeGoogleEventId(parentRef),
      ...fields,
      sendUpdates: input.sendUpdates,
      ifMatch: parent.etag,
    });
  }
  if (
    input.recurrenceScope === "all" ||
    input.recurrenceScope === "following"
  ) {
    const allDay = currentStart.allDay && currentEnd.allDay;
    const allowed = [
      "ownerEmail",
      "eventId",
      "recurrenceScope",
      "startAt",
      "endAt",
      "allDay",
      "sendUpdates",
      ...SERIES_EDITABLE_FIELD_KEYS,
    ];
    if (
      !current.recurringEventId ||
      current.recurringEventId === ref.eventId ||
      !input.startAt ||
      !input.endAt ||
      currentStart.allDay !== currentEnd.allDay ||
      (!allDay &&
        (!currentStart.timeZone ||
          currentStart.timeZone !== currentEnd.timeZone)) ||
      Object.entries(input).some(
        ([key, value]) => value !== undefined && !allowed.includes(key),
      ) ||
      (input.allDay !== undefined && input.allDay !== allDay)
    ) {
      throw new Error(
        "Choose a timed occurrence and a same-day time change for a series move.",
      );
    }
    const parentRef = { ...ref, eventId: current.recurringEventId };
    const parent = await getGoogleEvent(connection, parentRef);
    const parentStart = googleDateValue(parent.start, "start");
    const parentEnd = googleDateValue(parent.end, "end");
    if (
      !Array.isArray(parent.recurrence) ||
      parent.recurrence.length === 0 ||
      !parent.recurrence.every((line) => typeof line === "string") ||
      typeof parent.etag !== "string" ||
      !parent.etag.trim() ||
      parent.recurringEventId !== undefined ||
      parentStart.allDay !== allDay ||
      parentEnd.allDay !== allDay ||
      (!allDay &&
        (parentStart.timeZone !== currentStart.timeZone ||
          parentEnd.timeZone !== currentStart.timeZone))
    ) {
      throw new Error(
        "The event series could not be verified. Refresh and try again.",
      );
    }
    const recurrenceLine = parent.recurrence[0];
    if (
      parent.recurrence.length !== 1 ||
      recurrenceLine === undefined ||
      !/^RRULE:/i.test(recurrenceLine) ||
      /(?:^|;)(?:BYHOUR|BYMINUTE|BYSECOND)=/i.test(recurrenceLine)
    ) {
      throw new Error(
        "Moving this series is not supported for its recurrence rule.",
      );
    }
    const fields = extractSeriesEditableFields(input);
    const hasFields = Object.keys(fields).length > 0;
    if (input.recurrenceScope === "following") {
      return splitGoogleRecurringEvent({
        connection,
        ref,
        current,
        parent,
        access,
        startAt: input.startAt,
        endAt: input.endAt,
        timeZone: allDay ? "UTC" : currentStart.timeZone!,
        allDay,
        ...(hasFields ? { fields } : {}),
        sendUpdates: input.sendUpdates,
        parentStart: parentStart.value,
      });
    }
    const times = recurringSeriesMoveTimes({
      parentStart: parentStart.value,
      parentEnd: parentEnd.value,
      instanceStart: currentStart.value,
      instanceEnd: currentEnd.value,
      newStart: input.startAt,
      newEnd: input.endAt,
      timeZone: allDay ? "UTC" : currentStart.timeZone!,
      allDay,
      recurrence: parent.recurrence as string[],
    });
    return updateGoogleCalendarEventImpl(
      {
        eventId: makeGoogleEventId(parentRef),
        ...times,
        ...fields,
        ...(allDay ? { allDay: true } : {}),
        sendUpdates: input.sendUpdates,
        ifMatch: parent.etag,
      },
      true,
    );
  }
  if (
    input.allDay !== undefined &&
    input.allDay !== currentStart.allDay &&
    (input.startAt === undefined || input.endAt === undefined)
  ) {
    fail("Provide start and end times when changing all-day status.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const startAt = input.startAt ?? currentStart.value;
  const endAt = input.endAt ?? currentEnd.value;
  const timeZone = input.timeZone ?? currentStart.timeZone;
  const endTimeZone =
    input.timeZone !== undefined && input.timeZone !== currentStart.timeZone
      ? input.timeZone
      : currentEnd.timeZone;
  const timingChanged =
    input.startAt !== undefined ||
    input.endAt !== undefined ||
    input.allDay !== undefined ||
    input.timeZone !== undefined ||
    input.recurrence !== undefined;
  // As on read, equal timed endpoints mean an unspecified end. A metadata
  // edit leaves that interval out of the patch. Validate every timing edit.
  const unspecifiedEnd =
    !currentStart.allDay &&
    !currentEnd.allDay &&
    currentStart.value === currentEnd.value &&
    current.eventType !== "birthday";
  if (timingChanged || !unspecifiedEnd)
    validateEventRange(startAt, endAt, timeZone, endTimeZone);
  if (current.eventType === "birthday") {
    if (
      (input.allDay !== undefined && input.allDay !== true) ||
      input.location?.trim() ||
      input.description?.trim() ||
      input.timeZone !== undefined ||
      input.attendees !== undefined ||
      input.selfResponseStatus !== undefined ||
      input.conferenceAction !== undefined ||
      input.attachments !== undefined ||
      (input.transparency !== undefined &&
        input.transparency !== "transparent") ||
      (input.visibility !== undefined && input.visibility !== "private")
    ) {
      throw new Error(
        "Birthday events support only a title, date, annual recurrence, visibility, availability, and reminders.",
      );
    }
    const birthdayStart = input.startAt ?? currentStart.date ?? startAt;
    const birthdayEnd = input.endAt ?? currentEnd.date ?? endAt;
    const startDate = dateOnly(birthdayStart, "start date");
    const expectedRecurrence = birthdayRecurrence(startDate);
    if (
      input.recurrence !== undefined &&
      (input.recurrence.length !== 1 ||
        input.recurrence[0] !== expectedRecurrence[0])
    ) {
      throw new Error(
        "Birthday events must repeat annually on the event date.",
      );
    }
    const body = birthdayEventWriteBody(
      {
        title: input.title ?? current.summary,
        startAt: birthdayStart,
        endAt: birthdayEnd,
        allDay: true,
        recurrence: expectedRecurrence,
        transparency: "transparent",
        visibility: "private",
        remindersUseDefault: input.remindersUseDefault,
        reminders: input.reminders,
        colorId: input.colorId,
      },
      false,
    );
    // Google refuses any write to one birthday occurrence (eventTypeRestriction)
    // and lets a birthday change only its title, date, colour and reminders, so
    // the write goes to the series and the date moves only when it changed.
    const seriesId =
      current.recurringEventId && current.recurringEventId !== ref.eventId
        ? current.recurringEventId
        : ref.eventId;
    const dateMoved =
      startDate !== dateOnly(currentStart.date ?? startAt, "start date");
    const seriesBody: Record<string, unknown> = { summary: body.summary };
    if (seriesId === ref.eventId || dateMoved) {
      seriesBody.start = body.start;
      seriesBody.end = body.end;
    }
    if ("colorId" in body) seriesBody.colorId = body.colorId;
    if ("reminders" in body) seriesBody.reminders = body.reminders;
    const written = eventResponse(
      await requestJson({
        connection,
        method: "PATCH",
        path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(seriesId)}`,
        query: {
          sendUpdates: input.sendUpdates ?? "none",
        },
        body: seriesBody,
        label: "birthday update",
        actionFailure: true,
        eventWrite: true,
      }),
      seriesId,
      true,
    );
    const saved =
      seriesId === ref.eventId || dateMoved
        ? written
        : await getGoogleEvent(connection, ref);
    const source = mapCalendar(
      { ...access, accessRole: access.role },
      connection,
    ).source;
    return mapWrittenGoogleEvent(
      saved,
      source,
      connection,
      input.colorId === null,
    );
  }
  const body = eventWriteBody({
    title: input.title,
    ...(timingChanged
      ? {
          startAt,
          endAt,
          allDay: input.allDay ?? currentStart.allDay,
          timeZone,
          startTimeZone: input.timeZone ?? currentStart.timeZone,
          endTimeZone,
        }
      : {}),
    location: input.location,
    description: input.description,
    colorId: input.colorId,
    eventType: input.eventType,
    autoDeclineMode: input.autoDeclineMode,
    recurrence: input.recurrence,
    attendees: input.attendees,
    transparency: input.transparency,
    visibility: input.visibility,
    remindersUseDefault: input.remindersUseDefault,
    reminders: input.reminders,
    conferenceAction: input.conferenceAction,
    customConferenceUrl: input.customConferenceUrl,
    customConferenceName: input.customConferenceName,
    attachments: input.attachments,
  });
  if (input.responseScope !== undefined) {
    if (!input.selfResponseStatus) {
      throw new Error("Choose a response when choosing how far it applies.");
    }
    if (
      input.responseScope === "all" &&
      !current.recurringEventId &&
      !current.recurrence?.length
    ) {
      throw new Error(
        "Only an occurrence of a series can answer for the whole series.",
      );
    }
  }
  if (selfResponseAttendee && input.selfResponseStatus) {
    body.attendeesOmitted = true;
    body.attendees = [
      {
        ...selfResponseAttendee,
        responseStatus: input.selfResponseStatus,
        ...(input.selfResponseComment !== undefined
          ? { comment: input.selfResponseComment }
          : {}),
      },
    ];
  }
  if (input.attendees && Array.isArray(body.attendees)) {
    const existing = new Map(
      (current.attendees ?? []).map((attendee) => [
        normalizeGoogleEmail(attendee.email),
        attendee,
      ]),
    );
    body.attendees = body.attendees.map((attendee) => {
      const previous = existing.get(normalizeGoogleEmail(attendee.email));
      return {
        ...(typeof previous?.resource === "boolean"
          ? { resource: previous.resource }
          : {}),
        ...(typeof previous?.comment === "string"
          ? { comment: previous.comment }
          : {}),
        ...(typeof previous?.additionalGuests === "number"
          ? { additionalGuests: previous.additionalGuests }
          : {}),
        ...attendee,
      };
    });
  }
  if (
    input.allDay !== undefined &&
    input.allDay !== currentStart.allDay &&
    isRecord(body.start) &&
    isRecord(body.end)
  ) {
    const obsoleteField = input.allDay ? "dateTime" : "date";
    body.start = { ...body.start, [obsoleteField]: null };
    body.end = { ...body.end, [obsoleteField]: null };
  }
  if (Object.keys(body).length === 0) {
    throw new Error("Provide at least one event field to update.");
  }
  const ifMatch =
    input.ifMatch ?? (selfResponseAttendee ? currentEtag(current) : undefined);
  const saved = eventResponse(
    await requestJson({
      connection,
      method: "PATCH",
      path: `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(ref.eventId)}`,
      ...(ifMatch ? { headers: { "If-Match": ifMatch } } : {}),
      query: {
        sendUpdates: input.sendUpdates ?? "none",
        conferenceDataVersion:
          input.conferenceAction || input.customConferenceUrl !== undefined
            ? 1
            : undefined,
        supportsAttachments: input.attachments !== undefined ? true : undefined,
      },
      body,
      label: "event update",
      actionFailure: true,
      eventWrite: true,
    }),
    ref.eventId,
    true,
  );
  if (
    input.responseScope === "all" &&
    input.selfResponseStatus &&
    current.recurringEventId
  ) {
    // An answer to a recurring series is written to the series parent as well as to the occurrence
    // it was opened from, because the parent is what every other occurrence reads its own answer
    // from.
    await updateGoogleCalendarEvent({
      eventId: makeGoogleEventId({
        ...ref,
        eventId: current.recurringEventId as string,
      }),
      selfResponseStatus: input.selfResponseStatus,
      ...(input.selfResponseComment !== undefined
        ? { selfResponseComment: input.selfResponseComment }
        : {}),
      // One notification per answer: the occurrence write carries it, and the
      // parent write only has to put the same answer on the series.
      sendUpdates: "none",
    });
  }
  const source = mapCalendar(
    { ...access, accessRole: access.role },
    connection,
  ).source;
  return mapWrittenGoogleEvent(
    saved,
    source,
    connection,
    input.colorId === null,
  );
}

function unsupportedSeriesCut(): never {
  fail("This series cannot be safely changed at the selected occurrence.", {
    errorCode: "google_calendar_series_cut_unsupported",
    statusCode: 422,
  });
}

function googleOccurrenceOriginalStart(
  current: Pick<GoogleCalendarEventRecord, "originalStartTime">,
  allDay: boolean,
): string | undefined {
  if (allDay) {
    const date = current.originalStartTime?.date;
    return typeof date === "string"
      ? `${dateOnly(date, "original start date")}T00:00:00.000Z`
      : undefined;
  }
  return current.originalStartTime?.dateTime;
}

async function verifyGoogleSeriesCut({
  connection,
  ref,
  current,
  parent,
  originalTime,
  timeZone,
  allDay = false,
  sendUpdates,
  carriesGuestsAndConference = false,
  preservesMasterInPlace = false,
  allowsLaterCancellations = false,
}: {
  connection: WorkspaceConnectionRecord;
  ref: GoogleEventRef;
  current: GoogleCalendarEventRecord;
  parent: GoogleCalendarEventRecord;
  originalTime: number;
  timeZone: string;
  allDay?: boolean;
  sendUpdates?: CalendarEventGuestUpdateMode | undefined;
  /** A split copies guests and the conference onto the successor; a plain truncation has no successor to carry them. */
  carriesGuestsAndConference?: boolean;
  preservesMasterInPlace?: boolean;
  allowsLaterCancellations?: boolean;
}): Promise<void> {
  const record: Record<string, unknown> = { ...parent };
  const unsupportedFields = preservesMasterInPlace
    ? []
    : [
        "attachments",
        "extendedProperties",
        ...(carriesGuestsAndConference
          ? []
          : ["conferenceData", "hangoutLink"]),
        "source",
        "gadget",
        "workingLocationProperties",
        "focusTimeProperties",
        "outOfOfficeProperties",
      ];
  const unattended = (event: GoogleCalendarEventRecord) =>
    !event.attendeesOmitted &&
    (event.attendees === undefined ||
      (Array.isArray(event.attendees) &&
        event.attendees.every(
          (attendee) =>
            isRecord(attendee) &&
            (carriesGuestsAndConference || attendee.self === true),
        )));
  if (
    parent.organizer?.self !== true ||
    !unattended(parent) ||
    !unattended(current) ||
    (!carriesGuestsAndConference &&
      sendUpdates !== undefined &&
      sendUpdates !== "none") ||
    [parent, current].some(
      (event) => event.eventType !== undefined && event.eventType !== "default",
    ) ||
    parent.endTimeUnspecified ||
    record.locked === true ||
    unsupportedFields.some((key) => record[key] != null) ||
    (!allDay &&
      current.originalStartTime?.timeZone !== undefined &&
      current.originalStartTime.timeZone !== timeZone) ||
    (allDay
      ? Date.parse(googleDateValue(current.start, "start").value) !==
        originalTime
      : parseGoogleDateTime(
          current.start?.dateTime ?? "",
          timeZone,
        ).getTime() !== originalTime)
  ) {
    unsupportedSeriesCut();
  }
  if (
    typeof parent.iCalUID !== "string" ||
    !parent.iCalUID.trim() ||
    current.iCalUID !== parent.iCalUID
  )
    unsupportedSeriesCut();
  const { items } = await requestCollection({
    connection,
    path: `/calendars/${encodePathSegment(ref.calendarId)}/events`,
    query: {
      iCalUID: parent.iCalUID,
      singleEvents: false,
      showDeleted: true,
      maxResults: 2500,
      fields:
        "nextPageToken,items(id,iCalUID,recurringEventId,originalStartTime,status)",
    },
    itemsPath: "items",
    label: "series exceptions",
    action: "series-exceptions",
  });
  let sawParent = false;
  for (const item of items) {
    if (!isRecord(item)) unsupportedSeriesCut();
    if (
      item.id === parent.id &&
      item.recurringEventId === undefined &&
      item.iCalUID === parent.iCalUID
    )
      sawParent = true;
    if (item.recurringEventId !== current.recurringEventId) continue;
    const instance = isRecord(item.originalStartTime)
      ? allDay
        ? item.originalStartTime.date
        : item.originalStartTime.dateTime
      : undefined;
    if (typeof instance !== "string") unsupportedSeriesCut();
    const timestamp = allDay
      ? Date.parse(`${dateOnly(instance, "original start date")}T00:00:00.000Z`)
      : parseGoogleDateTime(instance, timeZone).getTime();
    const laterCancellation =
      allowsLaterCancellations &&
      item.status === "cancelled" &&
      timestamp > originalTime;
    if (
      !Number.isFinite(timestamp) ||
      (timestamp >= originalTime && !laterCancellation)
    ) {
      unsupportedSeriesCut();
    }
  }
  if (!sawParent) unsupportedSeriesCut();
}

function seriesChangeRefusal(message: string, errorCode: string): never {
  fail(message, { errorCode, statusCode: 422 });
}

/**
 * "This and following events" with a new recurrence rule and/or time zone, and "all events" with
 * either. Following splits like a move does (prior master cut with UNTIL, version-conditioned, then
 * a successor series from the chosen occurrence); all patches the master directly.
 */
const SERIES_EDITABLE_FIELD_KEYS = [
  "title",
  "description",
  "location",
  "attachments",
  "colorId",
  "transparency",
  "visibility",
  "remindersUseDefault",
  "reminders",
  "attendees",
  "conferenceAction",
  "customConferenceUrl",
  "customConferenceName",
] as const;

function extractSeriesEditableFields(
  input: Parameters<typeof updateGoogleCalendarEvent>[0],
) {
  return {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined
      ? { description: input.description }
      : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    ...(input.attachments !== undefined
      ? { attachments: input.attachments }
      : {}),
    ...(input.colorId !== undefined ? { colorId: input.colorId } : {}),
    ...(input.transparency !== undefined
      ? { transparency: input.transparency }
      : {}),
    ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
    ...(input.remindersUseDefault !== undefined
      ? { remindersUseDefault: input.remindersUseDefault }
      : {}),
    ...(input.reminders !== undefined ? { reminders: input.reminders } : {}),
    ...(input.attendees !== undefined ? { attendees: input.attendees } : {}),
    ...(input.conferenceAction !== undefined
      ? { conferenceAction: input.conferenceAction }
      : {}),
    ...(input.customConferenceUrl !== undefined
      ? { customConferenceUrl: input.customConferenceUrl }
      : {}),
    ...(input.customConferenceName !== undefined
      ? { customConferenceName: input.customConferenceName }
      : {}),
  };
}

async function updateGoogleSeriesRuleOrZone({
  input,
  ref,
  connection,
  access,
  current,
  currentStart,
  currentEnd,
}: {
  input: Parameters<typeof updateGoogleCalendarEvent>[0];
  ref: GoogleEventRef;
  connection: WorkspaceConnectionRecord;
  access: Awaited<ReturnType<typeof requireWritableCalendar>>;
  current: GoogleCalendarEventRecord;
  currentStart: ReturnType<typeof googleDateValue>;
  currentEnd: ReturnType<typeof googleDateValue>;
}): Promise<CalendarEvent> {
  const scope = input.recurrenceScope;
  const allowed = [
    "ownerEmail",
    "eventId",
    "recurrenceScope",
    "recurrence",
    "timeZone",
    "sendUpdates",
    ...SERIES_EDITABLE_FIELD_KEYS,
    ...(scope === "following" ? ["startAt", "endAt"] : []),
  ];
  if (
    Object.entries(input).some(
      ([key, value]) => value !== undefined && !allowed.includes(key),
    )
  )
    seriesChangeRefusal(
      scope === "following"
        ? "A following-events rule or time-zone change can only carry editable series fields, start and end times, and a notification choice."
        : "A whole-series rule or time-zone change can only carry editable series fields and a notification choice; change the time in a separate call.",
      "google_calendar_series_change_fields_unsupported",
    );
  if ((input.startAt === undefined) !== (input.endAt === undefined))
    seriesChangeRefusal(
      "Provide both start and end times, or neither.",
      "google_calendar_series_change_time_incomplete",
    );
  const masterId = current.recurringEventId ?? ref.eventId;
  const parentRef = { ...ref, eventId: masterId };
  const parent =
    masterId === ref.eventId
      ? current
      : await getGoogleEvent(connection, parentRef);
  const parentStart = googleDateValue(parent.start, "start");
  const parentEnd = googleDateValue(parent.end, "end");
  if (
    !Array.isArray(parent.recurrence) ||
    parent.recurrence.length === 0 ||
    !parent.recurrence.every((line) => typeof line === "string") ||
    typeof parent.etag !== "string" ||
    !parent.etag.trim() ||
    parent.recurringEventId !== undefined ||
    parent.status === "cancelled"
  )
    seriesChangeRefusal(
      "The event series could not be verified. Refresh and try again.",
      "google_calendar_series_unverified",
    );
  const allDay = parentStart.allDay && parentEnd.allDay;
  if (
    parentStart.allDay !== parentEnd.allDay ||
    (allDay && input.timeZone !== undefined) ||
    (!allDay &&
      (!parentStart.timeZone || parentEnd.timeZone !== parentStart.timeZone))
  )
    seriesChangeRefusal(
      "Choose a timed series to change its recurrence or time zone.",
      "google_calendar_series_timed_required",
    );
  if (scope === "all") {
    return updateGoogleCalendarEvent({
      eventId: makeGoogleEventId(parentRef),
      ...extractSeriesEditableFields(input),
      ...(input.recurrence !== undefined
        ? { recurrence: input.recurrence }
        : {}),
      ...(input.timeZone !== undefined ? { timeZone: input.timeZone } : {}),
      sendUpdates: input.sendUpdates,
      ifMatch: parent.etag,
    });
  }
  if (
    !current.recurringEventId ||
    current.recurringEventId === ref.eventId ||
    currentStart.allDay !== allDay ||
    currentEnd.allDay !== allDay ||
    (!allDay &&
      (!currentStart.timeZone ||
        currentStart.timeZone !== currentEnd.timeZone ||
        parentStart.timeZone !== currentStart.timeZone))
  )
    seriesChangeRefusal(
      "Choose a timed occurrence of the series to change the following events.",
      "google_calendar_series_occurrence_required",
    );
  const fields = extractSeriesEditableFields(input);
  const hasFields = Object.keys(fields).length > 0;
  if (
    input.recurrence === undefined &&
    input.startAt === undefined &&
    !hasFields &&
    input.timeZone === currentStart.timeZone
  )
    seriesChangeRefusal(
      "The event already uses this time zone and no other change was given.",
      "google_calendar_series_change_noop",
    );
  return splitGoogleRecurringEvent({
    connection,
    ref,
    current,
    parent,
    access,
    startAt: input.startAt ?? currentStart.value,
    endAt: input.endAt ?? currentEnd.value,
    timeZone: allDay ? "UTC" : currentStart.timeZone!,
    allDay,
    ...(input.timeZone !== undefined && input.timeZone !== currentStart.timeZone
      ? { successorTimeZone: input.timeZone }
      : {}),
    ...(input.recurrence !== undefined ? { recurrence: input.recurrence } : {}),
    ...(hasFields ? { fields } : {}),
    parentStart: parentStart.value,
    sendUpdates: input.sendUpdates,
  });
}

/**
 * Google returns recurrence lines with their own parameter order and case, so a
 * readback matches by meaning: same property names, same parameter set, same
 * values. A different value or a missing line still disagrees.
 */
function sameRecurrenceLines(actual: unknown[], expected: string[]): boolean {
  const normalize = (line: unknown) => {
    if (typeof line !== "string") return null;
    const colon = line.indexOf(":");
    if (colon < 0) return null;
    const [name = "", ...params] = line.slice(0, colon).split(";");
    const values = line
      .slice(colon + 1)
      .trim()
      .split(";")
      .map((part) => part.trim().toUpperCase())
      .sort();
    return [
      name.trim().toUpperCase(),
      params
        .map((part) => part.trim().toUpperCase())
        .sort()
        .join(";"),
      values.join(";"),
    ].join(":");
  };
  const got = actual.map(normalize);
  if (got.includes(null) || got.length !== expected.length) return false;
  const want = expected.map(normalize).sort();
  return got.sort().every((line, index) => line === want[index]);
}

async function splitGoogleRecurringEvent(input: {
  connection: WorkspaceConnectionRecord;
  ref: GoogleEventRef;
  current: GoogleCalendarEventRecord;
  parent: GoogleCalendarEventRecord;
  access: Awaited<ReturnType<typeof requireWritableCalendar>>;
  startAt: string;
  endAt: string;
  timeZone: string;
  allDay?: boolean;
  /** The successor series' zone and rule when the split changes them; the series zone is `timeZone`. */
  successorTimeZone?: string;
  recurrence?: string[];
  sendUpdates?: CalendarEventGuestUpdateMode | undefined;
  parentStart: string;
  fields?: {
    title?: string;
    description?: string;
    location?: string;
    attachments?: Array<{ url: string; title: string }>;
    colorId?: GoogleEventColorId | null;
    transparency?: "opaque" | "transparent";
    visibility?: "default" | "public" | "private" | "confidential";
    remindersUseDefault?: boolean;
    reminders?: CalendarEventReminder[];
    attendees?: CalendarEventAttendeeInput[];
    conferenceAction?: CalendarEventConferenceAction;
    customConferenceUrl?: string;
    customConferenceName?: string;
  };
}): Promise<CalendarEvent> {
  const { connection, ref, current, parent } = input;
  const allDay = input.allDay === true;
  const original = googleOccurrenceOriginalStart(current, allDay);
  if (!original || !current.recurringEventId || !parent.etag) {
    throw new Error("The original occurrence could not be verified.");
  }
  const originalTime = allDay
    ? Date.parse(original)
    : parseGoogleDateTime(original, input.timeZone).getTime();
  const firstTime = allDay
    ? Date.parse(input.parentStart)
    : parseGoogleDateTime(input.parentStart, input.timeZone).getTime();
  if (
    !Number.isFinite(originalTime) ||
    !Number.isFinite(firstTime) ||
    originalTime < firstTime
  ) {
    throw new Error("The original occurrence could not be verified.");
  }
  const seriesChange =
    input.recurrence !== undefined || input.successorTimeZone !== undefined;
  const successorZone = input.successorTimeZone ?? input.timeZone;
  if (originalTime === firstTime && seriesChange) {
    fail(
      'This is the first occurrence, so nothing earlier stays unchanged. Use recurrenceScope "all" to change the whole series.',
      {
        errorCode: "google_calendar_series_split_first_occurrence",
        statusCode: 422,
      },
    );
  }
  const currentStart = googleDateValue(current.start, "start");
  const currentEnd = googleDateValue(current.end, "end");
  const computeMoveShift = (zoneChanged: boolean): number => {
    if (allDay) {
      const nextStartMs = Date.parse(input.startAt);
      const nextEndMs = Date.parse(input.endAt);
      if (
        !Number.isFinite(nextStartMs) ||
        !Number.isFinite(nextEndMs) ||
        nextEndMs <= nextStartMs
      )
        throw new Error("The updated series has an invalid time range.");
      const dayShift = nextStartMs - Date.parse(currentStart.value);
      if (dayShift % 86_400_000 !== 0)
        throw new Error("The updated series has an invalid time range.");
      return dayShift;
    }
    validateRecurringMoveRange(input.startAt, input.endAt, successorZone);
    if (!zoneChanged)
      seriesWallTimeShift(currentEnd.value, input.endAt, input.timeZone);
    return zoneChanged
      ? 0
      : seriesWallTimeShift(currentStart.value, input.startAt, input.timeZone);
  };
  if (originalTime === firstTime) {
    const timeChanged =
      input.startAt !== currentStart.value || input.endAt !== currentEnd.value;
    if (
      !timeChanged ||
      !isDayChangingSeriesMove({
        currentStart: currentStart.value,
        currentEnd: currentEnd.value,
        newStart: input.startAt,
        newEnd: input.endAt,
        timeZone: input.timeZone,
        allDay,
      })
    ) {
      return updateGoogleCalendarEvent({
        eventId: makeGoogleEventId(ref),
        recurrenceScope: "all",
        ...(input.fields ?? {}),
        ...(timeChanged
          ? {
              startAt: input.startAt,
              endAt: input.endAt,
              ...(allDay ? { allDay: true } : {}),
            }
          : {}),
        sendUpdates: input.sendUpdates,
      });
    }
    const parentRecurrence = parent.recurrence;
    if (!parentRecurrence) unsupportedSeriesCut();
    await verifyGoogleSeriesCut({
      connection,
      ref,
      current,
      parent,
      originalTime,
      timeZone: input.timeZone,
      allDay,
      sendUpdates: input.sendUpdates,
      carriesGuestsAndConference: true,
      preservesMasterInPlace: true,
    });
    const shift = computeMoveShift(false);
    let shiftedRecurrence: string[];
    try {
      shiftedRecurrence = shiftFirstOccurrenceRecurrenceRule(
        parentRecurrence,
        new Date(originalTime).toISOString(),
        shift,
        {
          parentStart: input.parentStart,
          timeZone: input.timeZone,
          allDay,
          followingStart: input.startAt,
        },
      );
    } catch {
      unsupportedSeriesCut();
    }
    return updateGoogleCalendarEventImpl(
      {
        eventId: makeGoogleEventId({
          ...ref,
          eventId: current.recurringEventId,
        }),
        ...(input.fields ?? {}),
        startAt: input.startAt,
        endAt: input.endAt,
        ...(allDay ? { allDay: true } : { timeZone: input.timeZone }),
        recurrence: shiftedRecurrence,
        sendUpdates: input.sendUpdates,
        ifMatch: parent.etag,
      },
      true,
    );
  }
  await verifyGoogleSeriesCut({
    connection,
    ref,
    current,
    parent,
    originalTime,
    timeZone: input.timeZone,
    allDay,
    sendUpdates: input.sendUpdates,
    carriesGuestsAndConference: true,
  });
  const record: Record<string, unknown> = { ...parent };
  const zoneChanged = !allDay && successorZone !== input.timeZone;
  const shift = computeMoveShift(zoneChanged);
  const originalIso = new Date(originalTime).toISOString();
  let recurrence: { prior: string[]; following: string[] };
  try {
    recurrence = input.recurrence
      ? {
          prior: truncateSimpleRecurrenceRule(parent.recurrence!, originalIso, {
            parentStart: input.parentStart,
            timeZone: input.timeZone,
            allDay,
          }),
          following: input.recurrence,
        }
      : splitSimpleRecurrenceRule(parent.recurrence!, originalIso, shift, {
          parentStart: input.parentStart,
          timeZone: input.timeZone,
          allDay,
          ...(zoneChanged ? {} : { followingStart: input.startAt }),
        });
  } catch {
    unsupportedSeriesCut();
  }
  const successorId = randomUUID().replace(/-/g, "");
  const body: Record<string, unknown> = {
    id: successorId,
    start: toGoogleEventDateTime(
      input.startAt,
      allDay,
      "start date",
      allDay ? undefined : successorZone,
    ),
    end: toGoogleEventDateTime(
      input.endAt,
      allDay,
      "end date",
      allDay ? undefined : successorZone,
    ),
    recurrence: recurrence.following,
  };
  for (const key of [
    "summary",
    "description",
    "location",
    "colorId",
    "transparency",
    "visibility",
  ]) {
    if (record[key] !== undefined && typeof record[key] !== "string")
      throw new Error("The series details could not be verified.");
    if (record[key] !== undefined) body[key] = record[key];
  }
  for (const key of [
    "guestsCanInviteOthers",
    "guestsCanModify",
    "guestsCanSeeOtherGuests",
    "anyoneCanAddSelf",
  ]) {
    if (record[key] !== undefined && typeof record[key] !== "boolean")
      throw new Error("The series details could not be verified.");
    if (record[key] !== undefined) body[key] = record[key];
  }
  if (record.reminders !== undefined) {
    if (
      !isRecord(record.reminders) ||
      typeof record.reminders.useDefault !== "boolean" ||
      (record.reminders.overrides !== undefined &&
        (!Array.isArray(record.reminders.overrides) ||
          record.reminders.overrides.some(
            (reminder) =>
              !isRecord(reminder) ||
              (reminder.method !== "email" && reminder.method !== "popup") ||
              typeof reminder.minutes !== "number",
          )))
    )
      throw new Error("The series reminders could not be verified.");
    body.reminders = record.reminders;
  }
  if (record.attachments !== undefined) {
    if (
      !Array.isArray(record.attachments) ||
      record.attachments.some(
        (item) => !isRecord(item) || typeof item.fileUrl !== "string",
      )
    )
      throw new Error("The series attachments could not be verified.");
    body.attachments = record.attachments;
  }
  if (record.attendees !== undefined) {
    if (
      !Array.isArray(record.attendees) ||
      record.attendees.some(
        (item) => !isRecord(item) || typeof item.email !== "string",
      )
    )
      throw new Error("The series guests could not be verified.");
    body.attendees = record.attendees;
  }
  if (record.conferenceData !== undefined) {
    if (!isRecord(record.conferenceData))
      throw new Error("The series conference could not be verified.");
    body.conferenceData = record.conferenceData;
  }
  if (input.fields) {
    Object.assign(body, eventWriteBody(input.fields));
    if (body.colorId === null) delete body.colorId;
    if (body.conferenceData === null) delete body.conferenceData;
  }
  const path = `/calendars/${encodePathSegment(ref.calendarId)}/events`;
  const successor = eventResponse(
    await requestJson({
      connection,
      method: "POST",
      path,
      query: {
        sendUpdates: input.sendUpdates ?? "none",
        ...(body.attachments !== undefined
          ? { supportsAttachments: true }
          : {}),
        ...(body.conferenceData !== undefined
          ? { conferenceDataVersion: 1 }
          : {}),
      },
      body,
      label: "series successor creation",
      actionFailure: true,
      eventWrite: true,
    }),
    successorId,
    true,
  );
  if (typeof successor.etag !== "string" || !successor.etag.trim())
    unverifiedEventWrite("series_successor_version");
  const successorPath = `${path}/${encodePathSegment(successorId)}`;
  try {
    const savedStart = googleDateValue(successor.start, "start");
    const savedEnd = googleDateValue(successor.end, "end");
    const expectedStartMs = allDay
      ? Date.parse(
          `${toGoogleEventDateTime(input.startAt, true, "start date").date}T00:00:00.000Z`,
        )
      : parseGoogleDateTime(input.startAt, successorZone).getTime();
    const expectedEndMs = allDay
      ? Date.parse(
          `${toGoogleEventDateTime(input.endAt, true, "end date").date}T00:00:00.000Z`,
        )
      : parseGoogleDateTime(input.endAt, successorZone).getTime();
    if (
      Date.parse(savedStart.value) !== expectedStartMs ||
      Date.parse(savedEnd.value) !== expectedEndMs
    ) {
      throw new Error("Google Calendar did not confirm the successor time.");
    }
    const prior = eventResponse(
      await requestJson({
        connection,
        method: "PATCH",
        path: `${path}/${encodePathSegment(current.recurringEventId)}`,
        headers: { "If-Match": parent.etag },
        query: { sendUpdates: input.sendUpdates ?? "none" },
        body: { recurrence: recurrence.prior },
        label: "series split",
        actionFailure: true,
        eventWrite: true,
        skipSyncMirror: true,
      }),
      current.recurringEventId,
      true,
    );
    if (
      !Array.isArray(prior.recurrence) ||
      !sameRecurrenceLines(prior.recurrence, recurrence.prior)
    )
      unverifiedEventWrite("series_split_recurrence");
  } catch (error) {
    if (
      isRecord(error) &&
      error.errorCode === "google_calendar_event_write_unverified"
    )
      throw error;
    try {
      await requestJson({
        connection,
        method: "DELETE",
        path: successorPath,
        headers: { "If-Match": successor.etag },
        query: { sendUpdates: input.sendUpdates ?? "none" },
        label: "series successor cleanup",
        actionFailure: true,
        eventWrite: true,
      });
    } catch {
      fail(
        "The series could not be split and a duplicate may remain. Refresh before retrying.",
        {
          errorCode: "google_calendar_event_write_unverified",
          statusCode: 502,
        },
      );
    }
    throw error;
  }
  await dropTruncatedSeriesFromSyncMirror(
    ref,
    current.recurringEventId,
    originalIso,
  );
  try {
    const source = mapCalendar(
      { ...input.access, accessRole: input.access.role },
      connection,
    ).source;
    return mapWrittenGoogleEvent(successor, source, connection, false);
  } catch {
    unverifiedEventWrite("series_successor_mapping");
  }
}

function readGoogleTruncationCut(
  current: GoogleCalendarEventRecord,
  parent: GoogleCalendarEventRecord,
) {
  try {
    const etag = currentEtag(parent);
    const start = googleDateValue(parent.start, "start");
    const end = googleDateValue(parent.end, "end");
    const occurrenceStart = googleDateValue(current.start, "start");
    const occurrenceEnd = googleDateValue(current.end, "end");
    const allDay =
      start.allDay &&
      end.allDay &&
      occurrenceStart.allDay &&
      occurrenceEnd.allDay;
    const original = googleOccurrenceOriginalStart(current, allDay);
    if (!original) unsupportedSeriesCut();
    const timeZone = allDay ? "UTC" : start.timeZone;
    if (
      !etag?.trim() ||
      parent.recurringEventId !== undefined ||
      parent.status === "cancelled" ||
      !Array.isArray(parent.recurrence) ||
      !parent.recurrence.every((line) => typeof line === "string") ||
      start.allDay !== allDay ||
      end.allDay !== allDay ||
      occurrenceStart.allDay !== allDay ||
      occurrenceEnd.allDay !== allDay ||
      !timeZone ||
      (!allDay &&
        (end.timeZone !== timeZone ||
          occurrenceStart.timeZone !== timeZone ||
          occurrenceEnd.timeZone !== timeZone))
    )
      unsupportedSeriesCut();
    const originalStartAt = allDay
      ? original
      : parseGoogleDateTime(original, timeZone).toISOString();
    if (!allDay) {
      validateRecurringMoveRange(
        occurrenceStart.value,
        occurrenceEnd.value,
        timeZone,
      );
    }
    const recurrence = truncateSimpleRecurrenceRule(
      parent.recurrence,
      originalStartAt,
      { parentStart: start.value, timeZone, allDay },
    );
    return { etag, timeZone, allDay, originalStartAt, recurrence };
  } catch {
    unsupportedSeriesCut();
  }
}

async function truncateGoogleRecurringEvent(input: {
  connection: WorkspaceConnectionRecord;
  ref: GoogleEventRef;
  current: GoogleCalendarEventRecord;
  sendUpdates?: CalendarEventGuestUpdateMode;
}): Promise<CalendarEventDeletionResult> {
  const { connection, ref, current } = input;
  const parentId = current.recurringEventId;
  if (
    typeof parentId !== "string" ||
    !parentId ||
    parentId === ref.eventId ||
    !currentEtag(current)?.trim() ||
    (!current.originalStartTime?.dateTime &&
      !current.originalStartTime?.date) ||
    current.status === "cancelled"
  )
    unsupportedSeriesCut();
  const parentRef = { ...ref, eventId: parentId };
  const parent = await getGoogleEvent(connection, parentRef);
  const { etag, timeZone, allDay, originalStartAt, recurrence } =
    readGoogleTruncationCut(current, parent);
  await verifyGoogleSeriesCut({
    connection,
    ref,
    current,
    parent,
    originalTime: Date.parse(originalStartAt),
    timeZone,
    allDay,
    sendUpdates: input.sendUpdates,
    allowsLaterCancellations: true,
  });
  const path = `/calendars/${encodePathSegment(ref.calendarId)}/events/${encodePathSegment(parentId)}`;
  const saved = eventResponse(
    await requestJson({
      connection,
      method: "PATCH",
      path,
      headers: { "If-Match": etag },
      query: { sendUpdates: "none" },
      body: { recurrence },
      label: "following event deletion",
      actionFailure: true,
      eventWrite: true,
      skipSyncMirror: true,
    }),
    parentId,
    true,
  );
  if (
    !currentEtag(saved) ||
    !Array.isArray(saved.recurrence) ||
    !sameRecurrenceLines(saved.recurrence, recurrence)
  )
    unverifiedEventWrite("series_truncation_response");
  try {
    const confirmed = await getGoogleEvent(connection, parentRef);
    if (
      !currentEtag(confirmed) ||
      !Array.isArray(confirmed.recurrence) ||
      !sameRecurrenceLines(confirmed.recurrence, recurrence)
    )
      throw new Error("Unverified recurrence");
  } catch {
    unverifiedEventWrite("series_truncation_readback");
  }
  await dropTruncatedSeriesFromSyncMirror(ref, parentId, originalStartAt);
  return {
    truncatedSeries: {
      calendarId: makeGoogleCalendarId({
        connectionId: ref.connectionId,
        accountId: ref.accountId,
        calendarId: ref.calendarId,
      }),
      recurringEventId: parentId,
      eventId: makeGoogleEventId(parentRef),
      fromOriginalStartAt: originalStartAt,
      recurrence,
    },
  };
}

async function dropTruncatedSeriesFromSyncMirror(
  ref: GoogleEventRef,
  recurringEventId: string,
  fromOriginalStartAt: string,
) {
  const ownerEmail = getCredentialContext()?.userEmail;
  if (!ownerEmail) return;
  try {
    await dropSyncMirrorTruncatedSeries({
      ownerEmail,
      connectionId: ref.connectionId,
      calendarId: ref.calendarId,
      recurringEventId,
      fromOriginalStartAt,
    });
  } catch (error) {
    console.error(
      "[calendar-2] truncated series not dropped from the stored mirror; a paused read may still serve it",
      error instanceof Error ? error.message : String(error),
    );
  }
}

async function dropDeletedFromSyncMirror(ref: GoogleEventRef) {
  const ownerEmail = getCredentialContext()?.userEmail;
  if (!ownerEmail) return;
  try {
    await dropSyncMirrorEvents({
      ownerEmail,
      connectionId: ref.connectionId,
      calendarId: ref.calendarId,
      eventIds: [ref.eventId],
    });
  } catch (error) {
    console.error(
      "[calendar-2] deleted event not dropped from the stored mirror; a paused read may still serve it",
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function deleteGoogleCalendarEvent(input: {
  eventId: string;
  recurrenceScope?: "all" | "following";
  sendUpdates?: CalendarEventGuestUpdateMode;
}): Promise<void | CalendarEventDeletionResult> {
  const writtenCalendar = decodeGoogleEventId(input.eventId);
  if (writtenCalendar)
    invalidateSharedEventReads(makeGoogleCalendarId(writtenCalendar));
  const ref = decodeGoogleEventId(input.eventId);
  if (!ref)
    fail("Choose a valid Google Calendar event.", {
      errorCode: "google_calendar_event_id_invalid",
      statusCode: 400,
    });
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  await requireWritableCalendar(connection, ref.calendarId);
  // Already gone stays a quiet no-op for the UI undo/retry flow (a retried delete used to 410 every time),
  // but it is reported as `alreadyDeleted` so an agent that passed a wrong id does not read it as a delete
  // it performed. Only 404/410 are swallowed here; every other failure still surfaces.
  let current: Awaited<ReturnType<typeof getGoogleEvent>>;
  try {
    current = await getGoogleEvent(connection, ref);
  } catch (error) {
    const status = providerHttpStatus(error);
    if (status === 404 || status === 410) {
      await dropDeletedFromSyncMirror(ref);
      return { alreadyDeleted: true };
    }
    throw error;
  }
  // A birthday has no single-occurrence delete: Google refuses
  // one with eventTypeRestriction, so an occurrence deletes its whole series.
  // A series scope means nothing for an event outside any series: an agent that
  // passes scope "all" for a one-off event is asking for that event's delete.
  const inSeries = Boolean(
    current.recurringEventId || current.recurrence?.length,
  );
  const recurrenceScope = !inSeries
    ? undefined
    : (input.recurrenceScope ??
      (current.eventType === "birthday" && current.recurringEventId
        ? "all"
        : undefined));
  if (recurrenceScope === "following")
    return truncateGoogleRecurringEvent({
      connection,
      ref,
      current,
      ...(input.sendUpdates ? { sendUpdates: input.sendUpdates } : {}),
    });

  let targetRef = ref;
  let etag = currentEtag(current);
  if (recurrenceScope === "all") {
    const parentId = current.recurringEventId;
    const parent =
      typeof parentId === "string" && parentId
        ? await getGoogleEvent(connection, { ...ref, eventId: parentId })
        : current;
    if (
      parent.recurringEventId !== undefined ||
      !Array.isArray(parent.recurrence) ||
      !parent.recurrence.length ||
      !parent.recurrence.every((line) => typeof line === "string") ||
      parent.status === "cancelled" ||
      !(etag = currentEtag(parent))
    ) {
      fail(
        "Google Calendar could not verify the recurring series for deletion.",
        {
          errorCode: "google_calendar_series_delete_unverified",
          statusCode: 409,
        },
      );
    }
    targetRef = { ...ref, eventId: parent.id };
    if (input.sendUpdates && input.sendUpdates !== "none")
      currentEventAttendeeEmails(parent);
  } else {
    if (current.recurrence?.length)
      fail("Deleting a series record requires an explicit all-events choice.", {
        errorCode: "google_calendar_series_delete_scope_required",
        statusCode: 422,
      });
    if (current.recurringEventId && !etag)
      fail("Google Calendar could not verify the occurrence for deletion.", {
        errorCode: "google_calendar_series_delete_unverified",
        statusCode: 409,
      });
    if (input.sendUpdates && input.sendUpdates !== "none")
      currentEventAttendeeEmails(current);
  }
  await requestJson({
    connection,
    method: "DELETE",
    path: `/calendars/${encodePathSegment(targetRef.calendarId)}/events/${encodePathSegment(targetRef.eventId)}`,
    query: { sendUpdates: input.sendUpdates ?? "none" },
    ...(etag ? { headers: { "If-Match": etag } } : {}),
    label: "event deletion",
    actionFailure: true,
    eventWrite: true,
    // A provider that answers 404/410 for this id has already applied the delete; re-issuing it or
    // reporting a failure is what produced the repeated 410s.
    allowNotFound: true,
  });
  await dropDeletedFromSyncMirror(targetRef);
  if (recurrenceScope === "all")
    return {
      deletedSeries: {
        calendarId: makeGoogleCalendarId({
          connectionId: ref.connectionId,
          accountId: ref.accountId,
          calendarId: ref.calendarId,
        }),
        recurringEventId: targetRef.eventId,
        eventId: makeGoogleEventId(targetRef),
      },
    };
}

export interface GoogleSearchCursor {
  calendarId: string;
  pageToken: string;
}

export async function searchGoogleCalendarStream(input: {
  ownerEmail: string;
  query: string;
  direction: "forward" | "reverse";
  anchor: string;
  until: string;
  cursors?: GoogleSearchCursor[];
  excludedCalendarIds?: readonly string[];
  visibilityPreferences?: (
    ids: string[],
  ) => Promise<CalendarVisibilityUpdate[]>;
}): Promise<{
  events: CalendarEvent[];
  cursors: GoogleSearchCursor[];
  unreadableEvents: number;
}> {
  const records = await getConnectionRecords();
  const connections = availableConnectionsFromRecords(records);
  const availableIds = new Set(connections.map((connection) => connection.id));
  if (
    records.some(
      ({ connection, grantedToApp }) =>
        grantedToApp &&
        connection.status !== "disabled" &&
        !availableIds.has(connection.id),
    )
  ) {
    throw new Error(
      "Google Calendar search is incomplete because a granted account is unavailable. Check its connection and retry.",
    );
  }
  const groups = await Promise.all(
    connections.map(async (account) => ({
      account,
      calendars: await listCalendarsShared(account, input.ownerEmail),
    })),
  );
  const preferences = input.visibilityPreferences
    ? await input.visibilityPreferences(
        groups.flatMap(({ calendars }) =>
          calendars.map(({ source }) => source.id),
        ),
      )
    : [];
  applyAccountCalendarPolicy(groups, preferences, "merged", input.ownerEmail);
  const excluded = new Set(input.excludedCalendarIds ?? []);
  const rows = groups.flatMap(({ account, calendars }) =>
    calendars
      .filter(
        ({ record, source }) =>
          record.accessRole !== "freeBusyReader" && !excluded.has(source.id),
      )
      .map((row) => ({ account, ...row })),
  );
  const cursors =
    input.cursors &&
    new Map(
      input.cursors.map((cursor) => [cursor.calendarId, cursor.pageToken]),
    );
  if (
    cursors &&
    (cursors.size !== input.cursors!.length ||
      [...cursors.keys()].some(
        (id) => !rows.some(({ source }) => source.id === id),
      ))
  ) {
    throw new Error(
      "Google Calendar search continuation is invalid. Start the search again.",
    );
  }
  const selected = cursors
    ? rows.filter(({ source }) => cursors.has(source.id))
    : rows;
  const pages = await mapWithConcurrency(
    selected,
    GOOGLE_CALENDAR_EVENT_READ_CONCURRENCY,
    async ({ account, record, source }) => {
      const page = await requestJson({
        connection: account,
        path: `/calendars/${encodePathSegment(record.id)}/events`,
        label: "event search",
        actionFailure: true,
        maxBytes: 4 * 1024 * 1024,
        query: {
          singleEvents: true,
          q: input.query,
          maxResults: input.direction === "forward" ? 100 : 2500,
          timeMin: input.direction === "forward" ? input.anchor : undefined,
          timeMax: input.direction === "forward" ? input.until : input.anchor,
          orderBy: input.direction === "forward" ? "startTime" : undefined,
          pageToken: cursors?.get(source.id),
        },
      });
      if (
        !isRecord(page) ||
        (!Array.isArray(page.items) &&
          !(page.items === undefined && page.kind === "calendar#events")) ||
        (page.nextPageToken !== undefined &&
          (typeof page.nextPageToken !== "string" || !page.nextPageToken))
      ) {
        throw new Error(
          "Google Calendar event search returned an unreadable response.",
        );
      }
      const events: CalendarEvent[] = [];
      let unreadableEvents = 0;
      for (const event of Array.isArray(page.items) ? page.items : []) {
        if (isSparseCancelledEvent(event)) continue;
        try {
          const attendees = isRecord(event) ? event.attendees : undefined;
          const validAttendees = Array.isArray(attendees)
            ? attendees.filter(
                (attendee) =>
                  isRecord(attendee) &&
                  typeof attendee.email === "string" &&
                  attendee.email.trim().length > 0,
              )
            : [];
          const partialAttendees =
            attendees !== undefined &&
            (!Array.isArray(attendees) ||
              validAttendees.length !== attendees.length);
          const readableEvent =
            partialAttendees && isRecord(event)
              ? { ...event, attendees: validAttendees }
              : event;
          const mapped = mapGoogleEventWithIssues(
            readableEvent,
            source,
            account,
          ).event;
          if (partialAttendees) {
            unreadableEvents++;
            mapped.readOnly = true;
            mapped.attendeesOmitted = true;
          }
          events.push(mapped);
        } catch {
          unreadableEvents++;
        }
      }
      return {
        events,
        unreadableEvents,
        cursor:
          typeof page.nextPageToken === "string"
            ? { calendarId: source.id, pageToken: page.nextPageToken }
            : null,
      };
    },
  );
  return {
    events: pages.flatMap((page) => page.events),
    cursors: pages.flatMap((page) => (page.cursor ? [page.cursor] : [])),
    unreadableEvents: pages.reduce(
      (total, page) => total + page.unreadableEvents,
      0,
    ),
  };
}

export async function listGoogleCalendarData(input: {
  /** Only an interactive grid can show partial rows alongside a busy warning. */
  allowPartialView?: boolean;
  timing?: import("./calendar-read-timing.js").CalendarReadTiming;
  visibilityPreferences?:
    | CalendarVisibilityUpdate[]
    | Promise<CalendarVisibilityUpdate[]>
    | ((ids: string[]) => Promise<CalendarVisibilityUpdate[]>);
  connectionId?: string;
  from?: string;
  to?: string;
  query?: string;
  limit?: number;
  /**
 * Calendars the user removed from the list. Their events are not read at all,
 * so they cannot use up the read's event limit and push a calendar that is
 * still in the list out of the result.
 */
  excludedCalendarIds?: readonly string[];
  /**
 * The action that asked for this read (a view load, a sync, a prefetch or a
 * re-render), so the provider call counter names the caller instead of
 * collapsing every read into one unattributable "list-events".
 */
  caller?: string;
}): Promise<GoogleCalendarData> {
  const measure = <T>(step: string, read: () => Promise<T>) =>
    input.timing ? input.timing.measure(step, read) : read();
  const connectionRecords = await measure("googleConnections", () =>
    getConnectionRecords(),
  );
  const connection = summarizeConnectionStatus(connectionRecords);
  const availableConnections = input.connectionId
    ? await getAvailableConnections(input.connectionId)
    : availableConnectionsFromRecords(connectionRecords);
  const availableConnectionIds = new Set(
    availableConnections.map((account) => account.id),
  );
  const requiredAccountsCovered = connectionRecords.every(
    ({ connection: account, grantedToApp }) =>
      !grantedToApp ||
      account.status === "disabled" ||
      (input.connectionId !== undefined && account.id !== input.connectionId) ||
      availableConnectionIds.has(account.id),
  );
  if (input.connectionId && availableConnections.length === 0) {
    throw new AgentConnectionRequiredError(
      "This Google Calendar account is not connected to Calendar. Connect or grant it in Settings → Integrations.",
      {
        provider: GOOGLE_CALENDAR_PROVIDER,
        reason: "connect",
        appId: CALENDAR_APP_ID,
        source: {
          id: GOOGLE_CALENDAR_PROVIDER,
          kind: "workspace_connection",
          label: "Google Calendar",
        },
      },
    );
  }
  if (input.query?.trim() && !requiredAccountsCovered) {
    throw new Error(
      "Google Calendar search is incomplete because a granted account is unavailable. Check its connection and retry.",
    );
  }
  const accountCalendars = await measure("googleCalendarLists", () =>
    Promise.all(
      availableConnections.map(async (account) => ({
        account,
        calendars: await listCalendarsShared(account),
      })),
    ),
  );
  const preferences = await measure("googleVisibility", async () =>
    typeof input.visibilityPreferences === "function"
      ? input.visibilityPreferences(
          accountCalendars.flatMap(({ calendars }) =>
            calendars.map(({ source }) => source.id),
          ),
        )
      : ((await input.visibilityPreferences) ?? []),
  );
  applyAccountCalendarPolicy(
    accountCalendars,
    preferences,
    input.connectionId ? "per-account" : "merged",
    getCredentialContext()?.userEmail,
  );
  const calendars = accountCalendars.flatMap((account) =>
    account.calendars.map(({ source }) => source),
  );
  const calendarRows = accountCalendars.flatMap(
    ({ account, calendars: rows }) => rows.map((row) => ({ account, ...row })),
  );
  const excluded = new Set(input.excludedCalendarIds ?? []);
  const listedCalendarRows = excluded.size
    ? calendarRows.filter(({ source }) => !excluded.has(source.id))
    : calendarRows;
  const eventCalendarRows = input.query?.trim()
    ? listedCalendarRows.filter(
        ({ record }) => record.accessRole !== "freeBusyReader",
      )
    : listedCalendarRows.filter(({ source }) => source.visible);
  const eventLimit = Math.max(
    1,
    Math.min(input.limit ?? DEFAULT_CALENDAR_EVENT_LIMIT, 5_000),
  );
  // Incremental reads need an owner to key the checkpoint by and a bounded window: a token read
  // carries no window, so the window the base was listed for is what scopes its result. A keyword
  // search cannot use a token at all (Google rejects `q` alongside `syncToken`).
  const syncOwnerEmail = (getCredentialContext()?.userEmail ?? "")
    .trim()
    .toLowerCase();
  // Only windows on whole-minute bounds are checkpointed: a day, a week, a month. A window anchored
  // on the current instant (an agenda "from now") never repeats, so its token would never be reused
  // and every read would only add another stored row.
  const onMinute = (value: string | undefined) => {
    const at = Date.parse(value ?? "");
    return Number.isFinite(at) && at % 60_000 === 0;
  };
  const incrementalEligible = Boolean(
    syncOwnerEmail &&
    onMinute(input.from) &&
    onMinute(input.to) &&
    !input.query?.trim(),
  );
  const query = {
    singleEvents: true,
    ...(incrementalEligible ? {} : { orderBy: "startTime" }),
    maxResults: Math.min(eventLimit, 250),
    timeMin: input.from,
    timeMax: input.to,
    q: input.query?.trim() || undefined,
  };
  const keyParts = sharedReadKeyParts();
  if (keyParts) await dropEventReadsBeforeOwnerWrite(String(keyParts[0]));
  const calendarReadKey = (row: (typeof eventCalendarRows)[number]) =>
    keyParts
      ? JSON.stringify([
          ...keyParts,
          row.account.id,
          row.account.accountId,
          row.record.id,
          query,
        ])
      : null;
  // A token's base contains only the window used for its full listing.
  const syncCalendarId = (calendarId: string) =>
    JSON.stringify([
      "window-v2",
      calendarId,
      query.maxResults,
      input.from ?? null,
      input.to ?? null,
    ]);
  const syncRecord = (connectionId: string, calendarId: string) => ({
    ownerEmail: syncOwnerEmail,
    connectionId,
    calendarId: syncCalendarId(calendarId),
  });
  const leaseRecord = (connectionId: string, calendarId: string) => ({
    ownerEmail: syncOwnerEmail,
    connectionId,
    calendarId,
  });
  type SyncSnapshot = {
    state: import("./calendar-sync-token.js").CalendarSyncState;
    expectedState:
      | import("./calendar-sync-token.js").CalendarSyncState
      | undefined;
    revision: string | null;
    savedAt?: string;
    continuation?: PersistedSyncState["continuation"];
    invalidContinuation?: true;
  };
  const lastCalendarWrite = (
    stamps: ReadonlyMap<string, number>,
    { account, source }: (typeof eventCalendarRows)[number],
  ) =>
    Math.max(
      stamps.get(source.id) ?? -Infinity,
      stamps.get(calendarListStampId(account)) ?? -Infinity,
    );
  const checkpointFresh = (
    savedAt: string | undefined,
    latestWrite = -Infinity,
    maxAgeMs = EVENT_READ_TTL_MS,
  ) => {
    const checkpointTime = Date.parse(savedAt ?? "");
    const age = Date.now() - checkpointTime;
    return age >= 0 && age < maxAgeMs && checkpointTime > latestWrite;
  };
  const staleSyncResponse = () =>
    new StaleCalendarSyncResponseError(
      "Calendar sync state changed during the read.",
    );
  // The same-process markers are scoped to the owner as well, like the SQL rows: two people who share
  // a connection never invalidate each other's reads.
  const syncMarkers = {
    get: (connectionId: string, calendarId: string) =>
      calendarSyncReader.get(`${syncOwnerEmail}|${connectionId}`, calendarId),
    set: (
      connectionId: string,
      calendarId: string,
      state: import("./calendar-sync-token.js").CalendarSyncState,
    ) =>
      calendarSyncReader.set(
        `${syncOwnerEmail}|${connectionId}`,
        calendarId,
        state,
      ),
    clear: (connectionId: string, calendarId: string) =>
      calendarSyncReader.clear(`${syncOwnerEmail}|${connectionId}`, calendarId),
  };
  const relistAfterDeltaFailure = (error: unknown) => {
    if (tokenExpired(error)) return true;
    return isRecord(error) && error.invalidSyncToken === true;
  };
  const oversizedDeltas = new Set<string>();
  let relistOversizedDeltas = false;
  const readEventResults = async (flight: CalendarSyncFlight) => {
    const startedAt = Date.now();
    const epoch = eventReadEpoch;
    const pendingCalendarRows = eventCalendarRows.filter(
      (row) => !freshEventRead(calendarReadKey(row)),
    );
    const batchItems = new Map<string, unknown[]>();
    // A part that answered with a permanent failure is unreadable for this refresh, not unfetched:
    // re-fetching it individually is the extra Events.List traffic the batch was meant to avoid.
    const batchFailures = new Map<
      string,
      { status: number; reason?: string }
    >();
    // A paginated part keeps its page 1 and its token; the fallback continues from the token only.
    const batchContinuations = new Map<string, string>();
    const pendingSyncStates = new Map<
      string,
      import("./calendar-sync-token.js").CalendarSyncState
    >();
    // The state each request was BUILT from, kept per calendar so the merge cannot use a state that
    // changed while the request was in flight (a late full response merged as a delta could resurrect a
    // deleted event or move the checkpoint backwards).
    const syncPlans = new Map<
      string,
      {
        state: import("./calendar-sync-token.js").CalendarSyncState;
        incremental: boolean;
        expectedState:
          | import("./calendar-sync-token.js").CalendarSyncState
          | undefined;
      }
    >();
    // A plan belongs to one connection's copy of one calendar. Keyed by the provider calendar id alone,
    // two connections that mirror the same calendar shared a plan (and the batch stored it under an id
    // the continuation path looked up differently, so a paginated incremental read lost its token).
    const syncPlanKey = (accountId: string, calendarId: string) =>
      `${accountId}::${calendarId}`;
    const syncBackend =
      incrementalEligible && pendingCalendarRows.length > 0
        ? await createSyncTokenBackend().catch(calendarSyncUnavailable)
        : null;
    // The checkpoint each calendar's request is built from, read from SQL on every read: a warm
    // process holds no private copy that could be older than what another instance saved.
    const snapshots = new Map<string, SyncSnapshot>();
    if (syncBackend) {
      await Promise.all(
        pendingCalendarRows.map(async ({ account, record }) => {
          const id = syncCalendarId(record.id);
          const expectedState = syncMarkers.get(account.id, id);
          const persisted = await syncBackend
            .load(syncRecord(account.id, record.id))
            .catch((error: unknown) => {
              if (error instanceof InvalidCalendarSyncMirrorError)
                failCorruptCalendarSyncMirror(error);
              return calendarSyncUnavailable();
            });
          if (syncMarkers.get(account.id, id) !== expectedState)
            throw staleSyncResponse();
          snapshots.set(syncPlanKey(account.id, record.id), {
            state: persisted?.token
              ? {
                  token: persisted.token,
                  events: new Map(
                    persisted.events.map((event) => [
                      event.id as string,
                      event,
                    ]),
                  ),
                }
              : emptyCalendarSyncState(),
            expectedState,
            revision: persisted?.revision ?? null,
            ...(persisted?.savedAt ? { savedAt: persisted.savedAt } : {}),
            ...(persisted?.continuation
              ? { continuation: persisted.continuation }
              : {}),
            ...(persisted?.invalidContinuation
              ? { invalidContinuation: true }
              : {}),
          });
        }),
      );
    }
    const reusedAt = new Map<string, string>();
    const candidates = pendingCalendarRows.filter(({ account, record }) => {
      if (!checkpointReuseEnabled) return false;
      const snapshot = snapshots.get(syncPlanKey(account.id, record.id));
      return (
        Boolean(snapshot?.state.token) &&
        !snapshot?.continuation &&
        !snapshot?.invalidContinuation &&
        checkpointFresh(snapshot?.savedAt)
      );
    });
    if (candidates.length) {
      const stamps = await readOwnerEventWriteStamps(syncOwnerEmail);
      if (stamps.kind === "read")
        for (const row of candidates) {
          const { account, record, source } = row;
          const key = syncPlanKey(account.id, record.id);
          const snapshot = snapshots.get(key);
          if (
            !snapshot?.savedAt ||
            !checkpointFresh(
              snapshot.savedAt,
              lastCalendarWrite(stamps.byCalendar, row),
            )
          )
            continue;
          syncPlans.set(key, {
            state: snapshot.state,
            expectedState: snapshot.expectedState,
            incremental: true,
          });
          batchItems.set(
            source.id,
            applyCalendarEventPage(
              snapshot.state,
              { items: [], nextSyncToken: snapshot.state.token },
              "incremental",
            ).events,
          );
          reusedAt.set(source.id, snapshot.savedAt);
        }
    }
    // A newly selected calendar can be cold even when its siblings have
    // fresh exact-window checkpoints. Never treat a delta as a full page.
    const canReturnPartialView =
      input.allowPartialView &&
      requiredAccountsCovered &&
      syncBackend !== null &&
      eventCalendarRows.length === snapshots.size &&
      pendingCalendarRows.every(
        ({ account, record, source }) =>
          reusedAt.has(source.id) ||
          snapshots.get(syncPlanKey(account.id, record.id))?.revision === null,
      );
    const dropCheckpoint = async (
      accountId: string,
      recordId: string,
      sourceId: string,
    ): Promise<SyncSnapshot> => {
      const key = syncPlanKey(accountId, recordId);
      const snapshot = snapshots.get(key);
      if (!syncBackend || !snapshot) throw staleSyncResponse();
      flight.assertCurrent();
      const revision = await syncBackend
        .clear(
          syncRecord(accountId, recordId),
          snapshot.revision,
          flight.leaseFor(leaseRecord(accountId, recordId)),
        )
        .catch(calendarSyncUnavailable);
      const unchanged =
        syncMarkers.get(accountId, syncCalendarId(recordId)) ===
        snapshot.expectedState;
      syncMarkers.clear(accountId, syncCalendarId(recordId));
      if (!revision || !unchanged) throw staleSyncResponse();
      const fresh: SyncSnapshot = {
        state: emptyCalendarSyncState(),
        expectedState: undefined,
        revision,
      };
      snapshots.set(key, fresh);
      syncPlans.delete(key);
      pendingSyncStates.delete(sourceId);
      return fresh;
    };
    const retryDeltaContinuation = (): never => {
      try {
        return fail("Calendar sync changed during the read. Retry shortly.", {
          errorCode: "google_calendar_provider_response_incomplete",
          statusCode: 502,
          details: { retryable: true, retryAfterMs: 1000 },
        });
      } catch (error) {
        throw Object.assign(error as object, { calendarSyncRaced: true });
      }
    };
    const assertTerminalDeltaToken = (
      incremental: boolean,
      page: {
        nextPageToken?: string | undefined;
        nextSyncToken?: string | undefined;
      },
    ) => {
      if (incremental && !page.nextPageToken && !page.nextSyncToken)
        retryDeltaContinuation();
    };
    const storeDeltaContinuation = async (
      accountId: string,
      calendarId: string,
      cursor: string,
      staged: import("./calendar-sync-token.js").CalendarSyncState,
    ): Promise<never> => {
      const snapshot = snapshots.get(syncPlanKey(accountId, calendarId));
      if (!syncBackend || !snapshot?.state.token) throw staleSyncResponse();
      flight.assertCurrent();
      const revision = await syncBackend
        .save(
          syncRecord(accountId, calendarId),
          {
            token: snapshot.state.token,
            events: [...snapshot.state.events.values()],
            continuation: { cursor, events: [...staged.events.values()] },
          },
          snapshot.revision,
          flight.leaseFor(leaseRecord(accountId, calendarId)),
        )
        .catch(calendarSyncUnavailable);
      if (!revision) throw staleSyncResponse();
      oversizedDeltas.add(syncPlanKey(accountId, calendarId));
      try {
        return retryDeltaContinuation();
      } catch (error) {
        throw Object.assign(error as object, { deltaContinuationStored: true });
      }
    };
    if (!input.query?.trim()) {
      const groups = new Map<string, typeof eventCalendarRows>();
      for (const row of pendingCalendarRows) {
        if (
          reusedAt.has(row.source.id) ||
          snapshots.get(syncPlanKey(row.account.id, row.record.id))
            ?.continuation
        )
          continue;
        const group = groups.get(row.account.id) ?? [];
        group.push(row);
        groups.set(row.account.id, group);
      }
      await measure("googleBatchRequests", async () => {
        let batchQueue = Promise.resolve();
        const outcomes = await Promise.allSettled(
          [...groups.values()].flatMap((rows) => {
            const batches = [];
            for (let start = 0; start < rows.length; start += 4) {
              const batch = rows.slice(start, start + 4);
              const first = batch[0];
              // The ordinary GET can wait through multiple Retry-After periods
              // before the grid hears about a throttle. Use the same single-attempt
              // transport even when only one new calendar needs to be fetched.
              if (!first || (batch.length < 2 && !canReturnPartialView))
                continue;
              batches.push(
                (batchQueue = batchQueue.then(async () => {
                  const boundary = `batch_${randomUUID()}`;
                  let pending = batch;
                  const collected: import("./google-calendar-batch.js").EventBatchParse =
                    {
                      results: Array(batch.length).fill(undefined),
                      failures: [],
                      continuations: [],
                      syncTokens: Array(batch.length).fill(undefined),
                      expired: [],
                    };
                  const collect = (
                    parsed: import("./google-calendar-batch.js").EventBatchParse,
                  ) => {
                    const originalIndex = (index: number) => {
                      const row = pending[index];
                      if (!row)
                        throw new Error(
                          "Calendar batch response index is invalid.",
                        );
                      return batch.indexOf(row);
                    };
                    parsed.results.forEach((events, index) => {
                      if (events)
                        collected.results[originalIndex(index)] = events;
                    });
                    parsed.syncTokens.forEach((token, index) => {
                      if (token !== undefined)
                        collected.syncTokens[originalIndex(index)] = token;
                    });
                    collected.failures.push(
                      ...parsed.failures.map((failure) => ({
                        ...failure,
                        index: originalIndex(failure.index),
                      })),
                    );
                    collected.continuations.push(
                      ...parsed.continuations.map((continuation) => ({
                        ...continuation,
                        index: originalIndex(continuation.index),
                      })),
                    );
                    collected.expired.push(
                      ...parsed.expired.map(originalIndex),
                    );
                  };
                  try {
                    let attemptedBatch = false;
                    const readBatch = async () => {
                      // One throttled part parks the whole account; a batch that ignores the cooldown is
                      // how a single 403 turned into the 287/min flood.
                      const parkedMs =
                        await calendarReadThrottleRemainingDurable(
                          first.account.id,
                        );
                      if (parkedMs > 0) {
                        recordCalendarCall(
                          {
                            action: "list-events-batch",
                            owner: first.account.id,
                            rangeKey: [query.timeMin, query.timeMax]
                              .filter(Boolean)
                              .join(".."),
                          },
                          "rate-limited",
                        );
                        throw new CalendarBatchRateLimitError({
                          retryable: false,
                          retryAfterMs: parkedMs,
                          rateLimitSource:
                            !attemptedBatch &&
                            hasConfirmedCalendarThrottle(first.account.id)
                              ? "calendar-cooldown"
                              : "provider-governor",
                        });
                      }
                      flight.assertCurrent();
                      attemptedBatch = true;
                      const result = await eventBatchRuntime.executeRequest({
                        provider: GOOGLE_CALENDAR_PROVIDER,
                        method: "POST",
                        path: "https://www.googleapis.com/batch/calendar/v3",
                        headers: {
                          "Content-Type": `multipart/mixed; boundary=${boundary}`,
                        },
                        body: createEventBatch(
                          pending.map(({ record }) => record.id),
                          query,
                          boundary,
                          // A calendar holding a sync token is read incrementally: its part asks for
                          // changes only, because Google rejects a token together with a window.
                          syncBackend
                            ? Object.fromEntries(
                                pending.flatMap(({ record, account }) => {
                                  const snapshot = snapshots.get(
                                    syncPlanKey(account.id, record.id),
                                  );
                                  // No checkpoint could be read: the shared full query, unplanned.
                                  if (!snapshot) return [];
                                  const { state, expectedState } = snapshot;
                                  syncPlans.set(
                                    syncPlanKey(account.id, record.id),
                                    {
                                      state,
                                      expectedState,
                                      incremental: canReadIncrementally(state),
                                    },
                                  );
                                  return [
                                    [
                                      record.id,
                                      calendarEventsQuery({
                                        state,
                                        from: input.from ?? "",
                                        to: input.to ?? "",
                                        maxResults: Number(query.maxResults),
                                      }),
                                    ] as const,
                                  ];
                                }),
                              )
                            : undefined,
                        ),
                        connectionId: first.account.id,
                        accountId: first.account.accountId,
                        maxBytes: 2 * 1024 * 1024,
                      });
                      const response =
                        isRecord(result) && isRecord(result.response)
                          ? result.response
                          : null;
                      const throttled =
                        response?.status === 429 ||
                        (response?.status === 403 &&
                          ((typeof response.text === "string" &&
                            calendarResponseLimit(response.text)) ||
                            calendarResponseLimit(
                              JSON.stringify(response.json ?? {}),
                            )));
                      recordCalendarCall(
                        {
                          action: "list-events-batch",
                          owner: first.account.id,
                          rangeKey: [query.timeMin, query.timeMax]
                            .filter(Boolean)
                            .join(".."),
                        },
                        throttled
                          ? "rate-limited"
                          : response?.status === 403
                            ? "forbidden"
                            : response?.ok === true
                              ? "ok"
                              : "error",
                      );
                      if (response && throttled) {
                        // Park the ACCOUNT here, not just this call: every other caller (a second window,
                        // a single re-read, another page) must honour the same cooldown.
                        const parkedAccountId = first.account.id;
                        throw new CalendarBatchRateLimitError({
                          retryable: !isGovernorExhausted(response),
                          retryAfterMs: await parkCalendarAccount(
                            parkedAccountId,
                            responseRetryAfter(response),
                          ),
                          rateLimitSource: isGovernorExhausted(response)
                            ? "provider-governor"
                            : "provider-response",
                        });
                      }
                      if (
                        !response ||
                        response.ok !== true ||
                        response.truncated === true ||
                        typeof response.contentType !== "string" ||
                        typeof response.text !== "string"
                      )
                        return;
                      try {
                        const parsed = parseEventBatch(
                          response.contentType,
                          response.text,
                          pending.length,
                          pending.map(
                            ({ account, record }) =>
                              syncPlans.get(syncPlanKey(account.id, record.id))
                                ?.incremental === true,
                          ),
                        );
                        if (!parsed) return undefined;
                        collect(parsed);
                        pending = batch;
                        return collected;
                      } catch (error) {
                        if (
                          error instanceof CalendarBatchRateLimitError &&
                          error.partial
                        ) {
                          collect(error.partial.parsed);
                          pending = error.partial.throttled.map(
                            (index) => pending[index]!,
                          );
                        }
                        throw error;
                      }
                    };
                    let parsed: Awaited<ReturnType<typeof readBatch>>;
                    try {
                      parsed = await retryCalendarBatch(
                        readBatch,
                        undefined,
                        (delay) =>
                          paceCalendarThrottle(first.account.id, delay),
                      );
                    } catch (error) {
                      if (error instanceof CalendarBatchRateLimitError) {
                        collected.results.forEach((events, index) => {
                          const row = batch[index];
                          if (
                            row &&
                            events &&
                            !collected.continuations.some(
                              (part) => part.index === index,
                            )
                          ) {
                            if (canReturnPartialView)
                              batchItems.set(row.source.id, events);
                            const token = collected.syncTokens[index];
                            const plan = syncPlans.get(
                              syncPlanKey(row.account.id, row.record.id),
                            );
                            if (
                              token &&
                              (plan?.incremental ||
                                (canReturnPartialView &&
                                  (reusedAt.size || reopenScope)))
                            ) {
                              const applied = applyCalendarEventPage(
                                plan?.state ?? emptyCalendarSyncState(),
                                { items: events, nextSyncToken: token },
                                plan?.incremental ? "incremental" : "full",
                              );
                              pendingSyncStates.set(
                                row.source.id,
                                applied.state,
                              );
                            }
                          }
                        });
                      }
                      throw error;
                    } finally {
                      // A different part can park this batch before mapping.
                      // A denied calendar must also stay out of the next cold read.
                      for (const { index, status } of collected.failures) {
                        if (status !== 401 && status !== 403 && status !== 404)
                          continue;
                        const row = batch[index];
                        if (
                          !row ||
                          !snapshots.get(
                            syncPlanKey(row.account.id, row.record.id),
                          )?.state.token
                        )
                          continue;
                        await dropCheckpoint(
                          row.account.id,
                          row.record.id,
                          row.source.id,
                        );
                      }
                    }
                    // Charge each SUB-REQUEST, not each multipart HTTP request: one batch carries one
                    // Events.List per calendar, and the census has to see that to attribute row 572.
                    pending.forEach(({ record }, index) => {
                      const failed = parsed?.failures.some(
                        (failure) => failure.index === index,
                      );
                      const expired = parsed?.expired.includes(index);
                      recordCalendarCall(
                        {
                          action: "list-events-part",
                          owner: record.id,
                          rangeKey: [query.timeMin, query.timeMax]
                            .filter(Boolean)
                            .join(".."),
                        },
                        expired ? "not-found" : failed ? "error" : "ok",
                      );
                    });
                    for (const [index, row] of pending.entries()) {
                      if (
                        !parsed?.results[index] &&
                        !parsed?.expired.includes(index)
                      )
                        continue;
                      const plan = syncPlans.get(
                        syncPlanKey(row.account.id, row.record.id),
                      );
                      if (
                        plan &&
                        syncMarkers.get(
                          row.account.id,
                          syncCalendarId(row.record.id),
                        ) !== plan.expectedState
                      )
                        throw staleSyncResponse();
                    }
                    parsed?.results.forEach((events, index) => {
                      const row = pending[index];
                      if (!events || !row) return;
                      // Merge through the same rules the single-calendar reader uses: a full part
                      // replaces what we hold, an incremental part merges by id and drops what the
                      // provider reports cancelled, and the token only advances on the last page.
                      // The result is filtered to this read's window, because an incremental part
                      // returns changes from any point in time.
                      const plan = syncPlans.get(
                        syncPlanKey(row.account.id, row.record.id),
                      );
                      if (!plan) {
                        // Unplanned (no checkpoint): paint exactly what the part returned.
                        batchItems.set(row.source.id, events);
                        return;
                      }
                      const page = {
                        items: events,
                        nextSyncToken: parsed.syncTokens[index],
                        nextPageToken: parsed.continuations.find(
                          (continuation) => continuation.index === index,
                        )?.nextPageToken,
                      };
                      assertTerminalDeltaToken(plan.incremental, page);
                      const applied = applyCalendarEventPage(
                        plan.state,
                        page,
                        plan.incremental ? "incremental" : "full",
                      );
                      pendingSyncStates.set(row.source.id, applied.state);
                      // No window filter here: this layer carries the provider's own event shape and
                      // the payload is sliced to the window after normalization. Filtering here dropped
                      // events the caller still has to decide about (and, when the shape was unreadable,
                      // filtered nothing at all).
                      batchItems.set(row.source.id, applied.events);
                    });
                    // A 410 means the token is dead: the checkpoint is dropped and the calendar falls
                    // through to its own read below, which now lists the window in full once.
                    await Promise.all(
                      (parsed?.expired ?? []).map(async (index) => {
                        const row = pending[index];
                        if (!row) return;
                        const plan = syncPlans.get(
                          syncPlanKey(row.account.id, row.record.id),
                        );
                        if (!plan?.incremental) {
                          batchFailures.set(row.source.id, { status: 410 });
                          return;
                        }
                        await dropCheckpoint(
                          row.account.id,
                          row.record.id,
                          row.source.id,
                        );
                      }),
                    );
                    parsed?.failures.forEach(({ index, status, reason }) => {
                      const row = pending[index];
                      if (row)
                        batchFailures.set(row.source.id, {
                          status,
                          ...(reason === undefined ? {} : { reason }),
                        });
                    });
                    parsed?.continuations.forEach(
                      ({ index, nextPageToken }) => {
                        const row = pending[index];
                        if (row)
                          batchContinuations.set(row.source.id, nextPageToken);
                      },
                    );
                  } catch (error) {
                    if (
                      error instanceof StaleCalendarSyncResponseError ||
                      isCalendarAdmissionError(error) ||
                      (isRecord(error) &&
                        (error.errorCode === "google_calendar_read_retryable" ||
                          error.errorCode ===
                            "google_calendar_provider_response_incomplete"))
                    )
                      throw error;
                    if (error instanceof CalendarBatchRateLimitError) {
                      const retryAfterMs =
                        error.rateLimitSource === "provider-batch-part"
                          ? await parkCalendarAccount(
                              first.account.id,
                              error.retryAfterMs,
                            )
                          : error.retryAfterMs;
                      fail(
                        "Google Calendar event list was rate limited. Retry shortly.",
                        {
                          errorCode: "google_calendar_provider_failed",
                          statusCode: 429,
                          details: {
                            rateLimitSource: error.rateLimitSource,
                            retryAfterMs,
                          },
                        },
                      );
                    }
                    // Individual reads retain provider error handling and pagination.
                  }
                })),
              );
            }
            return batches;
          }),
        );
        const failed = outcomes.find(
          (outcome) => outcome.status === "rejected",
        );
        if (failed) {
          const error: unknown = failed.reason;
          if (
            canReturnPartialView &&
            isRecord(error) &&
            error.statusCode === 429
          ) {
            flight.assertCurrent();
            for (const id of batchContinuations.keys()) batchItems.delete(id);
            const partial = new ThrottledCalendarView(
              error,
              batchItems,
              startedAt,
              reusedAt,
            );
            // The leased SQL read above must still show no revision for ANY
            // selected calendar. A checkpoint, tombstone or continuation wins.
            const origin = isRecord(error.details)
              ? error.details.rateLimitSource
              : null;
            const coldView =
              reopenScope && epoch === eventReadEpoch && !reusedAt.size;
            if (
              coldView &&
              origin === "calendar-cooldown" &&
              !batchItems.size
            ) {
              partial.reopened = true;
              for (const { record, source } of pendingCalendarRows) {
                const page = parkedPages.get(record);
                if (page?.scope !== reopenScope) continue;
                batchItems.set(source.id, page.events);
                reusedAt.set(source.id, page.savedAt);
              }
            }
            if (!batchItems.size) throw partial.failure;
            // An entirely cold view may retain individual pages only in memory.
            // Only an already seeded account may extend its SQL checkpoints.
            const remember = coldView && origin === "provider-batch-part";
            if ((reusedAt.size || remember) && pendingSyncStates.size) {
              const stamps = await readOwnerEventWriteStamps(syncOwnerEmail);
              if (stamps.kind === "unreadable") throw partial;
              const seededAccounts = new Set<string>();
              const complete: typeof eventCalendarRows = [];
              for (const row of pendingCalendarRows) {
                const { account, record, source } = row;
                if (
                  !verifiedPartialCalendar(row, partial, stamps.byCalendar)
                    ?.events.length
                )
                  continue;
                if (reusedAt.has(source.id)) seededAccounts.add(account.id);
                else if (
                  pendingSyncStates.get(source.id)?.token &&
                  snapshots.get(syncPlanKey(account.id, record.id))
                    ?.revision === null
                )
                  complete.push(row);
              }
              if (remember && reopenScope) {
                flight.assertCurrent();
                if (epoch !== eventReadEpoch) throw partial;
                const now = Date.now();
                for (const { account, record, source } of complete) {
                  if (
                    record.hidden ||
                    !hasConfirmedCalendarThrottle(account.id, now)
                  )
                    continue;
                  const state = pendingSyncStates.get(source.id);
                  if (state?.token)
                    parkedPages.set(record, {
                      scope: reopenScope,
                      savedAt: new Date(startedAt).toISOString(),
                      until:
                        now + calendarReadThrottleRemaining(account.id, now),
                      events: [...state.events.values()],
                    });
                }
                throw partial;
              }
              await saveCheckpoints(
                complete.filter(({ account }) =>
                  seededAccounts.has(account.id),
                ),
                startedAt,
              );
            }
            throw partial;
          }
          await saveCompletedDeltas(error);
          throw error;
        }
      });
    }
    const results = await measure("googleEventFallbackAndMapping", () =>
      mapWithConcurrency(
        eventCalendarRows,
        GOOGLE_CALENDAR_EVENT_READ_CONCURRENCY,
        async (row) =>
          shareEventRead(
            calendarReadKey(row),
            async () => {
              const { account, record, source } = row;
              const unreadablePart = {
                searchIncomplete: false,
                events: [] as CalendarEvent[],
                unreadableEvents: 1,
                unreadableConferenceLinks: 0,
                unreadableAttachments: 0,
              };
              const permanent = batchFailures.get(source.id);
              // A delta part that failed for good is re-listed in full once; only a full listing's
              // failure makes the calendar unreadable for this refresh.
              const relistPart = Boolean(
                permanent?.reason === "invalidSyncToken" &&
                syncPlans.get(syncPlanKey(account.id, record.id))?.incremental,
              );
              if (permanent && !relistPart) return unreadablePart;
              const cachedBatch = batchItems.get(source.id);
              const planKey = syncPlanKey(account.id, record.id);
              const eventsPath = `/calendars/${encodePathSegment(record.id)}/events`;
              const maxPages = Math.max(
                1,
                Math.ceil(eventLimit / Math.min(eventLimit, 250)),
              );
              const assertUnchanged = (
                expected:
                  | import("./calendar-sync-token.js").CalendarSyncState
                  | undefined,
              ) => {
                if (
                  syncMarkers.get(account.id, syncCalendarId(record.id)) !==
                  expected
                )
                  throw staleSyncResponse();
              };
              // One calendar on its own, planned from its stored checkpoint: a token asks for the
              // changes since it, no token lists the window in full. Either way the last page's token
              // is captured, so the next read - in this process or a cold one - can be incremental.
              // A lone calendar used to be listed in full on every read, checkpoint or not.
              const readIndividually = async (
                snapshot: SyncSnapshot,
              ): Promise<{ items: unknown[]; truncated: boolean }> => {
                const incremental = canReadIncrementally(snapshot.state);
                if (
                  incremental &&
                  relistOversizedDeltas &&
                  oversizedDeltas.has(planKey)
                )
                  return readIndividually(
                    await dropCheckpoint(account.id, record.id, source.id),
                  );
                const state = snapshot.continuation
                  ? {
                      token: snapshot.state.token,
                      events: new Map(
                        snapshot.continuation.events.map((event) => [
                          event.id as string,
                          event,
                        ]),
                      ),
                    }
                  : snapshot.state;
                let page: Awaited<ReturnType<typeof requestCollection>>;
                try {
                  page = await requestCollection({
                    connection: account,
                    path: eventsPath,
                    query: incremental
                      ? {
                          ...calendarEventsQuery({
                            state,
                            from: input.from ?? "",
                            to: input.to ?? "",
                            maxResults: Number(query.maxResults),
                          }),
                          pageToken: snapshot.continuation?.cursor,
                        }
                      : query,
                    itemsPath: "items",
                    capturePages: true,
                    assertCurrent: flight.assertCurrent,
                    allowTruncatedPagination: incremental,
                    label: "event list",
                    action: `list-events:${input.caller ?? "unspecified"}`,
                    maxPages,
                  });
                } catch (error) {
                  if (
                    snapshot.continuation &&
                    isRecord(error) &&
                    error.invalidPageToken === true
                  )
                    return readIndividually({
                      ...snapshot,
                      continuation: undefined,
                    });
                  if (!incremental || !relistAfterDeltaFailure(error))
                    throw error;
                  return readIndividually(
                    await dropCheckpoint(account.id, record.id, source.id),
                  );
                }
                assertUnchanged(snapshot.expectedState);
                assertTerminalDeltaToken(incremental, page);
                syncPlans.set(planKey, {
                  state,
                  expectedState: snapshot.expectedState,
                  incremental,
                });
                const applied = applyCalendarEventPage(
                  state,
                  {
                    items: page.items,
                    nextSyncToken: page.nextSyncToken,
                    nextPageToken: page.nextPageToken,
                  },
                  incremental ? "incremental" : "full",
                );
                if (page.nextPageToken)
                  await storeDeltaContinuation(
                    account.id,
                    record.id,
                    page.nextPageToken,
                    applied.state,
                  );
                pendingSyncStates.set(source.id, applied.state);
                return { items: applied.events, truncated: page.truncated };
              };
              const readListedEvents = async (): Promise<{
                items: unknown[];
                truncated: boolean;
              }> => {
                flight.assertCurrent();
                if (relistPart)
                  return readIndividually(
                    await dropCheckpoint(account.id, record.id, source.id),
                  );
                if (batchContinuations.has(source.id)) {
                  const plan = syncPlans.get(planKey);
                  // A continuation page is part of the same read as its first page, so its events
                  // and - crucially - the final nextSyncToken must reach sync state. An incremental
                  // calendar keeps asking by token: re-sending the window would restart the listing.
                  const readContinuation = () =>
                    requestCollection({
                      connection: account,
                      path: eventsPath,
                      query: {
                        ...(plan?.incremental
                          ? calendarEventsQuery({
                              state: plan.state,
                              from: input.from ?? "",
                              to: input.to ?? "",
                              maxResults: Number(query.maxResults),
                            })
                          : query),
                        pageToken: batchContinuations.get(source.id),
                      },
                      itemsPath: "items",
                      capturePages: Boolean(plan),
                      assertCurrent: flight.assertCurrent,
                      label: "event list",
                      action: `list-events:continuation:${input.caller ?? "unspecified"}`,
                      allowTruncatedPagination:
                        Boolean(input.query?.trim()) ||
                        plan?.incremental === true,
                      maxPages,
                    });
                  let continuationPage: Awaited<
                    ReturnType<typeof readContinuation>
                  >;
                  try {
                    continuationPage = await readContinuation();
                  } catch (error) {
                    const restartDelta =
                      isRecord(error) && error.invalidPageToken === true;
                    if (
                      !plan?.incremental ||
                      (!restartDelta && !relistAfterDeltaFailure(error))
                    )
                      throw error;
                    batchItems.delete(source.id);
                    if (restartDelta) {
                      const snapshot = snapshots.get(planKey);
                      if (!snapshot) throw staleSyncResponse();
                      pendingSyncStates.delete(source.id);
                      return readIndividually(snapshot);
                    }
                    return readIndividually(
                      await dropCheckpoint(account.id, record.id, source.id),
                    );
                  }
                  if (!plan)
                    // Unplanned (no checkpoint): keep the pages together exactly as listed.
                    return {
                      items: [
                        ...(batchItems.get(source.id) ?? []),
                        ...continuationPage.items,
                      ],
                      truncated: continuationPage.truncated,
                    };
                  assertUnchanged(plan.expectedState);
                  assertTerminalDeltaToken(plan.incremental, continuationPage);
                  // Page 1 stayed private until the continuation succeeded.
                  const applied = applyCalendarEventPage(
                    pendingSyncStates.get(source.id) ?? plan.state,
                    {
                      items: continuationPage.items,
                      nextSyncToken: continuationPage.nextSyncToken,
                      nextPageToken: continuationPage.nextPageToken,
                    },
                    plan.incremental ? "incremental" : "full-continuation",
                  );
                  if (plan.incremental && continuationPage.nextPageToken)
                    await storeDeltaContinuation(
                      account.id,
                      record.id,
                      continuationPage.nextPageToken,
                      applied.state,
                    );
                  if (continuationPage.truncated)
                    pendingSyncStates.delete(source.id);
                  else pendingSyncStates.set(source.id, applied.state);
                  return {
                    items: applied.events,
                    truncated: continuationPage.truncated,
                  };
                }
                if (cachedBatch)
                  return { items: cachedBatch, truncated: false };
                const snapshot = snapshots.get(planKey);
                if (snapshot) return readIndividually(snapshot);
                return requestCollection({
                  connection: account,
                  path: eventsPath,
                  query,
                  itemsPath: "items",
                  assertCurrent: flight.assertCurrent,
                  label: "event list",
                  action: `list-events:${input.caller ?? "unspecified"}`,
                  allowTruncatedPagination: Boolean(input.query?.trim()),
                  maxPages,
                });
              };
              let listed: { items: unknown[]; truncated: boolean };
              try {
                listed = await readListedEvents();
              } catch (error) {
                // A single remaining calendar is read outside the batch. Drop
                // its checkpoint on denial just as for a forbidden batch part.
                // Keep the failure identifiable across shared reads.
                if (
                  incrementalEligible &&
                  !relistPart &&
                  !record.primary &&
                  !batchContinuations.has(source.id) &&
                  isRecord(error) &&
                  error.statusCode === 403 &&
                  error.errorCode === "google_calendar_permission_denied"
                ) {
                  if (snapshots.get(planKey)?.state.token)
                    await dropCheckpoint(account.id, record.id, source.id);
                  return { ...unreadablePart, deniedCalendarId: source.id };
                }
                if (
                  !relistPart ||
                  error instanceof StaleCalendarSyncResponseError ||
                  (isRecord(error) &&
                    error.errorCode === "google_calendar_read_retryable") ||
                  isProviderPausedRead(error)
                )
                  throw error;
                return unreadablePart;
              }
              const { items: listedEvents, truncated } = listed;
              // A search is ordered by start time and capped, so early instances of a long series can
              // fill the page and push a later modified occurrence out of it. Modified occurrences are
              // stored as their own events, so a capped search also asks for those directly.
              const searching = Boolean(input.query?.trim());
              const capped =
                searching && listedEvents.length >= Number(query.maxResults);
              let events = listedEvents;
              if (capped) {
                const exceptions = await requestCollection({
                  connection: account,
                  path: `/calendars/${encodePathSegment(record.id)}/events`,
                  query: {
                    q: query.q,
                    singleEvents: false,
                    timeMin: query.timeMin,
                    timeMax: query.timeMax,
                    maxResults: 250,
                  },
                  itemsPath: "items",
                  label: "event list",
                  action: `list-events:exceptions:${input.caller ?? "unspecified"}`,
                  allowTruncatedPagination: true,
                  maxPages: 1,
                });
                const held = new Set(
                  listedEvents.map((event) =>
                    isRecord(event) ? event.id : undefined,
                  ),
                );
                const room = Math.max(1, Math.floor(listedEvents.length / 2));
                const modified = exceptions.items
                  .filter(
                    (event) =>
                      isRecord(event) &&
                      typeof event.recurringEventId === "string" &&
                      isRecord(event.originalStartTime) &&
                      !held.has(event.id),
                  )
                  .slice(0, room);
                // The modified occurrences take the last slots, so the page stays within its cap.
                events = [
                  ...listedEvents.slice(
                    0,
                    listedEvents.length - modified.length,
                  ),
                  ...modified,
                ];
              }
              const mappedEvents: CalendarEvent[] = [];
              let unreadableEvents = 0;
              let unreadableConferenceLinks = 0;
              let unreadableAttachments = 0;
              for (const event of events) {
                if (isSparseCancelledEvent(event)) continue;
                try {
                  const mapped = mapGoogleEventWithIssues(
                    event,
                    source,
                    account,
                  );
                  const incremental = syncPlans.get(
                    syncPlanKey(account.id, record.id),
                  )?.incremental;
                  const from = Date.parse(input.from ?? "");
                  const to = Date.parse(input.to ?? "");
                  if (
                    !incremental ||
                    !Number.isFinite(from) ||
                    !Number.isFinite(to) ||
                    (Date.parse(mapped.event.startAt) < to &&
                      Date.parse(mapped.event.endAt) > from)
                  )
                    mappedEvents.push(mapped.event);
                  unreadableConferenceLinks += mapped.unreadableConferenceLinks;
                  unreadableAttachments += mapped.unreadableAttachments;
                } catch {
                  unreadableEvents++;
                }
              }
              if (truncated && mappedEvents.length < eventLimit) {
                fail(
                  "Google Calendar event list returned an incomplete response. Narrow the date range and retry.",
                  {
                    errorCode: "google_calendar_provider_response_incomplete",
                    statusCode: 502,
                  },
                );
              }
              return {
                // A search that stopped at its cap did not scan the whole range.
                searchIncomplete: capped || (searching && truncated),
                events: mappedEvents,
                unreadableEvents,
                unreadableConferenceLinks,
                unreadableAttachments,
              };
            },
            [row.source.id],
          ),
        incrementalEligible,
      ),
    ).catch(async (error: unknown) => {
      await saveCompletedDeltas(error);
      throw error;
    });
    await saveCheckpoints(eventCalendarRows);
    return results;

    // A later part or GET can be throttled after another calendar returned
    // a complete delta. Commit its cancellations before reading the mirror.
    async function saveCompletedDeltas(error: unknown) {
      if (
        !pendingSyncStates.size ||
        !isProviderPausedRead(error) ||
        !isRecord(error) ||
        error.statusCode !== 429
      )
        return;
      const complete = pendingCalendarRows.filter(
        ({ account, record, source }) =>
          syncPlans.get(syncPlanKey(account.id, record.id))?.incremental &&
          !batchContinuations.has(source.id) &&
          pendingSyncStates.get(source.id)?.token,
      );
      if (!complete.length) return;
      const stamps = await readOwnerEventWriteStamps(syncOwnerEmail);
      if (stamps.kind === "unreadable") throw error;
      await saveCheckpoints(
        complete.filter(
          (row) => lastCalendarWrite(stamps.byCalendar, row) < startedAt,
        ),
      );
    }

    async function saveCheckpoints(
      rows: typeof eventCalendarRows,
      readStartedAt?: number,
    ) {
      if (!syncBackend) return;
      flight.assertCurrent();
      // Every save settles before a lost race is reported, so no sibling save can move a marker while
      // the retry is already planning.
      const saved = await Promise.allSettled(
        rows.map(async ({ account, record, source }) => {
          const state = pendingSyncStates.get(source.id);
          const snapshot = snapshots.get(syncPlanKey(account.id, record.id));
          if (!state?.token || !snapshot) return;
          let revision: string | null;
          try {
            revision = await persistSyncToken({
              backend: syncBackend,
              record: syncRecord(account.id, record.id),
              token: state.token,
              events: state.events,
              expectedRevision: snapshot.revision,
              readStartedAt,
              lease: flight.leaseFor(leaseRecord(account.id, record.id)),
            });
          } catch {
            calendarSyncUnavailable();
          }
          if (
            !revision ||
            syncMarkers.get(account.id, syncCalendarId(record.id)) !==
              snapshot.expectedState
          ) {
            syncMarkers.clear(account.id, syncCalendarId(record.id));
            throw staleSyncResponse();
          }
          syncMarkers.set(account.id, syncCalendarId(record.id), state);
        }),
      );
      const lost = saved.find((outcome) => outcome.status === "rejected");
      if (lost) throw lost.reason;
    }
  };
  const mapWindowEvents = (
    { account, source }: (typeof eventCalendarRows)[number],
    events: readonly unknown[],
  ) => {
    const from = Date.parse(input.from ?? "");
    const to = Date.parse(input.to ?? "");
    const result = {
      searchIncomplete: false,
      events: [] as CalendarEvent[],
      unreadableEvents: 0,
      unreadableConferenceLinks: 0,
      unreadableAttachments: 0,
    };
    for (const event of events) {
      if (
        isSparseCancelledEvent(event) ||
        (isRecord(event) && event.status === "cancelled")
      )
        continue;
      try {
        const mapped = mapGoogleEventWithIssues(event, source, account);
        if (
          Date.parse(mapped.event.startAt) < to &&
          Date.parse(mapped.event.endAt) > from
        )
          result.events.push(mapped.event);
        result.unreadableConferenceLinks += mapped.unreadableConferenceLinks;
        result.unreadableAttachments += mapped.unreadableAttachments;
      } catch {
        result.unreadableEvents++;
      }
    }
    return result;
  };
  const verifiedPartialCalendar = (
    row: (typeof eventCalendarRows)[number],
    partial: ThrottledCalendarView,
    stamps: ReadonlyMap<string, number>,
  ) => {
    const page = partial.pages.get(row.source.id);
    if (!page || row.record.accessRole === "freeBusyReader") return null;
    if (partial.reopened) {
      const saved = parkedPages.get(row.record);
      if (
        !saved ||
        saved.events !== page ||
        saved.scope !== reopenScope ||
        saved.until <= Date.now() ||
        !hasConfirmedCalendarThrottle(row.account.id)
      )
        return null;
    }
    const lastWrite = lastCalendarWrite(stamps, row);
    const savedAt = partial.reusedAt.get(row.source.id);
    if (
      lastWrite >= partial.startedAt ||
      (savedAt && !checkpointFresh(savedAt, lastWrite))
    )
      return null;
    const result = mapWindowEvents(row, page);
    return result.unreadableEvents ? null : result;
  };
  // The provider is paused or throttled: serve each calendar's stored mirror of this window rather
  // than an error, but only when EVERY calendar in the read has one - a partial set would show a
  // calendar as empty. The mirror is the base the last checkpoint was saved with, so it holds what
  // the last successful read showed plus the changes merged since; it is sliced to the window.
  const storedWindowResults = async (
    mode: "fresh" | "throttled" | "paused",
  ) => {
    if (!incrementalEligible || !requiredAccountsCovered) return null;
    const backend = await createSyncTokenBackend().catch(() => null);
    if (!backend) return null;
    const stamps =
      mode !== "paused"
        ? await readOwnerEventWriteStamps(syncOwnerEmail)
        : undefined;
    if (stamps?.kind === "unreadable") return null;
    let storedAt: string | null = null;
    const results: ReturnType<typeof mapWindowEvents>[] = [];
    for (const row of eventCalendarRows) {
      const { account, record } = row;
      const stored = await backend
        .load(syncRecord(account.id, record.id))
        .catch((error: unknown) => {
          if (error instanceof InvalidCalendarSyncMirrorError)
            failCorruptCalendarSyncMirror(error);
          return null;
        });
      if (!stored?.token || record.accessRole === "freeBusyReader") return null;
      if (
        stamps?.kind === "read" &&
        (stored.continuation ||
          stored.invalidContinuation ||
          !checkpointFresh(
            stored.savedAt,
            lastCalendarWrite(stamps.byCalendar, row),
            mode === "fresh" ? EVENT_READ_TTL_MS : STALE_RANGE_MAX_AGE_MS,
          ))
      )
        return null;
      if (stored.savedAt && (!storedAt || stored.savedAt < storedAt))
        storedAt = stored.savedAt;
      const result = mapWindowEvents(row, stored.events);
      if (mode !== "paused" && result.unreadableEvents) return null;
      results.push(result);
    }
    return { results, storedAt: storedAt ?? new Date(0).toISOString() };
  };
  let providerPaused: CalendarPayload["providerPaused"];
  const rowReadKeys = eventCalendarRows.map(calendarReadKey);
  const windowReadKey = keyParts
    ? JSON.stringify([
        ...keyParts,
        eventCalendarRows.map(({ account, record }) => [
          account.id,
          account.accountId,
          record.id,
        ]),
        query,
      ])
    : null;
  const reopenScope =
    input.allowPartialView &&
    input.caller === "view-load" &&
    accountCalendars.length === 1 &&
    incrementalEligible &&
    windowReadKey
      ? JSON.stringify([windowReadKey, input.connectionId, eventLimit])
      : null;
  const shareWindowEventRead = () =>
    shareEventRead(
      windowReadKey,
      async () => {
        // A read that lost a checkpoint race (another read in this process or another instance saved
        // first) never merges its response; it plans once more from the winner's checkpoint.
        let staleAttempts = 0;
        for (let round = 1; ; round += 1) {
          try {
            return await withCalendarSyncLeases(
              incrementalEligible
                ? eventCalendarRows.map(({ account, record }) =>
                    leaseRecord(account.id, record.id),
                  )
                : [],
              readEventResults,
              checkpointReuseEnabled
                ? async () => {
                    const stored = await storedWindowResults("fresh");
                    return stored === null ? null : stored.results;
                  }
                : undefined,
            );
          } catch (error) {
            // A refused read must evict normal successes, but isn't a write.
            for (const { source } of eventCalendarRows)
              evictSharedEventReads(source.id);
            if (isRecord(error) && error.deltaContinuationStored === true) {
              if (round < deltaContinuationRounds) continue;
              if (deltaContinuationRounds > 1 && !relistOversizedDeltas) {
                relistOversizedDeltas = true;
                continue;
              }
            }
            if (
              error instanceof StaleCalendarSyncResponseError ||
              (isRecord(error) && error.calendarSyncRaced === true)
            ) {
              if (staleAttempts++ === 0) continue;
              if (!(error instanceof StaleCalendarSyncResponseError))
                throw error;
              fail("Calendar sync changed during the read. Retry shortly.", {
                errorCode: "google_calendar_read_retryable",
                statusCode: 502,
                details: { retryable: true, retryAfterMs: 1000 },
              });
            }
            throw error;
          }
        }
      },
      eventCalendarRows.map(({ source }) => source.id),
      incrementalEligible ? rowReadKeys : undefined,
    );
  const eventResultsByCalendar = await measure("googleEventLists", () => {
    if (incrementalEligible && !freshEventRead(windowReadKey)) {
      type CalendarRead = Awaited<ReturnType<typeof readEventResults>>[number];
      const requested = new Set(rowReadKeys);
      const cached = new Map<string | null, CalendarRead>();
      const now = Date.now();
      for (const {
        calendarReadKeys,
        expires,
        value,
      } of eventReadsCache.values()) {
        if (!calendarReadKeys || expires <= now) continue;
        const results = value as CalendarRead[];
        calendarReadKeys.forEach((key, index) => {
          const result = results[index];
          if (result && requested.has(key)) cached.set(key, result);
        });
      }
      const results = rowReadKeys.map((key) => cached.get(key));
      if (results.every((result) => result !== undefined))
        return Promise.resolve(structuredClone(results));
    }
    return shareWindowEventRead();
  }).catch(async (failure: unknown) => {
    // Incomplete answers must stay out of the shared success cache.
    const partial =
      failure instanceof ThrottledCalendarView ? failure : undefined;
    const error = partial ? partial.failure : failure;
    if (!isProviderPausedRead(error)) throw error;
    if (isRecord(error) && error.statusCode === 429) {
      const delay = isRecord(error.details)
        ? error.details.retryAfterMs
        : undefined;
      const wait =
        typeof delay === "number" && Number.isFinite(delay) ? delay : 0;
      const retryAfterMs =
        partial?.reopened && wait > 0
          ? wait
          : Math.max(CALENDAR_THROTTLE_COOLDOWN_MS, wait);
      if (partial && input.allowPartialView && requiredAccountsCovered) {
        const stamps = await readOwnerEventWriteStamps(syncOwnerEmail);
        if (stamps.kind === "unreadable") throw error;
        let storedAt: string | undefined;
        const results = eventCalendarRows.flatMap((row) => {
          const result = verifiedPartialCalendar(
            row,
            partial,
            stamps.byCalendar,
          );
          if (!result) return [];
          const savedAt = partial.reusedAt.get(row.source.id);
          if (
            savedAt &&
            result.events.length &&
            (!storedAt || savedAt < storedAt)
          )
            storedAt = savedAt;
          return [result];
        });
        if (!results.some((result) => result.events.length)) throw error;
        providerPaused = storedAt
          ? { storedAt, retryAfterMs }
          : { retryAfterMs };
        return results;
      }
      const stored = await storedWindowResults("throttled");
      if (!stored) throw error;
      providerPaused = { storedAt: stored.storedAt, retryAfterMs };
      return stored.results;
    }
    const stored = await storedWindowResults("paused");
    if (!stored) throw error;
    providerPaused = { storedAt: stored.storedAt };
    return stored.results;
  });
  // Rows can be reused by callers with a different selection or stricter
  // requirements. Only the view can use an incomplete window, and only when
  // it also has a readable, uncapped calendar from the affected account.
  if (eventResultsByCalendar.some((row) => "deniedCalendarId" in row)) {
    const selected = new Map(
      eventCalendarRows.map((row) => [row.source.id, row]),
    );
    const readableAccounts = new Set<string>();
    for (const { events, unreadableEvents } of eventResultsByCalendar) {
      const first = events[0];
      if (!first || unreadableEvents || events.length >= eventLimit) continue;
      const row = selected.get(first.calendarId);
      if (row && row.record.accessRole !== "freeBusyReader")
        readableAccounts.add(row.account.id);
    }
    for (const result of eventResultsByCalendar) {
      if (!("deniedCalendarId" in result)) continue;
      const denied =
        typeof result.deniedCalendarId === "string"
          ? selected.get(result.deniedCalendarId)
          : undefined;
      if (
        !input.allowPartialView ||
        input.caller !== "view-load" ||
        !requiredAccountsCovered ||
        !denied ||
        denied.record.primary ||
        !readableAccounts.has(denied.account.id)
      )
        throwProviderAuthorizationFailure(403, "event list");
    }
  }
  const unreadableEvents = eventResultsByCalendar.reduce(
    (count, result) => count + result.unreadableEvents,
    0,
  );
  const unreadableConferenceLinks = eventResultsByCalendar.reduce(
    (count, result) => count + result.unreadableConferenceLinks,
    0,
  );
  const unreadableAttachments = eventResultsByCalendar.reduce(
    (count, result) => count + result.unreadableAttachments,
    0,
  );
  // Sorted before the limit for window reads too: the per-calendar results arrive in calendar-list
  // order, so slicing them unsorted dropped every event of the calendars listed last (a shared
  // calendar the user just turned on) whole, instead of the latest events of the window.
  const events = eventResultsByCalendar
    .flatMap((result) => result.events)
    .sort(
      (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
    );
  return {
    calendars,
    connectionIds: connectionRecords.map(({ connection }) => connection.id),
    catalogedConnectionIds: availableConnections.map((account) => account.id),
    events: events.slice(0, eventLimit),
    searchIncomplete: eventResultsByCalendar.some(
      (result) => result.searchIncomplete === true,
    ),
    coverageComplete: Boolean(
      !providerPaused &&
      input.from &&
      input.to &&
      !input.query?.trim() &&
      requiredAccountsCovered &&
      unreadableEvents === 0 &&
      events.length <= eventLimit,
    ),
    ...(unreadableEvents > 0 ||
    unreadableConferenceLinks > 0 ||
    unreadableAttachments > 0
      ? {
          eventReadIssues: {
            ...(unreadableEvents > 0 ? { unreadableEvents } : {}),
            ...(unreadableAttachments > 0 ? { unreadableAttachments } : {}),
            ...(unreadableConferenceLinks > 0
              ? { unreadableConferenceLinks }
              : {}),
          },
        }
      : {}),
    ...(providerPaused ? { providerPaused } : {}),
    connection,
  };
}

/**
 * A read that failed because the provider is paused or throttled, as opposed to one that failed:
 * the gate's pause, a parked account, or a 429 the batch gave up on.
 */
function isProviderPausedRead(error: unknown): error is Error {
  if (isCalendarAdmissionError(error)) return true;
  if (!(error instanceof Error)) return false;
  const record = error as {
    code?: unknown;
    errorCode?: unknown;
    statusCode?: unknown;
  };
  return (
    record.code === "google_calendar_paused" ||
    record.errorCode === "google_calendar_paused" ||
    record.errorCode === "google_calendar_rate_limited" ||
    (record.errorCode === "google_calendar_provider_failed" &&
      record.statusCode === 429)
  );
}

export async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  map: (value: T) => Promise<R>,
  settleActive = false,
): Promise<R[]> {
  const output = new Array<R>(values.length);
  let next = 0;
  let failed = false;
  const workers = Array.from(
    { length: Math.min(concurrency, values.length) },
    async () => {
      while (!failed && next < values.length) {
        const index = next++;
        try {
          output[index] = await map(values[index]!);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    },
  );
  try {
    await Promise.all(workers);
  } catch (error) {
    if (settleActive) await Promise.allSettled(workers);
    throw error;
  }
  return output;
}

interface GoogleFreeBusyResult {
  start: number;
  end: number;
  emails: string[];
  calendars: Record<string, unknown>;
}

async function fetchGoogleFreeBusy(input: {
  calendarId: string;
  participants: string[];
  from: string;
  to: string;
  requireWrite?: boolean;
}): Promise<GoogleFreeBusyResult> {
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref)
    fail("Choose a Google Calendar account.", {
      errorCode: "calendar_not_found",
      statusCode: 404,
    });
  const start = Date.parse(input.from);
  const end = Date.parse(input.to);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    end - start > 31 * 86400000
  ) {
    throw new Error("Choose a valid availability range of at most 31 days.");
  }
  const emails = [
    ...new Set(input.participants.map((email) => email.trim().toLowerCase())),
  ];
  if (
    emails.length > 49 ||
    emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  ) {
    throw new Error("Choose valid participant email addresses.");
  }
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  if (input.requireWrite !== false) {
    await requireWritableCalendar(connection, ref.calendarId);
  } else {
    const access = await getCalendarAccess(connection, ref.calendarId);
    if (access.id !== ref.calendarId)
      throw new Error("Calendar identity could not be verified.");
  }
  const ids = [...new Set([ref.calendarId, ...emails])];
  const response = await requestJson({
    connection,
    method: "POST",
    path: "/freeBusy",
    body: {
      timeMin: new Date(start).toISOString(),
      timeMax: new Date(end).toISOString(),
      items: ids.map((id) => ({ id })),
      groupExpansionMax: 100,
    },
    label: "availability lookup",
    actionFailure: true,
  });
  if (
    !isRecord(response) ||
    !isRecord(response.calendars) ||
    typeof response.timeMin !== "string" ||
    typeof response.timeMax !== "string" ||
    Date.parse(response.timeMin) !== start ||
    Date.parse(response.timeMax) !== end
  ) {
    throw new Error("Google Calendar returned unreadable availability.");
  }
  // A group id answers under `groups[<id>].calendars`, not under `calendars`. The documented
  // Freebusy.query schema (groups[id].calendars) is an ARRAY OF STRING member calendar ids; the
  // members' busy records live in the TOP-LEVEL `calendars[memberId]`, never nested under the
  // group. Fold those members' intervals back under the group id so a caller asking about the
  // group sees the union of its members, and record where each answer came from so an expanded
  // group is not confused with an id the provider never answered. An unknown member or the
  // provider's own refusal (for example groupTooBig) stays typed and never reads as free.
  const calendars: Record<string, unknown> = {};
  for (const [id, item] of Object.entries(response.calendars)) {
    calendars[id] = isRecord(item)
      ? { ...item, answerSource: "calendar" }
      : item;
  }
  if (isRecord(response.groups)) {
    for (const [groupId, group] of Object.entries(response.groups)) {
      if (!isRecord(group)) continue;
      const memberIds = Array.isArray(group.calendars)
        ? group.calendars.filter((id) => typeof id === "string")
        : [];
      const busy: unknown[] = [];
      const errors: unknown[] = Array.isArray(group.errors)
        ? [...group.errors]
        : [];
      let answered = 0;
      for (const memberId of memberIds) {
        const item = calendars[memberId];
        if (!isRecord(item)) {
          errors.push({ reason: "notInResponse", member: memberId });
          continue;
        }
        answered += 1;
        if (Array.isArray(item.busy)) busy.push(...item.busy);
        if (Array.isArray(item.errors)) errors.push(...item.errors);
      }
      calendars[groupId] = {
        busy,
        answerSource: "group",
        groupMembers: answered,
        ...(errors.length ? { errors } : {}),
      };
    }
  }
  for (const id of ids) {
    if (calendars[id] === undefined) {
      calendars[id] = {
        answerSource: "absent",
        errors: [{ reason: "notInResponse" }],
      };
    }
  }
  return { start, end, emails, calendars };
}

async function schedulingBusyWithoutEvent(
  calendarId: string,
  eventId: string,
  from: string,
  to: string,
) {
  const ref = decodeGoogleCalendarId(calendarId);
  if (!ref || !eventId)
    throw new Error("Calendar availability could not be verified.");
  const connection = await requireConnectedConnection(ref.connectionId);
  assertCalendarAccountBinding(connection, ref.accountId);
  await requireWritableCalendar(connection, ref.calendarId);
  const busy: Array<{ startAt: string; endAt: string }> = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;
  let calendarZone: string | undefined;
  do {
    const response = await requestJson({
      connection,
      method: "GET",
      path: `/calendars/${encodeURIComponent(ref.calendarId)}/events`,
      query: {
        singleEvents: true,
        timeMin: from,
        timeMax: to,
        maxResults: 2500,
        pageToken,
      },
      label: "scheduling event availability",
      actionFailure: true,
    });
    if (
      !isRecord(response) ||
      !Array.isArray(response.items) ||
      typeof response.timeZone !== "string" ||
      (response.nextPageToken !== undefined &&
        (typeof response.nextPageToken !== "string" || !response.nextPageToken))
    )
      throw new Error("Calendar availability could not be verified.");
    const zone = response.timeZone;
    if (calendarZone && zone !== calendarZone)
      throw new Error("Calendar availability could not be verified.");
    calendarZone = zone;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
    } catch {
      throw new Error("Calendar availability could not be verified.");
    }
    for (const event of response.items) {
      if (!isRecord(event) || typeof event.id !== "string" || !event.id)
        throw new Error("Calendar availability could not be verified.");
      if (
        event.status !== undefined &&
        !["confirmed", "tentative", "cancelled"].includes(String(event.status))
      )
        throw new Error("Calendar availability could not be verified.");
      if (
        event.transparency !== undefined &&
        !["opaque", "transparent"].includes(String(event.transparency))
      )
        throw new Error("Calendar availability could not be verified.");
      if (
        event.id === eventId ||
        event.status === "cancelled" ||
        event.transparency === "transparent"
      )
        continue;
      if (event.attendees !== undefined && !Array.isArray(event.attendees))
        throw new Error("Calendar availability could not be verified.");
      if (
        Array.isArray(event.attendees) &&
        event.attendees.some((a) => !isRecord(a))
      )
        throw new Error("Calendar availability could not be verified.");
      if (
        Array.isArray(event.attendees) &&
        event.attendees.some(
          (a) =>
            isRecord(a) && a.self === true && a.responseStatus === "declined",
        )
      )
        continue;
      if (!isRecord(event.start) || !isRecord(event.end))
        throw new Error("Calendar availability could not be verified.");
      const boundary = (value: Record<string, unknown>) => {
        if (
          typeof value.dateTime === "string" &&
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(
            value.dateTime,
          )
        )
          return value.dateTime;
        if (
          typeof value.date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(value.date)
        ) {
          const parsed = new Date(`${value.date}T00:00:00Z`);
          if (
            Number.isFinite(parsed.getTime()) &&
            parsed.toISOString().slice(0, 10) === value.date
          )
            return zonedLocalDateStart(value.date, zone);
        }
        return null;
      };
      if (
        (typeof event.start.date === "string") !==
        (typeof event.end.date === "string")
      )
        throw new Error("Calendar availability could not be verified.");
      const start = boundary(event.start),
        end = boundary(event.end);
      const a = start ? Date.parse(start) : NaN,
        b = end ? Date.parse(end) : NaN;
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a)
        throw new Error("Calendar availability could not be verified.");
      busy.push({
        startAt: new Date(a).toISOString(),
        endAt: new Date(b).toISOString(),
      });
    }
    pageToken = response.nextPageToken as string | undefined;
    if (pageToken && seen.has(pageToken))
      throw new Error("Calendar availability could not be verified.");
    if (pageToken) seen.add(pageToken);
  } while (pageToken);
  return busy;
}

/** Read only the configured calendars; unreadable or partial responses fail closed. */
export async function getSchedulingGoogleBusyIntervals(input: {
  ownerEmail: string;
  calendarIds: readonly string[];
  from: string;
  to: string;
  excludeEvent?: { calendarId: string; eventId: string };
}): Promise<Array<{ startAt: string; endAt: string }>> {
  const from = Date.parse(input.from);
  const to = Date.parse(input.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) {
    throw new Error("Choose a valid availability range.");
  }
  const results = await mapWithConcurrency(
    [...new Set(input.calendarIds)],
    4,
    async (calendarId) => {
      await validateSchedulingGoogleCalendar(
        calendarId,
        input.ownerEmail,
        false,
      );
      const ref = decodeGoogleCalendarId(calendarId);
      if (!ref) throw new Error("Choose a valid Google Calendar.");
      if (calendarId === input.excludeEvent?.calendarId)
        return schedulingBusyWithoutEvent(
          calendarId,
          input.excludeEvent.eventId,
          input.from,
          input.to,
        );
      const busy: Array<{ startAt: string; endAt: string }> = [];
      for (let start = from; start < to; start += 31 * 86400000) {
        const end = Math.min(start + 31 * 86400000, to);
        const response = await fetchGoogleFreeBusy({
          calendarId,
          participants: [],
          from: new Date(start).toISOString(),
          to: new Date(end).toISOString(),
          requireWrite: false,
        });
        const item = response.calendars[ref.calendarId];
        if (
          !isRecord(item) ||
          !Array.isArray(item.busy) ||
          (item.errors !== undefined &&
            (!Array.isArray(item.errors) || item.errors.length > 0))
        ) {
          throw new Error("Calendar availability could not be verified.");
        }
        for (const interval of item.busy) {
          if (
            !isRecord(interval) ||
            typeof interval.start !== "string" ||
            typeof interval.end !== "string"
          ) {
            throw new Error("Calendar availability could not be verified.");
          }
          const busyStart = Date.parse(interval.start);
          const busyEnd = Date.parse(interval.end);
          if (
            !Number.isFinite(busyStart) ||
            !Number.isFinite(busyEnd) ||
            busyEnd <= busyStart
          ) {
            throw new Error("Calendar availability could not be verified.");
          }
          busy.push({
            startAt: new Date(busyStart).toISOString(),
            endAt: new Date(busyEnd).toISOString(),
          });
        }
      }
      return busy;
    },
  );
  return results.flat();
}

export async function getGoogleMeetingAvailability(input: {
  calendarId: string;
  participants: string[];
  from: string;
  to: string;
}): Promise<{
  calendar: "free" | "busy" | "unknown";
  participants: Array<{
    email: string;
    status: "free" | "busy" | "unknown";
    /**
 * Where the provider answered this id from: a calendar, an expanded group, or neither. Row 189
 * needs this to tell "the provider expanded the group" from "the provider never answered it"
 * instead of reading both as the same silent unknown.
 */
    answerSource?: "calendar" | "group" | "absent";
    groupMembers?: number;
  }>;
}> {
  const { start, end, emails, calendars } = await fetchGoogleFreeBusy(input);
  const ref = decodeGoogleCalendarId(input.calendarId)!;
  const status = (id: string): "free" | "busy" | "unknown" => {
    const item = calendars[id];
    if (
      !isRecord(item) ||
      (item.errors !== undefined &&
        (!Array.isArray(item.errors) || item.errors.length > 0)) ||
      !Array.isArray(item.busy)
    )
      return "unknown";
    let busy = false;
    for (const interval of item.busy) {
      if (
        !isRecord(interval) ||
        typeof interval.start !== "string" ||
        typeof interval.end !== "string"
      )
        return "unknown";
      const intervalStart = Date.parse(interval.start);
      const intervalEnd = Date.parse(interval.end);
      if (
        !Number.isFinite(intervalStart) ||
        !Number.isFinite(intervalEnd) ||
        intervalEnd <= intervalStart
      )
        return "unknown";
      if (intervalStart < end && intervalEnd > start) busy = true;
    }
    return busy ? "busy" : "free";
  };
  const answer = (email: string) => {
    const item = calendars[email];
    const raw = isRecord(item) ? item.answerSource : undefined;
    const source: "calendar" | "group" | "absent" | undefined =
      raw === "calendar" || raw === "group" || raw === "absent"
        ? raw
        : undefined;
    const members =
      isRecord(item) && typeof item.groupMembers === "number"
        ? item.groupMembers
        : undefined;
    return {
      email,
      status: status(email),
      ...(source === undefined ? {} : { answerSource: source }),
      ...(members === undefined ? {} : { groupMembers: members }),
    };
  };
  return {
    calendar: status(ref.calendarId),
    participants: emails.map(answer),
  };
}

export interface GoogleMeetingBusySchedule {
  email: string;
  busy: Array<{ start: string; end: string }>;
  /** True when the participant's calendar could not be read. */
  unknown: boolean;
}

/**
 * Read every participant's busy blocks over a bounded range with a single
 * read-only free/busy call, so a caller can rank candidate meeting slots
 * without one provider round-trip per candidate.
 */
export async function getGoogleMeetingBusySchedules(input: {
  calendarId: string;
  participants: string[];
  from: string;
  to: string;
  calendarOwner?: string;
}): Promise<{ participants: GoogleMeetingBusySchedule[] }> {
  const { emails, calendars } = await fetchGoogleFreeBusy({
    ...input,
    requireWrite: false,
  });
  const schedule = (
    id: string,
  ): Pick<GoogleMeetingBusySchedule, "busy" | "unknown"> => {
    const item = calendars[id];
    if (
      !isRecord(item) ||
      (item.errors !== undefined &&
        (!Array.isArray(item.errors) || item.errors.length > 0)) ||
      !Array.isArray(item.busy)
    )
      return { busy: [], unknown: true };
    const busy: Array<{ start: string; end: string }> = [];
    for (const interval of item.busy) {
      if (
        !isRecord(interval) ||
        typeof interval.start !== "string" ||
        typeof interval.end !== "string"
      )
        return { busy: [], unknown: true };
      const intervalStart = Date.parse(interval.start);
      const intervalEnd = Date.parse(interval.end);
      if (
        !Number.isFinite(intervalStart) ||
        !Number.isFinite(intervalEnd) ||
        intervalEnd <= intervalStart
      )
        return { busy: [], unknown: true };
      busy.push({
        start: new Date(intervalStart).toISOString(),
        end: new Date(intervalEnd).toISOString(),
      });
    }
    return { busy, unknown: false };
  };
  const participants = emails.map((email) => ({ email, ...schedule(email) }));
  if (input.calendarOwner) {
    const ref = decodeGoogleCalendarId(input.calendarId);
    if (ref) {
      const owner = input.calendarOwner.toLowerCase();
      const calendarSchedule = schedule(ref.calendarId);
      const existing = participants.find((entry) => entry.email === owner);
      if (existing) {
        const merged = new Map<string, { start: string; end: string }>();
        for (const interval of [...existing.busy, ...calendarSchedule.busy]) {
          merged.set(`${interval.start}/${interval.end}`, interval);
        }
        existing.busy = [...merged.values()];
        existing.unknown = existing.unknown || calendarSchedule.unknown;
      } else {
        participants.unshift({ email: owner, ...calendarSchedule });
      }
    }
  }
  return { participants };
}

const FREE_BUSY_CHUNK_MS = 30 * 86400000;
const FREE_BUSY_MAX_CALENDARS = 50;

/**
 * Busy blocks across a host's Google calendars over any range, for a booking
 * page that must not offer a time the host is already committed. The primary
 * calendar must answer (a failure there throws so the page never offers times
 * it could not check); a secondary calendar that cannot be read is skipped.
 * Free/busy follows Google's own rule: transparent ("free") events never block.
 */
export async function getGoogleBusyIntervals(input: {
  calendarIds: readonly string[];
  primaryCalendarId: string;
  from: string;
  to: string;
}): Promise<Array<{ startAt: string; endAt: string }>> {
  const start = Date.parse(input.from);
  const end = Date.parse(input.to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error("Choose a valid availability range.");
  }
  const primary = decodeGoogleCalendarId(input.primaryCalendarId);
  if (!primary) throw new Error("Choose a Google Calendar account.");
  const groups = new Map<
    string,
    { connectionId: string; accountId: string; ids: Set<string> }
  >();
  for (const encoded of [input.primaryCalendarId, ...input.calendarIds]) {
    const ref = decodeGoogleCalendarId(encoded);
    if (!ref) continue;
    const key = `${ref.connectionId}\u0000${ref.accountId}`;
    const group = groups.get(key) ?? {
      connectionId: ref.connectionId,
      accountId: ref.accountId,
      ids: new Set<string>(),
    };
    group.ids.add(ref.calendarId);
    groups.set(key, group);
  }
  const groupList = [...groups.values()];
  const preparedGroups = await Promise.all(
    groupList.map(async (group) => {
      const connection = await requireConnectedConnection(group.connectionId);
      assertCalendarAccountBinding(connection, group.accountId);
      const isPrimaryGroup =
        group.connectionId === primary.connectionId &&
        group.accountId === primary.accountId;
      const ids = [...group.ids]
        .sort((a, b) =>
          isPrimaryGroup && a === primary.calendarId
            ? -1
            : isPrimaryGroup && b === primary.calendarId
              ? 1
              : 0,
        )
        .slice(0, FREE_BUSY_MAX_CALENDARS);
      return { connection, isPrimaryGroup, ids };
    }),
  );
  const windows: Array<{ from: number; to: number }> = [];
  for (let from = start; from < end; from += FREE_BUSY_CHUNK_MS) {
    windows.push({ from, to: Math.min(end, from + FREE_BUSY_CHUNK_MS) });
  }
  const chunkResults = await Promise.all(
    preparedGroups.flatMap(({ connection, isPrimaryGroup, ids }) =>
      windows.map(async ({ from, to }) => {
        const response = await requestJson({
          connection,
          method: "POST",
          path: "/freeBusy",
          body: {
            timeMin: new Date(from).toISOString(),
            timeMax: new Date(to).toISOString(),
            items: ids.map((id) => ({ id })),
          },
          label: "availability lookup",
          actionFailure: true,
        });
        if (!isRecord(response) || !isRecord(response.calendars)) {
          throw new Error("Google Calendar returned unreadable availability.");
        }
        const chunkBusy: Array<{ startAt: string; endAt: string }> = [];
        for (const id of ids) {
          const item = response.calendars[id];
          const mustAnswer = isPrimaryGroup && id === primary.calendarId;
          const readable =
            isRecord(item) &&
            Array.isArray(item.busy) &&
            (item.errors === undefined ||
              (Array.isArray(item.errors) && item.errors.length === 0));
          if (!readable) {
            if (mustAnswer) {
              throw new Error(
                "Google Calendar returned unreadable availability.",
              );
            }
            continue;
          }
          for (const interval of item.busy as unknown[]) {
            if (
              !isRecord(interval) ||
              typeof interval.start !== "string" ||
              typeof interval.end !== "string"
            ) {
              if (mustAnswer) {
                throw new Error(
                  "Google Calendar returned unreadable availability.",
                );
              }
              continue;
            }
            const intervalStart = Date.parse(interval.start);
            const intervalEnd = Date.parse(interval.end);
            if (
              !Number.isFinite(intervalStart) ||
              !Number.isFinite(intervalEnd) ||
              intervalEnd <= intervalStart
            )
              continue;
            chunkBusy.push({
              startAt: new Date(intervalStart).toISOString(),
              endAt: new Date(intervalEnd).toISOString(),
            });
          }
        }
        return chunkBusy;
      }),
    ),
  );
  const unique = new Map<string, { startAt: string; endAt: string }>();
  for (const block of chunkResults.flat()) {
    unique.set(`${block.startAt}/${block.endAt}`, block);
  }
  return [...unique.values()];
}

const PEOPLE_PAGE_SIZE = 1000;
const PEOPLE_MAX_PAGES = 5;

const GOOGLE_CONTACT_GROUP_MEMBER_LIMIT = 100;

type GoogleContactPerson = { email: string; displayName?: string };
type GoogleContactGroup = {
  connectionId: string;
  resourceName: string;
  displayName: string;
  memberCount: number;
  expandable: boolean;
};

export async function listGoogleContacts(): Promise<{
  people: GoogleContactPerson[];
  contactsAvailable: boolean;
  groups: GoogleContactGroup[];
}> {
  const connections = await getAvailableConnections();
  const people = new Map<string, GoogleContactPerson>();
  const groups = new Map<string, GoogleContactGroup>();
  let contactsAvailable = false;
  await Promise.all(
    connections.map(async (connection) => {
      const scopes = Array.isArray(connection.scopes) ? connection.scopes : [];
      const granted = (...names: string[]) =>
        names.some((name) =>
          scopes.includes(`https://www.googleapis.com/auth/${name}`),
        );
      const sources = [
        ...(granted("contacts.readonly", "contacts")
          ? [
              {
                path: "people/me/connections",
                params: { personFields: "names,emailAddresses" },
                key: "connections",
              },
              {
                path: "contactGroups",
                params: { groupFields: "groupType,memberCount,name" },
                key: "contactGroups",
              },
            ]
          : []),
        ...(granted("contacts.other.readonly")
          ? [
              {
                path: "otherContacts",
                params: { readMask: "names,emailAddresses" },
                key: "otherContacts",
              },
            ]
          : []),
        ...(granted("directory.readonly")
          ? [
              {
                path: "people:listDirectoryPeople",
                params: {
                  readMask: "names,emailAddresses",
                  sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
                },
                key: "people",
              },
            ]
          : []),
      ];
      if (!sources.length || connection.config.credentialMode !== "oauth")
        return;
      let oauth;
      try {
        oauth = await providerRuntime.resolveOAuthAccessToken({
          provider: GOOGLE_CALENDAR_PROVIDER,
          connectionId: connection.id,
          accountId: connection.accountId,
        });
      } catch {
        return;
      }
      if (oauth.connectionId !== connection.id || !oauth.accessToken) return;
      await Promise.all(
        sources.map(async (source) => {
          try {
            let pageToken: string | undefined;
            for (let page = 0; page < PEOPLE_MAX_PAGES; page++) {
              const url = new URL(
                `https://people.googleapis.com/v1/${source.path}`,
              );
              url.search = new URLSearchParams({
                ...source.params,
                pageSize: String(PEOPLE_PAGE_SIZE),
                ...(pageToken ? { pageToken } : {}),
              }).toString();
              const response = await fetch(url, {
                headers: { Authorization: `Bearer ${oauth.accessToken}` },
                signal: AbortSignal.timeout(10000),
              });
              if (!response.ok) throw new Error("Contacts list failed");
              const body = (await response.json()) as Record<string, unknown>;
              contactsAvailable = true;
              const entries = body[source.key];
              for (const entry of Array.isArray(entries) ? entries : []) {
                if (!isRecord(entry)) continue;
                if (source.key === "contactGroups") {
                  const resourceName =
                    typeof entry.resourceName === "string"
                      ? entry.resourceName
                      : "";
                  const displayName =
                    typeof entry.name === "string" ? entry.name.trim() : "";
                  const memberCount =
                    typeof entry.memberCount === "number" &&
                    Number.isInteger(entry.memberCount)
                      ? entry.memberCount
                      : 0;
                  if (
                    entry.groupType !== "USER_CONTACT_GROUP" ||
                    !/^contactGroups\/[^/]+$/.test(resourceName) ||
                    !displayName ||
                    memberCount === 0
                  ) {
                    continue;
                  }
                  const group = {
                    connectionId: connection.id,
                    resourceName,
                    displayName,
                    memberCount,
                    expandable:
                      memberCount <= GOOGLE_CONTACT_GROUP_MEMBER_LIMIT,
                  };
                  groups.set(`${connection.id}:${resourceName}`, group);
                  continue;
                }
                const name = (
                  Array.isArray(entry.names) ? entry.names : []
                ).find(
                  (item) =>
                    isRecord(item) && typeof item.displayName === "string",
                );
                const displayName = isRecord(name)
                  ? (name.displayName as string)
                  : undefined;
                for (const address of Array.isArray(entry.emailAddresses)
                  ? entry.emailAddresses
                  : []) {
                  const email =
                    isRecord(address) && typeof address.value === "string"
                      ? address.value.trim()
                      : "";
                  if (!email.includes("@")) continue;
                  const key = email.toLowerCase();
                  const previous = people.get(key);
                  if (previous?.displayName || !displayName) {
                    if (!previous) people.set(key, { email });
                    continue;
                  }
                  people.set(key, { email, displayName });
                }
              }
              pageToken =
                typeof body.nextPageToken === "string" && body.nextPageToken
                  ? body.nextPageToken
                  : undefined;
              if (!pageToken) break;
            }
          } catch {
            if (source.key === "contactGroups") {
              fail("Could not list Google contact groups.", {
                errorCode: "google_contact_groups_read_failed",
                statusCode: 502,
              });
            }
            return;
          }
        }),
      );
    }),
  );
  return {
    people: [...people.values()],
    contactsAvailable,
    groups: [...groups.values()],
  };
}

export async function listGoogleContactGroupMembers(input: {
  connectionId: string;
  resourceName: string;
}): Promise<{
  people: GoogleContactPerson[];
  contactsAvailable: boolean;
  groups: GoogleContactGroup[];
}> {
  const [connection] = await getAvailableConnections(input.connectionId, {
    actionFailure: true,
  });
  if (!connection) {
    fail("The selected Google Calendar account is unavailable.", {
      errorCode: "google_calendar_connection_unavailable",
      statusCode: 409,
    });
  }
  const scopes = Array.isArray(connection.scopes) ? connection.scopes : [];
  if (
    !scopes.some((scope) =>
      [
        "https://www.googleapis.com/auth/contacts.readonly",
        "https://www.googleapis.com/auth/contacts",
      ].includes(scope),
    )
  ) {
    fail("Google Contacts access is not granted for this account.", {
      errorCode: "google_contacts_scope_missing",
      statusCode: 409,
    });
  }
  if (connection.config.credentialMode !== "oauth") {
    fail("Google Contacts is unavailable for this account.", {
      errorCode: "google_contacts_unavailable",
      statusCode: 409,
    });
  }
  const oauth = await providerRuntime.resolveOAuthAccessToken({
    provider: GOOGLE_CALENDAR_PROVIDER,
    connectionId: connection.id,
    accountId: connection.accountId,
  });
  if (oauth.connectionId !== connection.id || !oauth.accessToken) {
    fail("Google Contacts credentials are unavailable for this account.", {
      errorCode: "google_contacts_credentials_unavailable",
      statusCode: 409,
    });
  }

  const groupUrl = new URL(
    `https://people.googleapis.com/v1/${input.resourceName}`,
  );
  groupUrl.searchParams.set(
    "maxMembers",
    String(GOOGLE_CONTACT_GROUP_MEMBER_LIMIT),
  );
  const groupResponse = await fetch(groupUrl, {
    headers: { Authorization: `Bearer ${oauth.accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!groupResponse.ok) {
    fail("Could not read this Google contact group.", {
      errorCode: "google_contact_group_read_failed",
      statusCode: 502,
    });
  }
  const groupBody: unknown = await groupResponse.json();
  if (!isRecord(groupBody)) {
    fail("Google returned an invalid contact group.", {
      errorCode: "google_contact_group_invalid",
      statusCode: 502,
    });
  }
  const memberCount =
    typeof groupBody.memberCount === "number" &&
    Number.isInteger(groupBody.memberCount)
      ? groupBody.memberCount
      : 0;
  if (groupBody.groupType !== "USER_CONTACT_GROUP") {
    fail("This contact group is not available.", {
      errorCode: "google_contact_group_not_found",
      statusCode: 404,
    });
  }
  if (memberCount > GOOGLE_CONTACT_GROUP_MEMBER_LIMIT) {
    fail("This contact group is too large to expand.", {
      errorCode: "google_contact_group_too_large",
      statusCode: 400,
      details: { memberCount, limit: GOOGLE_CONTACT_GROUP_MEMBER_LIMIT },
    });
  }
  const memberResourceNames = Array.isArray(groupBody.memberResourceNames)
    ? groupBody.memberResourceNames.filter(
        (name): name is string =>
          typeof name === "string" && /^people\/[^/]+$/.test(name),
      )
    : [];
  if (memberResourceNames.length > GOOGLE_CONTACT_GROUP_MEMBER_LIMIT) {
    fail("This contact group is too large to expand.", {
      errorCode: "google_contact_group_too_large",
      statusCode: 400,
      details: {
        memberCount: memberResourceNames.length,
        limit: GOOGLE_CONTACT_GROUP_MEMBER_LIMIT,
      },
    });
  }
  if (memberResourceNames.length === 0) {
    return { people: [], contactsAvailable: true, groups: [] };
  }

  const peopleUrl = new URL("https://people.googleapis.com/v1/people:batchGet");
  peopleUrl.searchParams.set("personFields", "names,emailAddresses");
  for (const resourceName of memberResourceNames) {
    peopleUrl.searchParams.append("resourceNames", resourceName);
  }
  const peopleResponse = await fetch(peopleUrl, {
    headers: { Authorization: `Bearer ${oauth.accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!peopleResponse.ok) {
    fail("Could not read this contact group's members.", {
      errorCode: "google_contact_group_members_read_failed",
      statusCode: 502,
    });
  }
  const peopleBody: unknown = await peopleResponse.json();
  if (!isRecord(peopleBody) || !Array.isArray(peopleBody.responses)) {
    fail("Google returned invalid contact group members.", {
      errorCode: "google_contact_group_members_invalid",
      statusCode: 502,
    });
  }
  const peopleByResourceName = new Map<string, Record<string, unknown>>();
  for (const response of peopleBody.responses) {
    if (
      !isRecord(response) ||
      typeof response.requestedResourceName !== "string" ||
      !isRecord(response.person)
    ) {
      continue;
    }
    peopleByResourceName.set(response.requestedResourceName, response.person);
  }
  const seenEmails = new Set<string>();
  const people: GoogleContactPerson[] = [];
  for (const resourceName of memberResourceNames) {
    const person = peopleByResourceName.get(resourceName);
    if (!person) continue;
    const addresses = Array.isArray(person.emailAddresses)
      ? person.emailAddresses.filter(isRecord)
      : [];
    const address =
      addresses.find(
        (entry) => isRecord(entry.metadata) && entry.metadata.primary === true,
      ) ?? addresses[0];
    const email =
      address && typeof address.value === "string" ? address.value.trim() : "";
    if (!email.includes("@") || seenEmails.has(email.toLowerCase())) continue;
    seenEmails.add(email.toLowerCase());
    const name = Array.isArray(person.names)
      ? person.names.find(
          (entry) => isRecord(entry) && typeof entry.displayName === "string",
        )
      : undefined;
    const displayName =
      isRecord(name) && typeof name.displayName === "string"
        ? name.displayName
        : undefined;
    people.push({ email, ...(displayName ? { displayName } : {}) });
  }
  return { people, contactsAvailable: true, groups: [] };
}

export async function searchGoogleContacts(
  query: string,
  options: { includePhotos?: boolean } = {},
): Promise<{
  results: Array<{
    email: string;
    displayName?: string;
    participantPhoto?: ParticipantPhoto;
  }>;
  contactsAvailable: boolean;
}> {
  const connections = await getAvailableConnections();
  type Contact = {
    email: string;
    displayName?: string;
    participantPhoto?: ParticipantPhoto;
  };
  const contacts = new Map<string, Contact>();
  const photoContacts: Array<{ key: string; contact: Contact }> = [];
  let contactsAvailable = false;
  await Promise.all(
    connections.map(async (connection) => {
      const scopes = Array.isArray(connection.scopes) ? connection.scopes : [];
      const paths = [
        ...(scopes.some(
          (scope) =>
            scope === "https://www.googleapis.com/auth/contacts.readonly" ||
            scope === "https://www.googleapis.com/auth/contacts",
        )
          ? ["people:searchContacts"]
          : []),
        ...(scopes.includes(
          "https://www.googleapis.com/auth/contacts.other.readonly",
        )
          ? ["otherContacts:search"]
          : []),
        ...(scopes.includes(
          "https://www.googleapis.com/auth/directory.readonly",
        )
          ? ["people:searchDirectoryPeople"]
          : []),
      ];
      if (!paths.length || connection.config.credentialMode !== "oauth") return;
      let oauth;
      try {
        oauth = await providerRuntime.resolveOAuthAccessToken({
          provider: GOOGLE_CALENDAR_PROVIDER,
          connectionId: connection.id,
          accountId: connection.accountId,
        });
      } catch {
        return;
      }
      if (oauth.connectionId !== connection.id || !oauth.accessToken) return;
      await Promise.all(
        paths.map(async (path) => {
          const directory = path === "people:searchDirectoryPeople";
          const withPhotos =
            options.includePhotos &&
            (path === "people:searchContacts" || directory);
          const search = async (value: string) => {
            const url = new URL(`https://people.googleapis.com/v1/${path}`);
            url.search = new URLSearchParams({
              query: value,
              readMask: withPhotos
                ? "names,emailAddresses,photos"
                : "names,emailAddresses",
              pageSize: "30",
              ...(directory
                ? { sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE" }
                : {}),
            }).toString();
            const response = await fetch(url, {
              headers: { Authorization: `Bearer ${oauth.accessToken}` },
              signal: AbortSignal.timeout(10000),
            });
            if (!response.ok) throw new Error("Contacts search failed");
            type Person = {
              resourceName?: string;
              names?: Array<{ displayName?: string }>;
              emailAddresses?: Array<{ value?: string }>;
              photos?: unknown;
            };
            const body = (await response.json()) as {
              results?: Array<{ person?: Person }>;
              people?: Person[];
            };
            return {
              results: directory
                ? (body.people ?? []).map((person) => ({ person }))
                : (body.results ?? []),
            };
          };
          try {
            if (!directory) await search("").catch(() => undefined);
            const response = await search(query);
            contactsAvailable = true;
            for (const result of response.results ?? []) {
              const name = result.person?.names?.find(
                (entry) => typeof entry.displayName === "string",
              )?.displayName;
              for (const entry of result.person?.emailAddresses ?? []) {
                const email = entry.value?.trim();
                if (email && email.includes("@")) {
                  const participantPhoto = withPhotos
                    ? googleContactPhoto(result.person?.photos)
                    : undefined;
                  const contact: Contact = {
                    email,
                    ...(name ? { displayName: name } : {}),
                    ...(participantPhoto ? { participantPhoto } : {}),
                  };
                  if (options.includePhotos) {
                    photoContacts.push({
                      key: JSON.stringify([
                        connection.id,
                        path,
                        result.person?.resourceName ?? "",
                        email.toLowerCase(),
                        participantPhoto?.url ?? "",
                        name ?? "",
                      ]),
                      contact,
                    });
                  } else contacts.set(email.toLowerCase(), contact);
                }
              }
            }
          } catch {
            return;
          }
        }),
      );
    }),
  );
  if (options.includePhotos) {
    for (const { contact } of photoContacts.sort((left, right) =>
      left.key.localeCompare(right.key),
    )) {
      const key = contact.email.toLowerCase();
      const previous = contacts.get(key);
      contacts.set(key, {
        email: previous?.email ?? contact.email,
        ...(previous?.displayName || contact.displayName
          ? { displayName: previous?.displayName || contact.displayName }
          : {}),
        ...(previous?.participantPhoto || contact.participantPhoto
          ? {
              participantPhoto:
                previous?.participantPhoto || contact.participantPhoto,
            }
          : {}),
      });
    }
    const exact = query.trim().toLowerCase();
    return {
      results: [...contacts.values()]
        .sort(
          (left, right) =>
            Number(right.email.toLowerCase() === exact) -
            Number(left.email.toLowerCase() === exact),
        )
        .slice(0, 10),
      contactsAvailable,
    };
  }
  return { results: [...contacts.values()].slice(0, 10), contactsAvailable };
}

/** The Google push channel a watch registration opened. */
export interface GooglePushChannelRegistration {
  resourceId: string;
  expiresAt: number;
}

/**
 * Open a push notification channel on one calendar's events (Google `events.watch`). The token is
 * the channel's secret: Google echoes it on every notice and the webhook checks it. It is sent only
 * in this request body and never logged.
 */
export async function watchGoogleCalendarEvents(input: {
  calendarId: string;
  channelId: string;
  token: string;
  address: string;
  ttlSeconds: number;
}): Promise<GooglePushChannelRegistration> {
  const ref = decodeGoogleCalendarId(input.calendarId);
  if (!ref) throw new Error("Not a Google Calendar calendar id.");
  const [connection] = await getAvailableConnections(ref.connectionId);
  if (!connection) throw new Error("Google Calendar connection unavailable.");
  const result = await requestJson({
    connection,
    method: "POST",
    path: `/calendars/${encodeURIComponent(ref.calendarId)}/events/watch`,
    body: {
      id: input.channelId,
      type: "web_hook",
      address: input.address,
      token: input.token,
      params: { ttl: String(input.ttlSeconds) },
    },
    label: "push channel registration",
    action: "events-watch",
    maxBytes: 64 * 1024,
    notAnEventWrite: true,
  });
  const record = isRecord(result) ? result : {};
  const resourceId =
    typeof record.resourceId === "string" ? record.resourceId : "";
  const expiresAt = Number(record.expiration);
  if (!resourceId || !Number.isFinite(expiresAt))
    throw new Error(
      "Google Calendar push channel registration returned no channel.",
    );
  return { resourceId, expiresAt };
}

/** Close a push channel (Google `channels.stop`). A channel Google already forgot is not an error. */
export async function stopGoogleCalendarChannel(input: {
  connectionId: string;
  channelId: string;
  resourceId: string;
}): Promise<void> {
  const [connection] = await getAvailableConnections(input.connectionId);
  if (!connection) throw new Error("Google Calendar connection unavailable.");
  await requestJson({
    connection,
    method: "POST",
    path: "/channels/stop",
    body: { id: input.channelId, resourceId: input.resourceId },
    label: "push channel stop",
    action: "channels-stop",
    maxBytes: 64 * 1024,
    allowNotFound: true,
  });
}
