import { isMailLabEnabled, type MailLabId } from "../../../../shared/mail-labs";
import enUS from "../../../i18n/en-US";
import { CALENDAR_EVENT_COMMAND_INPUTS } from "./calendar-event-commands";
import { CALENDAR_CREATE_EVENT_FROM_DRAFT_AVAILABILITY } from "./command-availability";

export type MailCommandAvailability = "enabled" | "sample-only" | "disabled";

export type MailCommandSelectionRequirement = "any" | "one" | "one-or-more";

export type MailCommandContextRequirements = {
  draft: "any" | "open" | "non-empty";
  selectedMessage: MailCommandSelectionRequirement;
  selectedThread: MailCommandSelectionRequirement;
  focusedMessage: boolean;
  sharedThread: "any" | "shared" | "shared-by-current-user";
  capabilities: readonly string[];
  permissions: readonly string[];
  syntheticDataOnly: boolean;
};

export type MailCommandRanking = {
  defaultScore: number | null;
  scoreScale: number;
  operativeWord: string | null;
  follows: readonly string[];
  groupAliases: readonly string[];
  contextualDefaultScores: readonly {
    condition:
      | "thread-pane-view"
      | "calendar-week-view"
      | "calendar-not-week-view"
      | "selected-threads-all-unread"
      | "selected-threads-not-all-unread"
      | "selected-threads-all-done"
      | "selected-threads-not-all-done";
    score: number;
  }[];
  insertionOrder: number;
};

export type MailCommandVisibilityRule =
  | "not-knowledge-base"
  | "not-demo-account"
  | "thread-pane"
  | "draft-pane"
  | "discardable-drafts"
  | "draft-not-snippet"
  | "draft-popped-out"
  | "snippets-view"
  | "calendar-event-editor-open"
  | "draft-has-external-recipient"
  | "draft-has-internal-recipient"
  | "not-read-only-draft"
  | "native-pdf-export"
  | "calendar-week-view"
  | "not-calendar-week-view"
  | "thread-list"
  | "microsoft-provider"
  | "theme-not-dark"
  | "theme-not-light"
  | "sender-email-available"
  | "sender-domain-available"
  | "unsubscribe-available"
  | "phishing-reporting-available"
  | "selected-thread-not-snippet"
  | "focused-message-not-snippet"
  | "focused-message-has-attachments"
  | "selected-thread-has-subject"
  | "selected-thread-has-action"
  | "selected-threads-all-unread"
  | "selected-threads-not-all-unread"
  | "selected-threads-all-starred"
  | "selected-threads-not-all-starred"
  | "selected-threads-star-state-known"
  | "selected-threads-read-state-known"
  | "selected-threads-done-state-known"
  | "selected-threads-mute-state-known"
  | "selected-threads-trash-state-known"
  | "selected-threads-spam-state-known"
  | "selected-thread-has-reminder"
  | "selected-threads-exact-selection"
  | "not-microsoft-provider"
  | "unified-inbox-disabled"
  | "selected-thread-not-important"
  | "selected-thread-not-other"
  | "filter-view-available"
  | "read-status-state-known"
  | "recent-opens-available"
  | "team-member"
  | "selected-thread-can-rsvp"
  | "toggle-state-known";

export type MailCommandDynamicLabel =
  | "selected-sender"
  | "unsubscribe-mark-done-sender"
  | "unsubscribe-trash-sender"
  | "selected-domain"
  | "read-action"
  | "star-action"
  | "mute-action"
  | "done-action"
  | "reminder-action"
  | "trash-action"
  | "spam-action"
  | "selected-action"
  | "label-action"
  | "rsvp-yes"
  | "rsvp-maybe"
  | "rsvp-no"
  | "draft-send-action"
  | "draft-window-action"
  | "draft-pop-out-search"
  | "discard-drafts-action"
  | "draft-share-action"
  | "draft-attachments-action";

export type MailCommandDefinition = {
  id: string;
  label: string;
  dynamicLabel: MailCommandDynamicLabel | null;
  aliases: readonly string[];
  keywords: readonly string[];
  shortcutHints: readonly string[];
  shortcutHint: string | null;
  group: string | null;
  order: number;
  visibleWhen: readonly MailCommandVisibilityRule[];
  enabledWhen: MailCommandContextRequirements;
  icon: string | null;
  preview: string | null;
  page: string | null;
  ranking: MailCommandRanking;
  toggleLabels: {
    when:
      | "email-notifications-enabled"
      | "declined-events-visible"
      | "calendar-weekends-visible"
      | "animated-images-enabled"
      | "backtick-as-escape-enabled"
      | "send-and-done-enabled"
      | "rsvp-and-done-enabled"
      | "comment-bar-hidden"
      | "convert-hyphen-to-bullets"
      | "sender-full-names-enabled"
      | "read-statuses-disabled"
      | "recent-opens-disabled"
      | "team-reply-indicators-disabled"
      | "quick-tips-enabled"
      | "demo-mode-enabled"
      | "autocorrect-enabled"
      | "autocomplete-enabled";
    enabled: string;
    disabled: string;
  } | null;
  availability: MailCommandAvailability;
  // The definition may omit this; command defaults it to null, so an
  // available row carries no reason and the disabled-marker scan counts parked
  // features rather than the field's presence.
  disabledReason?: string | null;
  context: MailCommandContextRequirements;
};

const noContextRequirements: MailCommandContextRequirements = {
  draft: "any",
  selectedMessage: "any",
  selectedThread: "any",
  focusedMessage: false,
  sharedThread: "any",
  capabilities: [],
  permissions: [],
  syntheticDataOnly: false,
};

type MailCommandInput = Omit<
  MailCommandDefinition,
  | "context"
  | "enabledWhen"
  | "group"
  | "icon"
  | "keywords"
  | "order"
  | "page"
  | "preview"
  | "ranking"
  | "shortcutHint"
  | "toggleLabels"
  | "dynamicLabel"
  | "visibleWhen"
> & {
  group?: string | null;
  context?: Partial<MailCommandContextRequirements>;
  order?: number | "relevance-ranked" | null;
  visibleWhen?: readonly MailCommandVisibilityRule[];
  icon?: string | null;
  preview?: string | null;
  page?: string | null;
  toggleLabels?: MailCommandDefinition["toggleLabels"];
  dynamicLabel?: MailCommandDynamicLabel | null;
  ranking?: Partial<Omit<MailCommandRanking, "insertionOrder">>;
};

export const COMPOSE_COMMAND_ALIASES = [
  "New Email",
  "New Draft",
  "Write Email",
  "Send Email",
];

const defaultScoreById: Record<string, number> = {
  "mail.copy-current-location": 1.51,
  "mail.compose": 1.75,
  "mail.search": 1.6,
  "compose.pop-out-and-search": 1.6,
  "mail.keyboard-shortcuts": 1.5,
  "help.center": 1.5,
  "help.guides": 1.51,
  "help.feedback": 1.4,
  "settings.bulk-actions": 0.98,
  "settings.signatures": 0.98,
  "settings.auto-bcc": 0.95,
  "settings.calendar": 0.975,
  "settings.scheduling": 0.975,
  "settings.blocked-senders": 0.95,
  "settings.auto-advance": 0.95,
  "settings.downloads": 0.95,
  "accounts.switch": 1.1,
  "settings.images": 0.95,
  "settings.reminders": 1,
  "settings.auto-drafts": 1,
  "settings.personalization": 1,
  "settings.custom-agent-builder": 1,
  "settings.theme": 0.95,
  "theme.set-dark": 1.5,
  "theme.set-light": 1.5,
  "events.create-empty": 1.3,
  "calendar.open-day": 1.35,
  "calendar.close": 1.35,
  "calendar.meet-with": 1.35,
  "calendar.recurring-availability": 1.35,
  "mail.copy-message-to-draft": 4.3,
  "mail.copy-message-contents": 4.2,
  "mail.copy-conversation-contents": 4.1,
  "mail.copy-recipients": 4.05,
  "mail.copy-subject": 4.01,
  "mail.copy-attachments": 4.005,
  "mail.block-sender": 0.98,
  "mail.block-domain": 0.98,
  "mail.filter-conversations": 1.57,
  "mail.get-me-to-zero": 1,
  "mail.download-mobile": 1,
  "mail.open-action": 4.401,
  "mail.open-link": 4.4,
  "mail.star": 9,
  "mail.trash": 6,
  "mail.spam": 5,
  "mail.mark-read": 4,
  "mail.mark-done": 11,
  "mail.remind-me": 10,
  "mail.remove-reminder": 6.5,
  "mail.move": 8,
  "mail.move-to-important": 7.9,
  "mail.move-to-other": 7.9,
  "mail.label": 7,
  "mail.remove-from-label": 7,
  "mail.remove-all-labels": 6.9,
  "mail.mute": 4,
  "mail.reply-all": 3,
  "mail.reply": 2,
  "mail.forward": 1.9,
  "mail.rsvp-yes": 20,
  "mail.rsvp-maybe": 19,
  "mail.rsvp-no": 18,
};

const scoreScaleById: Record<string, number> = {
  "settings.auto-bcc": 0.85,
  "settings.calendar": 0.5,
  "settings.scheduling": 0.5,
  "settings.reminders": 0.1,
  "calendar.open-day": 0.5,
  "mail.remind-me": 1.01,
  "mail.remove-reminder": 1.01,
  "mail.rsvp-yes": 3,
  "mail.rsvp-maybe": 3,
  "mail.rsvp-no": 3,
};

const defaultRankingById: Record<
  string,
  Partial<
    Omit<MailCommandRanking, "insertionOrder" | "defaultScore" | "scoreScale">
  >
> = {
  "mail.keyboard-shortcuts": { follows: ["help.center"] },
  "help.guides": { follows: ["help.center"] },
  "assistant.ask": { groupAliases: ["Help"] },
  "settings.calendar": { operativeWord: "calendar" },
  "settings.blocked-senders": { operativeWord: "block" },
  "settings.downloads": { operativeWord: "download" },
  "accounts.switch": { operativeWord: "Account" },
  "mail.block-sender": { operativeWord: "block" },
  "mail.block-domain": { operativeWord: "block" },
  "mail.mark-read": {
    contextualDefaultScores: [
      { condition: "selected-threads-all-unread", score: 4 },
      { condition: "selected-threads-not-all-unread", score: 4.5 },
    ],
  },
  "mail.mark-done": {
    contextualDefaultScores: [
      { condition: "selected-threads-all-done", score: 11 },
      { condition: "selected-threads-not-all-done", score: 11 },
    ],
  },
  "mail.filter-unread": { follows: ["mail.filter-conversations"] },
  "mail.filter-starred": { follows: ["mail.filter-conversations"] },
  "mail.filter-important": { follows: ["mail.filter-conversations"] },
  "mail.filter-no-reply": { follows: ["mail.filter-conversations"] },
  "mail.move-to-important": {
    follows: ["mail.move"],
    operativeWord: "move",
  },
  "mail.move-to-other": {
    follows: ["mail.move"],
    operativeWord: "move",
  },
  "mail.report-phishing": { operativeWord: "phishing" },
  "account.sign-out": { follows: ["settings.signatures"] },
  "settings.images": {
    follows: ["mail.show-images", "mail.insert-image"],
  },
  "events.create-empty": { operativeWord: "empty" },
};

