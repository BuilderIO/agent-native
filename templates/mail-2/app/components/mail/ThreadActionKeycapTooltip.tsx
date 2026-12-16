import type { ReactNode } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

import "./mail-tooltip-layer.css";

// Presentation comes from `.mail-source-tooltip` / `.mail-source-keycap` in mail-workspace.css
// (#f5f5f5 surface, 4px radius, 12px bold, key #555b64 19x18 radius 3). The utilities are the
// fallback for themes that don't define those classes.
const KEYCAP_CLASS =
  "mail-source-keycap rounded border border-border/70 bg-muted/70 px-1 py-0.5 leading-none";

/** One keycap chip inside a thread-action tooltip. */
export function ThreadActionKeycap({ children }: { children: ReactNode }) {
  return <kbd className={KEYCAP_CLASS}>{children}</kbd>;
}

/**
 * A keycap tooltip for an action: the action label plus its shortcut keycaps,
 * and an optional clearance line underneath. The thread action bar uses it so
 * the chevrons, done button, Remind Me and command button advertise their
 * shortcuts instead of a native `title`; the compose icon row reuses it for
 * the same reason. Compose actions that offer two keyboard routes (send, and
 * send-and-mark-done) add a `secondary` row underneath the first.
 */
export function ThreadActionKeycapTooltip({
  label,
  keycaps,
  secondary,
  clearance,
  side = "bottom",
  delayDuration = 600,
  children,
}: {
  label: string;
  keycaps?: readonly ReactNode[];
  secondary?: { label: string; keycaps?: readonly ReactNode[] } | undefined;
  clearance?: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  delayDuration?: number;
  children: ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={delayDuration}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="mail-source-tooltip mail-tooltip-layer"
        >
          <span>{label}</span>
          {keycaps && keycaps.length > 0 ? (
            <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              {keycaps.map((keycap, index) => (
                <ThreadActionKeycap key={`${index}-${String(keycap)}`}>
                  {keycap}
                </ThreadActionKeycap>
              ))}
            </span>
          ) : null}
          {secondary ? (
            <span className="mt-1 block">
              <span>{secondary.label}</span>
              {secondary.keycaps && secondary.keycaps.length > 0 ? (
                <span className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  {secondary.keycaps.map((keycap, index) => (
                    <ThreadActionKeycap key={`${index}-${String(keycap)}`}>
                      {keycap}
                    </ThreadActionKeycap>
                  ))}
                </span>
              ) : null}
            </span>
          ) : null}
          {clearance ? <span className="mt-1 block">{clearance}</span> : null}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
