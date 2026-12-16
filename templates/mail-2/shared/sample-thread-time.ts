export const SAMPLE_THREAD_ID_PATTERN = /^sample-(important|other)-(\d{3})$/;

/**
 * The span the sample inbox reaches back over: one week.
 */
export const SAMPLE_THREAD_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Number of slots the demo window is divided into. The two important threads and eight other
 * threads fill the first ten so no two sample threads share a slot.
 */
export const SAMPLE_THREAD_STEP_COUNT = 11;

const SAMPLE_THREAD_STEP_MS =
  SAMPLE_THREAD_WINDOW_MS / SAMPLE_THREAD_STEP_COUNT;

/**
 * Stable 0-based slot for a sample thread. Important threads come first, then
 * the other threads, so the newest row is the first important thread and each
 * later row is older. Unknown ids fall back to slot 0 (now) rather than a
 * random date.
 */
export function sampleThreadStep(threadId: string): number {
  const match = SAMPLE_THREAD_ID_PATTERN.exec(threadId);
  if (!match) return 0;
  const [, split, ordinal] = match;
  const index = Number(ordinal) - 1;
  if (!Number.isFinite(index) || index < 0) return 0;
  return split === "important" ? index : 2 + index;
}

/**
 * How far back a sample thread sits, in milliseconds from `now`.
 *
 * One step is about 15.3h, which is less than a day, so the second important
 * thread could land on the same calendar day as the first depending on the
 * hour the app is opened. The inbox groups rows by calendar day, so the second
 * important thread is placed back one *local calendar day* to guarantee the
 * sample inbox always spans two dates at any hour. Local calendar arithmetic
 * (not a fixed 24h subtraction) keeps that true on the 25-hour autumn DST day,
 * where subtracting 24h from the last hour of the day still lands on the same
 * date. It stays inside the seven-day window, and every other thread keeps its
 * exact step.
 */
export function sampleThreadOffsetMs(
  threadId: string,
  now: number = Date.now(),
): number {
  const step = sampleThreadStep(threadId);
  if (step === 1) return previousCalendarDayOffsetMs(now);
  return SAMPLE_THREAD_STEP_MS * step;
}

/**
 * Milliseconds back from `now` to the same wall-clock time on the previous
 * local calendar day. `setDate` does the arithmetic in the local calendar, so
 * a 23-hour or 25-hour DST day still yields a different `toDateString`.
 */
function previousCalendarDayOffsetMs(now: number): number {
  const previous = new Date(now);
  previous.setDate(previous.getDate() - 1);
  return now - previous.getTime();
}

/** The sample thread's timestamp, anchored to `now` (defaults to the clock). */
export function sampleThreadDate(
  threadId: string,
  now: number = Date.now(),
): Date {
  return new Date(now - sampleThreadOffsetMs(threadId, now));
}

/**
 * A message inside a sample thread, a minute apart per position so the thread view keeps a stable
 * send order. `messageIndex` is 0-based; the thread's own date is message 0.
 */
export function sampleMessageDate(
  threadId: string,
  messageIndex: number,
  now: number = Date.now(),
): Date {
  return new Date(
    sampleThreadDate(threadId, now).getTime() +
      normalizeMessageIndex(messageIndex) * 60_000,
  );
}

/**
 * A message date when the thread's own date is already known (for example the
 * inbox row a thread was opened from). This keeps an opened sample thread on
 * the same anchor as its list row instead of re-reading the clock.
 */
export function sampleMessageDateFromThreadDate(
  threadDate: string | number | Date | null | undefined,
  messageIndex: number,
): Date {
  const base = resolveSampleThreadAnchor(threadDate) ?? Date.now();
  return new Date(base + normalizeMessageIndex(messageIndex) * 60_000);
}

/**
 * Parse a caller-supplied thread anchor (an inbox row's `date`) into a finite
 * epoch value, or `undefined` when it is missing/unparseable. Callers use this
 * to pin a detail read to the row the user opened instead of the clock.
 */
export function resolveSampleThreadAnchor(
  threadDate: string | number | Date | null | undefined,
): number | undefined {
  if (threadDate === null || threadDate === undefined) return undefined;
  const parsed =
    threadDate instanceof Date
      ? threadDate.getTime()
      : new Date(threadDate).getTime();
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeMessageIndex(messageIndex: number): number {
  return Number.isFinite(messageIndex) ? Math.max(0, messageIndex) : 0;
}
