import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps } from "react";

import { partClassName } from "./part-class.js";

export interface ThreadRowListProps extends ComponentProps<"ul"> {}

/**
 * The list a column of thread rows sits in.
 *
 * @import import { ThreadRowList, ThreadRow, ThreadRowHeader, ThreadRowMedia, ThreadRowIndicator, ThreadRowMeta, ThreadRowBody, ThreadRowFooter } from "@agent-native/toolkit/ui/base-ui/thread-row";
 */
function ThreadRowList({ className, ...rest }: ThreadRowListProps) {
  return (
    <ul
      className={partClassName("thread-row-list", className) as string}
      {...rest}
    />
  );
}

export interface ThreadRowProps extends useRender.ComponentProps<"button"> {
  /** Tints the row, for the thread that is open. */
  selected?: boolean | undefined;
  unread?: boolean | undefined;
}

/**
 * One comment thread in a list: avatars, a meta line, a clamped preview and a
 * replies line. It renders a button; pass `render` to make it a link.
 */
function ThreadRow({
  selected,
  unread,
  render,
  className,
  ...rest
}: ThreadRowProps) {
  const state: ComponentProps<"button"> &
    Record<`data-${string}`, string | undefined> = {
    "data-selected": selected ? "" : undefined,
    "data-unread": unread ? "" : undefined,
  };
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        type: "button",
        className: partClassName("thread-row", className) as string,
      },
      state,
      rest,
    ),
  });
}

function slot(part: string) {
  return function Slot({ className, ...rest }: ComponentProps<"span">) {
    return (
      <span className={partClassName(part, className) as string} {...rest} />
    );
  };
}

/** The line that holds the avatars and the indicator. */
const ThreadRowHeader = slot("thread-row-header");
/** Overlapping avatars of the people in the thread. */
const ThreadRowMedia = slot("thread-row-media");
/** The author first, then the time and place, on one line. */
const ThreadRowMeta = slot("thread-row-meta");
/** The comment, clamped to two lines. */
const ThreadRowBody = slot("thread-row-body");
/** The replies count, then who answered last. Its first child is the count. */
const ThreadRowFooter = slot("thread-row-footer");

export interface ThreadRowIndicatorProps extends ComponentProps<"span"> {
  /** Draws the unread dot; without it the indicator holds its children. */
  dot?: boolean | undefined;
}

/** The end of the header: an unread dot, or a status icon. */
function ThreadRowIndicator({
  dot,
  className,
  ...rest
}: ThreadRowIndicatorProps) {
  return (
    <span
      className={partClassName("thread-row-indicator", className) as string}
      data-dot={dot ? "" : undefined}
      {...rest}
    />
  );
}

export {
  ThreadRow,
  ThreadRowBody,
  ThreadRowFooter,
  ThreadRowHeader,
  ThreadRowIndicator,
  ThreadRowList,
  ThreadRowMedia,
  ThreadRowMeta,
};
