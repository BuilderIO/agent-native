import { defineFeatureFlag } from "@agent-native/core/feature-flags/registry";

// flip-or-kill: 2026-12-03
export const MAIL_LOCAL_FIRST = defineFeatureFlag({
  key: "mail.local-first",
  displayName: "Mail local-first",
  description: "Enable Mail's local-first inbox and cache.",
});

export const MAIL_LOCAL_FIRST_PROBE_HEADER = "X-Mail-Local-First-Probe";

export const MAIL_IMPORTANCE_INBOX = defineFeatureFlag({
  key: "mail-2.importance-inbox",
  displayName: "Mail importance inbox",
  description: "Start in the Mail inbox sorted by importance.",
});

/** @remarks flip-or-kill: 2026-12-03 */
export const MAIL_REFERENCE_PHONE_HOME_BAR = defineFeatureFlag({
  key: "mail-2.reference-phone-home-bar",
  displayName: "Reference mobile bottom bar",
  description:
    "Show the reference mobile bottom navigation bar (Mail, Search, Profile) below inbox split tabs for fleet pixel-diff comparison.",
});

export const MAIL_REFERENCE_EMBEDDED_RAIL = defineFeatureFlag({
  key: "mail-2.reference-embedded-rail",
  displayName: "Reference left bar in embedded Mail",
  description:
    "Show the reference left bar (Ask AI, Mail, Calendar) when Mail runs inside the desktop app, Dispatch, Claude or Codex, for pixel comparison.",
});

export const MAIL_COMPOSE_DOCK = defineFeatureFlag({
  key: "mail-2.compose-dock",
  displayName: "Docked new draft",
  description:
    "Open a new draft as a bottom-right popout over the inbox instead of the reference centre-pane New Message card.",
});

export const MAIL_SPLIT_READING_PANE = defineFeatureFlag({
  key: "mail-2.split-reading-pane",
  displayName: "Split reading pane",
  description:
    "Keep the inbox list open to the left while reading a conversation instead of full-width thread view.",
});

export const MAIL_UNANSWERED_QUESTIONS = defineFeatureFlag({
  key: "mail-2.unanswered-questions",
  displayName: "Unanswered questions",
  description:
    "Cite incoming non-quoted questions beside the reply draft, highlight each question's exact source on click, and insert editable local answer stubs with undo.",
});
