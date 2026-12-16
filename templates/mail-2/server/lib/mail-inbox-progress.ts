import { getRequestTimezone } from "@agent-native/core/server/request-context";
import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import { zonedWallClockParts } from "../../shared/local-calendar-recurrence.js";
import { mailInboxProgressSettingsKey } from "../../shared/mail-inbox-progress-settings.js";
import {
  EMPTY_MAIL_INBOX_PROGRESS,
  advanceMailInboxProgress,
  normalizeMailInboxProgress,
  shouldIncrementInboxZeroStreak,
  type MailInboxProgress,
} from "../../shared/mail-inbox-progress.js";

// Server-side durable record for the account's Inbox Zero progress. The write
// runs inside an atomic mutation so two overlapping hits (the inbox clearing in
// a tab and an agent record) cannot lose one another's update, and the weekly
// gate makes a repeat record within the same week a no-op.
export async function readMailInboxProgress(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailInboxProgress> {
  const stored = await getUserSetting(
    ownerEmail,
    mailInboxProgressSettingsKey(accountEmail),
  );
  return stored === null
    ? EMPTY_MAIL_INBOX_PROGRESS
    : normalizeMailInboxProgress(stored);
}

function requesterCalendarDate(now: Date): Date {
  const timeZone = getRequestTimezone();
  if (!timeZone) return now;
  try {
    const { year, month, day } = zonedWallClockParts(now, timeZone);
    return new Date(year, month - 1, day, 12);
  } catch (error) {
    if (error instanceof RangeError) return now;
    throw error;
  }
}

export async function recordMailInboxZeroHit(
  ownerEmail: string,
  accountEmail: string,
  now: Date = new Date(),
): Promise<MailInboxProgress> {
  const today = requesterCalendarDate(now);
  const updated = await mutateUserSetting(
    ownerEmail,
    mailInboxProgressSettingsKey(accountEmail),
    (current) => {
      const base =
        current === null
          ? EMPTY_MAIL_INBOX_PROGRESS
          : normalizeMailInboxProgress(current);
      if (!shouldIncrementInboxZeroStreak(base, today)) return base;
      return advanceMailInboxProgress(base, today);
    },
  );
  return normalizeMailInboxProgress(updated);
}
