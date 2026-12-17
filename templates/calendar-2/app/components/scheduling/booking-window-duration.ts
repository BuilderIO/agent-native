export type SchedulingDurationUnit = "minutes" | "hours" | "days";

const minutesPerUnit: Record<SchedulingDurationUnit, number> = {
  minutes: 1,
  hours: 60,
  days: 1440,
};

const unitByAlias: Record<string, SchedulingDurationUnit> = {
  d: "days",
  day: "days",
  days: "days",
  h: "hours",
  hr: "hours",
  hrs: "hours",
  hour: "hours",
  hours: "hours",
  m: "minutes",
  min: "minutes",
  mins: "minutes",
  minute: "minutes",
  minutes: "minutes",
};

function snapFloatMinutes(minutes: number) {
  const nearest = Math.round(minutes);
  return Math.abs(minutes - nearest) < 1e-6 ? nearest : minutes;
}

export function parseSchedulingDurationInput(
  input: string,
  allowedUnits: readonly SchedulingDurationUnit[],
  defaultUnit: SchedulingDurationUnit,
  emptyValueLabel: string,
): number | null | undefined {
  const trimmed = input.trim();
  if (
    trimmed === "" ||
    trimmed.toLocaleLowerCase() === emptyValueLabel.trim().toLocaleLowerCase()
  ) {
    return null;
  }

  const matches = Array.from(
    trimmed.matchAll(
      /(\d+(?:\.\d+)?|one)\s*(minutes?|mins?|min|m|hours?|hrs?|hr|h|days?|day|d)/gi,
    ),
  );
  if (matches.length === 0) {
    if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return undefined;
    const amount = Number(trimmed);
    if (!Number.isFinite(amount) || amount <= 0) return undefined;
    const minutes = snapFloatMinutes(amount * minutesPerUnit[defaultUnit]);
    return Number.isSafeInteger(minutes) ? minutes : undefined;
  }

  const allowed = new Set(allowedUnits);
  let cursor = 0;
  let totalMinutes = 0;
  for (const match of matches) {
    const separator = trimmed.slice(cursor, match.index);
    if (!/^[\s,]*(?:and[\s,]*)?$/i.test(separator)) return undefined;

    const unit = unitByAlias[match[2]?.toLocaleLowerCase() ?? ""];
    // The formatter emits a spelled singular ("One day", "One hour") and,
    // for day-scale values with minutes, a zero hour component
    // ("2 days 0 h 30 min"). Accept both so the editable text round-trips.
    const amount = /^one$/i.test(match[1] ?? "") ? 1 : Number(match[1]);
    if (!unit || !allowed.has(unit) || !Number.isFinite(amount) || amount < 0) {
      return undefined;
    }

    totalMinutes += snapFloatMinutes(amount * minutesPerUnit[unit]);
    cursor = (match.index ?? 0) + match[0].length;
  }

  if (!/^[\s,]*(?:and[\s,]*)?$/i.test(trimmed.slice(cursor))) {
    return undefined;
  }

  // A zero component is allowed next to a positive one, but an all-zero
  // value still clears/rejects rather than committing zero minutes.
  if (totalMinutes <= 0) return undefined;

  return Number.isSafeInteger(totalMinutes) ? totalMinutes : undefined;
}

export function recurringDurationTitle(
  durationMinutes: number,
  formatDuration: (minutes: number) => string,
) {
  return `${formatDuration(durationMinutes).replace(/\s+/g, "")} Meeting`;
}

export function updateRecurringDurationTitle<
  T extends {
    availabilityType: "one_off" | "recurring";
    durationMinutes: number;
    title: string;
  },
>(
  draft: T,
  durationMinutes: number,
  formatDuration: (minutes: number) => string,
): T {
  const defaultTitle = (minutes: number) =>
    recurringDurationTitle(minutes, formatDuration);
  const keepGeneratedTitle =
    draft.availabilityType === "recurring" &&
    draft.title === defaultTitle(draft.durationMinutes);

  return {
    ...draft,
    durationMinutes,
    ...(keepGeneratedTitle ? { title: defaultTitle(durationMinutes) } : {}),
  };
}
