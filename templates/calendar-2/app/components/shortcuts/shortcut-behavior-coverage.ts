type RuntimeState = "runtime-tested" | "runtime-unverified";
type Disposition =
  | "visible"
  | "internal"
  | "unsupported"
  | "duplicate"
  | "ambiguous";

export type ShortcutBehaviorCandidate = {
  candidate: string;
  gesture?: string | undefined;
  disposition: Disposition;
  behavior?:
    | {
        intent: string;
        runtime: RuntimeState;
        exercise?: string | undefined;
        reason?: string | undefined;
      }
    | undefined;
  duplicateOf?: string | undefined;
  reason?: string | undefined;
};

function exercised(
  candidate: string,
  gesture: string,
  intent: string,
  exercise: string,
): ShortcutBehaviorCandidate {
  return {
    candidate,
    gesture,
    disposition: "visible",
    behavior: { intent, runtime: "runtime-tested", exercise },
  };
}

function pending(
  candidate: string,
  gesture: string,
  intent: string,
  reason: string,
): ShortcutBehaviorCandidate {
  return {
    candidate,
    gesture,
    disposition: "visible",
    behavior: { intent, runtime: "runtime-unverified", reason },
  };
}

function internal(
  candidate: string,
  reason: string,
  gesture?: string,
): ShortcutBehaviorCandidate {
  return { candidate, gesture, disposition: "internal", reason };
}

function unsupported(
  candidate: string,
  reason: string,
  gesture?: string,
): ShortcutBehaviorCandidate {
  return { candidate, gesture, disposition: "unsupported", reason };
}

function duplicate(
  candidate: string,
  gesture: string,
  duplicateOf: string,
): ShortcutBehaviorCandidate {
  return { candidate, gesture, disposition: "duplicate", duplicateOf };
}

function ambiguous(
  candidate: string,
  gesture: string,
  reason: string,
): ShortcutBehaviorCandidate {
  return { candidate, gesture, disposition: "ambiguous", reason };
}

function commandExercised(
  candidate: string,
  intent: string,
  exercise: string,
): ShortcutBehaviorCandidate {
  return {
    candidate,
    disposition: "visible",
    behavior: { intent, runtime: "runtime-tested", exercise },
  };
}

function commandPending(
  candidate: string,
  intent: string,
  reason: string,
  gesture?: string,
): ShortcutBehaviorCandidate {
  return {
    candidate,
    ...(gesture ? { gesture } : {}),
    disposition: "visible",
    behavior: { intent, runtime: "runtime-unverified", reason },
  };
}

function commandInternal(
  candidate: string,
  reason: string,
): ShortcutBehaviorCandidate {
  return { candidate, disposition: "internal", reason };
}

function commandDuplicate(
  candidate: string,
  duplicateOf: string,
): ShortcutBehaviorCandidate {
  return { candidate, disposition: "duplicate", duplicateOf };
}

const dateNavigation =
  "exercises reachable shortcut behaviors with synthetic calendar state: date navigation";
const viewModes =
  "exercises reachable shortcut behaviors with synthetic calendar state: view modes";
const customDays =
  "exercises reachable shortcut behaviors with synthetic calendar state: custom day counts";
const helpPanel =
  "exercises reachable shortcut behaviors with synthetic calendar state: shortcut help";

// Picker and menu keyboard interactions are separate from global keymap candidates.
export const bookingPickerKeyboardBehaviorRows = [
  { key: "ArrowDown", intent: "Move the active time-zone choice down" },
  { key: "ArrowUp", intent: "Move the active time-zone choice up" },
  { key: "Enter", intent: "Choose the active time-zone option" },
  {
    key: "Escape",
    intent: "Close the time-zone picker without changing zones",
  },
] as const;

export const temporaryTimeZoneMenuBehaviorRows = [
  {
    key: "Escape",
    intent: "Return home from a temporary time-zone menu",
  },
] as const;

