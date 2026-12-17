import { IconCheck } from "@tabler/icons-react";
import type { ReactElement, Ref, RefObject } from "react";
import {
  cloneElement,
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  buildZoneEntry,
  searchZones,
  zoneCatalog,
  zoneRowTitle,
} from "@/components/calendar-time-zones";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/house/PointerMenu";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

import {
  getTimeZoneMenuEscapeAction,
  getTimeZoneMenuActions,
  type TimeZoneMenuState,
} from "./time-zone-menu-model";

import "./time-zone-management-menu.css";

export interface TimeZoneOption {
  id: string;
  label: string;
  offsetLabel?: string;
  offsetMinutes?: number;
  searchTerms?: string[];
}

export interface TimeZoneManagementMenuLabels {
  changeTimeZone: string;
  rename: string;
  removeTimeZone: string;
  makePrimary: string;
  makeSecondary: string;
  addAsPrimary: string;
  addAsSecondary: string;
  returnHome: string;
  searchTimeZones: string;
  searchTimeZonesPlaceholder?: string;
  noTimeZonesFound: string;
}

interface TimeZoneManagementMenuBaseProps {
  state: TimeZoneMenuState;
  options?: TimeZoneOption[];
  catalogZoneIds?: readonly string[];
  labels: TimeZoneManagementMenuLabels;
  onChangeTimeZone: (zoneId: string) => void;
  onRename: (zoneId: string) => void;
  onMakePrimary: (zoneId: string) => void;
  onMakeSecondary: (zoneId: string) => void;
  onAddTimeZone: (zoneId: string, options: { primary: boolean }) => void;
  onRemove: (zoneId: string) => void;
  onReturnHome: (zoneId: string) => void;
  openPickerOnClick?: boolean;
  openPickerFromGrid?: boolean;
  gridPickerAnchorRef?: RefObject<HTMLElement | null>;
  onPickerOpenChange?: (open: boolean) => void;
  onGridPickerOpenChange?: (open: boolean) => void;
  pickerClassName?: string;
  pickerSelectedText?: string;
  pickerGroupedOptions?: boolean;
  pickerPreserveSubpixelAnchor?: boolean;
  pickerAlignOffset?: number;
  pickerSideOffset?: number;
}

export type TimeZoneManagementMenuProps = TimeZoneManagementMenuBaseProps &
  (
    | {
        pickerOnly: true;
        trigger?: never;
        gridPickerAnchorRef: RefObject<HTMLElement | null>;
      }
    | { pickerOnly?: false; trigger: ReactElement }
  );

const NO_OPTIONS: TimeZoneOption[] = [];

