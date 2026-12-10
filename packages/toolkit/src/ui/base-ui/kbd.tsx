import { type KbdOwnProps, kbdProps } from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { splitProps } from "./props.js";

export interface KbdProps
  extends useRender.ComponentProps<"kbd">, KbdOwnProps {}

/**
 * A keyboard shortcut, as Radix Themes' Kbd. One Kbd holds a whole shortcut,
 * such as ⇧⌘P.
 *
 * @import import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
 */
function Kbd(props: KbdProps) {
  const [attributes, { render, ...rest }] = splitProps(kbdProps, props);
  return useRender({
    defaultTagName: "kbd",
    render,
    props: mergeProps<"kbd">({ className: "kbd", ...attributes }, rest),
  });
}

export interface KbdListProps extends useRender.ComponentProps<"ul"> {}

/**
 * Rows of an action and its shortcut, one KbdListItem each.
 *
 * @import import { KbdList, KbdListItem, KbdListKeys, KbdListOr } from "@agent-native/toolkit/ui/base-ui/kbd";
 */
function KbdList({ render, ...props }: KbdListProps) {
  return useRender({
    defaultTagName: "ul",
    render,
    props: mergeProps<"ul">({ className: "kbd-list" }, props),
  });
}

export interface KbdListItemProps extends useRender.ComponentProps<"li"> {
  /** The action's name, at the row's start. */
  label: React.ReactNode;
}

/** One action: its name, then its shortcuts as children (see KbdListKeys). */
function KbdListItem({ render, label, children, ...props }: KbdListItemProps) {
  return useRender({
    defaultTagName: "li",
    render,
    props: mergeProps<"li">(
      {
        className: "kbd-list-item",
        children: (
          <>
            <span className="kbd-list-label">{label}</span>
            {children}
          </>
        ),
      },
      props,
    ),
  });
}

/** The shortcuts of one row; put KbdListOr between alternatives. */
function KbdListKeys({ render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: "kbd-list-keys" }, props),
  });
}

/** The muted connector between two alternative shortcuts, such as "or". */
function KbdListOr({ render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: "kbd-list-or" }, props),
  });
}

export { Kbd, KbdList, KbdListItem, KbdListKeys, KbdListOr };
