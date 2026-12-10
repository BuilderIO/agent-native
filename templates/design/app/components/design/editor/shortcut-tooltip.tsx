import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
import { TooltipPopup } from "@agent-native/toolkit/ui/base-ui/tooltip";
import type { ComponentProps } from "react";

import { formatShortcutKeycaps } from "@/components/design/keyboard-shortcuts";
import { useApplePlatform } from "@/hooks/use-shortcut-label";
import { cn } from "@/lib/utils";

export function ShortcutTooltipContent({
  label,
  shortcut,
  description,
  className,
  ...props
}: Omit<ComponentProps<typeof TooltipPopup>, "children"> & {
  label: string;
  shortcut?: string | undefined;
  description?: string | undefined;
}) {
  const applePlatform = useApplePlatform();
  return (
    <TooltipPopup {...props} className={cn("w-max max-w-88", className)}>
      <span className="flex items-center gap-2">
        <span className="type-label">{label}</span>
        {shortcut ? (
          <span className="flex items-center gap-0.5">
            {formatShortcutKeycaps(shortcut, applePlatform).map(
              (keycap, index) => (
                <Kbd key={`${keycap}-${index}`}>{keycap}</Kbd>
              ),
            )}
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="block text-fg-muted">{description}</span>
      ) : null}
    </TooltipPopup>
  );
}
