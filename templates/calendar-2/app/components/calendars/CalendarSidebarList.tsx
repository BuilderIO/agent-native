import { actionErrorMessage } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type { CalendarColor, CalendarSource } from "@shared/types";
import {
  IconCaretDownFilled,
  IconChevronDown,
  IconChevronsLeft,
  IconDots,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconRss,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import {
  Fragment,
  type CSSProperties,
  type ReactElement,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";

import { CalendarColorPickerMenu } from "@/components/CalendarColorPickerMenu";
import {
  RowContext,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { useHousePart, useIsHouseSkin } from "@/components/house/kit";
import {
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { isFailureReported } from "@/lib/reported-failure";

import {
  getCalendarSidebarMenuActions,
  getTeammateSidebarMenuActions,
  googleCalendarSettingsHref,
  type CalendarSidebarMenuAction,
  type TeammateSidebarMenuAction,
} from "./calendar-sidebar-menu-model";
import { CALENDAR_VISIBILITY_ERROR_TOAST_ID } from "./calendar-visibility-group";
import {
  CalendarAccountActions,
  type CalendarAccountActionLabels,
} from "./CalendarSidebarAccountActions";
import {
  CalendarRowMenuBody,
  calendarRowDropdownMenuKit,
  type CalendarRowMenuBlocking,
  type CalendarRowMenuColor,
  type CalendarRowMenuKit,
} from "./CalendarSidebarRowMenu";
import {
  useCalendarRowVisibility,
  type CalendarRowVisibility,
} from "./use-calendar-row-visibility";

import "./CalendarSidebarList.css";
import "./CalendarSidebarMiniMonth.css";
import "./CalendarSidebarMarkerAlignment.css";

const contextMenuKit: CalendarRowMenuKit = {
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
  RadioGroup: ContextMenuRadioGroup,
  RadioItem: ContextMenuRadioItem,
};

const providerMarkerColors: Record<string, readonly [string, string]> = {
  "#a4bdfc": ["rgb(149, 150, 255)", "rgb(158, 160, 255)"],
  "#7ae7bf": ["rgb(132, 222, 187)", "rgb(151, 230, 198)"],
  "#dbadff": ["rgb(153, 80, 255)", "rgb(155, 97, 249)"],
  "#ff887c": ["rgb(209, 99, 94)", "rgb(212, 110, 104)"],
  "#fbd75b": ["rgb(242, 184, 40)", "rgb(249, 195, 68)"],
  "#ffb878": ["rgb(254, 112, 50)", "rgb(255, 125, 68)"],
  "#46d6db": ["rgb(50, 165, 228)", "rgb(81, 172, 227)"],
  "#e1e1e1": ["rgb(179, 180, 180)", "rgb(189, 188, 188)"],
  "#5484ed": ["rgb(58, 130, 242)", "rgb(77, 137, 236)"],
  "#51b749": ["rgb(72, 202, 128)", "rgb(99, 209, 141)"],
  "#dc2127": ["rgb(238, 0, 13)", "rgb(242, 36, 32)"],
  "#ac725e": ["rgb(172, 109, 87)", "rgb(176, 117, 97)"],
  "#d06b64": ["rgb(209, 99, 93)", "rgb(212, 110, 103)"],
  "#f83a22": ["rgb(249, 37, 17)", "rgb(253, 62, 37)"],
  "#fa573c": ["rgb(251, 74, 48)", "rgb(255, 91, 63)"],
  "#ff7537": ["rgb(255, 107, 38)", "rgb(255, 121, 58)"],
  "#ffad46": ["rgb(254, 166, 50)", "rgb(255, 178, 74)"],
  "#42d692": ["rgb(0, 212, 138)", "rgb(72, 219, 150)"],
  "#16a765": ["rgb(0, 166, 93)", "rgb(30, 171, 104)"],
  "#7bd148": ["rgb(111, 206, 52)", "rgb(127, 214, 76)"],
  "#b3dc6c": ["rgb(171, 216, 93)", "rgb(184, 225, 112)"],
  "#fbe983": ["rgb(247, 227, 115)", "rgb(255, 239, 136)"],
  "#fad165": ["rgb(247, 203, 83)", "rgb(255, 214, 106)"],
  "#92e1c0": ["rgb(132, 222, 186)", "rgb(151, 230, 197)"],
  "#9fe1e7": ["rgb(146, 221, 228)", "rgb(164, 230, 236)"],
  "#9fc6e7": ["rgb(150, 194, 231)", "rgb(164, 203, 236)"],
  "#4986e7": ["rgb(58, 130, 241)", "rgb(77, 137, 235)"],
  "#9a9cff": ["rgb(149, 150, 255)", "rgb(158, 160, 255)"],
  "#b99aff": ["rgb(183, 147, 255)", "rgb(189, 158, 255)"],
  "#c2c2c2": ["rgb(189, 189, 189)", "rgb(199, 199, 199)"],
  "#cabdbf": ["rgb(198, 184, 186)", "rgb(207, 194, 196)"],
  "#cca6ac": ["rgb(202, 161, 167)", "rgb(209, 170, 176)"],
  "#f691b2": ["rgb(246, 136, 173)", "rgb(251, 149, 182)"],
  "#cd74e6": ["rgb(206, 105, 235)", "rgb(209, 120, 234)"],
  "#a47ae2": ["rgb(163, 114, 233)", "rgb(168, 126, 230)"],
  "#ed201d": ["rgb(238, 0, 13)", "rgb(242, 36, 32)"],
  "#d06b65": ["rgb(209, 99, 94)", "rgb(212, 110, 104)"],
  "#fd7941": ["rgb(254, 112, 50)", "rgb(255, 125, 68)"],
  "#f4be40": ["rgb(242, 184, 40)", "rgb(249, 195, 68)"],
  "#b3dc6d": ["rgb(171, 216, 94)", "rgb(184, 225, 113)"],
  "#7bd149": ["rgb(111, 206, 54)", "rgb(127, 214, 77)"],
  "#5ecc89": ["rgb(72, 202, 128)", "rgb(99, 209, 141)"],
  "#92e1c1": ["rgb(132, 222, 187)", "rgb(151, 230, 198)"],
  "#4ca8df": ["rgb(50, 165, 228)", "rgb(81, 172, 227)"],
  "#4986e8": ["rgb(58, 130, 242)", "rgb(77, 137, 236)"],
  "#9a9cfe": ["rgb(149, 150, 255)", "rgb(158, 160, 255)"],
  "#b99afe": ["rgb(183, 147, 255)", "rgb(189, 158, 255)"],
  "#985df6": ["rgb(153, 80, 255)", "rgb(155, 97, 249)"],
  "#f691b3": ["rgb(246, 136, 175)", "rgb(251, 149, 183)"],
  "#cca6ad": ["rgb(202, 161, 168)", "rgb(209, 170, 177)"],
  "#ac725f": ["rgb(172, 109, 88)", "rgb(176, 117, 98)"],
  "#b8b8b8": ["rgb(179, 180, 180)", "rgb(189, 188, 188)"],
};

export interface CalendarSidebarGroup {
  id: string;
  label: string;
  defaultLabel?: string;
  localGroupLabel?: "default" | "renamed";
  needsAttention?: boolean;
  canShowTeammateCalendar?: boolean;
  calendars: CalendarSidebarCalendar[];
}

export interface CalendarSidebarCalendar extends CalendarSource {
  canChangeColor: boolean;
  calendarColorValue?: string | null;
  markerKind?: "feed" | undefined;
  writeCapable: boolean;
  temporary?: boolean;
  pinned?: boolean;
}

export interface TeammateCalendarEntry {
  id: string;
  name: string;
  email?: string;
  color: CalendarColor;
  visible: boolean;
  avatarUrl?: string | null;
  pinned?: boolean;
}

export interface CalendarSidebarListLabels extends CalendarAccountActionLabels {
  calendarOptions: (name: string) => string;
  calendarVisibility: (name: string, willBeVisible: boolean) => string;
  color: string;
  colorFor: (color: CalendarColor) => string;
  defaultCalendar?: string;
  defaultCalendarDescription?: string;
  makeDefaultCalendar?: string;
  showOnlyCalendar: string;
  showEveryCalendar?: string;
  restoreVisibility?: string;
  pinCalendar?: string;
  meetWithTeammate?: string;
  googleCalendarSettings?: string;
  eventBlocking?: string;
  removeCalendarFromList?: string;
  removeTeammateFromList?: string;
  teammates?: string;
  hideTeammates?: string;
  teammateVisibility?: (name: string, willBeVisible: boolean) => string;
}

interface CalendarSidebarListBaseProps {
  groups: CalendarSidebarGroup[];
  rowVisibility?: CalendarRowVisibility | undefined;
  teammates?: TeammateCalendarEntry[];
  labels: CalendarSidebarListLabels;
  activeCalendarId: string;
  showGroupLabels?: boolean;
  showLocalAccountName?: boolean;
  pendingCalendarIds?: ReadonlySet<string>;
  pendingTeammateIds?: ReadonlySet<string>;
  onCalendarVisibilityChange: (
    calendar: CalendarSource,
    options: { exclusive: boolean },
  ) => void | Promise<void>;
  onCalendarColorChange: (
    calendar: CalendarSource,
    color: CalendarColor,
  ) => void;
  onMakeCalendarDefault?: (calendar: CalendarSource) => void;
  /** Calendars that can receive this calendar's events as blocks, and the toggle that sets the rule. */
  getCalendarBlocking?: (
    calendar: CalendarSource,
  ) => Omit<CalendarRowMenuBlocking, "label"> | undefined;
  onRemoveCalendarFromList?: (calendar: CalendarSource) => void;
  onRenameGroup?: (groupId: string, name: string | null) => void;
  onManageGroup?: (groupId: string) => void;
  onShowTeammateCalendar?: () => void;
  expandedCalendarId?: string | null;
  onToggleCalendar?: (calendar: CalendarSidebarCalendar) => void;
  /** Adds an event to this calendar, offered from the floating agenda panel's header. */
  onCreateEventInCalendar?: (calendar: CalendarSidebarCalendar) => void;
  renderExpandedContent?: (calendar: CalendarSidebarCalendar) => ReactElement;
  onTeammateVisibilityChange: (
    teammate: TeammateCalendarEntry,
    options: { exclusive: boolean },
  ) => void;
  onTeammateColorChange?: (
    teammate: TeammateCalendarEntry,
    color: CalendarColor,
  ) => void;
  onPinTeammateCalendar?: (teammate: TeammateCalendarEntry) => void;
  onMeetWithTeammate?: (teammate: TeammateCalendarEntry) => void;
  onRemoveTeammate?: (teammate: TeammateCalendarEntry) => void;
  onHideTeammates: () => void;
}

type CalendarSidebarGroupDisclosureProps =
  | {
      collapsedGroupIds: ReadonlySet<string>;
      onGroupCollapseChange: (groupId: string, collapsed: boolean) => void;
    }
  | {
      collapsedGroupIds?: undefined;
      onGroupCollapseChange?: (groupId: string, collapsed: boolean) => void;
    };

export type CalendarSidebarListProps = CalendarSidebarListBaseProps &
  CalendarSidebarGroupDisclosureProps;

function CalendarFeedGlyph() {
  return (
    <span aria-hidden="true" className="calendar-sidebar-feed-icon">
      <IconRss
        size={10}
        strokeLinecap="butt"
        strokeLinejoin="miter"
        strokeWidth={2}
      />
    </span>
  );
}

function CalendarVisibilityGlyph({ visible }: { visible: boolean }) {
  if (!visible) {
    return (
      <IconEyeOff
        aria-hidden="true"
        size={18}
        strokeLinecap="butt"
        strokeLinejoin="miter"
        strokeWidth={1.333}
      />
    );
  }

  return (
    <IconEye
      aria-hidden="true"
      size={19}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      strokeWidth={1}
    />
  );
}

// The "Default" marker on the active calendar row explains itself through its own title, shown on
// hover (from settingsView.calendars.defaultDescription). A native title keeps the sidebar row's
// DOM unchanged; a styled tooltip would change it.
function DefaultCalendarBadge({
  label,
  description,
}: {
  label: string;
  description?: string | undefined;
}) {
  return (
    <span className="calendar-default-calendar-badge" title={description}>
      {label}
    </span>
  );
}

const AGENDA_OVERLAY_QUERY =
  "(min-width: 961px) and (pointer: fine), (min-width: 1101px)";

function subscribeAgendaOverlay(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(AGENDA_OVERLAY_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function agendaOverlaySnapshot() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia(AGENDA_OVERLAY_QUERY).matches
  );
}

export function CalendarSidebarList({
  groups,
  rowVisibility: sharedRowVisibility,
  teammates = [],
  labels,
  activeCalendarId,
  showGroupLabels = true,
  showLocalAccountName = false,
  collapsedGroupIds,
  onGroupCollapseChange,
  pendingCalendarIds = new Set(),
  pendingTeammateIds = new Set(),
  onCalendarVisibilityChange,
  onCalendarColorChange,
  onMakeCalendarDefault,
  getCalendarBlocking,
  onRemoveCalendarFromList,
  onRenameGroup,
  onManageGroup,
  onShowTeammateCalendar,
  expandedCalendarId = null,
  onToggleCalendar,
  onCreateEventInCalendar,
  renderExpandedContent,
  onTeammateVisibilityChange,
  onTeammateColorChange,
  onPinTeammateCalendar,
  onMeetWithTeammate,
  onRemoveTeammate,
  onHideTeammates,
}: CalendarSidebarListProps) {
  const t = useT();
  const house = useIsHouseSkin();
  const GroupChevron = house ? IconChevronDown : IconCaretDownFilled;
  const houseSection = useHousePart("shell.sidebar-section");
  const houseItem = useHousePart("shell.sidebar-item");
  const instanceId = useId();
  const agendaOverlay = useSyncExternalStore(
    subscribeAgendaOverlay,
    agendaOverlaySnapshot,
    () => false,
  );
  const [agendaShell, setAgendaShell] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setAgendaShell(document.querySelector<HTMLElement>(".calendar-shell"));
  }, []);
  const allCalendars = groups.flatMap((group) => group.calendars);
  const hasMultipleCalendars = allCalendars.length > 1;
  const [localCollapsedGroupIds, setLocalCollapsedGroupIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const localRowVisibility = useCalendarRowVisibility(
    allCalendars,
    onCalendarVisibilityChange,
    (error) =>
      sonnerToast.error(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
        { id: CALENDAR_VISIBILITY_ERROR_TOAST_ID },
      ),
  );
  const rowVisibility = sharedRowVisibility ?? localRowVisibility;
  const [altHeld, setAltHeld] = useState(false);
  useEffect(() => {
    const track = (event: KeyboardEvent) => setAltHeld(event.altKey);
    const release = () => setAltHeld(false);
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
      window.removeEventListener("blur", release);
    };
  }, []);
  const { restoringVisibilityCalendarId } = rowVisibility;
  const teammateVisibilityLabel = (name: string, willBeVisible: boolean) =>
    labels.teammateVisibility?.(name, willBeVisible) ?? "";
  const teammateActionLabel = (action: TeammateSidebarMenuAction) => {
    if (action.label === "pinCalendar") {
      return (
        labels.pinCalendar ??
        t("calendarStudio.pinCalendar", {
          defaultValue: "Pin to calendar list",
        })
      );
    }
    if (action.label === "meetWithTeammate") {
      return (
        labels.meetWithTeammate ??
        t(/* i18n-key-ignore */ "calendarStudio.meetWithTeammate", {
          defaultValue: "Meet with teammate",
        })
      );
    }
    if (action.label === "removeTeammateFromList") {
      return (
        labels.removeTeammateFromList ??
        t(/* i18n-key-ignore */ "calendarStudio.removeTeammateFromList", {
          defaultValue: "Remove teammate from list",
        })
      );
    }
    return labels[action.label] ?? labels.showOnlyCalendar;
  };
  const teammateSection =
    teammates.length > 0 &&
    labels.teammates &&
    labels.hideTeammates &&
    labels.teammateVisibility ? (
      <section
        aria-label={labels.teammates}
        className="calendar-teammate-group rounded-md border border-border bg-card p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="calendar-list-heading m-0 flex items-center gap-1.5">
            <IconUsers aria-hidden="true" size={14} />
            {labels.teammates}
          </h3>
          <button
            aria-label={labels.hideTeammates}
            className="inline-grid size-6 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            onClick={onHideTeammates}
            title={labels.hideTeammates}
            type="button"
          >
            <IconX aria-hidden="true" size={14} />
          </button>
        </div>
        {teammates.map((teammate) => {
          const pending = pendingTeammateIds.has(teammate.id);
          const marker: ReactElement = teammate.avatarUrl ? (
            <img
              alt=""
              className="size-4 shrink-0 rounded-full object-cover"
              src={teammate.avatarUrl}
            />
          ) : (
            <span
              aria-hidden="true"
              className="calendar-color-dot"
              data-color={teammate.color}
              data-visible={teammate.visible}
            >
              <span
                className="calendar-color-picker-swatch"
                data-color={teammate.color}
              />
            </span>
          );
          const teammateMenuActions = getTeammateSidebarMenuActions({
            ...(teammate.pinned !== undefined
              ? { pinned: teammate.pinned }
              : {}),
            onShowOnlyCalendar: () =>
              onTeammateVisibilityChange(teammate, { exclusive: true }),
            ...(onPinTeammateCalendar
              ? { onPinCalendar: () => onPinTeammateCalendar(teammate) }
              : {}),
            ...(onMeetWithTeammate
              ? { onMeetWithTeammate: () => onMeetWithTeammate(teammate) }
              : {}),
            ...(onRemoveTeammate
              ? { onRemoveTeammate: () => onRemoveTeammate(teammate) }
              : {}),
          });
          const teammateMenuColor: CalendarRowMenuColor | undefined =
            onTeammateColorChange && teammate.pinned === true
              ? {
                  selected: teammate.color,
                  label: labels.color,
                  getColorLabel: labels.colorFor,
                  onSelect: (color) => onTeammateColorChange(teammate, color),
                }
              : undefined;
          const teammateHasMenu =
            teammateMenuActions.length > 0 || teammateMenuColor !== undefined;
          const teammateRowElement = (
            <div
              className="calendar-list-row calendar-teammate-row"
              data-visible={teammate.visible}
            >
              {marker}
              <span className="calendar-list-name">{teammate.name}</span>
              <div
                className="calendar-row-actions"
                data-has-menu={teammateHasMenu}
                data-visible={teammate.visible}
              >
                {teammateHasMenu ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        aria-label={labels.calendarOptions(teammate.name)}
                        className="calendar-row-menu-trigger"
                        disabled={pending}
                        onClick={(event) => event.stopPropagation()}
                        type="button"
                      >
                        <IconDots aria-hidden="true" size={15} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="w-80"
                      side="right"
                      sideOffset={4}
                    >
                      <CalendarRowMenuBody
                        actionLabel={teammateActionLabel}
                        actions={teammateMenuActions}
                        {...(teammateMenuColor
                          ? { color: teammateMenuColor }
                          : {})}
                        kit={calendarRowDropdownMenuKit}
                      />
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
                <button
                  aria-label={teammateVisibilityLabel(
                    teammate.name,
                    !teammate.visible,
                  )}
                  aria-pressed={teammate.visible}
                  className="calendar-visibility-toggle"
                  data-visible={teammate.visible}
                  disabled={pending}
                  onClick={(event) =>
                    onTeammateVisibilityChange(teammate, {
                      exclusive: event.altKey,
                    })
                  }
                  title={teammateVisibilityLabel(
                    teammate.name,
                    !teammate.visible,
                  )}
                  type="button"
                >
                  <CalendarVisibilityGlyph visible={teammate.visible} />
                </button>
              </div>
            </div>
          );

          return (
            <Fragment key={teammate.id}>
              {teammateHasMenu ? (
                <RowContext disabled={pending} target={teammateRowElement}>
                  <CalendarRowMenuBody
                    actionLabel={teammateActionLabel}
                    actions={teammateMenuActions}
                    {...(teammateMenuColor ? { color: teammateMenuColor } : {})}
                    kit={house ? calendarRowDropdownMenuKit : contextMenuKit}
                  />
                </RowContext>
              ) : (
                teammateRowElement
              )}
            </Fragment>
          );
        })}
      </section>
    ) : null;

  return (
    <div className="calendar-list calendar-sidebar-list">
      {teammateSection}
      {groups.map((group) => {
        const localAccountName = showLocalAccountName
          ? group.calendars.find(({ name }) =>
              /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name),
            )?.name
          : undefined;
        const defaultLabel = group.localGroupLabel
          ? (localAccountName ?? t("calendarStudio.myCalendars"))
          : (group.defaultLabel ?? group.label);
        const groupLabel =
          group.localGroupLabel === "default" ? defaultLabel : group.label;
        const groupDomId = `calendar-account-group-${encodeURIComponent(instanceId)}-${encodeURIComponent(group.id)}`;
        const toggleId = `${groupDomId}-toggle`;
        const contentId = `${groupDomId}-content`;
        const controlled = collapsedGroupIds !== undefined;
        const isCollapsed =
          showGroupLabels &&
          (collapsedGroupIds ?? localCollapsedGroupIds).has(group.id);
        const toggleGroup = () => {
          const nextCollapsed = !isCollapsed;
          if (controlled) {
            onGroupCollapseChange(group.id, nextCollapsed);
            return;
          }

          setLocalCollapsedGroupIds((current) => {
            const next = new Set(current);
            if (nextCollapsed) next.add(group.id);
            else next.delete(group.id);
            return next;
          });
          onGroupCollapseChange?.(group.id, nextCollapsed);
        };

        return (
          <section
            aria-label={showGroupLabels ? undefined : groupLabel}
            aria-labelledby={showGroupLabels ? toggleId : undefined}
            className="calendar-account-group"
            key={group.id}
          >
            {showGroupLabels ? (
              <button
                aria-controls={contentId}
                aria-expanded={!isCollapsed}
                className="calendar-list-heading calendar-account-group-toggle"
                {...houseSection}
                id={toggleId}
                onClick={toggleGroup}
                type="button"
              >
                <span>{groupLabel}</span>
                <GroupChevron aria-hidden="true" size={14} />
              </button>
            ) : null}
            {showGroupLabels &&
            (onRenameGroup || onManageGroup || onShowTeammateCalendar) ? (
              <CalendarAccountActions
                defaultLabel={defaultLabel}
                groupId={group.id}
                label={groupLabel}
                labels={labels}
                needsAttention={group.needsAttention === true}
                canShowTeammateCalendar={group.canShowTeammateCalendar === true}
                {...(onShowTeammateCalendar ? { onShowTeammateCalendar } : {})}
                {...(onManageGroup ? { onManage: onManageGroup } : {})}
                {...(onRenameGroup ? { onRename: onRenameGroup } : {})}
              />
            ) : null}
            <div
              className="calendar-account-group-content"
              data-collapsed={isCollapsed}
              hidden={isCollapsed}
              id={contentId}
            >
              {group.calendars.map((calendar) => {
                const canChangeColor = calendar.canChangeColor;
                const pending = pendingCalendarIds.has(calendar.id);
                const canExpand = Boolean(
                  onToggleCalendar && renderExpandedContent,
                );
                const isExpanded = expandedCalendarId === calendar.id;
                const isDefault = calendar.id === activeCalendarId;
                const { exclusiveActionLabel, toggleExclusiveVisibility } =
                  rowVisibility.forCalendar(calendar);
                const toggleId = `calendar-agenda-toggle-${encodeURIComponent(calendar.id)}`;
                const panelId = `calendar-agenda-${encodeURIComponent(calendar.id)}`;
                const settingsHref = googleCalendarSettingsHref(calendar);
                const menuActions = getCalendarSidebarMenuActions({
                  hasMultipleCalendars,
                  exclusiveActionLabel,
                  canMakeDefault:
                    Boolean(onMakeCalendarDefault) &&
                    !calendar.temporary &&
                    !calendar.pinned,
                  isDefault: calendar.id === activeCalendarId,
                  writeCapable: calendar.writeCapable,
                  onMakeDefault: () => onMakeCalendarDefault?.(calendar),
                  onShowOnlyCalendar: () => void toggleExclusiveVisibility(),
                  // A teammate's calendar is not the user's to remove from the list, so the remove
                  // action is not offered for it.
                  canRemoveFromList:
                    Boolean(onRemoveCalendarFromList) &&
                    calendar.visibilityGroup !== "participant",
                  removeFromListBlocked: calendar.primary === true,
                  ...(onRemoveCalendarFromList
                    ? {
                        onRemoveFromList: () =>
                          onRemoveCalendarFromList(calendar),
                      }
                    : {}),
                  ...(settingsHref !== undefined ? { settingsHref } : {}),
                  onOpenSettings: (href) =>
                    window.open(href, "_blank", "noopener,noreferrer"),
                });
                const menuColor: CalendarRowMenuColor | undefined =
                  canChangeColor
                    ? {
                        selected: calendar.color,
                        label: labels.color,
                        getColorLabel: labels.colorFor,
                        onSelect: (color) =>
                          onCalendarColorChange(calendar, color),
                      }
                    : undefined;
                const blockingMenu =
                  calendar.visibilityGroup !== "participant" &&
                  calendar.markerKind !== "feed"
                    ? getCalendarBlocking?.(calendar)
                    : undefined;
                const menuBlocking: CalendarRowMenuBlocking | undefined =
                  labels.eventBlocking && blockingMenu
                    ? { label: labels.eventBlocking, ...blockingMenu }
                    : undefined;
                const hasMenu =
                  menuActions.length > 0 ||
                  canChangeColor ||
                  menuBlocking !== undefined;
                const actionLabel = (action: CalendarSidebarMenuAction) =>
                  labels[action.label] ?? labels.showOnlyCalendar;
                const rowMenuLocked =
                  pending || restoringVisibilityCalendarId !== null;
                const canContextMenu =
                  hasMenu && calendar.visibilityGroup !== "participant";
                const exactColor = calendar.calendarColorValue?.trim();
                const validExactColor =
                  exactColor && /^#[\da-f]{6}$/i.test(exactColor)
                    ? exactColor
                    : undefined;
                const providerColors = calendar.providerBackgroundColor
                  ? providerMarkerColors[
                      calendar.providerBackgroundColor.toLowerCase()
                    ]
                  : undefined;
                const exactColorStyle =
                  validExactColor || providerColors
                    ? ({
                        ...(validExactColor
                          ? {
                              "--calendar-sidebar-exact-color": validExactColor,
                            }
                          : {}),
                        ...(providerColors
                          ? {
                              "--calendar-sidebar-provider-light":
                                providerColors[0],
                              "--calendar-sidebar-provider-dark":
                                providerColors[1],
                            }
                          : {}),
                      } as CSSProperties)
                    : undefined;
                const colorTrigger = (
                  <button
                    aria-label={`${labels.color} ${calendar.name}`}
                    className="calendar-color-dot"
                    data-active={calendar.id === activeCalendarId}
                    data-color={calendar.color}
                    data-color-value={validExactColor ? "true" : undefined}
                    data-provider-color={providerColors ? "true" : undefined}
                    data-visible={calendar.visible}
                    disabled={pending}
                    onClick={(event) => event.stopPropagation()}
                    style={exactColorStyle}
                    title={`${labels.color} ${calendar.name}`}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className="calendar-color-picker-swatch"
                      data-color={calendar.color}
                      data-color-value={validExactColor ? "true" : undefined}
                      data-marker-kind={calendar.markerKind}
                    >
                      {calendar.markerKind === "feed" ? (
                        <CalendarFeedGlyph />
                      ) : null}
                    </span>
                  </button>
                );

                const renderOptionsMenu = (triggerClassName: string) =>
                  hasMenu ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          aria-label={labels.calendarOptions(calendar.name)}
                          className={triggerClassName}
                          disabled={rowMenuLocked}
                          onClick={(event) => event.stopPropagation()}
                          type="button"
                        >
                          <IconDots aria-hidden="true" size={15} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        className="w-80"
                        onClick={(event) => event.stopPropagation()}
                        side="right"
                        sideOffset={4}
                      >
                        <CalendarRowMenuBody
                          actionLabel={actionLabel}
                          actions={menuActions}
                          {...(menuColor ? { color: menuColor } : {})}
                          {...(menuBlocking ? { blocking: menuBlocking } : {})}
                          kit={calendarRowDropdownMenuKit}
                        />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null;

                const rowElement = (
                  <div
                    className="calendar-row-frame"
                    data-visible={calendar.visible}
                  >
                    <div
                      className="calendar-list-row"
                      {...houseItem}
                      data-color-picker={canChangeColor}
                      data-expanded={isExpanded}
                      data-visible={calendar.visible}
                    >
                      {canChangeColor ? (
                        <CalendarColorPickerMenu
                          align="start"
                          getColorLabel={labels.colorFor}
                          onSelect={(color) =>
                            onCalendarColorChange(calendar, color)
                          }
                          selectedColor={calendar.color}
                          trigger={colorTrigger}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="calendar-color-dot"
                          data-active={calendar.id === activeCalendarId}
                          data-color={calendar.color}
                          data-color-value={
                            validExactColor ? "true" : undefined
                          }
                          data-visible={calendar.visible}
                          data-provider-color={
                            providerColors ? "true" : undefined
                          }
                          style={exactColorStyle}
                        >
                          <span
                            className="calendar-color-picker-swatch"
                            data-color={calendar.color}
                            data-color-value={
                              validExactColor ? "true" : undefined
                            }
                            data-marker-kind={calendar.markerKind}
                          >
                            {calendar.markerKind === "feed" ? (
                              <CalendarFeedGlyph />
                            ) : null}
                          </span>
                        </span>
                      )}
                      {canExpand ? (
                        <button
                          aria-controls={panelId}
                          aria-expanded={isExpanded}
                          className="calendar-list-name calendar-agenda-toggle"
                          id={toggleId}
                          onClick={(event) => {
                            event.stopPropagation();
                            onToggleCalendar?.(calendar);
                          }}
                          type="button"
                        >
                          <div className="calendar-sidebar-calendar-name">
                            {calendar.name}
                          </div>
                          {isDefault && labels.defaultCalendar ? (
                            <DefaultCalendarBadge
                              label={labels.defaultCalendar}
                              description={labels.defaultCalendarDescription}
                            />
                          ) : null}
                        </button>
                      ) : (
                        <span className="calendar-list-name calendar-sidebar-calendar-name-wrap">
                          <div className="calendar-sidebar-calendar-name">
                            {calendar.name}
                          </div>
                          {isDefault && labels.defaultCalendar ? (
                            <DefaultCalendarBadge
                              label={labels.defaultCalendar}
                              description={labels.defaultCalendarDescription}
                            />
                          ) : null}
                        </span>
                      )}
                      <div
                        className="calendar-row-actions"
                        data-has-menu={hasMenu}
                        data-visible={calendar.visible}
                      >
                        {renderOptionsMenu("calendar-row-menu-trigger")}
                        <button
                          aria-label={labels.calendarVisibility(
                            calendar.name,
                            !calendar.visible,
                          )}
                          aria-pressed={calendar.visible}
                          className="calendar-visibility-toggle"
                          data-visible={calendar.visible}
                          disabled={
                            pending || restoringVisibilityCalendarId !== null
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            if (event.altKey) {
                              void toggleExclusiveVisibility();
                              return;
                            }

                            rowVisibility.clear();
                            void Promise.resolve(
                              onCalendarVisibilityChange(calendar, {
                                exclusive: false,
                              }),
                            ).catch((error) => {
                              if (isFailureReported(error)) return;
                              sonnerToast.error(
                                actionErrorMessage(error) ??
                                  t("calendarStudio.changeFailed"),
                                { id: CALENDAR_VISIBILITY_ERROR_TOAST_ID },
                              );
                            });
                          }}
                          title={
                            altHeld
                              ? (labels[exclusiveActionLabel] ??
                                labels.showOnlyCalendar)
                              : labels.calendarVisibility(
                                  calendar.name,
                                  !calendar.visible,
                                )
                          }
                          type="button"
                        >
                          <CalendarVisibilityGlyph visible={calendar.visible} />
                        </button>
                      </div>
                    </div>
                  </div>
                );

                return (
                  <Fragment key={calendar.id}>
                    {canContextMenu ? (
                      <RowContext disabled={rowMenuLocked} target={rowElement}>
                        <CalendarRowMenuBody
                          actionLabel={actionLabel}
                          actions={menuActions}
                          {...(menuColor ? { color: menuColor } : {})}
                          {...(menuBlocking ? { blocking: menuBlocking } : {})}
                          kit={
                            house ? calendarRowDropdownMenuKit : contextMenuKit
                          }
                        />
                      </RowContext>
                    ) : (
                      rowElement
                    )}
                    {canExpand ? (
                      isExpanded && agendaOverlay && agendaShell ? (
                        createPortal(
                          <div
                            aria-labelledby={toggleId}
                            className="calendar-sidebar-agenda"
                            data-overlay="true"
                            id={panelId}
                            role="region"
                          >
                            <div className="calendar-sidebar-agenda-header">
                              <span
                                aria-hidden="true"
                                className="calendar-color-dot"
                                data-color={calendar.color}
                                data-color-value={
                                  validExactColor ? "true" : undefined
                                }
                                data-provider-color={
                                  providerColors ? "true" : undefined
                                }
                                data-visible="true"
                                style={exactColorStyle}
                              >
                                <span
                                  className="calendar-color-picker-swatch"
                                  data-color={calendar.color}
                                  data-color-value={
                                    validExactColor ? "true" : undefined
                                  }
                                  data-marker-kind={calendar.markerKind}
                                />
                              </span>
                              <h2 className="calendar-sidebar-agenda-title">
                                {calendar.name}
                              </h2>
                              {renderOptionsMenu(
                                "calendar-sidebar-agenda-action",
                              )}
                              {calendar.writeCapable &&
                              onCreateEventInCalendar ? (
                                <button
                                  aria-label={t("calendarStudio.createEvent")}
                                  className="calendar-sidebar-agenda-action"
                                  onClick={() =>
                                    onCreateEventInCalendar(calendar)
                                  }
                                  type="button"
                                >
                                  <IconPlus aria-hidden="true" size={15} />
                                </button>
                              ) : null}
                              <button
                                aria-label={t("calendarStudio.close")}
                                className="calendar-sidebar-agenda-action"
                                onClick={() => onToggleCalendar?.(calendar)}
                                type="button"
                              >
                                <IconChevronsLeft
                                  aria-hidden="true"
                                  size={15}
                                />
                              </button>
                            </div>
                            {renderExpandedContent?.(calendar)}
                          </div>,
                          agendaShell,
                        )
                      ) : (
                        <div
                          aria-labelledby={toggleId}
                          className="calendar-sidebar-agenda"
                          hidden={!isExpanded}
                          id={panelId}
                          role="region"
                        >
                          {isExpanded
                            ? renderExpandedContent?.(calendar)
                            : null}
                        </div>
                      )
                    ) : null}
                  </Fragment>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
