import {
  IconButton,
  type IconButtonProps,
} from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { forwardRef, type ReactNode } from "react";

export interface LabeledIconButtonProps extends Omit<
  IconButtonProps,
  "aria-label" | "children"
> {
  /** The accessible name, also shown as the tooltip. */
  label: string;
  icon: ReactNode;
}

/** A ghost Icon Button named by `label`, which its tooltip repeats. */
export const LabeledIconButton = forwardRef<
  HTMLButtonElement,
  LabeledIconButtonProps
>(({ label, icon, ...props }, ref) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <IconButton
          ref={ref}
          size="sm"
          variant="ghost"
          color="gray"
          aria-label={label}
          {...props}
        >
          {icon}
        </IconButton>
      }
    />
    <TooltipPopup side="bottom">{label}</TooltipPopup>
  </Tooltip>
));
LabeledIconButton.displayName = "LabeledIconButton";
