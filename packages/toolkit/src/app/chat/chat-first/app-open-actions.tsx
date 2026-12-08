import {
  IconAppWindow,
  IconArrowUpRight,
  IconChevronDown,
  IconExternalLink,
  IconPlus,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button, ButtonLink, IconButton } from "../../../ui/base-ui/button.js";
import {
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuTrigger,
} from "../../../ui/base-ui/menu.js";
import { cn } from "../../../utils.js";

export const APP_ACTION_MENU_CONTENT_CLASS = "w-48";

export interface AppOpenActionLabels {
  addApp: string;
  openApp: string;
  openAppAccessible?: string;
  openInline: string;
  openInNewTab: string;
  moreOptions?: string;
}

export interface AppOpenActionMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
}

const DEFAULT_LABELS: AppOpenActionLabels = {
  addApp: "Add app",
  openApp: "Open app",
  openInline: "Open inline",
  openInNewTab: "Open in new tab",
};

export function AppOpenActions({
  name,
  href,
  target,
  rel,
  labels: labelOverrides,
  onAddApp,
  onOpen,
  onOpenInline,
  showInlineOption = false,
  showNewTabOption = false,
  menuItems,
  external = false,
  className,
}: {
  name: string;
  href?: string | null;
  target?: "_blank";
  rel?: string;
  labels?: Partial<AppOpenActionLabels>;
  onAddApp?: () => void;
  onOpen?: () => void;
  onOpenInline?: () => void;
  showInlineOption?: boolean;
  showNewTabOption?: boolean;
  menuItems?: readonly AppOpenActionMenuItem[];
  /** Marks an app that opens outside this one. */
  external?: boolean;
  className?: string;
}) {
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const hasMenu =
    Boolean(onAddApp) ||
    Boolean(href && ((showInlineOption && onOpenInline) || showNewTabOption)) ||
    Boolean(menuItems?.length);
  const primary = {
    className: "app-open-actions__primary",
    "aria-label": labels.openAppAccessible ?? `Open ${name}`,
    variant: "outline",
    color: "gray",
    size: "md",
  } as const;
  const content = (
    <>
      {labels.openApp}
      {external && <IconArrowUpRight aria-hidden />}
    </>
  );

  return (
    <div
      className={cn(
        "app-open-actions flex shrink-0 items-center gap-1",
        className,
      )}
    >
      {href && !onOpen ? (
        <ButtonLink {...primary} href={href} target={target} rel={rel}>
          {content}
        </ButtonLink>
      ) : (
        <Button {...primary} disabled={!onOpen} onClick={onOpen}>
          {content}
        </Button>
      )}
      {hasMenu && (
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                size="md"
                variant="ghost"
                color="gray"
                className="app-open-actions__menu"
                aria-label={labels.moreOptions ?? `Open options for ${name}`}
              />
            }
          >
            <IconChevronDown aria-hidden />
          </MenuTrigger>
          <MenuPopup align="end">
            {onAddApp && (
              <MenuItem onClick={onAddApp} leading={<IconPlus aria-hidden />}>
                {labels.addApp}
              </MenuItem>
            )}
            {showInlineOption && href && onOpenInline && (
              <MenuItem
                onClick={onOpenInline}
                leading={<IconAppWindow aria-hidden />}
              >
                {labels.openInline}
              </MenuItem>
            )}
            {showNewTabOption && href && (
              <MenuLinkItem
                href={href}
                target="_blank"
                rel="noreferrer"
                leading={<IconExternalLink aria-hidden />}
              >
                {labels.openInNewTab}
              </MenuLinkItem>
            )}
            {menuItems?.map((item) => (
              <MenuItem
                key={item.id}
                onClick={item.onSelect}
                leading={item.icon}
              >
                {item.label}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      )}
    </div>
  );
}
