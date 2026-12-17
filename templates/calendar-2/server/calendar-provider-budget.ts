import { AsyncLocalStorage } from "node:async_hooks";

import {
  ProviderCallGateAdmissionTimeoutError,
  registerProviderCallGate,
  type ProviderCallGateRequest,
} from "@agent-native/core/provider-api/call-gates";
import {
  GoogleCalendarPausedError,
  admitGoogleCalendarScope,
  isGoogleCalendarPausedNow,
} from "@agent-native/core/provider-api/google-calendar-call-gate";
import {
  ProviderBudgetUnavailableError,
  ProviderDeferredError,
  commitProviderBudgetReservation,
  recheckProviderBudgetReservation,
  releaseProviderBudgetReservation,
  reserveProviderBudget,
  type ProviderAdmission,
  type ProviderConnectionScope,
  type ProviderPause,
} from "@agent-native/core/provider-api/provider-budget";
import { getCredentialContext } from "@agent-native/core/server";

export const CALENDAR_PROVIDER_BUDGET_POLICY = {
  capacity: 200,
  windowMs: 60_000,
};
export const CALENDAR_WRITE_HEADROOM = 40;
const READ_CEILING =
  CALENDAR_PROVIDER_BUDGET_POLICY.capacity - CALENDAR_WRITE_HEADROOM;
let registered = false;

const writeScope = new AsyncLocalStorage<true>();

export function runAsCalendarWrite<T>(work: () => Promise<T>): Promise<T> {
  return writeScope.run(true, work);
}

const BATCH_LINE =
  /(?:^|\r?\n)(GET|POST|PUT|PATCH|DELETE|HEAD) [^\r\n]+ HTTP\/1\.1(?:\r?\n|$)/g;

function isRead(request: {
  url: string;
  method: string;
  body: unknown;
}): boolean {
  const { pathname } = new URL(request.url);
  if (pathname === "/calendar/v3/freeBusy") return true;
  if (pathname === "/batch/calendar/v3") {
    if (typeof request.body !== "string")
      throw new TypeError("Calendar batch body is unreadable.");
    return [...request.body.matchAll(BATCH_LINE)].every(
      ([, method]) => method === "GET" || method === "HEAD",
    );
  }
  const method = request.method.toUpperCase();
  return method === "GET" || method === "HEAD";
}

export function calendarRequestCeiling(request: {
  url: string;
  method: string;
  body: unknown;
}): number {
  return isRead(request) && !writeScope.getStore()
    ? READ_CEILING
    : CALENDAR_PROVIDER_BUDGET_POLICY.capacity;
}

function requestCost(request: { url: string; body: unknown }): number {
  if (new URL(request.url).pathname !== "/batch/calendar/v3") return 1;
  if (typeof request.body !== "string")
    throw new TypeError("Calendar batch body is unreadable.");
  const parts = request.body.match(
    /(?:^|\r?\n)(?:GET|POST|PUT|PATCH|DELETE|HEAD) [^\r\n]+ HTTP\/1\.1(?:\r?\n|$)/g,
  );
  if (!parts?.length)
    throw new TypeError("Calendar batch contains no readable requests.");
  return parts.length;
}

interface CalendarBudgetGateOptions {
  id: string;
  matches: Parameters<typeof registerProviderCallGate>[0]["matches"];
  resolveScope: (request: ProviderCallGateRequest) => ProviderConnectionScope;
  readPause: () => Promise<ProviderPause | null>;
}

