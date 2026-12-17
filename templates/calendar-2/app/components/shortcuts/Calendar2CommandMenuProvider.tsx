import {
  CommandMenu,
  COMMAND_MENU_OPEN_EVENT,
} from "@agent-native/toolkit/app/shared";
import { Kbd } from "@/components/ui/base-ui/kbd";
import {
  CommandEmpty,
  CommandItem as CommandItemPrimitive,
} from "@/components/ui/command";
import {
  IconArrowBack,
  IconArrowsDownUp,
  IconArrowsUpDown,
  IconCornerDownLeft,
} from "@tabler/icons-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useIsHouseSkin } from "@/components/house/kit";
import {
  calendarShortcutModifierGlyph,
  calendarShortcutOptionKeyLabel,
} from "@/lib/calendar-keyboard-shortcuts";

import { CalendarHouseCommandMenu } from "../command-menu/CalendarHouseCommandMenu";
import { stopSelectionWrap } from "../command-menu/stop-selection-wrap";
import { platformShortcutHintParts, splitShortcutHint } from "./shortcut-hint";

export const CALENDAR_TRAVEL_TIME_ZONE_EVENT = "calendar:travel-time-zone";

export const CALENDAR_PEOPLE_SEARCH_EVENT = "calendar:people-search";

export const CALENDAR2_COMMAND_MENU_DISMISS_EVENT =
  "calendar:command-menu-dismiss";

export const CALENDAR2_COMMAND_GROUP_ORDER = [
  "context",
  "calendar",
  "navigation",
  "timeZones",
  "app",
  "calendars",
  "view",
  "settingsHelp",
  "accounts",
  "development",
  "about",
] as const;

export type Calendar2CommandGroupId =
  (typeof CALENDAR2_COMMAND_GROUP_ORDER)[number];

export const CALENDAR2_COMMAND_IDS = [
  "joinUpcomingMeeting",
  "createEvent",
  "meetWith",
  "showTeammateCalendar",
  "createRecurringSchedulingLink",
  "createOneOffSchedulingLink",
  "addDatabase",
  "hideTeammateCalendars",
  "goToDate",
  "goToToday",
  "alignToday",
  "nextPeriod",
  "previousPeriod",
  "search",
  "travelToTimeZone",
  "showAdditionalTimeZones",
  "hideTimeZone",
  "makePrimaryTimeZone",
  "travelBackHome",
  "showMenuBarCalendar",
  "toggleSidebar",
  "toggleAllDaySection",
  "setTheme",
  "developmentNotice",
  "setWeekStart",
  "dayView",
  "weekView",
  "monthView",
  "setDisplayedDays",
  "hideDays",
  "unhideDays",
  "selectAll",
  "resetGridDensity",
  "zoomGridDensityIn",
  "zoomGridDensityOut",
  "toggleWeekends",
  "toggleDeclinedEvents",
  "toggleWeekNumbers",
  "clearAdditionalTimeZones",
  "refer",
  "downloadMobileApp",
  "downloadDesktopApp",
  "shortcutHelp",
  "settings",
  "feedback",
  "addCalendarAccount",
  "manageCalendarAccounts",
  "signOut",
  "checkForUpdates",
  "about",
] as const;

export type Calendar2CommandId = (typeof CALENDAR2_COMMAND_IDS)[number];

export interface Calendar2CommandSection {
  id: string;
  heading: string;
  commands: readonly Calendar2CommandRegistration[];
}

export interface Calendar2CommandSubmenu {
  id: string;
  heading: string;
  placeholder?: string;
  /** Parent command title shown as a chip above the input. */
  chip?: string;
  commands: readonly Calendar2CommandRegistration[];
  getSearchCommands?: (
    query: string,
  ) => readonly Calendar2CommandRegistration[];
  getSearchGroups?: (query: string) => readonly Calendar2CommandSection[];
  escapeClosesMenu?: boolean;
  hideEmptyState?: boolean;
  hideUtilityCommands?: boolean;
  className?: string;
}

export interface Calendar2CommandRegistration {
  id: string;
  group: Calendar2CommandGroupId;
  label: string;
  /** Muted text after the label, e.g. a person's email beside their name. */
  subtitle?: string | undefined;
  searchTerms?: readonly string[] | undefined;
  weightedSearchTerms?: readonly { term: string; weight: number }[] | undefined;
  shortcut?: readonly string[] | undefined;
  visible?: boolean | undefined;
  disabled?: boolean | undefined;
  closeMenuOnSelect?: boolean | undefined;
  matchMode?: "fuzzy" | "exact" | "always" | undefined;
  /** Listed only once a query is typed, never in the empty root list. */
  hiddenAtRoot?: boolean | undefined;
  onSelect?: (() => void) | undefined;
  submenu?: Calendar2CommandSubmenu | undefined;
}

export interface Calendar2CommandMenuLabels {
  placeholder: string;
  empty: string;
  searchGroup: string;
  groups: Record<Calendar2CommandGroupId, string>;
  commands?: Partial<Record<Calendar2CommandId, string | undefined>>;
  footer?: {
    navigate: string;
    select: string;
    close: string;
  };
  formatDayCount?: (count: number) => string;
  formatCalendarVisibility?: (calendar: {
    id: string;
    label: string;
    visible: boolean;
  }) => string;
  searchEventsForQuery: (query: string) => string;
}

export interface Calendar2CommandCalendar {
  id: string;
  label: string;
  visible: boolean;
}

export interface Calendar2CommandMenuState {
  currentView?: "day" | "week" | "month" | "multiDay" | undefined;
  showingShortcutHelp?: boolean | undefined;
  todayShortcutUsesToday?: boolean | undefined;
  isDesktop?: boolean | undefined;
  menuBarShortcut?: readonly string[] | undefined;
  canShowTeammateCalendars?: boolean | undefined;
  showingTeammateCalendars?: boolean | undefined;
  canShowAllDayToggle?: boolean | undefined;
  canAddTimeZone?: boolean | undefined;
  displayedTimeZoneCount?: number | undefined;
  additionalTimeZoneCount?: number | undefined;
  hasTemporaryTimeZone?: boolean | undefined;
  canMeetWith?: boolean | undefined;
  canHideDays?: boolean | undefined;
  hasHiddenDays?: boolean | undefined;
  isDevelopment?: boolean | undefined;
  calendars?: readonly Calendar2CommandCalendar[] | undefined;
  dayCounts?: readonly number[] | undefined;
}

export type Calendar2CommandMenuActions = Omit<
  Partial<Record<Calendar2CommandId, () => void>>,
  "setDisplayedDays" | "toggleCalendarVisibility"
