import { z } from "zod";

export const CALENDAR_VIEW_SETTINGS_KEY = "calendar-2-view-settings";
export const MAX_CALENDAR_DISPLAY_TIME_ZONES = 4;
export const MAX_CALENDAR_WORLD_CLOCK_ZONES = 12;
export const CALENDAR_WELCOME_CHECKLIST_IDS = [
  "commandMenu",
  "connectCalendar",
  "connectWorkspace",
  "scheduling",
  "eventNotifications",
  "addTimezone",
] as const;
export type CalendarWelcomeChecklistId =
  (typeof CALENDAR_WELCOME_CHECKLIST_IDS)[number];
export const CALENDAR_WELCOME_CHECKLIST_VISIBLE_IDS = [
  "commandMenu",
  "connectCalendar",
] as const satisfies readonly CalendarWelcomeChecklistId[];
export function isWelcomeChecklistOutstanding(
  completed: readonly CalendarWelcomeChecklistId[],
): boolean {
  return !CALENDAR_WELCOME_CHECKLIST_VISIBLE_IDS.every((id) =>
    completed.includes(id),
  );
}

export type CalendarWeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type CalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const CALENDAR_WEEKDAYS: readonly CalendarWeekday[] = [
  0, 1, 2, 3, 4, 5, 6,
];
/** At least one weekday must stay visible, so at most six may be hidden. */
export const MAX_CALENDAR_HIDDEN_WEEKDAYS = 6;
export type CalendarTodayAction = "go-to-today" | "align-today";
export type CalendarMeetingThreshold = 30 | 60 | 240 | 480 | 720 | "always";
export type CalendarTimeFormat = "system" | "12-hour" | "24-hour";
export type CalendarInterfaceTheme = "system" | "light" | "dark";
export type CalendarHourCycle = "h12" | "h23" | "h24";
export type CalendarMapProvider = "google-maps" | "apple-maps";
export type CalendarDisplayTimeZone = {
  id: string;
  role: "primary" | "secondary";
  label?: string | undefined;
};
export type CalendarRecentPlace = {
  name: string;
  formattedAddress?: string;
};
export const MAX_RECENT_PLACES = 20;

const calendarWeekdaySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);
const calendarWorkingPeriodSchema = z
  .object({
    weekday: calendarWeekdaySchema,
    start: z.number().int().min(0).max(1438),
    end: z.number().int().min(1).max(1439),
  })
  .strict();

export const calendarWorkingHoursSchema = z
  .object({
    enabled: z.boolean(),
    periods: z.array(calendarWorkingPeriodSchema).max(28),
  })
  .strict()
  .refine(
    ({ enabled, periods }) => {
      if (enabled && !periods.length) return false;
      return CALENDAR_WEEKDAYS.every((weekday) => {
        const daily = periods
          .filter((period) => period.weekday === weekday)
          .sort((a, b) => a.start - b.start);
        return (
          daily.length <= 4 &&
          daily.every(
            (period, index) =>
              period.start < period.end &&
              (daily[index - 1]?.end ?? 0) <= period.start,
          )
        );
      });
    },
    {
      message:
        "Working hours require up to four non-overlapping periods per day.",
    },
  );

export type CalendarWorkingHours = z.infer<typeof calendarWorkingHoursSchema>;
const calendarWeekStartsOnSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);
const calendarMeetingThresholdSchema = z.union([
  z.literal(30),
  z.literal(60),
  z.literal(240),
  z.literal(480),
  z.literal(720),
  z.literal("always"),
]);
const calendarDisplayTimeZoneSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((timeZone) => isValidTimeZone(timeZone)),
    role: z.enum(["primary", "secondary"]),
    label: z.string().trim().min(1).max(80).optional(),
  })
  .strict();
const calendarDisplayTimeZonesSchema = z
  .array(calendarDisplayTimeZoneSchema)
  .max(MAX_CALENDAR_DISPLAY_TIME_ZONES)
  .refine(
    (timeZones) =>
      new Set(timeZones.map(({ id }) => id)).size === timeZones.length,
    { message: "Calendar time zones must have unique IDs." },
  )
  .refine(
    (timeZones) =>
      timeZones.length === 0 ||
      timeZones.filter(({ role }) => role === "primary").length === 1,
    { message: "Calendar time zones must have one primary zone." },
  );
