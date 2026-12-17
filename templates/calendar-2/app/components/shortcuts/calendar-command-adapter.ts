import { getAgentNativeDiagnostics } from "@agent-native/core/client/agent-native-version";
import type { useT } from "@agent-native/core/client/i18n";
import { signOut } from "@agent-native/core/client/sign-out";
import { sonnerToast } from "@/components/ui/sonner";
import {
  CALENDAR_WEEKDAYS,
  MAX_CALENDAR_DISPLAY_TIME_ZONES,
  MAX_CALENDAR_HIDDEN_WEEKDAYS,
  calendarCanHideWeekends,
  calendarHiddenWeekdayPatch,
  calendarHiddenWeekdays,
  calendarWeekendSettingsPatch,
  type CalendarViewSettings,
  type CalendarWeekStartsOn,
  type CalendarWeekday,
} from "@shared/calendar-view-settings";
import {
  GOOGLE_EVENT_COLORS,
  type GoogleEventColorId,
} from "@shared/event-colors";
import type {
  CalendarEvent,
  CalendarEventUpdateType,
  CalendarSource,
} from "@shared/types";
import type { Dispatch, SetStateAction } from "react";

import {
  dateKeyAtTimeZone,
  wallTimeAt,
} from "@/components/calendar-grid-time-zone";
import {
  canWriteCalendarEvent,
  isEventCalendarWritable,
} from "@/components/calendars/calendar-event-permissions";
import {
  calendarProposalLink,
  canGuestProposeNewTime,
} from "@/components/calendars/calendar-proposal-link";
import {
  addCalendarDisplayTimeZone,
  createTimeZoneOptions,
  getDefaultedCalendarDisplayTimeZones,
  makeCalendarTimeZonePrimary,
  removeCalendarDisplayTimeZone,
} from "@/components/calendars/CalendarTimeZoneControls";
import {
  meetingProviderName,
  shortcutMeetingUrl,
} from "@/components/calendars/shortcut-meeting";
import {
  createCalendar2CommandRegistrations,
  type Calendar2CommandMenuActions,
  type Calendar2CommandMenuLabels,
  type Calendar2CommandRegistration,
  type Calendar2CommandSubmenu,
} from "@/components/shortcuts/Calendar2CommandMenuProvider";
import { teammatePeopleSubmenu } from "@/components/shortcuts/teammate-people-command";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import {
  formatCalendarDateQuerySuggestion,
  parseCalendarDateQuery,
} from "@/lib/calendar-date-query";
import {
  addDays,
  calendarTodayNavigation,
  calendarDayCountFromViewMode,
  calendarDayCountViewMode,
  type CalendarDayCount,
  type CalendarViewMode,
  calendarPreferredLocale,
} from "@/lib/calendar-dates";
import {
  currentCalendarHourDensityBounds,
  nextCalendarHourDensityLevel,
  type CalendarHourDensityAction,
} from "@/lib/calendar-hour-density";
import { resolveInitialCalendarDate } from "@/lib/calendar-initial-date";
import { calendarLabs } from "@/lib/calendar-labs";
import type { DirectoryPerson } from "@/lib/people-directory";

import { canCopyCalendarEvent } from "./calendar-event-clipboard";
import {
  canEmailSelectedEvent,
  emailSelectedEvent,
} from "./calendar-event-email";

function commandTimeZoneLabel(id: string): string {
  try {
    const now = new Date();
    const locale = calendarPreferredLocale();
    const name = (style: "long" | "longOffset") =>
      cachedDateTimeFormat(locale, { timeZone: id, timeZoneName: style })
        .formatToParts(now)
        .find((part) => part.type === "timeZoneName")?.value ?? id;
    const segments = id.split("/");
    const city = (segments[segments.length - 1] ?? id).replace(/_/g, " ");
    return `(${name("longOffset")}) ${name("long")} – ${city}`;
  } catch {
    return id.replace(/_/g, " ");
  }
}

const CONSUMER_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "yahoo.com",
]);

function filterTeammateDirectoryPeople(
  people: readonly DirectoryPerson[],
  calendars: readonly CalendarSource[],
): DirectoryPerson[] {
  const selfEmails = new Set<string>();
  const orgDomains = new Set<string>();
  for (const calendar of calendars) {
    const email = calendar.email?.trim().toLowerCase();
    if (!email) continue;
    selfEmails.add(email);
    const domain = email.split("@")[1];
    if (domain && !CONSUMER_EMAIL_DOMAINS.has(domain)) {
      orgDomains.add(domain);
    }
  }
  return people.filter((person) => {
    const email = person.email.trim().toLowerCase();
    if (selfEmails.has(email)) return false;
    if (orgDomains.size === 0) return false;
    const domain = email.split("@")[1];
    return domain ? orgDomains.has(domain) : false;
  });
}

