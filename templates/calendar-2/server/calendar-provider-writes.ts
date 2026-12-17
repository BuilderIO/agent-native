import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

import { fail, isActionContractError } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { isProviderCallGateRefusal } from "@agent-native/core/provider-api/call-gates";
import {
  admitGoogleCalendarScope,
  GoogleCalendarPausedError,
  isGoogleCalendarPausedNow,
  runWithGoogleCalendarInteractiveScope,
} from "@agent-native/core/provider-api/google-calendar-call-gate";
import { isLabsDurableForegroundCall } from "@agent-native/core/provider-api/labs-foreground";
import {
  ProviderDeferredError,
  providerWorkStore,
  runWithProviderDispatchTracking,
} from "@agent-native/core/provider-api/provider-budget";
import {
  drainProviderWrites,
  abandonProviderWriteForCaller,
  cancelQueuedProviderWriteForCaller,
  enqueueProviderWrite,
  getProviderWrite,
  listPendingProviderWriteScopes,
  reconcileProviderWrite,
  registerProviderWriteAuthorizer,
  registerProviderWriteHandler,
  resumeProviderWriteForCaller,
  ProviderWriteNotDispatchedError,
  ProviderWriteRejectedError,
  type ProviderWriteScope,
} from "@agent-native/core/provider-api/write-queue";
import {
  getCredentialContext,
  registerRecurringSweepHandler,
} from "@agent-native/core/server";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import {
  listWorkspaceConnectionsForUser,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { manageEventSchema, runOperation } from "../actions/manage-event.js";
import type { CalendarEvent } from "../shared/types.js";
import {
  calendarDraftRetry,
  recordCalendarDraftProgress,
} from "./calendar-agent-drafts.js";
import { recordCalendarEventWrite } from "./calendar-event-write-stamp.js";
import {
  CALENDAR_PROVIDER_BUDGET_POLICY,
  registerCalendarProviderBudgetGate,
  runAsCalendarWrite,
} from "./calendar-provider-budget.js";
import {
  googleEventIdForWriteKey,
  runWithCalendarProviderWriteKey,
} from "./calendar-provider-write-key.js";
import { resolveSavedDefaultCalendar } from "./calendar-store.js";
import { dropSyncMirrorEvents } from "./calendar-sync-state-store.js";
import { eventReadbackMismatches } from "./calendar-write-readback.js";
import { withAppEncodedRecurringParent } from "./event-id-format.js";
import {
  decodeGoogleCalendarId,
  decodeGoogleEventId,
  googleScheduleValueDiffers,
  makeGoogleCalendarId,
  makeGoogleEventId,
} from "./google-calendar-contract.js";
import {
  getGoogleCalendarEventOrNull,
  invalidateSharedEventReads,
  resolveDefaultGoogleCalendar,
  resolveGoogleCalendarAlias,
} from "./google-calendar.js";

const APP_ID = "calendar-2";
const POLICY = CALENDAR_PROVIDER_BUDGET_POLICY;
const CREATE_QUEUE_WAIT_MS = 1_200;
const CREATE_QUEUE_POLL_MS = 80;
const resultSchema = z.record(z.string(), z.unknown());
const REGISTERED = Symbol.for("calendar-2.provider-writes.registered");
const registry = globalThis as { [REGISTERED]?: true };

function caller(ownerEmail: string) {
  const context = getCredentialContext();
  if (!context || context.userEmail.toLowerCase() !== ownerEmail.toLowerCase())
    throw new ProviderWriteRejectedError("caller_mismatch");
  return {
    appId: APP_ID,
    principalId: ownerEmail.toLowerCase(),
    tenantId: context.orgId
      ? `org:${context.orgId}`
      : `user:${ownerEmail.toLowerCase()}`,
  };
}

async function authorize(scope: ProviderWriteScope): Promise<void> {
  const context = getCredentialContext();
  if (
    !context ||
    caller(context.userEmail).tenantId !== scope.tenantId ||
    context.userEmail.toLowerCase() !== scope.principalId
  )
    throw new ProviderWriteRejectedError("caller_mismatch");
  const connections = await listWorkspaceConnectionsForUser({
    provider: "google_calendar",
    includeDisabled: true,
  });
  const connection = connections.find(
    (item) =>
      item.accountId?.toLowerCase() === scope.connectionId &&
      item.status === "connected",
  );
  if (!connection)
    throw new ProviderWriteRejectedError("connection_unavailable");
  const resolved = await resolveWorkspaceConnectionForApp({
    appId: APP_ID,
    provider: "google_calendar",
    connectionId: connection.id,
    includeDisabled: true,
  });
  if (!resolved.appAccess?.available)
    throw new ProviderWriteRejectedError("grant_revoked");
}

const admissionSchema = z.object({ foreground: z.boolean() }).strict();

async function assertWriteAdmissible(metadata: unknown): Promise<void> {
  try {
    await runWithCalendarWriteAdmission(metadata, () =>
      admitGoogleCalendarScope({ fresh: true }),
    );
  } catch (error) {
    if (
      error instanceof GoogleCalendarPausedError &&
      !(await isGoogleCalendarPausedNow(Date.now(), { fresh: true }))
    )
      throw new ProviderWriteRejectedError("foreground_required");
    throw error;
  }
}

function runWithCalendarWriteAdmission<T>(
  metadata: unknown,
  work: () => Promise<T>,
): Promise<T> {
  const admission = admissionSchema.safeParse(metadata);
  if (!admission.success)
    throw new ProviderWriteRejectedError("write_context_unreadable");
  return runAsCalendarWrite(() =>
    admission.data.foreground
      ? runWithGoogleCalendarInteractiveScope(true, work)
      : work(),
  );
}

function deferredProviderError(error: unknown): ProviderDeferredError | null {
  if (error instanceof ProviderDeferredError) return error;
  if (!error || typeof error !== "object") return null;
  const value = error as Record<string, unknown>;
  const code = value.errorCode ?? value.code;
  if (code === "google_calendar_rate_limited" || value.statusCode === 429) {
    const details =
      value.details && typeof value.details === "object"
        ? (value.details as Record<string, unknown>)
        : {};
    const rawRetry =
      typeof details.retryAfterMs === "number"
        ? details.retryAfterMs
        : typeof value.retryAfterMs === "number"
          ? value.retryAfterMs
          : undefined;
    const retry =
      rawRetry !== undefined && Number.isFinite(rawRetry) && rawRetry > 0
        ? rawRetry
        : 60_000;
    return new ProviderWriteNotDispatchedError({
      status: "paused",
      reason: "provider_throttle",
      resumeAt: Date.now() + Math.max(1, retry),
    });
  }
  return null;
}

const PERMANENT_PROVIDER_HTTP_CODES = new Set([
  "400",
  "403",
  "404",
  "409",
  "410",
  "422",
]);

function rejectedAfterDispatch(
  error: unknown,
): ProviderWriteRejectedError | null {
  if (error instanceof ProviderWriteRejectedError) return error;
  if (!isActionContractError(error)) return null;
  if (
    error.statusCode >= 400 &&
    error.statusCode < 500 &&
    error.statusCode !== 401 &&
    error.statusCode !== 408 &&
    error.statusCode !== 429
  ) {
    return new ProviderWriteRejectedError(
      /^[a-z][a-z0-9_]{0,63}$/.test(error.errorCode)
        ? error.errorCode
        : "request_rejected",
    );
  }
  if (
    error.errorCode === "google_calendar_provider_failed" &&
    error.details &&
    typeof error.details === "object"
  ) {
    const providerCode = (error.details as Record<string, unknown>)
      .providerErrorCode;
    if (
      typeof providerCode === "string" &&
      PERMANENT_PROVIDER_HTTP_CODES.has(providerCode)
    ) {
      return new ProviderWriteRejectedError("google_calendar_request_rejected");
    }
  }
  return null;
}

const ATTEMPTS_BEFORE_DISPATCH = 60;

async function claimAttempts(id: string): Promise<number> {
  const { rows } = await getDbExec().execute({
    sql: "SELECT attempts FROM provider_write_queue WHERE id = ?",
    args: [id],
  });
  const attempts = Number(rows[0]?.attempts);
  if (!Number.isSafeInteger(attempts))
    throw new Error("Calendar write attempts are unreadable.");
  return attempts;
}

async function failureBeforeDispatch(
  error: unknown,
  id: string,
): Promise<unknown> {
  if (error instanceof ProviderWriteRejectedError) return error;
  const admission =
    error instanceof ProviderDeferredError
      ? error.pause.reason === "admission_unavailable"
      : isProviderCallGateRefusal(error);
  if (error instanceof ProviderDeferredError && !admission) return error;
  console.error(
    "[calendar-2] calendar write failed before dispatch",
    error instanceof Error
      ? `${error.name}${isActionContractError(error) ? ` ${error.errorCode} ${error.statusCode}` : ""}: ${error.message.slice(0, 300)}`
      : typeof error,
  );
  if (
    !admission &&
    isActionContractError(error) &&
    error.statusCode >= 400 &&
    error.statusCode < 500 &&
    error.statusCode !== 408 &&
    error.statusCode !== 429
  )
    return new ProviderWriteRejectedError(
      /^[a-z][a-z0-9_]{0,63}$/.test(error.errorCode)
        ? error.errorCode
        : "request_rejected",
    );
  if ((await claimAttempts(id)) < ATTEMPTS_BEFORE_DISPATCH) return error;
  return new ProviderWriteRejectedError(
    admission ? "admission_unavailable" : "failed_before_dispatch",
  );
}

export function registerCalendarProviderWrites(): void {
  if (registry[REGISTERED]) return;
  registerCalendarProviderBudgetGate();
  registerProviderWriteAuthorizer(APP_ID, authorize);
  registerProviderWriteHandler(APP_ID, "calendar-event", {
    policy: POLICY,
    dispatchTracking: "provider-api",
    parseInput: (value) => manageEventSchema.parse(value),
    parseResult: (value) => resultSchema.parse(value),
    authorize,
    execute: async (args, { scope, idempotencyKey, metadata }) => {
      if (await isGoogleCalendarPausedNow(Date.now(), { fresh: true }))
        throw new ProviderWriteNotDispatchedError({
          status: "paused",
          reason: "operator",
          resumeAt: null,
        });
      const dispatch = { writes: 0 };
      try {
        return await runWithProviderDispatchTracking(dispatch, async () => {
          await assertWriteAdmissible(metadata);
          return runWithCalendarWriteAdmission(metadata, () =>
            runWithCalendarProviderWriteKey(idempotencyKey, async () =>
              normalizeResult(await runOperation(args, scope.principalId)),
            ),
          );
        });
      } catch (error) {
        const deferred = deferredProviderError(error) ?? error;
        if (dispatch.writes === 0) {
          throw await failureBeforeDispatch(deferred, idempotencyKey);
        }
        throw rejectedAfterDispatch(deferred) ?? deferred;
      }
    },
    reconcile: async (args, { scope, idempotencyKey, metadata }) => {
      const outcome = await runWithCalendarWriteAdmission(metadata, () =>
        reconcileCalendarEventWrite(args, idempotencyKey),
      );
      // The lost attempt never reached the write path's own invalidation, so reads cached
      // before it would keep serving the pre-write week.
      if (outcome.status === "completed") {
        invalidateSharedEventReads();
        await recordReconciledWriteEffects(scope.principalId, args);
      }
      return outcome;
    },
  });
  registry[REGISTERED] = true;
}

async function recordReconciledWriteEffects(
  ownerEmail: string,
  args: CalendarEventOperation,
): Promise<void> {
  const calendarRef =
    args.operation === "create"
      ? args.calendarId
        ? decodeGoogleCalendarId(args.calendarId)
        : null
      : args.eventId
        ? decodeGoogleEventId(args.eventId)
        : null;
  if (calendarRef) {
    try {
      await recordCalendarEventWrite(
        ownerEmail,
        makeGoogleCalendarId(calendarRef),
      );
    } catch (error) {
      console.error(
        "[calendar-2] reconciled write stamp not recorded; other instances may serve a cached read until it expires",
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  if (args.operation === "delete" && args.eventId) {
    const eventRef = decodeGoogleEventId(args.eventId);
    if (eventRef) {
      try {
        await dropSyncMirrorEvents({
          ownerEmail,
          connectionId: eventRef.connectionId,
          calendarId: eventRef.calendarId,
          eventIds: [eventRef.eventId],
        });
      } catch (error) {
        console.error(
          "[calendar-2] reconciled deleted event not dropped from the stored mirror; a paused read may still serve it",
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }
}

type CalendarEventOperation = z.infer<typeof manageEventSchema>;
type Reconciled =
  | { status: "completed"; result: Record<string, unknown> }
  | { status: "uncertain" };

// Update fields a by-id readback can confirm on its own. Anything else (guests, responses,
// reminders, conferencing, type or series changes) leaves the outcome for a person to check.
const READBACK_UPDATE_FIELDS = new Set([
  "operation",
  "eventId",
  "title",
  "startAt",
  "endAt",
  "allDay",
  "location",
  "description",
  "timeZone",
  "sendUpdates",
]);

/**
 * Read-only check of a write whose result was lost: read the event back by the id the write
 * used and confirm it by meaning (instants, recurrence rules, text), never by string equality,
 * so a provider's own spelling of the saved values still confirms it.
 */
export async function reconcileCalendarEventWrite(
  args: CalendarEventOperation,
  idempotencyKey: string,
): Promise<Reconciled> {
  if (args.operation === "create") {
    const calendar = args.calendarId
      ? decodeGoogleCalendarId(args.calendarId)
      : null;
    if (!calendar) return { status: "uncertain" };
    // The insert names the event with the caller's id when it chose one, else with the write key.
    const id = makeGoogleEventId({
      ...calendar,
      eventId: args.eventId ?? googleEventIdForWriteKey(idempotencyKey),
    });
    const saved = await getGoogleCalendarEventOrNull({ eventId: id });
    if (!saved || saved.status === "cancelled") return { status: "uncertain" };
    const mismatched = eventReadbackMismatches(saved, {
      title: args.title ?? "",
      ...(args.startAt !== undefined ? { startAt: args.startAt } : {}),
      ...(args.endAt !== undefined ? { endAt: args.endAt } : {}),
      ...(args.allDay !== undefined ? { allDay: args.allDay } : {}),
      ...(args.location !== undefined ? { location: args.location } : {}),
      ...(args.description !== undefined
        ? { description: args.description }
        : {}),
      ...(args.recurrence !== undefined ? { recurrence: args.recurrence } : {}),
    });
    return mismatched.length === 0
      ? { status: "completed", result: normalizeResult(saved) }
      : { status: "uncertain" };
  }
  if (!args.eventId || args.eventIds) return { status: "uncertain" };
  if (args.operation === "delete") {
    // "following" truncates a series rather than removing this id, so its absence proves nothing.
    if (args.recurrenceScope === "following") return { status: "uncertain" };
    const saved = await getGoogleCalendarEventOrNull({ eventId: args.eventId });
    return !saved || saved.status === "cancelled"
      ? {
          status: "completed",
          result: { deleted: true, eventId: args.eventId },
        }
      : { status: "uncertain" };
  }
  if (args.operation === "restore") {
    const saved = await getGoogleCalendarEventOrNull({ eventId: args.eventId });
    return saved && saved.status !== "cancelled"
      ? { status: "completed", result: normalizeResult(saved) }
      : { status: "uncertain" };
  }
  if (
    args.recurrenceScope ||
    (args.timeZone !== undefined &&
      args.startAt === undefined &&
      args.endAt === undefined) ||
    Object.entries(args).some(
      ([key, value]) =>
        value !== undefined &&
        key !== "clientMutationId" &&
        key !== "expectedTitles" &&
        !READBACK_UPDATE_FIELDS.has(key),
    )
  )
    return { status: "uncertain" };
  const saved = await getGoogleCalendarEventOrNull({ eventId: args.eventId });
  if (!saved || saved.status === "cancelled") return { status: "uncertain" };
  const mismatched = eventReadbackMismatches(saved, {
    ...(args.title !== undefined ? { title: args.title } : {}),
    ...(args.startAt !== undefined ? { startAt: args.startAt } : {}),
    ...(args.endAt !== undefined ? { endAt: args.endAt } : {}),
    ...(args.allDay !== undefined ? { allDay: args.allDay } : {}),
    ...(args.location !== undefined ? { location: args.location } : {}),
    ...(args.description !== undefined
      ? { description: args.description }
      : {}),
  });
  return mismatched.length === 0
    ? { status: "completed", result: normalizeResult(saved) }
    : { status: "uncertain" };
}

function normalizeResult(value: unknown) {
  const parsed = resultSchema.parse(value);
  return typeof parsed.id === "string"
    ? withAppEncodedRecurringParent({ ...parsed, id: parsed.id })
    : parsed;
}

/**
 * The Google calendar a queued create targets, resolved the way the direct path
 * resolves it (saved default, else the sole writable primary, or a "primary"/
 * address alias). The provider confirms the real calendar id, so a literal
 * "primary" can never be queued: it fails as an unverified write target.
 * Null sends the create down the direct path (local calendars, ambiguity).
 */
async function creationReference(
  calendarId: string | undefined,
  ownerEmail: string,
) {
  const encoded = calendarId ? decodeGoogleCalendarId(calendarId) : null;
  if (encoded) return encoded;
  if (
    calendarId !== undefined &&
    calendarId !== "primary" &&
    !calendarId.includes("@")
  )
    return null;
  const resolved =
    calendarId === undefined
      ? ((await resolveSavedDefaultCalendar(ownerEmail)) ??
        (await resolveDefaultGoogleCalendar(ownerEmail)))
      : await resolveGoogleCalendarAlias(calendarId, ownerEmail);
  return resolved ? decodeGoogleCalendarId(resolved) : null;
}

export function queueCalendarEventOperation(
  args: z.infer<typeof manageEventSchema>,
  ownerEmail: string,
  headerMutationId?: string | null,
) {
  return runAsCalendarWrite(() =>
    queueCalendarEventOperationInWriteScope(args, ownerEmail, headerMutationId),
  );
}

async function queueCalendarEventOperationInWriteScope(
  args: z.infer<typeof manageEventSchema>,
  ownerEmail: string,
  headerMutationId?: string | null,
) {
  const ref =
    args.operation === "create"
      ? await creationReference(args.calendarId, ownerEmail)
      : args.eventId
        ? decodeGoogleEventId(args.eventId)
        : null;
  if (!ref) return null;
  if (
    args.operation === "update" &&
    args.eventId &&
    !args.recurrenceScope &&
    (args.startAt !== undefined ||
      args.endAt !== undefined ||
      args.allDay !== undefined)
  ) {
    const event = await getGoogleCalendarEventOrNull({ eventId: args.eventId });
    if (event?.recurrence?.length && !event.recurringEventId) {
      const seriesTimeMoves =
        (args.startAt !== undefined &&
          googleScheduleValueDiffers(
            args.startAt,
            event.startAt,
            event.allDay,
          )) ||
        (args.endAt !== undefined &&
          googleScheduleValueDiffers(args.endAt, event.endAt, event.allDay)) ||
        (args.allDay !== undefined && args.allDay !== event.allDay);
      if (seriesTimeMoves)
        fail(
          "This is the id of a whole recurring series. Use an occurrence id or pass recurrenceScope to change the series time.",
          {
            errorCode: "google_calendar_series_move_requires_scope",
            statusCode: 422,
          },
        );
    }
  }
  registerCalendarProviderWrites();
  const scope: ProviderWriteScope = {
    ...caller(ownerEmail),
    providerId: "google_calendar",
    connectionId: ref.accountId.trim().toLowerCase(),
  };
  const { clientMutationId, ...operation } = args;
  const key = z
    .string()
    .uuid()
    .parse(clientMutationId ?? headerMutationId ?? randomUUID());
  const retry = calendarDraftRetry();
  const input = {
    ...operation,
    ...(retry && args.operation === "create" && !args.eventId
      ? { eventId: googleEventIdForWriteKey(retry.firstId) }
      : {}),
    ...(args.operation === "create"
      ? { calendarId: makeGoogleCalendarId(ref) }
      : {}),
  };
  const receipt = await enqueueProviderWrite({
    scope,
    operation: "calendar-event",
    idempotencyKey: retry ? `retry:${retry.rejectedId}` : key,
    input,
    metadata: { foreground: isLabsDurableForegroundCall() },
  });
  recordCalendarDraftProgress(receipt.progress);
  const queued = receipt.progress;
  if (queued.status === "completed") return normalizeResult(receipt.result);
  throwIfFailed(queued);
  await drainProviderWrites(scope, { maxItems: 1 });
  const result =
    args.operation === "create"
      ? await settleCalendarCreate(scope, queued.id)
      : await settleUncertainWrite(scope, queued.id);
  if (!result) throw new Error("Queued calendar write could not be read.");
  recordCalendarDraftProgress(result.progress);
  if (result.progress.status === "completed")
    return normalizeResult(result.result);
  throwIfFailed(result.progress);
  if (
    result.progress.status === "failed" &&
    result.progress.reason === "google_calendar_series_move_requires_scope"
  ) {
    fail(
      "This is the id of a whole recurring series. Use an occurrence id or pass recurrenceScope to change the series time.",
      {
        errorCode: "google_calendar_series_move_requires_scope",
        statusCode: 422,
      },
    );
  }
  if (
    result.progress.status === "failed" &&
    result.progress.reason === "google_calendar_series_move_requires_scope"
  ) {
    fail(
      "Moving this recurring series requires recurrenceScope. To move one occurrence, use that occurrence's event ID.",
      { errorCode: result.progress.reason, statusCode: 422 },
    );
  }
  if (
    result.progress.status === "queued" &&
    result.progress.attempts === 0 &&
    (await sendsPastStalledHead(queued.id, input))
  ) {
    await cancelQueuedProviderWriteForCaller(caller(ownerEmail), queued.id);
    return runWithCalendarWriteAdmission(
      { foreground: isLabsDurableForegroundCall() },
      () =>
        runWithCalendarProviderWriteKey(queued.id, async () =>
          normalizeResult(await runOperation(input, ownerEmail)),
        ),
    );
  }
  return pendingWriteResult(
    result.progress,
    await blockingWrite(result.progress),
  );
}

function throwIfFailed(progress: {
  status: string;
  reason: string | null;
  id: string;
}): void {
  if (progress.status !== "failed") return;
  fail("The calendar change was not applied.", {
    errorCode: progress.reason ?? "provider_write_failed",
    statusCode: 400,
    details: { progress },
  });
}

function writeTargets(input: Record<string, unknown>, writeId: string) {
  const ids = [
    input.eventId,
    ...(Array.isArray(input.eventIds) ? input.eventIds : []),
  ].filter((value): value is string => typeof value === "string");
  const targets = ids.flatMap((id) => {
    const ref = decodeGoogleEventId(id);
    return ref ? [`event:${ref.eventId.split("_")[0]}`] : [];
  });
  if (input.operation === "create") {
    targets.push(`event:${googleEventIdForWriteKey(writeId)}`);
    const startMs =
      typeof input.startAt === "string"
        ? Date.parse(input.startAt)
        : Number.NaN;
    if (Number.isFinite(startMs)) targets.push(`start:${startMs}`);
    if (typeof input.title === "string" && input.title.trim()) {
      const normalized = input.title.trim().toLowerCase();
      targets.push(
        Number.isFinite(startMs)
          ? `title:${new Date(startMs).toISOString().slice(0, 10)}:${normalized}`
          : `title:${normalized}`,
      );
    }
  }
  return targets;
}

function isStalledHead(row: { status: string; reason: string | null }) {
  return (
    row.status === "uncertain" ||
    (row.status === "queued" && row.reason === "admission_unavailable")
  );
}

function admittedNow() {
  return runWithCalendarWriteAdmission(
    { foreground: isLabsDurableForegroundCall() },
    () => admitGoogleCalendarScope({ fresh: true }),
  ).then(
    () => true,
    (error: unknown) => {
      if (error instanceof GoogleCalendarPausedError) return false;
      throw error;
    },
  );
}

const STALLED_HEAD_SCAN_LIMIT = 5000;

async function sendsPastStalledHead(
  id: string,
  input: Record<string, unknown>,
) {
  const { rows } = await getDbExec().execute({
    sql: `SELECT ahead.id, ahead.status, ahead.reason, ahead.input_json
      FROM provider_write_queue mine
      JOIN provider_write_queue ahead ON ahead.scope_key = mine.scope_key
        AND ahead.caller_key = mine.caller_key AND ahead.position < mine.position
        AND ahead.status IN ('queued', 'running', 'uncertain')
      WHERE mine.id = ? ORDER BY ahead.position LIMIT ?`,
    args: [id, STALLED_HEAD_SCAN_LIMIT + 1],
  });
  const ahead = rows as Array<{
    id: string;
    status: string;
    reason: string | null;
    input_json: string;
  }>;
  if (
    !ahead[0] ||
    !isStalledHead(ahead[0]) ||
    ahead.length > STALLED_HEAD_SCAN_LIMIT
  )
    return false;
  const mine = new Set(writeTargets(input, id));
  const overlaps = ahead.some((row) =>
    writeTargets(JSON.parse(row.input_json), row.id).some(
      (target) =>
        mine.has(target) &&
        !(row.status === "queued" && target.startsWith("start:")),
    ),
  );
  return !overlaps && (await admittedNow());
}

async function blockingWrite(progress: {
  id?: string;
  status: string;
  attempts?: number;
  reason?: string | null;
}) {
  if (progress.status !== "queued" || progress.attempts || progress.reason)
    return null;
  if (typeof progress.id !== "string") return null;
  try {
    const db = getDbExec();
    const own = await db.execute({
      sql: "SELECT scope_key, caller_key, position FROM provider_write_queue WHERE id = ?",
      args: [progress.id],
    });
    const row = own.rows[0];
    if (!row) return null;
    const head = await db.execute({
      sql: `SELECT id, status, attempts, reason, resume_at FROM provider_write_queue
        WHERE scope_key = ? AND caller_key = ? AND position < ? AND id != ?
          AND status IN ('queued', 'running', 'uncertain') ORDER BY position LIMIT 1`,
      args: [row.scope_key, row.caller_key, row.position, progress.id],
    });
    const blocker = head.rows[0];
    if (!blocker) return null;
    return {
      id: String(blocker.id),
      status: String(blocker.status),
      attempts: Number(blocker.attempts),
      reason: blocker.reason === null ? null : String(blocker.reason),
      resumeAt: blocker.resume_at === null ? null : Number(blocker.resume_at),
    };
  } catch {
    // coercion-ok: the cause is a hint; the queued answer stands without it.
    return null;
  }
}

/**
 * A write whose result was lost is read back at once, by the id it wrote, instead of
 * waiting for the sweep: a confirmed readback completes it here, so the caller gets the
 * saved event (and later writes on the connection are not held behind it).
 */
async function settleUncertainWrite(scope: ProviderWriteScope, id: string) {
  const current = await getProviderWrite(scope, id);
  if (
    current?.progress.status !== "uncertain" ||
    (current.progress.resumeAt !== null &&
      current.progress.resumeAt > Date.now())
  )
    return current;
  try {
    await reconcileProviderWrite(scope, id);
  } catch (error) {
    // The readback itself failed; the write stays uncertain and the sweep retries it.
    console.error(
      "[calendar-2] calendar write readback failed",
      error instanceof Error ? error.message : String(error),
    );
  }
  return getProviderWrite(scope, id);
}

async function settleCalendarCreate(scope: ProviderWriteScope, id: string) {
  const deadline = performance.now() + CREATE_QUEUE_WAIT_MS;
  let result = await settleUncertainWrite(scope, id);
  while (result && performance.now() < deadline) {
    const { progress } = result;
    if (
      progress.status === "queued" &&
      progress.attempts === 0 &&
      progress.reason === null
    ) {
      const blocker = await blockingWrite(progress);
      if (!blocker && performance.now() < deadline) {
        await drainProviderWrites(scope, { maxItems: 1 });
        return settleUncertainWrite(scope, id);
      }
      if (blocker?.status !== "running") return result;
    } else if (progress.status !== "running") {
      return result;
    }
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    await delay(Math.min(remaining, CREATE_QUEUE_POLL_MS));
    result = await getProviderWrite(scope, id);
  }
  return result;
}

const PENDING_WRITE_MESSAGES: Record<string, string> = {
  queued:
    "Not saved yet: the change is queued and the scheduled worker will apply it. Check it with resume-provider-write; do not send the change again.",
  running:
    "Not confirmed yet: the change is being applied. Check it with resume-provider-write; do not send the change again.",
  uncertain:
    "Not confirmed: the provider may have saved this change, and reading it back did not confirm it. Do not send it again. Check the calendar with list-events for that day; if the event is there, report it, and if it is absent, ask the person before calling abandon-provider-write and creating it again.",
};

function pendingWriteResult(
  progress: { status: string },
  blocker: Awaited<ReturnType<typeof blockingWrite>> = null,
) {
  const message =
    PENDING_WRITE_MESSAGES[progress.status] ??
    "The change was not applied. Check it with resume-provider-write.";
  return {
    status: progress.status,
    message: blocker
      ? `${message} It is waiting behind an earlier ${blocker.status} change (id ${blocker.id}, ${blocker.reason ?? "no reason recorded"}): check that one first with resume-provider-write.`
      : message,
    _providerWrite: progress,
    ...(blocker ? { blockedBy: blocker } : {}),
    nextRequiredAction: "resume-provider-write",
  };
}

/** The caller's write scope holding this write id, from the caller's own Google connections. */
async function pendingScopeFor(
  ownerEmail: string,
  id: string,
): Promise<ProviderWriteScope | null> {
  const owner = caller(ownerEmail);
  const connections = await listWorkspaceConnectionsForUser({
    provider: "google_calendar",
    includeDisabled: true,
  });
  for (const connection of connections) {
    const accountId = connection.accountId?.trim().toLowerCase();
    if (!accountId) continue;
    const scope: ProviderWriteScope = {
      ...owner,
      providerId: "google_calendar",
      connectionId: accountId,
    };
    if (await getProviderWrite(scope, id)) return scope;
  }
  return null;
}

const PENDING_OVERLAY_LIMIT = 200;

export async function listPendingCalendarEventWrites(ownerEmail: string) {
  const owner = caller(ownerEmail);
  await providerWorkStore.ready();
  const { rows } = await getDbExec().execute({
    sql: `SELECT id, status, input_json FROM provider_write_queue
      WHERE app_id = ? AND operation = 'calendar-event'
        AND status IN ('queued', 'running', 'uncertain')
        AND (scope_json::jsonb)->>'principalId' = ? AND (scope_json::jsonb)->>'tenantId' = ?
      ORDER BY position LIMIT ?`,
    args: [
      owner.appId,
      owner.principalId,
      owner.tenantId,
      PENDING_OVERLAY_LIMIT + 1,
    ],
  });
  return {
    writes: rows.slice(0, PENDING_OVERLAY_LIMIT).map((row) => {
      const status = row.status;
      if (status !== "queued" && status !== "running" && status !== "uncertain")
        throw new TypeError("Unreadable pending provider write status.");
      return {
        id: String(row.id),
        status,
        input: manageEventSchema.parse(JSON.parse(String(row.input_json))),
      };
    }),
    truncated: rows.length > PENDING_OVERLAY_LIMIT,
  };
}

export async function getQueuedCreatedCalendarEvent(
  ownerEmail: string,
  eventId: string,
): Promise<CalendarEvent | null> {
  const ref = decodeGoogleEventId(eventId);
  if (!ref) return null;
  const owner = caller(ownerEmail);
  await providerWorkStore.ready();
  const { rows } = await getDbExec().execute({
    sql: `SELECT input_json FROM provider_write_queue
      WHERE app_id = ? AND operation = 'calendar-event' AND id = ?
        AND status IN ('queued', 'running', 'uncertain')
        AND (scope_json::jsonb)->>'principalId' = ? AND (scope_json::jsonb)->>'tenantId' = ?
      LIMIT 1`,
    args: [owner.appId, ref.eventId, owner.principalId, owner.tenantId],
  });
  const row = rows[0];
  if (!row) return null;
  const parsed = manageEventSchema.safeParse(
    JSON.parse(String(row.input_json)),
  );
  if (!parsed.success || parsed.data.operation !== "create") return null;
  return {
    id: eventId,
    calendarId: parsed.data.calendarId ?? "",
    title: parsed.data.title ?? "Untitled event",
    startAt: parsed.data.startAt ?? "",
    endAt: parsed.data.endAt ?? "",
    allDay: parsed.data.allDay ?? false,
    location: parsed.data.location ?? "",
    description: parsed.data.description ?? "",
    calendarName: ref.calendarId,
    calendarColor: "blue",
    calendarVisible: true,
    ...(parsed.data.timeZone !== undefined
      ? {
          startTimeZone: parsed.data.timeZone,
          endTimeZone: parsed.data.timeZone,
        }
      : {}),
    organizerSelf: true,
    organizerEmail: ownerEmail,
    attendees: (parsed.data.attendees ?? []).map((attendee) => ({
      email: attendee.email,
      ...(attendee.displayName !== undefined
        ? { displayName: attendee.displayName }
        : {}),
      ...(attendee.optional !== undefined
        ? { optional: attendee.optional }
        : {}),
      ...(attendee.responseStatus !== undefined
        ? { responseStatus: attendee.responseStatus }
        : {}),
    })),
    attendeesOmitted: false,
    ...(parsed.data.recurrence !== undefined
      ? { recurrence: parsed.data.recurrence }
      : {}),
    ...(parsed.data.eventType !== undefined
      ? { eventType: parsed.data.eventType }
      : {}),
  };
}

export async function resumeCalendarProviderWrite(
  id: string,
  ownerEmail: string,
) {
  registerCalendarProviderWrites();
  const pendingScope = await pendingScopeFor(ownerEmail, id);
  if (pendingScope) {
    await settleUncertainWrite(pendingScope, id);
    const current = await getProviderWrite(pendingScope, id);
    if (current?.progress.status === "queued")
      await runAsCalendarWrite(() =>
        drainProviderWrites(pendingScope, { maxItems: 3 }),
      );
  }
  const result = await resumeProviderWriteForCaller(caller(ownerEmail), id);
  if (!result) throw new ProviderWriteRejectedError("write_not_found");
  return result.progress.status === "completed"
    ? { progress: result.progress, result: normalizeResult(result.result) }
    : pendingWriteResult(result.progress, await blockingWrite(result.progress));
}

export async function abandonCalendarProviderWrite(
  id: string,
  ownerEmail: string,
) {
  registerCalendarProviderWrites();
  const progress = await abandonProviderWriteForCaller(caller(ownerEmail), id);
  if (!progress) throw new ProviderWriteRejectedError("write_not_found");
  return { status: progress.status, _providerWrite: progress };
}

export async function cancelCalendarProviderWrite(
  id: string,
  ownerEmail: string,
) {
  registerCalendarProviderWrites();
  const progress = await cancelQueuedProviderWriteForCaller(
    caller(ownerEmail),
    id,
  );
  if (!progress) throw new ProviderWriteRejectedError("write_not_found");
  return { status: progress.status, _providerWrite: progress };
}

export function registerCalendarProviderWriteSweep(): void {
  registerCalendarProviderWrites();
  registerRecurringSweepHandler(
    "calendar-provider-write-queue",
    async ({ signal }) => {
      const scopes = await listPendingProviderWriteScopes(APP_ID);
      for (const scope of scopes) {
        signal?.throwIfAborted();
        const orgId = scope.tenantId.startsWith("org:")
          ? scope.tenantId.slice(4)
          : undefined;
        await runWithRequestContext(
          { userEmail: scope.principalId, ...(orgId ? { orgId } : {}) },
          () => drainProviderWrites(scope, signal ? { signal } : {}),
        );
      }
    },
  );
}
