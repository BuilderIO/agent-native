import type { ComponentPropsWithoutRef, ReactNode } from "react";

import "./CalendarEventPopoverRail.css";

type PopoverRailRowTag = "div" | "section";

export function PopoverRailRow<T extends PopoverRailRowTag = "div">({
  as,
  icon,
  align = "center",
  divided = false,
  className,
  iconClassName,
  contentClassName,
  children,
  ...rest
}: {
  as?: T;
  icon?: ReactNode;
  align?: "center" | "start";
  divided?: boolean;
  className?: string;
  iconClassName?: string;
  contentClassName?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "children" | "className">) {
  const Tag: PopoverRailRowTag = as ?? "div";
  const classes = [
    "calendar-popover-rail-row",
    align === "start" ? "calendar-popover-rail-row--start" : null,
    divided ? "calendar-popover-rail-row--divided" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const hasIcon = icon !== undefined && icon !== null && icon !== false;
  return (
    <Tag
      {...(rest as ComponentPropsWithoutRef<"div">)}
      className={classes}
      data-popover-rail-row=""
    >
      <span
        className={[
          "calendar-popover-rail-icon",
          hasIcon ? null : "calendar-popover-rail-icon--empty",
          iconClassName,
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden={hasIcon ? undefined : "true"}
        data-popover-rail-gutter=""
      >
        {icon}
      </span>
      <div
        className={["calendar-popover-rail-content", contentClassName]
          .filter(Boolean)
          .join(" ")}
        data-popover-rail-content=""
      >
        {children}
      </div>
    </Tag>
  );
}
