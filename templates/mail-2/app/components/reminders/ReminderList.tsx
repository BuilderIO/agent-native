import { IconClock, IconPencil, IconTrash } from "@tabler/icons-react";
import { useMemo } from "react";

import { Button } from "../ui/button";
import { isSomedayReminderAt } from "./reminder-sentinel";

export interface PendingReminderItem {
  id: string;
  threadId: string;
  sender: string;
  subject: string;
  scheduledAt: string | null;
  keepUntilRemoved: boolean;
}

export interface ReminderListLabels {
  title: string;
  empty: string;
  someday: string;
  open: string;
  changeTime: string;
  remove: string;
}

export interface ReminderListProps {
  reminders: readonly PendingReminderItem[];
  labels: ReminderListLabels;
  locale?: string;
  onOpenThread: (threadId: string) => void;
  onChangeTime: (reminder: PendingReminderItem) => void;
  onRemove: (reminderId: string) => void;
}

export function ReminderList({
  reminders,
  labels,
  locale = "en-US",
  onOpenThread,
  onChangeTime,
  onRemove,
}: ReminderListProps) {
  const sortedReminders = useMemo(
    () =>
      [...reminders].sort((left, right) => {
        const leftTime = left.keepUntilRemoved
          ? null
          : parseReminderTimestamp(left.scheduledAt);
        const rightTime = right.keepUntilRemoved
          ? null
          : parseReminderTimestamp(right.scheduledAt);
        if (leftTime === null && rightTime === null) return 0;
        if (leftTime === null) return 1;
        if (rightTime === null) return -1;
        return leftTime - rightTime;
      }),
    [reminders],
  );

  return (
    <section className="flex w-full max-w-5xl flex-col gap-4">
      <h1 className="m-0 text-xl font-semibold leading-7">{labels.title}</h1>
      {sortedReminders.length ? (
        <ul className="m-0 flex list-none flex-col rounded-lg border border-border p-0">
          {sortedReminders.map((reminder, index) => (
            <li
              className={`flex min-w-0 items-center gap-4 px-4 py-3 ${index ? "border-t border-border" : ""}`}
              key={reminder.id}
            >
              <IconClock
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
              <div className="min-w-0 flex-1">
                <Button
                  aria-label={`${labels.open}: ${reminder.subject}`}
                  className="h-auto min-w-0 max-w-full justify-start truncate p-0 text-left font-medium"
                  onClick={() => onOpenThread(reminder.threadId)}
                  type="button"
                  variant="ghost"
                >
                  {reminder.subject}
                </Button>
                <div className="truncate text-sm text-muted-foreground">
                  {reminder.sender}
                </div>
              </div>
              <time className="shrink-0 text-sm text-muted-foreground">
                {formatReminderTime(reminder, locale, labels.someday)}
              </time>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  aria-label={`${labels.changeTime}: ${reminder.subject}`}
                  onClick={() => onChangeTime(reminder)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconPencil aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  aria-label={`${labels.remove}: ${reminder.subject}`}
                  onClick={() => onRemove(reminder.id)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <IconTrash aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-lg border border-border px-4 py-7 text-center text-muted-foreground">
          {labels.empty}
        </p>
      )}
    </section>
  );
}

const MAX_REMINDER_FORMATTERS = 32;
const reminderTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getReminderTimeFormatter(locale: string): Intl.DateTimeFormat {
  const existing = reminderTimeFormatters.get(locale);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  if (reminderTimeFormatters.size >= MAX_REMINDER_FORMATTERS) {
    reminderTimeFormatters.clear();
  }
  reminderTimeFormatters.set(locale, formatter);
  return formatter;
}

function parseReminderTimestamp(value: string | null): number | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function formatReminderTime(
  reminder: PendingReminderItem,
  locale: string,
  somedayLabel: string,
) {
  if (reminder.keepUntilRemoved || isSomedayReminderAt(reminder.scheduledAt))
    return somedayLabel;
  const timestamp = parseReminderTimestamp(reminder.scheduledAt);
  if (timestamp === null) return somedayLabel;
  return getReminderTimeFormatter(locale).format(new Date(timestamp));
}
