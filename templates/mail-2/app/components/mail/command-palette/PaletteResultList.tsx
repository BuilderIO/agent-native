import { useEffect } from "react";
import type { ReactNode } from "react";

import { PaletteCloseProvider } from "./palette-command-menu";
import { getPaletteClickDecision } from "./palette-dismissal-state";

import "./palette-results.css";

export type PaletteResultListProps = {
  children: ReactNode;
  className?: string;
  onClose?: () => void;
};

export function PaletteResultList({
  children,
  className,
  onClose,
}: PaletteResultListProps) {
  useEffect(() => {
    let pendingClickPosition: { x: number; y: number } | null = null;
    let pendingClickTimeout = 0;

    const clearPendingClick = () => {
      pendingClickPosition = null;
      window.clearTimeout(pendingClickTimeout);
      document.removeEventListener("click", suppressUnderlyingClick, true);
    };

    const suppressUnderlyingClick = (event: MouseEvent) => {
      const decision = getPaletteClickDecision(pendingClickPosition, event);

      if (decision.consumePendingClick) {
        clearPendingClick();
      }

      if (!decision.suppressUnderlyingClick) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
    };

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      const overlayPath = event
        .composedPath()
        .some(
          (node) =>
            node instanceof HTMLElement &&
            node.classList.contains("mail-command-dialog-overlay"),
        );
      const panel = document.querySelector(".mail-command-dialog-content");

      if (
        !overlayPath ||
        !(target instanceof Node) ||
        panel?.contains(target)
      ) {
        return;
      }

      clearPendingClick();
      pendingClickPosition = { x: event.clientX, y: event.clientY };
      document.addEventListener("click", suppressUnderlyingClick, true);
      pendingClickTimeout = window.setTimeout(clearPendingClick, 1000);
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsidePointerDown,
        true,
      );
      clearPendingClick();
    };
  }, []);

  const content = (
    <div
      className={["mail-palette-result-list", className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );

  return onClose ? (
    <PaletteCloseProvider value={onClose}>{content}</PaletteCloseProvider>
  ) : (
    content
  );
}