let nextInsertionOrder = 0;

function command<const T extends MailCommandInput>(definition: T) {
  const insertionOrder = nextInsertionOrder++;
  const {
    context: contextOverrides,
    ranking: rankingOverrides,
    dynamicLabel,
    order,
    ...rest
  } = definition;
  const context = { ...noContextRequirements, ...contextOverrides };
  const rankingDefaults = defaultRankingById[definition.id];
  return {
    ...rest,
    disabledReason: definition.disabledReason ?? null,
    dynamicLabel: dynamicLabel ?? null,
    keywords: definition.aliases,
    shortcutHint: definition.shortcutHints[0] ?? null,
    group: definition.group ?? null,
    order: typeof order === "number" ? order : insertionOrder,
    visibleWhen: definition.visibleWhen ?? [],
    enabledWhen: context,
    icon: definition.icon ?? null,
    preview: definition.preview ?? null,
    page:
      definition.page ??
      (definition.id.startsWith("settings.") &&
      definition.id !== "settings.check-updates"
        ? definition.id
        : null),
    ranking: {
      defaultScore:
        rankingOverrides?.defaultScore ??
        defaultScoreById[definition.id] ??
        null,
      scoreScale:
        rankingOverrides?.scoreScale ?? scoreScaleById[definition.id] ?? 1,
      operativeWord:
        rankingOverrides?.operativeWord ??
        rankingDefaults?.operativeWord ??
        null,
      follows: rankingOverrides?.follows ?? rankingDefaults?.follows ?? [],
      groupAliases:
        rankingOverrides?.groupAliases ?? rankingDefaults?.groupAliases ?? [],
      contextualDefaultScores: rankingOverrides?.contextualDefaultScores ?? [],
      insertionOrder,
    },
    toggleLabels: definition.toggleLabels ?? null,
    context,
  } as const;
}

