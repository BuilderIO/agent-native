export type WallMinutes = number;

const DAY = 1440;
const QUARTER = 15;
const MINUTE_MS = 60000;

export function wallMinutesFromInput(value: string): WallMinutes | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [y = 0, mo = 1, d = 1, h = 0, mi = 0] = m.slice(1).map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) / MINUTE_MS;
}

export function inputFromWallMinutes(minutes: WallMinutes): string {
  return new Date(minutes * MINUTE_MS).toISOString().slice(0, 16);
}

export function startOfWallDay(minutes: WallMinutes): WallMinutes {
  return Math.floor(minutes / DAY) * DAY;
}

export function tickSlots(from: WallMinutes, until: WallMinutes): WallMinutes[] {
  const slots: WallMinutes[] = [];
  for (let at = from; at < until; at += QUARTER) slots.push(at);
  return slots;
}

export function startTimeSlots(value: WallMinutes): WallMinutes[] {
  const day = startOfWallDay(value);
  return tickSlots(day, day + DAY);
}

export function endTimeSlots(
  value: WallMinutes,
  start?: WallMinutes | null,
): WallMinutes[] {
  if (start == null) {
    const first = Math.floor(value / QUARTER) * QUARTER + QUARTER;
    return tickSlots(first, Math.ceil(value / QUARTER) * QUARTER + DAY + 1);
  }
  const from = value - start > DAY ? startOfWallDay(value) : start;
  return tickSlots(from + QUARTER, from + DAY + 1);
}

function stepOf(duration: number): number {
  return Number.isInteger(duration) && duration > 0 ? duration : QUARTER;
}

export function availabilityTimeSlots(
  value: WallMinutes,
  duration: number,
  start?: WallMinutes | null,
): WallMinutes[] {
  const step = stepOf(duration);
  const day = startOfWallDay(value);
  const first = start == null ? day + ((value - day) % step) : start + step;
  const slots: WallMinutes[] = [];
  for (let at = first; at < day + DAY; at += step) slots.push(at);
  return slots;
}

export function expirationTimeSlots(
  value: WallMinutes,
  duration: number,
): WallMinutes[] {
  const step = stepOf(duration);
  const day = startOfWallDay(value);
  const slots = new Set<WallMinutes>([value, day + DAY - 1]);
  for (let at = day; at < day + DAY; at += step) slots.add(at);
  return [...slots].sort((a, b) => a - b);
}

export interface DurationGuess {
  seconds: number;
  confidence: number;
  guessedUnit?: { unit: "hours" | "minutes"; value: number };
}

const HOUR_WORD = /^h(o(u(rs?)?)?|r)?$/;
const MINUTE_WORD = /^m(i(n(u(t(es?)?)?|s)?)?)?$/;
const AMOUNT = /^(\d+\.?\d*|\.\d+)([a-z]*)/;

function readAmounts(text: string): { value: number; word: string }[] | null {
  const parts: { value: number; word: string }[] = [];
  for (let rest = text; rest; ) {
    const m = AMOUNT.exec(rest);
    if (!m) return null;
    parts.push({ value: parseFloat(m[1] ?? ""), word: m[2] ?? "" });
    rest = rest.slice(m[0].length);
  }
  return parts;
}

