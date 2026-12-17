import { useHousePortalSurface } from "@agent-native/toolkit/app/house";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuCheckboxItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuSubmenuPopup,
} from "@/components/ui/base-ui/menu";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck } from "@tabler/icons-react";
import type {
  ComponentProps,
  KeyboardEvent,
  ReactElement,
  ReactNode,
} from "react";

import { CALENDAR_HOUSE_APP_ID, useHousePart } from "@/components/house/kit";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";

type Row = {
  children: ReactNode;
  className?: string | undefined;
  onSelect?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  "aria-current"?: "true";
  "aria-label"?: string | undefined;
};
type Choice = Row & { value: string; checked: boolean; onSelect: () => void };
type Flag = Pick<Row, "children" | "trailing"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};
type Popup = {
  children: ReactNode;
  className?: string;
  align?: "start" | "end";
  side?: "top" | "bottom";
  sideOffset?: number;
  collisionPadding?: number;
  "aria-label"?: string;
};

// The calendar keyboard controller checks data-state before handling Escape.
// Calendar's modal dropdown also keeps Tab and Shift+Tab inside the menu.
const renderPopup: ComponentProps<typeof MenuPopup>["render"] = (
  props,
  state,
) => <div {...props} data-state={state.open ? "open" : "closed"} />;

function useToolbarPopup() {
  return {
    ...useHousePortalSurface("menu", CALENDAR_HOUSE_APP_ID, "design"),
    ...useHousePart("menu.surface"),
    render: renderPopup,
    className: "calendar-house-toolbar-menu",
    onKeyDown(event: KeyboardEvent) {
      if (event.key === "Tab") event.preventDefault();
    },
  };
}

// Use the same actions and checked values for both presentations.
export const houseToolbarMenu = {
  Root: ({
    children,
    ...props
  }: {
    children: ReactNode;
    open?: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <Menu loopFocus={false} {...props}>
      {children}
    </Menu>
  ),
  Trigger: ({ children }: { children: ReactElement }) => (
    <MenuTrigger render={children} />
  ),
  Popup: function ToolbarPopup({ className, ...props }: Popup) {
    const surface = useToolbarPopup();
    return (
      <MenuPopup
        {...surface}
        {...props}
        className={cn(surface.className, className)}
        size="sm"
        variant="soft"
        color="gray"
      />
    );
  },
  Group: MenuGroup,
  RadioGroup: MenuRadioGroup,
  Radio: ({ value, onSelect, children, trailing }: Choice) => (
    <MenuRadioItem
      value={value}
      indicator="check"
      closeOnClick
      onClick={onSelect}
      trailing={trailing}
    >
      {children}
    </MenuRadioItem>
  ),
  Item: ({ onSelect, ...props }: Row) => (
    <MenuItem {...props} onClick={onSelect} />
  ),
  Checkbox: ({ children, ...props }: Flag) => (
    <MenuCheckboxItem {...props} closeOnClick>
      {children}
    </MenuCheckboxItem>
  ),
  Separator: MenuSeparator,
  Shortcut: MenuShortcut,
  Sub: ({ children }: { children: ReactNode }) => (
    <MenuSubmenuRoot loopFocus={false} closeParentOnEsc>
      {children}
    </MenuSubmenuRoot>
  ),
  // Reopening under a stationary cursor emits mouseenter. Keep keyboard
  // focus on the first choice until the pointer actually moves.
  SubTrigger: ({ children }: { children: ReactNode }) => (
    <MenuSubmenuTrigger onMouseEnter={(event) => event.preventBaseUIHandler()}>
      {children}
    </MenuSubmenuTrigger>
  ),
  SubPopup: function ToolbarSubmenu({ children }: { children: ReactNode }) {
    return (
      <MenuSubmenuPopup {...useToolbarPopup()}>{children}</MenuSubmenuPopup>
    );
  },
};

export const defaultToolbarMenu = {
  Root: DropdownMenu,
  Trigger: ({ children }: { children: ReactElement }) => (
    <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
  ),
  Popup: DropdownMenuContent,
  Group: DropdownMenuGroup,
  RadioGroup: ({ children }: { children: ReactNode; value: string | null }) => (
    <DropdownMenuGroup>{children}</DropdownMenuGroup>
  ),
  Radio: ({ children, checked, onSelect, trailing }: Choice) => (
    <DropdownMenuItem
      role="menuitemradio"
      aria-checked={checked}
      onSelect={onSelect}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">
        {checked ? <IconCheck size={16} /> : null}
      </span>
      {children}
      {trailing}
    </DropdownMenuItem>
  ),
  Item: ({ leading, children, trailing, ...props }: Row) => (
    <DropdownMenuItem {...props}>
      {leading}
      {children}
      {trailing}
    </DropdownMenuItem>
  ),
  Checkbox: ({ children, trailing, onCheckedChange, ...props }: Flag) => (
    <DropdownMenuCheckboxItem
      {...props}
      onCheckedChange={(checked) => onCheckedChange(checked === true)}
    >
      {children}
      {trailing}
    </DropdownMenuCheckboxItem>
  ),
  Separator: DropdownMenuSeparator,
  Shortcut: DropdownMenuShortcut,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubPopup: DropdownMenuSubContent,
};
