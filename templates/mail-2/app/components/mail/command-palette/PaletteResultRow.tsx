import type { ReactNode } from "react";

import "./palette-results.css";

export type PaletteResultRowProps = {
  highlighted: boolean;
  children: ReactNode;
  interactiveRole?: "button";
};

export function PaletteResultRow({
  highlighted,
  children,
  interactiveRole,
}: PaletteResultRowProps) {
  return (
    <div
      className="mail-palette-result-row"
      data-state={highlighted ? "keyboard-highlighted" : "not-highlighted"}
      {...(interactiveRole ? { role: interactiveRole } : {})}
    >
      {children}
    </div>
  );
}
