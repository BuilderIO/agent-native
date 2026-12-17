import { setTimeout as delay } from "node:timers/promises";

import { fail } from "@agent-native/core/action";

import {
  createSyncLeaseBackend,
  syncStateId,
  type SyncTokenRecord,
} from "./calendar-sync-state-store.js";

const LEASE_MS = 45_000;
const RENEW_MS = 15_000;
const CONTENTION_WAIT_MS = 4_000;

export function calendarSyncUnavailable(): never {
  return fail("Calendar sync changed during the read. Retry shortly.", {
    errorCode: "google_calendar_read_retryable",
    statusCode: 502,
    details: { retryable: true, retryAfterMs: 1000 },
  });
}

export function calendarSyncRaced(): never {
  try {
    return calendarSyncUnavailable();
  } catch (error) {
    throw Object.assign(error as object, { calendarSyncRaced: true });
  }
}

type Lease = { record: SyncTokenRecord; leaseId: string };

export type CalendarSyncFlight = {
  assertCurrent: () => void;
  leaseFor: (record: SyncTokenRecord) => Lease | undefined;
};

export async function withCalendarSyncLeases<T>(
  records: readonly SyncTokenRecord[],
  read: (flight: CalendarSyncFlight) => Promise<T>,
  reuseOnContention?: () => Promise<T | null>,
): Promise<T> {
  if (records.length === 0)
    return read({ assertCurrent: () => {}, leaseFor: () => undefined });
  const backend = await createSyncLeaseBackend().catch(calendarSyncUnavailable);
  const ordered = new Map(
    records.map((record) => [syncStateId(record), record]),
  );
  const leases = new Map<string, Lease & { validUntil: number }>();
  let current = true;
  let renewal: Promise<void> | undefined;
  const assertCurrent = () => {
    if (
      !current ||
      [...leases.values()].some((lease) => lease.validUntil <= Date.now())
    )
      calendarSyncRaced();
  };
  // Bound the number of parameters per SQL statement. A single calendar
  // keeps the single-row path, including its existing contention handling.
  const grouped = ordered.size > 1 && ordered.size <= 100;
  const release = async () => {
    const held = [...leases.values()];
    if (grouped) await backend.releaseMany(held);
    else
      await Promise.allSettled(
        held.map(({ record, leaseId }) => backend.release(record, leaseId)),
      );
  };
  const renew = () => {
    if (renewal || !current) return renewal;
    const validUntil = Date.now() + LEASE_MS;
    const held = [...leases.values()];
    renewal = Promise.allSettled(
      grouped
        ? [backend.renewMany(held, LEASE_MS)]
        : held.map(({ record, leaseId }) =>
            backend.renew(record, leaseId, LEASE_MS),
          ),
    ).then((results) => {
      current = results.every(
        (result) => result.status === "fulfilled" && result.value,
      );
      if (current) for (const lease of held) lease.validUntil = validUntil;
      renewal = undefined;
    });
    return renewal;
  };
  const timer = setInterval(() => {
    void renew();
  }, RENEW_MS);
  timer.unref();
  try {
    const deadline = Date.now() + CONTENTION_WAIT_MS;
    const keys = [...ordered].sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0,
    );
    if (grouped) {
      const validUntil = Date.now() + LEASE_MS;
      const ids = await backend
        .acquireMany(
          keys.map(([, record]) => record),
          LEASE_MS,
        )
        .catch(calendarSyncUnavailable);
      keys.forEach(([key, record], index) => {
        const leaseId = ids[index];
        if (leaseId) leases.set(key, { record, leaseId, validUntil });
      });
      // Never wait on an earlier key while holding a later one. Fall back
      // to ordered acquisition and checkpoint reuse under contention.
      if (leases.size !== keys.length) {
        await release().catch(calendarSyncUnavailable);
        leases.clear();
      }
    }
    for (const [key, record] of keys) {
      if (leases.has(key)) continue;
      let validUntil = Date.now() + LEASE_MS;
      let leaseId = await backend
        .acquire(record, LEASE_MS)
        .catch(calendarSyncUnavailable);
      if (!leaseId && reuseOnContention) {
        const cached = await reuseOnContention();
        reuseOnContention = undefined;
        if (cached !== null) return cached;
      }
      for (let attempt = 0; !leaseId; attempt += 1) {
        assertCurrent();
        const wait = Math.min(50 * 2 ** attempt, 500) + Math.random() * 50;
        if (Date.now() + wait >= deadline) calendarSyncRaced();
        await delay(wait);
        validUntil = Date.now() + LEASE_MS;
        leaseId = await backend
          .acquire(record, LEASE_MS)
          .catch(calendarSyncUnavailable);
      }
      leases.set(key, { record, leaseId, validUntil });
    }
    assertCurrent();
    const value = await read({
      assertCurrent,
      leaseFor: (record) => leases.get(syncStateId(record)),
    });
    await renew();
    assertCurrent();
    return value;
  } finally {
    clearInterval(timer);
    await renewal;
    await release().catch(() => undefined);
  }
}
