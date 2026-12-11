import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { useEffect, useRef } from "react";

import type { LiveMenu } from "@/pages/design-editor/domains/use-interact-capture";

import { dispatchContextMenuAt } from "./CanvasContextMenu";

export interface LiveContextMenuLabels {
  selectForAgent: string;
  comment: string;
  copyToDesign: string;
}

export function LiveContextMenu({
  menu,
  labels,
  onSelectForAgent,
  onComment,
  onCopyToDesign,
  onClose,
}: {
  menu: LiveMenu | null;
  labels: LiveContextMenuLabels;
  onSelectForAgent: (menu: LiveMenu) => void;
  onComment: () => void;
  onCopyToDesign: () => void;
  onClose: () => void;
}) {
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (menu && triggerRef.current) {
      dispatchContextMenuAt(triggerRef.current, {
        clientX: menu.left,
        clientY: menu.top,
      });
    }
  }, [menu]);

  if (!menu) return null;

  return (
    <ContextMenu
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ContextMenuTrigger
        render={
          <div
            ref={triggerRef}
            className="pointer-events-none fixed size-0"
            style={{ left: menu.left, top: menu.top }}
          />
        }
      />
      <ContextMenuPopup size="sm">
        <ContextMenuItem onClick={() => onSelectForAgent(menu)}>
          {labels.selectForAgent}
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => {
            onComment();
            onClose();
          }}
        >
          {labels.comment}
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => {
            onCopyToDesign();
            onClose();
          }}
        >
          {labels.copyToDesign}
        </ContextMenuItem>
      </ContextMenuPopup>
    </ContextMenu>
  );
}
