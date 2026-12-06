import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps } from "react";

import { partClassName } from "./part-class.js";

export interface CommentPeekProps extends useRender.ComponentProps<"div"> {
  /** Shown. The owner sets it from hover and keyboard focus on the pin. */
  open?: boolean | undefined;
  /** Grow toward the inline end instead of away from it, for a pin near the edge. */
  alignEnd?: boolean | undefined;
  /** Grow downward instead of up, for a pin near the top edge. */
  below?: boolean | undefined;
}

/**
 * A comment pin's preview card: the thread's first comment, opened out of the
 * pin's capsule. Place it inside the pin's positioned wrapper and point the
 * pin's `aria-describedby` at it.
 *
 * @import import { CommentPeek, CommentPeekHeader, CommentPeekAvatar, CommentPeekAuthor, CommentPeekTime, CommentPeekBody } from "@agent-native/toolkit/ui/base-ui/comment-peek";
 */
function CommentPeek({
  open,
  alignEnd,
  below,
  render,
  className,
  ...rest
}: CommentPeekProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        role: "tooltip",
        className: partClassName("comment-peek", className) as string,
      },
      {
        "data-open": open ? "" : undefined,
        "data-align-end": alignEnd ? "" : undefined,
        "data-below": below ? "" : undefined,
      } as ComponentProps<"div">,
      rest,
    ),
  });
}

function CommentPeekHeader({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-header", className) as string}
      {...rest}
    />
  );
}

function CommentPeekAvatar({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-avatar", className) as string}
      {...rest}
    />
  );
}

function CommentPeekAuthor({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-author", className) as string}
      {...rest}
    />
  );
}

function CommentPeekTime({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-time", className) as string}
      {...rest}
    />
  );
}

/** The comment, clamped to two lines. */
function CommentPeekBody({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-body", className) as string}
      {...rest}
    />
  );
}

export {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekAvatar,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekTime,
};
