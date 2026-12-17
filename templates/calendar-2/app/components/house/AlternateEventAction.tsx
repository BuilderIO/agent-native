import { IconButton } from "@/components/ui/base-ui/button";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
} from "@/components/ui/base-ui/menu";
import { IconChevronDown } from "@tabler/icons-react";

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

import { useIsHouseSkin, useCalendarHouseSurface } from "./kit";

export function AlternateEventAction({
  label,
  hint,
  disabled,
  onSelect,
  children,
  destructive = false,
}: {
  label: string;
  hint: string | undefined;
  disabled: boolean;
  onSelect: () => void;
  children: React.ReactNode;
  destructive?: boolean;
}) {
  const house = useIsHouseSkin();
  const surface = useCalendarHouseSurface("menu", "menu.surface");
  const trigger = {
    "aria-label": label,
    title: hint,
    disabled,
    type: "button" as const,
    className: "calendar-guest-updates-send-menu rounded-l-none rounded-r-md",
    children: <IconChevronDown size={15} aria-hidden="true" />,
  };
  if (!house)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button {...trigger} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            disabled={disabled}
            title={hint}
            onSelect={onSelect}
          >
            {children}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  return (
    <Menu>
      <MenuTrigger
        render={
          <IconButton
            {...trigger}
            size="lg"
            color={destructive ? "danger" : "accent"}
          />
        }
      />
      <MenuPopup
        {...surface}
        data-app-theme="design"
        data-calendar-action-menu=""
        align="end"
        size="sm"
        variant="soft"
        color="gray"
      >
        <MenuItem disabled={disabled} title={hint} onClick={onSelect}>
          {children}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
