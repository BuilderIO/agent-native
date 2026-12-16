export const MAIL_INBOX_ZERO_CELEBRATION = {
  hit: "Your inbox is clear!",
  day: "Today’s inbox is clear!",
  tooltip: "Achievements",
  tooltipWeek: "See the rewards for Inbox Zero Week",
  iconLabel: "Inbox Zero",
  iconLabelDay: "Inbox Zero Day",
  // Accessible purpose appended after the visible sentence so the control keeps
  // its achievements meaning without replacing the label a user can see.
  purpose: "Inbox Zero achievements",
} as const;

export type MailInboxZeroCelebration = {
  text: string;
  tooltip: string;
  iconLabel: string;
  isDay: boolean;
};

/**
 * Date-window helper kept only for the legacy window spec. Production no longer calls it: there is
 * no account flag feed, so production keeps the flag-off default (never Day copy) instead of
 * deriving Day from the date.
 */
export function isMailInboxZeroWeek(
  now: Date,
  { isDemoAccount = false }: { isDemoAccount?: boolean } = {},
): boolean {
  if (isDemoAccount) return false;
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const mmdd = `${month}-${day}`;
  return mmdd >= "10-06" && mmdd <= "10-08";
}

export function inboxZeroCelebrationCopy({
  currentStreak,
  inboxZeroWeek,
}: {
  currentStreak: number;
  inboxZeroWeek: boolean;
}): MailInboxZeroCelebration {
  const isDay = inboxZeroWeek;
  return {
    text: isDay
      ? MAIL_INBOX_ZERO_CELEBRATION.day
      : currentStreak > 1
        ? `Inbox clear for ${currentStreak} weeks running!`
        : MAIL_INBOX_ZERO_CELEBRATION.hit,
    tooltip: isDay
      ? MAIL_INBOX_ZERO_CELEBRATION.tooltipWeek
      : MAIL_INBOX_ZERO_CELEBRATION.tooltip,
    iconLabel: isDay
      ? MAIL_INBOX_ZERO_CELEBRATION.iconLabelDay
      : MAIL_INBOX_ZERO_CELEBRATION.iconLabel,
    isDay,
  };
}
