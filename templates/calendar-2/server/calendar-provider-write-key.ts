import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

import {
  formatLocalEventId,
  localEventIdHashInput,
} from "../shared/local-event-id.js";

const writeKey = new AsyncLocalStorage<string>();

export function runWithCalendarProviderWriteKey<T>(
  key: string,
  work: () => Promise<T>,
): Promise<T> {
  return writeKey.run(key, work);
}

// Google rejects event ids outside base32hex (a-v, 0-9), so a UUID write key
// must lose its hyphens before it can name the inserted event.
export function googleEventIdForWriteKey(key: string): string {
  const id = key.toLowerCase().replace(/-/g, "");
  if (!/^[a-v0-9]{5,1024}$/.test(id))
    throw new Error("Calendar write key cannot form a Google event id.");
  return id;
}

export function calendarProviderEventWriteId(): string | undefined {
  const key = writeKey.getStore();
  return key === undefined ? undefined : googleEventIdForWriteKey(key);
}

/**
 * The local event id a keyed create inserts, so a retry of the same intent finds the row its
 * first attempt wrote instead of adding a second. Scoped to the owner; undefined when unkeyed.
 */
export function localEventIdForWriteKey(
  ownerEmail: string,
): string | undefined {
  const key = writeKey.getStore();
  if (key === undefined) return undefined;
  const hex = createHash("sha256")
    .update(localEventIdHashInput(ownerEmail, key))
    .digest("hex");
  return formatLocalEventId(hex);
}
