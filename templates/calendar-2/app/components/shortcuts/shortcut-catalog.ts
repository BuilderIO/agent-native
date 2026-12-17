import { calendarLabs } from "@/lib/calendar-labs";

import { splitShortcutHint } from "./shortcut-hint";

export const CALENDAR_SHORTCUT_DISPLAY_CATALOG = [
  { id: "commandMenu", section: "general", shortcut: "⌘K" },
  { id: "toggleSidebar", section: "general", shortcut: "`" },
  { id: "toggleTheme", section: "general", shortcut: "Shift+⌘L" },
  {
    id: "saveOrConfirm",
    section: "general",
    shortcut: "Return or ⌘Return",
    label: "Save or confirm",
    searchableKeyLabels: false,
  },
  { id: "dismissOrBack", section: "general", shortcut: "Esc" },
  { id: "moveFocus", section: "general", shortcut: "Tab" },
  { id: "moveFocusBack", section: "general", shortcut: "Shift+Tab" },
  { id: "undo", section: "general", shortcut: "⌘Z" },
  { id: "toggleHighlightedEvent", section: "general", shortcut: "X" },
  {
    id: "toggleSelectedEvent",
    section: "general",
    shortcut: "Shift or ⌘ click",
    searchableKeyLabels: false,
  },
  {
    id: "selectMultipleEvents",
    section: "general",
    shortcut: "Shift drag",
    searchableKeyLabels: false,
  },
  { id: "selectAllVisible", section: "general", shortcut: "⌘A" },
  {
    id: "deleteMeeting",
    section: "selectedMeeting",
    shortcut: "⌘Delete",
  },
  {
    id: "cancelMeetingWithoutEmail",
    section: "selectedMeeting",
    shortcut: "Shift+⌘Delete",
  },
  {
    id: "updateMeetingWithoutEmail",
    section: "selectedMeeting",
    shortcut: "Shift+⌘Return",
  },
  { id: "deleteEvent", section: "selectedEvent", shortcut: "Delete" },
  { id: "cutEvent", section: "selectedEvent", shortcut: "⌘X" },
  { id: "copyEvent", section: "selectedEvent", shortcut: "⌘C" },
  {
    id: "duplicateEvent",
    section: "selectedEvent",
    shortcut: "Option drag or ⌘D",
    searchableKeyLabels: false,
  },
  { id: "pasteEvent", section: "clipboard", shortcut: "⌘V" },
  { id: "createEvent", section: "workflows", shortcut: "C" },
  { id: "meetWith", section: "workflows", shortcut: "F" },
  { id: "createOneOffLink", section: "workflows", shortcut: "S" },
  { id: "addDatabase", section: "workflows", shortcut: "O" },
  {
    id: "showTeammateCalendar",
    section: "workflows",
    shortcut: "P",
    label: "Show teammate calendar",
    searchTerms: [
      "hide",
      "view",
      "check",
      "overlay",
      "add",
      "teammates",
      "team mates",
      "colleagues",
      "person",
      "people",
      "friends",
      "schedule",
      "scheduling",
      "available",
      "availability",
      "booking",
    ],
  },
  {
    id: "hideTeammateCalendars",
    section: "workflows",
    shortcut: "Esc",
    label: "Hide teammate calendars",
    searchTerms: [
      "show",
      "view",
      "check",
      "overlay",
      "add",
      "team mate",
      "colleagues",
      "person",
      "people",
      "friends",
      "schedule",
      "scheduling",
      "available",
      "availability",
      "booking",
    ],
  },
  {
    id: "joinConferencing",
    section: "workflows",
    shortcut: "⌘J",
    label: "Join conferencing",
    searchTerms: ["upcoming", "meeting", "joining", "conference", "zoom"],
  },
  {
    id: "selectNextEvent",
    section: "workflows",
    shortcut: "N",
    label: "Select next",
    searchTerms: [
      "event",
      "meeting",
      "previous",
      "move",
      "focused",
      "highlighted",
      "navigate",
      "navigation",
    ],
  },
  {
    id: "selectPreviousEvent",
    section: "workflows",
    shortcut: "B or Shift+N",
    label: "Select previous",
    searchTerms: [
      "event",
      "next",
      "move",
      "focused",
      "highlighted",
      "navigate",
      "navigation",
    ],
    searchableKeyLabels: false,
  },
  {
    id: "eventSearch",
    section: "workflows",
    shortcut: "/",
    label: "Search\u2009/\u2009Find",
    searchTerms: ["find"],
  },
  {
    id: "copySnippet",
    section: "workflows",
    shortcut: "⌥⌘.",
    label: "Copy snippet",
    subheading: "With a selected hold\u200A…",
  },
  {
    id: "copySchedulingLink",
    section: "workflows",
    shortcut: "⌘.",
    label: "Copy scheduling link",
    searchTerms: ["booking"],
  },
  {
    id: "commitInstantly",
    section: "workflows",
    shortcut: "hold ⌘",
    label: "Commit instantly",
    subheading: "When moving a meeting or repeating an event\u200A…",
    searchTerms: ["repeating", "recurring", "only", "single"],
    searchableKeyLabels: false,
  },
  {
    id: "updateInstantlyNoEmail",
    section: "workflows",
    shortcut: "hold Shift ⌘",
    label: "Update instantly no email",
    searchTerms: ["without"],
    searchableKeyLabels: false,
  },
  {
    id: "editTitle",
    section: "editing",
    shortcut: "E then T",
    label: "Edit title",
    subheading: "With a selected event or hold\u200A…",
    searchableKeyLabels: false,
  },
  {
    id: "editDay",
    section: "editing",
    shortcut: "E then D",
    label: "Edit day",
    searchableKeyLabels: false,
  },
  {
    id: "editStartTime",
    section: "editing",
    shortcut: "E then S",
    label: "Edit start time",
    searchableKeyLabels: false,
  },
  {
    id: "editEndTime",
    section: "editing",
    shortcut: "E then Q",
    label: "Edit end time",
    searchableKeyLabels: false,
  },
  {
    id: "editTimeZone",
    section: "editing",
    shortcut: "E then Z",
    label: "Edit time zone",
    searchableKeyLabels: false,
  },
  {
    id: "editConferencing",
    section: "editing",
    shortcut: "E then J",
    label: "Edit conferencing",
    searchableKeyLabels: false,
  },
  {
    id: "editDocsLinks",
    section: "editing",
    shortcut: "E then K",
    label: "Edit docs and links",
    searchableKeyLabels: false,
  },
  {
    id: "editCalendar",
    section: "editing",
    shortcut: "E then C",
    label: "Edit calendar\u2009/\u2009color",
    searchTerms: ["change", "switch", "color"],
    searchableKeyLabels: false,
  },
  {
    id: "toggleAllDayEvent",
    section: "editing",
    shortcut: "E then A",
    label: "Toggle all-day",
    subheading: "With a selected event …",
    searchableKeyLabels: false,
  },
  {
    id: "editRepeatPattern",
    section: "editing",
    shortcut: "E then R",
    label: "Edit repeat pattern",
    searchableKeyLabels: false,
  },
  {
    id: "editParticipants",
    section: "editing",
    shortcut: "E then P",
    label: "Edit participants",
    searchTerms: ["add", "invite", "guests", "person"],
    searchableKeyLabels: false,
  },
  {
    id: "editLocation",
    section: "editing",
    shortcut: "E then L",
    label: "Edit location",
    searchableKeyLabels: false,
  },
  {
    id: "editDescription",
    section: "editing",
    shortcut: "E then W",
    label: "Edit description",
    searchableKeyLabels: false,
  },
  {
    id: "editReminders",
    section: "editing",
    shortcut: "E then H",
    label: "Edit reminders",
    searchableKeyLabels: false,
  },
  {
    id: "editMeetingDuration",
    section: "editing",
    shortcut: "E then U",
    label: "Edit meeting duration",
    subheading: "With a selected hold\u200A…",
    searchableKeyLabels: false,
  },
  {
    id: "respondYes",
    section: "editing",
    shortcut: "E then Y",
    label: "Respond yes",
    searchTerms: ["rsvp", "accept", "going", "attending"],
    subheading: "With a selected meeting …",
    searchableKeyLabels: false,
  },
  {
    id: "respondNo",
    section: "editing",
    shortcut: "E then N",
    label: "Respond no",
    searchTerms: ["rsvp", "decline", "deny"],
    searchableKeyLabels: false,
  },
  {
    id: "respondMaybe",
    section: "editing",
    shortcut: "E then M",
    label: "Respond maybe",
    searchTerms: ["rsvp", "tentative"],
    searchableKeyLabels: false,
  },
  {
    id: "emailParticipants",
    section: "editing",
    shortcut: "E then E",
    label: "Email participants",
    searchTerms: ["guests"],
    searchableKeyLabels: false,
  },
  {
    id: "toggleParticipantOverlays",
    section: "editing",
    shortcut: "E then F",
    label: "Show\u2009/\u2009hide participant overlays",
    searchTerms: ["meet with"],
    searchableKeyLabels: false,
  },
  {
    id: "displayDayView",
    section: "calendarView",
    shortcut: "1 or D",
    label: "Display day view",
    searchTerms: ["calendar", "day"],
    searchableKeyLabels: false,
  },
  {
    id: "displayCustomDays",
    section: "calendarView",
    shortcut: "2–9",
    label: "Display 2\u2009–\u20099 days",
    searchTerms: ["calendar", "day", "week", "month", "year"],
  },
  {
    id: "displayWeekView",
    section: "calendarView",
    shortcut: "0 or W",
    label: "Display week view",
    searchTerms: ["calendar", "weeks", "month", "year"],
    searchableKeyLabels: false,
  },
  {
    id: "displayMonthView",
    section: "calendarView",
    shortcut: "M",
    label: "Display month view",
    searchTerms: ["calendar", "weeks", "months", "year"],
  },
  {
    id: "toggleWeekends",
    section: "calendarView",
    shortcut: "Shift+⌘E",
    label: "Show\u2009/\u2009hide weekends",
    searchTerms: ["saturdays", "sundays", "weekends", "visibility"],
  },
  {
    id: "toggleDeclinedEvents",
    section: "calendarView",
    shortcut: "Shift+⌘D",
    label: "Show\u2009/\u2009hide declined events",
    searchTerms: ["canceled", "cancelled", "visibility"],
  },
  {
    id: "toggleAllDaySection",
    section: "calendarView",
    shortcut: "Shift+⌘A",
    label: "Expand\u2009/\u2009collapse all-day",
    searchTerms: ["all day", "toggle", "visibility"],
  },
  {
    id: "resetHourSize",
    section: "calendarView",
    shortcut: "Shift+⌘0",
    label: "Default hour size",
    searchTerms: ["calendar", "grid", "density", "zoom", "height"],
  },
  {
    id: "increaseHourSize",
    section: "calendarView",
    shortcut: "Shift+⌘.",
    label: "Zoom hours in",
    searchTerms: ["calendar", "grid", "density", "zoom", "height"],
  },
  {
    id: "decreaseHourSize",
    section: "calendarView",
    shortcut: "Shift+⌘,",
    label: "Zoom hours out",
    searchTerms: ["calendar", "grid", "density", "zoom", "height"],
  },
  {
    id: "goToDate",
    section: "calendarNavigation",
    shortcut: ".",
    label: "Go to date",
    searchTerms: ["jump", "navigate", "navigation", "weeks", "months", "years"],
  },
  {
    id: "goToToday",
    section: "calendarNavigation",
    shortcut: "T",
    label: "Go to today",
    searchTerms: ["reset", "home", "now", "current", "jump"],
  },
  {
    id: "alignToday",
    section: "calendarNavigation",
    shortcut: "Option+T",
    label: "Align today in view",
    searchTerms: ["reset", "home", "now", "current", "adjusted", "jump"],
  },
  {
    id: "nextPeriod",
    section: "calendarNavigation",
    shortcut: "J",
    searchTerms: ["calendar", "view", "jump", "navigate", "navigation"],
  },
  {
    id: "previousPeriod",
    section: "calendarNavigation",
    shortcut: "K",
    searchTerms: ["calendar", "view", "jump", "navigate", "navigation"],
  },
  {
    id: "moveViewRight",
    section: "calendarNavigation",
    shortcut: "→",
    label: "Move view right",
    searchTerms: ["arrow", "navigate", "navigation"],
  },
  {
    id: "moveViewLeft",
    section: "calendarNavigation",
    shortcut: "←",
    label: "Move view left",
    searchTerms: ["arrow", "navigate", "navigation"],
  },
  {
    id: "moveViewUp",
    section: "calendarNavigation",
    shortcut: "↑",
    label: "Move view up",
    searchTerms: ["arrow", "navigate", "navigation"],
  },
  {
    id: "moveViewDown",
    section: "calendarNavigation",
    shortcut: "↓",
    label: "Move view down",
    searchTerms: ["arrow", "navigate", "navigation"],
  },
  {
    id: "travelToTimeZone",
    section: "calendarNavigation",
    shortcut: "Z",
    searchTerms: ["jump", "navigate", "navigation"],
  },
  {
    id: "returnToHomeTimeZone",
    section: "calendarNavigation",
    shortcut: "Esc",
    label: "Travel back home",
    searchTerms: ["reset", "back", "home", "jump", "navigate"],
  },
  {
    id: "showShortcutHelp",
    section: "appNavigation",
    shortcut: "?",
    label: "Show this view",
    searchTerms: ["go to", "keyboard", "help", "cheat sheet"],
  },
  {
    id: "goToSchedulingLinks",
    section: "appNavigation",
    shortcut: "G then L",
    label: "Go to scheduling links",
    searchTerms: ["navigate", "open"],
    searchableKeyLabels: false,
  },
  {
    id: "goToSettings",
    section: "appNavigation",
    shortcut: "G then S",
    label: "Go to settings",
    searchTerms: ["preferences", "notifications", "reminders", "accounts"],
    searchableKeyLabels: false,
  },
  {
    id: "goToFeedback",
    section: "appNavigation",
    shortcut: "G then F",
    label: "Go to feedback",
    searchTerms: ["send", "share", "report", "support", "bugs", "help"],
    searchableKeyLabels: false,
  },
] as const;

