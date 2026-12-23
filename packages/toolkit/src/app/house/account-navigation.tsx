import { IconChevronDown, IconUser } from "@tabler/icons-react";

import { Avatar, AvatarFallback, AvatarImage } from "../../ui/base-ui/avatar";
import { MenuGroupLabel, MenuTrigger } from "../../ui/base-ui/menu";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "../../ui/base-ui/navigation-menu";
import { Separator } from "../../ui/base-ui/separator";

export interface AccountNavigationProps {
  navigationLabel: string;
  label: string;
  image: string | null;
  className?: string;
  triggerClassName?: string;
}

/** Design's account link, placed inside the app's own Base UI Menu. */
export function AccountNavigation({
  navigationLabel,
  label,
  image,
  className,
  triggerClassName,
}: AccountNavigationProps) {
  const initials = label
    .split(/[ @._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase())
    .join("");
  return (
    <NavigationMenu
      className={className}
      orientation="vertical"
      aria-label={navigationLabel}
    >
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuLink
            className={triggerClassName}
            render={<MenuTrigger aria-label={label} />}
            leading={
              <Avatar>
                {image ? <AvatarImage src={image} alt="" /> : null}
                <AvatarFallback>
                  {initials || <IconUser size={14} />}
                </AvatarFallback>
              </Avatar>
            }
            trailing={<IconChevronDown aria-hidden="true" />}
          >
            {label}
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}

/** Non-interactive identity. The owning menu decides whether it is a profile action. */
export function AccountIdentity({
  caption,
  address,
}: {
  caption: string;
  address: string;
}) {
  return (
    <div className="min-w-0">
      <MenuGroupLabel>{caption}</MenuGroupLabel>
      <MenuGroupLabel className="truncate">{address}</MenuGroupLabel>
    </div>
  );
}

/** Match the inset on a medium Design toolbar without adding a second
 * toolbar or changing the account menu's keyboard navigation. */
export function AccountNavigationSeparator() {
  return (
    <Separator
      orientation="vertical"
      style={{
        alignSelf: "center",
        height: "calc(var(--control-height-3) - 2 * var(--space-1))",
        marginInline: "var(--space-1)",
        backgroundColor: "var(--line-subtle)",
      }}
    />
  );
}
