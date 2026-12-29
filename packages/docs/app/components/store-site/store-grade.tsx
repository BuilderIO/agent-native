import type { ReactNode } from "react";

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
 */
export function letterGrade(value: number, _field?: string) {
  if (value === 0) return "F";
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
export const nativeGrade = "Native";

/** An original’s own file format. It isn’t a grade, so it has no letter or color. */
export function Native({
  label = nativeGrade,
  note,
}: {
  label?: string | undefined;
  /** Read out after the label, so it says why there’s no grade. */
  note: string;
}) {
  return (
    <span className="text-sm font-normal text-[var(--b-text-secondary)]">
      {label}
      <span className="sr-only">. {note}</span>
    </span>
  );
}

export const borderline = "borderline"; // i18n-ignore: English comparison guides.
export const roundOmitted = "with one round left out"; // i18n-ignore: English comparison guides.
export const rangeText = (range: ScoreRange, joiner = "to") =>
  range.map(display).join(" " + joiner + " "); // i18n-ignore: English comparison guides.

export function Grade({
  value,
  field,
  large = false,
  scoreFirst = false,
}: {
  value: number | null;
  /** The English column name. */
  field?: string | undefined;
  large?: boolean;
  scoreFirst?: boolean;
}) {
  if (value === null) return null;
  const letter = letterGrade(value, field);
  const tone = gradeColors[letter] ?? gradeColors.D;
  const score = (
    <span
      className={
        (large ? "text-base " : "text-xs ") +
        "font-normal text-[var(--b-text-secondary)]"
      }
    >
      {display(value)}
    </span>
  );
  return (
    <span
      dir={scoreFirst ? "ltr" : undefined}
      className={
        "inline-flex items-baseline gap-1.5 whitespace-nowrap tabular-nums " +
        tone
      }
    >
      {scoreFirst && score}
      <strong
        className={
          large
            ? "text-4xl font-semibold tracking-tight"
            : scoreFirst
              ? "w-[1em] text-right text-lg font-semibold"
              : "text-lg font-semibold"
        }
      >
        {letter}
      </strong>
      {!scoreFirst && score}
    </span>
  );
}

/** A section’s heading, with the app’s grade for it when there is one. */
export function GradedHeading({
  id,
  value,
  field,
  children,
}: {
  id?: string;
  value: number | null | undefined;
  /** The English column name. */
  field?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="m-0 text-2xl font-medium tracking-tight">
        {children}
      </h2>
      <Grade value={value ?? null} field={field} large />
    </div>
  );
}