> & {
  setDisplayedDays?: (count: number) => void;
  toggleCalendarVisibility?: (calendarId: string) => void;
};

export interface Calendar2CommandMenuRegistryInput {
  labels: Calendar2CommandMenuLabels;
  actions: Calendar2CommandMenuActions;
  state?: Calendar2CommandMenuState;
  submenus?: Partial<Record<Calendar2CommandId, Calendar2CommandSubmenu>>;
  contextCommands?: readonly Calendar2CommandRegistration[];
  developmentCommands?: readonly Calendar2CommandRegistration[];
  getRootDynamicCommands?:
    | ((query: string) => readonly Calendar2CommandRegistration[])
    | undefined;
  shortcuts?: Partial<Record<Calendar2CommandId, readonly string[]>>;
}

export interface Calendar2CommandMenuRegistry {
  commands: readonly Calendar2CommandRegistration[];
  getRootDynamicCommands?:
    | ((query: string) => readonly Calendar2CommandRegistration[])
    | undefined;
}

export const CALENDAR2_COMMAND_DEFAULT_SHORTCUTS: Partial<
  Record<Calendar2CommandId, readonly string[]>
> = {
  joinUpcomingMeeting: ["⌘", "J"],
  createEvent: ["C"],
  meetWith: ["F"],
  showTeammateCalendar: ["P"],
  createOneOffSchedulingLink: ["S"],
  addDatabase: ["O"],
  hideTeammateCalendars: ["Esc"],
  goToDate: ["."],
  nextPeriod: ["J"],
  previousPeriod: ["K"],
  search: ["/"],
  travelToTimeZone: ["Z"],
  travelBackHome: ["Esc"],
  toggleSidebar: ["`"],
  toggleAllDaySection: ["Shift", "⌘", "A"],
  dayView: ["1", "D"],
  weekView: ["0", "W"],
  monthView: ["M"],
  selectAll: ["⌘", "A"],
  resetGridDensity: ["Shift", "⌘", "0"],
  zoomGridDensityIn: ["Shift", "⌘", "."],
  zoomGridDensityOut: ["Shift", "⌘", ","],
  toggleWeekends: ["Shift", "⌘", "E"],
  toggleDeclinedEvents: ["Shift", "⌘", "D"],
  shortcutHelp: ["?"],
  settings: ["⌘", ","],
};

export const CALENDAR2_COMMAND_DEFAULT_SEARCH_TERMS: Partial<
  Record<Calendar2CommandId, readonly string[]>
> = {
  about: ["version"],
  // `manageCalendarAccounts` keeps its aliases in the command adapter, which owns that command's
  // final term list (see calendar-command-adapter.ts); an entry here would be overwritten and read
  // as if it were live. hideDays and unhideDays share the alias "show", so searching "show" lists
  // both.
  hideDays: ["show"],
  unhideDays: ["show"],
  createEvent: ["creation", "compose", "new"],
  meetWith: [
    "teammate",
    "team mate",
    "quick",
    "meeting",
    "colleagues",
    "friends",
    "booking",
    "schedule",
    "scheduling",
    "overlay",
    "view",
    "team",
  ],
  showTeammateCalendar: [
    "teammate",
    "team mate",
    "team",
    "calendar",
    "add",
    "availability",
    "available",
    "booking",
    "check",
    "colleagues",
    "friends",
    "hide",
    "overlay",
    "people",
    "person",
    "schedule",
    "scheduling",
    "view",
  ],
  createRecurringSchedulingLink: [
    "recurring",
    "repeat",
    "schedule",
    "scheduling",
    "booking",
    "holds",
    "marking",
    "propose",
    "selecting",
    "selection",
    "slots",
    "suggesting",
    "suggestion",
  ],
  createOneOffSchedulingLink: [
    "one off",
    "one time",
    "schedule",
    "scheduling",
    "booking",
    "availability",
    // The recurring and one-time booking commands share one availability keyword array, so both
    // carry the same eight aliases.
    "holds",
    "marking",
    "propose",
    "selecting",
    "selection",
    "slots",
    "suggesting",
    "suggestion",
  ],
  addDatabase: [
    "database",
    "calendar",
    "add",
    "calendars",
    "check",
    "databases",
    "db",
    "overlay",
    "view",
  ],
  addCalendarAccount: [
    "integrations",
    "multiple",
    "secondary",
    "login",
    "signin",
    "connect",
    "sign-in",
  ],
  goToDate: ["jump", "navigate", "navigation", "date", "view", "show"],
  goToToday: [
    "now",
    "current",
    "goto",
    "reset",
    "back",
    "home",
    "navigate",
    "navigation",
    "jump",
  ],
  alignToday: [
    "Left-align today in view",
    "now",
    "current",
    "adjusted",
    "back",
    "home",
    "jump",
    "navigate",
    "navigation",
    "reset",
  ],
  nextPeriod: [
    "goto",
    "view",
    "jump",
    "show",
    "navigate",
    "navigation",
    "next",
    "calendar",
  ],
  previousPeriod: [
    "previous",
    "last",
    "calendar",
    "view",
    "go to",
    "jump",
    "navigate",
    "navigation",
    "show",
  ],
  search: ["find", "events", "calendar"],
  shortcutHelp: ["kbs", "cheat", "sheet"],
  settings: [
    "goto",
    "preferences",
    "notifications",
    "reminders",
    "accounts",
    "zoom",
    "google",
    "menu bar",
    "integrations",
    "username",
    "profile",
  ],
  signOut: ["sign out", "user"],
  travelToTimeZone: [
    "time zone",
    "timezone",
    "travel",
    "timezones",
    "temporary",
  ],
  showAdditionalTimeZones: [
    "time zone",
    "timezone",
    "add",
    // commander.keywords.showAdditionalTimeZones.timezones (plural).
    "time zones",
  ],
  hideTimeZone: ["time zone", "timezone", "remove"],
  makePrimaryTimeZone: ["time zone", "timezone", "primary", "home"],
  clearAdditionalTimeZones: ["time zone", "timezone", "clear", "remove"],
  travelBackHome: ["time zone", "timezone", "home", "local"],
  toggleSidebar: ["sidebar", "toggle", "toggle sidebar"],
  toggleAllDaySection: ["all day", "toggle", "visible", "visibility", "view"],
  resetGridDensity: ["grid", "density", "height", "zoom", "reset"],
  zoomGridDensityIn: [
    "grid",
    "density",
    "height",
    "fewer",
    "comfortable",
    "looser",
  ],
  zoomGridDensityOut: [
    "grid",
    "density",
    "height",
    "more",
    "compact",
    "tighter",
  ],
  setWeekStart: ["week start", "week starts"],
  dayView: ["day", "calendar", "view"],
  weekView: ["week", "calendar", "view"],
  monthView: ["weeks", "months", "years"],
  setDisplayedDays: ["view"],
  toggleWeekends: [
    "weekend",
    "saturdays",
    "sundays",
    "wknds",
    "hide",
    "toggle",
    "unhide",
    "visible",
    "visibility",
    "view",
  ],
  toggleDeclinedEvents: [
    "show declined events",
    "hide declined events",
    "toggle",
    "unhide",
    "canceled",
    "cancelled",
    "visible",
    "visibility",
    "view",
  ],
  toggleWeekNumbers: ["show", "hide", "toggle", "visible", "view"],
  // Theme: the parent "interface" aliases are at full weight, and the current-theme shortcut
  // aliases (dark/light) are down-weighted.
  setTheme: [
    "appearance",
    "automatically",
    "change",
    "interface",
    "macos",
    "mode",
    "os",
    "swap",
    "switch",
    "system",
    "toggle",
  ],
  showMenuBarCalendar: [
    "conference",
    "conferencing",
    "globally",
    "joining",
    "macos",
    "meeting",
    "mini",
    "system tray",
    "system-wide",
    "taskbar",
    "toggle",
    "toolbar",
    "top bar",
    "upcoming",
    "widget",
    "Windows",
  ],
  hideTeammateCalendars: [
    "add",
    "availability",
    "available",
    "booking",
    "check",
    "colleagues",
    "friends",
    "overlay",
    "people",
    "person",
    "schedule",
    "scheduling",
    "show",
    "teammates",
    "view",
    "team mates",
  ],
  downloadDesktopApp: ["application", "install", "macos", "osx", "Windows"],
  refer: ["access", "early", "gift", "referral", "share", "waitlist"],
};

