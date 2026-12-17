import { fail } from "@agent-native/core/action";

import { parseStrictTimestampMs } from "./zoned-wall-time.js";

function parseTimestampMs(value: string, field: string): number {
  const ms = parseStrictTimestampMs(value);
  if (!Number.isFinite(ms)) {
    fail(`${field} must be a valid date and time.`, {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  return ms;
}

const HAS_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/i;

function isOffsetLessDateTime(value: string): boolean {
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}T/.test(trimmed) && !HAS_OFFSET.test(trimmed);
}

export function assertValidEventTimeRange(
  startAt: string,
  endAt: string,
): void {
  const wallClock =
    isOffsetLessDateTime(startAt) && isOffsetLessDateTime(endAt);
  const startMs = parseTimestampMs(
    wallClock ? `${startAt.trim()}Z` : startAt,
    "Start time",
  );
  const endMs = parseTimestampMs(
    wallClock ? `${endAt.trim()}Z` : endAt,
    "End time",
  );
  if (endMs <= startMs) {
    fail("End time must be after start time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
}
