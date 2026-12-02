import { useT } from "@agent-native/core/client/i18n";
import type { PendingChange } from "@shared/pending-changes";
import { IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface BuildMenuProps {
  changes: readonly PendingChange[];
  onDismiss: (change: PendingChange) => void;
  triggerClassName?: string;
}

export function BuildMenu({
  changes,
  onDismiss,
  triggerClassName,
}: BuildMenuProps) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          className={triggerClassName}
          data-testid="design-build-menu-trigger"
        >
          {t("designEditor.build.trigger")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="z-[100010] max-h-80 w-80 overflow-y-auto p-1"
      >
        <ul>
          {changes.map((change) => (
            <li
              key={`${change.frameId}:${change.nodeId}:${change.property}`}
              className="group flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent"
            >
              <span className="w-16 shrink-0 truncate text-muted-foreground">
                {change.property === "text"
                  ? t("designEditor.build.text")
                  : change.property}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="text-muted-foreground line-through">
                  {change.before}
                </span>
                {" → "}
                {change.after}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                className="shrink-0"
                aria-label={t("designEditor.build.dismiss")}
                onClick={() => onDismiss(change)}
              >
                <IconX className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
