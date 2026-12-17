import {
  defineFeatureFlag,
  defineFeatureFlags,
} from "@agent-native/core/feature-flags/registry";

/**
 * The participant picker says plainly that Google Contacts is not connected. This row explains a
 * state the connection alone would not reveal: we do not request the contacts scope, which keeps
 * the Labs Google app out of re-verification. Off by default; when disabled, nothing is shown.
 * flip-or-kill: 2026-12-19
 */
export const CONTACTS_UNAVAILABLE_NOTICE = defineFeatureFlag({
  key: "calendar-2.contacts-unavailable-notice",
  displayName: "Contacts unavailable notice",
  description:
    "Say in the participant picker that Google Contacts is not connected.",
});

export const CALENDAR_FOCUS_BLOCKS = defineFeatureFlag({
  key: "calendar-2.focus-blocks",
  displayName: "Focus Blocks",
  description:
    "Suggest open focus-time blocks on your calendar to review and save as drafts.",
});

export const CALENDAR_PRE_MEETING_BRIEFS = defineFeatureFlag({
  key: "calendar-2.pre-meeting-briefs",
  displayName: "Pre-Meeting Briefs",
  description: "Generate private three-bullet event preparation briefs.",
});

export const CALENDAR_SILENT_PREP_BOT = defineFeatureFlag({
  key: "calendar-2.silent-prep-bot",
  displayName: "Silent Prep Bot",
  description: "Generate private three-bullet event preparation briefs.",
});

export const CALENDAR_CONFLICT_PREVIEW = defineFeatureFlag({
  key: "calendar-2.conflict-preview",
  displayName: "Conflict Preview",
  description:
    "Preview two alternative times on the calendar grid for conflicted events in an unsent draft before saving.",
});

export const CALENDAR_2_FEATURE_FLAGS = defineFeatureFlags([
  CONTACTS_UNAVAILABLE_NOTICE,
  CALENDAR_FOCUS_BLOCKS,
  CALENDAR_PRE_MEETING_BRIEFS,
  CALENDAR_SILENT_PREP_BOT,
  CALENDAR_CONFLICT_PREVIEW,
]);
