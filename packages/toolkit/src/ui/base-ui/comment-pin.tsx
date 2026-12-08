import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps } from "react";

import { partClassName } from "./part-class.js";

export interface CommentPinProps extends useRender.ComponentProps<"button"> {
  /** The thread has comments the viewer has not opened; fills with the brand. */
  unread?: boolean | undefined;
  /** The thread's card is open; draws a double ring. */
  selected?: boolean | undefined;
  resolved?: boolean | undefined;
  /** Its `CommentPeek` is open under it; the pin paints only its focus ring. */
  peeking?: boolean | undefined;
}

/**
 * A comment's marker on a canvas: overlapping avatars and a reply count in a
 * capsule whose bottom-start corner is square. Unread pins fill with the
 * brand, read ones sit on the raised surface.
 *
 * @import import { CommentPin, CommentPinAvatar, CommentPinCount } from "@agent-native/toolkit/ui/base-ui/comment-pin";
 */
function CommentPin({
  unread,
  selected,
  resolved,
  peeking,
  render,
  className,
  ...rest
}: CommentPinProps) {
  const state: ComponentProps<"button"> &
    Record<`data-${string}`, string | undefined> = {
    "data-unread": unread ? "" : undefined,
    "data-selected": selected ? "" : undefined,
    "data-resolved": resolved ? "" : undefined,
    "data-peeking": peeking ? "" : undefined,
  };
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        type: "button",
        className: partClassName("comment-pin", className) as string,
      },
      state,
      rest,
    ),
  });
}

/** One author's avatar, ringed in the pin's fill so overlapping ones separate. */
function CommentPinAvatar({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-pin-avatar", className) as string}
      {...rest}
    />
  );
}

/** The thread's comment count, after the avatars. */
function CommentPinCount({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-pin-count", className) as string}
      {...rest}
    />
  );
}

export { CommentPin, CommentPinAvatar, CommentPinCount };