const calendarWorldClockZonesSchema = z
  .array(calendarDisplayTimeZoneSchema.shape.id)
  .max(MAX_CALENDAR_WORLD_CLOCK_ZONES)
  .refine((zones) => new Set(zones).size === zones.length, {
    message: "World clock time zones must have unique IDs.",
  });
const calendarOrderByAccountSchema = z
  .record(
    z.string().trim().min(1).max(200),
    z
      .array(z.string().trim().min(1).max(1000))
      .max(1000)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Calendar order IDs must be unique.",
      }),
  )
  .refine((orders) => Object.keys(orders).length <= 100, {
    message: "Too many calendar account orders.",
  });
const calendarRecentPlaceSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    formattedAddress: z.string().trim().min(1).max(400).optional(),
  })
  .strict();
const calendarRecentPlacesSchema = z
  .array(calendarRecentPlaceSchema)
  .max(MAX_RECENT_PLACES);
const storedCalendarDisplayTimeZonesSchema = z
  .array(calendarDisplayTimeZoneSchema)
  .max(32)
  .refine(
    (timeZones) =>
      new Set(timeZones.map(({ id }) => id)).size === timeZones.length,
    { message: "Calendar time zones must have unique IDs." },
  )
  .refine(
    (timeZones) =>
      timeZones.length === 0 ||
      timeZones.filter(({ role }) => role === "primary").length === 1,
    { message: "Calendar time zones must have one primary zone." },
  );

export const DEFAULT_CALENDAR_VIEW_SETTINGS: CalendarViewSettings = {
  dismissedWelcomeChecklist: false,
  dismissedInviteCard: false,
  completedWelcomeChecklistIds: [],
  shownWelcomeDialog: false,
  dismissedWelcomeDialog: false,
  collapseAllDaySection: false,
  densityZoomLevel: 0,
  interfaceTheme: "system",
  sidebarVisible: true,
  contextPanelVisible: true,
  collapsedCalendarAccountIds: [],
  calendarOrderByAccount: {},
  defaultCalendarId: null,
  calendarAccountNames: {},
  eventInviteNotificationsEnabled: true,
  showWeekends: true,
  showDeclinedEvents: true,
  showAvailabilities: true,
  showWeekNumbers: false,
  weekStartsOn: 0,
  daysPerPeriod: 7,
  gridView: "default",
  timeFormat: "system",
  mapProvider: "google-maps",
  todayAction: "go-to-today",
  upcomingMeetingThresholdMinutes: 240,
  confirmSystemTimeZoneChange: true,
  lastObservedSystemTimeZoneId: null,
  displayTimeZones: [],
  showWorldClock: false,
  worldClockTimeZones: [],
  recentPlaces: [],
};

export type CalendarViewSettings = {
  workingHours?: CalendarWorkingHours;
  dismissedWelcomeChecklist: boolean;
  dismissedInviteCard: boolean;
  completedWelcomeChecklistIds: CalendarWelcomeChecklistId[];
  shownWelcomeDialog: boolean;
  dismissedWelcomeDialog: boolean;
  collapseAllDaySection: boolean;
  densityZoomLevel: number;
  interfaceTheme: CalendarInterfaceTheme;
  sidebarVisible: boolean;
  /**
 * The right-hand context panel's own preference: hiding it survives a reload.
 */
  contextPanelVisible: boolean;
  collapsedCalendarAccountIds: string[];
  calendarOrderByAccount: Record<string, string[]>;
  defaultCalendarId: string | null;
  primaryAccountId?: string | null;
  calendarAccountNames: Record<string, string>;
  eventInviteNotificationsEnabled?: boolean;
  schedulingConflictPreferences?: Record<string, string[]>;
  showWeekends: boolean;
  /** Hidden weekdays are only stored once a person hides one. */
  hiddenWeekdays?: CalendarWeekday[];
  showDeclinedEvents: boolean;
  showAvailabilities: boolean;
  showWeekNumbers: boolean;
  weekStartsOn: CalendarWeekStartsOn;
  /**
 * Absent or true keeps the week start following the locale; false means the
 * stored `weekStartsOn` is an explicit choice.
 */
  weekStartsOnSystem?: boolean;
  daysPerPeriod: number;
  gridView: "default" | "month";
  timeFormat: CalendarTimeFormat;
  mapProvider: CalendarMapProvider;
  todayAction: CalendarTodayAction;
  upcomingMeetingThresholdMinutes: CalendarMeetingThreshold;
  confirmSystemTimeZoneChange: boolean;
  lastObservedSystemTimeZoneId: string | null;
  displayTimeZones: CalendarDisplayTimeZone[];
  showWorldClock: boolean;
  worldClockTimeZones: string[];
  recentPlaces?: CalendarRecentPlace[];
};