export const CALENDAR2_COMMAND_GROUP_BY_ID: Partial<
  Record<Calendar2CommandId, Calendar2CommandGroupId>
> = {
  joinUpcomingMeeting: "calendar",
  createEvent: "calendar",
  meetWith: "calendar",
  showTeammateCalendar: "calendar",
  createRecurringSchedulingLink: "calendar",
  createOneOffSchedulingLink: "calendar",
  addDatabase: "calendar",
  hideTeammateCalendars: "calendar",
  goToDate: "navigation",
  goToToday: "navigation",
  alignToday: "navigation",
  nextPeriod: "navigation",
  previousPeriod: "navigation",
  search: "navigation",
  travelToTimeZone: "timeZones",
  showAdditionalTimeZones: "timeZones",
  hideTimeZone: "timeZones",
  makePrimaryTimeZone: "timeZones",
  clearAdditionalTimeZones: "view",
  travelBackHome: "timeZones",
  showMenuBarCalendar: "app",
  toggleSidebar: "app",
  toggleAllDaySection: "app",
  setTheme: "app",
  developmentNotice: "app",
  setWeekStart: "view",
  dayView: "view",
  weekView: "view",
  monthView: "view",
  setDisplayedDays: "view",
  hideDays: "view",
  unhideDays: "view",
  selectAll: "view",
  resetGridDensity: "view",
  zoomGridDensityIn: "view",
  zoomGridDensityOut: "view",
  toggleWeekends: "view",
  toggleDeclinedEvents: "view",
  toggleWeekNumbers: "view",
  refer: "settingsHelp",
  downloadMobileApp: "settingsHelp",
  downloadDesktopApp: "settingsHelp",
  shortcutHelp: "settingsHelp",
  settings: "settingsHelp",
  feedback: "settingsHelp",
  addCalendarAccount: "accounts",
  manageCalendarAccounts: "accounts",
  signOut: "accounts",
  checkForUpdates: "about",
  about: "about",
};

const CALENDAR2_WEIGHTED_SEARCH_TERMS: Partial<
  Record<
    Calendar2CommandId,
    Calendar2CommandRegistration["weightedSearchTerms"]
  >
> = {
  shortcutHelp: [{ term: "help", weight: 0.8 }],
  meetWith: [
    { term: "available", weight: 0.1 },
    { term: "availability", weight: 0.1 },
  ],
  hideTimeZone: [{ term: "timezones", weight: 0.1 }],
  makePrimaryTimeZone: [{ term: "timezones", weight: 0.1 }],
  setWeekStart: [
    ...["sundays", "mondays"].map((term) => ({ term, weight: 0.9 })),
    ...["tuesdays", "wednesdays", "thursdays", "fridays", "saturdays"].map(
      (term) => ({ term, weight: 0.1 }),
    ),
  ],
  setDisplayedDays: ["weeks", "months"].map((term) => ({ term, weight: 0.1 })),
  setTheme: ["dark theme", "light", "dark", "light theme"].map((term) => ({
    term,
    weight: 0.1,
  })),
  feedback: ["bugs", "help", "report", "share", "support"].map((term) => ({
    term,
    weight: 0.7,
  })),
  downloadMobileApp: [
    "Android",
    "download",
    "iOS",
    "iPhone",
    "mobile",
    "smart phones",
  ].map((term) => ({ term, weight: 0.9 })),
};

export function showsViewCommand(
  command: "weekView" | "monthView",
  currentView: string | undefined,
): boolean {
  return currentView !== command.replace(/View$/, "");
}

