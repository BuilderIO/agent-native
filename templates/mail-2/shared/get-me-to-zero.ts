// Get Me To Zero: move old inbox mail to Done. Time ranges, the search query and the dialog copy
// are defined here.

export type GetMeToZeroRangeId =
  | "1_DAY"
  | "3_DAYS"
  | "1_WEEK"
  | "2_WEEKS"
  | "1_MONTH";

export interface GetMeToZeroRange {
  id: GetMeToZeroRangeId;
  name: string;
  /** Name used once the range is chosen (the week option drops "(most popular)"). */
  chosenName?: string;
  days?: number;
  months?: number;
}

export const GET_ME_TO_ZERO_RANGES: readonly GetMeToZeroRange[] = [
  { id: "1_DAY", name: "1 day", days: 1 },
  { id: "3_DAYS", name: "3 days", days: 3 },
  {
    id: "1_WEEK",
    name: "1 week (most popular)",
    chosenName: "1 week",
    days: 7,
  },
  { id: "2_WEEKS", name: "2 weeks", days: 14 },
  { id: "1_MONTH", name: "1 month", months: 1 },
];

export const GET_ME_TO_ZERO_DEFAULT_RANGE: GetMeToZeroRangeId = "1_WEEK";

export interface GetMeToZeroCopy {
  header: string;
  lead: string;
  confirmLabel: string;
}

/** Default copy; the first-use variant swaps the header and confirm label. */
export const GET_ME_TO_ZERO_COPY: GetMeToZeroCopy = {
  header: "Get Me To Zero",
  lead: "Make room for new mail. ✨",
  confirmLabel: "Let's go! ",
};

export const GET_ME_TO_ZERO_FIRST_USE_COPY: GetMeToZeroCopy = {
  header: "Ready to clear some mail? \u{1F44B}",
  lead: "Give your inbox a fresh start.",
  confirmLabel: "Clear older mail ",
};

export function getMeToZeroCopy(firstTime: boolean): GetMeToZeroCopy {
  return firstTime ? GET_ME_TO_ZERO_FIRST_USE_COPY : GET_ME_TO_ZERO_COPY;
}

/**
 * Local midnight N days (or months) back.
 */
export function getMeToZeroBeforeDate(
  range: GetMeToZeroRange,
  now: Date,
): Date {
  const rounded = new Date(now);
  rounded.setHours(0, 0, 0, 0);
  if (range.months) {
    const day = rounded.getDate();
    rounded.setDate(1);
    rounded.setMonth(rounded.getMonth() - range.months);
    const lastDay = new Date(
      rounded.getFullYear(),
      rounded.getMonth() + 1,
      0,
    ).getDate();
    rounded.setDate(Math.min(day, lastDay));
  } else {
    rounded.setDate(rounded.getDate() - (range.days ?? 0));
  }
  return rounded;
}

/**
 * The cleanup query. Starred mail is excluded first, then unread mail when the
 * user keeps it, then the age cut, then the inbox scope.
 */
export function buildGetMeToZeroQuery({
  rangeId,
  keepUnread,
  keepStarred,
  now,
}: {
  rangeId: GetMeToZeroRangeId;
  keepUnread: boolean;
  keepStarred: boolean;
  now: Date;
}): string {
  const range = GET_ME_TO_ZERO_RANGES.find((item) => item.id === rangeId);
  let query = "";
  if (keepStarred) query += "-is:starred";
  if (keepUnread) query += `${query ? " " : ""}is:read`;
  if (range) {
    const before = Math.floor(
      getMeToZeroBeforeDate(range, now).getTime() / 1000,
    );
    query += `${query ? " " : ""}before:${before}`;
  }
  return `${query} in:inbox`.trim();
}