function registerCalendarBudgetGate(
  options: CalendarBudgetGateOptions,
): () => void {
  const policy = CALENDAR_PROVIDER_BUDGET_POLICY;
  const reservations = new WeakMap<
    ProviderCallGateRequest,
    {
      scope: ProviderConnectionScope;
      cost: number;
      ceiling: number;
      admission: Extract<ProviderAdmission, { status: "ready" }>;
    }
  >();
  const checkPause = async () => {
    const pause = await options.readPause();
    if (pause) throw new ProviderDeferredError(pause);
  };
  const assertLive = (request: ProviderCallGateRequest) => {
    request.signal?.throwIfAborted();
    if (Date.now() >= request.deadline)
      throw new ProviderCallGateAdmissionTimeoutError();
  };
  const checkLive = async (
    request: ProviderCallGateRequest,
    admission?: Extract<ProviderAdmission, { status: "ready" }>,
  ) => {
    try {
      assertLive(request);
    } catch (error) {
      if (admission) await releaseProviderBudgetReservation(admission);
      throw error;
    }
  };
  return registerProviderCallGate({
    id: options.id,
    matches: options.matches,
    precheck: checkPause,
    admission: "attempt",
    connectionBudget: true,
    prepare: (request) => async () => {
      assertLive(request);
      await checkPause();
      assertLive(request);
      if (request.accountIdError !== undefined)
        throw request.accountIdError instanceof Error
          ? request.accountIdError
          : new ProviderBudgetUnavailableError({
              cause: request.accountIdError,
            });
      const scope = options.resolveScope(request);
      const cost = requestCost(request);
      const ceiling = calendarRequestCeiling(request);
      assertLive(request);
      const admission = await reserveProviderBudget(scope, policy, cost, {
        ceiling,
      });
      if (admission.status === "paused") {
        assertLive(request);
        throw new ProviderDeferredError(admission);
      }
      const reservation = { scope, cost, ceiling, admission };
      reservations.set(request, reservation);
      await checkLive(request, admission);
      return () => {
        try {
          assertLive(request);
        } catch (error) {
          void releaseProviderBudgetReservation(reservation.admission).catch(
            () => {
              // coercion-ok: refund failures are counted; this request is already refused and cannot dispatch.
            },
          );
          throw error;
        }
        commitProviderBudgetReservation(reservation.admission);
      };
    },
    recheck: async (request) => {
      const reservation = reservations.get(request);
      if (!reservation)
        throw new TypeError("Provider request has no budget reservation.");
      try {
        await checkLive(request, reservation.admission);
        await checkPause();
        await checkLive(request, reservation.admission);
        const admission = await recheckProviderBudgetReservation(
          reservation.scope,
          policy,
          reservation.cost,
          reservation.admission,
          { ceiling: reservation.ceiling },
        );
        if (admission.status === "ready") reservation.admission = admission;
        await checkLive(request, reservation.admission);
        if (admission.status === "paused")
          throw new ProviderDeferredError(admission);
      } catch (error) {
        if (request.signal?.aborted || Date.now() >= request.deadline)
          await releaseProviderBudgetReservation(reservation.admission);
        throw error;
      }
    },
  });
}

export function registerCalendarProviderBudgetGate(): void {
  if (registered) return;
  registerCalendarBudgetGate({
    id: "calendar-2-shared-budget",
    matches: ({ providerId, url }) => {
      if (providerId === "google_calendar") return true;
      if (!url) return false;
      const target = new URL(url);
      const host = target.hostname.replace(/\.$/, "");
      return (
        (host === "googleapis.com" || host.endsWith(".googleapis.com")) &&
        (target.pathname.startsWith("/calendar/v3/") ||
          target.pathname === "/calendar/v3" ||
          target.pathname === "/batch/calendar/v3")
      );
    },
    resolveScope: (request) => {
      const context = getCredentialContext();
      const userEmail = context?.userEmail.trim().toLowerCase();
      const account = request.accountId?.trim().toLowerCase();
      if (!context || !userEmail || !account)
        throw new ProviderBudgetUnavailableError();
      return {
        providerId: "google_calendar",
        tenantId: context.orgId ? `org:${context.orgId}` : `user:${userEmail}`,
        connectionId: account,
      };
    },
    readPause: async () => {
      try {
        if (await isGoogleCalendarPausedNow(Date.now(), { fresh: true }))
          return { status: "paused", reason: "operator", resumeAt: null };
        try {
          await admitGoogleCalendarScope({ fresh: true });
          return null;
        } catch (error) {
          if (!(error instanceof GoogleCalendarPausedError)) throw error;
          if (await isGoogleCalendarPausedNow(Date.now(), { fresh: true }))
            return { status: "paused", reason: "operator", resumeAt: null };
          return {
            status: "paused",
            reason: "admission_unavailable",
            resumeAt: Date.now() + 60_000,
          };
        }
      } catch (error) {
        throw new ProviderBudgetUnavailableError({ cause: error });
      }
    },
  });
  registered = true;
}
