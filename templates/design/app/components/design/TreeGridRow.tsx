import { ChevronDownIcon } from "@radix-ui/react-icons";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const TREE_GRID_ROW_CLASS =
  "type-body-small flex h-[var(--design-row-height)] min-w-0 items-center px-4";

export const TREE_GRID_ICON_SLOT_CLASS =
  "flex size-4 shrink-0 items-center justify-center";

export function TreeGridLead({
  depth,
  chevron,
}: {
  depth: number;
  chevron?: ReactNode;
}) {
  return (
    <span
      data-layer-row-indents
      className="flex h-full shrink-0 items-center"
      aria-hidden={chevron ? undefined : true}
    >
      {Array.from({ length: depth }, (_, index) => (
        <span
          key={index}
          data-layer-row-indent
          className="h-full w-6 shrink-0"
        />
      ))}
      <span
        data-tree-row-chevron-slot
        className={cn(TREE_GRID_ICON_SLOT_CLASS, "me-2")}
      >
        {chevron}
      </span>
    </span>
  );
}

export function TreeGridChevron({ expanded }: { expanded: boolean }) {
  return (
    <ChevronDownIcon
      aria-hidden="true"
      className={cn("text-fg-muted", !expanded && "-rotate-90 rtl:rotate-90")}
    />
  );
}
