import { useT } from "@agent-native/core/client/i18n";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
} from "@/components/ui/base-ui/menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  GOOGLE_EVENT_COLORS,
  type GoogleEventColorId,
  googleEventColorForId,
} from "@shared/event-colors";
import type { CalendarSource } from "@shared/types";
import { IconCheck, IconInfoCircle } from "@tabler/icons-react";
import {
  type ReactNode,
  forwardRef,
  useCallback,
  useRef,
  useState,
} from "react";

import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";

import { EventPickerTrigger } from "./CalendarEventPickerTrigger";
import { EditorMenu, EditorMenuSeparator } from "./house/EditorMenu";
import { useIsHouseSkin } from "./house/kit";

import "./CalendarColorPickerMenu.css";
import "./CalendarEventCalendarPicker.css";

const paletteName = (name: string) =>
  `calendarStudio.eventColor${name[0]!.toUpperCase()}${name.slice(1)}`;

// Closing menus may finish after the next control receives focus. Preserve
// that control while keeping the normal menu-to-trigger focus return.
function shouldKeepFocusOutsideMenu(
  activeElement: Element | null,
  closingContent: Element | null,
): boolean {
  return Boolean(
    activeElement &&
    closingContent &&
    activeElement !== closingContent.ownerDocument.body &&
    activeElement !== closingContent.ownerDocument.documentElement &&
    activeElement.isConnected &&
    !closingContent?.contains(activeElement),
  );
}

export const EventCalendarPicker = forwardRef<
  HTMLButtonElement,
  {
    calendars: CalendarSource[];
    selectedCalendar: CalendarSource | undefined;
    blockedCalendarsCount?: number;
    disabled: boolean;
    isCalendarDisabled: (calendar: CalendarSource) => boolean;
    /** Explains why a disabled row cannot hold the event; null when acceptable. */
    calendarDisabledReason?:
      | ((calendar: CalendarSource) => string | null)
      | undefined;
    eventColorId: GoogleEventColorId | null;
    colorPickerEnabled: boolean;
    onCalendarChange: (calendarId: string) => void;
    onColorChange: (colorId: GoogleEventColorId | null) => void;
  }
