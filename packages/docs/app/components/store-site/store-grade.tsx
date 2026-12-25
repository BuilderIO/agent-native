/** Keep evidence statuses stable while using plain language on the page. */
export const gradeStatusLabel = (status: string) =>
  status === "No public record"
    ? "Couldn’t check"
    : status.replaceAll("'", "’");

export const gradeColors: Record<string, string> = {
  A: "text-emerald-300 light:text-emerald-800",
  B: "text-emerald-300 light:text-emerald-800",
  C: "text-amber-300 light:text-[#8a6500]",
  D: "text-rose-300 light:text-rose-800",
  F: "text-rose-300 light:text-rose-800",
};

// Absorbs rounding errors, so a sum that should be exactly 90 still gets its A.
const tiny = 1e-9;

/** Where an A, a B and a C start. */
export const letterCutoffs = [90, 75, 50] as const;

/** The lowest and highest scores when one round of timing is left out. */
export type ScoreRange = readonly [low: number, high: number];

/**
 * The letter comes from the exact score, before it’s rounded for the page.
 * Only Compatibility has an F, for a score of exactly zero.
 */
export function letterGrade(value: number, field?: string) {
  if (field === "Compatibility" && value === 0) return "F";
  const n = value + tiny;
  const [a, b, c] = letterCutoffs;
  return n >= a ? "A" : n >= b ? "B" : n >= c ? "C" : "D";
}

/** One decimal, rounded down where rounding up would reach the next letter. */
export function display(value: number | null) {
  if (value === null) return "—";
  const rounded = Number(value.toFixed(1));
  const shown =
    letterGrade(rounded) === letterGrade(value)
      ? rounded
      : Math.floor(value * 10) / 10;
  return String(shown);
}

// i18n-ignore: English comparison guides.
export const setsTheStandard = "Sets the standard";

export const borderline = "borderline"; // i18n-ignore: English comparison guides.
export const roundOmitted = "with one round left out"; // i18n-ignore: English comparison guides.
export const rangeText = (range: ScoreRange, joiner = "to") =>
  range.map(display).join(" " + joiner + " "); // i18n-ignore: English comparison guides.

export function Grade({
  value,
  field,
  range,
  standard = false,
  bare = false,
  large = false,
}: {
  value: number | null;
  /** The English column name. */
  field?: string | undefined;
  /** Set when one round of timing could change the letter. */
  range?: ScoreRange | undefined;
  /** An A by definition, so there’s no measured number to show. */
  standard?: boolean;
  /** Only the letter and its score. The page explains the rest elsewhere. */
  bare?: boolean;
  large?: boolean;
}) {
  if (value === null) return null;
  const letter = letterGrade(value, field);
  const tone = gradeColors[letter] ?? gradeColors.D;
  const grade = (
    <span
      className={
        "inline-flex gap-1.5 whitespace-nowrap tabular-nums " +
        (standard ? "items-center " : "items-baseline ") +
        tone
      }
    >
      <strong
        className={
          large
            ? "text-4xl font-semibold tracking-tight"
            : "text-lg font-semibold"
        }
      >
        {letter}
      </strong>
      {!(standard && bare) && (
        <span
          className={
            (large ? "text-base " : "text-xs ") +
            (standard ? "max-w-14 leading-tight whitespace-normal " : "") +
            "font-normal text-[var(--b-text-secondary)]"
          }
        >
          {standard ? setsTheStandard : display(value)}
        </span>
      )}
    </span>
  );
  if (!range || bare) return grade;
  return (
    <span className="inline-flex flex-col [&_strong]:leading-5">
      {grade}
      <span className="text-[11px] leading-tight text-[var(--b-text-secondary)] tabular-nums">
        <span className="block">{borderline}</span>
        <span className="block whitespace-nowrap">{rangeText(range)}</span>
        <span className="block">{roundOmitted}</span>
      </span>
    </span>
  );
}
