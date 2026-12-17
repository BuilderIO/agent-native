import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import { CALENDAR_PUSH_SYNC_SOURCE } from "../shared/calendar-push-sync.js";

/**
 * Google Calendar push channels (`events.watch`).
 *
 * The calendar used to learn about an edit made in Google only when the open tab refetched on focus
 * after its 5-minute stale time. A push channel per visible Google calendar lets Google tell us: the
 * webhook (server/routes/google-calendar-push.post.ts) checks the channel's token, marks that one
 * calendar dirty and returns at once. The mark is a calendar write stamp, so every instance drops its
 * cached read of that calendar, and a sync event on the shared transport makes the open view re-read
 * its visible window, where only the dirty calendar goes back to Google (as a sync-token delta when
 * the window has a stored token).
 *
 * Channels are opened and renewed lazily by the open calendar (the ensure-calendar-push-channels
 * action after its first read), never at cold start. Google channels cannot be extended, so a channel
 * near expiry is replaced by a new one and the old one is stopped once the new one is live. A deploy
 * that cannot receive webhooks (no public https origin) opens nothing and behaves as before.
 */

/** Channel lifetime asked of Google: 24 h, renewed before it lapses. */
export const PUSH_CHANNEL_TTL_SECONDS = 86_400;
/** Replace a channel this long before it expires, so a notice is never missed at the seam. */
export const PUSH_CHANNEL_RENEW_BEFORE_MS = 2 * 60 * 60 * 1000;
/** After a failed registration, wait this long before trying the same calendar again. */
export const PUSH_CHANNEL_RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;
/** A calendar Google will not watch (holidays, other public read-only calendars) is retried daily. */
export const PUSH_CHANNEL_RETRY_AFTER_UNSUPPORTED_MS = 24 * 60 * 60 * 1000;
/** Rows past expiry by this much are deleted on the owner's next ensure. */
const PUSH_CHANNEL_PRUNE_AFTER_MS = 60 * 60 * 1000;
/** Registrations one ensure call may start; the rest wait for the next call. */
export const PUSH_CHANNEL_MAX_REGISTRATIONS_PER_CALL = 8;
export const PUSH_WEBHOOK_PATH = "/google-calendar-push";

export type PushChannelStatus = "pending" | "active" | "failed" | "stopped";

/** Why a registration failed; logged and returned, never swallowed. */
export type PushChannelErrorCode =
  | "watch_not_supported"
  | "watch_forbidden"
  | "watch_rejected"
  | "watch_rate_limited"
  | "connection_unavailable"
  | "watch_failed";

export interface PushChannelRow {
  id: string;
  ownerEmail: string;
  calendarId: string;
  connectionId: string;
  tokenHash: string;
  resourceId: string | null;
  status: PushChannelStatus;
  errorCode: PushChannelErrorCode | null;
  expiresAt: number | null;
  dirtyAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface PushChannelStore {
  listForOwner(ownerEmail: string): Promise<PushChannelRow[]>;
  listForConnection(connectionId: string): Promise<PushChannelRow[]>;
  get(id: string): Promise<PushChannelRow | null>;
  insert(row: PushChannelRow): Promise<void>;
  update(
    id: string,
    patch: Partial<Omit<PushChannelRow, "id" | "ownerEmail">>,
  ): Promise<void>;
  remove(ids: readonly string[]): Promise<void>;
}

export type PushAvailability =
  | { kind: "available"; address: string }
  | {
      kind: "unavailable";
      reason: "disabled" | "no_public_url" | "not_https";
    };

function isPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "::1" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "0.0.0.0"
  );
}

/**
 * Where Google should deliver notices, or why this deploy cannot receive them. Google only delivers
 * to a public https address, so local dev (and any loopback or private origin) is "unavailable" and
 * makes no provider call at all.
 */