export type CalendarShortcutDisplayId =
  (typeof CALENDAR_SHORTCUT_DISPLAY_CATALOG)[number]["id"];

/**
 * Extra search keywords for each shortcut row. Typing any of these words keeps the row visible.
 * Kept separate from the display catalog so the catalog stays a pure display list. The filter
 * scores them in addition to the row label and `searchTerms`.
 */
export const CALENDAR_SHORTCUT_ORIGINAL_KEYWORDS: Partial<
  Record<CalendarShortcutDisplayId, readonly string[]>
> = {
  commandMenu: ["centre", "cli", "palette"],
  toggleSidebar: ["collapse", "hide", "toggle", "left", "panel", "sidebar"],
  toggleTheme: [
    "appearance",
    "automatically",
    "interface",
    "change",
    "macOS",
    "switch",
    "toggle",
    "Windows",
    "mode",
    "OS",
    "personalisation",
    "personalise",
    "swap",
    "system",
  ],
  saveOrConfirm: ["cancellation", "change", "invite", "send", "update"],
  toggleHighlightedEvent: ["hover", "multiple", "toggle"],
  toggleSelectedEvent: ["highlighted", "hover", "multiple", "toggle"],
  selectMultipleEvents: [
    "bounding",
    "box",
    "drawing",
    "grouping",
    "rectangle",
    "selection",
  ],
  deleteMeeting: ["cancel"],
  cancelMeetingWithoutEmail: ["without"],
  updateMeetingWithoutEmail: ["without", "silently"],
  createEvent: ["compose", "creation", "new"],
  meetWith: [
    "availability",
    "available",
    "booking",
    "colleagues",
    "friends",
    "meeting",
    "overlay",
    "schedule",
    "scheduling",
    "teammate",
    "view",
    "quick",
  ],
  createOneOffLink: [
    "holds",
    "marking",
    "propose",
    "selecting",
    "booking",
    "schedule",
    "scheduling",
    "selection",
    "slots",
    "suggesting",
    "suggestion",
  ],
  addDatabase: [
    "databases",
    "db",
    "add",
    "calendars",
    "check",
    "overlay",
    "view",
  ],
  showTeammateCalendar: [
    "overlay",
    "add",
    "availability",
    "available",
    "booking",
    "check",
    "colleagues",
    "friends",
    "people",
    "person",
    "schedule",
    "scheduling",
    "hide",
    "teammate",
    "view",
  ],
  joinConferencing: [
    "conference",
    "doxy.me",
    "Google Meet",
    "joining",
    "meeting",
    "Microsoft Teams",
    "upcoming",
    "Webex by Cisco",
    "whereby",
    "Zoom",
  ],
  selectNextEvent: [
    "previous",
    "event",
    "focused",
    "highlighted",
    "meeting",
    "move",
    "navigate",
    "navigation",
  ],
  selectPreviousEvent: [
    "next",
    "event",
    "focused",
    "highlighted",
    "move",
    "navigate",
    "navigation",
  ],
  editCalendar: ["coding", "change", "switch"],
  editParticipants: ["add", "guests", "invite", "person"],
  respondYes: ["accept", "attending", "going", "RSVP"],
  respondNo: ["decline", "deny", "RSVP"],
  respondMaybe: ["RSVP", "tentative"],
  emailParticipants: ["guests"],
  displayDayView: ["calendar"],
  displayCustomDays: [
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "calendar",
    "months",
    "view",
    "weeks",
    "years",
  ],
  displayWeekView: ["calendar", "months", "weeks", "years"],
  displayMonthView: ["calendar", "months", "weeks", "years"],
  toggleWeekends: [
    "Saturdays",
    "toggle",
    "unhide",
    "view",
    "visibility",
    "visible",
    "Sundays",
    "wknds",
  ],
  toggleDeclinedEvents: [
    "cancelled",
    "toggle",
    "unhide",
    "view",
    "visibility",
    "visible",
  ],
  toggleAllDaySection: [
    "all day",
    "section",
    "toggle",
    "view",
    "visibility",
    "visible",
  ],
  resetHourSize: [
    "calendar",
    "density",
    "grid",
    "height",
    "overlap",
    "reset",
    "view",
    "zoom",
  ],
  increaseHourSize: [
    "comfortable",
    "expand",
    "fewer",
    "looser",
    "calendar",
    "density",
    "grid",
    "height",
    "overlap",
    "time",
    "view",
  ],
  decreaseHourSize: [
    "compact",
    "more",
    "shrink",
    "tighter",
    "calendar",
    "density",
    "grid",
    "height",
    "overlap",
    "time",
    "view",
  ],
  goToDate: [
    "go to",
    "jump",
    "months",
    "navigate",
    "navigation",
    "weeks",
    "years",
  ],
  goToToday: [
    "back",
    "current",
    "go to",
    "home",
    "jump",
    "navigate",
    "navigation",
    "now",
    "reset",
  ],
  alignToday: [
    "adjusted",
    "back",
    "current",
    "home",
    "jump",
    "navigate",
    "navigation",
    "now",
    "reset",
  ],
  nextPeriod: ["go to", "jump", "navigate", "navigation", "show", "view"],
  previousPeriod: ["go to", "jump", "navigate", "navigation", "show", "view"],
  travelToTimeZone: ["jump", "navigate", "navigation"],
  returnToHomeTimeZone: [
    "back",
    "home",
    "jump",
    "navigate",
    "navigation",
    "reset",
  ],
  showShortcutHelp: [
    "cheat",
    "kbs",
    "keyboard",
    "sheet",
    "go to",
    "help",
    "shortcuts",
  ],
  goToSchedulingLinks: ["go to"],
  goToSettings: [
    "accounts",
    "google",
    "go to",
    "zoom",
    "integrations",
    "menu bar",
    "notifications",
    "preferences",
    "profile",
    "reminders",
    "username",
  ],
  goToFeedback: ["bugs", "go to", "help", "send", "support", "report", "share"],
};

