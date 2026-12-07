import { cn } from "../lib/utils";
import { appIconComponent, appMarkColorStyle } from "./app-icon";

/**
 * Tile sizes, in px: sm 14 (chips, inline tags, tool lines), default 18
 * (sidebar and chat rows, @ popover), md 22 (rail, pane header), lg 28 (home
 * grid), xl 44 (empty states). Tile, radius, glyph and stroke per size live in
 * `styles/dispatch.css` under `.dispatch-app-mark[data-size]`.
 */
export type AppMarkSize = "sm" | "default" | "md" | "lg" | "xl";

export interface AppMarkProps {
  id: string;
  name: string;
  /** The manifest icon key; falls back to the app's standard icon. */
  icon?: string | undefined;
  /** The manifest `#rrggbb` color; falls back to the app's standard color. */
  color?: string | undefined;
  size?: AppMarkSize;
  className?: string;
}

/** An app's tinted tile: the glyph in the app's color on a 15% tint of it. */
export function AppMark({
  id,
  name,
  icon,
  color,
  size = "default",
  className,
}: AppMarkProps) {
  const Icon = appIconComponent(id, name, icon);
  return (
    <span
      aria-hidden="true"
      data-size={size}
      className={cn("dispatch-app-mark", className)}
      style={appMarkColorStyle(id, name, color)}
    >
      <Icon />
    </span>
  );
}