export function resolvePushAvailability(input: {
  origin: string | undefined;
  basePath: string | undefined;
  disabled?: boolean;
}): PushAvailability {
  if (input.disabled) return { kind: "unavailable", reason: "disabled" };
  if (!input.origin) return { kind: "unavailable", reason: "no_public_url" };
  let url: URL;
  try {
    url = new URL(input.origin);
  } catch {
    return { kind: "unavailable", reason: "no_public_url" };
  }
  if (isPrivateHost(url.hostname))
    return { kind: "unavailable", reason: "no_public_url" };
  if (url.protocol !== "https:")
    return { kind: "unavailable", reason: "not_https" };
  const base = (input.basePath ?? "").replace(/\/+$/, "");
  const prefix = base && base !== "/" ? base : "";
  return {
    kind: "available",
    address: `${url.origin}${prefix}${PUSH_WEBHOOK_PATH}`,
  };
}

export function hashPushToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function tokenMatches(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPushToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return (
    actual.length === expected.length &&
    actual.length > 0 &&
    timingSafeEqual(actual, expected)
  );
}

/** True when a channel should be replaced now: unknown expiry, or inside the renewal margin. */
export function channelNeedsRenewal(
  expiresAt: number | null,
  now: number,
): boolean {
  if (expiresAt === null || !Number.isFinite(expiresAt)) return true;
  return expiresAt - now <= PUSH_CHANNEL_RENEW_BEFORE_MS;
}

/** When the next ensure should run for a set of live channels: the earliest renewal point. */
export function nextRenewalAt(
  rows: readonly Pick<PushChannelRow, "expiresAt">[],
  now: number,
): number | null {
  let next: number | null = null;
  for (const row of rows) {
    if (row.expiresAt === null) continue;
    const at = Math.max(now, row.expiresAt - PUSH_CHANNEL_RENEW_BEFORE_MS);
    next = next === null ? at : Math.min(next, at);
  }
  return next;
}

export function classifyWatchFailure(error: unknown): PushChannelErrorCode {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  const status = Number(record.statusCode ?? record.status);
  const code = typeof record.errorCode === "string" ? record.errorCode : "";
  const message = error instanceof Error ? error.message : String(error);
  if (code === "calendar_connection_selection_invalid")
    return "connection_unavailable";
  if (
    record.name === "AgentConnectionRequiredError" ||
    /not available to Calendar|Grant Calendar access/i.test(message)
  )
    return "connection_unavailable";
  if (status === 429) return "watch_rate_limited";
  if (/pushNotSupported|not supported/i.test(message))
    return "watch_not_supported";
  if (status === 401 || status === 403) return "watch_forbidden";
  if (status === 400 || /HTTP 400/.test(message)) return "watch_rejected";
  return "watch_failed";
}

export interface PushCalendarState {
  calendarId: string;
  status: "active" | "failed" | "skipped";
  errorCode?: PushChannelErrorCode;
  expiresAt?: number;
}

export type EnsurePushChannelsResult =
  | {
      state: "unavailable";
      reason: "disabled" | "no_public_url" | "not_https";
      healthy: false;
      calendars: PushCalendarState[];
      nextCheckAt: null;
    }
  | {
      state: "active" | "partial" | "failed";
      healthy: boolean;
      calendars: PushCalendarState[];
      nextCheckAt: number | null;
    };

export interface PushChannelProvider {
  watch(input: {
    calendarId: string;
    channelId: string;
    token: string;
    address: string;
    ttlSeconds: number;
  }): Promise<{ resourceId: string; expiresAt: number }>;
  stop(input: {
    connectionId: string;
    channelId: string;
    resourceId: string;
  }): Promise<void>;
}

function logPushFailure(stage: string, code: string, channelId: string) {
  // Only the typed code and the channel id: no token, no address, no calendar or account name.
  console.error(
    `[calendar-2] google push ${stage} failed: ${code} (channel ${channelId})`,
  );
}

/**
 * Make sure each requested Google calendar of this owner has a live push channel. Cheap when nothing
 * is due: one SQL read and no provider call.
 */