export type CalendarShortcutSectionId =
  (typeof CALENDAR_SHORTCUT_DISPLAY_CATALOG)[number]["section"];

export type CalendarShortcutHelpSection = {
  id: CalendarShortcutSectionId;
  label: string;
  kind: "contextual" | "primary";
  rows: [string, string, string[]?, boolean?][];
  /**
 * Catalog id per row, used to look up that row's keyword array.
 */
  rowIds?: CalendarShortcutDisplayId[];
};

export type CalendarShortcutDisplayCopy = {
  sections: Partial<Record<CalendarShortcutSectionId, string>>;
  actions: Partial<Record<CalendarShortcutDisplayId, string>>;
};

type CalendarShortcutTodayAction = "go-to-today" | "align-today";

const defaultSectionLabels: Record<CalendarShortcutSectionId, string> = {
  general: "General",
  selectedMeeting: "With a selected meeting or repeat event\u200A…",
  selectedEvent: "With a selected event or hold\u200A…",
  clipboard: "With a cut\u2009/\u2009copied event or hold\u200A…",
  workflows: "Workflows",
  editing: "Editing",
  calendarView: "Calendar view",
  calendarNavigation: "Calendar navigation",
  appNavigation: "App navigation",
};

export type CalendarShortcutFeatureGates = {
  schedulingLinks: boolean;
  whatsNewAndFeedback: boolean;
};

