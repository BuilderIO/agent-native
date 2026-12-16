import type { ReactNode } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { ThreadActionKeycap } from "./ThreadActionKeycapTooltip";

import "./mail-tooltip-layer.css";

/**
 * A hover tooltip for the mail footer action bar.
 *
 * Footer actions show a hover popover rather than a native title: "Help" on the contact control, a
 * two-line referral message on the gift control, and "Settings" on the gear (suppressed while the
 * settings pane is open). The calendar control opens a small shortcut legend. This component
 * carries all of them.
 */
export function MailFooterTooltip({
  children,
  content,
  disabled = false,
  delayDuration = 400,
  side = "top",
}: {
  children: ReactNode;
  content: ReactNode;
  disabled?: boolean;
  delayDuration?: number;
  side?: "top" | "right" | "bottom" | "left";
}) {
  // Keep the provider/tooltip/trigger subtree mounted even while disabled:
  // the trigger holds the focused button, and swapping the whole tree for a
  // bare fragment unmounts that button and drops focus to the document body.
  // A controlled `open={false}` suppresses the popover without touching the
  // trigger.
  return (
    <TooltipProvider delayDuration={delayDuration}>
      <Tooltip {...(disabled ? { open: false } : {})}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="mail-source-tooltip mail-tooltip-layer"
        >
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * One "label + keycaps" line of the calendar shortcut legend. The keycaps show the key names from
 * the shortcut key_code rows, unchanged.
 */
export function MailFooterKeycapRow({
  label,
  keys,
}: {
  label: string;
  keys: readonly ReactNode[];
}) {
  return (
    <span className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        {keys.map((key, index) => (
          <ThreadActionKeycap key={`${index}-${String(key)}`}>
            {key}
          </ThreadActionKeycap>
        ))}
      </span>
    </span>
  );
}