export async function ensurePushChannels(input: {
  ownerEmail: string;
  calendars: readonly { calendarId: string; connectionId: string }[];
  availability: PushAvailability;
  store: PushChannelStore;
  provider: PushChannelProvider;
  now?: () => number;
  newChannelId?: () => string;
  newToken?: () => string;
}): Promise<EnsurePushChannelsResult> {
  if (input.availability.kind === "unavailable")
    return {
      state: "unavailable",
      reason: input.availability.reason,
      healthy: false,
      calendars: [],
      nextCheckAt: null,
    };
  const address = input.availability.address;
  const now = input.now ?? Date.now;
  const owner = input.ownerEmail.trim().toLowerCase();
  const rows = await input.store.listForOwner(owner);
  const startedAt = now();

  const stale = rows.filter((row) =>
    row.status === "failed"
      ? row.updatedAt + 2 * PUSH_CHANNEL_RETRY_AFTER_UNSUPPORTED_MS < startedAt
      : row.status === "stopped" ||
        (row.expiresAt !== null &&
          row.expiresAt + PUSH_CHANNEL_PRUNE_AFTER_MS < startedAt) ||
        // A registration that never answered (the instance died mid-watch).
        (row.status === "pending" &&
          row.createdAt + PUSH_CHANNEL_PRUNE_AFTER_MS < startedAt),
  );
  if (stale.length) await input.store.remove(stale.map((row) => row.id));

  const states: PushCalendarState[] = [];
  const due: {
    calendarId: string;
    connectionId: string;
    previous: PushChannelRow[];
  }[] = [];
  const seenCalendars = new Set<string>();
  for (const calendar of input.calendars) {
    if (!calendar.calendarId.startsWith("gcal_calendar_")) continue;
    if (seenCalendars.has(calendar.calendarId)) continue;
    seenCalendars.add(calendar.calendarId);
    const own = rows.filter(
      (row) => row.calendarId === calendar.calendarId && !stale.includes(row),
    );
    const live = own
      .filter((row) => row.status === "active")
      .sort((a, b) => (b.expiresAt ?? 0) - (a.expiresAt ?? 0));
    const current = live[0];
    if (current && !channelNeedsRenewal(current.expiresAt, startedAt)) {
      states.push({
        calendarId: calendar.calendarId,
        status: "active",
        ...(current.expiresAt !== null ? { expiresAt: current.expiresAt } : {}),
      });
      continue;
    }
    if (own.some((row) => row.status === "pending")) {
      const currentExpiry = current?.expiresAt ?? null;
      const liveExpiresAt =
        currentExpiry !== null && currentExpiry > startedAt
          ? currentExpiry
          : null;
      states.push(
        liveExpiresAt !== null
          ? {
              calendarId: calendar.calendarId,
              status: "active",
              expiresAt: liveExpiresAt,
            }
          : { calendarId: calendar.calendarId, status: "skipped" },
      );
      continue;
    }
    const lastFailure = own
      .filter((row) => row.status === "failed")
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (lastFailure) {
      const wait =
        lastFailure.errorCode === "watch_not_supported"
          ? PUSH_CHANNEL_RETRY_AFTER_UNSUPPORTED_MS
          : PUSH_CHANNEL_RETRY_AFTER_FAILURE_MS;
      if (startedAt - lastFailure.updatedAt < wait) {
        // A channel inside its renewal margin still delivers until it expires.
        const currentExpiry = current?.expiresAt ?? null;
        const liveExpiresAt =
          currentExpiry !== null && currentExpiry > startedAt
            ? currentExpiry
            : null;
        states.push(
          liveExpiresAt !== null
            ? {
                calendarId: calendar.calendarId,
                status: "active",
                expiresAt: liveExpiresAt,
              }
            : {
                calendarId: calendar.calendarId,
                status: "failed",
                ...(lastFailure.errorCode
                  ? { errorCode: lastFailure.errorCode }
                  : {}),
              },
        );
        continue;
      }
    }
    due.push({
      calendarId: calendar.calendarId,
      connectionId: calendar.connectionId,
      previous: own,
    });
  }

  const registering = due.slice(0, PUSH_CHANNEL_MAX_REGISTRATIONS_PER_CALL);
  for (const skipped of due.slice(PUSH_CHANNEL_MAX_REGISTRATIONS_PER_CALL)) {
    const current = skipped.previous.find((row) => row.status === "active");
    states.push(
      current
        ? {
            calendarId: skipped.calendarId,
            status: "active",
            ...(current.expiresAt !== null
              ? { expiresAt: current.expiresAt }
              : {}),
          }
        : { calendarId: skipped.calendarId, status: "skipped" },
    );
  }

  const registered = await Promise.all(
    registering.map(async (calendar): Promise<PushCalendarState> => {
      const channelId = (input.newChannelId ?? randomUUID)();
      const token = (
        input.newToken ?? (() => randomBytes(32).toString("base64url"))
      )();
      const at = now();
      // The row exists before Google is asked, because Google sends its first ("sync") notice
      // while the watch request is still open.
      await input.store.insert({
        id: channelId,
        ownerEmail: owner,
        calendarId: calendar.calendarId,
        connectionId: calendar.connectionId,
        tokenHash: hashPushToken(token),
        resourceId: null,
        status: "pending",
        errorCode: null,
        expiresAt: null,
        dirtyAt: null,
        createdAt: at,
        updatedAt: at,
      });
      try {
        const opened = await input.provider.watch({
          calendarId: calendar.calendarId,
          channelId,
          token,
          address,
          ttlSeconds: PUSH_CHANNEL_TTL_SECONDS,
        });
        await input.store.update(channelId, {
          status: "active",
          resourceId: opened.resourceId,
          expiresAt: opened.expiresAt,
          updatedAt: now(),
        });
        // The replacement is live; the channels it replaces (and old failures) can go.
        await stopChannels(calendar.previous, input.store, input.provider);
        return {
          calendarId: calendar.calendarId,
          status: "active",
          expiresAt: opened.expiresAt,
        };
      } catch (error) {
        const code = classifyWatchFailure(error);
        logPushFailure("registration", code, channelId);
        await input.store.update(channelId, {
          status: "failed",
          errorCode: code,
          updatedAt: now(),
        });
        // A still-live older channel keeps serving until it expires.
        const fallback = calendar.previous.find(
          (row) =>
            row.status === "active" &&
            row.expiresAt !== null &&
            row.expiresAt > now(),
        );
        // Older failure rows are superseded by this one.
        const oldFailures = calendar.previous.filter(
          (row) => row.status === "failed",
        );
        if (oldFailures.length)
          await input.store.remove(oldFailures.map((row) => row.id));
        return fallback
          ? {
              calendarId: calendar.calendarId,
              status: "active",
              ...(fallback.expiresAt !== null
                ? { expiresAt: fallback.expiresAt }
                : {}),
            }
          : {
              calendarId: calendar.calendarId,
              status: "failed",
              errorCode: code,
            };
      }
    }),
  );
  states.push(...registered);

  const active = states.filter((state) => state.status === "active");
  // A calendar Google will not watch cannot get push, and changes rarely (holidays); it does not
  // make the rest of the view unhealthy.
  const blocking = states.filter(
    (state) =>
      state.status !== "active" && state.errorCode !== "watch_not_supported",
  );
  const healthy = active.length > 0 && blocking.length === 0;
  const nextCheckAt = nextRenewalAt(
    active.map((state) => ({ expiresAt: state.expiresAt ?? null })),
    now(),
  );
  return {
    state:
      blocking.length === 0 && active.length > 0
        ? "active"
        : active.length > 0
          ? "partial"
          : "failed",
    healthy,
    calendars: states,
    nextCheckAt,
  };
}

