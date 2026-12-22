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

export function Grade({
  value,
  large = false,
  grade,
}: {
  value: number | null;
  large?: boolean;
  grade?: string | undefined;
}) {
  if (value === null) return null;
  const letter = grade ?? letterGrade(value);
  const tone = gradeColors[letter] ?? gradeColors.D;
  return (
    <span
      className={
        "inline-flex items-baseline gap-1.5 whitespace-nowrap tabular-nums " +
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
          "font-normal text-[var(--b-text-secondary)]"
        }
      >
        {display(value)}
      </span>
    </span>
  );
}