export function calendarWeekendSettingsPatch(
  settings: Pick<
    CalendarViewSettings,
    "showWeekends" | "daysPerPeriod" | "hiddenWeekdays"
  >,
  showWeekends: boolean,
): Partial<CalendarViewSettings> {
  const daysPerPeriod =
    settings.showWeekends && !showWeekends && settings.daysPerPeriod === 7
      ? 5
      : !settings.showWeekends && showWeekends && settings.daysPerPeriod === 5
        ? 7
        : undefined;
  // When no weekday is hidden individually, `showWeekends` alone already
  // decides the weekend columns, so the hidden list is left untouched. It is
  // only rewritten to keep a day the person hid one-by-one in step with the
  // weekend toggle.
  const current = settings.hiddenWeekdays ?? [];
  const hidden = new Set<CalendarWeekday>(current);
  if (showWeekends) {
    hidden.delete(0);
    hidden.delete(6);
  } else {
    // Hiding weekends is a bulk action over two days. Stop before the last
    // visible weekday disappears so the view can never render zero days.
    for (const weekendDay of [0, 6] as const) {
      if (hidden.size >= MAX_CALENDAR_HIDDEN_WEEKDAYS) break;
      hidden.add(weekendDay);
    }
  }
  return {
    showWeekends,
    ...(current.length === 0
      ? {}
      : { hiddenWeekdays: sortCalendarWeekdays(hidden) }),
    ...(daysPerPeriod === undefined ? {} : { daysPerPeriod }),
  };
}

/**
 * The weekdays a view should not display. The stored `showWeekends` flag is
 * folded in so older saved settings keep hiding weekends after `hiddenWeekdays`
 * is introduced.
 */
export function calendarHiddenWeekdays(
  settings: Pick<CalendarViewSettings, "showWeekends" | "hiddenWeekdays">,
): CalendarWeekday[] {
  const hidden = new Set<CalendarWeekday>(settings.hiddenWeekdays ?? []);
  if (!settings.showWeekends) {
    // The legacy weekend flag can combine with an explicit list to cover all
    // seven days; fold it in without ever hiding the last visible weekday.
    for (const weekendDay of [0, 6] as const) {
      if (hidden.size >= MAX_CALENDAR_HIDDEN_WEEKDAYS) break;
      hidden.add(weekendDay);
    }
  }
  return sortCalendarWeekdays(hidden).slice(0, MAX_CALENDAR_HIDDEN_WEEKDAYS);
}

/**
 * Whether the bulk "hide weekends" command can run. False when both weekend
 * days are already hidden or when hiding them would leave no visible weekday,
 * so the command is omitted instead of driving the view to zero days.
 */
export function calendarCanHideWeekends(
  settings: Pick<CalendarViewSettings, "showWeekends" | "hiddenWeekdays">,
): boolean {
  const hidden = new Set<CalendarWeekday>(calendarHiddenWeekdays(settings));
  if (hidden.has(0) && hidden.has(6)) return false;
  for (const weekendDay of [0, 6] as const) {
    if (hidden.has(weekendDay)) continue;
    if (hidden.size >= MAX_CALENDAR_HIDDEN_WEEKDAYS) return false;
    hidden.add(weekendDay);
  }
  return true;
}

/**
 * Hide or unhide one weekday. At least one weekday stays visible. `showWeekends`
 * is kept in step with the resulting set so the settings toggle still reads the
 * truth.
 */