export function TimeZoneManagementMenu({
  state,
  options = NO_OPTIONS,
  catalogZoneIds,
  labels,
  trigger,
  pickerOnly = false,
  onChangeTimeZone,
  onRename,
  onMakePrimary,
  onMakeSecondary,
  onAddTimeZone,
  onRemove,
  onReturnHome,
  openPickerOnClick = false,
  openPickerFromGrid = false,
  gridPickerAnchorRef,
  onPickerOpenChange,
  onGridPickerOpenChange,
  pickerClassName,
  pickerSelectedText,
  pickerGroupedOptions = false,
  pickerPreserveSubpixelAnchor = false,
  pickerAlignOffset,
  pickerSideOffset,
}: TimeZoneManagementMenuProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [searchEdited, setSearchEdited] = useState(false);
  const [subpixelOffset, setSubpixelOffset] = useState({ x: 0, y: 0 });
  const isPickerOpen = pickerOpen || openPickerFromGrid;
  useLayoutEffect(() => {
    if (!pickerPreserveSubpixelAnchor || !isPickerOpen) return;
    const update = () => {
      const anchor = gridPickerAnchorRef?.current;
      if (!anchor) return;
      const box = anchor.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const x = box.left + (pickerAlignOffset ?? 0);
      const y = box.bottom + (pickerSideOffset ?? 4);
      // The positioning layer rounds to physical pixels; retain the anchor's fraction.
      setSubpixelOffset({
        x: x - Math.round(x * ratio) / ratio,
        y: y - Math.round(y * ratio) / ratio,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [
    pickerPreserveSubpixelAnchor,
    isPickerOpen,
    gridPickerAnchorRef,
    pickerAlignOffset,
    pickerSideOffset,
  ]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const openingPickerRef = useRef(false);
  const triggerAnchorRef = useRef<HTMLButtonElement | null>(null);
  const triggerVirtualAnchorRef = useRef({
    getBoundingClientRect: () =>
      triggerAnchorRef.current?.getBoundingClientRect() ?? new DOMRect(),
  });
  const virtualAnchorRef = useRef<
    HTMLElement | { getBoundingClientRect: () => DOMRect }
  >({ getBoundingClientRect: () => new DOMRect() });
  if (gridPickerAnchorRef?.current) {
    virtualAnchorRef.current = gridPickerAnchorRef.current;
  }
  const useGridAnchor = openPickerFromGrid && !!gridPickerAnchorRef?.current;
  const setPickerOpenState = (open: boolean) => {
    setPickerOpen(open);
    onPickerOpenChange?.(open);
    if (!open) {
      setSearchValue("");
      setSearchEdited(false);
      onGridPickerOpenChange?.(false);
    }
  };
  const normalizedSearch =
    isPickerOpen && !pickerGroupedOptions
      ? normalizeTimeZoneSearch(searchValue)
      : "";
  const filteredOptions = normalizedSearch
    ? options
        .map((option, index) => ({
          option,
          index,
          score: getTimeZoneOptionScore(option, normalizedSearch),
        }))
        .filter(({ score }) => score > 0)
        .sort(
          (left, right) => right.score - left.score || left.index - right.index,
        )
        .map(({ option }) => option)
    : options;
  const locale = calendarPreferredLocale();
  const catalog = useMemo(() => {
    if (!isPickerOpen || !pickerGroupedOptions) return [];
    const available = new Set(catalogZoneIds ?? options.map(({ id }) => id));
    const entries = zoneCatalog(new Date(), locale).filter(({ id }) =>
      available.has(id),
    );
    const existing = new Set(entries.map(({ id }) => id));
    return [
      ...entries,
      ...[...available]
        .filter((id) => !existing.has(id))
        .map((id) => buildZoneEntry(id, new Date(), locale)),
    ].sort(
      (left, right) =>
        left.offsetMinutes - right.offsetMinutes ||
        left.city.localeCompare(right.city),
    );
  }, [catalogZoneIds, isPickerOpen, locale, options, pickerGroupedOptions]);
  const pickerRows = useMemo(() => {
    if (!isPickerOpen) return [];
    return pickerGroupedOptions
      ? searchZones(searchValue, catalog).map(({ entry, showDivider }) => ({
          option: {
            id: entry.id,
            label: zoneRowTitle(entry),
            offsetLabel: entry.longOffset.replace("-", "−"),
          },
          showDivider,
        }))
      : filteredOptions.map((option) => ({ option, showDivider: false }));
  }, [
    catalog,
    filteredOptions,
    isPickerOpen,
    pickerGroupedOptions,
    searchValue,
  ]);
  const pickerValue = (id: string, index: number) =>
    pickerGroupedOptions ? `${id}:${index}` : id;
  const initialIndex = pickerRows.findIndex(
    ({ option }) => option.id === state.zoneId,
  );
  const openPickerRafRef = useRef<number | null>(null);
  const focusSearchRafRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (openPickerRafRef.current !== null) {
        cancelAnimationFrame(openPickerRafRef.current);
        openPickerRafRef.current = null;
      }
      if (focusSearchRafRef.current !== null) {
        cancelAnimationFrame(focusSearchRafRef.current);
        focusSearchRafRef.current = null;
      }
    },
    [],
  );
  const menuActions = getTimeZoneMenuActions(state, {
    openPicker: () => {
      openingPickerRef.current = true;
      if (openPickerRafRef.current !== null) {
        cancelAnimationFrame(openPickerRafRef.current);
      }
      openPickerRafRef.current = requestAnimationFrame(() => {
        openPickerRafRef.current = null;
        setPickerOpenState(true);
      });
    },
    rename: onRename,
    makePrimary: onMakePrimary,
    makeSecondary: onMakeSecondary,
    add: onAddTimeZone,
    remove: onRemove,
    returnHome: onReturnHome,
  });
  const regularActions = menuActions.filter((action) => !action.destructive);
  const finalActions = menuActions.filter((action) => action.destructive);
  const onEscape = getTimeZoneMenuEscapeAction(state, onReturnHome);
  const popoverTrigger = trigger
    ? useGridAnchor
      ? trigger
      : cloneElement(
          trigger as ReactElement<{ ref?: Ref<HTMLButtonElement> }>,
          {
            ref: triggerAnchorRef,
          },
        )
    : null;

  return (
    <Popover open={isPickerOpen} onOpenChange={setPickerOpenState}>
      <PopoverAnchor
        virtualRef={useGridAnchor ? virtualAnchorRef : triggerVirtualAnchorRef}
      />
      {!pickerOnly && popoverTrigger ? (
        <ContextMenu open={contextMenuOpen} onOpenChange={setContextMenuOpen}>
          <ContextMenuTrigger
            asChild
            onClick={
              openPickerOnClick ? () => setPickerOpenState(true) : undefined
            }
          >
            {popoverTrigger}
          </ContextMenuTrigger>
          {contextMenuOpen ? (
            <ContextMenuContent
              onEscapeKeyDown={onEscape}
              onCloseAutoFocus={(event) => {
                if (openingPickerRef.current) {
                  event.preventDefault();
                  openingPickerRef.current = false;
                }
              }}
              onPointerUpCapture={(event) => {
                if (event.button === 2) event.preventDefault();
              }}
            >
              {regularActions.length > 0 ? (
                <ContextMenuGroup>
                  {regularActions.map((action) => (
                    <ContextMenuItem
                      key={action.id}
                      aria-label={labels[action.label]}
                      disabled={action.disabled}
                      className={
                        action.destructive
                          ? "text-destructive focus:text-destructive"
                          : undefined
                      }
                      onSelect={action.onSelect}
                    >
                      {labels[action.label]}
                      {action.shortcut ? (
                        <ContextMenuShortcut>
                          {action.shortcut}
                        </ContextMenuShortcut>
                      ) : null}
                    </ContextMenuItem>
                  ))}
                </ContextMenuGroup>
              ) : null}
              {regularActions.length > 0 && finalActions.length > 0 ? (
                <ContextMenuSeparator />
              ) : null}
              {finalActions.length > 0 ? (
                <ContextMenuGroup>
                  {finalActions.map((action) => (
                    <ContextMenuItem
                      key={action.id}
                      aria-label={labels[action.label]}
                      disabled={action.disabled}
                      className="text-destructive focus:text-destructive"
                      onSelect={action.onSelect}
                    >
                      {labels[action.label]}
                      {action.shortcut ? (
                        <ContextMenuShortcut>
                          {action.shortcut}
                        </ContextMenuShortcut>
                      ) : null}
                    </ContextMenuItem>
                  ))}
                </ContextMenuGroup>
              ) : null}
            </ContextMenuContent>
          ) : null}
        </ContextMenu>
      ) : null}
      {isPickerOpen ? (
        <PopoverContent
          align="start"
          alignOffset={pickerAlignOffset ?? (useGridAnchor ? 2.5 : 0)}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // Focus now so keys typed right after the shortcut land in the search; the frame pass
            // only recovers focus, so it never re-selects text the user has already typed over.
            const focusSearch = () => {
              searchInputRef.current?.focus();
              if (pickerSelectedText && !searchEdited) {
                searchInputRef.current?.select();
              }
            };
            focusSearch();
            if (focusSearchRafRef.current !== null) {
              cancelAnimationFrame(focusSearchRafRef.current);
            }
            focusSearchRafRef.current = requestAnimationFrame(() => {
              focusSearchRafRef.current = null;
              if (document.activeElement !== searchInputRef.current)
                focusSearch();
            });
          }}
          sideOffset={pickerSideOffset ?? (useGridAnchor ? -0.5 : 4)}
          style={{
            boxShadow: "var(--calendar-details-tooltip-shadow)",
            overflow: "hidden",
            translate: pickerPreserveSubpixelAnchor
              ? `${subpixelOffset.x}px ${subpixelOffset.y}px`
              : undefined,
          }}
          className={`calendar-time-zone-picker w-[380px] rounded-[10px] border-[color:var(--calendar-popover-border)] bg-[hsl(var(--calendar-details-tooltip-background))] p-0 ${pickerClassName ?? ""}`}
        >
          <Command
            defaultValue={pickerValue(state.zoneId, initialIndex)}
            shouldFilter={false}
            className="h-auto rounded-none bg-transparent [&_[cmdk-input-wrapper]]:h-[38px] [&_[cmdk-input-wrapper]]:border-0 [&_[cmdk-input-wrapper]]:px-0"
          >
            <CommandInput
              aria-label={labels.searchTimeZones}
              className="calendar-time-zone-search-input h-[38px] rounded-none px-[10px] py-0 font-[var(--calendar-content-font)] text-[13px] leading-[18px]"
              leading={null}
              onValueChange={(value) => {
                setSearchEdited(true);
                setSearchValue(value);
              }}
              placeholder={
                labels.searchTimeZonesPlaceholder ?? labels.searchTimeZones
              }
              ref={searchInputRef}
              value={
                searchEdited ? searchValue : (pickerSelectedText ?? searchValue)
              }
            />
            <div
              className={
                pickerGroupedOptions
                  ? "calendar-day-timezone-picker-list-frame"
                  : undefined
              }
            >
              <CommandList
                className="max-h-[317px] p-1"
                style={
                  pickerGroupedOptions
                    ? {
                        maxHeight:
                          298 +
                          pickerRows.filter((row) => row.showDivider).length *
                            9,
                      }
                    : undefined
                }
              >
                <CommandEmpty>{labels.noTimeZonesFound}</CommandEmpty>
                {pickerRows.map(({ option, showDivider }, index) => (
                  <Fragment key={`${index}-${option.id}`}>
                    {showDivider ? (
                      <div className="calendar-day-timezone-picker-divider" />
                    ) : null}
                    <CommandItem
                      data-time-zone-option={option.id}
                      value={pickerValue(option.id, index)}
                      className="h-7 gap-0 rounded-md px-[6px] py-[5px] text-[13px] leading-[18px]"
                      onSelect={() => {
                        onChangeTimeZone(option.id);
                        setPickerOpenState(false);
                      }}
                    >
                      <span className="calendar-time-zone-option-offset mr-2 shrink-0 text-muted-foreground tabular-nums">
                        {option.offsetLabel ?? ""}
                      </span>
                      <span className="calendar-time-zone-option-label min-w-0 flex-1 truncate">
                        {option.label}
                      </span>
                      {!pickerGroupedOptions && option.id === state.zoneId ? (
                        <IconCheck
                          aria-hidden="true"
                          className="text-muted-foreground"
                          size={16}
                        />
                      ) : null}
                    </CommandItem>
                  </Fragment>
                ))}
              </CommandList>
            </div>
          </Command>
        </PopoverContent>
      ) : null}
    </Popover>
  );
}

function normalizeTimeZoneSearch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[−–—]/gu, "-")
    .replace(/^(?:gmt|utc)\s*(?=[+-])/i, "")
    .trim()
    .toLowerCase();
}

function getTimeZoneOptionScore(option: TimeZoneOption, query: string): number {
  return (option.searchTerms ?? [option.label, option.id]).reduce(
    (score, term) => {
      const candidate = normalizeTimeZoneSearch(term);
      if (candidate === query) return Math.max(score, 3);
      if (candidate.startsWith(query)) return Math.max(score, 2);
      if (candidate.includes(query)) return Math.max(score, 1);
      return score;
    },
    0,
  );
}
