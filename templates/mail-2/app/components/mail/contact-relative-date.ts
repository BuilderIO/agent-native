const DAY_MS = 24 * 60 * 60 * 1000;

export function formatContactRelativeDate(
  value: string,
  now = new Date(),
  locale = "en-US",
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "…";
  const difference = date.getTime() - now.getTime();
  const magnitude = Math.abs(difference);
  if (magnitude < 1000) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      0,
      "second",
    );
  }
  const units = [
    ["year", 365.25 * DAY_MS],
    ["month", 30.4375 * DAY_MS],
    ["week", 7 * DAY_MS],
    ["day", DAY_MS],
    ["hour", 60 * 60 * 1000],
    ["minute", 60 * 1000],
    ["second", 1000],
  ] as const;
  let unit: (typeof units)[number][0] = "second";
  let amount = 1;
  for (const [candidate, duration] of units) {
    const count = Math.floor(Math.round((magnitude / duration) * 10) / 10);
    if (count >= 1) {
      unit = candidate;
      amount = count;
      break;
    }
  }
  if (
    unit === "month" ||
    (unit === "week" &&
      amount === 4 &&
      difference > 0 &&
      magnitude / DAY_MS >=
        new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate())
  ) {
    const months = magnitude / (30.4375 * DAY_MS);
    unit = "month";
    amount = Math.max(
      1,
      months % 1 > 0.919 ? Math.round(months) : Math.floor(months),
    );
  }
  if (locale.toLowerCase().startsWith("en")) {
    const suffix = difference > 0 ? "from now" : "ago";
    return `${amount} ${unit}${amount === 1 ? "" : "s"} ${suffix}`;
  }
  return new Intl.RelativeTimeFormat(locale, { numeric: "always" }).format(
    difference > 0 ? amount : -amount,
    unit,
  );
}