export const MAIL_COMMAND_REGISTRY = [
  ...(
    [
      ["knowledge.open", "Knowledge Base", ["Knowledge Library"]],
      [
        "knowledge.add-file",
        "Add a File to Knowledge Base",
        ["Upload Knowledge File"],
      ],
      [
        "knowledge.add-link",
        "Add a Link to Knowledge Base",
        ["Save Knowledge Link"],
      ],
      [
        "knowledge.add-text",
        "Add Text to Knowledge Base",
        ["Save Knowledge Text"],
      ],
    ] as const
  ).map(([id, label, aliases]) =>
    command({
      id,
      label,
      aliases,
      shortcutHints: [],
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
    }),
  ),
  command({
    id: "mail.compose",
    label: "Compose",
    aliases: COMPOSE_COMMAND_ALIASES,
    shortcutHints: ["C"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.get-me-to-zero",
    label: "Get Me To Zero",
    aliases: ["Inbox Zero", "Clear Out My Inbox", "Clean Up Inbox"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.search",
    label: "Search",
    aliases: ["Look Up"],
    shortcutHints: ["/"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["not-knowledge-base"],
  }),
  command({
    id: "mail.advanced-search",
    label: "Advanced Search",
    aliases: ["Search Options"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["not-knowledge-base"],
  }),
  command({
    id: "mail.keyboard-shortcuts",
    label: "Shortcuts",
    aliases: [
      "Keyboard Shortcuts",
      "Short Cuts",
      "Hotkeys",
      "Hot Keys",
      "Help",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.learn",
    label: "Learn",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.center",
    label: "Help Center",
    aliases: [
      "Help",
      "Docs",
      "Documentation",
      "Support",
      "FAQ",
      "Guide",
      "Manual",
      "Troubleshooting",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.guides",
    label: "Guides",
    aliases: [
      "Get Started Guide",
      "Tutorial",
      "Getting Started",
      "How do I…?",
      "Guide",
      "Help",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.start-tutorial",
    label: "Start Tutorial",
    aliases: ["Start Demo", "Onboarding", "How to use Mail"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.feedback",
    label: "Share Feedback",
    aliases: ["Opinion", "Send Feedback"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "help.contact",
    label: "Contact Us",
    aliases: ["Ask Question", "Help", "Say Hello", "Support", "Issue", "Bug"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.open-outlook",
    label: "open Outlook",
    aliases: ["Outlook", "Open Exchange"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "disabled",
    disabledReason: "provider-web-app-navigation-not-supported",
    context: { capabilities: ["provider.microsoft"] },
    visibleWhen: ["microsoft-provider"],
  }),
  command({
    id: "mail.note-to-self",
    label: "Note to self",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { permissions: ["draft.write"] },
  }),
  command({
    id: "mail.go-to-sent",
    label: "go to Sent Mail",
    aliases: ["Sent", "Sent Mail"],
    shortcutHints: ["G + T"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-inbox",
    label: "go to Inbox",
    aliases: ["Inbox"],
    shortcutHints: ["G + I"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-drafts",
    label: "go to Drafts",
    aliases: ["Drafts"],
    shortcutHints: ["G + D"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-starred",
    label: "go to Starred",
    aliases: ["Starred"],
    shortcutHints: ["G + S"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-all-mail",
    label: "go to All Mail",
    aliases: ["All Mail"],
    shortcutHints: ["G + A"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-done",
    label: "go to Done",
    aliases: ["Done"],
    shortcutHints: ["G + E"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-reminders",
    label: "go to Reminders",
    aliases: ["Reminders"],
    shortcutHints: ["G + H"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-muted",
    label: "go to Muted",
    aliases: ["Muted"],
    shortcutHints: ["G + M"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-scheduled",
    label: "go to Scheduled",
    aliases: ["Scheduled"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-spam",
    label: "go to Spam",
    aliases: ["Spam"],
    shortcutHints: ["G + !"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-trash",
    label: "go to Trash",
    aliases: ["Trash"],
    shortcutHints: ["G + #"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.go-to-other",
    label: "go to Other",
    aliases: ["Other"],
    shortcutHints: ["G + O"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "mail.filter-conversations",
    label: "Filter Conversations",
    aliases: ["Filter Unread Conversations", "Filter"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    // Enabled: selecting it opens the four list filters in this same palette.
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["filter-view-available"],
  }),
  command({
    id: "mail.filter-unread",
    label: "Unread",
    aliases: ["Filter Unread"],
    shortcutHints: ["Shift+U"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["filter-view-available"],
  }),
  command({
    id: "mail.filter-starred",
    label: "Starred",
    aliases: ["Filter Starred"],
    shortcutHints: ["Shift+S"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["filter-view-available"],
  }),
  command({
    id: "mail.filter-important",
    label: "Important",
    aliases: ["Filter Important"],
    shortcutHints: ["Shift+I"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["filter-view-available"],
  }),
  command({
    id: "mail.filter-no-reply",
    // Labelled 'No reply' to match the keyboard-help rows, which already use that wording.
    label: "No reply",
    aliases: ["No reply yet", "Filter No Reply"],
    shortcutHints: ["Shift+R"],
    group: null,
    order: "relevance-ranked",
    // Enabled: the row toggles the latest-sender list scope and takes Shift+R.
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["filter-view-available"],
  }),
  command({
    id: "assistant.ask",
    label: "Ask AI",
    aliases: [
      "AI Search",
      "Semantic Search",
      "How do I…?",
      "How can I…?",
      "How to…",
      "Learn More",
    ],
    shortcutHints: ["?"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["assistant"] },
  }),
  command({
    id: "assistant.new-conversation",
    label: "New Ask AI Conversation",
    aliases: [],
    shortcutHints: ["⌘⇧J"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["assistant"] },
  }),
  command({
    id: "assistant.write-with-ai",
    label: "Write with AI",
    aliases: [],
    shortcutHints: ["⌘J"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      draft: "non-empty",
      capabilities: ["assistant-compose"],
      permissions: ["draft.write"],
    },
  }),
  command({
    id: "snippets.use",
    label: "Use Snippet",
    aliases: [
      "Insert Snippet",
      "Use Template",
      "Insert Template",
      "Insert Canned Response",
    ],
    shortcutHints: ["⌘;"],
    group: null,
    order: "relevance-ranked",
    // Use Snippet is wired: the palette row runs the compose snippet picker
    // the chosen snippet into the open draft. The disabled marker was false.
    availability: "enabled",
    context: {
      draft: "open",
      capabilities: ["snippets"],
      permissions: ["draft.write"],
    },
    visibleWhen: ["not-read-only-draft"],
  }),
  command({
    id: "snippets.use-inline",
    label: "Use Snippet Inline",
    aliases: [],
    shortcutHints: [";"],
    group: null,
    order: "relevance-ranked",
    // Inline Use Snippet is the same picker reached from the compose `;` region
    // (entry.js 111640-111660); the palette row runs it too.
    availability: "enabled",
    context: {
      draft: "open",
      capabilities: ["snippets"],
      permissions: ["draft.write"],
    },
    visibleWhen: ["not-read-only-draft"],
  }),
  command({
    id: "snippets.create",
    label: "Create Snippet",
    aliases: [
      "Create Template",
      "Create Canned Response",
      "New Snippet",
      "New Template",
      "New Canned Response",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["snippets"], permissions: ["draft.write"] },
  }),
  command({
    id: "drafts.discard",
    label: "Discard Draft",
    aliases: [
      "Delete Draft",
      "Trash Draft",
      "Abandon Draft",
      "Delete Drafts",
      "Trash Drafts",
      "Abandon Drafts",
    ],
    shortcutHints: ["⌘⇧,"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    dynamicLabel: "discard-drafts-action",
    visibleWhen: ["discardable-drafts", "not-read-only-draft"],
    context: { permissions: ["draft.write"] },
  }),
  command({
    id: "snippets.discard",
    label: "Discard Snippet",
    aliases: ["Delete Snippet"],
    shortcutHints: ["⌘⇧,"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["snippets-view"],
    context: { capabilities: ["snippets"], permissions: ["draft.write"] },
  }),
  command({
    id: "snippets.create-from-draft",
    label: "Create Snippet from Draft",
    aliases: [
      "Create Template from Draft",
      "Create Canned Response from Draft",
      "Save Snippet from Draft",
      "Save Template from Draft",
      "Save Canned Response from Draft",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      draft: "open",
      capabilities: ["snippets"],
      permissions: ["draft.write"],
    },
  }),
  command({
    id: "snippets.create-from-message",
    label: "Create Snippet from Message",
    aliases: [
      "Create Template from Message",
      "Create Canned Response from Message",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedMessage: "one",
      focusedMessage: true,
      capabilities: ["snippets"],
      permissions: ["mail.read", "draft.write"],
    },
  }),
  command({
    id: "compose.pop-out",
    label: "Pop Out Compose",
    aliases: ["Pop-out", "Popout"],
    shortcutHints: ["Shift+C"],
    group: null,
    order: "relevance-ranked",
    // The pop-out composer ships: Shift+C and this row open the draft window
    // (row 543 proved it served), so the entry is no longer a placeholder.
    availability: "enabled",
    disabledReason: null,
    context: { draft: "open", permissions: ["draft.write"] },
  }),
  command({
    id: "compose.pop-in",
    label: "Pop In",
    aliases: ["Pop In Draft", "Return Draft"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { draft: "open", permissions: ["draft.write"] },
    visibleWhen: ["draft-popped-out"],
  }),
  command({
    id: "compose.pop-out-draft",
    label: "Reply All, Pop Out Draft",
    aliases: ["Reply All and Pop-out", "Reply All and Popout"],
    shortcutHints: ["Shift+Enter", "Shift+A"],
    group: null,
    order: "relevance-ranked",
    // Opens the pop-out window carrying the open thread in reply-all mode.
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read", "draft.write"],
    },
  }),
  command({
    id: "compose.pop-out-and-search",
    label: "Pop Out Draft & Search",
    aliases: [],
    shortcutHints: ["⌘/"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    dynamicLabel: "draft-pop-out-search",
    context: { draft: "open", permissions: ["draft.write"] },
    visibleWhen: ["draft-not-snippet"],
  }),
  ...[
    {
      id: "compose.reply-pop-out-draft",
      label: "Reply, Pop Out Draft",
      aliases: ["Reply and Pop-out", "Reply and Popout"],
      shortcutHints: ["Shift+R"],
    },
    {
      id: "compose.forward-pop-out-draft",
      label: "Forward, Pop Out Draft",
      aliases: ["Forward and Pop-out", "Forward and Popout"],
      shortcutHints: ["Shift+F"],
    },
  ].map((entry) =>
    command({
      ...entry,
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
      context: {
        selectedThread: "one",
        focusedMessage: true,
        permissions: ["mail.read", "draft.write"],
      },
    }),
  ),
  command({
    id: "settings.bulk-actions",
    label: "Bulk Actions",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null, // placeholder-row: 472 owner=sprint-mail-2 eta=11/11
    visibleWhen: ["not-calendar-week-view"],
  }),
  command({
    id: "settings.signatures",
    label: "Signatures",
    aliases: ["Settings"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "account.sign-out",
    label: "Sign Out",
    aliases: ["Log Out", "Remove Account"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.auto-bcc",
    label: "Auto Bcc Settings",
    aliases: ["CRM", "HubSpot", "Salesforce", "Pipedrive"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.emoji",
    label: "Emoji Settings",
    aliases: [
      "Set Default Emoji",
      "Personalize Emoji",
      "Customize Emoji",
      "Skin Tone Settings",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.out-of-office",
    label: "Out of Office Reply Settings",
    aliases: ["OOO Settings", "Out of Office Controls", "Vacation Mode"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.instant-intro",
    label: "Instant Intro Settings",
    aliases: ["Custom Intro", "Intro Settings", "Put the sender in BCC"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.calendar",
    label: "Calendar Settings",
    aliases: [
      "Multiple Calendars",
      "Add Calendar",
      "Add Calendar Account",
      "Timezone Settings",
      "Meeting Link Settings",
      "Zoom Links",
      "Google Meet Links",
      "Conference Links",
      "Conference Calls",
      "Video Calls",
      "Event Settings",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    ranking: {
      defaultScore: 0.975,
      contextualDefaultScores: [
        { condition: "calendar-week-view", score: 2 },
        { condition: "calendar-not-week-view", score: 0.975 },
      ],
    },
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.scheduling",
    label: "Scheduling Settings",
    aliases: [
      "Scheduling Calendars",
      "Busy Calendars",
      "Busy Settings",
      "Availability Calendars",
      "Calendar Conflicts",
      "Show My Busy Times",
      "Free Busy",
      "Free/Busy",
      "Scheduling Conflicts",
      "AI Scheduling",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    ranking: {
      defaultScore: 0.975,
      contextualDefaultScores: [
        { condition: "calendar-week-view", score: 3 },
        { condition: "calendar-not-week-view", score: 0.975 },
      ],
    },
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.notifications",
    label: "Notification Settings",
    aliases: [
      "Event Notifications",
      "Email Notifications",
      "Calendar Notifications",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.blocked-senders",
    label: "Blocked Senders",
    aliases: ["Settings"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.auto-advance",
    label: "Auto Advance Settings",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.downloads",
    label: "Download Settings",
    aliases: ["Download Destination", "Download Folder", "Download Location"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "accounts.switch",
    label: "Switch Accounts",
    aliases: ["Profiles"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { permissions: ["account.manage"] },
    visibleWhen: ["not-demo-account"],
  }),
  command({
    id: "settings.account",
    label: "Account Settings",
    aliases: [
      "Accounts Settings",
      "Settings",
      "Account Colors",
      "Account Colours",
      "Account Shortcuts",
      "Account Order",
      "Reorder Accounts",
      "Manage Accounts",
      "Sign Out",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { permissions: ["account.manage"] },
    visibleWhen: ["not-demo-account"],
  }),
  command({
    id: "settings.images",
    label: "Image Settings",
    aliases: [
      "Settings",
      "Block Tracking",
      "Prevent Tracking",
      "Pixel Blocking",
      "Block Pixels",
      "Block Images",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.reminders",
    label: "Reminder Settings",
    aliases: [
      "Remind Me Settings",
      "Snooze Settings",
      "Remind Settings",
      "Auto Reminders",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.auto-drafts",
    label: "Auto Draft Settings",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.personalization",
    label: "Personalization",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: { capabilities: ["personalization"] },
  }),
  command({
    id: "settings.custom-agent-builder",
    label: "Custom Agent Builder",
    aliases: ["Workflows", "Automations"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["agent-builder"] },
  }),
  command({
    id: "settings.theme",
    label: "Theme Settings",
    aliases: ["Appearance Settings", "Set Theme Style"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.auto-archive",
    label: "Auto Archive Settings",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["auto-labels"] },
  }),
  command({
    id: "mail.next-split",
    label: "Next Split Inbox",
    aliases: ["Switch Split Inbox"],
    shortcutHints: ["Tab"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.split-inbox",
    label: "Split Inbox Settings",
    aliases: ["Settings"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.split-inbox-library",
    label: "Split Inbox Library",
    aliases: ["Split Inbox Templates"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  // The split-visibility setting lives in the Triage settings page (the
  // "Hide Empty Split Inboxes" toggle), so this row opens that page through
  // the settings command table instead of advertising a parked feature. The
  // original's title is "Hide Empty Split Inboxes"; the old label stays as an
  // alias so the row is still findable by its previous name.
  command({
    id: "settings.hide-empty-splits",
    label: "Hide Empty Split Inboxes",
    aliases: ["Hide Empty Splits Settings"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
  }),
  command({
    id: "accounts.add",
    label: "Add Account",
    aliases: ["Authorize Account", "Add Email", "Sign In", "Log In"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
  }),
  command({
    id: "settings.check-updates",
    label: "Check for Updates",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
  }),
  command({
    id: "theme.set-dark",
    label: "Set Theme: Dark",
    aliases: ["Enable Dark Theme", "Enable Dark Mode", "Disable Light Theme"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["theme.dark"] },
    visibleWhen: ["theme-not-dark"],
  }),
  command({
    id: "theme.set-light",
    label: "Set Theme: Light",
    aliases: ["Enable Light Theme", "Enable Light Mode", "Disable Dark Theme"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["theme-not-light"],
  }),
  command({
    id: "settings.toggle-read-statuses",
    label: "Disable Read Statuses",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["read-status-state-known"],
    toggleLabels: {
      when: "read-statuses-disabled",
      enabled: "Enable Read Statuses",
      disabled: "Disable Read Statuses",
    },
  }),
  command({
    id: "notifications.toggle-email",
    label: "Email Notifications",
    aliases: ["Enable Email Notifications", "Disable Email Notifications"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    toggleLabels: {
      when: "email-notifications-enabled",
      enabled: "Disable Email Notifications",
      disabled: "Enable Email Notifications",
    },
  }),
  command({
    id: "settings.toggle-backtick-escape",
    label: "Backtick as Escape",
    aliases: ["Enable Backtick as Escape", "Disable Backtick as Escape"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "backtick-as-escape-enabled",
      enabled: "Disable Backtick as Escape",
      disabled: "Enable Backtick as Escape",
    },
  }),
  command({
    id: "settings.toggle-send-and-done",
    label: "Send + Mark Done",
    aliases: [
      "Enable Send and Mark Done",
      "Enable Send & Mark Done",
      "Disable Send and Mark Done",
      "Disable Send & Mark Done",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "send-and-done-enabled",
      enabled: "Disable Send + Mark Done",
      disabled: "Enable Send + Mark Done",
    },
  }),
  command({
    id: "settings.toggle-rsvp-and-done",
    label: "RSVP + Mark Done",
    aliases: [
      "Enable RSVP and Mark Done",
      "Enable RSVP & Mark Done",
      "Disable RSVP and Mark Done",
      "Disable RSVP & Mark Done",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "rsvp-and-done-enabled",
      enabled: "Disable RSVP + Mark Done",
      disabled: "Enable RSVP + Mark Done",
    },
  }),
  command({
    id: "settings.toggle-convert-hyphen",
    label: "Convert Hyphen to Bulleted List",
    aliases: ["Enable Hyphen to Bullet List", "Disable Hyphen to Bullet List"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "convert-hyphen-to-bullets",
      enabled: "Disable Convert Hyphen to Bulleted List",
      disabled: "Enable Convert Hyphen to Bulleted List",
    },
  }),
  command({
    id: "settings.toggle-sender-full-names",
    label: "Show Sender Full Names",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "sender-full-names-enabled",
      enabled: "Hide Sender Full Names",
      disabled: "Show Sender Full Names",
    },
  }),
  command({
    id: "events.create-from-draft",
    label: "Create Event",
    aliases: [
      "Instant Event",
      "Create event using AI",
      "New Instant Event",
      "Create Instant Event",
      "Create Calendar Event",
      "New Event",
      "Add Event",
      "Create Meeting",
    ],
    shortcutHints: ["B"],
    group: null,
    order: "relevance-ranked",
    // Open, not parked: Create Event opens the same local create-event
    // composer as Create Empty Event, prefilled from the draft's subject and
    // body. It writes a local event through manage-local-calendar-event, which
    // never touches a provider calendar and never invites anyone, so the
    // calendar-write/attendee policy that kept this row disabled has nothing
    // still not built, so the row stays "Create Event" and writes no AI text.
    availability: CALENDAR_CREATE_EVENT_FROM_DRAFT_AVAILABILITY,
    disabledReason: null, // placeholder-row: 480 owner=sprint-mail-2 eta=11/10
    context: {
      draft: "non-empty",
      capabilities: ["calendar"],
      permissions: ["calendar.write-own"],
    },
  }),
  command({
    id: "events.create-empty",
    label: "Create Empty Event",
    aliases: [
      "Empty Event",
      "Create a blank calendar event",
      "New Empty Event",
      "Add Empty Event",
      "Create Meeting",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    // Open, not parked: the create-event composer writes a local event through
    // manage-local-calendar-event, which never touches a provider calendar and
    // never invites anyone, so the calendar-write/attendee policy that kept
    // this row disabled has nothing left to enforce here.
    availability: "enabled",
    disabledReason: null,
    context: {
      capabilities: ["calendar"],
    },
  }),
  command({
    id: "calendar.open-day",
    label: "Open Day",
    aliases: ["Open Daily Calendar", "Day View", "See My Day", "See Your Day"],
    shortcutHints: ["0"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"] },
    page: "calendar",
  }),
  command({
    id: "calendar.open-week",
    label: "Open Week",
    aliases: [
      "Open Calendar",
      "Open Weekly Calendar",
      "Week View",
      "See My Week",
      "See Your Week",
      "Open Calendar Week",
    ],
    shortcutHints: ["2"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"] },
    page: "calendar",
    ranking: { follows: ["calendar.open-day"] },
  }),
  command({
    id: "calendar.close",
    label: "Close Calendar",
    aliases: [],
    shortcutHints: ["0", "⌘⇧0", "1"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"], selectedThread: "any" },
    page: "calendar",
    ranking: {
      contextualDefaultScores: [
        { condition: "calendar-week-view", score: 3 },
        { condition: "calendar-not-week-view", score: 1.35 },
      ],
    },
  }),
  command({
    id: "calendar.meet-with",
    label: "Meet With",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"] },
    page: "calendar",
  }),
  command({
    id: "calendar.recurring-availability",
    label: "Recurring Availability",
    aliases: ["Booking Pages", "Create Booking Page"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar", "availability"] },
    page: "calendar",
  }),
  command({
    id: "calendar.toggle-weekends",
    label: "Show Weekends",
    aliases: ["Show Weekends", "Hide Weekends"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"] },
    visibleWhen: ["calendar-week-view", "toggle-state-known"],
    ranking: {
      contextualDefaultScores: [{ condition: "calendar-week-view", score: 4 }],
    },
    toggleLabels: {
      when: "calendar-weekends-visible",
      enabled: "Hide Weekends",
      disabled: "Show Weekends",
    },
  }),
  command({
    id: "events.show-declined",
    label: "Show Declined Events",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { capabilities: ["calendar"] },
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "declined-events-visible",
      enabled: "Hide Declined Events",
      disabled: "Show Declined Events",
    },
    ranking: {
      contextualDefaultScores: [{ condition: "calendar-week-view", score: 5 }],
    },
  }),
  command({
    id: "mail.select-all-from-here",
    label: "Select All From Here",
    aliases: [],
    shortcutHints: ["⌘A"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["thread-list"],
  }),
  command({
    id: "mail.select-all",
    label: "Select All",
    aliases: [],
    shortcutHints: ["⌘⇧A"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["thread-list"],
  }),
  command({
    id: "mail.view-raw-data",
    label: "View Raw Email Data",
    aliases: [],
    shortcutHints: ["|"],
    group: null,
    order: "relevance-ranked",
    // View Raw Email Data is wired: the palette's thread:view-raw-data row reads
    // the focused conversation through get-gmail-thread-data and shows the
    // provider source in RawConversationData. The old marker was false.
    availability: "enabled",
    context: {
      selectedMessage: "one",
      focusedMessage: true,
      permissions: ["mail.read"],
    },
    visibleWhen: ["thread-pane"],
  }),
  command({
    // Open Link is wired for real mail: Cmd+O in an open conversation runs
    // openFocusedMessageLinks (ThreadDetail) and the palette's own
    // thread:open-link candidate dispatches mail:open-focused-message, both
    // feeding MessageOpenChooser. The disabled marker was false (same class as
    // Mute/Trash).
    id: "mail.open-link",
    label: "Open Link",
    aliases: ["Open Attachment", "Open File"],
    shortcutHints: ["⌘ O"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedMessage: "one",
      selectedThread: "one",
      focusedMessage: true,
      capabilities: ["message-links"],
      permissions: ["mail.read"],
    },
  }),
  command({
    id: "mail.print",
    label: "Print",
    aliases: [],
    shortcutHints: ["⌘P"],
    group: null,
    order: "relevance-ranked",
    // Print IS wired: the palette's hand-built thread:print row calls
    // printThread (MailCommandRegion.tsx:676), which closes the palette and then
    // uses the native print bridge in the desktop app or window.print on the
    // web (thread-print.ts). The old "print-command-not-wired" marker was a
    // false statement about a shipped feature.
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      capabilities: ["print"],
      permissions: ["mail.read"],
    },
  }),
  command({
    id: "mail.save-as-pdf",
    label: "Save as PDF",
    aliases: ["Print to PDF", "Save to PDF", "Export to PDF"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      capabilities: ["print"],
      permissions: ["mail.read"],
    },
  }),
  command({
    id: "mail.reply-all",
    label: "Reply All",
    aliases: [],
    shortcutHints: ["Enter"],
    group: null,
    order: "relevance-ranked",
    // The row is available on a real mailbox whenever the reader may write a
    // draft; the palette's own Reply All row and its registry action are both
    // wired to the reply-all composer, so the `draft.write` permission is the
    // real gate and no synthetic-data gate belongs on it.
    availability: "enabled",
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read", "draft.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    // Reply is wired for real mailboxes like its Reply All and Forward
    // siblings: the palette renders it as a hand-built row on an open
    // conversation and R opens the reply composer. Its real gate is the
    // draft.write permission it already declares. The sample-only marker was
    // false (same class as Mute/Trash).
    id: "mail.reply",
    label: "Reply",
    aliases: [],
    shortcutHints: ["R"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read", "draft.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    id: "mail.forward",
    label: "Forward",
    aliases: [],
    shortcutHints: ["F"],
    group: null,
    order: "relevance-ranked",
    // Same gate as Reply All: forwarding opens the forward composer on the
    // focused message whenever the reader may write a draft.
    availability: "enabled",
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read", "draft.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    // Mark Read is wired: the palette row and U toggle the thread read state through updateThreadTriage. The old sample-only marker was false (same class as Mute/Trash).
    id: "mail.mark-read",
    label: "Mark Read",
    dynamicLabel: "read-action",
    aliases: ["Mark as Read", "Mark as Unread", "Toggle Read"],
    shortcutHints: ["U"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-read-state-known"],
  }),
  command({
    // Mark Done is wired: the palette row and E archive through updateThreadTriage, the same path the list uses. The old sample-only marker was false (same class as Mute/Trash).
    id: "mail.mark-done",
    label: "Mark Done",
    dynamicLabel: "done-action",
    aliases: ["Archive"],
    shortcutHints: ["E"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-done-state-known"],
  }),
  command({
    // Label is wired: the palette row and L open the label dialog, whose apply path runs the real label change. The old sample-only marker was false (same class as Mute/Trash).
    id: "mail.label",
    label: "Label",
    dynamicLabel: "label-action",
    aliases: [
      "Add Label",
      "Remove Label",
      "Create Label",
      "New Label",
      "Tag",
      "Create Tag",
      "Remove Tag",
    ],
    shortcutHints: ["L"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    id: "mail.remove-from-label",
    label: "Remove from Label",
    aliases: ["Remove from List"],
    shortcutHints: ["Y"],
    group: null,
    order: "relevance-ranked",
    // Remove from Label is wired for real mailboxes: the palette row and Y both
    // call removeLabel against the real thread. The sample-only marker was
    // false (same class as Mute/Trash).
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    id: "mail.remove-all-labels",
    label: "Remove all Labels",
    aliases: [
      "Remove all Labels and Mark Done",
      "Remove all Labels and Archive",
    ],
    shortcutHints: ["Shift Y"],
    group: null,
    order: "relevance-ranked",
    // Remove all Labels is wired for real mailboxes: the palette row and Shift+Y
    // both remove every visible label, and archive when the thread is in the
    // RemoveAllLabelsAction). The sample-only marker was false.
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-exact-selection", "not-microsoft-provider"],
  }),
  command({
    id: "mail.move",
    label: "Move",
    aliases: ["Folder", "File"],
    shortcutHints: ["V"],
    group: null,
    order: "relevance-ranked",
    // Move is wired for real mailboxes: the palette row and V both open the
    // move picker, whose apply path runs the real label change. The old
    // sample-only marker was false (same class as Mute/Trash).
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
  }),
  command({
    id: "mail.move-to-important",
    label: "Move to Important",
    aliases: ["Mark as Important"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.write"] },
    visibleWhen: ["unified-inbox-disabled", "selected-thread-not-important"],
  }),
  command({
    id: "mail.move-to-other",
    label: "Move to Other",
    aliases: ["Mark as not Important"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.write"] },
    visibleWhen: ["unified-inbox-disabled", "selected-thread-not-other"],
  }),
  command({
    id: "mail.remind-me",
    label: "Remind Me",
    aliases: ["Snooze", "Boomerang", "Add Reminder"],
    shortcutHints: ["H"],
    group: null,
    order: "relevance-ranked",
    // Remind Me is wired for real mailboxes: the workspace H / Cmd+Shift+H
    // handler (MailWorkspace's getWorkspaceReminderTargets) and the palette's
    // own onRequestReminder both open the app's reminder picker, whose set
    // path runs updateThreadTriage against the real thread. The sample-only
    // marker was a false statement (the same stale-marker class as Mute and
    // Trash), so a real mailbox reaches it.
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-exact-selection"],
  }),
  command({
    id: "mail.remove-reminder",
    label: "Remove Reminder",
    dynamicLabel: "reminder-action",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    // Remove Reminder is wired for real mailboxes: the palette action runs the
    // app's own unsnooze path (updateThreadTriage with reminderAt null and
    // (moveToInbox). The sample-only marker was false, the same class as Mute.
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-thread-has-reminder"],
  }),
  command({
    // Star is wired: the palette row and S toggle the thread star through updateThreadTriage. The old sample-only marker was false (same class as Mute/Trash).
    id: "mail.star",
    label: "Star",
    dynamicLabel: "star-action",
    aliases: ["Flag", "Remove Flag", "Unstar", "Unflag"],
    shortcutHints: ["S"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-star-state-known"],
  }),
  command({
    id: "mail.mute",
    label: "Mute",
    dynamicLabel: "mute-action",
    aliases: ["Mute", "Unmute"],
    shortcutHints: ["Shift M"],
    group: null,
    order: "relevance-ranked",
    // Mute is wired for real mailboxes: the palette handler and Shift+M both
    // call moveToFolder(threads, "MUTE"), the same path Trash uses. The old
    // sample-only marker was a false statement (same stale-marker class as
    // Trash/Print); a real mailbox can mute, so the row is reachable.
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: [
      "selected-threads-mute-state-known",
      "not-microsoft-provider",
    ],
  }),
  command({
    id: "mail.trash",
    label: "Trash",
    dynamicLabel: "trash-action",
    aliases: ["Delete", "Remove from Trash"],
    shortcutHints: ["#"],
    group: null,
    order: "relevance-ranked",
    // Trash is wired for real mailboxes, so the old sample-only marker was a
    // false statement (the same class of stale marker as Print): the palette's
    // own trash rows call moveToFolder(..., "TRASH", true) on the selected or
    // focused conversation, and the team-QA cleanup trashes real owned
    // conversations through exactly that path before reading them back out of
    // Trash. It never needed a registry action, so the registry-driven palette
    // list still filters it out and no duplicate row appears.
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-trash-state-known"],
  }),
  command({
    id: "mail.spam",
    label: "Mark Spam",
    dynamicLabel: "spam-action",
    aliases: ["Mark not Spam", "Mark not Junk", "Mark Junk", "Mark Spam"],
    shortcutHints: ["!"],
    group: null,
    order: "relevance-ranked",
    // Mark Spam is wired for real mailboxes: the palette row and ! both call
    // moveToFolder(threads, "SPAM"), the same path Trash uses. The sample-only
    // marker was false (same class as Mute/Trash).
    availability: "enabled",
    context: {
      selectedThread: "one-or-more",
      permissions: ["mail.write"],
      syntheticDataOnly: false,
    },
    visibleWhen: ["selected-threads-spam-state-known"],
  }),
  command({
    id: "mail.open-action",
    label: "Open action",
    dynamicLabel: "selected-action",
    aliases: ["Quick open"],
    shortcutHints: ["⌘O"],
    group: null,
    order: "relevance-ranked",
    availability: "disabled",
    disabledReason: "selected-action-not-wired",
    context: { selectedThread: "one", permissions: ["mail.read"] },
    visibleWhen: ["selected-thread-has-action"],
  }),
  command({
    id: "mail.rsvp-yes",
    label: "RSVP: Yes",
    dynamicLabel: "rsvp-yes",
    aliases: ["Accept", "Going"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      permissions: ["mail.read", "calendar.write-own"],
    },
    ranking: { operativeWord: "Yes" },
    visibleWhen: ["selected-thread-can-rsvp"],
  }),
  command({
    id: "mail.rsvp-maybe",
    label: "RSVP: Maybe",
    dynamicLabel: "rsvp-maybe",
    aliases: ["Tentative"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      permissions: ["mail.read", "calendar.write-own"],
    },
    ranking: { operativeWord: "Maybe" },
    visibleWhen: ["selected-thread-can-rsvp"],
  }),
  command({
    id: "mail.rsvp-no",
    label: "RSVP: No",
    dynamicLabel: "rsvp-no",
    aliases: ["Decline", "Not going"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      permissions: ["mail.read", "calendar.write-own"],
    },
    ranking: { operativeWord: "No" },
    visibleWhen: ["selected-thread-can-rsvp"],
  }),
  command({
    id: "mail.share-conversation",
    label: "Share Conversation",
    aliases: [],
    shortcutHints: ["⌘ S"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      sharedThread: "any",
      capabilities: ["shared-conversations"],
      permissions: ["thread.share"],
    },
  }),
  command({
    id: "mail.copy-shared-link",
    label: "Copy Link to Shared Conversation",
    aliases: [
      "Copy Thread Link",
      "Copy Message Link",
      "Create Link to Shared Conversation",
      "Create Thread Link",
      "Create Message Link",
    ],
    shortcutHints: ["⌘ S then ⌘ S"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      sharedThread: "any",
      capabilities: ["shared-conversations"],
      permissions: ["thread.share"],
    },
  }),
  command({
    id: "mail.stop-sharing",
    label: "Stop Sharing Conversation",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedThread: "one",
      sharedThread: "shared-by-current-user",
      capabilities: ["shared-conversations"],
      permissions: ["thread.share"],
    },
  }),
  command({
    id: "mail.copy-private-link",
    label: "Copy Private Link to Conversation",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.read"] },
  }),
  command({
    id: "mail.unsubscribe",
    label: "Unsubscribe",
    aliases: [],
    shortcutHints: ["⌘U"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: { selectedThread: "one", permissions: ["mail.write"] },
    visibleWhen: ["unsubscribe-available"],
  }),
  command({
    id: "mail.unsubscribe-mark-done-all",
    label: "Unsubscribe, and Mark Done all",
    dynamicLabel: "unsubscribe-mark-done-sender",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: { selectedThread: "one", permissions: ["mail.write"] },
    visibleWhen: ["unsubscribe-available"],
  }),
  command({
    id: "mail.unsubscribe-trash-all",
    label: "Unsubscribe, and Trash all",
    dynamicLabel: "unsubscribe-trash-sender",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: { selectedThread: "one", permissions: ["mail.write"] },
    visibleWhen: ["unsubscribe-available"],
  }),
  command({
    id: "mail.block-sender",
    label: "Block Sender",
    dynamicLabel: "selected-sender",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.write"],
    },
    visibleWhen: ["sender-email-available"],
  }),
  command({
    id: "mail.block-domain",
    label: "Block Domain",
    dynamicLabel: "selected-domain",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    context: {
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.write"],
    },
    visibleWhen: ["sender-domain-available"],
  }),
  command({
    id: "mail.report-phishing",
    label: "Report Phishing",
    aliases: ["Report Fishing"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.read"] },
    visibleWhen: ["phishing-reporting-available"],
  }),
  command({
    id: "mail.copy-message-to-draft",
    label: "Copy Message to new Draft",
    aliases: [],
    shortcutHints: ["⌘C"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedMessage: "one",
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read"],
    },
    visibleWhen: ["selected-thread-not-snippet", "focused-message-not-snippet"],
  }),
  command({
    id: "mail.copy-message-contents",
    label: "Copy Message Contents",
    aliases: [],
    shortcutHints: ["⌘C"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedMessage: "one",
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read"],
    },
    visibleWhen: ["selected-thread-not-snippet", "focused-message-not-snippet"],
  }),
  command({
    id: "mail.copy-conversation-contents",
    label: "Copy Conversation Contents",
    aliases: [],
    shortcutHints: ["⌘C"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.read"] },
    visibleWhen: ["selected-thread-not-snippet"],
  }),
  command({
    id: "mail.copy-recipients",
    label: "Copy Recipients",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.read"] },
    visibleWhen: ["selected-thread-not-snippet"],
  }),
  command({
    id: "mail.copy-attachments",
    label: "Copy Attachments",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: {
      selectedMessage: "one",
      selectedThread: "one",
      focusedMessage: true,
      permissions: ["mail.read"],
    },
    visibleWhen: [
      "selected-thread-not-snippet",
      "focused-message-not-snippet",
      "focused-message-has-attachments",
    ],
  }),
  command({
    id: "mail.copy-subject",
    label: "Copy Subject",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    context: { selectedThread: "one", permissions: ["mail.read"] },
    visibleWhen: ["selected-thread-not-snippet", "selected-thread-has-subject"],
  }),
  command({
    id: "settings.toggle-demo-mode",
    label: enUS.mail.commandLabels.demoMode,
    aliases: [
      enUS.mail.commandLabels.turnOnDemoMode,
      enUS.mail.commandLabels.turnOffDemoMode,
      "Hide Sensitive Mail",
    ],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "demo-mode-enabled",
      enabled: enUS.mail.commandLabels.turnOffDemoMode,
      disabled: enUS.mail.commandLabels.turnOnDemoMode,
    },
  }),
  command({
    id: "settings.toggle-quick-tips",
    label: "Quick Tips",
    aliases: ["Enable Quick Tips", "Disable Quick Tips"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["toggle-state-known"],
    toggleLabels: {
      when: "quick-tips-enabled",
      enabled: "Disable Quick Tips",
      disabled: "Enable Quick Tips",
    },
  }),
  command({
    id: "mail.copy-current-location",
    ranking: {
      contextualDefaultScores: [{ condition: "thread-pane-view", score: 4.31 }],
    },
    label: "Copy Private Link to Current Location",
    aliases: ["Copy Private URL", "Copy Location"],
    shortcutHints: ["Control /"],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
  }),
  ...(
    [
      [
        "mail.toggle-message-header",
        "Expand / collapse Message header",
        "Shift+H",
      ],
      ["mail.toggle-current-message", "Expand / collapse current Message", "O"],
      ["mail.toggle-all-messages", "Expand / collapse all Messages", "Shift+O"],
    ] as const
  ).map(([id, label, shortcut]) =>
    command({
      id,
      label,
      aliases: [],
      shortcutHints: [shortcut],
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
      context: { selectedThread: "one" },
      visibleWhen: ["thread-pane"],
    }),
  ),
  command({
    // re-reads the provider calendar for every mounted window.
    id: "calendar.force-sync",
    label: "Developer: Force Calendar Sync",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
  }),
  command({
    id: "mail.developer-baseline-grid",
    label: "Developer: Baseline Grid",
    aliases: ["Baseline Grid"],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
  }),
  ...[
    {
      id: "compose.change-to",
      label: "Change To",
      aliases: [],
      shortcutHints: ["⌘⇧O"],
    },
    {
      id: "compose.change-cc",
      label: "Change CC",
      aliases: ["Add CC"],
      shortcutHints: ["⌘⇧C"],
      ranking: { operativeWord: "cc" },
    },
    {
      id: "compose.change-bcc",
      label: "Change BCC",
      aliases: ["Add BCC"],
      shortcutHints: ["⌘⇧B"],
      ranking: { operativeWord: "bcc" },
    },
    {
      id: "compose.change-from",
      label: "Change From",
      aliases: ["Change Alias", "Change Aliases"],
      shortcutHints: ["⌘⇧F"],
    },
    {
      id: "compose.change-subject",
      label: "Change Subject",
      aliases: ["Edit Subject"],
      shortcutHints: ["⌘⇧S"],
    },
  ].map((entry) =>
    command({
      ...entry,
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
      context: { draft: "open", permissions: ["draft.write"] },
    }),
  ),
  command({
    id: "compose.remove-external-recipients",
    label: "Remove External Recipients",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["draft-has-external-recipient"],
    context: { draft: "open", permissions: ["draft.write"] },
  }),
  command({
    id: "compose.remove-internal-recipients",
    label: "Remove Internal Recipients",
    aliases: [],
    shortcutHints: [],
    group: null,
    order: "relevance-ranked",
    availability: "enabled",
    disabledReason: null,
    visibleWhen: ["draft-has-internal-recipient"],
    context: { draft: "open", permissions: ["draft.write"] },
  }),
  ...[
    {
      id: "compose.send-later",
      label: "Send Later",
      aliases: ["Schedule", "Delayed Send", "Delay Send"],
      shortcutHints: ["⌘⇧L"],
      visibleWhen: ["draft-not-snippet"] as const,
    },
    {
      id: "compose.insert-image",
      label: "Insert Image",
      aliases: ["Attach Image"],
      shortcutHints: [],
      visibleWhen: [] as const,
    },
    {
      id: "compose.send-and-mark-done",
      label: "Send & Mark Done",
      aliases: ["Send and Mark Done", "Send + Mark Done"],
      shortcutHints: ["⌘⇧↵"],
      visibleWhen: ["draft-not-snippet"] as const,
    },
  ].map((entry) =>
    command({
      ...entry,
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
      context: { draft: "open", permissions: ["draft.write"] },
    }),
  ),
  ...CALENDAR_EVENT_COMMAND_INPUTS.map((entry) =>
    command({
      ...entry,
      group: null,
      order: "relevance-ranked",
      availability: "enabled",
      disabledReason: null,
      visibleWhen: ["calendar-event-editor-open"],
    }),
  ),
] as const satisfies readonly MailCommandDefinition[];

// One row per recipient domain, not a registry row: resolveMailCommands
// expands this template into `compose.remove-domain-recipients:<domain>` rows.
const REMOVE_DOMAIN_RECIPIENTS_TEMPLATE = command({
  id: "compose.remove-domain-recipients",
  label: "Remove Recipients from",
  aliases: [],
  shortcutHints: [],
  group: null,
  order: "relevance-ranked",
  availability: "enabled",
  disabledReason: null,
  context: { draft: "open", permissions: ["draft.write"] },
});

const REMOVE_DOMAIN_RECIPIENTS_ID = REMOVE_DOMAIN_RECIPIENTS_TEMPLATE.id;

export function removeDomainRecipientsId(domain: string) {
  return `${REMOVE_DOMAIN_RECIPIENTS_ID}:${domain}`;
}

export type MailCommandId = (typeof MAIL_COMMAND_REGISTRY)[number]["id"];

export type MailCommandEligibilityContext = {
  platform?: "mac" | "other";
  threadPaneView?: boolean;
  draftOpen: boolean;
  draftEmpty: boolean;
  selectedDraftCount?: number;
  selectedMessageCount: number;
  selectedThreadCount: number;
  multipleThreadsSelected?: boolean;
  focusedMessage: boolean;
  sharedThread: "none" | "unshared" | "shared" | "shared-by-current-user";
  capabilities: readonly string[];
  permissions: readonly string[];
  syntheticData: boolean;
  knowledgeBase?: boolean;
  demoAccount?: boolean;
  nativePdfExport?: boolean;
  readOnlyDraft?: boolean;
  calendarWeekView?: boolean;
  emailNotificationsEnabled?: boolean;
  theme?: "light" | "dark" | "system";
  declinedEventsVisible?: boolean;
  calendarWeekendsVisible?: boolean;
  threadListView?: boolean;
  microsoftProvider?: boolean;
  selectedSenderEmail?: string;
  selectedSenderDomain?: string;
  selectedSenderDomainCanBeBlocked?: boolean;
  unsubscribeAvailable?: boolean;
  phishingReportingAvailable?: boolean;
  selectedThreadIsSnippet?: boolean;
  focusedMessageIsSnippet?: boolean;
  focusedMessageHasAttachments?: boolean;
  selectedThreadHasSubject?: boolean;
  selectedActionLabel?: string;
  draftIsSnippet?: boolean;
  snippetsView?: boolean;
  draftPoppedOut?: boolean;
  /** Mode of the open calendar event editor; absent when none is open. */
  calendarEventEditor?: "create" | "edit" | null;
  draftHasExternalRecipients?: boolean;
  draftHasInternalRecipients?: boolean;
  draftRecipientDomains?: readonly string[];
  draftShared?: boolean;
  draftOriginalAttachmentCount?: number;
  selectedThreadHasAction?: boolean;
  selectedThreadsAllUnread?: boolean;
  selectedThreadsAllDone?: boolean;
  selectedThreadsAllStarred?: boolean;
  selectedThreadsAllMuted?: boolean;
  selectedThreadsAllTrashed?: boolean;
  selectedThreadsAllSpam?: boolean;
  selectedThreadReminderCount?: number;
  selectedThreadsExactSelection?: boolean;
  selectedThreadIsImportant?: boolean;
  selectedThreadIsOther?: boolean;
  unifiedInbox?: boolean;
  filteringAvailable?: boolean;
  filterUnreadAvailable?: boolean;
  filterStarredAvailable?: boolean;
  filterImportantAvailable?: boolean;
  filterNoReplyAvailable?: boolean;
  recentOpensAvailable?: boolean;
  isTeamMember?: boolean;
  selectedThreadCanRsvp?: boolean;
  animatedImagesEnabled?: boolean;
  backtickAsEscapeEnabled?: boolean;
  sendAndDoneEnabled?: boolean;
  rsvpAndDoneEnabled?: boolean;
  commentBarHidden?: boolean;
  convertHyphenToBulletsEnabled?: boolean;
  senderFullNamesEnabled?: boolean;
  readStatusesDisabled?: boolean;
  recentOpensDisabled?: boolean;
  teamReplyIndicatorsDisabled?: boolean;
  quickTipsEnabled?: boolean;
  demoModeEnabled?: boolean;
  autocorrectEnabled?: boolean;
  autocompleteEnabled?: boolean;
};

export const DEFAULT_MAIL_COMMAND_CONTEXT: MailCommandEligibilityContext = {
  draftOpen: false,
  draftEmpty: true,
  selectedMessageCount: 0,
  selectedThreadCount: 0,
  focusedMessage: false,
  sharedThread: "none",
  capabilities: [],
  permissions: [],
  syntheticData: false,
  theme: "light",
};

function satisfiesSelection(
  requirement: MailCommandSelectionRequirement,
  count: number,
) {
  switch (requirement) {
    case "any":
      return true;
    case "one":
      return count === 1;
    case "one-or-more":
      return count > 0;
  }
}

function satisfiesContextRequirements(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext,
) {
  const { context } = definition;
  if (context.syntheticDataOnly && !state.syntheticData) {
    return false;
  }
  if (context.draft === "open" && !state.draftOpen) {
    return false;
  }
  if (context.draft === "non-empty" && (!state.draftOpen || state.draftEmpty)) {
    return false;
  }
  if (
    !satisfiesSelection(context.selectedMessage, state.selectedMessageCount) ||
    !satisfiesSelection(context.selectedThread, state.selectedThreadCount)
  ) {
    return false;
  }
  if (context.focusedMessage && !state.focusedMessage) {
    return false;
  }
  if (
    context.sharedThread === "shared" &&
    state.sharedThread !== "shared" &&
    state.sharedThread !== "shared-by-current-user"
  ) {
    return false;
  }
  if (
    context.sharedThread === "shared-by-current-user" &&
    state.sharedThread !== "shared-by-current-user"
  ) {
    return false;
  }
  if (
    !context.capabilities.every((capability) =>
      state.capabilities.includes(capability),
    )
  ) {
    return false;
  }
  if (
    !context.permissions.every((permission) =>
      state.permissions.includes(permission),
    )
  ) {
    return false;
  }
  return true;
}

// Each wired list filter has its own view eligibility (drafts/compose, the
// Important/Other splits, starred-folder state). The rule keeps one name so
// the metadata stays stable, but it resolves per command.
function filterCommandAvailable(
  id: string,
  state: MailCommandEligibilityContext,
) {
  switch (id) {
    case "mail.filter-unread":
      return state.filterUnreadAvailable === true;
    case "mail.filter-starred":
      return state.filterStarredAvailable === true;
    case "mail.filter-important":
      return state.filterImportantAvailable === true;
    case "mail.filter-no-reply":
      return state.filterNoReplyAvailable === true;
    case "mail.filter-conversations":
      // The chooser is offered wherever any of its filters can be toggled.
      return (
        state.filterUnreadAvailable === true ||
        state.filterStarredAvailable === true ||
        state.filterImportantAvailable === true ||
        state.filterNoReplyAvailable === true
      );
    default:
      return state.filteringAvailable === true;
  }
}

function satisfiesVisibilityRules(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext,
) {
  return definition.visibleWhen.every((rule) => {
    switch (rule) {
      case "not-knowledge-base":
        return !state.knowledgeBase;
      case "not-demo-account":
        return !state.demoAccount;
      case "thread-pane":
        return state.selectedThreadCount > 0;
      case "draft-pane":
        return state.draftOpen;
      case "discardable-drafts":
        return state.draftOpen || (state.selectedDraftCount ?? 0) > 0;
      case "draft-not-snippet":
        return state.draftIsSnippet !== true;
      case "draft-popped-out":
        return state.draftPoppedOut === true;
      case "snippets-view":
        return state.snippetsView === true;
      case "calendar-event-editor-open":
        return state.calendarEventEditor != null;
      case "draft-has-external-recipient":
        return state.draftHasExternalRecipients === true;
      case "draft-has-internal-recipient":
        return state.draftHasInternalRecipients === true;
      case "not-read-only-draft":
        return !state.readOnlyDraft;
      case "native-pdf-export":
        return !!state.nativePdfExport;
      case "calendar-week-view":
        return !!state.calendarWeekView;
      case "not-calendar-week-view":
        return !state.calendarWeekView;
      case "thread-list":
        return !!state.threadListView;
      case "microsoft-provider":
        return !!state.microsoftProvider;
      case "theme-not-dark":
        return state.theme !== "dark";
      case "theme-not-light":
        return state.theme !== "light";
      case "sender-email-available":
        return !!state.selectedSenderEmail?.trim();
      case "sender-domain-available":
        return (
          !!state.selectedSenderDomain?.trim() &&
          state.selectedSenderDomainCanBeBlocked === true
        );
      case "unsubscribe-available":
        return state.unsubscribeAvailable === true;
      case "phishing-reporting-available":
        return state.phishingReportingAvailable === true;
      case "selected-thread-not-snippet":
        return state.selectedThreadIsSnippet === false;
      case "focused-message-not-snippet":
        return state.focusedMessageIsSnippet === false;
      case "focused-message-has-attachments":
        return state.focusedMessageHasAttachments === true;
      case "selected-thread-has-subject":
        return state.selectedThreadHasSubject === true;
      case "selected-thread-has-action":
        return state.selectedThreadHasAction === true;
      case "selected-threads-all-unread":
        return state.selectedThreadsAllUnread === true;
      case "selected-threads-not-all-unread":
        return state.selectedThreadsAllUnread === false;
      case "selected-threads-all-starred":
        return state.selectedThreadsAllStarred === true;
      case "selected-threads-not-all-starred":
        return state.selectedThreadsAllStarred === false;
      case "selected-threads-star-state-known":
        return typeof state.selectedThreadsAllStarred === "boolean";
      case "selected-threads-read-state-known":
        return typeof state.selectedThreadsAllUnread === "boolean";
      case "selected-threads-done-state-known":
        return typeof state.selectedThreadsAllDone === "boolean";
      case "selected-threads-mute-state-known":
        return typeof state.selectedThreadsAllMuted === "boolean";
      case "selected-threads-trash-state-known":
        return typeof state.selectedThreadsAllTrashed === "boolean";
      case "selected-threads-spam-state-known":
        return typeof state.selectedThreadsAllSpam === "boolean";
      case "selected-thread-has-reminder":
        return (state.selectedThreadReminderCount ?? 0) > 0;
      case "selected-threads-exact-selection":
        return state.selectedThreadsExactSelection === true;
      case "not-microsoft-provider":
        return !state.microsoftProvider;
      case "unified-inbox-disabled":
        return state.unifiedInbox === false;
      case "selected-thread-not-important":
        return state.selectedThreadIsImportant === false;
      case "selected-thread-not-other":
        return state.selectedThreadIsOther === false;
      case "filter-view-available":
        return filterCommandAvailable(definition.id, state);
      case "read-status-state-known":
        return typeof state.readStatusesDisabled === "boolean";
      case "recent-opens-available":
        return state.recentOpensAvailable === true;
      case "team-member":
        return state.isTeamMember === true;
      case "selected-thread-can-rsvp":
        return state.selectedThreadCanRsvp === true;
      case "toggle-state-known":
        return toggleStateKnown(definition.toggleLabels?.when, state);
    }
  });
}

const COMMAND_LAB_BY_ID: Record<string, MailLabId> = {
  "assistant.write-with-ai": "writeWithAi",
  "mail.get-me-to-zero": "triageDialogs",
  "settings.bulk-actions": "triageDialogs",
  "settings.auto-bcc": "autoBcc",
  "settings.auto-archive": "autoRules",
  "settings.out-of-office": "outOfOffice",
  "settings.calendar": "calendar",
  "settings.scheduling": "calendar",
  "settings.toggle-read-statuses": "readStatuses",
  "settings.toggle-quick-tips": "quickTips",
  "settings.downloads": "extraSettingsSections",
  "mail.share-conversation": "sharing",
  "mail.copy-shared-link": "sharing",
  "mail.stop-sharing": "sharing",
  "mail.unsubscribe": "senderControls",
  "mail.unsubscribe-mark-done-all": "senderControls",
  "mail.unsubscribe-trash-all": "senderControls",
  "mail.block-sender": "senderControls",
  "mail.block-domain": "senderControls",
  "mail.view-raw-data": "copyCommands",
  "mail.print": "copyCommands",
  "mail.save-as-pdf": "copyCommands",
};

function commandLab(id: string): MailLabId | null {
  const exact = COMMAND_LAB_BY_ID[id];
  if (exact) return exact;
  if (id === "mail.copy-private-link" || id === "mail.copy-current-location")
    return null;
  if (id === "events.create-empty") return null;
  if (id.startsWith("snippets.")) return "snippets";
  if (id.startsWith("calendar.") || id.startsWith("events.")) return "calendar";
  if (id.startsWith("mail.rsvp-")) return "calendar";
  if (id.startsWith("mail.copy-")) return "copyCommands";
  if (id.startsWith("compose.pop-out")) return "popoutAndCelebration";
  return null;
}

function isCommandLabEnabled(id: string) {
  const lab = commandLab(id);
  return lab === null || isMailLabEnabled(lab);
}

export function isMailCommandEligible(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext,
) {
  if (!isCommandLabEnabled(definition.id)) return false;
  if (
    definition.availability === "disabled" ||
    (definition.availability === "sample-only" && !state.syntheticData)
  ) {
    return false;
  }
  return (
    satisfiesVisibilityRules(definition, state) &&
    satisfiesContextRequirements(definition, state)
  );
}

/**
 * Whether a command is available at all, from the registry's own
 * `availability` declaration. A surface that advertises a shortcut (the
 * footer's calendar legend) uses this so it never shows a keycap for an
 * operation the app cannot run.
 */
export function isMailCommandEnabled(id: MailCommandId) {
  return MAIL_COMMAND_REGISTRY.some(
    (entry) =>
      entry.id === id &&
      entry.availability === "enabled" &&
      isCommandLabEnabled(entry.id),
  );
}

export function resolveMailCommandLabel(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext = DEFAULT_MAIL_COMMAND_CONTEXT,
) {
  if (definition.dynamicLabel === "draft-pop-out-search") {
    return state.draftPoppedOut ? "Search" : definition.label;
  }
  if (definition.dynamicLabel === "discard-drafts-action") {
    return !state.draftOpen && (state.selectedDraftCount ?? 0) > 1
      ? "Discard Drafts"
      : definition.label;
  }
  if (definition.dynamicLabel === "selected-sender") {
    const sender = state.selectedSenderEmail?.trim();
    return sender ? `Block Sender: ${sender}` : definition.label;
  }
  if (
    definition.dynamicLabel === "unsubscribe-mark-done-sender" ||
    definition.dynamicLabel === "unsubscribe-trash-sender"
  ) {
    const sender = state.selectedSenderEmail?.trim();
    return sender ? `${definition.label} from ${sender}` : definition.label;
  }
  if (definition.dynamicLabel === "selected-domain") {
    const domain = state.selectedSenderDomain?.trim();
    return domain ? `Block Domain: ${domain}` : definition.label;
  }
  if (definition.dynamicLabel === "read-action") {
    return state.selectedThreadsAllUnread ? "Mark Read" : "Mark Unread";
  }
  if (definition.dynamicLabel === "star-action") {
    if (state.selectedThreadsAllStarred) {
      return state.microsoftProvider ? "Unflag" : "Unstar";
    }
    return state.microsoftProvider ? "Flag" : "Star";
  }
  if (definition.dynamicLabel === "mute-action") {
    return state.selectedThreadsAllMuted ? "Unmute" : "Mute";
  }
  if (definition.dynamicLabel === "done-action") {
    return state.selectedThreadsAllDone ? "Mark not Done" : "Mark Done";
  }
  if (definition.dynamicLabel === "reminder-action") {
    return (state.selectedThreadReminderCount ?? 0) > 1
      ? "Remove Reminders"
      : "Remove Reminder";
  }
  if (definition.dynamicLabel === "trash-action") {
    if (state.selectedThreadsAllTrashed) return "Remove from Trash";
    return state.microsoftProvider ? "Delete" : "Trash";
  }
  if (definition.dynamicLabel === "spam-action") {
    if (state.microsoftProvider) {
      return state.selectedThreadsAllSpam ? "Mark not Junk" : "Mark Junk";
    }
    return state.selectedThreadsAllSpam ? "Mark not Spam" : "Mark Spam";
  }
  if (definition.dynamicLabel === "selected-action") {
    return state.selectedActionLabel?.trim() || definition.label;
  }
  if (definition.dynamicLabel === "rsvp-yes") {
    return `RSVP: Yes${state.rsvpAndDoneEnabled && !state.selectedThreadsAllDone ? " and Mark Done" : ""}`;
  }
  if (definition.dynamicLabel === "rsvp-maybe") {
    return `RSVP: Maybe${state.rsvpAndDoneEnabled && !state.selectedThreadsAllDone ? " and Mark Done" : ""}`;
  }
  if (definition.dynamicLabel === "rsvp-no") {
    return `RSVP: No${state.rsvpAndDoneEnabled && !state.selectedThreadsAllDone ? " and Mark Done" : ""}`;
  }
  if (definition.id === "mail.filter-conversations") {
    return state.microsoftProvider
      ? "Filter Unread Conversations"
      : "Filter Conversations";
  }
  if (definition.toggleLabels) {
    const isEnabled = toggleState(definition.toggleLabels.when, state);
    return isEnabled
      ? definition.toggleLabels.enabled
      : definition.toggleLabels.disabled;
  }
  return definition.label;
}

function toggleState(
  setting: NonNullable<MailCommandDefinition["toggleLabels"]>["when"],
  state: MailCommandEligibilityContext,
) {
  switch (setting) {
    case "email-notifications-enabled":
      return state.emailNotificationsEnabled;
    case "declined-events-visible":
      return state.declinedEventsVisible;
    case "calendar-weekends-visible":
      return state.calendarWeekendsVisible;
    case "animated-images-enabled":
      return state.animatedImagesEnabled;
    case "backtick-as-escape-enabled":
      return state.backtickAsEscapeEnabled;
    case "send-and-done-enabled":
      return state.sendAndDoneEnabled;
    case "rsvp-and-done-enabled":
      return state.rsvpAndDoneEnabled;
    case "comment-bar-hidden":
      return state.commentBarHidden;
    case "convert-hyphen-to-bullets":
      return state.convertHyphenToBulletsEnabled;
    case "sender-full-names-enabled":
      return state.senderFullNamesEnabled;
    case "read-statuses-disabled":
      return state.readStatusesDisabled;
    case "recent-opens-disabled":
      return state.recentOpensDisabled;
    case "team-reply-indicators-disabled":
      return state.teamReplyIndicatorsDisabled;
    case "quick-tips-enabled":
      return state.quickTipsEnabled;
    case "demo-mode-enabled":
      return state.demoModeEnabled;
    case "autocorrect-enabled":
      return state.autocorrectEnabled;
    case "autocomplete-enabled":
      return state.autocompleteEnabled;
  }
}

function toggleStateKnown(
  setting:
    | NonNullable<MailCommandDefinition["toggleLabels"]>["when"]
    | undefined,
  state: MailCommandEligibilityContext,
) {
  return (
    setting !== undefined && typeof toggleState(setting, state) === "boolean"
  );
}

export type ResolvedMailCommand = {
  command: MailCommandDefinition;
  label: string;
  aliases: readonly string[];
  score: number;
  matchedAlias: string | null;
  eligible: boolean;
};

export function resolveMailCommandAliases(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext = DEFAULT_MAIL_COMMAND_CONTEXT,
) {
  if (definition.id === "settings.toggle-read-statuses") {
    return [
      state.readStatusesDisabled
        ? "Enable Read Receipts"
        : "Disable Read Receipts",
    ];
  }
  switch (definition.dynamicLabel) {
    case "read-action":
      return state.selectedThreadsAllUnread
        ? ["Mark as Read", "Toggle Read"]
        : ["Mark as Unread", "Toggle Read"];
    case "star-action":
      return state.microsoftProvider
        ? state.selectedThreadsAllStarred
          ? ["Unstar"]
          : ["Star"]
        : state.selectedThreadsAllStarred
          ? ["Remove Flag"]
          : ["Flag"];
    case "mute-action":
      return state.selectedThreadsAllMuted
        ? ["Stop Ignoring", "Follow"]
        : ["Ignore", "Unfollow"];
    case "done-action":
      return state.selectedThreadsAllDone
        ? ["Unarchive", "Move to Inbox"]
        : ["Archive"];
    case "reminder-action":
      return [];
    case "rsvp-yes":
      return ["Accept", "Going"];
    case "rsvp-maybe":
      return ["Tentative"];
    case "rsvp-no":
      return ["Decline", "Not going"];
    case "label-action":
      return state.microsoftProvider
        ? ["Add Label", "Remove Label", "Tag", "Remove Tag"]
        : [
            "Add Label",
            "Remove Label",
            "Create Label",
            "New Label",
            "Tag",
            "Create Tag",
            "Remove Tag",
          ];
    case "trash-action":
      if (state.selectedThreadsAllTrashed) return [];
      return state.microsoftProvider ? ["Trash"] : ["Delete"];
    case "spam-action":
      if (state.microsoftProvider) {
        return state.selectedThreadsAllSpam ? ["Mark not Spam"] : ["Mark Spam"];
      }
      return state.selectedThreadsAllSpam ? ["Mark not Junk"] : ["Mark Junk"];
    default:
      return definition.aliases;
  }
}

function resolveMailCommandShortcutHints(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext,
) {
  if (definition.id === "mail.copy-current-location") {
    return state.platform === "other" ? ["Alt /"] : ["Control /"];
  }
  if (definition.id === "calendar.open-day") {
    return state.draftOpen ? ["⌘⇧0"] : ["0"];
  }
  if (
    definition.id === "events.create-empty" &&
    state.capabilities.includes("calendar-ai")
  ) {
    return ["Shift B"];
  }
  return definition.shortcutHints;
}

export type MailCommandResolveOptions = {
  includeUnavailable?: boolean;
  localizeLabel?: (label: string, commandId: string) => string;
};

function normalized(value: string) {
  return value.trim().toLocaleLowerCase();
}

function foldForMatch(text: string) {
  return text.replace(/[\s-]/g, " ").replace(/[^\s]/g, (char) => {
    const lower = char.toLowerCase();
    return lower.length === char.length ? lower : lower.charAt(0);
  });
}

const COMMAND_WORD_BREAK = /[\s-]/;
const COMMAND_SYMBOLS = new Set('\\/_+.#"@[({&');

function matcherValueAt(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined)
    throw new RangeError("Command match index is outside the score table");
  return value;
}

export function matchScore(value: string, query: string): number {
  const normalizedQuery = query.replace(/\s+/g, " ");
  const candidate = foldForMatch(value);
  const needle = foldForMatch(normalizedQuery);
  if (needle.length > value.length * 2) return 0;
  const positions = new Map<string, number[]>();
  const words = [0];
  const symbols = [0];
  let wordCount = 0;
  let symbolCount = 0;

  for (let column = 0; column < value.length; column++) {
    const character = value.charAt(column);
    const folded = candidate.charAt(column);
    const matches = positions.get(folded) ?? [];
    matches.push(column);
    positions.set(folded, matches);
    wordCount += Number(COMMAND_WORD_BREAK.test(character));
    words.push(wordCount);
    symbolCount += Number(COMMAND_SYMBOLS.has(character));
    symbols.push(symbolCount);
  }

  const terminal = new Float64Array(value.length + 1).fill(0.99);
  terminal[value.length] = 1;
  let next = terminal;
  let afterNext = terminal;

  for (let row = needle.length - 1; row >= 0; row--) {
    const current = new Float64Array(value.length + 1);
    const expected = needle.charAt(row);
    const following = needle.charAt(row + 1);
    for (const match of positions.get(expected) ?? []) {
      const preceding = value.charAt(match - 1);
      const foldedPreceding = candidate.charAt(match - 1);
      const mayCorrectDuplicate =
        following === expected && foldedPreceding !== expected;
      const mayCorrectSwap = foldedPreceding === following;
      const caseWeight =
        value.charAt(match) === normalizedQuery.charAt(row) ? 1 : 0.9999;
      const suffixScore = matcherValueAt(next, match + 1);
      for (let cursor = 0; cursor <= match; cursor++) {
        let weight = suffixScore;
        if (cursor < match) {
          if (COMMAND_WORD_BREAK.test(preceding)) {
            weight *= 0.9;
            if (cursor > 0)
              weight *=
                0.999 **
                (matcherValueAt(words, match - 1) -
                  matcherValueAt(words, cursor));
          } else if (COMMAND_SYMBOLS.has(preceding)) {
            weight *= 0.8;
            if (cursor > 0)
              weight *=
                0.999 **
                (matcherValueAt(symbols, match - 1) -
                  matcherValueAt(symbols, cursor));
          } else {
            weight *= 0.3;
            if (cursor > 0) weight *= 0.999 ** (match - cursor);
          }
        }
        weight *= caseWeight;
        if (mayCorrectDuplicate || (mayCorrectSwap && weight < 0.1)) {
          weight = Math.max(weight, 0.1 * matcherValueAt(afterNext, match + 1));
        }
        current[cursor] = Math.max(matcherValueAt(current, cursor), weight);
      }
    }
    afterNext = next;
    next = current;
  }
  return matcherValueAt(next, 0);
}

function defaultScoreFor(
  definition: MailCommandDefinition,
  state: MailCommandEligibilityContext,
) {
  const contextual = definition.ranking.contextualDefaultScores.find(
    (entry) => {
      switch (entry.condition) {
        case "thread-pane-view":
          return state.threadPaneView === true;
        case "calendar-week-view":
          return !!state.calendarWeekView;
        case "calendar-not-week-view":
          return !state.calendarWeekView;
        case "selected-threads-all-unread":
          return state.selectedThreadsAllUnread === true;
        case "selected-threads-not-all-unread":
          return state.selectedThreadsAllUnread === false;
        case "selected-threads-all-done":
          return state.selectedThreadsAllDone === true;
        case "selected-threads-not-all-done":
          return state.selectedThreadsAllDone === false;
      }
    },
  );
  return contextual?.score ?? definition.ranking.defaultScore;
}

const MULTI_THREAD_COMMAND_IDS: ReadonlySet<string> = new Set([
  "mail.mark-read",
  "mail.mark-done",
  "mail.label",
  "mail.remove-from-label",
  "mail.remove-all-labels",
  "mail.move",
  "mail.remind-me",
  "mail.remove-reminder",
  "mail.star",
  "mail.mute",
  "mail.trash",
  "mail.spam",
  "mail.select-all",
  "mail.select-all-from-here",
  "settings.bulk-actions",
]);

export function resolveMailCommands(
  query: string,
  context: Partial<MailCommandEligibilityContext> = {},
  options: MailCommandResolveOptions = {},
): ResolvedMailCommand[] {
  const state = { ...DEFAULT_MAIL_COMMAND_CONTEXT, ...context };
  const needle = query.trim();
  const candidates: ResolvedMailCommand[] = [];

  const definitions: readonly MailCommandDefinition[] = [
    ...MAIL_COMMAND_REGISTRY,
    ...(state.draftRecipientDomains ?? []).map((domain) => ({
      ...REMOVE_DOMAIN_RECIPIENTS_TEMPLATE,
      id: removeDomainRecipientsId(domain),
      label: `Remove Recipients from ${domain}`,
    })),
  ];

  for (const commandDefinition of definitions) {
    if (!isCommandLabEnabled(commandDefinition.id)) continue;
    if (
      state.multipleThreadsSelected &&
      !MULTI_THREAD_COMMAND_IDS.has(commandDefinition.id)
    ) {
      continue;
    }
    if (!satisfiesVisibilityRules(commandDefinition, state)) {
      continue;
    }
    if (!satisfiesContextRequirements(commandDefinition, state)) {
      continue;
    }

    const eligible = isMailCommandEligible(commandDefinition, state);
    if (!eligible && !options.includeUnavailable) {
      continue;
    }

    let score = 0;
    let matchedAlias: string | null = null;
    const label = resolveMailCommandLabel(commandDefinition, state);
    const localizedLabel =
      options.localizeLabel?.(label, commandDefinition.id) ?? label;
    const aliases = resolveMailCommandAliases(commandDefinition, state);
    const shortcutHints = resolveMailCommandShortcutHints(
      commandDefinition,
      state,
    );
    const resolvedCommand =
      shortcutHints === commandDefinition.shortcutHints
        ? commandDefinition
        : {
            ...commandDefinition,
            shortcutHints,
            shortcutHint: shortcutHints[0] ?? null,
          };
    if (!needle) {
      score = defaultScoreFor(commandDefinition, state) ?? 0;
    } else {
      score = matchScore(label, needle);
      if (localizedLabel !== label) {
        score = Math.max(score, matchScore(localizedLabel, needle));
      }
      const operativeWord = commandDefinition.ranking.operativeWord;
      if (operativeWord) {
        score = Math.max(
          score,
          (score + matchScore(operativeWord, needle)) / 2,
        );
        if (normalized(operativeWord) === normalized(needle)) score *= 2;
      }
      for (const alias of aliases) {
        const aliasScore = matchScore(alias, needle);
        if (
          aliasScore > score &&
          !normalized(label).includes(normalized(needle)) &&
          !normalized(localizedLabel).includes(normalized(needle))
        ) {
          score = aliasScore;
          matchedAlias = alias;
        }
      }
      if (shortcutHints.some((hint) => normalized(hint) === normalized(needle)))
        score = 1;
      score *= commandDefinition.ranking.scoreScale;
      if (label.startsWith("Developer")) score /= 3;
      if (score <= 0.0015) {
        const groupAliasScore = Math.max(
          0,
          ...commandDefinition.ranking.groupAliases.map((alias) =>
            matchScore(alias, needle),
          ),
        );
        score = groupAliasScore > 0.0015 ? groupAliasScore / 2 : 0;
      }
    }

    if (
      score > 0 &&
      (!needle ||
        score > 0.0015 ||
        commandDefinition.ranking.groupAliases.some(
          (alias) => matchScore(alias, needle) > 0.0015,
        ))
    ) {
      candidates.push({
        command: resolvedCommand,
        label,
        aliases,
        score,
        matchedAlias,
        eligible,
      });
    }
  }

  candidates.sort((left, right) => {
    if (!needle) {
      if (left.command.ranking.follows.includes(right.command.id)) return 1;
      if (right.command.ranking.follows.includes(left.command.id)) return -1;
    }
    if (left.score !== right.score) {
      return right.score - left.score;
    }
    const leftWord = left.command.ranking.operativeWord;
    const rightWord = right.command.ranking.operativeWord;
    if (
      leftWord &&
      rightWord &&
      normalized(leftWord) !== normalized(rightWord)
    ) {
      const leftIncludes = normalized(needle).includes(normalized(leftWord));
      const rightIncludes = normalized(needle).includes(normalized(rightWord));
      if (leftIncludes !== rightIncludes) {
        return leftIncludes ? -1 : 1;
      }
    }
    const leftDefault = left.command.ranking.defaultScore ?? 0;
    const rightDefault = right.command.ranking.defaultScore ?? 0;
    if (leftDefault && rightDefault && leftDefault !== rightDefault) {
      return rightDefault - leftDefault;
    }
    return (
      left.command.ranking.insertionOrder - right.command.ranking.insertionOrder
    );
  });
  if (!needle) return candidates;

  const byId = new Map(
    candidates.map((candidate) => [candidate.command.id, candidate]),
  );
  const ordered: ResolvedMailCommand[] = [];
  function append(candidate: ResolvedMailCommand) {
    if (!byId.delete(candidate.command.id)) return;
    for (const predecessorId of candidate.command.ranking.follows) {
      const predecessor = byId.get(predecessorId);
      if (predecessor) append(predecessor);
    }
    ordered.push(candidate);
  }
  for (const candidate of candidates) append(candidate);
  return ordered;
}
