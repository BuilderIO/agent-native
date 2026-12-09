import { cn } from "@agent-native/toolkit/utils";
import type { ReactNode } from "react";

import { Badge } from "../../../../ui/base-ui/badge.js";
import { Item, ItemMedia } from "../../../../ui/base-ui/item.js";

export function ActionCard({
  icon,
  title,
  detail,
  status,
  action,
  className,
  embedded = false,
}: {
  icon: ReactNode;
  title: string;
  detail?: string;
  status: string;
  action?: ReactNode;
  className?: string;
  embedded?: boolean;
}) {
  return (
    <Item
      variant={embedded ? "ghost" : "outline"}
      data-action-card
      className={cn("min-w-0 flex-wrap", className)}
    >
      <ItemMedia framed>{icon}</ItemMedia>
      <div className="min-w-0 flex-[1_1_10rem]">
        <div className="flex min-w-0 items-center gap-2">
          <p
            className="min-w-0 flex-1 truncate text-sm font-medium"
            title={title}
          >
            {title}
          </p>
          <span className="min-w-0 max-w-[45%]">
            <Badge color="gray" className="max-w-full">
              <span className="truncate whitespace-nowrap" title={status}>
                {status}
              </span>
            </Badge>
          </span>
        </div>
        {detail ? (
          <p className="truncate text-xs text-fg-muted" title={detail}>
            {detail}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="ms-auto max-w-full shrink-0" data-action-card-action>
          {action}
        </div>
      ) : null}
    </Item>
  );
}
