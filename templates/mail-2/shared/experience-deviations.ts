import type { ExperienceMod } from "@agent-native/toolkit/app/house/experience-mods";
import type { ExperienceDeviation } from "@agent-native/core/experience-profiles";
import { defineFeatureFlag } from "@agent-native/core/feature-flags/registry";

import { MAIL_BOT_WHISPER } from "./feature-flags.js";
import {
  MAIL_COMPOSE_DOCK,
  MAIL_IMPORTANCE_INBOX,
  MAIL_LOCAL_FIRST,
  MAIL_REFERENCE_EMBEDDED_RAIL,
  MAIL_REFERENCE_PHONE_HOME_BAR,
  MAIL_SPLIT_READING_PANE,
  MAIL_UNANSWERED_QUESTIONS,
} from "./mail-feature-flags.js";

// flip-or-kill: 2026-12-03
export const MAIL_NATIVE_WORKSPACE = defineFeatureFlag({
  key: "mail-2.native-workspace",
});
export const experienceDeviations: readonly ExperienceDeviation[] = [
  { flag: MAIL_NATIVE_WORKSPACE, enabledInAgentNative: true },
];

export const experienceMods: readonly ExperienceMod[] = [
  { flag: { key: "mail-2.all-tab" }, onByDefault: true },
  { flag: { key: "mail-2.priority-sort" }, onByDefault: true },
  { flag: { key: "mail-2.row-collapse" }, onByDefault: true },
  { flag: MAIL_BOT_WHISPER, onByDefault: false },
  { flag: MAIL_COMPOSE_DOCK, onByDefault: false },
  { flag: MAIL_IMPORTANCE_INBOX, onByDefault: true },
  { flag: MAIL_SPLIT_READING_PANE, onByDefault: false },
  { flag: MAIL_UNANSWERED_QUESTIONS, onByDefault: false },
];

export const permanentFlags = [
  MAIL_LOCAL_FIRST,
  MAIL_REFERENCE_EMBEDDED_RAIL,
  MAIL_REFERENCE_PHONE_HOME_BAR,
  { key: "mail-2.quick-tips" },
  { key: "mail-2.write-with-ai" },
  { key: "mail-2.auto-rules" },
  { key: "mail-2.extra-settings-sections" },
  { key: "mail-2.copy-commands" },
  { key: "mail-2.sender-controls" },
];