export const commandMenuKeyboardBehaviorRows = [
  {
    key: "ArrowDown",
    intent: "Move the active command selection down",
    scenario: "move-down",
  },
  {
    key: "ArrowUp",
    intent: "Move the active command selection up",
    scenario: "move-up",
  },
  {
    key: "Enter",
    intent: "Activate the selected command",
    scenario: "activate",
  },
  {
    key: "Enter",
    intent: "Run event search from an unmatched command query",
    scenario: "activate-search-fallback",
  },
  {
    key: "Enter",
    intent: "Choose a numeric displayed-day result",
    scenario: "activate-day-count",
  },
  {
    key: "Enter",
    intent: "Open and activate a command submenu choice",
    scenario: "activate-submenu",
  },
  {
    key: "Escape",
    intent: "Return from a command submenu to its parent list",
    scenario: "back",
  },
  {
    key: "Escape",
    intent: "Close the root command menu",
    scenario: "dismiss",
  },
] as const;

export const keyboardBehaviorCandidates: ShortcutBehaviorCandidate[] = [
  exercised("date-picker key", ".", "Open date navigation", dateNavigation),
  exercised(
    "search key",
    "/",
    "Open event search",
    "opens event search from / and returns to the calendar with Escape",
  ),
  exercised(
    "platform Find chord",
    "mod+f",
    "Open event search",
    "exercises Meta+F and Control+F in the synthetic calendar browser fixture",
  ),
  exercised("week-view digit", "0", "Switch to week layout", viewModes),
  exercised("day-view digit", "1", "Switch to day layout", viewModes),
  exercised("two-day digit", "2", "Set a two-day span", customDays),
  exercised("three-day digit", "3", "Set a three-day span", customDays),
  exercised("four-day digit", "4", "Set a four-day span", customDays),
  exercised("five-day digit", "5", "Set a five-day span", customDays),
  exercised("six-day digit", "6", "Set a six-day span", customDays),
  exercised("seven-day digit", "7", "Set a seven-day span", customDays),
  exercised("eight-day digit", "8", "Set an eight-day span", customDays),
  exercised("nine-day digit", "9", "Set a nine-day span", customDays),
  exercised("help key", "?", "Open keyboard help", helpPanel),
  internal(
    "diagnostic key candidate",
    "A developer-only diagnostic does not belong to user-facing behavior.",
  ),
  exercised(
    "availability-snippet chord",
    "alt+mod+.",
    "Copy a selected availability snippet",
    "exercises the key in jsdom: app/components/scheduling/SchedulingAvailabilityDraftPane.behavior.spec.tsx scheduling copy shortcuts",
  ),
  exercised(
    "previous-item key",
    "b",
    "Select the previous event",
    "exercises the key in the hermetic daily suite: e2e/daily/70-edit.spec.ts P222",
  ),
  exercised(
    "backspace key",
    "Backspace",
    "Delete a selected event or leave teammate mode",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C01",
  ),
  duplicate("desktop delete candidate", "Backspace", "backspace key"),
  exercised(
    "new-event key",
    "c",
    "Open a new event draft",
    "exercises reachable shortcut behaviors with synthetic calendar state: event draft",
  ),
  duplicate("desktop settings candidate", "mod+,", "settings chord"),
  internal(
    "desktop app-menu candidate",
    "This is a native desktop menu item, outside the browser surface.",
  ),
  internal(
    "desktop calendar-panel accelerator (macOS)",
    "This accelerator belongs to the native desktop menu and has no browser behavior.",
    "control+command+k",
  ),
  internal(
    "desktop calendar-panel accelerator (Windows)",
    "This accelerator belongs to the native desktop menu and has no browser behavior.",
    "ctrl+alt+k",
  ),
  internal(
    "desktop meeting accelerator (macOS)",
    "This accelerator belongs to the native desktop menu and has no browser behavior.",
    "control+command+j",
  ),
  internal(
    "desktop meeting accelerator (Windows)",
    "This accelerator belongs to the native desktop menu and has no browser behavior.",
    "ctrl+alt+j",
  ),
  duplicate("desktop select-all candidate", "mod+a", "select-all chord"),
  duplicate("desktop duplicate candidate", "mod+d", "duplicate-event chord"),
  internal(
    "desktop reload candidate",
    "Reloading the host page is a platform action, not an in-app behavior.",
  ),
  internal(
    "service refresh chord",
    "This maintenance chord is not part of the in-app command surface.",
    "ctrl+r",
  ),
  exercised("day-view letter", "d", "Switch to day layout", viewModes),
  duplicate("delete-key variant", "Delete", "backspace key"),
  exercised(
    "month-down arrow",
    "ArrowDown",
    "Move the month view forward",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P133",
  ),
  exercised(
    "all-day-toggle sequence",
    "e then a",
    "Toggle the event all-day state",
    "exercises the key in the hermetic daily suite: e2e/daily/70-edit.spec.ts P240",
  ),
  exercised(
    "calendar-field sequence",
    "e then c",
    "Focus the event calendar control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C11",
  ),
  exercised(
    "end-time-field sequence",
    "e then q",
    "Focus the event end time",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C08",
  ),
  exercised(
    "participants-field sequence",
    "e then p",
    "Focus the event participants field",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C13",
  ),
  exercised(
    "time-zone-field sequence",
    "e then z",
    "Focus the event time zone control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C09",
  ),
  pending(
    "color-field sequence",
    "e then c",
    "Focus event color controls",
    "The focused fixture does not expose the event editor color control.",
  ),
  exercised(
    "date-field sequence",
    "e then d",
    "Focus the event date control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C06",
  ),
  exercised(
    "participant-email sequence",
    "e then e",
    "Start an email to event participants",
    "exercises the key in the hermetic daily suite: e2e/daily/42-keyboard-refusal.spec.ts KBD-R04",
  ),
  pending(
    "participant-overlay sequence",
    "e then f",
    "Toggle participant calendar overlays",
    "The fixture has no participant calendars to show or hide.",
  ),
  exercised(
    "reminder-field sequence",
    "e then h",
    "Open the custom reminder menu",
    "opens the reminder menu for a selected editable event",
  ),
  exercised(
    "hold-duration-field sequence",
    "e then u",
    "Focus the meeting duration field",
    "focuses the duration field of a selected hold",
  ),
  exercised(
    "conference-field sequence",
    "e then j",
    "Focus the conferencing control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C10",
  ),
  exercised(
    "links-field sequence",
    "e then k",
    "Focus the event links control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C15",
  ),
  exercised(
    "location-field sequence",
    "e then l",
    "Focus the location control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C14",
  ),
  pending(
    "maybe-response sequence",
    "e then m",
    "Respond tentatively to an event",
    "The fixture has no attendee response state.",
  ),
  pending(
    "decline-response sequence",
    "e then n",
    "Decline an event invitation",
    "The fixture has no attendee response state.",
  ),
  pending(
    "teammate-search sequence",
    "e then p",
    "Focus teammate availability search",
    "The fixture does not include teammate availability records.",
  ),
  ambiguous(
    "unresolved end-time sequence",
    "e then q",
    "The destination control is not established by the mounted editor.",
  ),
  exercised(
    "repeat-field sequence",
    "e then r",
    "Focus the repeat control",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C12",
  ),
  exercised(
    "start-time sequence",
    "e then s",
    "Focus the event start time",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C07",
  ),
  exercised(
    "title-field sequence",
    "e then t",
    "Focus the event title",
    "exercises the key in the hermetic daily suite: e2e/daily/70-edit.spec.ts P228",
  ),
  pending(
    "duration-field sequence",
    "e then u",
    "Focus the event duration",
    "The focused fixture does not assert editor field shortcuts.",
  ),
  exercised(
    "description-field sequence",
    "e then w",
    "Focus the event description",
    "exercises the key in the hermetic daily suite: e2e/daily/70-edit.spec.ts P231",
  ),
  pending(
    "accept-response sequence",
    "e then y",
    "Accept an event invitation",
    "The fixture has no attendee response state.",
  ),
  ambiguous(
    "unresolved time-zone sequence",
    "e then z",
    "The selected control is not established by the mounted editor.",
  ),
  exercised(
    "escape key",
    "Escape",
    "Dismiss the active surface",
    "dismisses event search and a selected event popover without changing event data",
  ),
  exercised(
    "home-time-zone escape",
    "Escape",
    "Return the calendar to its home time zone",
    "opens the temporary-zone context menu and returns home with Escape",
  ),
  exercised(
    "teammate-availability key",
    "f",
    "Open teammate availability",
    "exercises the key in the hermetic daily suite: e2e/daily/95-zones-teammates-scheduling.spec.ts P298",
  ),
  unsupported(
    "external-chat sequence",
    "This opens a separate collaboration surface that this app does not provide.",
    "g then ~",
  ),
  exercised(
    "schedule-pane sequence",
    "g then l",
    "Open scheduling links",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C05",
  ),
  exercised(
    "settings sequence",
    "g then s",
    "Open settings",
    "opens Calendar Settings at /settings/calendar-general with the G then S sequence",
  ),
  pending(
    "feedback sequence",
    "g then f",
    "Open the feedback surface",
    "The app fixture does not provide a feedback destination.",
  ),
  exercised("next-period key", "j", "Move to the next period", dateNavigation),
  exercised(
    "previous-period key",
    "k",
    "Move to the previous period",
    dateNavigation,
  ),
  exercised(
    "left-period arrow",
    "ArrowLeft",
    "Move to the previous period",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P109",
  ),
  exercised("month-view letter", "m", "Switch to month layout", viewModes),
  exercised(
    "settings chord",
    "mod+,",
    "Open settings",
    "exercises Meta+Comma and Control+Comma in the synthetic calendar browser fixture",
  ),
  exercised(
    "copy-availability chord",
    "mod+.",
    "Copy the selected availability link",
    "exercises the key in jsdom: app/components/scheduling/SchedulingAvailabilityDraftPane.behavior.spec.tsx scheduling copy shortcuts",
  ),
  exercised(
    "select-all chord",
    "mod+a",
    "Select all visible events",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P259",
  ),
  pending(
    "shift-click selection",
    "shift+click",
    "Add or remove the clicked event from the selection",
    "The focused fixture does not assert event selection by modified click.",
  ),
  pending(
    "modifier-click selection",
    "mod+click",
    "Add or remove the clicked event from the selection",
    "The focused fixture does not assert event selection by modified click.",
  ),
  pending(
    "drag selection",
    "shift+drag",
    "Select events touched by the drag region",
    "The focused fixture does not assert multi-event selection by drag.",
  ),
  exercised(
    "delete-chord",
    "mod+Backspace",
    "Delete the selected event",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C02",
  ),
  exercised(
    "duplicate-event chord",
    "mod+d",
    "Duplicate the selected event",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P257",
  ),
  exercised(
    "duplicate by drag",
    "alt+drag",
    "Create a copy of the selected event at the drop location",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P273",
  ),
  duplicate("alternate delete chord", "mod+Delete", "delete-chord"),
  duplicate("alternate search chord", "mod+f", "platform Find chord"),
  pending(
    "meeting-link chord",
    "mod+j",
    "Open the selected meeting link",
    "Meta+J uses the upcoming meeting when an event popover is open because the host checks selectedEvent without falling back to popoverEvent; recorded for host integration.",
  ),
  exercised(
    "command-menu chord",
    "mod+k",
    "Open the command menu",
    "opens the command menu with Meta+K and Control+K",
  ),
  exercised(
    "new-event chord",
    "mod+n",
    "Open a new event draft",
    "Meta+N and Control+N activate the registered Create event command when the command menu is closed",
  ),
  ambiguous(
    "database-event chord",
    "mod+n",
    "The same chord has a separate database-calendar context that is not mounted.",
  ),
  exercised(
    "save-event chord",
    "mod+Enter",
    "Save the open event draft",
    "Meta+Enter and Control+Enter submit the active event editor form",
  ),
  exercised(
    "confirm key",
    "Enter",
    "Save or confirm the active item",
    "presses Enter on a new event title and verifies the create action",
  ),
  exercised(
    "booking-time confirmation",
    "Enter",
    "Select the active booking time",
    "presses Enter on a focused available time and opens guest details",
  ),
  exercised(
    "booking-details submission",
    "Enter",
    "Submit a booking request from the email field",
    "presses Enter in the guest email field and verifies the synthetic booking result",
  ),
  exercised(
    "next-event key",
    "n",
    "Select the next event",
    "exercises the key in the hermetic daily suite: e2e/daily/70-edit.spec.ts P221",
  ),
  pending(
    "database-picker key",
    "o",
    "Open connected-data selection",
    "The host does not provide a connected-data picker callback, so this key has no destination.",
  ),
  exercised(
    "today modifier chord",
    "alt+t",
    "Run the alternate today navigation action",
    "asserts the selected date and range start for both today-action preferences",
  ),
  pending(
    "teammate-calendar key",
    "p",
    "Show teammate calendar choices",
    "The key searches connected calendars; discovery and overlays for unconnected people are not implemented.",
  ),
  unsupported(
    "availability-share key",
    "This action can send availability to another person and has no safe synthetic flow.",
    "Enter",
  ),
  exercised(
    "right-period arrow",
    "ArrowRight",
    "Move to the next period",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P109",
  ),
  exercised(
    "scheduling-link key",
    "s",
    "Open scheduling link setup",
    "exercises reachable shortcut behaviors with synthetic calendar state: scheduling draft",
  ),
  duplicate(
    "desktop density-decrease candidate",
    "shift+mod+,",
    "density-decrease chord",
  ),
  duplicate(
    "desktop density-increase candidate",
    "shift+mod+.",
    "density-increase chord",
  ),
  duplicate(
    "desktop density-reset candidate",
    "shift+mod+0",
    "density-reset chord",
  ),
  exercised(
    "density-decrease chord",
    "shift+mod+,",
    "Reduce calendar density",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P130 rapid zoom",
  ),
  exercised(
    "density-increase chord",
    "shift+mod+.",
    "Increase calendar density",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P130 rapid zoom",
  ),
  exercised(
    "density-reset chord",
    "shift+mod+0",
    "Restore calendar density",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P130 rapid zoom",
  ),
  exercised(
    "all-day-row chord",
    "shift+mod+a",
    "Toggle the all-day row",
    "Shift+Meta+A hides and restores the all-day row",
  ),
  exercised(
    "no-email-delete chord",
    "shift+mod+Backspace",
    "Delete an event without sending updates",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C03",
  ),
  exercised(
    "declined-events chord",
    "shift+mod+d",
    "Toggle declined events",
    "exercises reachable shortcut behaviors with synthetic calendar state: view preferences",
  ),
  duplicate(
    "alternate no-email-delete chord",
    "shift+mod+Delete",
    "no-email-delete chord",
  ),
  exercised(
    "weekend-columns chord",
    "shift+mod+e",
    "Toggle weekend columns",
    "exercises reachable shortcut behaviors with synthetic calendar state: view preferences",
  ),
  pending(
    "theme-toggle chord",
    "shift+mod+l",
    "Toggle interface appearance",
    "The mounted calendar does not dispatch this appearance chord.",
  ),
  pending(
    "no-email-save chord",
    "shift+mod+Enter",
    "Save an event without sending updates",
    "The focused fixture does not save an event or mount an attendee update state.",
  ),
  exercised(
    "previous-event chord",
    "shift+n",
    "Select the previous event",
    "exercises the key in the hermetic daily suite: e2e/daily/43-keyboard-chords.spec.ts KBD-C04",
  ),
  exercised(
    "today key",
    "t",
    "Navigate to today",
    "asserts the selected date and range start for both today-action preferences",
  ),
  exercised(
    "tab-focus key",
    "Tab",
    "Move focus to the next event editor control",
    "moves focus from the event title to the start-time field",
  ),
  exercised(
    "month-up arrow",
    "ArrowUp",
    "Move the month view backward",
    "exercises the key in the hermetic daily suite: e2e/daily/10-views-navigation.spec.ts P133",
  ),
  exercised("week-view letter", "w", "Switch to week layout", viewModes),
  pending(
    "highlight-selection key",
    "x",
    "Toggle the highlighted event",
    "The mounted calendar has no highlighted-event keyboard state.",
  ),
  exercised(
    "time-zone key",
    "z",
    "Open time-zone search",
    "plain Z opens and focuses the grid time-zone search; Shift+Z leaves it closed",
  ),
  exercised(
    "reverse-focus key",
    "shift+Tab",
    "Move focus to the previous control",
    "moves focus back from the event title to the previous control",
  ),
  exercised(
    "undo chord",
    "mod+z",
    "Undo the last calendar change",
    "mod+Z reverts the staged deletion the toast offers to undo, and does nothing when no change is staged",
  ),
  exercised(
    "cut chord",
    "mod+x",
    "Cut the selected event",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P258",
  ),
  exercised(
    "copy chord",
    "mod+c",
    "Copy the selected event",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P255",
  ),
  exercised(
    "paste chord",
    "mod+v",
    "Paste a copied event",
    "exercises the key in the hermetic daily suite: e2e/daily/80-move-delete-undo.spec.ts P256",
  ),
  exercised(
    "sidebar toggle key",
    "`",
    "Toggle calendar navigation sidebar",
    "exercises reachable shortcut behaviors with synthetic calendar state: sidebar visibility",
  ),
  ambiguous(
    "sidebar-menu chord",
    "mod+\\",
    "The destination is not resolved to one visible pane.",
  ),
  ambiguous(
    "context-panel chord",
    "\\",
    "The destination is not resolved to one visible pane.",
  ),
  ambiguous(
    "all-sidebars chord",
    "shift+mod+\\",
    "The destination is not resolved to one visible pane.",
  ),
  internal(
    "native zoom chord",
    "This changes host application zoom rather than calendar state.",
    "mod+=",
  ),
  internal(
    "native hide chord",
    "This hides the host application window and is outside the browser surface.",
    "mod+h",
  ),
  ambiguous(
    "event-color sequence",
    "e then c",
    "This sequence has both a field-focus candidate and a color-command candidate.",
  ),
];

