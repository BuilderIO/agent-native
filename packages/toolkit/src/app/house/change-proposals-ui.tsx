import type { ReactNode } from "react";

export type ChangeProposalTone = "added" | "changed" | "resolved" | "rejected";

const SURFACE: Record<ChangeProposalTone, string> = {
  added:
    "bg-emerald-500/[0.07] shadow-[inset_2px_0_0_0] shadow-emerald-500/80 dark:bg-emerald-400/[0.08] dark:shadow-emerald-400/70",
  changed:
    "bg-amber-500/[0.08] shadow-[inset_2px_0_0_0] shadow-amber-500/80 dark:bg-amber-400/[0.08] dark:shadow-amber-400/70",
  resolved: "",
  rejected: "opacity-55",
};

export function changeProposalSurfaceClassName(
  tone: ChangeProposalTone,
): string {
  return SURFACE[tone];
}

export const CHANGE_PROPOSAL_UNAFFECTED_CLASS_NAME =
  "opacity-45 transition-opacity duration-200 hover:opacity-80 focus-within:opacity-100";

export function ChangeProposalMarker({
  tone,
  label,
}: {
  tone: "added" | "changed";
  label: string;
}) {
  return (
    <span
      aria-label={label}
      role="img"
      className={
        tone === "added"
          ? "inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-[13px] font-semibold leading-none text-emerald-600 dark:text-emerald-400"
          : "inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-[13px] font-semibold leading-none text-amber-600 dark:text-amber-400"
      }
    >
      {tone === "added" ? "+" : "~"}
    </span>
  );
}

export function ChangeProposalDiffValue({
  before,
  after,
  flash = false,
}: {
  before: ReactNode;
  after: ReactNode;
  flash?: boolean;
}) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      {before !== null && before !== undefined && before !== "" ? (
        <s className="min-w-0 whitespace-pre-wrap break-words text-muted-foreground/80 decoration-muted-foreground/60">
          {before}
        </s>
      ) : null}
      <span
        className={
          flash
            ? "min-w-0 whitespace-pre-wrap break-words rounded-sm bg-amber-400/35 px-0.5 font-medium text-foreground transition-colors duration-700"
            : "min-w-0 whitespace-pre-wrap break-words rounded-sm bg-transparent px-0.5 font-medium text-foreground transition-colors duration-700"
        }
      >
        {after}
      </span>
    </span>
  );
}

export function ChangeProposalEvidence({
  speaker,
  quote,
}: {
  speaker: string | null;
  quote: string;
}) {
  return (
    <p className="mt-1 min-w-0 break-words text-xs text-muted-foreground">
      {speaker ? <span className="font-medium">{speaker}: </span> : null}
      <q>{quote}</q>
    </p>
  );
}