export function calendarHiddenWeekdayPatch(
  settings: Pick<CalendarViewSettings, "showWeekends" | "hiddenWeekdays">,
  weekday: CalendarWeekday,
  hidden: boolean,
): Partial<CalendarViewSettings> {
  const days = new Set<CalendarWeekday>(calendarHiddenWeekdays(settings));
  if (hidden) {
    if (days.size >= MAX_CALENDAR_HIDDEN_WEEKDAYS) return {};
    days.add(weekday);
  } else {
    days.delete(weekday);
  }
  return {
    hiddenWeekdays: sortCalendarWeekdays(days),
    showWeekends: !(days.has(0) && days.has(6)),
  };
}

export function sortCalendarWeekdays(
  weekdays: Iterable<CalendarWeekday>,
): CalendarWeekday[] {
  return [...new Set(weekdays)].sort((left, right) => left - right);
}

const calendarViewSettingsFieldsSchema = z
  .object({
    workingHours: calendarWorkingHoursSchema.optional(),
    dismissedWelcomeChecklist: z.boolean().optional(),
    dismissedInviteCard: z.boolean().optional(),
    shownWelcomeDialog: z.boolean().optional(),
    dismissedWelcomeDialog: z.boolean().optional(),
    completedWelcomeChecklistIds: z
      .array(z.enum(CALENDAR_WELCOME_CHECKLIST_IDS))
      .max(CALENDAR_WELCOME_CHECKLIST_IDS.length)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Checklist IDs must be unique.",
      })
      .optional(),
    welcomeChecklistChange: z
      .object({
        id: z.enum(CALENDAR_WELCOME_CHECKLIST_IDS),
        completed: z.boolean(),
      })
      .strict()
      .optional(),
    collapseAllDaySection: z.boolean().optional(),
    densityZoomLevel: z.number().int().min(-100).max(100).optional(),
    interfaceTheme: z.enum(["system", "light", "dark"]).optional(),
    sidebarVisible: z.boolean().optional(),
    contextPanelVisible: z.boolean().optional(),
    collapsedCalendarAccountIds: z
      .array(z.string().trim().min(1).max(200))
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Calendar account IDs must be unique.",
      })
      .optional(),
    calendarOrderByAccount: calendarOrderByAccountSchema.optional(),
    defaultCalendarId: z.string().trim().min(1).max(1000).nullable().optional(),
    primaryAccountId: z.string().trim().min(1).max(200).nullable().optional(),
    calendarAccountNames: z
      .record(
        z.string().trim().min(1).max(200),
        z.string().trim().min(1).max(100),
      )
      .refine((names) => Object.keys(names).length <= 100, {
        message: "Too many renamed calendar accounts.",
      })
      .optional(),
    eventInviteNotificationsEnabled: z.boolean().optional(),
    schedulingConflictPreferences: z
      .record(
        z.string().trim().min(1),
        z
          .array(z.string().trim().min(1))
          .refine((ids) => new Set(ids).size === ids.length, {
            message: "Conflict calendars must be unique.",
          }),
      )
      .optional(),
    showWeekends: z.boolean().optional(),
    hiddenWeekdays: z
      .array(calendarWeekdaySchema)
      .max(MAX_CALENDAR_HIDDEN_WEEKDAYS)
      .refine((days) => new Set(days).size === days.length, {
        message: "Hidden weekdays must be unique.",
      })
      .optional(),
    showDeclinedEvents: z.boolean().optional(),
    showAvailabilities: z.boolean().optional(),
    showWeekNumbers: z.boolean().optional(),
    weekStartsOn: calendarWeekStartsOnSchema.optional(),
    weekStartsOnSystem: z.boolean().optional(),
    daysPerPeriod: z.number().int().min(1).max(31).optional(),
    gridView: z.enum(["default", "month"]).optional(),
    timeFormat: z.enum(["system", "12-hour", "24-hour"]).optional(),
    mapProvider: z.enum(["google-maps", "apple-maps"]).optional(),
    todayAction: z.enum(["go-to-today", "align-today"]).optional(),
    upcomingMeetingThresholdMinutes: calendarMeetingThresholdSchema.optional(),
    confirmSystemTimeZoneChange: z.boolean().optional(),
    lastObservedSystemTimeZoneId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((timeZone) => isValidTimeZone(timeZone))
      .nullable()
      .optional(),
    displayTimeZones: calendarDisplayTimeZonesSchema.optional(),
    showWorldClock: z.boolean().optional(),
    worldClockTimeZones: calendarWorldClockZonesSchema.optional(),
    recentPlaces: calendarRecentPlacesSchema.optional(),
  })
  .strict();