function isShortcutOffered(
  id: CalendarShortcutDisplayId,
  gates: CalendarShortcutFeatureGates,
): boolean {
  switch (id) {
    case "createOneOffLink":
    case "goToSchedulingLinks":
      return gates.schedulingLinks;
    case "goToFeedback":
      return gates.whatsNewAndFeedback;
    case "addDatabase":
      return false;
    default:
      return true;
  }
}

export function createCalendarShortcutHelpSections(
  copy: CalendarShortcutDisplayCopy,
  todayAction: CalendarShortcutTodayAction = "go-to-today",
  gates: CalendarShortcutFeatureGates = {
    schedulingLinks: calendarLabs.schedulingLinks,
    whatsNewAndFeedback: calendarLabs.whatsNewAndFeedback,
  },
): CalendarShortcutHelpSection[] {
  const sections = new Map<
    CalendarShortcutSectionId,
    CalendarShortcutHelpSection
  >();

  for (const entry of CALENDAR_SHORTCUT_DISPLAY_CATALOG) {
    if (!isShortcutOffered(entry.id, gates)) continue;
    let section = sections.get(entry.section);
    if (!section) {
      section = {
        id: entry.section,
        label:
          copy.sections[entry.section] ?? defaultSectionLabels[entry.section],
        kind:
          entry.section === "general" ||
          entry.section === "workflows" ||
          entry.section === "editing" ||
          entry.section === "calendarView" ||
          entry.section === "calendarNavigation" ||
          entry.section === "appNavigation"
            ? "primary"
            : "contextual",
        rows: [],
        rowIds: [],
      };
      sections.set(entry.section, section);
    }
    const catalogLabel = "label" in entry ? entry.label : undefined;
    const label = copy.actions[entry.id] ?? catalogLabel;
    if (!label) throw new Error(`Missing shortcut label for ${entry.id}`);
    if ("subheading" in entry && entry.subheading) {
      section.rows.push([entry.subheading, ""]);
      section.rowIds?.push(entry.id);
    }
    const shortcut =
      entry.id === "goToToday"
        ? todayAction === "align-today"
          ? "Option+T"
          : "T"
        : entry.id === "alignToday"
          ? todayAction === "align-today"
            ? "T"
            : "Option+T"
          : entry.shortcut;
    const row: [string, string, string[]?, boolean?] = [label, shortcut];
    if ("searchTerms" in entry) row[2] = [...entry.searchTerms];
    if ("searchableKeyLabels" in entry) {
      row[3] = entry.searchableKeyLabels;
    }
    section.rows.push(row);
    section.rowIds?.push(entry.id);
  }

  return [...sections.values()];
}