export function createCalendar2CommandRegistrations({
  labels,
  actions,
  state = {},
  submenus = {},
  contextCommands = [],
  developmentCommands = [],
  getRootDynamicCommands,
  shortcuts = {},
}: Calendar2CommandMenuRegistryInput): Calendar2CommandMenuRegistry {
  const commands: Calendar2CommandRegistration[] = [];
  const commandSubmenus = { ...submenus };
  const add = (id: Calendar2CommandId, visible = true, disabled = false) => {
    const label = labels.commands?.[id];
    const group = CALENDAR2_COMMAND_GROUP_BY_ID[id];
    const submenu = commandSubmenus[id];
    const action =
      id === "setDisplayedDays"
        ? undefined
        : (actions[id] as (() => void) | undefined);
    if (!label || !group || !visible || (!submenu && !action && !disabled)) {
      return;
    }

    const shortcut =
      shortcuts[id] ?? CALENDAR2_COMMAND_DEFAULT_SHORTCUTS[id] ?? undefined;
    commands.push({
      id,
      group,
      label,
      searchTerms: CALENDAR2_COMMAND_DEFAULT_SEARCH_TERMS[id],
      weightedSearchTerms: CALENDAR2_WEIGHTED_SEARCH_TERMS[id],
      shortcut,
      disabled: disabled || undefined,
      onSelect: action,
      submenu: submenu
        ? { ...submenu, placeholder: submenu.placeholder ?? label }
        : undefined,
      hiddenAtRoot: id === "hideDays" || id === "unhideDays" ? true : undefined,
      closeMenuOnSelect: submenu ? false : undefined,
    });
  };

  contextCommands.forEach((command) => {
    if (command.group === "context" && command.visible !== false) {
      commands.push(command);
    }
  });

  add("joinUpcomingMeeting");
  add("createEvent");
  add("meetWith", state.canMeetWith !== false);
  add("showTeammateCalendar", state.canShowTeammateCalendars === true);
  add("createRecurringSchedulingLink");
  add("createOneOffSchedulingLink");
  add("addDatabase", actions.addDatabase !== undefined);
  add("hideTeammateCalendars", state.showingTeammateCalendars === true);

  add("goToDate");
  add("goToToday");
  add("alignToday");
  add("nextPeriod");
  add("previousPeriod");
  add("search");

  add("travelToTimeZone");
  add("showAdditionalTimeZones", state.canAddTimeZone !== false);
  add("hideTimeZone", (state.displayedTimeZoneCount ?? 1) > 1);
  add("makePrimaryTimeZone", (state.displayedTimeZoneCount ?? 1) > 1);
  add("travelBackHome", state.hasTemporaryTimeZone === true);

  add("showMenuBarCalendar", Boolean(state.menuBarShortcut?.length));
  if (state.menuBarShortcut?.length && labels.commands?.showMenuBarCalendar) {
    const entry = commands.find(
      (command) => command.id === "showMenuBarCalendar",
    );
    if (entry) entry.shortcut = state.menuBarShortcut;
  }
  add("toggleSidebar");
  add("toggleAllDaySection", state.canShowAllDayToggle !== false);
  add("setTheme");
  add("developmentNotice", state.isDevelopment === true);

  for (const calendar of state.calendars ?? []) {
    if (!actions.toggleCalendarVisibility || !labels.formatCalendarVisibility) {
      break;
    }
    commands.push({
      id: `calendar-visibility-${calendar.id}`,
      group: "calendars",
      label: labels.formatCalendarVisibility(calendar),
      onSelect: () => actions.toggleCalendarVisibility?.(calendar.id),
    });
  }

  add("setWeekStart");
  add("dayView");
  add("weekView", showsViewCommand("weekView", state.currentView));
  add("monthView", showsViewCommand("monthView", state.currentView));

  const dayCounts =
    state.dayCounts ?? Array.from({ length: 31 }, (_, i) => i + 1);
  const dayCountSubmenu = submenus.setDisplayedDays;
  let dayCountCommands: Calendar2CommandRegistration[] = [];
  if (dayCountSubmenu && actions.setDisplayedDays && labels.formatDayCount) {
    dayCountCommands = dayCounts.map((count) => ({
      id: `day-count-${count}`,
      group: "view",
      label: labels.formatDayCount?.(count) ?? String(count),
      onSelect: () => actions.setDisplayedDays?.(count),
    }));
    commandSubmenus.setDisplayedDays = {
      ...dayCountSubmenu,
      commands: dayCountCommands.map((command, index) => ({
        ...command,
        label: String(dayCounts[index]),
        matchMode: "exact",
      })),
    };
  }
  add("setDisplayedDays", Boolean(dayCountSubmenu));

  add("hideDays", state.canHideDays === true);
  add("unhideDays", state.hasHiddenDays === true);
  add("selectAll");
  add("resetGridDensity");
  add("zoomGridDensityIn");
  add("zoomGridDensityOut");
  add("toggleWeekends");
  add("toggleDeclinedEvents");
  add("toggleWeekNumbers");
  add(
    "clearAdditionalTimeZones",
    (state.additionalTimeZoneCount ??
      Math.max((state.displayedTimeZoneCount ?? 1) - 1, 0)) > 0,
  );

  add("refer");
  add("downloadMobileApp");
  add("downloadDesktopApp");
  add("shortcutHelp", !state.showingShortcutHelp);
  add("settings");
  add("feedback");

  add("addCalendarAccount");
  add("manageCalendarAccounts");
  add("signOut");

  if (state.isDevelopment) {
    for (const command of developmentCommands) {
      commands.push({ ...command, group: "development", matchMode: "exact" });
    }
  }

  add("checkForUpdates");
  add("about");

  const orderedCommands = CALENDAR2_COMMAND_GROUP_ORDER.flatMap((group) =>
    commands.filter((command) => command.group === group),
  );

  if (state.todayShortcutUsesToday === false) {
    const today = orderedCommands.find((command) => command.id === "goToToday");
    const alignToday = orderedCommands.find(
      (command) => command.id === "alignToday",
    );
    if (today) today.shortcut = ["⌥", "T"];
    if (alignToday) alignToday.shortcut = ["T"];
  } else {
    const today = orderedCommands.find((command) => command.id === "goToToday");
    const alignToday = orderedCommands.find(
      (command) => command.id === "alignToday",
    );
    if (today) today.shortcut = ["T"];
    if (alignToday) alignToday.shortcut = ["⌥", "T"];
  }

  if (state.isDesktop === true) {
    const search = orderedCommands.find((command) => command.id === "search");
    if (search) search.shortcut = shortcuts.search ?? ["/", "⌘F"];
  } else if (state.isDesktop === false) {
    const settings = orderedCommands.find(
      (command) => command.id === "settings",
    );
    if (settings) settings.shortcut = shortcuts.settings ?? ["G", "S"];
    const feedback = orderedCommands.find(
      (command) => command.id === "feedback",
    );
    if (feedback) feedback.shortcut = shortcuts.feedback ?? ["G", "F"];
  }

  const getDynamicCommands =
    getRootDynamicCommands || dayCountCommands.length > 0
      ? (query: string) => {
          const dynamicCommands = getRootDynamicCommands?.(query) ?? [];
          const numericQuery = query.trim();
          const dayCount = Number.parseInt(numericQuery, 10);
          if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 31) {
            return dynamicCommands;
          }

          const dayCountCommand = dayCountCommands.find(
            (command) => command.id === `day-count-${dayCount}`,
          );
          return dayCountCommand
            ? [
                ...dynamicCommands,
                {
                  ...dayCountCommand,
                  searchTerms: [numericQuery],
                  matchMode: "exact" as const,
                },
              ]
            : dynamicCommands;
        }
      : undefined;

  return {
    commands: orderedCommands,
    getRootDynamicCommands: getDynamicCommands,
  };
}