export const calendarViewSettingsPatchSchema =
  calendarViewSettingsFieldsSchema.refine(
    (value) => Object.keys(value).length > 0,
    { message: "Provide at least one calendar view setting." },
  );

const STORED_CALENDAR_VIEW_SETTING_KEYS = new Set(
  Object.keys(calendarViewSettingsFieldsSchema.shape),
);

/**
 * A stored record can carry a key a later build retired (or one a capture
 * wrote). Unknown top-level keys are dropped, never rejected, so one retired
 * field cannot make every later read of the account fail; every known field is
 * still validated strictly, and write patches stay strict.
 */
function sanitizeStoredCalendarViewSettings(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return value;
  return sanitizeStoredChecklistIds(
    Object.fromEntries(
      Object.entries(value).filter(([key]) =>
        STORED_CALENDAR_VIEW_SETTING_KEYS.has(key),
      ),
    ),
  );
}

function sanitizeStoredChecklistIds(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return value;
  const { welcomeChecklistChange: _change, ...rest } = value as Record<
    string,
    unknown
  >;
  if (!("completedWelcomeChecklistIds" in rest)) return rest;
  const ids = rest.completedWelcomeChecklistIds;
  const known = new Set<unknown>(CALENDAR_WELCOME_CHECKLIST_IDS);
  return {
    ...rest,
    completedWelcomeChecklistIds: Array.isArray(ids)
      ? [...new Set(ids.filter((id: unknown) => known.has(id)))]
      : [],
  };
}

export function parseCalendarViewSettings(
  value: unknown,
): CalendarViewSettings {
  if (value == null) return { ...DEFAULT_CALENDAR_VIEW_SETTINGS };
  let candidate: unknown = value;
  if (
    typeof value === "object" &&
    !Array.isArray(value) &&
    value !== null &&
    "displayTimeZones" in value &&
    Array.isArray(value.displayTimeZones)
  ) {
    const storedZones = storedCalendarDisplayTimeZonesSchema.safeParse(
      value.displayTimeZones,
    );
    if (
      storedZones.success &&
      storedZones.data.length > MAX_CALENDAR_DISPLAY_TIME_ZONES
    ) {
      const orderedZones = orderCalendarDisplayTimeZones(storedZones.data);
      const primary = orderedZones.find(({ role }) => role === "primary");
      if (primary) {
        candidate = {
          ...value,
          displayTimeZones: [
            ...orderedZones
              .filter(({ role }) => role === "secondary")
              .slice(0, MAX_CALENDAR_DISPLAY_TIME_ZONES - 1),
            primary,
          ],
        };
      }
    }
  }
  candidate = sanitizeStoredCalendarViewSettings(candidate);
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    !Array.isArray(candidate) &&
    Object.keys(candidate).length === 0
  )
    return { ...DEFAULT_CALENDAR_VIEW_SETTINGS };
  const parsed = calendarViewSettingsPatchSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error("Saved calendar view settings are invalid.");
  }
  const settings = Object.assign(
    { ...DEFAULT_CALENDAR_VIEW_SETTINGS },
    Object.fromEntries(
      Object.entries(parsed.data).filter(
        ([, setting]) => setting !== undefined,
      ),
    ),
  );
  return {
    ...settings,
    displayTimeZones: orderCalendarDisplayTimeZones(settings.displayTimeZones),
  };
}

export function orderCalendarDisplayTimeZones(
  timeZones: CalendarDisplayTimeZone[],
): CalendarDisplayTimeZone[] {
  const primary = timeZones.find(({ role }) => role === "primary");
  if (!primary) return timeZones;
  return [...timeZones.filter(({ role }) => role === "secondary"), primary];
}

