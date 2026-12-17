// Constructing an Intl formatter costs far more than formatting with one, and
// these are called per search result row and per pointer move, so formatters
// are shared by locale and options. The key keeps option order as written, so
// call sites must pass options in a stable order.
const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();
const numberFormats = new Map<string, Intl.NumberFormat>();
const relativeTimeFormats = new Map<string, Intl.RelativeTimeFormat>();

export function cachedDateTimeFormat(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = dateTimeFormats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateTimeFormats.set(key, formatter);
  }
  return formatter;
}

export function cachedNumberFormat(
  locale: string | undefined,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale ?? ""}|${options ? JSON.stringify(options) : ""}`;
  let formatter = numberFormats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, formatter);
  }
  return formatter;
}

const validTimeZones = new Map<string, boolean>();

export function resolveValidTimeZone(
  timeZone: string | null | undefined,
  fallback = "UTC",
): string {
  const candidate = timeZone?.trim();
  if (!candidate) return fallback;
  const cached = validTimeZones.get(candidate);
  if (cached !== undefined) return cached ? candidate : fallback;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    validTimeZones.set(candidate, true);
    return candidate;
  } catch (error) {
    if (error instanceof RangeError) {
      validTimeZones.set(candidate, false);
      return fallback;
    }
    throw error;
  }
}

export function cachedRelativeTimeFormat(
  locale: string | undefined,
  options: Intl.RelativeTimeFormatOptions,
): Intl.RelativeTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = relativeTimeFormats.get(key);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, options);
    relativeTimeFormats.set(key, formatter);
  }
  return formatter;
}