type Calendar2CommandMenuModel = {
  commands: readonly Calendar2CommandRegistration[];
  labels: Calendar2CommandMenuLabels;
  getRootDynamicCommands?:
    | ((query: string) => readonly Calendar2CommandRegistration[])
    | undefined;
};

export type Calendar2CommandMenuProviderProps = {
  children?: ReactNode;
  createCalendar?: { id: string; writable: boolean } | null | undefined;
  onCreateInCalendar?: ((calendarId: string) => void) | undefined;
  onSearchEvents: (query: string) => void;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
} & (Calendar2CommandMenuModel | { getMenu: () => Calendar2CommandMenuModel });

const OpenCalendar2CommandMenuContext = createContext<(() => void) | null>(
  null,
);

export function useOpenCalendar2CommandMenu() {
  const openMenu = useContext(OpenCalendar2CommandMenuContext);
  if (!openMenu) {
    throw new Error(
      "useOpenCalendar2CommandMenu must be used inside Calendar2CommandMenuProvider",
    );
  }
  return openMenu;
}

/**
 * Groups the palette shows before anyone types. "view" is one of them: the
 * original root list carries Display day view, Hide weekends, Start week on,
 * Zoom hours, Select all visible and Set number of displayed days alongside
 * the calendar and navigation rows.
 */
const DEFAULT_ROOT_GROUPS = new Set([
  "context",
  "calendar",
  "navigation",
  "timeZones",
  "app",
  "calendars",
  "view",
  "settingsHelp",
  "accounts",
  "about",
]);

interface CommandView extends Calendar2CommandSubmenu {
  parent: CommandView | null;
}

// Typographic quotes count as word starts so "qa-fleet" finds Hide “qa-fleet…” calendar.
const WORD_BOUNDARY = /[\s\/\\_+.#@"“”‘’\[({&-]/;

function normalizeText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}

function orderedSubsequenceScore(term: string, query: string): number | null {
  const boundary = WORD_BOUNDARY;
  let candidates = new Map<number, number>([[-1, 0]]);
  for (const character of query) {
    const next = new Map<number, number>();
    for (let index = 0; index < term.length; index += 1) {
      if (term[index] !== character) continue;
      for (const [previous, score] of candidates) {
        if (index <= previous) continue;
        const gapStart = previous + 1;
        if (
          index > gapStart &&
          !boundary.test(term[index - 1] ?? "") &&
          boundary.test(term.slice(gapStart, index - 1))
        )
          continue;
        const value =
          score +
          (index === previous + 1 ? 3 : 1) +
          (index === 0 || term[index - 1] === " " ? 3 : 0);
        if (value > (next.get(index) ?? -Infinity)) next.set(index, value);
      }
    }
    candidates = next;
    if (!candidates.size) return null;
  }
  return Math.max(...candidates.values());
}

function subsequenceScore(term: string, query: string): number | null {
  const direct = orderedSubsequenceScore(term, query);
  if (direct !== null) return direct;
  let best: number | null = null;
  for (let i = 0; i < query.length - 1; i += 1) {
    const current = query[i];
    const next = query[i + 1];
    if (current === undefined || next === undefined) continue;
    if (current === next) continue;
    const pair = next + current;
    let position = term.indexOf(pair);
    while (position !== -1) {
      const before = orderedSubsequenceScore(
        term.slice(0, position),
        query.slice(0, i),
      );
      const after = orderedSubsequenceScore(
        term.slice(position + 2),
        query.slice(i + 2),
      );
      if (before !== null && after !== null) {
        best = Math.max(best ?? 0, (before + after + 2) / 10);
      }
      position = term.indexOf(pair, position + 1);
    }
  }
  return best;
}

export function scoreCommand(
  command: Calendar2CommandRegistration,
  query: string,
): number | null {
  if (command.matchMode === "always") return Number.MAX_SAFE_INTEGER;
  if (command.matchMode === "exact") {
    const queryText = normalizeText(query);
    return [command.label, ...(command.searchTerms ?? [])].some(
      (term) => normalizeText(term) === queryText,
    )
      ? Number.MAX_SAFE_INTEGER
      : null;
  }

  const terms = [
    ...[command.label, ...(command.searchTerms ?? [])].map((term) => ({
      term: normalizeText(term),
      weight: 1,
    })),
    ...(command.weightedSearchTerms ?? []).map(({ term, weight }) => ({
      term: normalizeText(term),
      weight,
    })),
  ];
  const queryText = normalizeText(query);
  const scores = terms.flatMap(({ term, weight }, termIndex) => {
    if (term === queryText) return [(100 - termIndex) * weight];
    if (term.startsWith(queryText)) return [(80 - termIndex) * weight];
    const boundary = WORD_BOUNDARY;
    let matchIndex = term.indexOf(queryText);
    let matchScore: number | null = null;
    while (matchIndex >= 0) {
      const wordStart = boundary.test(term[matchIndex - 1] ?? "");
      if (
        wordStart ||
        (weight === 1 && !boundary.test(term.slice(0, matchIndex - 1)))
      ) {
        matchScore = Math.max(matchScore ?? 0, wordStart ? 65 : 60);
      }
      matchIndex = term.indexOf(queryText, matchIndex + 1);
    }
    if (matchScore !== null) return [(matchScore - termIndex) * weight];
    const fuzzyScore = subsequenceScore(term, queryText);
    return fuzzyScore === null ? [] : [(fuzzyScore - termIndex) * weight];
  });

  return scores.length ? Math.max(...scores) : null;
}

function matchingCommands(
  commands: readonly Calendar2CommandRegistration[],
  query: string,
  rootView = false,
) {
  query = query.trim();
  return commands
    .filter((command) => command.visible !== false)
    .filter((command) => !(rootView && command.hiddenAtRoot))
    .map((command, index) => ({
      command,
      index,
      score: query ? scoreCommand(command, query) : 0,
    }))
    .filter(
      (entry): entry is typeof entry & { score: number } =>
        entry.score !== null,
    )
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(({ command }) => command);
}

// The sections shown for a query, each with its matches. The footer needs one of them to hold two or more rows.
function visibleSectionsFor<
  T extends { id: string; commands: readonly Calendar2CommandRegistration[] },
