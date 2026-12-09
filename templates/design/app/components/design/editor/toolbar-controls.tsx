import {
  Menu,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuPopup,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuTrailing,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  SegmentedControlItem,
  type SegmentedControlItemProps,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import {
  ToolbarButton,
  ToolbarGroup,
} from "@agent-native/toolkit/ui/base-ui/toolbar";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  CheckIcon,
  ChevronDownIcon,
  DotsHorizontalIcon,
} from "@radix-ui/react-icons";
import {
  cloneElement,
  createContext,
  Fragment,
  useContext,
  type ReactNode,
} from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";

export type DesignToolbarOption = {
  key: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  /** The variant the group's main button currently arms. */
  active?: boolean;
  disabled?: boolean;
  /**
   * Looks unavailable but still takes the click, for an item whose click is the
   * way to make it available (Image/video asking to connect storage).
   */
  dimmed?: boolean;
  /** Draw a divider above this item. */
  separatorBefore?: boolean;
  onSelect: () => void;
};

export type DesignToolbarOverflowEntry = {
  key: string;
  label: string;
  icon: ReactNode;
  shortcut?: string | undefined;
  active?: boolean;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
  onSelect?: () => void;
  options?: DesignToolbarOption[];
};

const DesignToolbarCompactContext = createContext(false);

export const DesignToolbarCompactProvider =
  DesignToolbarCompactContext.Provider;

export function useDesignToolbarCompact() {
  return useContext(DesignToolbarCompactContext);
}

function DesignToolbarOptionRows({
  options,
}: {
  options: DesignToolbarOption[];
}) {
  return options.map((option) => (
    <Fragment key={option.key}>
      {option.separatorBefore ? <MenuSeparator /> : null}
      <MenuItem
        disabled={option.disabled ?? false}
        aria-disabled={option.dimmed ? true : undefined}
        aria-current={option.active ? "true" : undefined}
        data-option={option.key}
        onClick={option.onSelect}
        className={option.dimmed ? "opacity-50" : undefined}
        trailing={
          option.shortcut ? (
            <MenuShortcut>{option.shortcut}</MenuShortcut>
          ) : null
        }
      >
        {option.label}
      </MenuItem>
    </Fragment>
  ));
}

function withDisabledReason(
  row: ReactNode,
  disabledReason: string | undefined,
): ReactNode {
  if (!disabledReason) return row;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="block" />}>{row}</TooltipTrigger>
      <TooltipPopup side="left">{disabledReason}</TooltipPopup>
    </Tooltip>
  );
}

export function DesignToolbarButton({
  label,
  description,
  disabled,
  icon,
  onClick,
  shortcut,
  dialogShortcut,
}: {
  label: string;
  description?: string | undefined;
  disabled?: boolean;
  icon: ReactNode;
  onClick: () => void;
  shortcut?: string;
  dialogShortcut?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            disabled={disabled}
            focusableWhenDisabled={false}
            aria-label={label}
            aria-haspopup={dialogShortcut ? "dialog" : undefined}
            aria-keyshortcuts={dialogShortcut}
            onClick={onClick}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <ShortcutTooltipContent
        side="top"
        shortcut={shortcut}
        label={label}
        description={description}
      />
    </Tooltip>
  );
}

export function DesignToolbarMenuTool({
  groupId,
  label,
  description,
  disabled,
  disabledReason,
  icon,
  heading,
  options,
}: {
  groupId: string;
  label: string;
  description?: string | undefined;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
  icon: ReactNode;
  heading: string;
  options: DesignToolbarOption[];
}) {
  const explainDisabled = Boolean(disabled && disabledReason);
  const triggerButton = (
    <ToolbarButton
      disabled={disabled}
      focusableWhenDisabled={false}
      aria-label={label}
      render={<MenuTrigger />}
    />
  );
  return (
    <ToolbarGroup data-design-toolbar-group={groupId}>
      <Menu>
        <Tooltip>
          {explainDisabled ? (
            <TooltipTrigger render={<span className="flex" />}>
              {cloneElement(triggerButton, undefined, icon)}
            </TooltipTrigger>
          ) : (
            <TooltipTrigger render={triggerButton}>{icon}</TooltipTrigger>
          )}
          <ShortcutTooltipContent
            side="top"
            label={label}
            description={explainDisabled ? disabledReason : description}
          />
        </Tooltip>
        <MenuPopup size="sm" side="top" align="center" sideOffset={12}>
          <MenuGroupLabel>{heading}</MenuGroupLabel>
          <DesignToolbarOptionRows options={options} />
        </MenuPopup>
      </Menu>
    </ToolbarGroup>
  );
}

