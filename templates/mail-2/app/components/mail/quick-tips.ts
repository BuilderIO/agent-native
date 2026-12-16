// Quick Tips bar: a persistent, context-aware shortcut bar at the bottom of the mail workspace. The
// content for each context and the context priority order live here. This module is pure so the
// priority order can be tested without mounting the bar.

export const MAIL_QUICK_TIPS_CONTEXTS = [
  "inbox-thread-list",
  "snippets-thread-list",
  "thread-list",
  "thread-message",
  "thread-message-done",
  "search-input",
  "search-results",
  "see-your-week",
  "create-calendar-event",
  "compose",
  "create-snippet",
  "sent-reply",
  "command-palette",
  "command-palette-reminder",
  "command-palette-in-syw",
  "command-palette-in-cce",
  "ai-home",
  "ai-sidebar",
  "unspecified",
] as const;

export type MailQuickTipsContext = (typeof MAIL_QUICK_TIPS_CONTEXTS)[number];

export type MailQuickTipPart =
  | { readonly kind: "text"; readonly key: string }
  | { readonly kind: "key"; readonly label: string }
  | { readonly kind: "keyword"; readonly label: string }
  | { readonly kind: "dot" };

const hit = (): MailQuickTipPart => ({
  kind: "text",
  key: "mail.quickTips.hit",
});
const key = (label: string): MailQuickTipPart => ({ kind: "key", label });
const word = (key: string): MailQuickTipPart => ({ kind: "text", key });
const keyword = (label: string): MailQuickTipPart => ({
  kind: "keyword",
  label,
});
const DOT: MailQuickTipPart = { kind: "dot" };

// Example commands are separated by a dot and each one is quoted: `Try: "search" · "remind me" ·
// "sent"`.
function tryWords(words: readonly string[]): readonly MailQuickTipPart[] {
  const parts: MailQuickTipPart[] = [word("mail.quickTips.try")];
  words.forEach((value, index) => {
    if (index > 0) parts.push(DOT);
    parts.push(keyword(value));
  });
  return parts;
}

const COMMAND_KEY = (): MailQuickTipPart[] => [
  { kind: "key", label: "⌘" },
  { kind: "key", label: "K" },
];

// Entries are listed in the same order as the contexts array above.
export const MAIL_QUICK_TIPS_CONTENT: Record<
  MailQuickTipsContext,
  readonly MailQuickTipPart[]