>(groups: readonly T[], query: string, rootView: boolean) {
  return groups
    .filter(
      (group) =>
        !rootView || query.length > 0 || DEFAULT_ROOT_GROUPS.has(group.id),
    )
    .map((group) => ({
      group,
      matched: matchingCommands(group.commands, query, rootView),
    }))
    .filter(({ matched }) => matched.length > 0);
}

// Menu geometry lives here, not in the shared CommandMenu: width, the 48px search row, 8px section padding, and footer inset.
const COMMAND_MENU_CLASS_NAME = [
  "calendar-command-menu",
  "max-w-[680px]",
  "[&_[cmdk-input-wrapper]]:pl-[15px]",
  "[&_[cmdk-input]]:h-[47px]",
  "[&_[cmdk-group]]:p-2",
  "[&_[cmdk-group-heading]]:!px-2.5",
  "[&_[role=note]]:px-[18px]",
].join(" ");

// The title chip sits above the input: the shared menu has no slot there, so the launcher slot is
// reordered ahead of the search row.
const COMMAND_MENU_CHIP_CLASS_NAME = [
  "[&_[cmdk-root]]:flex",
  "[&_[cmdk-root]]:flex-col",
  "[&_[data-testid=command-menu-filter-launchers]]:order-first",
  "[&_[data-testid=command-menu-filter-launchers]]:!border-b-0",
  "[&_[data-testid=command-menu-filter-launchers]]:!px-3",
  "[&_[data-testid=command-menu-filter-launchers]]:!pb-0",
  "[&_[data-testid=command-menu-filter-launchers]]:!pt-3",
].join(" ");

// Row geometry: a 36px row with 6px radius and 10px inset.
const COMMAND_ITEM_CLASS_NAME =
  "rounded-[6px] px-2.5 py-2 data-[disabled=true]:opacity-40";

function ShortcutHint({ keys }: { keys: readonly string[] }) {
  const platformKeys = platformShortcutHintParts(
    keys.flatMap((key) =>
      key.length > 1 && /^[⌘⌃⇧⌥]/u.test(key)
        ? splitShortcutHint(key)
        : [{ kind: "key" as const, value: key }],
    ),
    calendarShortcutModifierGlyph() === "⌘",
  );
  const house = useIsHouseSkin();
  const Key = house ? Kbd : "kbd";
  return (
    <CommandMenu.Shortcut>
      {platformKeys.map((part, index) => (
        <Key
          className={house ? undefined : "calendar-command-menu-key"}
          key={`${part.value}-${index}`}
        >
          {part.value === "⌥" ? calendarShortcutOptionKeyLabel() : part.value}
        </Key>
      ))}
    </CommandMenu.Shortcut>
  );
}

function CommandResults({
  groups,
  query,
  empty,
  searchGroup,
  searchEventsForQuery,
  onSearchEvents,
  onOpenSubmenu,
  onSelectCommand,
  rootView,
  hideEmptyState,
}: {
  groups: readonly {
    id: string;
    heading: string;
    commands: readonly Calendar2CommandRegistration[];
  }[];
  query: string;
  empty: string;
  searchGroup?: string | undefined;
  searchEventsForQuery?: ((query: string) => string) | undefined;
  onSearchEvents?: ((query: string) => void) | undefined;
  onOpenSubmenu: (submenu: Calendar2CommandSubmenu) => void;
  onSelectCommand: (command: Calendar2CommandRegistration) => void;
  rootView: boolean;
  hideEmptyState?: boolean | undefined;
}) {
  return (
    <>
      {visibleSectionsFor(groups, query, rootView).map(({ group, matched }) => {
        return (
          <CommandMenu.Group key={group.id} heading={group.heading}>
            {matched.map((command) => {
              const value = `${command.group}:${command.id}`;
              const disabled =
                command.disabled === true ||
                (command.onSelect === undefined &&
                  command.submenu === undefined);
              const rowContents = (
                <>
                  <div
                    className="min-w-0 flex-1 truncate"
                    aria-disabled={disabled || undefined}
                  >
                    {command.label}
                  </div>
                  {command.subtitle ? (
                    <span className="ml-2 truncate text-muted-foreground">
                      {command.subtitle}
                    </span>
                  ) : null}
                  {command.shortcut ? (
                    <ShortcutHint keys={command.shortcut} />
                  ) : null}
                </>
              );

              if (disabled) {
                return (
                  <CommandItemPrimitive
                    key={value}
                    value={value}
                    className={COMMAND_ITEM_CLASS_NAME}
                    disabled
                  >
                    {rowContents}
                  </CommandItemPrimitive>
                );
              }

              return (
                <CommandMenu.Item
                  key={value}
                  value={value}
                  className={COMMAND_ITEM_CLASS_NAME}
                  onSelect={() => {
                    if (command.submenu) {
                      onOpenSubmenu(command.submenu);
                      return;
                    }
                    onSelectCommand(command);
                  }}
                  {...(command.submenu || command.closeMenuOnSelect === false
                    ? { deferSelect: false }
                    : {})}
                >
                  {rowContents}
                </CommandMenu.Item>
              );
            })}
          </CommandMenu.Group>
        );
      })}

      {rootView &&
      query.length > 0 &&
      searchGroup &&
      searchEventsForQuery &&
      onSearchEvents ? (
        <CommandMenu.Group heading={searchGroup}>
          <CommandMenu.Item
            value={`search:${normalizeText(query)}`}
            className={COMMAND_ITEM_CLASS_NAME}
            onSelect={() => onSearchEvents(query)}
          >
            <span className="block min-w-0 truncate">
              {searchEventsForQuery(query)}
            </span>
          </CommandMenu.Item>
        </CommandMenu.Group>
      ) : null}

      {hideEmptyState ? null : <CommandEmpty>{empty}</CommandEmpty>}
    </>
  );
}

