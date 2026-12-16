import { useT } from "@agent-native/core/client/i18n";
import { IconFlame, IconGift } from "@tabler/icons-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  MAIL_INBOX_ZERO_CELEBRATION,
  inboxZeroCelebrationCopy,
} from "./inbox-zero-celebration";

/**
 * A small, bottom-left celebration control that appears while the inbox sits at Inbox Zero. It
 * shows the weekly streak copy, a hover tooltip and a flame icon (a gift during Inbox Zero Week).
 * Clicking it opens the Achievements dialog.
 */
export function MailInboxZeroCelebration({
  currentStreak,
  // The Inbox Zero Day branch is gated on the account's INBOX_ZERO_WEEK flag, not on the date.
  // There is no flag feed here, so the default is off.
  inboxZeroWeek = false,
  onOpen,
}: {
  currentStreak: number;
  inboxZeroWeek?: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const {
    text: defaultText,
    tooltip,
    iconLabel,
    isDay,
  } = inboxZeroCelebrationCopy({
    currentStreak,
    inboxZeroWeek,
  });
  const text = t(
    isDay
      ? "mail.inbox.celebrationDay"
      : currentStreak > 1
        ? "mail.inbox.celebrationRun"
        : "mail.inbox.celebrationHit",
    { count: currentStreak, defaultValue: defaultText },
  );
  const Icon = isDay ? IconGift : IconFlame;

  return (
    <div
      className="pointer-events-none absolute bottom-1 left-4 z-10"
      data-inbox-zero-celebration
    >
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={`${text} ${MAIL_INBOX_ZERO_CELEBRATION.purpose}`}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-sm px-1 py-0.5 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              onClick={onOpen}
            >
              <span>{text}</span>
              <Icon aria-label={iconLabel} size={14} stroke={1.75} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">
            <span className="inline-flex items-center gap-1">
              {isDay
                ? t("mail.inbox.celebrationWeekTooltip", {
                    defaultValue: tooltip,
                  })
                : tooltip}
              <span aria-hidden="true">🎉</span>
            </span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