const shortcutSearchMatchThreshold = 0.85;
const shortcutSearchBoundaryCharacters = new Set([
  "\\",
  "/",
  "-",
  "_",
  "+",
  ".",
  "#",
  " ",
  "\t",
  '"',
  "@",
  "[",
  "(",
  "{",
  "&",
]);

function shortcutSearchScore(value: string, query: string): number {
  const candidate = value.toLowerCase();
  const search = query.toLowerCase();
  const accumulatedSkip = 0.999;
  const cache = new Map<number, number>();

  const scoreAt = (candidateIndex: number, searchIndex: number): number => {
    if (searchIndex === search.length) {
      return candidateIndex === candidate.length ? 1 : 0.99;
    }

    const cacheKey = searchIndex * (candidate.length + 1) + candidateIndex;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;

    const char = search[searchIndex];
    if (char === undefined) return 0;
    let bestScore = 0;
    let matchIndex = candidate.indexOf(char, candidateIndex);

    while (matchIndex >= 0) {
      let score = scoreAt(matchIndex + 1, searchIndex + 1);
      if (score > 0 && matchIndex !== candidateIndex) {
        const previousCharacter = candidate[matchIndex - 1];
        const skippedText = candidate.slice(candidateIndex, matchIndex - 1);

        if (shortcutSearchBoundaryCharacters.has(previousCharacter ?? "")) {
          score *= 0.9;
          if (candidateIndex > 0) {
            const skippedBoundaries = [...skippedText].filter((character) =>
              shortcutSearchBoundaryCharacters.has(character),
            ).length;
            score *= accumulatedSkip ** skippedBoundaries;
          }
        } else if (
          [...skippedText].some((character) =>
            shortcutSearchBoundaryCharacters.has(character),
          )
        ) {
          score = 0;
        } else {
          score *= 0.3;
          if (candidateIndex > 0) {
            score *= accumulatedSkip ** (matchIndex - candidateIndex);
          }
        }
      }

      if (score > 0 && value[matchIndex] !== query[searchIndex]) {
        score *= 0.9999;
      }
      bestScore = Math.max(bestScore, score);

      const nextSearchCharacter = search[searchIndex + 1];
      if (
        score < 0.1 &&
        nextSearchCharacter !== undefined &&
        candidate[matchIndex - 1] === nextSearchCharacter &&
        candidate[matchIndex - 1] !== char
      ) {
        bestScore = Math.max(
          bestScore,
          scoreAt(matchIndex + 1, searchIndex + 2) * 0.1,
        );
      }

      matchIndex = candidate.indexOf(char, matchIndex + 1);
    }

    cache.set(cacheKey, bestScore);
    return bestScore;
  };

  return scoreAt(0, 0);
}