>(
  (
    {
      calendars,
      selectedCalendar,
      blockedCalendarsCount = 0,
      disabled,
      isCalendarDisabled,
      calendarDisabledReason,
      eventColorId,
      colorPickerEnabled,
      onCalendarChange,
      onColorChange,
    },
    ref,
  ) => {
    const t = useT();
    const house = useIsHouseSkin();
    const Choices = house ? MenuRadioGroup : DropdownMenuRadioGroup;
    const Choice = house ? MenuRadioItem : DropdownMenuRadioItem;
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    // The trigger is the menu's Radix anchor: a ref callback that changes identity re-attaches on
    // every commit, and each attach sets the anchor again (React #185 once the editor re-renders).
    const triggerCallbackRef = useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );
    const override = googleEventColorForId(eventColorId);
    const blockedCalendarsDetail =
      blockedCalendarsCount > 0
        ? t(/* i18n-key-ignore */ "calendarStudio.conflictCalendarsMore", {
            count: blockedCalendarsCount,
          })
        : null;
    // A calendar removed from the list is not a destination: its events are not
    // listed, so an event written to it would be invisible in the grid.
    const listedCalendars = calendars.filter(
      (calendar) => calendar.removedFromList !== true,
    );
    // Radix skips a `disabled` item in menu keyboard navigation, so a disabled
    // destination could never be focused to read its reason. Keep the row in
    // the roving order and stop the selection in the change handler instead,
    // then reveal the reason while the row holds focus.
    const [reasonCalendarId, setReasonCalendarId] = useState<string | null>(
      null,
    );
    const selectCalendar = (calendarId: string) => {
      const calendar = calendars.find((entry) => entry.id === calendarId);
      if (calendar && isCalendarDisabled(calendar)) return;
      onCalendarChange(calendarId);
    };
    return (
      <EditorMenu
        onOpenChange={(open) => {
          if (!open) setReasonCalendarId(null);
        }}
        trigger={
          <EventPickerTrigger
            ref={triggerCallbackRef}
            role="combobox"
            aria-label={t("calendarStudio.calendar")}
            disabled={disabled}
          >
            {selectedCalendar ? (
              <span
                className="calendar-event-editor-calendar-swatches"
                aria-hidden="true"
              >
                <span
                  className="calendar-event-editor-calendar-swatch"
                  data-color={selectedCalendar.color}
                />
                {override ? (
                  <span
                    className="calendar-event-editor-calendar-swatch"
                    data-color={override.displayToken}
                  />
                ) : null}
              </span>
            ) : null}
            <div className="calendar-event-editor-calendar-copy">
              <div className="calendar-event-editor-calendar-name">
                {selectedCalendar?.name ?? t("calendarStudio.chooseCalendar")}
              </div>
              {blockedCalendarsDetail ? (
                <div className="calendar-event-editor-calendar-detail">
                  {blockedCalendarsDetail}
                </div>
              ) : null}
            </div>
          </EventPickerTrigger>
        }
        anchorRef={triggerRef}
        width={220}
        className="calendar-event-picker"
        onCloseAutoFocus={(event) => {
          if (
            shouldKeepFocusOutsideMenu(
              document.activeElement,
              event.currentTarget as Element | null,
            )
          ) {
            event.preventDefault();
          }
        }}
      >
        <Choices
          className="calendar-event-picker-list"
          value={selectedCalendar?.id ?? ""}
          onValueChange={selectCalendar}
        >
          <TooltipProvider delayDuration={0}>
            {listedCalendars.map((calendar) => {
              const calendarDisabled = isCalendarDisabled(calendar);
              const reason = calendarDisabledReason?.(calendar) ?? null;
              return (
                <Choice
                  key={calendar.id}
                  value={calendar.id}
                  aria-disabled={calendarDisabled || undefined}
                  data-disabled={calendarDisabled ? "" : undefined}
                  {...(house
                    ? {
                        indicator: "check" as const,
                        closeOnClick: !calendarDisabled,
                      }
                    : {
                        onSelect: (event: Pick<Event, "preventDefault">) => {
                          if (calendarDisabled) event.preventDefault();
                        },
                      })}
                  onFocus={() => {
                    if (reason) setReasonCalendarId(calendar.id);
                  }}
                  onBlur={() => {
                    setReasonCalendarId((current) =>
                      current === calendar.id ? null : current,
                    );
                  }}
                >
                  {house ? (
                    <span className="calendar-destination-label">
                      {calendar.name}
                    </span>
                  ) : (
                    calendar.name
                  )}
                  {reason ? (
                    <Tooltip
                      open={reasonCalendarId === calendar.id}
                      onOpenChange={(open) =>
                        setReasonCalendarId(open ? calendar.id : null)
                      }
                    >
                      <TooltipTrigger asChild>
                        <span
                          className="calendar-event-picker-disabled-reason"
                          role="img"
                          aria-label={reason}
                        >
                          <IconInfoCircle
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top">{reason}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </Choice>
              );
            })}
          </TooltipProvider>
        </Choices>
        {colorPickerEnabled && selectedCalendar ? (
          <ColorGroup label={t("calendarStudio.eventColorLabel")}>
            <TooltipProvider delayDuration={0}>
              <div
                className="calendar-event-picker-colors"
                role="group"
                aria-label={t("calendarStudio.eventColorLabel")}
                onKeyDown={(keyEvent) => {
                  if (
                    keyEvent.key !== "ArrowLeft" &&
                    keyEvent.key !== "ArrowRight"
                  )
                    return;
                  const swatches = Array.from(
                    keyEvent.currentTarget.querySelectorAll<HTMLElement>(
                      ".calendar-event-picker-color-item",
                    ),
                  );
                  const current = swatches.indexOf(
                    document.activeElement as HTMLElement,
                  );
                  if (current < 0) return;
                  keyEvent.preventDefault();
                  keyEvent.stopPropagation();
                  swatches[
                    current + (keyEvent.key === "ArrowRight" ? 1 : -1)
                  ]?.focus();
                }}
              >
                <ColorSwatch
                  label={t("calendarStudio.calendarDefaultColor", {
                    name: selectedCalendar.name,
                  })}
                  checked={!override}
                  token={selectedCalendar.color}
                  onSelect={() => onColorChange(null)}
                />
                <span
                  className="calendar-event-picker-colors-divider"
                  aria-hidden="true"
                />
                {GOOGLE_EVENT_COLORS.map((color) => (
                  <ColorSwatch
                    key={color.id}
                    label={t(paletteName(color.name))}
                    checked={eventColorId === color.id}
                    token={color.displayToken}
                    onSelect={() => onColorChange(color.id)}
                  />
                ))}
              </div>
            </TooltipProvider>
          </ColorGroup>
        ) : null}
      </EditorMenu>
    );
  },
);
EventCalendarPicker.displayName = "EventCalendarPicker";

function ColorGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const house = useIsHouseSkin();
  const Group = house ? MenuGroup : DropdownMenuGroup;
  const Label = house ? MenuGroupLabel : DropdownMenuLabel;
  return (
    <Group>
      <EditorMenuSeparator />
      <Label>{label}</Label>
      {children}
    </Group>
  );
}

function ColorSwatch({
  label,
  checked,
  token,
  onSelect,
}: {
  label: string;
  checked: boolean;
  token: string;
  onSelect: () => void;
}) {
  const house = useIsHouseSkin();
  const Item = house ? MenuItem : DropdownMenuItem;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Item
          className="calendar-event-picker-color-item"
          role="menuitemradio"
          aria-checked={checked}
          aria-label={label}
          {...(house ? { onClick: onSelect } : { onSelect })}
        >
          <span
            className="calendar-color-picker-swatch calendar-event-picker-color-swatch"
            data-color={token}
          >
            {checked ? <IconCheck size={11} aria-hidden="true" /> : null}
          </span>
        </Item>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}
