import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  MAX_CALENDAR_DISPLAY_TIME_ZONES,
  type CalendarDisplayTimeZone,
} from "@shared/calendar-view-settings";
import {
  IconArrowDown,
  IconArrowUp,
  IconPencil,
  IconPlus,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { zoneCityLabel } from "@/components/calendar-time-zones";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";

import {
  addCalendarDisplayTimeZone,
  getDefaultedCalendarDisplayTimeZones,
  getTimeZoneOptionIds,
  makeCalendarTimeZonePrimary,
  makeCalendarTimeZoneSecondary,
  removeCalendarDisplayTimeZone,
  replaceCalendarDisplayTimeZone,
  zoneLabel,
} from "./CalendarTimeZoneControls";
import type { CalendarTimeZoneRulerHeaderCellProps } from "./CalendarTimeZoneRulerTracks";
import {
  getTimeZoneMenuActions,
  getTimeZoneMenuEscapeAction,
  type TimeZoneMenuActionId,
} from "./time-zone-menu-model";
import {
  TimeZoneManagementMenu,
  type TimeZoneManagementMenuLabels,
} from "./TimeZoneManagementMenu";

import "./calendar-day-time-zone-header.css";

interface CalendarDayTimeZoneHeaderProps {
  addControl?: boolean;
  cellProps?: CalendarTimeZoneRulerHeaderCellProps | undefined;
  zone: CalendarDisplayTimeZone;
  defaultLabel: string;
  displayTimeZones: CalendarDisplayTimeZone[];
  accountTimeZoneId: string;
  localTimeZoneId: string;
  temporaryTimeZoneId: string | null;
  onDisplayTimeZonesChange: (zones: CalendarDisplayTimeZone[]) => void;
  onTemporaryTimeZoneChange: (zoneId: string | null) => void;
}

const actionIcons = {
  change: IconWorld,
  rename: IconPencil,
  "make-primary": IconArrowUp,
  "make-secondary": IconArrowDown,
  "add-primary": IconPlus,
  "add-secondary": IconPlus,
  remove: IconX,
  "return-home": IconX,
};

export function CalendarDayTimeZoneHeader({
  addControl = false,
  cellProps,
  zone,
  defaultLabel,
  displayTimeZones,
  accountTimeZoneId,
  localTimeZoneId,
  temporaryTimeZoneId,
  onDisplayTimeZonesChange,
  onTemporaryTimeZoneChange,
}: CalendarDayTimeZoneHeaderProps) {
  const t = useT();
  const modsOn = useModsOn();
  const isHouse = useIsHouseSkin();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [closeTooltipOpen, setCloseTooltipOpen] = useState(false);
  const closeTooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleCloseTooltip = (open: boolean, delay: number) => {
    if (closeTooltipTimer.current !== null)
      clearTimeout(closeTooltipTimer.current);
    closeTooltipTimer.current = null;
    if (delay === 0) setCloseTooltipOpen(open);
    else
      closeTooltipTimer.current = setTimeout(() => {
        closeTooltipTimer.current = null;
        setCloseTooltipOpen(open);
      }, delay);
  };
  useEffect(
    () => () => {
      if (closeTooltipTimer.current !== null)
        clearTimeout(closeTooltipTimer.current);
    },
    [],
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameFinished = useRef(true);
  const openingLayer = useRef(false);
  const renameAnchor = useRef({
    getBoundingClientRect: () =>
      (
        triggerRef.current?.querySelector(".calendar-timezone-name") ??
        triggerRef.current
      )?.getBoundingClientRect() ?? new DOMRect(),
  });
  const savedZones = getDefaultedCalendarDisplayTimeZones(
    displayTimeZones,
    accountTimeZoneId,
  );
  const savedZone = savedZones.find(({ id }) => id === zone.id);
  const temporary = zone.id === temporaryTimeZoneId;
  const label = savedZone?.label ?? defaultLabel;
  const [zoneName, ...zoneCity] = savedZone?.label
    ? [savedZone.label]
    : defaultLabel.split(" ");
  const sectionTitle = t("calendarStudio.settings.timeZones", {
    defaultValue: "Time zones",
  });
  const visibleZoneCount = new Set([
    ...savedZones.map(({ id }) => id),
    ...(temporaryTimeZoneId ? [temporaryTimeZoneId] : []),
  ]).size;
  const optionIds = useMemo(() => {
    if (!pickerOpen) return [];
    const unavailable = new Set([
      ...savedZones
        .filter(({ id }) => addControl || id !== zone.id)
        .map(({ id }) => id),
      ...(temporaryTimeZoneId && (addControl || temporaryTimeZoneId !== zone.id)
        ? [temporaryTimeZoneId]
        : []),
    ]);
    const ids = getTimeZoneOptionIds(localTimeZoneId, savedZones);
    // Some platform catalogs enumerate the older link rather than the city id.
    if (ids.has("Asia/Calcutta")) ids.add("Asia/Kolkata");
    return [...ids].filter((id) => !unavailable.has(id));
  }, [
    accountTimeZoneId,
    addControl,
    displayTimeZones,
    localTimeZoneId,
    pickerOpen,
    temporaryTimeZoneId,
    zone.id,
  ]);
  const labels: TimeZoneManagementMenuLabels = {
    changeTimeZone: t("calendarStudio.changeTimeZone"),
    rename: t("calendarStudio.timeZoneRename"),
    removeTimeZone: t("calendarStudio.removeTimeZoneFromList"),
    makePrimary: t("calendarStudio.makeTimeZonePrimary"),
    makeSecondary: t("calendarStudio.makeTimeZoneSecondary"),
    addAsPrimary: t("calendarStudio.addAsPrimaryTimeZone"),
    addAsSecondary: t("calendarStudio.addAsSecondaryTimeZone"),
    returnHome: t("calendarStudio.travelBackHome"),
    searchTimeZones: t("calendarStudio.searchTimeZones", {
      defaultValue: "Search time zones",
    }),
    searchTimeZonesPlaceholder: t("calendarStudio.timeZone"),
    noTimeZonesFound: t(/* i18n-key-ignore */ "calendarStudio.noTimeZonesFound", {
      defaultValue: "No time zones found",
    }),
  };
  const openLayerRafRef = useRef<number | null>(null);
  const focusRenameRafRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (openLayerRafRef.current !== null) {
        cancelAnimationFrame(openLayerRafRef.current);
        openLayerRafRef.current = null;
      }
      if (focusRenameRafRef.current !== null) {
        cancelAnimationFrame(focusRenameRafRef.current);
        focusRenameRafRef.current = null;
      }
    },
    [],
  );
  const openLayer = (kind: "picker" | "rename") => {
    openingLayer.current = true;
    if (openLayerRafRef.current !== null) {
      cancelAnimationFrame(openLayerRafRef.current);
    }
    openLayerRafRef.current = requestAnimationFrame(() => {
      openLayerRafRef.current = null;
      if (kind === "picker") setPickerOpen(true);
      else {
        renameFinished.current = false;
        setRenameValue(savedZone?.label ?? "");
        setRenameOpen(true);
      }
    });
  };
  const finishRename = (save: boolean) => {
    if (renameFinished.current) return;
    renameFinished.current = true;
    if (save) {
      const nextLabel = renameValue.trim();
      onDisplayTimeZonesChange(
        savedZones.map((candidate) => {
          if (candidate.id !== zone.id) return candidate;
          const { label: _previousLabel, ...rest } = candidate;
          return nextLabel ? { ...rest, label: nextLabel } : rest;
        }),
      );
    }
    setRenameOpen(false);
  };
  const addZone = (id: string, primary: boolean) => {
    if (
      !savedZones.some((candidate) => candidate.id === id) &&
      savedZones.length >= MAX_CALENDAR_DISPLAY_TIME_ZONES
    )
      return;
    onDisplayTimeZonesChange(
      addCalendarDisplayTimeZone(savedZones, id, primary),
    );
    if (id === temporaryTimeZoneId) onTemporaryTimeZoneChange(null);
  };
  const state = {
    zoneId: zone.id,
    kind: temporary ? ("temporary" as const) : ("saved" as const),
    role: savedZone?.role ?? zone.role,
    visibleZoneCount: temporary ? visibleZoneCount : savedZones.length,
    canRemoveLastZone:
      modsOn && Boolean(savedZone) && zone.id !== accountTimeZoneId,
    isDefaultZone: zone.id === "placeholder",
    isPlaceholder: zone.id === "placeholder",
    canAddZone:
      Boolean(savedZone) || savedZones.length < MAX_CALENDAR_DISPLAY_TIME_ZONES,
  };
  const handlers = {
    openPicker: () => openLayer("picker"),
    rename: () => openLayer("rename"),
    makePrimary: (id: string) =>
      onDisplayTimeZonesChange(makeCalendarTimeZonePrimary(savedZones, id)),
    makeSecondary: (id: string) =>
      onDisplayTimeZonesChange(makeCalendarTimeZoneSecondary(savedZones, id)),
    add: (id: string, value: { primary: boolean }) =>
      addZone(id, value.primary),
    remove: (id: string) =>
      onDisplayTimeZonesChange(
        removeCalendarDisplayTimeZone(savedZones, id, accountTimeZoneId),
      ),
    returnHome: () => onTemporaryTimeZoneChange(null),
  };
  const actions = getTimeZoneMenuActions(state, handlers);
  const detail = (id: TimeZoneMenuActionId) =>
    id === "change" ? zoneCityLabel(zone.id) : id === "rename" ? label : null;

  return (
    <>
      {!addControl && temporary ? (
        <TooltipProvider delayDuration={0} disableHoverableContent>
          <Tooltip open={closeTooltipOpen}>
            <TooltipTrigger asChild>
              <button
                className="calendar-day-timezone-close"
                type="button"
                aria-label={labels.returnHome}
                aria-keyshortcuts="Escape"
                onMouseEnter={() => scheduleCloseTooltip(true, 0)}
                onMouseLeave={() => scheduleCloseTooltip(false, 150)}
                onFocus={() => scheduleCloseTooltip(true, 500)}
                onBlur={() => scheduleCloseTooltip(false, 0)}
                onClick={() => {
                  scheduleCloseTooltip(false, 0);
                  onTemporaryTimeZoneChange(null);
                }}
              >
                <IconX size={10} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              className="calendar-day-timezone-close-tooltip"
              side="top"
              sideOffset={8}
              collisionPadding={8}
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                scheduleCloseTooltip(false, 0);
                onTemporaryTimeZoneChange(null);
              }}
            >
              <span className="calendar-day-timezone-tooltip-label">
                <span>{labels.returnHome}</span>
              </span>
              <kbd>esc</kbd>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
      {addControl ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="calendar-timezone-create"
                ref={triggerRef}
                aria-label={t("calendarStudio.welcomeChecklist.addTimeZone", {
                  defaultValue: "Add time zone",
                })}
                size="icon-sm"
                title={t("calendarStudio.welcomeChecklist.addTimeZone", {
                  defaultValue: "Add time zone",
                })}
                variant="ghost"
                type="button"
                onClick={() => setPickerOpen(true)}
              >
                <IconPlus aria-hidden="true" size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {t("calendarStudio.welcomeChecklist.addTimeZone", {
                defaultValue: "Add time zone",
              })}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button
              {...cellProps}
              aria-label={`${sectionTitle}: ${zoneLabel(zone.id, savedZone?.label)}`}
              className={`calendar-day-timezone-trigger calendar-timezone-name${cellProps?.className ? ` ${cellProps.className}` : ""}`}
              data-time-zone-id={zone.id}
              title={isHouse && zoneCity.length > 0 ? label : undefined}
              data-temporary={temporary || undefined}
              ref={triggerRef}
              type="button"
              onPointerDown={(event) => {
                if (temporary && event.button === 0 && !event.ctrlKey)
                  event.preventDefault();
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenuOpen(true);
              }}
            >
              {zoneName}
              {zoneCity.length > 0 ? (
                <span className="calendar-timezone-city">
                  {` ${zoneCity.join(" ")}`}
                </span>
              ) : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            alignOffset={temporary ? 2 : 0}
            sideOffset={temporary ? -2 : 0}
            className="calendar-day-timezone-menu"
            onEscapeKeyDown={() =>
              getTimeZoneMenuEscapeAction(state, handlers.returnHome)?.()
            }
            onCloseAutoFocus={(event) => {
              if (openingLayer.current) {
                event.preventDefault();
                openingLayer.current = false;
              }
            }}
          >
            {[false, true].map((destructive) => {
              const group = actions.filter(
                (action) => action.destructive === destructive,
              );
              return group.length ? (
                <DropdownMenuGroup
                  className="calendar-day-timezone-menu-group"
                  key={String(destructive)}
                >
                  {group.map((action) => {
                    const Icon = actionIcons[action.id];
                    return (
                      <DropdownMenuItem
                        key={action.id}
                        aria-label={labels[action.label]}
                        className="calendar-day-timezone-menu-item"
                        data-destructive={destructive || undefined}
                        disabled={action.disabled}
                        onSelect={action.onSelect}
                      >
                        <span className="calendar-day-timezone-menu-icon">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        <span className="calendar-day-timezone-menu-title">
                          {labels[action.label]}
                        </span>
                        {detail(action.id) ? (
                          <span className="calendar-day-timezone-menu-detail">
                            {detail(action.id)}
                          </span>
                        ) : null}
                        {action.shortcut ? (
                          <span className="calendar-day-timezone-menu-detail">
                            {action.shortcut.toLowerCase()}
                          </span>
                        ) : null}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              ) : null;
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Popover
        modal
        open={renameOpen}
        onOpenChange={(open) => {
          if (!open) finishRename(true);
        }}
      >
        <PopoverAnchor virtualRef={renameAnchor} />
        <PopoverContent
          align="start"
          sideOffset={4}
          className="calendar-day-timezone-rename"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (focusRenameRafRef.current !== null) {
              cancelAnimationFrame(focusRenameRafRef.current);
            }
            focusRenameRafRef.current = requestAnimationFrame(() => {
              focusRenameRafRef.current = null;
              inputRef.current?.focus();
              inputRef.current?.select();
            });
          }}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            finishRename(false);
          }}
        >
          <input
            ref={inputRef}
            maxLength={80}
            aria-label={t(/* i18n-key-ignore */ "calendarStudio.timeZoneName", {
              defaultValue: "Time zone name",
            })}
            placeholder={defaultLabel}
            value={renameValue}
            onChange={(event) => setRenameValue(event.currentTarget.value)}
            onBlur={() => finishRename(true)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              if (event.key === "Enter") {
                event.preventDefault();
                finishRename(true);
              } else if (event.key === "Escape") {
                event.preventDefault();
                finishRename(false);
              }
            }}
          />
        </PopoverContent>
      </Popover>
      <TimeZoneManagementMenu
        pickerOnly
        state={state}
        catalogZoneIds={optionIds}
        labels={labels}
        openPickerFromGrid={pickerOpen}
        gridPickerAnchorRef={triggerRef}
        pickerClassName="calendar-day-timezone-picker"
        {...(!addControl ? { pickerSelectedText: zoneCityLabel(zone.id) } : {})}
        pickerGroupedOptions
        pickerPreserveSubpixelAnchor={addControl}
        pickerAlignOffset={0}
        pickerSideOffset={addControl ? 1 : 0}
        onGridPickerOpenChange={setPickerOpen}
        onChangeTimeZone={(id) => {
          if (addControl) addZone(id, false);
          else
            onDisplayTimeZonesChange(
              replaceCalendarDisplayTimeZone(savedZones, zone.id, id),
            );
        }}
        onRename={handlers.rename}
        onMakePrimary={handlers.makePrimary}
        onMakeSecondary={handlers.makeSecondary}
        onAddTimeZone={(id, value) => addZone(id, value.primary)}
        onRemove={handlers.remove}
        onReturnHome={handlers.returnHome}
      />
    </>
  );
}