> = {
  "inbox-thread-list": [
    hit(),
    key("E"),
    word("mail.quickTips.toMarkDone"),
    DOT,
    key("H"),
    word("mail.quickTips.toSetReminder"),
    DOT,
    key("C"),
    word("mail.quickTips.toCompose"),
    DOT,
    key("/"),
    word("mail.quickTips.toSearch"),
    DOT,
    ...COMMAND_KEY(),
    word("mail.quickTips.forCommand"),
  ],
  "snippets-thread-list": [
    hit(),
    key("J"),
    word("mail.quickTips.toGoDown"),
    DOT,
    key("K"),
    word("mail.quickTips.toGoUp"),
    DOT,
    key("C"),
    word("mail.quickTips.toCreateSnippet"),
    DOT,
    key("/"),
    word("mail.quickTips.toSearch"),
  ],
  "thread-list": [
    hit(),
    key("J"),
    word("mail.quickTips.toGoDown"),
    DOT,
    key("K"),
    word("mail.quickTips.toGoUp"),
    DOT,
    key("/"),
    word("mail.quickTips.toSearch"),
  ],
  "thread-message": [
    hit(),
    key("E"),
    word("mail.quickTips.toMarkDone"),
    DOT,
    key("H"),
    word("mail.quickTips.toSetReminder"),
    DOT,
    key("enter"),
    word("mail.quickTips.toReplyAll"),
    DOT,
    ...COMMAND_KEY(),
    word("mail.quickTips.forCommand"),
  ],
  "thread-message-done": [
    hit(),
    key("shift"),
    key("E"),
    word("mail.quickTips.toMarkNotDone"),
    DOT,
    key("H"),
    word("mail.quickTips.toSetReminder"),
    DOT,
    key("enter"),
    word("mail.quickTips.toReplyAll"),
    DOT,
    ...COMMAND_KEY(),
    word("mail.quickTips.forCommand"),
  ],
  "search-input": [
    hit(),
    key("tab"),
    word("mail.quickTips.toComplete"),
    DOT,
    key("enter"),
    word("mail.quickTips.toSearch"),
  ],
  "search-results": [
    hit(),
    key("J"),
    word("mail.quickTips.toGoDown"),
    DOT,
    key("K"),
    word("mail.quickTips.toGoUp"),
    DOT,
    key("/"),
    word("mail.quickTips.toSearch"),
    DOT,
    key("enter"),
    word("mail.quickTips.toOpenThread"),
  ],
  "see-your-week": [
    hit(),
    key("="),
    word("mail.quickTips.forNextWeek"),
    DOT,
    key("-"),
    word("mail.quickTips.forPreviousWeek"),
    DOT,
    key("T"),
    word("mail.quickTips.forToday"),
    DOT,
    key("B"),
    word("mail.quickTips.toCreateEvent"),
  ],
  "create-calendar-event": [
    hit(),
    { kind: "key", label: "⌘" },
    { kind: "key", label: "enter" },
    word("mail.quickTips.toSaveEvent"),
    DOT,
    { kind: "key", label: "⌘" },
    { kind: "key", label: "shift" },
    { kind: "key", label: "," },
    word("mail.quickTips.toCancelEvent"),
    DOT,
    ...COMMAND_KEY(),
    word("mail.quickTips.toAddEventDetails"),
  ],
  compose: [
    hit(),
    { kind: "key", label: "⌘" },
    { kind: "key", label: "enter" },
    word("mail.quickTips.toSend"),
    DOT,
    { kind: "key", label: "⌘" },
    { kind: "key", label: "shift" },
    { kind: "key", label: "," },
    word("mail.quickTips.toDiscard"),
  ],
  "create-snippet": [
    hit(),
    { kind: "key", label: "⌘" },
    { kind: "key", label: "enter" },
    word("mail.quickTips.toSave"),
    DOT,
    { kind: "key", label: "⌘" },
    { kind: "key", label: "shift" },
    { kind: "key", label: "," },
    word("mail.quickTips.toDiscard"),
  ],
  "sent-reply": [
    hit(),
    key("E"),
    word("mail.quickTips.ifItsDone"),
    DOT,
    key("H"),
    word("mail.quickTips.toSetFollowUpReminder"),
  ],
  "command-palette": tryWords(["search", "remind me", "sent"]),
  "command-palette-reminder": tryWords(["8 am", "3 days", "aug 7"]),
  "command-palette-in-syw": tryWords([
    "create event",
    "calendar settings",
    "search",
  ]),
  "command-palette-in-cce": tryWords(["zoom link", "location", "description"]),
  "ai-home": [
    hit(),
    key("E"),
    word("mail.quickTips.toMarkDone"),
    DOT,
    key("#"),
    word("mail.quickTips.toRemove"),
  ],
  "ai-sidebar": [
    hit(),
    key("enter"),
    word("mail.quickTips.toSend"),
    DOT,
    key("esc"),
    word("mail.quickTips.toClose"),
    DOT,
    { kind: "key", label: "⌘" },
    { kind: "key", label: "shift" },
    { kind: "key", label: "J" },
    word("mail.quickTips.toStartNewChat"),
  ],
  unspecified: [],
};

export type MailQuickTipsCommandType =
  | "none"
  | "reminder"
  | "schedule"
  | "snooze"
  | "in-syw"
  | "in-cce";

export type MailQuickTipsState = {
  quickTipsEnabled: boolean;
  /**
   * The bar is hidden while the Inbox Zero celebration is showing.
   */
  atInboxZero: boolean;
  threadListFocused: boolean;
  threadOpen: boolean;
  threadDone: boolean;
  /** True only for the message pane's own reply focus (SENT_REPLY_RECENTLY). */
  sentReplyRecently: boolean;
  searchOpen: boolean;
  searchQuery: string;
  composeOpen: boolean;
  composeIsSnippet: boolean;
  commandOpen: boolean;
  commandType: MailQuickTipsCommandType;
  calendarOpen: boolean;
  calendarCreateOpen: boolean;
  aiSidebarOpen: boolean;
  aiHomeOpen: boolean;
  /** The focused list is the Inbox / Important / Other / a Split Inbox. */
  inboxList: boolean;
  /** The focused list is the Snippets label. */
  snippetList: boolean;
};

