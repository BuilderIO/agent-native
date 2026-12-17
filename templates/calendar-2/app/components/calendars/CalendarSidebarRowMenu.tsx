import { useT } from "@agent-native/core/client/i18n";
import type { CalendarColor, CalendarSource } from "@shared/types";
import {
  IconBrandGoogle,
  IconCheck,
  IconExternalLink,
  IconEye,
  IconLayoutSidebar,
  IconPin,
  IconSquareDot,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";
import type { ComponentType, ReactNode } from "react";

import { CALENDAR_COLOR_PICKER_COLORS } from "@/components/CalendarColorPickerMenu";
import {
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/house/ActionMenu";
import { useIsHouseSkin } from "@/components/house/kit";

import type {
  CalendarRowMenuAction,
  CalendarSidebarMenuAction,
} from "./calendar-sidebar-menu-model";
import type { CalendarBlockRulesState } from "./use-calendar-block-rules";

import "./CalendarSidebarRowMenu.css";

interface RowMenuItemProps {
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  onSelect?: () => void;
  /**
 * Marks the destructive trailing item so it can be styled separately.
 */
  "data-destructive"?: string;
}

interface RowMenuRadioItemProps extends RowMenuItemProps {
  value: string;
  indicator?: "circle" | "check";
  "aria-label"?: string;
}

/** The dropdown and context-menu primitives share this shape, so one body serves both. */
export interface CalendarRowMenuKit {
  Item: ComponentType<RowMenuItemProps>;
  Separator: ComponentType<{ className?: string }>;
  Sub: ComponentType<{ children?: ReactNode }>;
  SubTrigger: ComponentType<RowMenuItemProps>;
  SubContent: ComponentType<{ children?: ReactNode; className?: string }>;
  RadioGroup: ComponentType<{
    children?: ReactNode;
    className?: string;
    value?: string;
    onValueChange?: (value: string) => void;
  }>;
  RadioItem: ComponentType<RowMenuRadioItemProps>;
}

export const calendarRowDropdownMenuKit: CalendarRowMenuKit = {
  Item: DropdownMenuItem,
  Separator: DropdownMenuSeparator,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
};

export interface CalendarRowMenuData {
  disabled?: boolean | undefined;
  actions: CalendarSidebarMenuAction[];
  color?: CalendarRowMenuColor | undefined;
  blocking?: CalendarRowMenuBlocking | undefined;
}

export interface CalendarRowMenuColor {
  selected: CalendarColor;
  label: string;
  getColorLabel: (color: CalendarColor) => string;
  onSelect: (color: CalendarColor) => void;
}

export interface CalendarRowMenuBlocking {
  label: string;
  /** Destinations this calendar currently blocks onto. */
  count: number;
  destinations: Array<{ id: string; name: string; checked: boolean }>;
  onToggle: (destinationId: string) => void;
}

export function calendarRowBlocking(
  calendar: CalendarSource,
  destinations: CalendarSource[],
  blockRules: CalendarBlockRulesState,
): Omit<CalendarRowMenuBlocking, "label"> {
  const choices = destinations
    .filter((destination) => destination.id !== calendar.id)
    .map((destination) => ({
      id: destination.id,
      name: destination.name,
      checked: blockRules.rules.some(
        (rule) =>
          rule.sourceCalendarId === calendar.id &&
          rule.destinationCalendarId === destination.id,
      ),
    }));
  return {
    count: choices.filter((destination) => destination.checked).length,
    destinations: choices,
    onToggle: (destinationId) => blockRules.toggle(calendar.id, destinationId),
  };
}

function RowMenuActionIcon({ id }: { id: CalendarRowMenuAction["id"] }) {
  const Icon = {
    "make-default-calendar": IconSquareDot,
    "show-only-calendar": IconEye,
    "pin-teammate-calendar": IconPin,
    "meet-with-teammate": IconUsers,
    "calendar-settings": IconBrandGoogle,
    "remove-calendar-from-list": IconTrash,
    "remove-teammate-from-list": IconTrash,
  }[id];
  return (
    <Icon aria-hidden="true" className="calendar-row-menu-icon" size={16} />
  );
}

function isCalendarColor(value: string): value is CalendarColor {
  return CALENDAR_COLOR_PICKER_COLORS.some((color) => color === value);
}

export function CalendarRowMenuBody<
  TAction extends CalendarRowMenuAction = CalendarSidebarMenuAction,
>({
  kit,
  color,
  blocking,
  actions,
  actionLabel,
}: {
  kit: CalendarRowMenuKit;
  color?: CalendarRowMenuColor | undefined;
  blocking?: CalendarRowMenuBlocking | undefined;
  actions: TAction[];
  actionLabel: (action: TAction) => string;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const {
    Item,
    Separator,
    Sub,
    SubTrigger,
    SubContent,
    RadioGroup,
    RadioItem,
  } = kit;
  const primaryActions = actions.filter(
    (action) => !action.href && action.placement !== "trailing",
  );
  const linkActions = actions.filter(
    (action) => action.href && action.placement !== "trailing",
  );
  const trailingActions = actions.filter(
    (action) => action.placement === "trailing",
  );

  return (
    <>
      {color ? (
        <>
          <div className="calendar-row-menu-colors">
            <span className="calendar-row-menu-color-label">{color.label}</span>
            <RadioGroup
              className="calendar-row-menu-color-swatches"
              value={color.selected}
              onValueChange={(value) => {
                if (isCalendarColor(value)) color.onSelect(value);
              }}
            >
              {CALENDAR_COLOR_PICKER_COLORS.map((option) => (
                <RadioItem
                  key={option}
                  aria-label={color.getColorLabel(option)}
                  className="calendar-row-menu-color-option"
                  indicator="check"
                  value={option}
                >
                  <span
                    aria-hidden="true"
                    className="calendar-color-picker-swatch"
                    data-color={option}
                  />
                </RadioItem>
              ))}
            </RadioGroup>
          </div>
          {primaryActions.length + linkActions.length > 0 ? (
            <Separator />
          ) : null}
        </>
      ) : null}
      {primaryActions.map((action) => (
        <Item
          key={action.id}
          disabled={action.disabled}
          onSelect={action.onSelect}
        >
          {!house && <RowMenuActionIcon id={action.id} />}
          {actionLabel(action)}
        </Item>
      ))}
      {blocking && blocking.destinations.length > 0 ? (
        <>
          {primaryActions.length > 0 ? <Separator /> : null}
          <Sub>
            <SubTrigger>
              {!house && (
                <IconLayoutSidebar
                  aria-hidden="true"
                  className="calendar-row-menu-icon"
                  size={16}
                />
              )}
              <span>{blocking.label}</span>
              {blocking.count > 0 ? (
                <span className="calendar-row-menu-hint">{blocking.count}</span>
              ) : null}
            </SubTrigger>
            <SubContent>
              {blocking.destinations.map((destination) => (
                <Item
                  key={destination.id}
                  onSelect={() => blocking.onToggle(destination.id)}
                >
                  <span>{destination.name}</span>
                  {destination.checked ? (
                    <IconCheck
                      aria-label={t(/* i18n-key-ignore */ "calendarStudio.rowMenu.checked", {
                        defaultValue: "Checked",
                      })}
                      className="calendar-row-menu-hint"
                      size={14}
                    />
                  ) : null}
                </Item>
              ))}
            </SubContent>
          </Sub>
        </>
      ) : null}
      {(primaryActions.length > 0 || blocking?.destinations.length) &&
      linkActions.length > 0 ? (
        <Separator />
      ) : null}
      {linkActions.map((action) => (
        <Item
          key={action.id}
          disabled={action.disabled}
          onSelect={action.onSelect}
        >
          {!house && <RowMenuActionIcon id={action.id} />}
          <span>{actionLabel(action)}</span>
          {!house && (
            <IconExternalLink
              aria-hidden="true"
              className="calendar-row-menu-hint"
              size={14}
            />
          )}
        </Item>
      ))}
      {trailingActions.length > 0 &&
      primaryActions.length +
        linkActions.length +
        (blocking?.destinations.length ?? 0) >
        0 ? (
        <Separator />
      ) : null}
      {trailingActions.map((action) => (
        <Item
          key={action.id}
          {...(action.destructive
            ? {
                className: "calendar-row-menu-destructive",
                "data-destructive": "true",
              }
            : {})}
          disabled={action.disabled}
          onSelect={action.onSelect}
        >
          {!house && <RowMenuActionIcon id={action.id} />}
          {actionLabel(action)}
        </Item>
      ))}
    </>
  );
}
