import {
  FALLBACK_READER_LOCALE,
  formatLocaleNumber,
} from "@agent-native/toolkit/app/shared/reader-locale";

import {
  remainingCountToNextThreshold,
  type MailInboxProgress,
} from "../../../shared/mail-inbox-progress";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";

type Translator = (key: string, options?: Record<string, unknown>) => string;

function StatisticCard({
  label,
  value,
  unit,
  support,
  locale,
}: {
  label: string;
  value: number;
  unit: string;
  support: string;
  locale: string;
}) {
  return (
    <section
      className="rounded-lg border border-border/60 p-4"
      aria-label={label}
    >
      <h3 className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </h3>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums text-foreground">
          {formatLocaleNumber(value, locale)}
        </span>
        <span className="text-[12px] text-muted-foreground">{unit}</span>
      </p>
      <p className="mt-1 text-[12px] text-muted-foreground">{support}</p>
    </section>
  );
}

export function MailInboxProgressDialog({
  open,
  onOpenChange,
  progress,
  t,
  locale = FALLBACK_READER_LOCALE,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  progress: MailInboxProgress;
  t: Translator;
  /** The reader's locale for the counts. */
  locale?: string;
}) {
  const current = progress.inboxZeroStreakWeekCurrent;
  const longest = progress.inboxZeroStreakWeekMax;
  const days = progress.inboxZeroDaysAllTime;

  const remainingStreak = remainingCountToNextThreshold(
    "inboxZeroWeeklyStreak",
    current,
  );
  const currentSupport =
    current === 0
      ? t("mail.inbox.progressStartStreak")
      : remainingStreak === 1
        ? t("mail.inbox.progressNextLevelLast")
        : t("mail.inbox.progressNextLevel", {
            count: current + remainingStreak,
          });
  const longestSupport =
    longest === 0
      ? t("mail.inbox.progressStartStreak")
      : t("mail.inbox.progressLongest", {
          count: formatLocaleNumber(longest, locale),
          unit: t("mail.inbox.progressWeeks", { count: longest }),
        });
  // The Inbox Zero card shows the days to the next achievement rung, not the all-time total, so use
  // the ladder branch the cards use.
  const remainingInboxZeroDays = remainingCountToNextThreshold(
    "inboxZero",
    days,
  );
  const daysSupport =
    days === 0
      ? t("mail.inbox.progressInboxZeroStart")
      : t("mail.inbox.progressInboxZeroNext", {
          count: formatLocaleNumber(remainingInboxZeroDays, locale),
          unit: t("mail.inbox.progressDays", { count: remainingInboxZeroDays }),
        });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{t("mail.inbox.progressTitle")}</DialogTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <StatisticCard
            label={t("mail.inbox.progressCurrentStreak")}
            value={current}
            unit={t("mail.inbox.progressWeeks", { count: current })}
            support={currentSupport}
            locale={locale}
          />
          <StatisticCard
            label={t("mail.inbox.progressLongestStreak")}
            value={longest}
            unit={t("mail.inbox.progressWeeks", { count: longest })}
            support={longestSupport}
            locale={locale}
          />
          <StatisticCard
            label={t("mail.inbox.progressInboxZero")}
            value={days}
            unit={t("mail.inbox.progressDays", { count: days })}
            support={daysSupport}
            locale={locale}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