interface CalendarCommandAdapterInput {
  t: ReturnType<typeof useT>;
  setTheme: (theme: string) => void;
  resolvedTheme?: string;
  theme?: string;
  mode: CalendarViewMode;
  selectedEvent: CalendarEvent | undefined;
  selectedEvents?: (CalendarEvent | undefined)[];
  selectedRange?: { start: Date; end: Date };
  isDateInView?: (date: Date, options?: { vertically?: boolean }) => boolean;
  goToSelection?: (date: Date) => void;
  upcomingMeeting: CalendarEvent | undefined;
  selectedDate: Date;
  openEditor: (
    date?: Date,
    hour?: number,
    allDay?: boolean,
    minute?: number,
    endMinute?: number,
    focus?: "title" | "calendar" | "attendee" | "reminders" | null,
  ) => Promise<void>;
  openDefaultCreate: () => Promise<void>;
  openSchedulingPanel: (
    linkId?: string | null,
    type?: "one_off" | "recurring",
  ) => Promise<void>;
  setDatePickerOpen: Dispatch<SetStateAction<boolean>>;
  /** Called with the date chosen on the Go to date page; defaults to navigating there. */
  onGoToDate?: (date: Date) => void;
  /** Opens the feedback dialog; without it the Support & feedback command is not offered. */
  openFeedback?: (() => void) | undefined;
  calendarViewSettings: CalendarViewSettings;
  navigateDate: (date: Date, alignToStart?: boolean) => Promise<void>;
  goNextWeek: () => void;
  goNext: () => void;
  goPreviousWeek: () => void;
  goPrevious: () => void;
  openSearch: () => void;
  openMeetWith: () => void;
  onMeetWithPerson?: (person: DirectoryPerson) => void;
  openGridTimeZonePicker: (intent: "replace" | "travel" | "add") => void;
  updateCalendarViewSettings: (patch: Partial<CalendarViewSettings>) => void;
  accountTimeZoneId: string;
  primaryTimeZoneId?: string;
  setTemporaryTimeZoneId: Dispatch<SetStateAction<string | null>>;
  setAllDaySectionVisible: Dispatch<SetStateAction<boolean>>;
  canShowAllDayToggle?: boolean;
  updateUrl: (patch: { view?: CalendarViewMode }) => void;
  openShortcutHelp: () => void;
  showingShortcutHelp?: boolean;
  onSelectAll?: () => void;
  setAddCalendarAccountOpen: Dispatch<SetStateAction<boolean>>;
  calendarAccountId?: string | undefined;
  navigateToSettings: (
    section?: "calendar-account",
    accountId?: string | undefined,
  ) => void;
  calendars: CalendarSource[];
  events?: CalendarEvent[];
  toggleCalendar: (calendar: CalendarSource) => Promise<void>;
  /** The cached directory behind the teammate picker; filtering happens here, not on the server. */
  people?: readonly DirectoryPerson[];
  canShowTeammateCalendars?: boolean;
  isMeetingWith?: boolean;
  isSchedulingPanelOpen?: boolean;
  showingTeammateOverlays?: boolean;
  showTeammateCalendar?: (person: DirectoryPerson) => void;
  hideTeammateCalendars?: () => void;
  openEventEditor: (event: CalendarEvent) => Promise<void>;
  temporaryTimeZoneId: string | null;
  setEventColor?: (
    event: CalendarEvent,
    colorId: GoogleEventColorId | null,
  ) => void;
  setEventType?: (
    events: CalendarEvent[],
    eventType: CalendarEventUpdateType,
  ) => void;
  onCutSelectedEvents?: () => void;
  onCopySelectedEvents?: () => void;
  onPasteCopiedEvents?: () => void;
  copiedEventCount?: number;
  exportReady?: boolean;
  onExportSelectedEvent?: (events: CalendarEvent[]) => void;
  onGoToPreviousSeriesEvent?: () => void;
  onGoToNextSeriesEvent?: () => void;
  onDuplicateSelectedEvents?: () => void;
  onDeleteSelectedEvents?: () => void;
  onDeleteSelectedHold?: (hold: CalendarEvent) => void;
}

const CALENDAR_WEEKDAY_LABEL_KEY = {
  0: "calendarStudio.scheduling.weekdays.sunday",
  1: "calendarStudio.scheduling.weekdays.monday",
  2: "calendarStudio.scheduling.weekdays.tuesday",
  3: "calendarStudio.scheduling.weekdays.wednesday",
  4: "calendarStudio.scheduling.weekdays.thursday",
  5: "calendarStudio.scheduling.weekdays.friday",
  6: "calendarStudio.scheduling.weekdays.saturday",
} as const satisfies Record<CalendarWeekday, string>;

const CALENDAR_WEEKDAY_PLURAL_KEY = {
  0: "calendarStudio.commandLabels.weekdayPlurals.sunday",
  1: "calendarStudio.commandLabels.weekdayPlurals.monday",
  2: "calendarStudio.commandLabels.weekdayPlurals.tuesday",
  3: "calendarStudio.commandLabels.weekdayPlurals.wednesday",
  4: "calendarStudio.commandLabels.weekdayPlurals.thursday",
  5: "calendarStudio.commandLabels.weekdayPlurals.friday",
  6: "calendarStudio.commandLabels.weekdayPlurals.saturday",
} as const satisfies Record<CalendarWeekday, string>;

function moveWeekFromDay(date: Date, direction: 1 | -1, showWeekends: boolean) {
  let target = date;
  let remaining = showWeekends ? 7 : 5;
  while (remaining > 0) {
    target = addDays(target, direction);
    if (showWeekends || (target.getDay() !== 0 && target.getDay() !== 6)) {
      remaining -= 1;
    }
  }
  return target;
}

export function teammateCalendars(
  calendars: readonly CalendarSource[],
): CalendarSource[] {
  return calendars.filter(
    (calendar) =>
      calendar.provider === "google_calendar" &&
      calendar.removedFromList !== true &&
      (calendar.accessRole === "reader" ||
        calendar.accessRole === "writer" ||
        calendar.accessRole === "freeBusyReader"),
  );
}

