import {
  type ToolHintOwnProps,
  toolHintProps,
} from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { Kbd } from "./kbd.js";
import { partClassName } from "./part-class.js";
import { splitProps } from "./props.js";

export interface ToolHintProps
  extends useRender.ComponentProps<"div">, ToolHintOwnProps {}

/**
 * The bar a canvas shows while a tool is armed: the tool's name, one line
 * saying what to do, the keys that finish or leave it, and the tool's own
 * action. It is the same bar in the same place for every tool; the caller
 * positions it.
 *
 * @import import { ToolHint, ToolHintLabel, ToolHintText, ToolHintKeys, ToolHintKey, ToolHintActions } from "@agent-native/toolkit/ui/base-ui/tool-hint";
 */
function ToolHint({ className, ...allProps }: ToolHintProps) {
  const [attributes, { render, ...props }] = splitProps(
    toolHintProps,
    allProps,
  );
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: partClassName("tool-hint", className) as string,
        role: "status",
        ...attributes,
      },
      props,
    ),
  });
}

export interface ToolHintLeadProps extends useRender.ComponentProps<"span"> {
  /** Draws the accent dot instead of an initial. */
  dot?: boolean;
}

/**
 * Who or what the bar is about, before its label: one initial, filled from
 * `--tool-hint-lead-fill`, or the accent dot.
 */
function ToolHintLead({ render, dot, ...props }: ToolHintLeadProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(
      {
        className: "tool-hint-lead",
        "aria-hidden": true,
        ...(dot ? { "data-dot": "" } : {}),
      },
      props,
    ),
  });
}

/** The active tool's name. */
function ToolHintLabel({ render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: "tool-hint-label" }, props),
  });
}

/** One line saying what to do with the tool. */
function ToolHintText({ render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: "tool-hint-text" }, props),
  });
}

/** The keys that finish or leave the tool; one ToolHintKey each. */
function ToolHintKeys({ render, ...props }: useRender.ComponentProps<"span">) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">({ className: "tool-hint-keys" }, props),
  });
}

export interface ToolHintKeyProps extends useRender.ComponentProps<"span"> {
  /** The key's name, drawn as a Kbd: "Esc", "Enter". */
  keys: React.ReactNode;
}

/** A key and what it does, which is the children. */
function ToolHintKey({ render, keys, children, ...props }: ToolHintKeyProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(
      {
        className: "tool-hint-key",
        children: (
          <>
            <Kbd variant="soft">{keys}</Kbd>
            {children}
          </>
        ),
      },
      props,
    ),
  });
}

/** The tool's own action, such as a Done Button. */
function ToolHintActions({
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">({ className: "tool-hint-actions" }, props),
  });
}

export {
  ToolHint,
  ToolHintActions,
  ToolHintKey,
  ToolHintKeys,
  ToolHintLabel,
  ToolHintLead,
  ToolHintText,
};
