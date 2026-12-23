import { IconChevronDown } from "@tabler/icons-react";

export function ExpandRows({
  expanded,
  onToggle,
  count,
  limit,
  noun,
  target,
}: {
  expanded: boolean;
  onToggle: () => void;
  count: number;
  limit: number;
  noun: "features" | "tasks";
  target: string;
}) {
  if (count <= limit) return null;
  return (
    <button
      type="button"
      aria-controls={target}
      aria-expanded={expanded}
      onClick={onToggle}
      className="mt-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--b-border-default)] px-3 text-sm font-medium hover:bg-white/5"
    >
      {expanded
        ? "Show first " + limit + " " + noun
        : "Show all " + count + " " + noun + " · " + (count - limit) + " more"}
      <IconChevronDown
        aria-hidden
        size={16}
        className={expanded ? "rotate-180" : ""}
      />
    </button>
  );
}