export function parseDurationInput(raw: string): DurationGuess[] {
  const colon = raw.includes(":");
  const text = raw
    .toLowerCase()
    .replace(":", "h")
    .replace(/,/g, ".")
    .replace(/[^a-z0-9.]/g, "");
  const parts = readAmounts(text) ?? [];
  const certainty = colon ? 0.25 : 1;
  const a = parts[0] ?? { value: 0, word: "" };
  const b = parts[1] ?? { value: 0, word: "" };

  const exact = (hours: number, minutes: number) => {
    const seconds = Math.round(hours * 3600 + minutes * 60);
    return seconds > 0 ? [{ seconds, confidence: certainty }] : [];
  };
  const withMinutesGuessed = (hours: number, minutes: number) => {
    const seconds = Math.round(hours * 3600 + minutes * 60);
    return seconds > 0
      ? [
          {
            confidence: certainty,
            seconds,
            guessedUnit: { unit: "minutes" as const, value: minutes },
          },
        ]
      : [];
  };

  if (parts.length === 1) {
    if (HOUR_WORD.test(a.word)) return exact(a.value, 0);
    if (MINUTE_WORD.test(a.word)) return exact(0, a.value);
  } else if (parts.length === 2) {
    const hourFirst = HOUR_WORD.test(a.word);
    if (hourFirst && MINUTE_WORD.test(b.word)) return exact(a.value, b.value);
    if (hourFirst && b.word === "") {
      return withMinutesGuessed(a.value, b.value);
    }
    if (HOUR_WORD.test(b.word) && !MINUTE_WORD.test(a.word)) {
      return withMinutesGuessed(b.value, a.value);
    }
  }
  if (HOUR_WORD.test(a.word) || MINUTE_WORD.test(a.word)) {
    return [];
  }

  const bare = parseFloat(text);
  if (!(bare > 0)) return [];
  return [
    {
      confidence: 0.25,
      seconds: bare * 3600,
      guessedUnit: { unit: "hours", value: bare },
    },
    {
      confidence: 0.25,
      seconds: bare * 60,
      guessedUnit: { unit: "minutes", value: bare },
    },
  ];
}

export interface TimeSuggestionOptions {
  reference: WallMinutes;
  durationRelativeTo?: WallMinutes | null;
  format24Hour?: boolean;
  preferSameDayEnd?: boolean;
}

const NAMED_TIMES: Record<string, number> = {
  morning: 6 * 60,
  noon: 12 * 60,
  midday: 12 * 60,
  afternoon: 15 * 60,
  "this evening": 20 * 60,
  night: 20 * 60,
  tonight: 22 * 60,
};
const LATE_EVENING = 20 * 60;
const LAST_ROLL_HOUR = 7;

interface ClockReading {
  hour: number;
  minutes: number;
  tens?: boolean;
}

function asciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (ch) => {
    const at = ch.codePointAt(0) ?? 0;
    let start = at;
    while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start--;
    return String((at - start) % 10);
  });
}

function clockReadings(text: string): ClockReading[] {
  const keys = text.replace(/[^0-9:]/g, "");
  const at = (hour: string, minutes: number, tens = false) => ({
    hour: Number(hour),
    minutes,
    tens,
  });
  const clock = (hour: string, minutes: string): ClockReading[] =>
    Number(minutes) <= 59 ? [at(hour, Number(minutes))] : [];

  if (keys.includes(":")) {
    const [hour, minutes, extra] = keys.replace(/:$/, "").split(":");
    if (extra !== undefined || !hour || hour.length > 2) return [];
    if (minutes === undefined) return [at(hour, 0)];
    if (minutes.length === 1) return [at(hour, Number(minutes) * 10)];
    return minutes.length === 2 && Number(minutes) <= 59
      ? [at(hour, Number(minutes))]
      : [at(hour, 0)];
  }
  const tens = (hour: string, digit: string) => at(hour, Number(digit) * 10, true);
  switch (keys.length) {
    case 1:
      return [at(keys, 0)];
    case 2:
      return [at(keys, 0), tens(keys.charAt(0), keys.charAt(1))];
    case 3:
      return [...clock(keys.charAt(0), keys.slice(1)), tens(keys.slice(0, 2), keys.charAt(2))];
    case 4:
      return clock(keys.slice(0, 2), keys.slice(2));
    default:
      return [];
  }
}

function suggestionsFor(
  { hour, minutes, tens }: ClockReading,
  meridian: "a" | "p" | null,
  chronological: boolean,
  withDuration: boolean,
  late: boolean,
  pivot: WallMinutes | null,
): WallMinutes[] {
  if (hour === 24) return minutes === 0 ? [DAY] : [];
  if (hour > 24) return [];
  if (hour === 0 || hour > 12) return [hour * 60 + minutes];
  if (meridian && tens && minutes === 0) return [];

  const am = (hour % 12) * 60 + minutes;
  const pm = am + 12 * 60;
  const amFirst =
    pivot !== null && am < pivot && pm > pivot
      ? false
      : hour === 12
        ? withDuration
        : chronological || (hour >= 8 && hour <= 11);
  const order = meridian ? [meridian === "a" ? am : pm] : amFirst ? [am, pm] : [pm, am];
  const rolled =
    late && hour % 12 <= LAST_ROLL_HOUR && order.includes(am) ? [am + DAY] : [];
  return [...order, ...rolled];
}