async function stopChannels(
  rows: readonly PushChannelRow[],
  store: PushChannelStore,
  provider: PushChannelProvider,
): Promise<void> {
  if (!rows.length) return;
  await Promise.all(
    rows.map(async (row) => {
      if (row.status !== "active" || !row.resourceId) return;
      try {
        await provider.stop({
          connectionId: row.connectionId,
          channelId: row.id,
          resourceId: row.resourceId,
        });
      } catch (error) {
        // Google drops an unstopped channel at its expiry; the row goes either way.
        logPushFailure("stop", classifyWatchFailure(error), row.id);
      }
    }),
  );
  await store.remove(rows.map((row) => row.id));
}

/** Stop and forget every channel opened through one connection (disconnect). */
export async function stopPushChannelsForConnection(input: {
  connectionId: string;
  store: PushChannelStore;
  provider: PushChannelProvider;
}): Promise<number> {
  const rows = await input.store.listForConnection(input.connectionId);
  await stopChannels(rows, input.store, input.provider);
  return rows.length;
}

export type PushNotificationOutcome =
  | { status: 400; outcome: "missing_headers" }
  | { status: 404; outcome: "unknown_channel" }
  | { status: 403; outcome: "bad_token" | "resource_mismatch" }
  | { status: 200; outcome: "sync_ack" | "ignored_stopped" }
  | {
      status: 200;
      outcome: "dirty";
      ownerEmail: string;
      calendarId: string;
    };