const cachedSystemHourCycle = new Map<string, CalendarHourCycle>();
const cachedSystemWeekStartsOn = new Map<string, CalendarWeekStartsOn>();
const cachedTimeZoneValidity = new Map<string, boolean>();
const MAX_SHARED_INTL_CACHE = 256;

/**
 * The first day of the week for a locale, 0=Sunday. Reads the locale's week
 * info and maps Sunday (7) or an unknown locale back to 0.
 */
export function calendarSystemWeekStartsOn(
  locale?: string,
): CalendarWeekStartsOn {
  const cacheKey = locale ?? "";
  const cached = cachedSystemWeekStartsOn.get(cacheKey);
  if (cached !== undefined) return cached;
  let firstDay: number | undefined;
  try {
    const resolved = new Intl.Locale(
      locale || new Intl.DateTimeFormat().resolvedOptions().locale,
    );
    const withGetter = resolved as unknown as {
      getWeekInfo?: () => { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    const info =
      typeof withGetter.getWeekInfo === "function"
        ? withGetter.getWeekInfo()
        : withGetter.weekInfo;
    firstDay = info?.firstDay;
  } catch {
    firstDay = undefined;
  }
  const value: CalendarWeekStartsOn =
    firstDay === 1 ||
    firstDay === 2 ||
    firstDay === 3 ||
    firstDay === 4 ||
    firstDay === 5 ||
    firstDay === 6
      ? firstDay
      : 0;
  if (cachedSystemWeekStartsOn.size >= MAX_SHARED_INTL_CACHE) {
    cachedSystemWeekStartsOn.clear();
  }
  cachedSystemWeekStartsOn.set(cacheKey, value);
  return value;
}

/**
 * A stored explicit choice wins; the default follows the locale so a
 * Monday-first environment shows Monday.
 */
export function resolveCalendarWeekStartsOn(
  settings: Pick<CalendarViewSettings, "weekStartsOn" | "weekStartsOnSystem">,
  locale?: string,
): CalendarWeekStartsOn {
  return settings.weekStartsOnSystem === false
    ? settings.weekStartsOn
    : calendarSystemWeekStartsOn(locale);
}

/**
 * Choosing a week start is an explicit preference. Every write path must carry
 * the flag, or the value keeps following the locale and reverts to the system
 * default on the next load.
 */
export function explicitCalendarWeekStartPatch<
  T extends {
    weekStartsOn?: CalendarWeekStartsOn | undefined;
    weekStartsOnSystem?: boolean | undefined;
  },
>(patch: T): T {
  return patch.weekStartsOn !== undefined &&
    patch.weekStartsOnSystem === undefined
    ? { ...patch, weekStartsOnSystem: false }
    : patch;
}

export function calendarTimeFormatHourCycle(
  timeFormat: CalendarTimeFormat,
  locale?: string,
): CalendarHourCycle {
  if (timeFormat === "12-hour") return "h12";
  if (timeFormat === "24-hour") return "h23";
  // "system" follows the browser's preferred locale, not a hardcoded 12h.
  const cacheKey = locale ?? "";
  const cached = cachedSystemHourCycle.get(cacheKey);
  if (cached) return cached;
  const cycle: CalendarHourCycle =
    new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions()
      .hour12 === false
      ? "h23"
      : "h12";
  if (cachedSystemHourCycle.size >= MAX_SHARED_INTL_CACHE) {
    cachedSystemHourCycle.clear();
  }
  cachedSystemHourCycle.set(cacheKey, cycle);
  return cycle;
}

export function calendarUses24HourTime(
  timeFormat: CalendarTimeFormat,
  locale?: string,
): boolean {
  const cycle = calendarTimeFormatHourCycle(timeFormat, locale);
  return cycle === "h23" || cycle === "h24";
}

function isValidTimeZone(timeZone: string): boolean {
  const cached = cachedTimeZoneValidity.get(timeZone);
  if (cached !== undefined) return cached;
  let valid = false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    valid = true;
  } catch {
    valid = false;
  }
  if (cachedTimeZoneValidity.size >= MAX_SHARED_INTL_CACHE) {
    cachedTimeZoneValidity.clear();
  }
  cachedTimeZoneValidity.set(timeZone, valid);
  return valid;
}
