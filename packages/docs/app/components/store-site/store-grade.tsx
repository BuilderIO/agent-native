export const gradeColors: Record<string, string> = {
  A: "text-emerald-300 light:text-emerald-800",
  B: "text-emerald-300 light:text-emerald-800",
  C: "text-amber-300 light:text-amber-800",
  D: "text-rose-300 light:text-rose-800",
};

export const display = (v: number | null) =>
  v === null ? "—" : v.toFixed(1).replace(/\.0$/, "");

export function letterGrade(value: number) {
  const n = Number(display(value));
  return n >= 90 ? "A" : n >= 75 ? "B" : n >= 50 ? "C" : "D";
}

// i18n-ignore: English comparison guides.
export const setsTheStandard = "Sets the standard";

export function Grade({
  value,
  standard = false,
  large = false,
}: {
  value: number | null;
  /** An A by definition, so there’s no measured number to show. */
  standard?: boolean;
  large?: boolean;
}) {
  if (value === null) return null;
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