export function DesignToolbarTool({
  groupId,
  active,
  label,
  icon,
  optionsLabel,
  options,
  onPrimary,
  primaryShortcut,
  description,
  variantActive = false,
  disabled,
  disabledReason,
}: {
  groupId: string;
  active: boolean;
  label: string;
  icon: ReactNode;
  /** Accessible name of the chevron; the group's name, not the armed variant's. */
  optionsLabel: string;
  options: DesignToolbarOption[];
  onPrimary: () => void;
  /** Shown in the tooltip beside the label. */
  primaryShortcut?: string | undefined;
  description?: string | undefined;
  variantActive?: boolean;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
}) {
  const hasOptionsMenu = options.length > 1;
  const explainDisabled = Boolean(disabled && disabledReason);
  const toolButton = (
    <ToolbarButton
      disabled={disabled}
      focusableWhenDisabled={false}
      aria-label={label}
      render={
        <Toggle
          pressed={active}
          onPressedChange={onPrimary}
          variant={active ? "solid" : "ghost"}
          color={active ? "accent" : "gray"}
        />
      }
    />
  );
  return (
    <ToolbarGroup data-design-toolbar-group={groupId}>
      <Tooltip>
        {explainDisabled ? (
          <TooltipTrigger render={<span className="flex" />}>
            {cloneElement(toolButton, undefined, icon)}
          </TooltipTrigger>
        ) : (
          <TooltipTrigger render={toolButton}>{icon}</TooltipTrigger>
        )}
        <ShortcutTooltipContent
          side="top"
          label={label}
          shortcut={primaryShortcut}
          description={explainDisabled ? disabledReason : description}
        />
      </Tooltip>

      {hasOptionsMenu ? (
        <Menu>
          <ToolbarButton
            aria-label={optionsLabel}
            data-toolbar-disclosure=""
            data-pressed={variantActive ? "" : undefined}
            render={<MenuTrigger />}
          >
            <ChevronDownIcon />
          </ToolbarButton>
          <MenuPopup size="sm" side="top" align="center" sideOffset={12}>
            <DesignToolbarOptionRows options={options} />
          </MenuPopup>
        </Menu>
      ) : null}
    </ToolbarGroup>
  );
}

export function DesignToolbarOverflowMenu({
  label,
  entries,
}: {
  label: string;
  entries: DesignToolbarOverflowEntry[];
}) {
  return (
    <ToolbarGroup data-design-toolbar-overflow>
      <Menu>
        <Tooltip>
          <TooltipTrigger
            render={
              <ToolbarButton aria-label={label} render={<MenuTrigger />} />
            }
          >
            <DotsHorizontalIcon />
          </TooltipTrigger>
          <ShortcutTooltipContent side="top" label={label} />
        </Tooltip>
        <MenuPopup size="sm" side="top" align="center" sideOffset={12}>
          {entries.map((entry) => {
            if (entry.options && entry.options.length > 1) {
              return (
                <MenuSubmenuRoot key={entry.key}>
                  {withDisabledReason(
                    <MenuSubmenuTrigger
                      data-overflow-entry={entry.key}
                      disabled={entry.disabled ?? false}
                      aria-current={entry.active ? "true" : undefined}
                    >
                      {entry.label}
                    </MenuSubmenuTrigger>,
                    entry.disabled ? entry.disabledReason : undefined,
                  )}
                  <MenuSubmenuPopup>
                    <DesignToolbarOptionRows options={entry.options} />
                  </MenuSubmenuPopup>
                </MenuSubmenuRoot>
              );
            }
            return (
              <Fragment key={entry.key}>
                {withDisabledReason(
                  <MenuItem
                    data-overflow-entry={entry.key}
                    disabled={entry.disabled ?? false}
                    aria-current={entry.active ? "true" : undefined}
                    {...(entry.onSelect ? { onClick: entry.onSelect } : {})}
                    trailing={
                      <>
                        {entry.shortcut ? (
                          <MenuShortcut>{entry.shortcut}</MenuShortcut>
                        ) : null}
                        {entry.active ? (
                          <MenuTrailing>
                            <CheckIcon />
                          </MenuTrailing>
                        ) : null}
                      </>
                    }
                  >
                    {entry.label}
                  </MenuItem>,
                  entry.disabled ? entry.disabledReason : undefined,
                )}
              </Fragment>
            );
          })}
        </MenuPopup>
      </Menu>
    </ToolbarGroup>
  );
}

export function DesignModeTab({
  value,
  disabled,
  label,
  description,
  icon,
}: Pick<SegmentedControlItemProps, "value" | "disabled"> & {
  label: string;
  description?: string | undefined;
  icon: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <SegmentedControlItem
            value={value}
            disabled={disabled}
            aria-label={label}
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <ShortcutTooltipContent
        side="top"
        label={label}
        description={description}
      />
    </Tooltip>
  );
}