export function Calendar2CommandMenuProvider(
  props: Calendar2CommandMenuProviderProps,
) {
  const {
    createCalendar,
    onCreateInCalendar,
    children,
    onSearchEvents,
    open: controlledOpen,
    onOpenChange,
  } = props;
  const readMenu = () => ("getMenu" in props ? props.getMenu() : props);
  const readMenuRef = useRef(readMenu);
  readMenuRef.current = readMenu;
  const [internalOpen, setInternalOpen] = useState(false);
  const [view, setView] = useState<CommandView | null>(null);
  const keepMenuOpenRef = useRef(false);
  const open = controlledOpen ?? internalOpen;
  const hasOpened = useRef(open);
  if (open) hasOpened.current = true;

  useEffect(() => {
    if (!open) return;
    const keepFocusInMenu = () => {
      const dialog = document.querySelector<HTMLElement>(
        ".calendar-command-menu[role='dialog']",
      );
      if (!dialog || dialog.contains(document.activeElement)) return;
      dialog
        .querySelector<HTMLInputElement>("[cmdk-input]")
        ?.focus({ preventScroll: true });
    };
    window.addEventListener("resize", keepFocusInMenu);
    return () => window.removeEventListener("resize", keepFocusInMenu);
  }, [open]);

  useEffect(() => {
    const handleCalendarShortcut = (event: KeyboardEvent) => {
      if (
        open ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      const key = event.key.toLocaleLowerCase();
      const primaryModifier = event.metaKey || event.ctrlKey;
      if (key === "n" && primaryModifier) {
        if (
          !createCalendar?.writable ||
          !onCreateInCalendar ||
          event.repeat ||
          document.querySelector(
            '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
          )
        )
          return;
        event.preventDefault();
        onCreateInCalendar(createCalendar.id);
        return;
      }

      if (key !== "enter") return;
      const target =
        event.target instanceof Element ? event.target : document.activeElement;
      const editor = target?.closest<HTMLElement>(
        "[data-calendar-event-editor]",
      );
      if (!editor) return;
      const multiline = target?.closest<HTMLElement>(
        "textarea, [contenteditable='true'], [role='textbox'][contenteditable]",
      );
      if (
        !primaryModifier &&
        (multiline ||
          target?.closest(".calendar-event-editor-participant-input") ||
          target?.closest(
            'button, a[href], [role="button"], input[type="button"], input[type="submit"], input[type="reset"]',
          ))
      )
        return;

      const form = editor.querySelector<HTMLFormElement>("form");
      if (!form) return;

      event.preventDefault();
      // A time field applies its typed text in its own Enter handler, which runs after this
      // capture listener; saving now would submit the previous time.
      if (target?.closest(".calendar-event-editor-time-field")) {
        setTimeout(() => form.requestSubmit(), 0);
        return;
      }
      form.requestSubmit();
    };

    window.addEventListener("keydown", handleCalendarShortcut, true);
    return () =>
      window.removeEventListener("keydown", handleCalendarShortcut, true);
  }, [createCalendar, onCreateInCalendar, open]);

  useEffect(() => {
    if (!open) {
      keepMenuOpenRef.current = false;
      setView(null);
    }
  }, [open]);

  // The dialog's own outside-press listener is armed from a timer after it mounts, so a press right
  // after the menu appears would not close it; the overlay press is handled here without that gap.
  useEffect(() => {
    if (!open) return;
    const closeOnOverlayPress = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        !target.closest("[role='dialog'], [role='menu'], [cmdk-root]")
      )
        handleOpenChangeRef.current(false);
    };
    document.addEventListener("pointerdown", closeOnOverlayPress, true);
    return () =>
      document.removeEventListener("pointerdown", closeOnOverlayPress, true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const keepCommandSearchFocused = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !target.closest(
          '.calendar-blocking-connect-dialog[data-state="open"], .calendar-connect-calendar-dialog[data-state="open"]',
        )
      )
        return;
      document
        .querySelector<HTMLInputElement>(
          '.calendar-command-menu[role="dialog"] [cmdk-input]',
        )
        ?.focus();
    };
    document.addEventListener("focusin", keepCommandSearchFocused, true);
    return () =>
      document.removeEventListener("focusin", keepCommandSearchFocused, true);
  }, [open]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && keepMenuOpenRef.current) {
        keepMenuOpenRef.current = false;
        return;
      }
      if (!nextOpen) setView(null);
      if (controlledOpen === undefined) setInternalOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [controlledOpen, onOpenChange],
  );

  const handleOpenChangeRef = useRef(handleOpenChange);
  handleOpenChangeRef.current = handleOpenChange;

  useEffect(() => {
    const dismiss = () => {
      keepMenuOpenRef.current = false;
      setView(null);
      if (controlledOpen === undefined) setInternalOpen(false);
    };
    window.addEventListener(CALENDAR2_COMMAND_MENU_DISMISS_EVENT, dismiss);
    return () =>
      window.removeEventListener(CALENDAR2_COMMAND_MENU_DISMISS_EVENT, dismiss);
  }, [controlledOpen]);

  const invokerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLElement &&
        !event.target.closest("[role='dialog']")
      )
        invokerRef.current = event.target;
    };
    const forget = (event: FocusEvent) => {
      if (
        event.relatedTarget === null &&
        event.target instanceof Element &&
        !event.target.closest("[role='dialog']")
      )
        invokerRef.current = null;
    };
    document.addEventListener("focusin", remember);
    document.addEventListener("focusout", forget);
    return () => {
      document.removeEventListener("focusin", remember);
      document.removeEventListener("focusout", forget);
    };
  }, []);
  const restoreFocus = useCallback((event: Event) => {
    const target =
      invokerRef.current?.isConnected === true
        ? invokerRef.current
        : document.querySelector<HTMLElement>(".calendar-grid-surface");
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const syncActiveDescendant = () => {
      document
        .querySelector<HTMLElement>(".calendar-command-menu[role='dialog']")
        ?.setAttribute("aria-modal", "true");
      const input = document.querySelector<HTMLInputElement>("[cmdk-input]");
      if (!input) return;
      const root = input.closest("[cmdk-root]");
      if (!root) return;
      const selected = root.querySelector<HTMLElement>(
        '[cmdk-item][aria-selected="true"]',
      );
      const active =
        selected && selected.isConnected
          ? selected
          : root.querySelector<HTMLElement>(
              '[cmdk-item]:not([aria-disabled="true"])',
            );
      if (active?.id) input.setAttribute("aria-activedescendant", active.id);
      else input.removeAttribute("aria-activedescendant");
    };
    syncActiveDescendant();
    const observer = new MutationObserver(syncActiveDescendant);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-selected"],
    });
    return () => observer.disconnect();
  }, [open]);

  const openMenu = useCallback(
    () => handleOpenChange(true),
    [handleOpenChange],
  );
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        !open &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "."
      ) {
        const target =
          event.target instanceof Element
            ? event.target
            : document.activeElement;
        if (
          target?.closest(
            "input:not([type='checkbox']), textarea, [contenteditable='true'], [role='textbox'][contenteditable]",
          ) ||
          document.querySelector(
            '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
          )
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        const submenu = readMenuRef
          .current()
          .commands.find((command) => command.id === "goToDate")?.submenu;
        if (submenu) setView({ ...submenu, parent: null });
        handleOpenChange(true);
        return;
      }
      if (
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        (!event.metaKey && !event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      if (
        !open &&
        document.querySelector(
          '.calendar-blocking-connect-dialog[data-state="open"], .calendar-connect-calendar-dialog[data-state="open"]',
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      const invoker = document.activeElement;
      if (
        !open &&
        invoker instanceof HTMLElement &&
        invoker.closest("[role='dialog']")
      ) {
        invokerRef.current = invoker;
      }
      handleOpenChange(!open);
    };
    document.addEventListener("keydown", handleShortcut, true);
    window.addEventListener(COMMAND_MENU_OPEN_EVENT, openMenu);
    return () => {
      document.removeEventListener("keydown", handleShortcut, true);
      window.removeEventListener(COMMAND_MENU_OPEN_EVENT, openMenu);
    };
  }, [handleOpenChange, open, openMenu]);

  const openSubmenu = useCallback(
    (submenu: Calendar2CommandSubmenu) => {
      keepMenuOpenRef.current = true;
      setView({ ...submenu, parent: view });
    },
    [view],
  );

  useEffect(() => {
    const openPeopleSearch = () => {
      const { commands, labels } = readMenuRef.current();
      const submenu = commands.find(
        (command) => command.id === "showTeammateCalendar",
      )?.submenu;
      setView({
        ...(submenu ?? {
          id: "people-calendars",
          heading: labels.commands?.showTeammateCalendar ?? "Search calendars",
          placeholder: "Search people and calendars",
          commands: [],
        }),
        parent: null,
      });
      handleOpenChange(true);
    };
    window.addEventListener(CALENDAR_PEOPLE_SEARCH_EVENT, openPeopleSearch);
    return () =>
      window.removeEventListener(
        CALENDAR_PEOPLE_SEARCH_EVENT,
        openPeopleSearch,
      );
  }, [handleOpenChange]);

  useEffect(() => {
    const openTravel = () => {
      const submenu = readMenuRef
        .current()
        .commands.find((command) => command.id === "travelToTimeZone")?.submenu;
      if (!submenu) return;
      setView({ ...submenu, parent: null });
      handleOpenChange(true);
    };
    window.addEventListener(CALENDAR_TRAVEL_TIME_ZONE_EVENT, openTravel);
    return () =>
      window.removeEventListener(CALENDAR_TRAVEL_TIME_ZONE_EVENT, openTravel);
  }, [handleOpenChange]);

  const selectCommand = useCallback((command: Calendar2CommandRegistration) => {
    command.onSelect?.();
    if (command.closeMenuOnSelect === false) {
      keepMenuOpenRef.current = true;
    }
  }, []);

  if (!hasOpened.current) {
    return (
      <OpenCalendar2CommandMenuContext.Provider value={openMenu}>
        {children}
      </OpenCalendar2CommandMenuContext.Provider>
    );
  }
  const { commands, labels, getRootDynamicCommands } = readMenu();

  const groupsFor = (search: string) => {
    if (view) {
      if (view.getSearchGroups) return view.getSearchGroups(search);
      return [
        {
          id: view.id,
          heading: view.heading,
          commands: [
            ...view.commands,
            ...(view.getSearchCommands?.(search) ?? []),
          ],
        },
      ];
    }

    const rootCommands = [
      ...commands,
      ...(search.length > 0 ? (getRootDynamicCommands?.(search) ?? []) : []),
    ];
    return CALENDAR2_COMMAND_GROUP_ORDER.map((group) => ({
      id: group,
      heading: labels.groups[group],
      commands: rootCommands.filter((command) => command.group === group),
    }));
  };

  return (
    <OpenCalendar2CommandMenuContext.Provider value={openMenu}>
      {children}
      <CalendarHouseCommandMenu
        key={view?.id ?? "calendar2-root"}
        open={open}
        onOpenChange={handleOpenChange}
        showAgentFallback={false}
        showSettingsCommand={false}
        showSignOutCommand={false}
        onInputKeyDown={stopSelectionWrap}
        onCloseAutoFocus={restoreFocus}
        {...(view?.chip
          ? {
              filterLauncherSlot: () => (
                <span className="inline-flex w-fit rounded-[6px] bg-muted px-2 py-1 text-xs text-muted-foreground">
                  {view.chip}
                </span>
              ),
            }
          : {})}
        placeholder={view?.placeholder ?? labels.placeholder}
        inputLabel={view?.placeholder ?? labels.placeholder}
        emptyText={labels.empty}
        className={[
          COMMAND_MENU_CLASS_NAME,
          view?.chip ? COMMAND_MENU_CHIP_CLASS_NAME : undefined,
          view ? "[&_[cmdk-group-heading]]:sr-only" : undefined,
          view?.className,
        ]
          .filter(Boolean)
          .join(" ")}
        renderFooter={({ search }) => {
          if (!labels.footer) return null;
          const sections = visibleSectionsFor(
            groupsFor(search),
            search,
            view === null,
          );
          if (!sections.some(({ matched }) => matched.length >= 2)) return null;
          return (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 whitespace-nowrap">
                {view?.id === "day-travel-time-zone" ? (
                  <IconArrowsDownUp className="size-3.5" />
                ) : (
                  <IconArrowsUpDown className="size-3.5" />
                )}
                {labels.footer.navigate}
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap">
                {view?.id === "day-travel-time-zone" ? (
                  <IconArrowBack className="size-3.5" />
                ) : (
                  <IconCornerDownLeft className="size-3.5" />
                )}
                {labels.footer.select}
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap">
                <kbd className="rounded border border-border bg-muted py-0.5 pl-1.5 pr-[3px] text-xs font-medium leading-none">
                  esc
                </kbd>
                {labels.footer.close}
              </div>
            </div>
          );
        }}
        renderContent={({ search, renderList }) => {
          const groups = groupsFor(search);

          return renderList(
            <CommandResults
              groups={groups}
              query={search}
              empty={labels.empty}
              searchGroup={view ? undefined : labels.searchGroup}
              searchEventsForQuery={
                view ? undefined : labels.searchEventsForQuery
              }
              onSearchEvents={view ? undefined : onSearchEvents}
              onOpenSubmenu={openSubmenu}
              onSelectCommand={selectCommand}
              rootView={view === null}
              hideEmptyState={view?.hideEmptyState}
            />,
          );
        }}
      >
        {null}
      </CalendarHouseCommandMenu>
    </OpenCalendar2CommandMenuContext.Provider>
  );
}
