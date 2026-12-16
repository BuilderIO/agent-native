import type { ComponentProps } from "react";

import { CommandItem } from "../../ui/command";
import { PaletteResultRow } from "./PaletteResultRow";

export type PaletteCommandItemProps = ComponentProps<typeof CommandItem> & {
  highlightedPaletteId: string | null;
  paletteId: string;
  interactiveRole?: "button";
};

export function PaletteCommandItem({
  children,
  className,
  highlightedPaletteId,
  paletteId,
  interactiveRole,
  ...props
}: PaletteCommandItemProps) {
  return (
    <PaletteResultRow
      highlighted={highlightedPaletteId === paletteId}
      {...(interactiveRole ? { interactiveRole } : {})}
    >
      <CommandItem
        className={["mail-command-result-item", className, "rounded-none"]
          .filter(Boolean)
          .join(" ")}
        data-mail-command-id={paletteId}
        {...props}
      >
        {children}
      </CommandItem>
    </PaletteResultRow>
  );
}