export function filterCalendarShortcutHelpSections(
  sections: CalendarShortcutHelpSection[],
  query: string,
): CalendarShortcutHelpSection[] {
  const normalizedQuery = query.toLowerCase();
  const normalizedKeyQuery = normalizedQuery.trim();
  return sections
    .map(({ id, label, kind, rows, rowIds }) => {
      const matched = rows.filter(
        ([rowLabel, shortcut, searchTerms, searchableKeyLabels], index) => {
          if (shortcut === "") return true;
          const originalKeywords = rowIds?.[index]
            ? (CALENDAR_SHORTCUT_ORIGINAL_KEYWORDS[rowIds[index]] ?? [])
            : [];
          const textMatches = [
            rowLabel,
            ...(searchTerms ?? []),
            ...originalKeywords,
          ].some(
            (value) =>
              shortcutSearchScore(value, normalizedQuery) >=
              shortcutSearchMatchThreshold,
          );
          const keyMatches =
            searchableKeyLabels !== false &&
            splitShortcutHint(shortcut)
              .filter(({ kind }) => kind === "key")
              .some(
                ({ value }) =>
                  value.toLowerCase().trim() === normalizedKeyQuery,
              );
          return textMatches || keyMatches;
        },
      );
      // Subheading rows describe the rows below them; keep one only when a
      // later row in its run survived the filter.
      const visible = matched.filter((row, index) => {
        if (row[1] !== "") return true;
        const next = matched[index + 1];
        return next !== undefined && next[1] !== "";
      });
      return { id, label, kind, rows: visible };
    })
    .filter(({ rows }) => rows.length > 0);
}
