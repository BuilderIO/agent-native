import type { ComponentProps } from "react";

import { formatShortcutKeycaps } from "@/components/design/keyboard-shortcuts";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { TooltipContent } from "@/components/ui/tooltip";
import { useApplePlatform } from "@/hooks/use-shortcut-label";
import { cn } from "@/lib/utils";

export function ShortcutTooltipContent({
  label,
  shortcut,
  description,
  className,
  ...props
}: Omit<ComponentProps<typeof TooltipContent>, "children"> & {
  label: string;
  shortcut?: string | undefined;
  description?: string | undefined;
}) {
  const applePlatform = useApplePlatform();
  return (
    <TooltipContent
      {...props}
      className={cn("dark max-w-60 px-2 py-1.5", className)}
    >
      <span className="flex items-center gap-2">
        <span className="font-medium">{label}</span>
        {shortcut ? (
          <KbdGroup>
            {formatShortcutKeycaps(shortcut, applePlatform).map(
              (keycap, index) => (
                <Kbd key={`${keycap}-${index}`}>{keycap}</Kbd>
              ),
            )}
          </KbdGroup>
        ) : null}
      </span>
      {description ? (
        <span className="mt-0.5 block text-muted-foreground">
          {description}
        </span>
      ) : null}
    </TooltipContent>
  );
}
