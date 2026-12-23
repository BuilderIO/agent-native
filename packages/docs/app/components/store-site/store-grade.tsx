export const gradeColors: Record<string, string> = {
  A: "text-emerald-300 light:text-emerald-800",
  B: "text-emerald-300 light:text-emerald-800",
  C: "text-amber-300 light:text-amber-800",
  D: "text-rose-300 light:text-rose-800",
};

// Absorbs rounding errors, so a sum that should be exactly 90 still gets its A.
const tiny = 1e-9;

/** The letter comes from the exact score, before it’s rounded for the page. */
export function letterGrade(value: number) {
  const n = value + tiny;
  return n >= 90 ? "A" : n >= 75 ? "B" : n >= 50 ? "C" : "D";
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
export const soFarLabel = "so far"; // i18n-ignore: English comparison guides.

export function Grade({
  value,
  standard = false,
  soFar = false,
  large = false,
}: {
  value: number | null;
  /** An A by definition, so there’s no measured number to show. */
  standard?: boolean;
  /** A score that’s still missing a grade, so it has no letter. */
  soFar?: boolean | undefined;
  large?: boolean;
}) {
  if (value === null) return null;
  if (soFar)
    return (
      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">
        <strong className="text-base font-medium">{display(value)}</strong>{" "}
        <span className="text-xs text-[var(--b-text-secondary)] underline decoration-dotted underline-offset-4">
          {soFarLabel}
        </span>
      </span>
    );
  const letter = letterGrade(value);
  const tone = gradeColors[letter] ?? gradeColors.D;
  return (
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
      <span
        className={
          (large ? "text-base " : "text-xs ") +
          (standard ? "max-w-14 leading-tight whitespace-normal " : "") +
          "font-normal text-[var(--b-text-secondary)]"
        }
      >
        {standard ? setsTheStandard : display(value)}
      </span>
    </span>
  );
}
