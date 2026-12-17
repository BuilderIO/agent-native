import type { ExperienceMod } from "@agent-native/toolkit/app/house/experience-mods";

import {
  CALENDAR_CONFLICT_PREVIEW,
  CALENDAR_FOCUS_BLOCKS,
  CALENDAR_PRE_MEETING_BRIEFS,
  CALENDAR_SILENT_PREP_BOT,
  CONTACTS_UNAVAILABLE_NOTICE,
} from "./feature-flags.js";

export const experienceMods: readonly ExperienceMod[] = [
  { flag: { key: "calendar-2.agent-card" }, onByDefault: true },
  { flag: { key: "calendar-2.remove-custom-time-zone" }, onByDefault: true },
  { flag: CALENDAR_CONFLICT_PREVIEW, onByDefault: false },
  { flag: CALENDAR_FOCUS_BLOCKS, onByDefault: false },
  { flag: CALENDAR_PRE_MEETING_BRIEFS, onByDefault: false },
  { flag: CALENDAR_SILENT_PREP_BOT, onByDefault: false },
  { flag: CONTACTS_UNAVAILABLE_NOTICE, onByDefault: false },
];

export const permanentFlags = [{ key: "calendar-2.scheduling-links" }];
