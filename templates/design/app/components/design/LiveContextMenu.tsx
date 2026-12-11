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
  canComment,
  canCopyToDesign,
  onSelectForAgent,
  onComment,
  onCopyToDesign,
  onClose,
}: {
  menu: LiveMenu | null;
  labels: LiveContextMenuLabels;
  canComment: boolean;
  canCopyToDesign: boolean;
  onSelectForAgent: (menu: LiveMenu) => void;
  onComment: () => void;
  onCopyToDesign: (menu: LiveMenu) => void;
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
        {canComment ? (
          <ContextMenuItem
            onClick={() => {
              onComment();
              onClose();
            }}
          >
            {labels.comment}
          </ContextMenuItem>
        ) : null}
        {canCopyToDesign ? (
          <ContextMenuItem
            onClick={() => {
              onCopyToDesign(menu);
              onClose();
            }}
          >
            {labels.copyToDesign}
          </ContextMenuItem>
        ) : null}
      </ContextMenuPopup>
    </ContextMenu>
  );
}
