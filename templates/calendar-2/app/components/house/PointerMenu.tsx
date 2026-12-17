import {
  ContextMenu as Root,
  ContextMenuPopup,
  ContextMenuTrigger as Trigger,
} from "@/components/ui/base-ui/context-menu";
import { forwardRef, type ComponentProps, type ReactElement } from "react";

import * as Original from "@/components/ui/context-menu";

import {
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  useMenuSurface,
  menuDismissal,
} from "./ActionMenu";
import { useIsHouseSkin } from "./kit";

// Grid, search and time-zone menus keep their controlled open state and
// continue to hand focus to the editor or picker when an action opens it.
export function ContextMenu(
  props: ComponentProps<typeof Original.ContextMenu>,
) {
  return useIsHouseSkin() ? (
    <Root {...props} loopFocus />
  ) : (
    <Original.ContextMenu {...props} />
  );
}

export const ContextMenuTrigger = forwardRef<
  HTMLSpanElement,
  ComponentProps<typeof Original.ContextMenuTrigger>
>((props, ref) => {
  if (!useIsHouseSkin())
    return <Original.ContextMenuTrigger ref={ref} {...props} />;
  const { asChild, children, ...rest } = props;
  return (
    <Trigger
      {...rest}
      render={asChild ? (children as ReactElement) : <span ref={ref} />}
    />
  );
});
ContextMenuTrigger.displayName = "CalendarContextTrigger";

export function ContextMenuContent(
  props: Pick<
    ComponentProps<typeof Original.ContextMenuContent>,
    | "onCloseAutoFocus"
    | "onEscapeKeyDown"
    | "onFocusCapture"
    | "onPointerUpCapture"
    | "className"
    | "style"
    | "ref"
    | "children"
  >,
) {
  const surface = useMenuSurface();
  if (!useIsHouseSkin()) return <Original.ContextMenuContent {...props} />;
  const { onCloseAutoFocus, onEscapeKeyDown, ...rest } = props;
  return (
    <ContextMenuPopup
      {...surface}
      {...rest}
      {...menuDismissal({ onCloseAutoFocus, onEscapeKeyDown })}
    />
  );
}
export function ContextMenuItem(
  props: ComponentProps<typeof Original.ContextMenuItem>,
) {
  return useIsHouseSkin() ? (
    <DropdownMenuItem {...props} />
  ) : (
    <Original.ContextMenuItem {...props} />
  );
}
export function ContextMenuGroup(
  props: Pick<ComponentProps<typeof Original.ContextMenuGroup>, "children">,
) {
  return useIsHouseSkin() ? (
    <DropdownMenuGroup {...props} />
  ) : (
    <Original.ContextMenuGroup {...props} />
  );
}
export function ContextMenuSeparator() {
  return useIsHouseSkin() ? (
    <DropdownMenuSeparator />
  ) : (
    <Original.ContextMenuSeparator />
  );
}
export function ContextMenuShortcut(
  props: ComponentProps<typeof Original.ContextMenuShortcut>,
) {
  return useIsHouseSkin() ? (
    <DropdownMenuShortcut {...props} />
  ) : (
    <Original.ContextMenuShortcut {...props} />
  );
}
