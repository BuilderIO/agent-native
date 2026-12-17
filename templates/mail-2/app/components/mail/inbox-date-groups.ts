import type { InboxThreadItem } from "../../../shared/inbox-threads";

type Group = {
  key: string;
  label: string;
  firstIndex: number;
  count: number;
  day: boolean;
};

type DateGroupLabels = {
  today: string;
  yesterday: string;
  lastSevenDays: string;
  earlierThisMonth: string;
  earlierIn: (month: string) => string;
};

const englishLabels: DateGroupLabels = {
  today: "Today",
  yesterday: "Yesterday",
  lastSevenDays: "Last 7 days",
  earlierThisMonth: "Earlier this month",
  earlierIn: (month) => `Earlier in ${month}`,
};

export type ZoneDateParts = {
  year: number;
  month: number;
  day: number;
};

const zonePartFormatters = new Map<string, Intl.DateTimeFormat>();

function zonePartFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = zonePartFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hourCycle: "h23",
    });
    zonePartFormatters.set(timeZone, formatter);
  }
  return formatter;
}

export function zoneDateParts(date: Date, timeZone?: string): ZoneDateParts {
  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };
  }
  const parts = zonePartFormatter(timeZone).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

export function inboxDateGroups(
  items: readonly Pick<InboxThreadItem, "date">[],
  formatDate: (date: Date, options: Intl.DateTimeFormatOptions) => string,
  now = new Date(),
  locale = "en-US",
  labels: DateGroupLabels = englishLabels,
  timeZone?: string,
  groupEarlierWeek = false,
): Map<number, string> {
  const dayNumber = ({ year, month, day }: ZoneDateParts) =>
    Date.UTC(year, month - 1, day) / 86_400_000;
  // The default zone follows this device. Read local calendar fields directly
  // so grouping a large inbox does not format every timestamp through Intl.
  const rowTimeZone =
    timeZone && timeZone === Intl.DateTimeFormat().resolvedOptions().timeZone
      ? undefined
      : timeZone;
  const nowParts = zoneDateParts(now, timeZone);
  const today = dayNumber(nowParts);
  const cutoff = new Date(
    Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day - 7),
  );
  const sixDaysAgo = new Date(
    Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day - 6),
  );
  const groups: Group[] = [];
  const ordinalRules = /^en(?:-|$)/i.test(locale)
    ? new Intl.PluralRules("en", { type: "ordinal" })
    : null;

  items.forEach((item, index) => {
    const date = new Date(item.date);
    if (!Number.isFinite(date.getTime())) return;
    const itemParts = zoneDateParts(date, rowTimeZone);
    const itemDay = dayNumber(itemParts);
    const age = today - itemDay;
    const day = age >= 0 && age < 7;
    const key =
      age < 0
        ? "future"
        : day
          ? `day:${itemDay}`
          : `month:${itemParts.year}-${itemParts.month - 1}`;
    const previous = groups[groups.length - 1];
    if (previous?.key === key) {
      previous.count++;
      return;
    }
    let label: string;
    if (day) {
      label =
        age === 0
          ? labels.today
          : age === 1
            ? labels.yesterday
            : formatDate(date, {
                month: "long",
                day: "numeric",
                ...(itemParts.year === nowParts.year
                  ? {}
                  : { year: "numeric" }),
              });
      if (age > 1 && ordinalRules) {
        const dayOfMonth = itemParts.day;
        const ordinal = ordinalRules.select(dayOfMonth);
        const suffix =
          ordinal === "one"
            ? "st"
            : ordinal === "two"
              ? "nd"
              : ordinal === "few"
                ? "rd"
                : "th";
        label = label.replace(
          new RegExp(`\\b${dayOfMonth}\\b`),
          `${dayOfMonth}${suffix}`,
        );
      }
    } else {
      const month =
        itemParts.year === nowParts.year && itemParts.month === nowParts.month
          ? "this month"
          : formatDate(date, {
              month: "long",
              ...(itemParts.year === nowParts.year ? {} : { year: "numeric" }),
            });
      const isCutoffMonth =
        itemParts.year === cutoff.getUTCFullYear() &&
        itemParts.month - 1 === cutoff.getUTCMonth();
      label =
        isCutoffMonth && month === "this month"
          ? labels.earlierThisMonth
          : isCutoffMonth &&
              cutoff.getUTCFullYear() === sixDaysAgo.getUTCFullYear() &&
              cutoff.getUTCMonth() === sixDaysAgo.getUTCMonth()
            ? labels.earlierIn(month)
            : month;
    }
    groups.push({ key, label, firstIndex: index, count: 1, day });
  });

  let mergeFrom = -1;
  let previousDay = -1;
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i]!;
    if (group.key === "future") continue;
    if (!group.day) break;
    if (group.key === `day:${today}`) continue;
    if (mergeFrom < 0 && groupEarlierWeek && group.key !== `day:${today - 1}`)
      mergeFrom = i;
    if (mergeFrom < 0 && previousDay >= 0 && groups[previousDay]!.count <= 2)
      mergeFrom = previousDay;
    previousDay = i;
  }
  const result = new Map<number, string>();
  groups.forEach((group, index) => {
    // thread group always starts flush at the top of the list.
    if (index === 0 || group.key === "future") return;
    if (mergeFrom >= 0 && index >= mergeFrom && group.day) {
      if (index === mergeFrom)
        result.set(group.firstIndex, labels.lastSevenDays);
    } else result.set(group.firstIndex, group.label);
  });
  return result;
}

export function inboxPriorityGroups(
  items: readonly InboxThreadItem[],
  labels: { high: string; medium: string; low: string; noise: string } = {
    high: "High",
    medium: "Medium",
    low: "Low",
    noise: "Noise",
  },
): Map<number, string> {
  const result = new Map<number, string>();
  let previous: string | undefined;
  items.forEach((item, index) => {
    const priority = item.priority;
    if (!priority) return;
    if (priority !== previous) result.set(index, labels[priority]);
    previous = priority;
  });
  return result;
}
