import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
  MenuShortcut,
} from "@/components/ui/base-ui/menu";
import { IconCheck } from "@tabler/icons-react";
import { type ComponentProps, type ReactElement, type ReactNode } from "react";

import { EditorMenuContent } from "@/components/CalendarEventEditorLayer";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";

import { useMenuSurface } from "./ActionMenu";
import { useIsHouseSkin } from "./kit";

type LayerProps = Pick<
  ComponentProps<typeof EditorMenuContent>,
  "anchorRef" | "width" | "className" | "style" | "onCloseAutoFocus"
>;
type Props = (
  | LayerProps
  | { align: "start" | "end"; className: string; width: number }
) & {
  trigger: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

export function EditorMenu({
  trigger,
  children,
  open,
  onOpenChange,
  ...content
}: Props) {
  const house = useIsHouseSkin();
  const surface = useMenuSurface();
  const state = {
    ...(open === undefined ? {} : { open }),
    ...(onOpenChange ? { onOpenChange } : {}),
  };
  if (!house)
    return (
      <DropdownMenu {...state}>
        <DropdownMenuTrigger
          asChild
          // Radix opens on pointerdown. The follow-up click can hit the toolbar underneath.
          onTouchEnd={(event) => event.preventDefault()}
        >
          {trigger}
        </DropdownMenuTrigger>
        {"align" in content ? (
          <DropdownMenuContent
            align={content.align}
            className={content.className}
          >
            {children}
          </DropdownMenuContent>
        ) : (
          <EditorMenuContent {...content}>{children}</EditorMenuContent>
        )}
      </DropdownMenu>
    );
  return (
    <Menu {...state} loopFocus>
      <MenuTrigger render={trigger} />
      <MenuPopup
        {...surface}
        data-calendar-editor-menu=""
        align={"align" in content ? content.align : "start"}
        sideOffset={4}
        style={{
          minWidth: `min(max(${content.width}px, var(--anchor-width)), calc(100dvw - 16px))`,
        }}
        finalFocus={() => {
          // A dialog opened by a menu action owns focus until it closes.
          if ("align" in content) return true;
          const active = content.anchorRef.current?.ownerDocument.activeElement;
          return !active?.closest(
            ".calendar-custom-recurrence[data-an-house-app]",
          );
        }}
      >
        {children}
      </MenuPopup>
    </Menu>
  );
}

export function EditorMenuSeparator() {
  return useIsHouseSkin() ? <MenuSeparator /> : <DropdownMenuSeparator />;
}

export function ProviderCommand({
  icon,
  title,
  detail,
  selected,
  onSelect,
}: {
  icon: ReactNode;
  title: string;
  detail?: string | undefined;
  selected?: boolean | undefined;
  onSelect: () => void;
}) {
  if (useIsHouseSkin())
    return (
      <MenuItem
        trailing={
          selected ? (
            <IconCheck size={16} aria-hidden="true" />
          ) : (
            detail && <span className="calendar-menu-detail">{detail}</span>
          )
        }
        aria-current={selected || undefined}
        onClick={onSelect}
      >
        <span className="calendar-event-editor-provider-title">{title}</span>
      </MenuItem>
    );
  return (
    <DropdownMenuItem
      className="calendar-event-editor-provider-item"
      onSelect={onSelect}
    >
      <span className="calendar-event-editor-provider-check">
        {selected && <IconCheck size={14} aria-hidden="true" />}
      </span>
      <span className="calendar-event-editor-provider-icon">{icon}</span>
      <span className="calendar-event-editor-provider-title">{title}</span>
      {detail && (
        <span className="calendar-event-editor-menu-detail">{detail}</span>
      )}
    </DropdownMenuItem>
  );
}

export function EditorChoices({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  if (useIsHouseSkin())
    return <MenuRadioGroup value={value}>{children}</MenuRadioGroup>;
  return <DropdownMenuGroup role="menu">{children}</DropdownMenuGroup>;
}

export function RepeatAction({
  children,
  leading,
  disabled,
  onSelect,
}: {
  children: ReactNode;
  leading?: ReactNode;
  disabled?: boolean;
  onSelect?: () => void;
}) {
  if (useIsHouseSkin())
    return (
      <MenuItem disabled={disabled} onClick={onSelect}>
        {children}
      </MenuItem>
    );
  return (
    <DropdownMenuItem
      className="calendar-event-editor-repeat-item"
      {...(disabled === undefined ? {} : { disabled })}
      {...(onSelect ? { onSelect } : {})}
    >
      {leading ?? (onSelect && <span aria-hidden="true" />)}
      <span>{children}</span>
    </DropdownMenuItem>
  );
}

export function RepeatPreset({
  children,
  value,
  disabled,
  checked,
  onSelect,
}: {
  children: ReactNode;
  value: string;
  disabled: boolean;
  checked: boolean;
  onSelect: () => void;
}) {
  if (useIsHouseSkin())
    return (
      <MenuRadioItem
        value={value}
        indicator="check"
        closeOnClick
        disabled={disabled}
        onClick={onSelect}
      >
        {children}
      </MenuRadioItem>
    );
  return (
    <DropdownMenuItem
      className="calendar-event-editor-repeat-item"
      disabled={disabled}
      onSelect={onSelect}
    >
      {checked ? (
        <IconCheck size={14} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" />
      )}
      <span>{children}</span>
    </DropdownMenuItem>
  );
}

export function EditorCommand({
  icon,
  shortcut,
  children,
  onSelect,
  disabled = false,
  danger = false,
}: {
  icon?: ReactNode;
  shortcut?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  if (useIsHouseSkin())
    return (
      <MenuItem
        disabled={disabled}
        trailing={shortcut && <MenuShortcut>{shortcut}</MenuShortcut>}
        {...(danger ? { color: "danger" as const } : {})}
        onClick={onSelect}
      >
        {children}
      </MenuItem>
    );
  return (
    <DropdownMenuItem
      className={danger ? "calendar-event-editor-menu-destructive" : undefined}
      disabled={disabled}
      onSelect={onSelect}
    >
      {icon}
      {children}
      {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
    </DropdownMenuItem>
  );
}
