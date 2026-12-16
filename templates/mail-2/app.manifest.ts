export default {
  id: "mail-2",
  displayName: "Mail",
  aliases: ["mail", "email"],
  routing: {
    domainSummary: "Email conversations and inbox",
    canonicalIntents: ["read mail", "open inbox"],
    entityNouns: ["email", "thread", "split"],
    negativeDisambiguators: [],
  },
  screens: {
    defaultLandingScreen: "inbox",
    definitions: {
      inbox: { show: { route: "/home" } },
      drafts: { show: { route: "/in/drafts" } },
      sent: { show: { route: "/in/sent" } },
      reminders: { show: { route: "/in/reminders" } },
      done: { show: { route: "/in/done" } },
      scheduled: { show: { route: "/in/scheduled" } },
      starred: { show: { route: "/in/starred" } },
      all: { show: { route: "/in/all" } },
      settings: { show: { route: "/settings" } },
    },
  },
  entities: {},
  viewPolicy: {
    background: "keep",
    query: "keep",
    navigate: "open",
    create: "reveal",
  } as const,
  suggestableCapabilities: [
    { type: "ai-split-filter" as const, action: "add-mail-split" },
  ],
  guide:
    "Use navigate to open a split; use list-mail-for-chat to read mail without changing the current view.",
};