export interface PushNotificationEffects {
  /** Stamp the calendar written now, so every instance drops cached reads of it. */
  stampCalendar(
    ownerEmail: string,
    calendarId: string,
    at: number,
  ): Promise<void>;
  /** Tell the owner's open views over the shared sync transport. */
  announce(ownerEmail: string, calendarId: string): Promise<void>;
}

function header(
  headers: Readonly<Record<string, string | string[] | undefined>>,
  name: string,
): string | undefined {
  const value = headers[name] ?? headers[name.toLowerCase()];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.trim() ? first.trim() : undefined;
}

/**
 * Validate one Google notice and mark its calendar dirty. Does no provider call, so it answers
 * within Google's window; the re-read happens when the open view refetches.
 */
export async function handlePushNotification(input: {
  headers: Readonly<Record<string, string | string[] | undefined>>;
  store: PushChannelStore;
  effects: PushNotificationEffects;
  now?: () => number;
}): Promise<PushNotificationOutcome> {
  const channelId = header(input.headers, "x-goog-channel-id");
  const token = header(input.headers, "x-goog-channel-token");
  const state = header(input.headers, "x-goog-resource-state");
  const resourceId = header(input.headers, "x-goog-resource-id");
  if (!channelId || !token || !state)
    return { status: 400, outcome: "missing_headers" };
  if (channelId.length > 128)
    return { status: 400, outcome: "missing_headers" };
  const row = await input.store.get(channelId);
  if (!row) return { status: 404, outcome: "unknown_channel" };
  if (!tokenMatches(token, row.tokenHash))
    return { status: 403, outcome: "bad_token" };
  if (row.resourceId && resourceId && row.resourceId !== resourceId)
    return { status: 403, outcome: "resource_mismatch" };
  if (row.status === "stopped" || row.status === "failed")
    return { status: 200, outcome: "ignored_stopped" };
  if (state === "sync") return { status: 200, outcome: "sync_ack" };
  const at = (input.now ?? Date.now)();
  await input.store.update(row.id, { dirtyAt: at, updatedAt: at });
  await input.effects.stampCalendar(row.ownerEmail, row.calendarId, at);
  await input.effects.announce(row.ownerEmail, row.calendarId);
  return {
    status: 200,
    outcome: "dirty",
    ownerEmail: row.ownerEmail,
    calendarId: row.calendarId,
  };
}

/** The sync-event shape the client listens for; one per changed calendar. */

export function calendarPushSyncEvent(ownerEmail: string, calendarId: string) {
  return {
    source: CALENDAR_PUSH_SYNC_SOURCE,
    type: "change",
    key: calendarId,
    owner: ownerEmail,
  };
}
