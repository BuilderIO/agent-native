// Inbox Zero progress: the weekly streak, the longest streak and the count of Inbox Zero days. This
// is account-scoped achievement state, stored as one record per account. The module is pure so the
// caller decides where the record is stored.

export type MailInboxProgress = {
  version: 1;
  /** Consecutive weeks ending this week with an Inbox Zero hit. */
  inboxZeroStreakWeekCurrent: number;
  /** The longest weekly streak ever recorded. */
  inboxZeroStreakWeekMax: number;
  /**
   * Total Inbox Zero days across all time.
   */
  inboxZeroDaysAllTime: number;
  /** Week-start identifier of the most recent hit, `YYYY-MM-DD`. */
  lastInboxZeroWeek: string | null;
  /** Local day identifier of the most recent hit, `YYYY-MM-DD`. */
  lastInboxZeroDay: string | null;
};

export const EMPTY_MAIL_INBOX_PROGRESS: MailInboxProgress = {
  version: 1,
  inboxZeroStreakWeekCurrent: 0,
  inboxZeroStreakWeekMax: 0,
  inboxZeroDaysAllTime: 0,
  lastInboxZeroWeek: null,
  lastInboxZeroDay: null,
};

export type MailInboxProgressStatistic = "inboxZeroWeeklyStreak" | "inboxZero";

// The same ladder the achievement thresholds use: inside the ladder the gap to
// the next rung is exact, past the last rung the gap is the repeating step.
const INBOX_ZERO_WEEKLY_STREAK_STEP = 13;
const INBOX_ZERO_WEEKLY_STREAK_LADDER = [
  1,
  4,
  8,
  12,
  16,
  INBOX_ZERO_WEEKLY_STREAK_STEP * 2,
  INBOX_ZERO_WEEKLY_STREAK_STEP * 3,
  INBOX_ZERO_WEEKLY_STREAK_STEP * 4,
] as const;
const INBOX_ZERO_STEP = 25;
const INBOX_ZERO_LADDER = [
  1,
  2,
  3,
  ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => n * 5),
] as const;

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function localDayIdentifier(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  const year = String(date.getFullYear()).padStart(4, "0");
  return `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Week starts on Monday, matching the go-to/date-group conventions in this app.
export function inboxZeroWeekStart(date: Date): Date {
  const start = new Date(date.getTime());
  const day = start.getDay();
  const offset = day === 0 ? 6 : day - 1;
  start.setDate(start.getDate() - offset);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function inboxZeroWeekIdentifier(date: Date): string {
  return localDayIdentifier(inboxZeroWeekStart(date));
}

export function inboxZeroPreviousWeekIdentifier(date: Date): string {
  const previous = inboxZeroWeekStart(date);
  previous.setDate(previous.getDate() - 7);
  return localDayIdentifier(previous);
}

export function inboxZeroDayIdentifier(date: Date): string {
  return localDayIdentifier(date);
}

// A hit only counts after the previous week has ended, so an inbox that is
// already empty does not inflate the streak on every render.
export function shouldIncrementInboxZeroStreak(
  progress: MailInboxProgress,
  now: Date,
): boolean {
  const currentWeek = inboxZeroWeekIdentifier(now);
  if (!currentWeek) return false;
  const last = progress.lastInboxZeroWeek;
  return !last || last < currentWeek;
}

// A hit in the week right after the last hit extends the streak; any later hit starts a new one at
// one. The longest streak is the running maximum and is raised on every hit. Raising it only when
// the current streak passes the previous best would leave a fresh account stuck at zero.
export function advanceMailInboxProgress(
  progress: MailInboxProgress,
  now: Date,
): MailInboxProgress {
  const previousWeek = inboxZeroPreviousWeekIdentifier(now);
  const continues = progress.lastInboxZeroWeek === previousWeek;
  const current = continues ? progress.inboxZeroStreakWeekCurrent + 1 : 1;
  return {
    version: 1,
    inboxZeroStreakWeekCurrent: current,
    inboxZeroStreakWeekMax: Math.max(progress.inboxZeroStreakWeekMax, current),
    inboxZeroDaysAllTime: progress.inboxZeroDaysAllTime + 1,
    lastInboxZeroWeek: inboxZeroWeekIdentifier(now),
    lastInboxZeroDay: inboxZeroDayIdentifier(now),
  };
}

// How many more hits reach the next achievement rung. `0` is never returned:
// a value sitting exactly on a rung returns the step to the following one.
export function remainingCountToNextThreshold(
  statistic: MailInboxProgressStatistic,
  count: number,
): number {
  const [ladder, step] =
    statistic === "inboxZeroWeeklyStreak"
      ? [INBOX_ZERO_WEEKLY_STREAK_LADDER, INBOX_ZERO_WEEKLY_STREAK_STEP]
      : [INBOX_ZERO_LADDER, INBOX_ZERO_STEP];
  const index = ladder.findIndex((threshold) => count < threshold);
  if (index !== -1) return ladder[index]! - count;
  const remainder = Math.ceil(count / step) * step - count;
  return remainder === 0 ? step : remainder;
}

// Reads a stored record, dropping anything that is not a non-negative integer.
export function normalizeMailInboxProgress(value: unknown): MailInboxProgress {
  if (!value || typeof value !== "object") return EMPTY_MAIL_INBOX_PROGRESS;
  const source = value as Record<string, unknown>;
  const count = (key: keyof MailInboxProgress): number => {
    const raw = source[key];
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 0
      ? Math.floor(raw)
      : 0;
  };
  const identifier = (key: keyof MailInboxProgress): string | null => {
    const raw = source[key];
    return typeof raw === "string" && raw.length > 0 ? raw : null;
  };
  return {
    version: 1,
    inboxZeroStreakWeekCurrent: count("inboxZeroStreakWeekCurrent"),
    inboxZeroStreakWeekMax: count("inboxZeroStreakWeekMax"),
    inboxZeroDaysAllTime: count("inboxZeroDaysAllTime"),
    lastInboxZeroWeek: identifier("lastInboxZeroWeek"),
    lastInboxZeroDay: identifier("lastInboxZeroDay"),
  };
}
