export interface ThreadReminderOption {
  id: "tomorrow" | "next-week" | "this-weekend" | "someday" | "never";
  label: string;
  date: string;
  reminderAt: string | null;
}

export interface ThreadReminderLabels {
  tomorrow: string;
  nextWeek: string;
  thisWeekend: string;
  nextWeekend: string | undefined;
  someday: string;
  somedayDate: string;
  never?: string;
}

function atEight(date: Date) {
  const result = new Date(date);
  result.setHours(8, 0, 0, 0);
  return result;
}

const MAX_REMINDER_FORMATTER_CACHE_SIZE = 64;
const reminderFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getReminderFormatter(
  key: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const existing = reminderFormatterCache.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (reminderFormatterCache.size >= MAX_REMINDER_FORMATTER_CACHE_SIZE) {
    reminderFormatterCache.clear();
  }
  reminderFormatterCache.set(key, formatter);
  return formatter;
}

function reminderDateLabel(date: Date, locale: string) {
  const value = atEight(date);
  const formatter = getReminderFormatter(`datetime\u0000${locale}`, locale, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return formatter.format(value).toLocaleUpperCase(locale);
}

export function getThreadReminderOptions(
  locale: string,
  now: Date,
  labels: ThreadReminderLabels,
): ThreadReminderOption[] {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const nextMonday = new Date(now);
  nextMonday.setDate(
    nextMonday.getDate() + ((8 - nextMonday.getDay()) % 7 || 7),
  );

  const saturday = new Date(now);
  saturday.setDate(saturday.getDate() + ((6 - saturday.getDay() + 7) % 7 || 7));

  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const weekendLabel = isWeekend ? labels.nextWeekend : labels.thisWeekend;
  if (!weekendLabel) {
    throw new TypeError(
      "A next-weekend reminder label is required on weekends",
    );
  }

  const timedOption = (
    id: ThreadReminderOption["id"],
    label: string,
    date: Date,
  ): ThreadReminderOption => {
    const scheduledAt = atEight(date);
    return {
      id,
      label,
      date: reminderDateLabel(scheduledAt, locale),
      reminderAt: scheduledAt.toISOString(),
    };
  };

  return [
    timedOption("tomorrow", labels.tomorrow, tomorrow),
    timedOption("next-week", labels.nextWeek, nextMonday),
    timedOption("this-weekend", weekendLabel, saturday),
    {
      id: "someday",
      label: labels.someday,
      date: labels.somedayDate,
      reminderAt: null,
    },
    ...(labels.never
      ? [
          {
            id: "never" as const,
            label: labels.never,
            date: labels.somedayDate,
            reminderAt: new Date(5e12).toISOString(),
          },
        ]
      : []),
  ];
}
