import { useLocale, useT } from "@agent-native/core/client/i18n";

import {
  hasThreadReminder,
  type InboxThreadItem,
} from "../../../shared/inbox-threads.js";
import { getThreadReminderOptions } from "../mail/thread-reminder-options";
import {
  saveMailSetting,
  useMailSettings,
} from "../settings/mail-settings-store";
import type { ReminderReplyRule } from "./reminder-lifecycle";
import {
  formatReminderDateLabel,
  parseReminderQuery,
  reminderSuggestionLabel,
} from "./reminder-query";
import { ReminderPicker, type ReminderPickerOption } from "./ReminderPicker";

async function waitForReminderWrites(writes: Array<void | Promise<void>>) {
  const results = await Promise.allSettled(writes);
  const failed = results.find((result) => result.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
}

export function MailCommandReminderRegion({
  target,
  onClose,
  onSet,
  readOnly = false,
  markDone = false,
}: {
  target: InboxThreadItem | InboxThreadItem[] | null;
  onClose: () => void;
  readOnly?: boolean;
  /** The H shortcut snoozes: the conversation leaves the list until it returns. */
  markDone?: boolean;
  onSet: (
    threadId: string,
    patch: {
      reminderAt: string | null;
      reminderReplyRule?: ReminderReplyRule;
      reminderMarkDone?: boolean;
      reminderMoveToInbox?: boolean;
    },
  ) => void | Promise<void>;
}) {
  const t = useT();
  const targets = target ? (Array.isArray(target) ? target : [target]) : [];
  const hasReminder = targets.some(hasThreadReminder);
  const removeMovesToInbox =
    markDone &&
    targets.some(
      (item) => hasThreadReminder(item) && !item.labels.includes("INBOX"),
    );
  const { locale } = useLocale();
  const {
    reminderDays,
    reminderTime,
    reminderWeekdaysOnly,
    reminderReplyRule,
    lastReminder,
  } = useMailSettings();
  const now = new Date();
  const defaults = {
    days: reminderDays,
    time: reminderTime,
    weekdaysOnly: reminderWeekdaysOnly,
  };
  const defaultTime = parseReminderQuery(
    "remind me",
    now,
    locale,
    t("mail.compose.remindSomedayDate"),
    defaults,
  );
  const options: ReminderPickerOption[] = getThreadReminderOptions(
    locale,
    now,
    {
      tomorrow: t("mail.compose.remindTomorrow"),
      // The next-week row uses the short next week label rather than a weekday name.
      nextWeek: t("mail.compose.remindNextWeekShort"),
      thisWeekend: t("mail.compose.remindThisWeekend"),
      nextWeekend: t("mail.compose.remindNextWeekend"),
      someday: t("mail.compose.remindSomeday"),
      somedayDate: t("mail.compose.remindSomedayDate"),
    },
  );
  if (defaultTime?.scheduledAt)
    options.unshift({
      id: "default-reminder",
      label: reminderSuggestionLabel(
        `${reminderDays} days`,
        defaultTime.scheduledAt,
        now,
        locale,
        reminderWeekdaysOnly,
      ),
      date: defaultTime.dateLabel,
      reminderAt: defaultTime.scheduledAt,
      preserveReminderTime: true,
    });
  const lastScheduledAt = lastReminder?.keepUntilRemoved
    ? new Date(4e12).toISOString()
    : lastReminder?.scheduledAt;
  if (lastScheduledAt && Date.parse(lastScheduledAt) > now.getTime())
    options.unshift({
      id: "last-used-reminder",
      label: t("settings.mcpConnect.lastUsed").toLocaleLowerCase(locale),
      date:
        lastReminder?.keepUntilRemoved || Date.parse(lastScheduledAt) === 5e12
          ? t("mail.compose.remindSomedayDate")
          : formatReminderDateLabel(new Date(lastScheduledAt), locale, now),
      reminderAt: lastReminder?.keepUntilRemoved ? null : lastScheduledAt,
      ...(lastReminder?.keepUntilRemoved ? { keepUntilRemoved: true } : {}),
      preserveReminderTime: true,
    });
  const later = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  later.setMinutes(0, 0, 0);
  const hiddenOptions: ReminderPickerOption[] = [
    {
      id: "forever",
      label: t("mail.compose.remindForever"),
      date: t("mail.compose.remindSomedayDate"),
      reminderAt: null,
      keepUntilRemoved: true,
    },
    {
      id: "few-hours",
      label: t("mail.compose.remindInFewHours"),
      date: formatReminderDateLabel(later, locale, now),
      reminderAt: later.toISOString(),
      preserveReminderTime: true,
    },
    {
      id: "later",
      label:
        later.toDateString() === now.toDateString()
          ? t("mail.compose.remindLaterToday")
          : t("mail.compose.remindLater"),
      date: formatReminderDateLabel(later, locale, now),
      reminderAt: later.toISOString(),
      preserveReminderTime: true,
    },
  ];
  return (
    <ReminderPicker
      readOnly={readOnly}
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      options={options}
      hiddenOptions={hiddenOptions}
      defaultReminderDays={reminderDays}
      defaultReminderTime={reminderTime}
      defaultReminderWeekdaysOnly={reminderWeekdaysOnly}
      initialReplyRule={reminderReplyRule}
      locale={locale}
      labels={{
        title: t("mail.compose.remindMe"),
        hint: t("mail.compose.sendLaterHint"),
        ifNoReply: t("mail.compose.remindIfNoReply"),
        regardless: t("mail.workspace.reminderLibrary.regardless"),
        noResults: t("mail.workspace.reminderLibrary.noResults"),
        actionFailed: t("mail.workspace.reminderLibrary.actionFailed"),
        somedayDate: t("mail.compose.remindSomedayDate"),
        ...(hasReminder
          ? {
              clear: t(
                removeMovesToInbox
                  ? "mail.thread.removeReminderMoveToInbox"
                  : "mail.thread.clearReminder",
              ),
            }
          : {}),
      }}
      onReplyRuleChange={(rule) => saveMailSetting("reminderReplyRule", rule)}
      onSelect={async (schedule, option) => {
        if (!targets.length) return;
        await waitForReminderWrites(
          targets.map((item) =>
            onSet(item.threadId, {
              reminderAt: schedule.keepUntilRemoved
                ? new Date(4e12).toISOString()
                : schedule.scheduledAt,
              reminderReplyRule: schedule.replyRule,
              reminderMarkDone: markDone,
            }),
          ),
        );
        saveMailSetting("lastReminder", {
          label:
            option.id === "last-used-reminder"
              ? (lastReminder?.label ?? option.label)
              : option.label,
          scheduledAt: schedule.scheduledAt,
          keepUntilRemoved: schedule.keepUntilRemoved,
          replyRule: schedule.replyRule,
        });
      }}
      onClear={
        hasReminder
          ? async () => {
              await waitForReminderWrites(
                targets.map((item) =>
                  onSet(item.threadId, {
                    reminderAt: null,
                    ...(removeMovesToInbox
                      ? { reminderMoveToInbox: true }
                      : {}),
                  }),
                ),
              );
            }
          : undefined
      }
    />
  );
}
