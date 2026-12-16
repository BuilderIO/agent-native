// exactFriendly / exactFriendlyOmitTime (orig:185599-185624): the clock time alone
// for today, weekday plus day inside a week, then month and day, then the year.
const ORDINALS = new Map([
  ["one", "st"],
  ["two", "nd"],
  ["few", "rd"],
  ["other", "th"],
]);
const ENGLISH_ORDINAL_RULES = new Intl.PluralRules("en", { type: "ordinal" });
const ENGLISH_LOCALE = /^en(?:[-_]|$)/i;
const MAX_REMINDER_FORMATTER_CACHE = 32;
const reminderFormatterCache = new Map<string, Intl.DateTimeFormat>();

function isEnglishLocale(locale: string): boolean {
  return ENGLISH_LOCALE.test(locale);
}

function reminderFormatterKey(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return [
    locale,
    options.weekday ?? "",
    options.month ?? "",
    options.day ?? "",
    options.year ? "y" : "",
    options.hour ? "h" : "",
  ].join("\u0000");
}

function getReminderFormatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = reminderFormatterKey(locale, options);
  const cached = reminderFormatterCache.get(key);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (reminderFormatterCache.size >= MAX_REMINDER_FORMATTER_CACHE) {
    reminderFormatterCache.clear();
  }
  reminderFormatterCache.set(key, formatter);
  return formatter;
}

function ordinalSuffix(day: number): string {
  return ORDINALS.get(ENGLISH_ORDINAL_RULES.select(day)) ?? "th";
}

function formatReminderParts(
  formatter: Intl.DateTimeFormat,
  date: Date,
  locale: string,
): string {
  return formatter
    .formatToParts(date)
    .map((part) =>
      part.type === "day" && isEnglishLocale(locale)
        ? `${part.value}${ordinalSuffix(Number(part.value))}`
        : part.value,
    )
    .join("");
}

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function formatReminderSetTime(
  date: Date,
  {
    locale,
    now = new Date(),
    defaultTime,
  }: { locale: string; now?: Date; defaultTime?: string },
): string {
  const day = startOfDay(date);
  if (day === startOfDay(now)) {
    return getReminderFormatter(locale, {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
  const [hours, minutes] = (defaultTime ?? "").split(":").map(Number);
  const omitTime = date.getHours() === hours && date.getMinutes() === minutes;
  const weekOut = new Date(now);
  weekOut.setDate(weekOut.getDate() + 7);
  const withinWeek = day < startOfDay(weekOut);
  const baseOptions: Intl.DateTimeFormatOptions = withinWeek
    ? { weekday: "long", month: "long", day: "numeric" }
    : date.getFullYear() === now.getFullYear()
      ? { month: "long", day: "numeric" }
      : { month: "long", day: "numeric", year: "numeric" };
  const options: Intl.DateTimeFormatOptions = omitTime
    ? baseOptions
    : { ...baseOptions, hour: "numeric", minute: "2-digit" };
  return formatReminderParts(
    getReminderFormatter(locale, options),
    date,
    locale,
  );
}
