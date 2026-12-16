export type ExpandedThreadMessageDateParts = {
  date: string;
  time: string;
  zone: string;
};

const GREGORIAN_CALENDAR = "gregory";
const SPACE_PATTERN = /[\u00a0\u202f]/g;
/** The zone name is parsed below as a `GMT±h:mm` offset, so it is read in one fixed locale. */
const OFFSET_NAME_LOCALE = "en-US";
const MAX_FORMATTER_CACHE_SIZE = 64;
const formatterCache = new Map<string, Intl.DateTimeFormat>();
let defaultTimeZoneCache: string | undefined;

function getDefaultTimeZone(): string {
  defaultTimeZoneCache ??= new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return defaultTimeZoneCache;
}

function getCachedFormatter(
  key: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const existing = formatterCache.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, options);
  if (formatterCache.size >= MAX_FORMATTER_CACHE_SIZE) {
    formatterCache.clear();
  }
  formatterCache.set(key, formatter);
  return formatter;
}

function normalizeSpaces(value: string): string {
  return value.replace(SPACE_PATTERN, " ");
}

export function formatExpandedThreadMessageDate(
  value: string,
  now: Date,
  locale: string,
  timeZone: string = getDefaultTimeZone(),
): ExpandedThreadMessageDateParts | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (Number.isNaN(now.getTime())) return null;
  if (!timeZone) return null;

  try {
    const dateFormatter = getCachedFormatter(
      `date\u0000${locale}\u0000${timeZone}`,
      locale,
      {
        calendar: GREGORIAN_CALENDAR,
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone,
      },
    );
    const dateParts = dateFormatter.formatToParts(date);
    const pick = (type: Intl.DateTimeFormatPartTypes) =>
      dateParts.find((part) => part.type === type)?.value ?? "";

    const dateText =
      locale === "en-US"
        ? `${pick("weekday")}, ${pick("month")} ${pick("day")} ${pick("year")}`
        : dateFormatter.format(date);

    const time = normalizeSpaces(
      getCachedFormatter(`time\u0000${locale}\u0000${timeZone}`, locale, {
        calendar: GREGORIAN_CALENDAR,
        hour: "numeric",
        minute: "2-digit",
        timeZone,
      }).format(date),
    );

    const zone = getCachedFormatter(
      `zone\u0000${timeZone}`,
      OFFSET_NAME_LOCALE,
      {
        hour: "numeric",
        timeZoneName: "short",
        timeZone,
      },
    )
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value;

    if (!zone || !zone.trim()) return null;

    const offset = /^GMT([+−-])(\d{1,2})(?::(\d{2}))?$/.exec(zone);
    const zoneText = offset
      ? `GMT${offset[1] === "-" ? "−" : offset[1]}${offset[2]?.padStart(2, "0")}:${offset[3] ?? "00"}`
      : zone;
    return { date: dateText, time, zone: zoneText };
  } catch {
    return null;
  }
}
