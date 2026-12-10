import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import type { ReactNode } from "react";

export const TOP_BAR_ICON_BUTTON_CLASS = "shrink-0";

/**
 * Figma's `Editor/Status dot`: 6px, fully round, in the app's positive color
 * (the same emerald the review panel uses for a good state). It is static
 * until a screen has a status to report.
 */
export function TopBarStatusDot() {
  return (
    <Badge
      dot
      color="success"
      aria-hidden="true"
      data-design-status-dot
      className="shrink-0"
    />
  );
}

/** A screen by its name alone, as the Interact screen picker reads it. */
export function TopBarScreenLabel({ title }: { title: string }) {
  return (
    <span data-design-screen-title className="type-label min-w-0 truncate">
      {title}
    </span>
  );
}

/**
 * A URL screen as the Design top bar reads it: its name, then the path its app
 * is serving, muted. Only a screen backed by a running app has one.
 */
export function TopBarRouteLabel({
  title,
  route,
}: {
  title: string;
  route: string;
}) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <TopBarScreenLabel title={title} />
      <span
        data-design-route-path
        className="type-body min-w-0 truncate text-fg-muted"
      >
        {route}
      </span>
    </span>
  );
}

/** A 24px icon button with a tooltip, as the top bar's centre controls use. */
export function TopBarIconAction({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <IconButton
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={onClick}
            aria-label={label}
            className={TOP_BAR_ICON_BUTTON_CLASS}
            color="gray"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup side="bottom">{label}</TooltipPopup>
    </Tooltip>
  );
}