function withinDay(minutes: WallMinutes, anchor: WallMinutes): WallMinutes {
  return minutes > anchor ? minutes : minutes + (Math.floor((anchor - minutes) / DAY) + 1) * DAY;
}

export function suggestTimes(
  text: string,
  { reference, durationRelativeTo, format24Hour, preferSameDayEnd }: TimeSuggestionOptions,
): WallMinutes[] {
  const anchor = durationRelativeTo ?? null;
  const cleaned = asciiDigits(text.replace(/[​-‍﻿]/g, ""));
  if (!cleaned.trim()) return startTimeSlots(reference);

  const day = startOfWallDay(reference);
  const sinceMidnight = reference - day;
  const key = cleaned.trim().toLowerCase();
  const named =
    key === "now"
      ? reference
      : key === "midnight"
        ? day + (sinceMidnight < 4 * 60 ? 0 : DAY)
        : key === "last night"
          ? day - (sinceMidnight < 8 * 60 ? 0 : DAY)
          : NAMED_TIMES[key] !== undefined
            ? day + NAMED_TIMES[key]
            : null;
  if (named !== null) {
    if (anchor === null) return [named];
    return [key === "now" ? anchor + DAY : withinDay(named, anchor)];
  }

  const tail = /(?:([ap])m?|([صم]))$/.exec(key);
  const meridian = tail ? (tail[1] ?? (tail[2] === "ص" ? "a" : "p")) as "a" | "p" : null;
  const late = sinceMidnight >= LATE_EVENING;
  const clockTimes = clockReadings(key).flatMap((reading) =>
    suggestionsFor(
      reading,
      meridian,
      !!format24Hour || anchor !== null,
      anchor !== null,
      late,
      preferSameDayEnd && anchor !== null ? anchor - day : null,
    ).map(
      (minutes) => day + minutes,
    ),
  );

  if (anchor === null) return [...new Set(clockTimes)];
  const spoken = cleaned.replace(tail ? /(?:[ap]m?|[صم])\s*$/i : /$^/, "").replace(/^[^\d.+]+/, "");
  const guesses = parseDurationInput(spoken);
  const later = guesses.map((guess) => anchor + guess.seconds / 60);
  if (guesses.some((guess) => guess.confidence === 1)) return [...new Set(later)];
  if (!clockTimes.length) return [];
  const zeroLength = /^0*:0*$/.test(spoken.replace(/\s/g, ""));
  return [...new Set([...clockTimes, ...later, ...(zeroLength ? [anchor] : [])])];
}

export type NudgePrecision = "fineTick" | "tick" | "chunk" | "largeChunk";

export function nudgePrecisionForKey(keys: {
  metaKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
}): NudgePrecision {
  if (keys.ctrlKey && keys.altKey) return "fineTick";
  if (keys.metaKey) return "largeChunk";
  return keys.altKey ? "chunk" : "tick";
}

const NUDGE_STEP = { fineTick: 5, tick: QUARTER, chunk: 60 } as const;

export function nudgeTime(
  value: WallMinutes,
  direction: 1 | -1,
  window: { min: WallMinutes; max: WallMinutes },
  precision?: NudgePrecision | null,
  slotMinutes?: number | null,
): WallMinutes {
  const { min, max } = window;
  const mode = precision ?? "tick";
  if (mode === "largeChunk") return direction > 0 ? max : min;
  const slot = mode === "tick" && (slotMinutes ?? 0) > 0 ? (slotMinutes ?? 0) : 0;
  const step = slot || NUDGE_STEP[mode];
  const origin = slot ? min : 0;
  const at = (value - origin) / step;
  const next =
    origin + (direction > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1) * step;
  return Math.min(max, Math.max(min, next));
}
