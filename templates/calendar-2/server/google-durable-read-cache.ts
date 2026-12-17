import { randomUUID } from "node:crypto";

import {
  deleteSetting,
  getSettingEntry,
  putSetting,
} from "@agent-native/core/settings";
import type { z } from "zod";

/**
 * Cross-Lambda cache for rarely-changing Google Calendar state (the calendar
 * list, throttle cooldowns).
 *
 * The in-memory maps next to the callers are per instance, so every cold Lambda
 * re-read Google and a throttle seen by one instance was invisible to the
 * others. This persists the validated value in the settings store with a TTL.
 * It is an accelerator only: an unreadable, malformed or expired row is a miss
 * and the caller reads Google. Callers write only after a successful, validated
 * provider read, so a failed read is never persisted.
 */
export const DURABLE_GOOGLE_READ_TTL_MS = 5 * 60_000;

// A cache clear in this process must not be undone by a row an earlier read
// persisted. Our own rows carry the clear generation they were saved under,
// because a row saved in the same millisecond as the clear has an equal
// timestamp; other instances' rows can only be judged by time.
const writerId = randomUUID();
let clearGeneration = 0;
let ignoreRowsSavedBefore = 0;

export function ignoreDurableGoogleReadsBefore(at = Date.now()): void {
  clearGeneration++;
  ignoreRowsSavedBefore = at;
}

function savedBeforeClear(value: {
  savedAt: number;
  writer?: unknown;
  generation?: unknown;
}): boolean {
  if (value.writer === writerId) return value.generation !== clearGeneration;
  return value.savedAt < ignoreRowsSavedBefore;
}

function settingKey(kind: string, scope: readonly string[]): string {
  return `calendar2-google-read-cache:${kind}:${JSON.stringify(scope)}`;
}

export async function readDurableGoogleRead<T>(input: {
  kind: string;
  scope: readonly string[];
  schema: z.ZodType<T>;
  ttlMs?: number;
  isCurrent?: (readStartedAt: number) => Promise<boolean>;
}): Promise<T | null> {
  try {
    const entry = await getSettingEntry(settingKey(input.kind, input.scope));
    if (!entry.found) return null;
    const value = entry.value as {
      savedAt?: unknown;
      writer?: unknown;
      generation?: unknown;
      startedAt?: unknown;
      data?: unknown;
    } | null;
    if (
      !value ||
      typeof value.savedAt !== "number" ||
      Date.now() - value.savedAt >=
        (input.ttlMs ?? DURABLE_GOOGLE_READ_TTL_MS) ||
      value.savedAt > Date.now() ||
      savedBeforeClear({ ...value, savedAt: value.savedAt })
    ) {
      return null;
    }
    if (input.isCurrent) {
      if (typeof value.startedAt !== "number") return null;
      if (!(await input.isCurrent(value.startedAt))) return null;
    }
    const parsed = input.schema.safeParse(value.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writeDurableGoogleRead(input: {
  kind: string;
  scope: readonly string[];
  data: unknown;
  startedAt?: number;
}): Promise<void> {
  try {
    const savedAt = Date.now();
    await putSetting(settingKey(input.kind, input.scope), {
      savedAt,
      writer: writerId,
      generation: clearGeneration,
      startedAt: input.startedAt ?? savedAt,
      data: input.data,
    });
  } catch {
    // The next cold read simply goes to Google again.
  }
}

/** Drops a persisted value so no instance serves it after the caller's own change. */
export async function deleteDurableGoogleRead(input: {
  kind: string;
  scope: readonly string[];
}): Promise<void> {
  try {
    await deleteSetting(settingKey(input.kind, input.scope));
  } catch {
    // An undeletable row ages out with its TTL.
  }
}
