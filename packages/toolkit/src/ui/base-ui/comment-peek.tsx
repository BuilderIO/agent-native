import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
} from "react";

import { partClassName } from "./part-class.js";

export interface CommentPeekProps extends ComponentProps<"div"> {
  /** Shown. The owner sets it from hover and keyboard focus on the pin. */
  open?: boolean | undefined;
  /** The thread has comments the viewer has not opened; matches the pin's brand fill. */
  unread?: boolean | undefined;
  /** The pin's rendered size, so the closed frame is exactly the pin. */
  pinSize?: { width: number; height: number } | undefined;
  /**
   * Grow up and toward the inline start instead, from the pin's bottom-end
   * corner, for a pin with no room past it and no canvas to pan.
   */
  alignEnd?: boolean | undefined;
}

/**
 * A comment pin's hover state: the pin's own frame grows up and toward the
 * inline end to show the thread's first comment. Render it over the pin with
 * its bottom-start corner on the pin's, and point the pin's
 * `aria-describedby` at it.
 *
 * @import import { CommentPeek, CommentPeekAvatars, CommentPeekAvatar, CommentPeekHeader, CommentPeekAuthor, CommentPeekTime, CommentPeekBody, CommentPeekMeta } from "@agent-native/toolkit/ui/base-ui/comment-peek";
 */
function CommentPeek({
  open,
  unread,
  pinSize,
  alignEnd,
  className,
  style,
  children,
  ...rest
}: CommentPeekProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(false);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    if (!root || !content) return;
    const measure = () => {
      root.style.setProperty(
        "--comment-peek-width",
        `${content.offsetWidth}px`,
      );
      root.style.setProperty(
        "--comment-peek-height",
        `${content.offsetHeight}px`,
      );
    };
    measure();
    window.getComputedStyle(content).getPropertyValue("translate");
    setMeasured(true);
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);
  const pinStyle = pinSize
    ? ({
        "--comment-peek-pin-width": `${pinSize.width}px`,
        "--comment-peek-pin-height": `${pinSize.height}px`,
      } as CSSProperties)
    : undefined;
  return (
    <div
      ref={rootRef}
      role="tooltip"
      className={partClassName("comment-peek", className) as string}
      data-open={open && measured ? "" : undefined}
      data-measured={measured ? "" : undefined}
      data-unread={unread ? "" : undefined}
      data-align-end={alignEnd ? "" : undefined}
      style={{ ...pinStyle, ...style }}
      {...rest}
    >
      <div className="comment-peek-frame">
        <div ref={contentRef} className="comment-peek-content">
          {children}
        </div>
      </div>
    </div>
  );
}

/** The thread's authors, overlapping as on the pin. */
function CommentPeekAvatars({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-avatars", className) as string}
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

function CommentPeekHeader({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-header", className) as string}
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

/** A muted line under the comment, such as the reply count. */
function CommentPeekMeta({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={partClassName("comment-peek-meta", className) as string}
      {...rest}
    />
  );
}

export {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekAvatar,
  CommentPeekAvatars,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekMeta,
  CommentPeekTime,
};
