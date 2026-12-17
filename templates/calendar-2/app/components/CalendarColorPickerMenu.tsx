import { CALENDAR_COLORS, type CalendarColor } from "@shared/types";
import type { ReactElement } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";

import "./CalendarColorPickerMenu.css";

export const CALENDAR_COLOR_PICKER_COLORS = CALENDAR_COLORS;

export type CalendarPickerColor = CalendarColor;

export interface CalendarColorPickerMenuProps {
  selectedColor: CalendarPickerColor;
  onSelect: (color: CalendarPickerColor) => void;
  getColorLabel: (color: CalendarPickerColor) => string;
  trigger: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
}

function isCalendarPickerColor(value: string): value is CalendarPickerColor {
  return CALENDAR_COLOR_PICKER_COLORS.some((color) => color === value);
}

export function CalendarColorPickerMenu({
  selectedColor,
  onSelect,
  getColorLabel,
  trigger,
  side = "bottom",
  align = "start",
  sideOffset = 4,
}: CalendarColorPickerMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        className="calendar-color-picker-menu"
        side={side}
        sideOffset={sideOffset}
      >
        <DropdownMenuRadioGroup
          value={selectedColor}
          onValueChange={(value) => {
            if (isCalendarPickerColor(value)) {
              onSelect(value);
            }
          }}
        >
          {CALENDAR_COLOR_PICKER_COLORS.map((color) => (
            <DropdownMenuRadioItem
              key={color}
              className="calendar-color-picker-option"
              data-color={color}
              indicator="check"
              value={color}
            >
              <span
                aria-hidden="true"
                className="calendar-color-picker-swatch"
                data-color={color}
              />
              <span>{getColorLabel(color)}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
