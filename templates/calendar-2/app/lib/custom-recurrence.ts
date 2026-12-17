export type RecurrenceFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

const frequencies: RecurrenceFrequency[] = [
  "DAILY",
  "WEEKLY",
  "MONTHLY",
  "YEARLY",
];
const weekdays = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
export function toggleRecurrenceWeekday(
  selected: string[],
  day: string,
): string[] {
  if (!weekdays.includes(day)) throw new Error("Invalid weekday");
  if (!selected.includes(day)) return [...selected, day];
  return selected.length > 1
    ? selected.filter((item) => item !== day)
    : selected;
}

export type CustomRecurrence = {
  frequency: RecurrenceFrequency;
  interval: number;
  byDay?: string | undefined;
  byMonthDay?: string | undefined;
  until?: string | undefined;
  count?: number | undefined;
};

export function parseCustomRecurrence(
  lines: string[],
): CustomRecurrence | null {
  const line = lines.find((item) => /^RRULE:/i.test(item));
  if (!line) return null;
  const body = line.slice(line.indexOf(":") + 1).replace(/;+$/, "");
  const fields = new Map<string, string>();
  for (const part of body.split(";")) {
    const match = /^([A-Z]+)=([^;=]+)$/i.exec(part);
    const name = match?.[1];
    const value = match?.[2];
    if (
      name === undefined ||
      value === undefined ||
      fields.has(name.toUpperCase())
    )
      throw new Error("Invalid recurrence rule");
    fields.set(name.toUpperCase(), value);
  }
  const frequency = fields.get("FREQ")?.toUpperCase() as RecurrenceFrequency;
  if (!frequencies.includes(frequency))
    throw new Error("Unsupported recurrence frequency");
  const integer = (key: string, max: number) => {
    const value = fields.get(key);
    if (value === undefined) return undefined;
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max)
      throw new Error(`Invalid ${key}`);
    return Number(value);
  };
  const byDay = fields.get("BYDAY");
  const byMonthDay = fields.get("BYMONTHDAY");
  const maxOrdinal = frequency === "YEARLY" ? 53 : 5;
  if (
    byDay &&
    !byDay.split(",").every((day) => {
      const match = /^([+-]?\d+)?(?:MO|TU|WE|TH|FR|SA|SU)$/i.exec(day);
      if (!match) return false;
      if (match[1] === undefined) return true;
      const ordinal = Number(match[1]);
      return (
        Number.isInteger(ordinal) &&
        ordinal !== 0 &&
        Math.abs(ordinal) <= maxOrdinal
      );
    })
  )
    throw new Error("Invalid BYDAY");
  if (
    byMonthDay &&
    !byMonthDay
      .split(",")
      .every(
        (day) =>
          /^-?\d+$/.test(day) &&
          Number(day) !== 0 &&
          Math.abs(Number(day)) <= 31,
      )
  )
    throw new Error("Invalid BYMONTHDAY");
  const until = fields.get("UNTIL");
  if (until && !/^\d{8}(?:[Tt]\d{6}[Zz]?)?$/.test(until))
    throw new Error("Invalid UNTIL");
  const count = integer("COUNT", 365000);
  if (until && count !== undefined)
    throw new Error("Conflicting recurrence endings");
  return {
    frequency,
    interval: integer("INTERVAL", 10000) ?? 1,
    byDay,
    byMonthDay,
    until,
    count,
  };
}

export function updateCustomRecurrence(
  lines: string[],
  changes: Partial<CustomRecurrence>,
): string[] {
  const index = lines.findIndex((item) => /^RRULE:/i.test(item));
  const line = lines[index];
  if (line === undefined) throw new Error("Missing recurrence rule");
  parseCustomRecurrence(lines);
  const names: Record<keyof CustomRecurrence, string> = {
    frequency: "FREQ",
    interval: "INTERVAL",
    byDay: "BYDAY",
    byMonthDay: "BYMONTHDAY",
    until: "UNTIL",
    count: "COUNT",
  };
  const parts = line
    .slice(line.indexOf(":") + 1)
    .replace(/;+$/, "")
    .split(";");
  for (const key of Object.keys(changes) as (keyof CustomRecurrence)[]) {
    const name = names[key];
    const position = parts.findIndex(
      (part) => part.slice(0, part.indexOf("=")).toUpperCase() === name,
    );
    const value = changes[key];
    if (position >= 0) parts.splice(position, 1);
    if (value !== undefined)
      parts.splice(
        position < 0 ? parts.length : position,
        0,
        `${name}=${value}`,
      );
  }
  const result = [...lines];
  result[index] = `${line.slice(0, line.indexOf(":") + 1)}${parts.join(";")}`;
  parseCustomRecurrence(result);
  return result;
}

function startDayParts(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  const day = value.getUTCDate();
  const month = value.getUTCMonth() + 1;
  const length = new Date(
    Date.UTC(value.getUTCFullYear(), month, 0),
  ).getUTCDate();
  return {
    weekday:
      ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][value.getUTCDay()] ?? "SU",
    day,
    month,
    week: Math.ceil(day / 7),
    lastDay: day === length,
    lastWeek: day + 7 > length,
  };
}

export function moveRecurrenceStartDay(
  lines: string[],
  previousDate: string,
  nextDate: string,
): string[] {
  const previous = startDayParts(previousDate);
  const next = startDayParts(nextDate);
  return lines.map((line) => {
    if (!/^RRULE:/i.test(line)) return line;
    const parts = line.slice(6).split(";");
    const frequency = parts
      .find((part) => /^FREQ=/i.test(part))
      ?.slice(5)
      .toUpperCase();
    const moved = parts.map((part) => {
      const [name = "", value = ""] = part.toUpperCase().split("=");
      if (name === "BYDAY") {
        const match = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(value);
        if (!match || match[2] !== previous.weekday) return part;
        if (match[1] === undefined) return `BYDAY=${next.weekday}`;
        const ordinal = Number(match[1]);
        if (ordinal === -1 && previous.lastWeek)
          return `BYDAY=${next.lastWeek ? -1 : next.week}${next.weekday}`;
        return ordinal === previous.week
          ? `BYDAY=${next.week}${next.weekday}`
          : part;
      }
      if (name === "BYMONTHDAY" && frequency !== "WEEKLY") {
        if (value === "-1" && previous.lastDay)
          return `BYMONTHDAY=${next.lastDay ? -1 : next.day}`;
        return value === String(previous.day) ? `BYMONTHDAY=${next.day}` : part;
      }
      if (name === "BYMONTH" && frequency === "YEARLY")
        return value === String(previous.month)
          ? `BYMONTH=${next.month}`
          : part;
      return part;
    });
    return `RRULE:${moved.join(";")}`;
  });
}