export const commandBehaviorCandidates: ShortcutBehaviorCandidate[] = [
  commandPending(
    "open app information",
    "Open product information",
    "No information panel is mounted in the fixture.",
  ),
  commandExercised(
    "connect another calendar account",
    "Open calendar account connection choices",
    "opens the provider choices from the Add calendar account command row",
  ),
  commandPending(
    "choose an event category",
    "Open event category choices",
    "The focused fixture does not mount an event category menu.",
  ),
  commandPending(
    "set the default event category",
    "Apply the default event category",
    "The focused fixture does not mount event category state.",
  ),
  commandPending(
    "set a focus category",
    "Apply the focus event category",
    "The focused fixture does not mount event category state.",
  ),
  commandPending(
    "set an out-of-office category",
    "Apply the out-of-office category",
    "The focused fixture does not mount event category state.",
  ),
  commandPending(
    "check for app updates",
    "Check the installed app version",
    "The browser fixture has no desktop updater.",
  ),
  commandPending(
    "copy selected event",
    "Copy a selected event",
    "The mounted calendar has no event clipboard state.",
  ),
  commandExercised(
    "create event",
    "Open a new event draft",
    "creates an event from the Create event command row",
  ),
  commandExercised(
    "create one-time availability link",
    "Open one-time scheduling setup",
    "starts the requested scheduling type from its command row",
  ),
  commandExercised(
    "create recurring availability link",
    "Open recurring scheduling setup",
    "starts the requested scheduling type from its command row",
  ),
  commandPending(
    "cut selected event",
    "Cut a selected event",
    "The mounted calendar has no event clipboard state.",
  ),
  commandExercised(
    "remove all extra time zones",
    "Remove additional time-zone rows",
    "adds multiple saved zones, clears them from the command menu, and keeps the home zone",
  ),
  commandPending(
    "delete selected events",
    "Delete selected events",
    "The fixture does not provide a selected synthetic event for a safe delete assertion.",
  ),
  commandPending(
    "delete selected scheduling link",
    "Delete the selected scheduling link",
    "No scheduling link is selected and deletion is not safely reachable in this fixture.",
  ),
  commandExercised(
    "switch to day layout",
    "Show a one-day calendar",
    "switches calendar layouts from their command rows",
  ),
  commandExercised(
    "switch to month layout",
    "Show a month calendar",
    "switches calendar layouts from their command rows",
  ),
  commandExercised(
    "switch to week layout",
    "Show a week calendar",
    "switches calendar layouts from their command rows",
  ),
  commandPending(
    "open desktop download page",
    "Open the desktop app destination",
    "The browser fixture does not exercise external downloads.",
  ),
  commandPending(
    "open mobile download page",
    "Open the mobile app destination",
    "The browser fixture does not exercise external downloads.",
  ),
  commandPending(
    "duplicate selected event",
    "Duplicate a selected event",
    "The mounted calendar has no duplicate-event action for a selected synthetic item.",
  ),
  commandPending(
    "change event color",
    "Choose a color for the selected event",
    "The focused fixture does not mount event color controls.",
  ),
  commandPending(
    "email event participants",
    "Compose a message to event participants",
    "No safe participant list or email destination is mounted.",
  ),
  commandPending(
    "export selected event",
    "Export a selected event",
    "The focused fixture does not provide a selected event or export destination.",
  ),
  commandExercised(
    "open date navigation",
    "Choose a date",
    "runs date navigation commands from their command rows",
  ),
  commandPending(
    "move to the next series item",
    "Navigate to the next recurring event",
    "The synthetic calendar has no recurring event series.",
  ),
  commandExercised(
    "advance one week",
    "Move the visible range forward one week",
    "runs the next-period command in week and month layouts",
  ),
  commandPending(
    "move to the previous series item",
    "Navigate to the previous recurring event",
    "The synthetic calendar has no recurring event series.",
  ),
  commandExercised(
    "go back one week",
    "Move the visible range back one week",
    "runs the previous-period command in week and month layouts",
  ),
  commandPending(
    "go to selected event",
    "Bring the current selection into view",
    "The focused fixture has no selected event state.",
  ),
  commandExercised(
    "go to today",
    "Move the visible range to today",
    "runs date navigation commands from their command rows",
  ),
  commandPending(
    "hide weekday prefixes",
    "Hide weekday labels",
    "The focused fixture does not expose weekday-prefix state.",
  ),
  commandPending(
    "hide selected days",
    "Hide selected calendar days",
    "The focused fixture does not expose hidden-day state.",
  ),
  commandPending(
    "hide teammate calendars",
    "Hide teammate calendars",
    "No teammate calendar records are supplied by the synthetic fixture.",
    "Escape",
  ),
  commandExercised(
    "remove one extra time zone",
    "Remove a time-zone row",
    "removes one saved secondary zone from the Cmd+K menu",
  ),
  commandExercised(
    "open selected meeting link",
    "Open the selected event meeting link",
    "opens the selected meeting from its command row",
  ),
  commandExercised(
    "align today to the start",
    "Place today at the beginning of the visible range",
    "runs the align-today navigation command and verifies the visible range",
  ),
  commandPending(
    "sign out",
    "End the current session",
    "Signing out is not a safe action in this synthetic browser fixture.",
  ),
  commandExercised(
    "make a time zone primary",
    "Set the selected time zone as primary",
    "promotes a secondary zone and demotes the existing primary through Cmd+K",
  ),
  commandExercised(
    "manage calendar accounts",
    "Open account management",
    "opens account settings from the account command",
  ),
  commandPending(
    "open teammate availability",
    "Choose a teammate for availability",
    "No teammate availability records are supplied by the synthetic fixture.",
  ),
  commandPending(
    "open event origin",
    "Open the source item for an event",
    "The synthetic event has no external origin.",
  ),
  commandPending(
    "paste copied event",
    "Paste a copied event",
    "The mounted calendar has no event clipboard state.",
  ),
  commandPending(
    "propose a new event time",
    "Start a new time proposal",
    "The fixture has no invitation response state or safe recipient list.",
  ),
  commandPending(
    "open referral",
    "Start the referral flow",
    "The browser fixture does not provide a referral destination.",
  ),
  commandPending(
    "open referral from help",
    "Start referral from help",
    "The browser fixture does not provide a referral destination.",
  ),
  commandPending(
    "open referral from invitation",
    "Start referral from an invitation",
    "The fixture has no invitation entry point.",
  ),
  commandPending(
    "reset calendar density",
    "Restore the default calendar density",
    "The host command path has no density action or observable state; this stays pending host integration.",
  ),
  commandExercised(
    "open event search",
    "Open and focus event search",
    "opens event search from its command row",
  ),
  commandExercised(
    "search for matching items",
    "Run a search using the typed query",
    "runs the command menu's dynamic search row and verifies the focused search query",
  ),
  commandPending(
    "select all visible items",
    "Select all visible events",
    "The mounted calendar has no bulk-selection handler.",
  ),
  commandPending(
    "choose a connected data view",
    "Open connected data-view selection",
    "The host does not provide a connected-data picker callback, so the action has no destination.",
  ),
  commandPending(
    "choose a connected workspace",
    "Open workspace selection",
    "No connected workspace records are supplied by the synthetic fixture.",
  ),
  commandPending(
    "send product feedback",
    "Open the feedback flow",
    "The host has no feedback destination for the G then F sequence.",
  ),
  commandExercised(
    "choose displayed day count",
    "Set the visible number of days",
    "matches numeric Cmd+K queries 1–31 to the selected visible day count",
  ),
  commandExercised(
    "choose interface appearance",
    "Open appearance choices",
    "opens the theme submenu and selects each available appearance",
  ),
  commandExercised(
    "switch to dark appearance",
    "Use dark appearance",
    "selects Dark from the Cmd+K theme submenu",
  ),
  commandExercised(
    "switch to light appearance",
    "Use light appearance",
    "selects Light from the Cmd+K theme submenu",
  ),
  commandExercised(
    "follow system appearance",
    "Follow the operating-system appearance",
    "selects System from the Cmd+K theme submenu",
  ),
  commandExercised(
    "choose the week start day",
    "Set the first weekday",
    "saves the selected weekday from the command submenu",
  ),
  commandExercised(
    "open calendar settings",
    "Open calendar view settings",
    "opens Calendar Settings from the shared CommandMenu Settings row",
  ),
  commandExercised(
    "add a time-zone row",
    "Add an additional time zone",
    "opens the additional-zone picker, saves the selection as secondary, and leaves temporary travel state empty",
  ),
  commandExercised(
    "open keyboard help from commands",
    "Open keyboard help",
    "opens keyboard help from its command row",
  ),
  commandPending(
    "open menu-bar calendar",
    "Open the compact host calendar",
    "The browser fixture does not provide a native menu-bar surface.",
    "alt+shift+m",
  ),
  commandPending(
    "show a connected data source",
    "Show a connected data source",
    "The host does not provide a connected-data picker callback, so the command is omitted.",
  ),
  commandPending(
    "show a teammate calendar",
    "Choose and show a teammate calendar",
    "The command searches connected calendars; discovery and overlays for unconnected people are not implemented.",
  ),
  commandExercised(
    "start the week from a prefix",
    "Choose the week start from the current prefix",
    "opens week-start choices from a Cmd+K search prefix",
  ),
  commandExercised(
    "toggle the all-day row",
    "Show or hide the all-day row",
    "toggles all-day visibility from its command row",
  ),
  commandPending(
    "toggle calendar-name prefixes",
    "Show or hide calendar names on events",
    "The focused fixture does not expose event-prefix state.",
  ),
  commandExercised(
    "toggle calendar navigation",
    "Open or close calendar navigation",
    "toggles the calendar navigation rail from its Cmd+K command row",
  ),
  commandExercised(
    "toggle declined events",
    "Show or hide declined events",
    "toggles declined-event visibility from Cmd+K and checks the event row",
  ),
  commandExercised(
    "toggle week numbers",
    "Show or hide week numbers",
    "toggles the week-number rail from its Cmd+K command row",
  ),
  commandExercised(
    "toggle weekend columns",
    "Show or hide weekend columns",
    "toggles weekend columns from Cmd+K and checks the visible day headers",
  ),
  commandExercised(
    "travel to another time zone",
    "Temporarily display another time zone",
    "opens the travel picker, selects a temporary zone, and returns home with Escape",
  ),
  commandExercised(
    "return to home time zone",
    "Restore the home time zone",
    "selects a temporary zone and returns to the saved home zone from Cmd+K without changing saved settings",
  ),
  commandPending(
    "show weekday prefixes",
    "Show weekday labels",
    "The focused fixture does not expose weekday-prefix state.",
  ),
  commandPending(
    "restore hidden days",
    "Show previously hidden days",
    "The focused fixture does not expose hidden-day state.",
  ),
  commandPending(
    "increase calendar density",
    "Make the calendar rows denser",
    "The host command path has no density action or observable state; this stays pending host integration.",
  ),
  commandPending(
    "decrease calendar density",
    "Make the calendar rows less dense",
    "The host command path has no density action or observable state; this stays pending host integration.",
  ),
  commandDuplicate("add database action alias", "choose a connected data view"),
  commandInternal(
    "diagnostic command candidate 1",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 2",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 3",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 4",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 5",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 6",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 7",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 8",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 9",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 10",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 11",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 12",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 13",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 14",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 15",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 16",
    "A developer/test action is excluded from the product command surface.",
  ),
  commandInternal(
    "diagnostic command candidate 17",
    "A developer/test action is excluded from the product command surface.",
  ),
];

export {
  commandMetadataCandidateRows,
  keyboardCandidateCoverageRows,
} from "./shortcut-candidate-coverage";