export function createCalendarCommandAdapter({
  t,
  setTheme,
  resolvedTheme,
  theme,
  mode,
  selectedEvent,
  selectedEvents,
  selectedRange,
  isDateInView,
  goToSelection,
  upcomingMeeting,
  selectedDate,
  openDefaultCreate,
  openSchedulingPanel,
  onGoToDate,
  openFeedback,
  calendarViewSettings,
  navigateDate,
  goNext,
  goNextWeek,
  goPrevious,
  goPreviousWeek,
  openSearch,
  openMeetWith,
  onMeetWithPerson,
  openGridTimeZonePicker,
  updateCalendarViewSettings,
  accountTimeZoneId,
  primaryTimeZoneId,
  setTemporaryTimeZoneId,
  setAllDaySectionVisible,
  canShowAllDayToggle = false,
  updateUrl,
  openShortcutHelp,
  showingShortcutHelp,
  onSelectAll,
  setAddCalendarAccountOpen,
  calendarAccountId,
  navigateToSettings,
  calendars,
  events = [],
  toggleCalendar,
  people = [],
  canShowTeammateCalendars = false,
  isMeetingWith = false,
  isSchedulingPanelOpen = false,
  showingTeammateOverlays = false,
  showTeammateCalendar,
  hideTeammateCalendars,
  openEventEditor,
  temporaryTimeZoneId,
  setEventColor,
  setEventType,
  onCutSelectedEvents,
  onCopySelectedEvents,
  onPasteCopiedEvents,
  copiedEventCount = 0,
  exportReady,
  onExportSelectedEvent,
  onGoToPreviousSeriesEvent,
  onGoToNextSeriesEvent,
  onDuplicateSelectedEvents,
  onDeleteSelectedEvents,
  onDeleteSelectedHold,
}: CalendarCommandAdapterInput) {
  const settingsCalendarCount = Math.max(
    1,
    calendarViewSettings.displayTimeZones.length,
  );
  const themeSubmenu: Calendar2CommandSubmenu = {
    id: "calendar-theme-options",
    heading: t("calendarStudio.commandLabels.themeOptions"),
    commands: [
      {
        id: "theme-auto",
        group: "app",
        label: t("calendarStudio.commandLabels.themeAuto"),
        searchTerms: ["theme", "system", "automatic"],
        onSelect: () => setTheme("system"),
      },
      {
        id: "theme-light",
        group: "app",
        label: t("calendarStudio.commandLabels.themeLight"),
        searchTerms: ["theme", "light"],
        shortcut: resolvedTheme === "dark" ? ["⇧", "⌘", "L"] : undefined,
        onSelect: () => setTheme("light"),
      },
      {
        id: "theme-dark",
        group: "app",
        label: t("calendarStudio.commandLabels.themeDark"),
        searchTerms: ["theme", "dark"],
        shortcut: resolvedTheme === "light" ? ["⇧", "⌘", "L"] : undefined,
        onSelect: () => setTheme("dark"),
      },
    ],
  };
  const goToDateSubmenu: Calendar2CommandSubmenu = {
    id: "calendar-go-to-date",
    heading: t("calendarStudio.commandGoToDate"),
    chip: t("calendarStudio.commandGoToDate"),
    placeholder: t("calendarStudio.commandLabels.goToDatePlaceholder"),
    commands: [],
    hideEmptyState: true,
    className: "h-auto!",
    getSearchGroups: (query) => {
      const locale = calendarPreferredLocale();
      const zone =
        primaryTimeZoneId ??
        calendarViewSettings.displayTimeZones.find((z) => z.role === "primary")
          ?.id ??
        (accountTimeZoneId || Intl.DateTimeFormat().resolvedOptions().timeZone);
      const now = new Date();
      const todayKey = dateKeyAtTimeZone(now, zone);
      const target = parseCalendarDateQuery(
        query,
        todayKey,
        locale,
        wallTimeAt(now, zone).hour,
      );
      if (!target) return [];
      return [
        {
          id: "go-to-date-result",
          heading: "",
          commands: [
            {
              id: `go-to-date-${target.getTime()}`,
              group: "navigation" as const,
              matchMode: "always" as const,
              label: formatCalendarDateQuerySuggestion(
                target,
                locale,
                todayKey,
              ),
              searchTerms: [query],
              onSelect: () =>
                onGoToDate ? onGoToDate(target) : void navigateDate(target),
            },
          ],
        },
      ];
    },
  };
  const weekStartSubmenu: Calendar2CommandSubmenu = {
    id: "calendar-week-start-options",
    heading: t("calendarStudio.commandLabels.weekStartOptions"),
    commands: Array.from({ length: 6 }, (_, index) => {
      const weekday = (calendarViewSettings.weekStartsOn + index + 1) % 7;
      return {
        id: `week-start-${weekday}`,
        group: "view",
        label: t(CALENDAR_WEEKDAY_PLURAL_KEY[weekday as CalendarWeekday]),
        onSelect: () =>
          updateCalendarViewSettings({
            weekStartsOn: weekday as CalendarWeekStartsOn,
          }),
      };
    }),
  };
  const changeHourDensity = (action: CalendarHourDensityAction) => {
    const bounds = currentCalendarHourDensityBounds();
    if (mode === "month" || !bounds) return;
    const level = calendarViewSettings.densityZoomLevel;
    const next = nextCalendarHourDensityLevel(level, action, bounds);
    if (next !== level) updateCalendarViewSettings({ densityZoomLevel: next });
  };
  const meetingUrl = shortcutMeetingUrl(selectedEvent, upcomingMeeting);
  const meetingProvider = meetingUrl
    ? meetingProviderName(meetingUrl)
    : undefined;
  const hiddenWeekdays = calendarHiddenWeekdays(calendarViewSettings);
  const hiddenWeekdaySet = new Set<number>(hiddenWeekdays);
  const commandLabels: Calendar2CommandMenuLabels = {
    placeholder: t("calendarStudio.commandPlaceholder"),
    empty: t("calendarStudio.noCommands"),
    searchGroup: t("calendarStudio.search"),
    groups: {
      context: t("calendarStudio.commandGroups.context"),
      calendar: t("calendarStudio.calendarActions"),
      navigation: t("calendarStudio.commandNavigation"),
      timeZones: t("calendarStudio.commandGroups.timeZones"),
      app: t("calendarStudio.commandGroups.app"),
      calendars: t("calendarStudio.calendars"),
      view: t("calendarStudio.commandGroups.view"),
      settingsHelp: t("calendarStudio.settingsAndHelp"),
      accounts: t("calendarStudio.commandGroups.accounts"),
      development: t("calendarStudio.commandGroups.development"),
      about: t("calendarStudio.commandGroups.about"),
    },
    footer: {
      navigate: t("calendarStudio.dayCountPickerNavigate"),
      select: t("calendarStudio.dayCountPickerSelect"),
      close: t("calendarStudio.close"),
    },
    commands: {
      joinUpcomingMeeting: t(
        selectedEvent
          ? meetingProvider
            ? "calendarStudio.joinSelectedProviderMeeting"
            : "calendarStudio.joinSelectedMeeting"
          : meetingProvider
            ? "calendarStudio.joinUpcomingProviderMeeting"
            : "calendarStudio.joinUpcomingMeeting",
        meetingProvider ? { provider: meetingProvider } : undefined,
      ),
      createEvent: `${t("calendarStudio.commandCreateEvent")}…`,
      meetWith: t("calendarStudio.commandMeetWith"),
      showTeammateCalendar: t("calendarStudio.commandShowTeammateCalendar"),
      hideTeammateCalendars: t("calendarStudio.commandHideTeammateCalendars"),
      createRecurringSchedulingLink: t(
        "calendarStudio.commandCreateRecurringLink",
      ),
      createOneOffSchedulingLink: t("calendarStudio.commandCreateOneOffLink"),
      goToDate: t("calendarStudio.commandGoToDate"),
      goToToday: t("calendarStudio.commandGoToToday"),
      alignToday: t("calendarStudio.commandAlignTodayWeek"),
      nextPeriod: t(
        mode === "month"
          ? "calendarStudio.commandGoToNextMonth"
          : "calendarStudio.commandGoToNextWeek",
      ),
      previousPeriod: t(
        mode === "month"
          ? "calendarStudio.commandGoToPreviousMonth"
          : "calendarStudio.commandGoToPreviousWeek",
      ),
      search: t("calendarStudio.searchEvents"),
      travelToTimeZone: t(
        temporaryTimeZoneId
          ? "calendarStudio.commandLabels.travelToAnotherTimeZone"
          : "calendarStudio.commandLabels.travelToTimeZone",
      ),
      showAdditionalTimeZones: t(
        "calendarStudio.commandLabels.showAdditionalTimeZones",
      ),
      hideTimeZone: t("calendarStudio.commandLabels.hideTimeZone"),
      makePrimaryTimeZone: t(
        "calendarStudio.commandLabels.makePrimaryTimeZone",
      ),
      clearAdditionalTimeZones: t(
        "calendarStudio.commandLabels.clearAdditionalTimeZones",
      ),
      travelBackHome: t("calendarStudio.commandLabels.travelBackHome"),
      toggleSidebar: t(
        calendarViewSettings.sidebarVisible
          ? "calendarStudio.hideSidebar"
          : "calendarStudio.showSidebar",
      ),
      toggleAllDaySection: t(
        calendarViewSettings.collapseAllDaySection
          ? "calendarStudio.commandLabels.expandAllDaySection"
          : "calendarStudio.commandLabels.collapseAllDaySection",
      ),
      setTheme: t("calendarStudio.commandLabels.setTheme"),
      resetGridDensity: t("calendarStudio.commandLabels.resetGridDensity"),
      zoomGridDensityIn: t("calendarStudio.commandLabels.zoomGridDensityIn"),
      zoomGridDensityOut: t("calendarStudio.commandLabels.zoomGridDensityOut"),
      setWeekStart: t("calendarStudio.commandLabels.weekStartOptions"),
      dayView: t("calendarStudio.commandLabels.displayDayView"),
      weekView: t("calendarStudio.commandLabels.displayWeekView"),
      monthView: t("calendarStudio.commandLabels.displayMonthView"),
      setDisplayedDays: t("calendarStudio.dayCountPickerTitle"),
      toggleWeekends: t(
        calendarViewSettings.showWeekends
          ? "calendarStudio.hideWeekends"
          : "calendarStudio.showWeekends",
      ),
      hideDays: t("calendarStudio.commandLabels.hideDays"),
      unhideDays: t("calendarStudio.commandLabels.unhideDays"),
      toggleDeclinedEvents: t(
        calendarViewSettings.showDeclinedEvents
          ? "calendarStudio.hideDeclinedEvents"
          : "calendarStudio.showDeclinedEvents",
      ),
      toggleWeekNumbers: t(
        calendarViewSettings.showWeekNumbers
          ? "calendarStudio.hideWeekNumbers"
          : "calendarStudio.showWeekNumbers",
      ),
      selectAll: t("calendarStudio.commandSelectAll"),
      about: t("calendarStudio.commandAbout"),
      shortcutHelp: t("calendarStudio.showKeyboardShortcuts"),
      addCalendarAccount: t("calendarStudio.commandAddGoogleCalendarAccount"),
      manageCalendarAccounts: t(
        "calendarStudio.commandLabels.manageCalendarAccounts",
      ),
      settings: t("settingsShortcut.command"),
      feedback: t("calendarStudio.supportAndFeedback"),
      signOut: t("agentChat.auth.logOut"),
      ...(shortcutMeetingUrl(selectedEvent, upcomingMeeting)
        ? {}
        : { joinUpcomingMeeting: undefined }),
    },
    formatDayCount: (count) =>
      t("calendarStudio.dayCountCommandForCount", { count }),
    formatCalendarVisibility: ({ label, visible }) =>
      t(
        visible
          ? "calendarStudio.commandLabels.hideCalendar"
          : "calendarStudio.commandLabels.showCalendar",
        { name: label },
      ),
    searchEventsForQuery: (query) =>
      t("calendarStudio.searchEventsForQuery", { query }),
  };
  const commandActions: Calendar2CommandMenuActions = {
    joinUpcomingMeeting: () => {
      const meetingUrl = shortcutMeetingUrl(selectedEvent, upcomingMeeting);
      if (meetingUrl) window.open(meetingUrl, "_blank", "noopener,noreferrer");
    },
    createEvent: () => openDefaultCreate(),
    meetWith: () => openMeetWith(),
    ...(calendarLabs.schedulingLinks
      ? {
          createRecurringSchedulingLink: () =>
            void openSchedulingPanel(null, "recurring"),
          createOneOffSchedulingLink: () =>
            void openSchedulingPanel(null, "one_off"),
        }
      : {}),
    goToToday: () => {
      const todayZone =
        primaryTimeZoneId ??
        calendarViewSettings.displayTimeZones.find((z) => z.role === "primary")
          ?.id ??
        accountTimeZoneId;
      const target = calendarTodayNavigation(
        "go-to-today",
        resolveInitialCalendarDate(undefined, todayZone),
      );
      void navigateDate(target.date, target.alignDateToStart);
    },
    alignToday: () => {
      const todayZone =
        primaryTimeZoneId ??
        calendarViewSettings.displayTimeZones.find((z) => z.role === "primary")
          ?.id ??
        accountTimeZoneId;
      const target = calendarTodayNavigation(
        "align-today",
        resolveInitialCalendarDate(undefined, todayZone),
      );
      void navigateDate(target.date, target.alignDateToStart);
    },
    // Month view names these commands after the month, so they advance a
    // month; every other layout advances the week it displays.
    nextPeriod:
      mode === "month"
        ? goNext
        : mode === "day"
          ? () =>
              void navigateDate(
                moveWeekFromDay(
                  selectedDate,
                  1,
                  calendarViewSettings.showWeekends,
                ),
              )
          : goNextWeek,
    previousPeriod:
      mode === "month"
        ? goPrevious
        : mode === "day"
          ? () =>
              void navigateDate(
                moveWeekFromDay(
                  selectedDate,
                  -1,
                  calendarViewSettings.showWeekends,
                ),
              )
          : goPreviousWeek,
    search: () => openSearch(),
    travelToTimeZone: () => openGridTimeZonePicker("travel"),
    clearAdditionalTimeZones: () => {
      const secondaryZones = calendarViewSettings.displayTimeZones.filter(
        ({ role }) => role === "secondary",
      );
      if (secondaryZones.length === 0) return;
      updateCalendarViewSettings({
        displayTimeZones: secondaryZones.reduce(
          (timeZones, { id }) =>
            removeCalendarDisplayTimeZone(timeZones, id, accountTimeZoneId),
          calendarViewSettings.displayTimeZones,
        ),
      });
    },
    travelBackHome: () => setTemporaryTimeZoneId(null),
    toggleSidebar: () =>
      updateCalendarViewSettings({
        sidebarVisible: !calendarViewSettings.sidebarVisible,
      }),
    toggleAllDaySection: () => setAllDaySectionVisible((visible) => !visible),
    resetGridDensity: () => changeHourDensity("reset"),
    zoomGridDensityIn: () => changeHourDensity("in"),
    zoomGridDensityOut: () => changeHourDensity("out"),
    dayView: () => updateUrl({ view: "day" }),
    weekView: () => updateUrl({ view: "week" }),
    monthView: () => updateUrl({ view: "month" }),
    setDisplayedDays: (count) =>
      updateUrl({ view: calendarDayCountViewMode(count as CalendarDayCount) }),
    toggleWeekends: () =>
      updateCalendarViewSettings(
        calendarWeekendSettingsPatch(
          calendarViewSettings,
          !calendarViewSettings.showWeekends,
        ),
      ),
    toggleDeclinedEvents: () =>
      updateCalendarViewSettings({
        showDeclinedEvents: !calendarViewSettings.showDeclinedEvents,
      }),
    toggleWeekNumbers: () =>
      updateCalendarViewSettings({
        showWeekNumbers: !calendarViewSettings.showWeekNumbers,
      }),
    about: () => {
      const { buildId } = getAgentNativeDiagnostics();
      sonnerToast.info(t("calendarStudio.calendar"), {
        description: t("calendarStudio.commandAboutBuild", { build: buildId }),
        duration: Infinity,
        closeButton: true,
      });
    },
    shortcutHelp: () => openShortcutHelp(),
    ...(hideTeammateCalendars ? { hideTeammateCalendars } : {}),
    addCalendarAccount: () => setAddCalendarAccountOpen(true),
    manageCalendarAccounts: () =>
      navigateToSettings("calendar-account", calendarAccountId),
    settings: () => navigateToSettings(),
    ...(openFeedback ? { feedback: openFeedback } : {}),
    signOut: () => {
      void signOut().catch(() =>
        sonnerToast.error(t("agentChat.auth.logOutFailed")),
      );
    },
    ...(onSelectAll ? { selectAll: onSelectAll } : {}),
    toggleCalendarVisibility: (calendarId) => {
      const calendar = calendars.find((item) => item.id === calendarId);
      if (calendar) void toggleCalendar(calendar);
    },
  };
  const colorSelection =
    selectedEvents ?? (selectedEvent ? [selectedEvent] : []);
  const definedSelection = colorSelection.filter(
    (event): event is CalendarEvent => Boolean(event),
  );
  const canCopySelection =
    definedSelection.length > 0 && definedSelection.every(canCopyCalendarEvent);
  const canWriteSelection =
    definedSelection.length > 0 &&
    definedSelection.every((event) => canWriteCalendarEvent(event, calendars));
  const canDuplicateSelection =
    canCopySelection &&
    definedSelection.every((event) =>
      isEventCalendarWritable(event, calendars),
    );
  const canEditSelection = canCopySelection && canWriteSelection;
  const selectionCount = definedSelection.length;
  const canChangeColor =
    Boolean(setEventColor) &&
    colorSelection.length > 0 &&
    colorSelection.every(
      (event) =>
        event &&
        event.provider === "google_calendar" &&
        canWriteCalendarEvent(event, calendars),
    );
  const canChangeEventType =
    Boolean(setEventType) &&
    definedSelection.length > 0 &&
    definedSelection.every(
      (event) =>
        event.provider === "google_calendar" &&
        event.eventType !== "birthday" &&
        canWriteCalendarEvent(event, calendars),
    );
  // An organizer who can write the event edits its original time; an invited guest proposes one.
  const canEditOriginalTime =
    definedSelection.length === 1 &&
    definedSelection[0]!.organizerSelf === true &&
    canWriteSelection;
  const guestProposalUrl =
    definedSelection.length === 1 &&
    canGuestProposeNewTime(definedSelection[0]!)
      ? calendarProposalLink(definedSelection[0]!.htmlLink)
      : undefined;
  const clipboardCommands: Calendar2CommandRegistration[] = [
    ...(canCopySelection && onCopySelectedEvents
      ? [
          {
            id: "copy-selected-events",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.copyEvent", {
              count: selectionCount,
            }),
            shortcut: ["⌘", "C"],
            onSelect: onCopySelectedEvents,
          },
        ]
      : []),
    ...(canEditSelection && onCutSelectedEvents
      ? [
          {
            id: "cut-selected-events",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.cutEvent", {
              count: selectionCount,
            }),
            shortcut: ["⌘", "X"],
            onSelect: onCutSelectedEvents,
          },
        ]
      : []),
    ...(onPasteCopiedEvents && copiedEventCount > 0
      ? [
          {
            id: "paste-copied-events",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.pasteCopiedEvent", {
              count: copiedEventCount,
            }),
            shortcut: ["⌘", "V"],
            onSelect: onPasteCopiedEvents,
          },
        ]
      : []),
    ...(canDuplicateSelection && onDuplicateSelectedEvents
      ? [
          {
            id: "duplicate-selected-events",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.duplicateEvent", {
              count: selectionCount,
            }),
            weightedSearchTerms: [{ term: "copy", weight: 0.1 }],
            shortcut: ["⌘", "D"],
            onSelect: onDuplicateSelectedEvents,
          },
        ]
      : []),
    ...(canWriteSelection && onDeleteSelectedEvents
      ? [
          {
            id: "delete-selected-events",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.deleteEvent", {
              count: selectionCount,
            }),
            shortcut: ["⌫"],
            onSelect: onDeleteSelectedEvents,
          },
        ]
      : []),
    ...(onDeleteSelectedHold &&
    definedSelection.length === 1 &&
    definedSelection[0]!.holdGroupId
      ? [
          {
            id: "delete-selected-scheduling-link",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.deleteSelectedHold"),
            onSelect: () => onDeleteSelectedHold(definedSelection[0]!),
          },
        ]
      : []),
    ...(definedSelection.length === 1 &&
    !definedSelection[0]!.holdGroupId &&
    (canEditOriginalTime || guestProposalUrl)
      ? [
          {
            id: "propose-new-time",
            group: "context" as const,
            label: t(
              canEditOriginalTime
                ? "calendarStudio.commandLabels.editOriginalTime"
                : "calendarStudio.commandLabels.proposeNewTime",
            ),
            searchTerms: ["re-schedule", "propose"],
            onSelect: () => {
              const target = definedSelection[0]!;
              if (canEditOriginalTime) {
                void openEventEditor(target);
                return;
              }
              window.open(guestProposalUrl, "_blank", "noopener,noreferrer");
            },
          },
        ]
      : []),
  ];
  const commandContext: Calendar2CommandRegistration[] = [
    ...clipboardCommands,
    ...(canChangeEventType
      ? [
          {
            id: "change-event-type",
            group: "context" as const,
            label: t("calendarStudio.changeSelectedEventType", {
              count: selectionCount,
            }),
            searchTerms: ["focus time", "out of office", "ooo"],
            submenu: {
              id: "selected-event-types",
              heading: t("calendarStudio.eventType"),
              commands: [
                {
                  id: "selected-event-type-default",
                  group: "context" as const,
                  label: t("calendarStudio.event"),
                  onSelect: () => setEventType?.(definedSelection, "default"),
                },
                {
                  id: "selected-event-type-focus-time",
                  group: "context" as const,
                  label: t("calendarStudio.focusTime"),
                  searchTerms: ["focus time"],
                  onSelect: () => setEventType?.(definedSelection, "focusTime"),
                },
                {
                  id: "selected-event-type-out-of-office",
                  group: "context" as const,
                  label: t("calendarStudio.outOfOffice"),
                  searchTerms: ["out of office", "ooo"],
                  onSelect: () =>
                    setEventType?.(definedSelection, "outOfOffice"),
                },
              ],
            },
          },
          ...(definedSelection.every((event) => event.eventType === "focusTime")
            ? []
            : [
                {
                  id: "set-event-type-focus-time",
                  group: "context" as const,
                  hiddenAtRoot: true,
                  label: t("calendarStudio.setEventTypeTo", {
                    type: t("calendarStudio.focusTime"),
                  }),
                  searchTerms: ["focus time"],
                  weightedSearchTerms: [
                    { term: "out of office", weight: 0.1 },
                    { term: "ooo", weight: 0.1 },
                  ],
                  onSelect: () => setEventType?.(definedSelection, "focusTime"),
                },
              ]),
          ...(definedSelection.every(
            (event) => event.eventType === "outOfOffice",
          )
            ? []
            : [
                {
                  id: "set-event-type-out-of-office",
                  group: "context" as const,
                  hiddenAtRoot: true,
                  label: t("calendarStudio.setEventTypeTo", {
                    type: t("calendarStudio.outOfOffice"),
                  }),
                  searchTerms: ["out of office", "ooo"],
                  weightedSearchTerms: [{ term: "focus time", weight: 0.1 }],
                  onSelect: () =>
                    setEventType?.(definedSelection, "outOfOffice"),
                },
              ]),
          ...(definedSelection.every(
            (event) => !event.eventType || event.eventType === "default",
          )
            ? []
            : [
                {
                  id: "set-event-type-default",
                  group: "context" as const,
                  hiddenAtRoot: true,
                  label: t("calendarStudio.setEventTypeTo", {
                    type: t("calendarStudio.event"),
                  }),
                  weightedSearchTerms: [
                    { term: "focus time", weight: 0.1 },
                    { term: "out of office", weight: 0.1 },
                    { term: "ooo", weight: 0.1 },
                  ],
                  onSelect: () => setEventType?.(definedSelection, "default"),
                },
              ]),
        ]
      : []),
    ...(colorSelection.length === definedSelection.length &&
    definedSelection.length > 0 &&
    exportReady &&
    onExportSelectedEvent
      ? [
          {
            id: "export-selected-event",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.exportEvent", {
              count: selectionCount,
            }),
            searchTerms: ["ical"],
            onSelect: () => onExportSelectedEvent(definedSelection),
          },
        ]
      : []),
    ...(colorSelection.length === definedSelection.length &&
    definedSelection.length > 0 &&
    definedSelection.every(
      (event) => event.provider === "google_calendar" && event.htmlLink,
    )
      ? [
          {
            id: "open-selected-event-origin",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.openEventOrigin", {
              count: selectionCount,
            }),
            searchTerms: [
              "view",
              "see",
              "show",
              "gcal",
              "original",
              "source",
              "edit",
              "raw",
            ],
            onSelect: () => {
              for (const event of definedSelection)
                window.open(event.htmlLink, "_blank", "noopener,noreferrer");
            },
          },
        ]
      : []),
    ...(selectedEvent?.recurringEventId &&
    onGoToPreviousSeriesEvent &&
    onGoToNextSeriesEvent
      ? [
          {
            id: "go-to-previous-series-event",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.goToPreviousInSeries"),
            searchTerms: [
              "series",
              "recurrence",
              "occurrence",
              "previous",
              "jump",
              "view",
              "show",
              "select",
              "navigate",
              "navigation",
              "repeat",
              "instance",
            ],
            onSelect: onGoToPreviousSeriesEvent,
          },
          {
            id: "go-to-next-series-event",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.goToNextInSeries"),
            searchTerms: [
              "series",
              "recurrence",
              "occurrence",
              "next",
              "jump",
              "view",
              "show",
              "select",
              "navigate",
              "navigation",
              "repeat",
              "instance",
            ],
            onSelect: onGoToNextSeriesEvent,
          },
        ]
      : []),
    ...(selectedEvent
      ? [
          {
            id: "edit-selected-event",
            group: "context" as const,
            label: t("calendarStudio.commandLabels.editSelectedEvent"),
            searchTerms: [selectedEvent.title, "event", "edit"],
            onSelect: () => void openEventEditor(selectedEvent),
          },
          ...(canChangeColor
            ? [
                {
                  id: "color-selected-events",
                  group: "context" as const,
                  label: t("calendarStudio.changeSelectedEventColor", {
                    count: colorSelection.length,
                  }),
                  shortcut: ["E", "C"],
                  searchTerms: [
                    t("calendarStudio.useCalendarColor"),
                    ...GOOGLE_EVENT_COLORS.map((color) =>
                      t(
                        `calendarStudio.eventColor${color.name.charAt(0).toUpperCase()}${color.name.slice(1)}`,
                      ),
                    ),
                  ],
                  submenu: {
                    id: "selected-event-colors",
                    heading: t("calendarStudio.eventColorLabel"),
                    commands: [
                      {
                        id: "selected-event-color-calendar",
                        group: "context" as const,
                        label: t("calendarStudio.useCalendarColor"),
                        onSelect: () =>
                          colorSelection.forEach((event) => {
                            if (event) setEventColor?.(event, null);
                          }),
                      },
                      ...GOOGLE_EVENT_COLORS.map((color) => ({
                        id: `selected-event-color-${color.id}`,
                        group: "context" as const,
                        label: t(
                          `calendarStudio.eventColor${color.name.charAt(0).toUpperCase()}${color.name.slice(1)}`,
                        ),
                        onSelect: () =>
                          colorSelection.forEach((event) => {
                            if (event) setEventColor?.(event, color.id);
                          }),
                      })),
                    ],
                  },
                },
              ]
            : []),
          ...(canEmailSelectedEvent(selectedEvents ?? [selectedEvent])
            ? [
                {
                  id: "email-selected-event-participants",
                  group: "context" as const,
                  label: t("calendarStudio.commandLabels.emailParticipants", {
                    count: (selectedEvent.attendees ?? []).filter(
                      (attendee) =>
                        !attendee.self && typeof attendee.email === "string",
                    ).length,
                  }),
                  shortcut: ["E", "E"],
                  searchTerms: ["guests"],
                  onSelect: () => emailSelectedEvent(selectedEvent),
                },
              ]
            : []),
        ]
      : []),
  ];
  const start =
    selectedRange?.start ??
    (selectedEvent ? new Date(selectedEvent.startAt) : undefined);
  const end =
    selectedRange?.end ??
    (selectedEvent ? new Date(selectedEvent.endAt) : undefined);
  let selectionInView = false;
  if (start && end && isDateInView) {
    if (!selectedRange && selectedEvent?.allDay) {
      for (let day = new Date(start); day < end; day = addDays(day, 1)) {
        if (isDateInView(day, { vertically: false })) {
          selectionInView = true;
          break;
        }
      }
    } else {
      selectionInView = isDateInView(start) || isDateInView(end);
    }
  }
  if (start && end && isDateInView && !selectionInView) {
    commandContext.unshift({
      id: "go-to-selection",
      group: "context",
      label: t("calendarStudio.commandGoToSelection"),
      searchTerms: ["view", "jump", "show", "navigate", "navigation"],
      onSelect: () =>
        goToSelection ? goToSelection(start) : void navigateDate(start),
    });
  }
  const commandRegistry = createCalendar2CommandRegistrations({
    labels: commandLabels,
    actions: commandActions,
    state: {
      showingShortcutHelp,
      currentView:
        mode === "month"
          ? "month"
          : mode === "day"
            ? "day"
            : calendarDayCountFromViewMode(mode) !== null
              ? "multiDay"
              : "week",
      todayShortcutUsesToday:
        calendarViewSettings.todayAction === "go-to-today",
      isDesktop: false,
      canShowTeammateCalendars,
      showingTeammateCalendars: showingTeammateOverlays,
      canShowAllDayToggle,
      canAddTimeZone: settingsCalendarCount < MAX_CALENDAR_DISPLAY_TIME_ZONES,
      displayedTimeZoneCount:
        settingsCalendarCount + (temporaryTimeZoneId ? 1 : 0),
      additionalTimeZoneCount: calendarViewSettings.displayTimeZones.filter(
        ({ role }) => role === "secondary",
      ).length,
      hasTemporaryTimeZone: temporaryTimeZoneId !== null,
      canMeetWith: !isMeetingWith && !isSchedulingPanelOpen,
      canHideDays: hiddenWeekdays.length < MAX_CALENDAR_HIDDEN_WEEKDAYS,
      hasHiddenDays: hiddenWeekdays.length > 0,
      isDevelopment: false,
      calendars: calendars.map(({ id, name, visible }) => ({
        id,
        label: name,
        visible,
      })),
      dayCounts: Array.from({ length: 31 }, (_, index) => index + 1),
    },
    submenus: {
      ...(onMeetWithPerson
        ? {
            meetWith: teammatePeopleSubmenu({
              id: "meet-with-people",
              rowIdPrefix: "meet-with",
              heading: t("calendarStudio.commandMeetWith"),
              people,
              onSelect: (person) => onMeetWithPerson(person),
            }),
          }
        : {}),
      showTeammateCalendar: teammatePeopleSubmenu({
        heading: t("calendarStudio.commandShowTeammateCalendar"),
        people: filterTeammateDirectoryPeople(people, calendars),
        onSelect: (person) => showTeammateCalendar?.(person),
      }),
      showAdditionalTimeZones: {
        id: "calendar-show-additional-time-zone",
        heading: t("calendarStudio.commandLabels.showAdditionalTimeZones"),
        commands: [],
        getSearchCommands: () => {
          const savedZones = getDefaultedCalendarDisplayTimeZones(
            calendarViewSettings.displayTimeZones,
            accountTimeZoneId,
          );
          const displayedIds = new Set(savedZones.map(({ id }) => id));
          if (temporaryTimeZoneId) displayedIds.add(temporaryTimeZoneId);
          return createTimeZoneOptions(
            Intl.DateTimeFormat().resolvedOptions().timeZone,
            savedZones,
            calendarPreferredLocale(),
          )
            .filter(({ id }) => !displayedIds.has(id))
            .map(({ id, label, offsetLabel, searchTerms }) => ({
              id: `show-additional-time-zone-${id}`,
              group: "timeZones",
              label: offsetLabel ? `(${offsetLabel}) ${label}` : label,
              searchTerms,
              onSelect: () => {
                updateCalendarViewSettings({
                  displayTimeZones: addCalendarDisplayTimeZone(
                    savedZones,
                    id,
                    false,
                  ),
                });
                setTemporaryTimeZoneId(null);
              },
            }));
        },
      },
      hideTimeZone: {
        id: "calendar-hide-time-zone",
        heading: t("calendarStudio.commandLabels.hideTimeZone"),
        commands: (calendarViewSettings.displayTimeZones.length
          ? calendarViewSettings.displayTimeZones
          : temporaryTimeZoneId
            ? [{ id: accountTimeZoneId, role: "primary" as const }]
            : []
        ).map(({ id }) => ({
          id: `hide-time-zone-${id}`,
          group: "timeZones",
          label: commandTimeZoneLabel(id),
          searchTerms: [id],
          onSelect: () => {
            if (calendarViewSettings.displayTimeZones.length <= 1) return;
            updateCalendarViewSettings({
              displayTimeZones: removeCalendarDisplayTimeZone(
                calendarViewSettings.displayTimeZones,
                id,
                accountTimeZoneId,
              ),
            });
          },
        })),
      },
      makePrimaryTimeZone: {
        id: "calendar-make-primary-time-zone",
        heading: t("calendarStudio.commandLabels.makePrimaryTimeZone"),
        commands: (() => {
          const saved = calendarViewSettings.displayTimeZones.length
            ? calendarViewSettings.displayTimeZones
            : temporaryTimeZoneId
              ? [{ id: accountTimeZoneId, role: "primary" as const }]
              : [];
          const primaryId = saved.find(({ role }) => role === "primary")?.id;
          const candidates = saved.filter(({ id }) => id !== primaryId);
          if (
            temporaryTimeZoneId &&
            !saved.some(({ id }) => id === temporaryTimeZoneId)
          ) {
            candidates.push({ id: temporaryTimeZoneId, role: "secondary" });
          }
          return candidates.map(({ id }) => ({
            id: `make-time-zone-primary-${id}`,
            group: "timeZones" as const,
            label: commandTimeZoneLabel(id),
            searchTerms: [id],
            onSelect: () => {
              setTemporaryTimeZoneId(null);
              const zones = saved.some((zone) => zone.id === id)
                ? saved
                : [...saved, { id, role: "secondary" as const }];
              updateCalendarViewSettings({
                displayTimeZones: makeCalendarTimeZonePrimary(zones, id),
              });
            },
          }));
        })(),
      },
      hideDays: {
        id: "calendar-hide-days",
        heading: t("calendarStudio.commandLabels.hideDays"),
        commands: [
          ...CALENDAR_WEEKDAYS.filter((day) => !hiddenWeekdaySet.has(day)).map(
            (day) => ({
              id: `hide-weekday-${day}`,
              group: "view" as const,
              label: t("calendarStudio.commandLabels.hideWeekday", {
                weekday: t(CALENDAR_WEEKDAY_LABEL_KEY[day]),
              }),
              searchTerms: [t(CALENDAR_WEEKDAY_LABEL_KEY[day])],
              onSelect: () =>
                updateCalendarViewSettings(
                  calendarHiddenWeekdayPatch(calendarViewSettings, day, true),
                ),
            }),
          ),
          ...(calendarCanHideWeekends(calendarViewSettings)
            ? [
                {
                  id: "hide-weekends",
                  group: "view" as const,
                  label: t("calendarStudio.weekends"),
                  searchTerms: [t("calendarStudio.hideWeekends")],
                  onSelect: () =>
                    updateCalendarViewSettings(
                      calendarWeekendSettingsPatch(calendarViewSettings, false),
                    ),
                },
              ]
            : []),
        ],
      },
      unhideDays: {
        id: "calendar-unhide-days",
        heading: t("calendarStudio.commandLabels.unhideDays"),
        commands: [
          ...CALENDAR_WEEKDAYS.filter((day) => hiddenWeekdaySet.has(day)).map(
            (day) => ({
              id: `unhide-weekday-${day}`,
              group: "view" as const,
              label: t("calendarStudio.commandLabels.unhideWeekday", {
                weekday: t(CALENDAR_WEEKDAY_LABEL_KEY[day]),
              }),
              searchTerms: [t(CALENDAR_WEEKDAY_LABEL_KEY[day])],
              onSelect: () =>
                updateCalendarViewSettings(
                  calendarHiddenWeekdayPatch(calendarViewSettings, day, false),
                ),
            }),
          ),
          ...(hiddenWeekdaySet.has(0) && hiddenWeekdaySet.has(6)
            ? [
                {
                  id: "unhide-weekends",
                  group: "view" as const,
                  label: t("calendarStudio.weekends"),
                  searchTerms: [t("calendarStudio.showWeekends")],
                  onSelect: () =>
                    updateCalendarViewSettings(
                      calendarWeekendSettingsPatch(calendarViewSettings, true),
                    ),
                },
              ]
            : []),
        ],
      },
      goToDate: goToDateSubmenu,
      setTheme: themeSubmenu,
      setWeekStart: weekStartSubmenu,
      setDisplayedDays: {
        id: "calendar-displayed-days",
        heading: t("calendarStudio.commandLabels.displayedDays"),
        commands: [],
      },
    },
    contextCommands: commandContext,
    getRootDynamicCommands: (query) => {
      if (!query.length) return [];
      return themeSubmenu.commands
        .filter(
          (command) =>
            command.id !== `theme-${theme === "system" ? "auto" : theme}`,
        )
        .map((command) => ({
          ...command,
          id: `quick-${command.id}`,
          label: `${t("calendarStudio.commandLabels.setThemeTo")}\u2002›\u2002${command.label}`,
          group: "app",
          searchTerms: [
            "appearance",
            "interface",
            "mode",
            "change",
            "switch",
            "swap",
            "toggle",
            "os",
            "macos",
            "system",
            "automatically",
            ...(command.id === "theme-light"
              ? ["light theme"]
              : command.id === "theme-dark"
                ? ["dark theme"]
                : []),
          ],
          weightedSearchTerms:
            command.id === "theme-light"
              ? [{ term: "dark", weight: 0.1 }]
              : command.id === "theme-dark"
                ? [{ term: "light", weight: 0.1 }]
                : [],
        }));
    },
  });
  commandRegistry.commands = commandRegistry.commands.map((command) =>
    command.id === "manageCalendarAccounts"
      ? {
          ...command,
          searchTerms: [
            "integrations",
            "login",
            "signin",
            "sign in",
            "sign-in",
            "connect",
            "signout",
            "sign out",
            "log out",
            "disconnect",
            "remove",
          ],
          weightedSearchTerms: [{ term: "logout", weight: 0.1 }],
        }
      : command,
  );
  return { commandLabels, commandRegistry };
}