export type MailQuickTipsWorkspaceInput = {
  quickTipsEnabled: boolean;
  destination: string;
  threadId: string | null | undefined;
  threadDone: boolean;
  composeOpen: boolean;
  commandOpen: boolean;
  askAiOpen: boolean;
  searchOpen: boolean;
  queryText: string;
  calendarOpen: boolean;
  inboxList: boolean;
  snippetList: boolean;
  listKeyboardFocused: boolean;
  inboxComplete: boolean;
  filteredItemCount: number;
};

// Context comes from a single active focus region, so these flags are exclusive rather than
// independent: the search bar owns focus while it is open (until the list takes it back), and the
// command palette or Ask AI dock takes focus from an open thread. Keeping the mapping here, not in
// the component, makes the focus transitions testable without a running workspace.
export function mailQuickTipsStateFromWorkspace(
  input: MailQuickTipsWorkspaceInput,
): MailQuickTipsState {
  const inboxRegionFocused =
    input.destination === "mail" &&
    !input.threadId &&
    !input.composeOpen &&
    !input.commandOpen &&
    !input.askAiOpen;
  return {
    quickTipsEnabled: input.quickTipsEnabled,
    // The bar hides only at a settled Inbox Zero. An empty search, a filtered-out list, a
    // partial/loading/error page or a transient panel is not Inbox Zero.
    atInboxZero:
      input.inboxComplete &&
      inboxRegionFocused &&
      !input.searchOpen &&
      !input.queryText &&
      input.inboxList &&
      input.filteredItemCount === 0,
    threadListFocused:
      inboxRegionFocused && (!input.searchOpen || input.listKeyboardFocused),
    threadOpen:
      Boolean(input.threadId) &&
      !input.composeOpen &&
      !input.commandOpen &&
      !input.askAiOpen,
    threadDone: input.threadDone,
    sentReplyRecently: false,
    searchOpen: input.searchOpen,
    searchQuery: input.queryText,
    composeOpen: input.composeOpen,
    composeIsSnippet: false,
    commandOpen: input.commandOpen,
    commandType: "none",
    calendarOpen: input.calendarOpen,
    calendarCreateOpen: false,
    aiSidebarOpen: input.askAiOpen,
    aiHomeOpen: false,
    inboxList: input.inboxList,
    snippetList: input.snippetList,
  };
}

export function mailQuickTipsVisible(
  state: Pick<MailQuickTipsState, "quickTipsEnabled" | "atInboxZero">,
): boolean {
  return state.quickTipsEnabled && !state.atInboxZero;
}

// Priority is driven by a single focus region. While the command palette is open that region is
// `COMMAND`, so the palette wins over every other region (thread list, compose, open thread,
// search, calendar). After it: thread list first (search results inside it), then compose, message,
// search bar, See Your Week, calendar create, AI surfaces, else empty.
export function mailQuickTipsContext(
  state: MailQuickTipsState,
): MailQuickTipsContext {
  if (state.commandOpen) {
    switch (state.commandType) {
      case "reminder":
      case "schedule":
      case "snooze":
        return "command-palette-reminder";
      case "in-syw":
        return "command-palette-in-syw";
      case "in-cce":
        return "command-palette-in-cce";
      default:
        return "command-palette";
    }
  }
  if (state.threadListFocused) {
    if (state.searchOpen) return "search-results";
    if (state.inboxList) return "inbox-thread-list";
    if (state.snippetList) return "snippets-thread-list";
    return "thread-list";
  }
  if (state.composeOpen) {
    return state.composeIsSnippet ? "create-snippet" : "compose";
  }
  if (state.threadOpen) {
    if (state.sentReplyRecently) return "sent-reply";
    return state.threadDone ? "thread-message-done" : "thread-message";
  }
  if (state.searchOpen) return "search-input";
  if (state.calendarCreateOpen) return "create-calendar-event";
  if (state.calendarOpen) return "see-your-week";
  if (state.aiSidebarOpen) return "ai-sidebar";
  if (state.aiHomeOpen) return "ai-home";
  return "unspecified";
}
