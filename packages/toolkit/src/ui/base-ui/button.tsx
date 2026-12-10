import {
  type ButtonLinkOwnProps,
  buttonLinkProps,
  type ButtonOwnProps,
  buttonProps,
} from "@agent-native/design-system";
import { Button as BaseButton } from "@base-ui/react/button";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { swappable } from "../../design-system/primitives.js";
import { cn } from "../../utils.js";
import { labelChildren } from "./button-label.js";
import { splitProps } from "./props.js";

export interface ButtonState extends BaseButton.State {
  loading: boolean;
}

export interface ButtonProps
  extends
    Omit<BaseButton.Props, "color" | "className" | "style" | "render">,
    ButtonOwnProps {
  className?: string | ((state: ButtonState) => string | undefined) | undefined;
  style?:
    | React.CSSProperties
    | ((state: ButtonState) => React.CSSProperties | undefined)
    | undefined;
  render?: useRender.ComponentProps<"button", ButtonState>["render"];
}

export type IconButtonProps = ButtonProps;

type AnchorProps = Omit<
  useRender.ComponentProps<"a">,
  "color" | "href" | "ref" | "render"
>;

export type ButtonLinkProps = AnchorProps &
  ButtonLinkOwnProps &
  (
    | { href: string; render?: undefined }
    | {
        href?: string;
        render: NonNullable<useRender.ComponentProps<"a">["render"]>;
      }
  );

export type IconButtonLinkProps = ButtonLinkProps;

function createButton(part: "button" | "icon-button", displayName: string) {
  const component = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (props, ref) => {
      const [attributes, { className, style, render, disabled, ...rest }] =
        splitProps(buttonProps, props);
      const loading = props.loading === true;
      const state: ButtonState = {
        disabled: disabled === true || loading,
        loading,
      };
      return (
        <BaseButton
          ref={ref}
          {...rest}
          {...attributes}
          className={cn(
            part,
            typeof className === "function" ? className(state) : className,
          )}
          style={typeof style === "function" ? style(state) : style}
          render={
            typeof render === "function"
              ? (props) => render(props, state)
              : render
          }
          disabled={state.disabled}
          aria-busy={loading || rest["aria-busy"]}
        >
          {part === "button" ? labelChildren(rest.children) : rest.children}
        </BaseButton>
      );
    },
  );
  component.displayName = displayName;
  return component;
}

function createButtonLink(part: "button" | "icon-button", displayName: string) {
  const component = React.forwardRef<HTMLAnchorElement, ButtonLinkProps>(
    ({ render, className, children, ...props }, ref) => {
      const [attributes, rest] = splitProps(buttonLinkProps, props);
      return useRender({
        defaultTagName: "a",
        render,
        ref,
        props: mergeProps<"a">(rest, attributes, {
          className: cn(part, className),
          children: part === "button" ? labelChildren(children) : children,
        }),
      });
    },
  );
  component.displayName = displayName;
  return component;
}

/**
 * A button that runs an action: Base UI's Button with Radix Themes' sizes,
 * variants and colors. Icons go in the children, beside the label.
 *
 * @import import { Button } from "@agent-native/toolkit/ui/base-ui/button";
 */
const Button = swappable("Button", createButton("button", "Button"));

/**
 * A square button that holds only an icon, named by its `aria-label`. It is
 * the Button in every other way.
 *
 * @import import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
 */
const IconButton = swappable(
  "IconButton",
  createButton("icon-button", "IconButton"),
);

/**
 * A link that looks like a Button: an `<a href>` that keeps its link role, so
 * screen readers list it with links and it opens in a new tab like any link.
 * Render a router link through `render`. It takes Button's look but not
 * `loading` or `disabled`, which a link has no meaning for.
 *
 * @import import { ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
 */
const ButtonLink = swappable(
  "ButtonLink",
  createButtonLink("button", "ButtonLink"),
);

/**
 * An Icon Button that is a link, named by its `aria-label`. It is the
 * ButtonLink in every other way.
 *
 * @import import { IconButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
 */
const IconButtonLink = swappable(
  "IconButtonLink",
  createButtonLink("icon-button", "IconButtonLink"),
);

export { Button, ButtonLink, IconButton, IconButtonLink };
