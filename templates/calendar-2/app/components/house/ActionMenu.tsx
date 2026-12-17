import {
  ContextMenu,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@/components/ui/base-ui/context-menu";
import * as Design from "@/components/ui/base-ui/menu";
import {
  forwardRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";

import * as LegacyContext from "@/components/ui/context-menu";
import * as Original from "@/components/ui/dropdown-menu";
import {
  isCalendarPhoneViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";

import { useCalendarHouseSurface, useIsHouseSkin } from "./kit";

export function DropdownMenu(
  props: ComponentProps<typeof Original.DropdownMenu>,
) {
  return useIsHouseSkin() ? (
    <Design.Menu {...props} loopFocus />
  ) : (
    <Original.DropdownMenu {...props} />
  );
}
export const DropdownMenuTrigger = forwardRef<
  HTMLButtonElement,
  ComponentProps<typeof Original.DropdownMenuTrigger>
>(({ children, asChild, ...props }, ref) =>
  useIsHouseSkin() ? (
    <Design.MenuTrigger
      {...props}
      ref={ref}
      render={asChild ? (children as ReactElement) : undefined}
    >
      {!asChild && children}
    </Design.MenuTrigger>
  ) : (
    <Original.DropdownMenuTrigger
      {...props}
      ref={ref}
      asChild={asChild ?? false}
    >
      {children}
    </Original.DropdownMenuTrigger>
  ),
);
DropdownMenuTrigger.displayName = "CalendarActionTrigger";

export function useMenuSurface() {
  const phone = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarPhoneViewport,
    () => false,
  );
  return {
    ...useCalendarHouseSurface("menu", "menu.surface"),
    "data-app-theme": "design",
    "data-calendar-action-menu": "",
    size: phone ? ("md" as const) : ("sm" as const),
    color: "gray" as const,
    variant: "soft" as const,
    collisionPadding: 8,
    render: (props, state) => (
      <div {...props} data-state={state.open ? "open" : "closed"} />
    ),
  } satisfies Design.MenuPopupProps & Record<string, unknown>;
}

type PopupProps = Pick<
  ComponentProps<typeof Original.DropdownMenuContent>,
  | "children"
  | "className"
  | "side"
  | "align"
  | "sideOffset"
  | "alignOffset"
  | "onCloseAutoFocus"
  | "onClick"
  | "onEscapeKeyDown"
  | "ref"
  | "onKeyDownCapture"
  | "onPointerDown"
  | "onPointerUp"
  | "collisionPadding"
  | "loop"
>;
export function menuDismissal({
  onCloseAutoFocus,
  onEscapeKeyDown,
}: Pick<PopupProps, "onCloseAutoFocus" | "onEscapeKeyDown">) {
  return {
    onKeyDown(event: React.KeyboardEvent) {
      if (event.key === "Escape") onEscapeKeyDown?.(event.nativeEvent);
    },
    finalFocus() {
      if (!onCloseAutoFocus) return true;
      const event = new Event("closeautofocus", { cancelable: true });
      onCloseAutoFocus(event);
      return !event.defaultPrevented;
    },
  };
}

export function DropdownMenuContent(props: PopupProps) {
  const surface = useMenuSurface();
  if (!useIsHouseSkin()) return <Original.DropdownMenuContent {...props} />;
  const {
    onCloseAutoFocus,
    onEscapeKeyDown,
    side,
    sideOffset,
    loop: _loop,
    ...rest
  } = props;
  const compact = surface.size === "sm";
  return (
    <Design.MenuPopup
      {...surface}
      {...rest}
      side={!compact && (side === "right" || side === "left") ? "bottom" : side}
      sideOffset={Math.max(4, sideOffset ?? 4)}
      {...menuDismissal({ onCloseAutoFocus, onEscapeKeyDown })}
    />
  );
}

type ItemProps = ComponentProps<typeof Original.DropdownMenuItem>;
export const DropdownMenuItem = forwardRef<HTMLDivElement, ItemProps>(
  (props, ref) => {
    if (!useIsHouseSkin())
      return <Original.DropdownMenuItem {...props} ref={ref} />;
    const {
      onSelect,
      children,
      asChild,
      inset: _inset,
      color: _color,
      ...rest
    } = props;
    if (asChild)
      return (
        <Design.MenuLinkItem render={children as ReactElement} closeOnClick />
      );
    const danger = props.className?.includes("destructive");
    return (
      <Design.MenuItem
        {...rest}
        ref={ref}
        {...(danger ? { color: "danger" as const } : {})}
        onClick={(event) => onSelect?.(event.nativeEvent)}
      >
        {children}
      </Design.MenuItem>
    );
  },
);
DropdownMenuItem.displayName = "CalendarActionItem";

export function DropdownMenuCheckboxItem(
  props: ComponentProps<typeof Original.DropdownMenuCheckboxItem>,
) {
  if (!useIsHouseSkin())
    return <Original.DropdownMenuCheckboxItem {...props} />;
  const { checked, onCheckedChange, children, onSelect, className, disabled } =
    props;
  return (
    <Design.MenuCheckboxItem
      checked={checked === true}
      onCheckedChange={onCheckedChange}
      className={className}
      disabled={disabled}
      onClick={(event) => onSelect?.(event.nativeEvent)}
      closeOnClick={!onCheckedChange}
    >
      {children}
    </Design.MenuCheckboxItem>
  );
}

export function DropdownMenuRadioGroup(props: {
  value?: string;
  onValueChange?: (value: string) => void;
  children?: ReactNode;
  className?: string;
}) {
  return useIsHouseSkin() ? (
    <Design.MenuRadioGroup {...props} />
  ) : (
    <Original.DropdownMenuRadioGroup {...props} />
  );
}
export function DropdownMenuRadioItem(
  props: Pick<
    ComponentProps<typeof Original.DropdownMenuRadioItem>,
    "children" | "value" | "className" | "indicator" | "aria-label" | "disabled"
  >,
) {
  return useIsHouseSkin() ? (
    <Design.MenuRadioItem {...props} closeOnClick />
  ) : (
    <Original.DropdownMenuRadioItem {...props} />
  );
}
export function DropdownMenuSeparator(props: { className?: string }) {
  return useIsHouseSkin() ? (
    <Design.MenuSeparator {...props} />
  ) : (
    <Original.DropdownMenuSeparator {...props} />
  );
}
export function DropdownMenuShortcut(
  props: ComponentProps<typeof Original.DropdownMenuShortcut>,
) {
  return useIsHouseSkin() ? (
    <Design.MenuShortcut {...props} />
  ) : (
    <Original.DropdownMenuShortcut {...props} />
  );
}
export function DropdownMenuSub(props: { children?: ReactNode }) {
  return useIsHouseSkin() ? (
    <Design.MenuSubmenuRoot {...props} />
  ) : (
    <Original.DropdownMenuSub {...props} />
  );
}
export function DropdownMenuSubTrigger(
  props: Pick<ItemProps, "children" | "className" | "disabled">,
) {
  return useIsHouseSkin() ? (
    <Design.MenuSubmenuTrigger {...props} />
  ) : (
    <Original.DropdownMenuSubTrigger {...props} />
  );
}
export function DropdownMenuSubContent(
  props: Pick<
    ComponentProps<typeof Original.DropdownMenuSubContent>,
    "onPointerDown" | "onPointerUp" | "onClick" | "collisionPadding"
  > & {
    children?: ReactNode;
    className?: string;
  },
) {
  const { size, color, variant, ...surface } = useMenuSurface();
  return useIsHouseSkin() ? (
    <Design.MenuSubmenuPopup {...surface} {...props} />
  ) : (
    <Original.DropdownMenuSubContent {...props} />
  );
}
export function DropdownMenuGroup(props: {
  children?: ReactNode;
  className?: string;
}) {
  return useIsHouseSkin() ? (
    <Design.MenuGroup {...props} />
  ) : (
    <Original.DropdownMenuGroup {...props} />
  );
}

// A context click and the visible ellipsis share CalendarRowMenuBody.
export function RowContext({
  target,
  disabled = false,
  children,
}: {
  target: ReactElement;
  disabled?: boolean;
  children: ReactNode;
}) {
  const surface = useMenuSurface();
  if (!useIsHouseSkin())
    return (
      <LegacyContext.ContextMenu>
        <LegacyContext.ContextMenuTrigger asChild disabled={disabled}>
          {target}
        </LegacyContext.ContextMenuTrigger>
        <LegacyContext.ContextMenuContent className="w-80">
          {children}
        </LegacyContext.ContextMenuContent>
      </LegacyContext.ContextMenu>
    );
  if (disabled) return target;
  return (
    <ContextMenu>
      <ContextMenuTrigger render={target} />
      <ContextMenuPopup {...surface} className="w-80">
        {children}
      </ContextMenuPopup>
    </ContextMenu>
  );
}
