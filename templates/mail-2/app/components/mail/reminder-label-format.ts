const MAX_REMINDER_LABEL_FORMATTER_CACHE = 32;
const reminderLabelFormatters = new Map<string, Intl.DateTimeFormat>();

function getReminderLabelFormatter(
  locale: string,
  withinWeek: boolean,
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${withinWeek ? "1" : "0"}`;
  const existing = reminderLabelFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    ...(withinWeek ? {} : { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
  if (reminderLabelFormatters.size >= MAX_REMINDER_LABEL_FORMATTER_CACHE) {
    reminderLabelFormatters.clear();
  }
  reminderLabelFormatters.set(key, formatter);
  return formatter;
}

// Kept out of LocalCompose so the workspace controller can format a send time
// without pulling the composer into its static import graph.
export function formatReminderLabel(date: Date, locale: string): string {
  const withinWeek = date.getTime() - Date.now() < 6 * 24 * 60 * 60 * 1000;
  return getReminderLabelFormatter(locale, withinWeek).format(date);
}
