import { cn } from "@agent-native/toolkit/utils";
import type { HTMLAttributes, ReactElement, ReactNode } from "react";

export type ReviewCommentRowProps = {
  layout?: "thread" | "margin";
  avatar: ReactNode;
  name: ReactNode;
  wrapAuthor?: ((trigger: ReactElement) => ReactNode) | undefined;
  badge?: ReactNode;
  timestamp?: { label: string; title?: string; dateTime?: string };
  status?: ReactNode;
  actions?: ReactNode;
  revealActions?: "always" | "hover";
  footer?: ReactNode;
  headerClassName?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "name">;

export function ReviewCommentRow({
  layout = "thread",
  avatar,
  name,
  wrapAuthor,
  badge,
  timestamp,
  status,
  actions,
  revealActions = "always",
  children,
  footer,
  className,
  headerClassName,
  ...rest
}: ReviewCommentRowProps) {
  const margin = layout === "margin";
  const portrait = wrapAuthor
    ? wrapAuthor(
        <span
          tabIndex={-1}
          className="inline-flex rounded-full"
          data-comment-author-avatar
        >
          {avatar}
        </span>,
      )
    : avatar;
  const label = (
    <span
      title={margin && typeof name === "string" ? name : undefined}
      tabIndex={wrapAuthor ? 0 : undefined}
      data-comment-author-name={wrapAuthor ? "" : undefined}
      className={cn(
        margin && "min-w-0 max-w-max grow basis-15",
        "truncate text-sm font-semibold text-foreground",
        wrapAuthor &&
          "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {name}
    </span>
  );
  const author = (
    <>
      {wrapAuthor ? wrapAuthor(label) : label}
      {badge}
    </>
  );
  const header = (
    <div
      className={cn(
        "flex min-w-0",
        margin ? "min-h-7 items-start gap-1.5" : "items-center gap-2",
        headerClassName,
      )}
    >
      {!margin && portrait}
      <div
        className={cn(
          "flex min-w-0 flex-1",
          margin
            ? "flex-wrap items-center gap-x-1.5 py-1"
            : "items-baseline gap-2",
        )}
        data-comment-row-identity
      >
        {margin ? (
          author
        ) : (
          <span className="flex min-w-0 items-center gap-0.5">{author}</span>
        )}
        {timestamp?.label ? (
          <time
            className={cn(
              margin ? "min-w-0 truncate whitespace-nowrap" : "shrink-0",
              "text-sm text-muted-foreground",
            )}
            title={timestamp.title}
            dateTime={timestamp.dateTime}
          >
            {timestamp.label}
          </time>
        ) : null}
        {margin && status ? (
          <span className="flex min-w-0 gap-1 truncate text-xs text-muted-foreground">
            {status}
          </span>
        ) : (
          status
        )}
      </div>
      {actions && (margin || revealActions === "hover") ? (
        <div
          className={cn(
            "relative -me-1 flex shrink-0 items-center gap-0.5",
            revealActions === "hover" &&
              "invisible focus-within:visible group-hover/comment:visible group-focus-within/comment:visible has-[[data-state=open]]:visible pointer-coarse:visible",
          )}
          data-comment-row-actions
        >
          {actions}
        </div>
      ) : (
        actions
      )}
    </div>
  );
  const content = (
    <>
      {header}
      {children !== undefined && children !== null ? (
        <div
          className={
            margin
              ? "min-w-0 break-words text-sm leading-normal text-foreground"
              : "min-w-0 ps-8"
          }
        >
          {children}
        </div>
      ) : null}
      {margin && footer ? (
        <div className="mt-1.5 min-w-0">{footer}</div>
      ) : (
        footer
      )}
    </>
  );
  return (
    <div
      data-review-comment-row={layout}
      className={cn(
        "group/comment flex",
        margin ? "gap-2.5" : "min-w-0 flex-col gap-1 px-3 pt-3",
        className,
      )}
      {...rest}
    >
      {margin ? (
        <>
          <div className="flex h-7 w-7 shrink-0 items-center">{portrait}</div>
          <div className="min-w-0 flex-1">{content}</div>
        </>
      ) : (
        content
      )}
    </div>
  );
}
