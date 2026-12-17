import { defineLab, defineLabs } from "@agent-native/core/labs/registry";

import { CALENDAR_SILENT_PREP_BOT } from "./feature-flags.js";

const CALENDAR_LAB_SPECS = {
  schedulingLinks: [
    "scheduling-links",
    "scheduling links availability booking share time",
    true,
  ],
  whatsNewAndFeedback: [
    "whats-new-and-feedback",
    "whats new changelog support feedback",
    false,
  ],
} as const;

export type CalendarLabId = keyof typeof CALENDAR_LAB_SPECS;

export const CALENDAR_LAB_IDS = Object.keys(
  CALENDAR_LAB_SPECS,
) as CalendarLabId[];

function labKey(id: CalendarLabId): string {
  return `calendar-2.${CALENDAR_LAB_SPECS[id][0]}`;
}

export const CALENDAR_LAB_DEFINITIONS = Object.fromEntries(
  CALENDAR_LAB_IDS.map((id) => [
    id,
    defineLab({
      key: labKey(id),
      defaultEnabled: CALENDAR_LAB_SPECS[id][2],
      displayNameKey: `calendarStudio.settings.labs.${id}`,
      descriptionKey: `calendarStudio.settings.labs.${id}Description`,
      keywords: CALENDAR_LAB_SPECS[id][1],
    }),
  ]),
) as Record<CalendarLabId, ReturnType<typeof defineLab>>;

export const CALENDAR_SILENT_PREP_BOT_LAB = defineLab({
  key: CALENDAR_SILENT_PREP_BOT.key,
  defaultEnabled: false,
  legacyFlagKeys: [CALENDAR_SILENT_PREP_BOT.key],
  displayNameKey: "calendarStudio.settings.labs.silentPrepBot",
  descriptionKey: "calendarStudio.settings.labs.silentPrepBotDescription",
  keywords: "silent prep bot meeting brief",
});

export const CALENDAR_LABS = defineLabs([
  ...CALENDAR_LAB_IDS.map((id) => CALENDAR_LAB_DEFINITIONS[id]),
  CALENDAR_SILENT_PREP_BOT_LAB,
]);

// Synchronous reads for code that is not a hook (command adapter, shortcut
// handlers, route navigation helpers). A root-level component fills it from
let enabled: Readonly<Partial<Record<CalendarLabId, boolean>>> =
  Object.fromEntries(
    CALENDAR_LAB_IDS.map((id) => [id, CALENDAR_LAB_SPECS[id][2]]),
  );
const listeners = new Set<() => void>();

export function isCalendarLabEnabled(id: CalendarLabId): boolean {
  return enabled[id] === true;
}

export function setCalendarLabStates(
  next: Readonly<Partial<Record<CalendarLabId, boolean>>>,
): void {
  if (
    CALENDAR_LAB_IDS.every(
      (id) => (enabled[id] === true) === (next[id] === true),
    )
  ) {
    return;
  }
  enabled = { ...next };
  for (const listener of listeners) listener();
}

export function subscribeCalendarLabs(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function getCalendarLabSnapshot(id: CalendarLabId): boolean {
  return enabled[id] === true;
}

export function calendarLabIdForKey(key: string): CalendarLabId | null {
  return CALENDAR_LAB_IDS.find((id) => labKey(id) === key) ?? null;
}
