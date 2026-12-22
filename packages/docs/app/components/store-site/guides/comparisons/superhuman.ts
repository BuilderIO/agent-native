import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhuman: GuideData = {
  slug: "superhuman",
  grid: {
    apps: ["Superhuman", "Agent-Native Mail"],
    rows: [
      {
        id: "m365",
        name: "Microsoft 365 accounts",
        values: ["verified", "missing"],
        note: "Superhuman works with Gmail and Microsoft 365. Agent-Native Mail connects to Gmail and Google Workspace only.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial"],
        note: "Superhuman has iPhone and Android apps. Agent-Native Mail has no phone app of its own, but it opens in a browser.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005778798605-Download-Superhuman-Mail",
          "https://mail.agent-native.com",
        ],
      },
      {
        id: "desktop",
        name: "Desktop app",
        values: ["verified", "partial"],
        note: "Superhuman has Mac and Windows apps. Agent-Native Mail opens inside the Agent-Native desktop app instead of having one to itself.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005778798605-Download-Superhuman-Mail",
          "https://www.agent-native.com/apps/mail/",
        ],
      },
      {
        id: "summaries",
        name: "Summaries of long conversations",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "opens",
        name: "See when someone opened your mail",
        values: ["verified", "missing"],
        note: "Agent-Native Mail has a read status setting, but it doesn’t track opens.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "gmail",
        name: "Gmail accounts",
        values: ["verified", "unknown"],
        note: "Agent-Native Mail is made for Gmail, but we haven’t connected an account to it yet.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "",
        ],
      },
      {
        id: "accounts",
        name: "All your accounts in one inbox",
        values: ["missing", "missing"],
        note: "You switch between accounts in both. Superhuman suggests keeping a tab open for each.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005722297229-Unified-Inbox-Workaround",
          "",
        ],
      },
      {
        id: "split",
        name: "Split inbox",
        values: ["verified", "verified"],
        note: "The picture on the Priority Inbox mod’s page shows Agent-Native Mail split into tabs.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://www.agent-native.com/apps/?tab=mods&mod=mail-priority-inbox",
        ],
      },
      {
        id: "keyboard",
        name: "Clear mail from the keyboard",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/mail", ""],
      },
      {
        id: "reminders",
        name: "Reminders if nobody replies",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "snippets",
        name: "Snippets for text you reuse",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "share",
        name: "Share a conversation and comment on it",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "auto-archive",
        name: "File unwanted mail automatically",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "block",
        name: "Unsubscribe and block senders",
        values: ["verified", "unknown"],
        note: "We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "auto-drafts",
        name: "Replies drafted before you open the message",
        values: ["partial", "missing"],
        note: "Superhuman needs its Business plan. Agent-Native Mail has a setting for this, but nothing writes the drafts yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "ask",
        name: "Ask questions about your mail",
        values: ["partial", "unknown"],
        note: "Superhuman needs its Business plan. We haven’t tried this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
    ],
  },
  feedback: [
    {
      name: "Superhuman",
      love: "**Clearing a full inbox in less time.** People credit Superhuman’s shortcuts and quick response.",
      miss: "**A price that’s easier to justify.** In iPhone and iPad reviews, people also report bugs and trouble cancelling or signing in.",
      quotes: [
        {
          text: "I’ve only ever been able to get to inbox zero using superhuman.",
          source: "Bluesky, January 2025",
          href: "https://bsky.app/profile/jonotron.ca/post/3lfp57bc2722r",
        },
        {
          text: "I like a lot about it, but it still has a few issues for a €33/month service.",
          source: "Bluesky, June 2026",
          href: "https://bsky.app/profile/rafapages.com/post/3mofx6gj4qs2z",
        },
        {
          text: "I’ve used superhuman for years and the redesign killed some of my favorite features.",
          source: "Apple App Store (iPhone and iPad), October 2026",
          href: "https://apps.apple.com/us/app/id1120837655?see-all=reviews",
        },
      ],
    },
  ],
  questions: [
    [
      "Does Agent-Native Mail work with Outlook?",
      "**No.** Agent-Native Mail connects to Gmail and Google Workspace accounts only. Superhuman works with Gmail and Microsoft 365.",
      "Accounts Superhuman supports",
      "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
    ],
    [
      "Will my Superhuman splits come with me?",
      "**No.** You rebuild them in Agent-Native Mail, one search at a time. Start with the two you use most. Let pending reminders and scheduled messages finish in Superhuman before you cancel.",
      "Try Agent-Native Mail",
      "https://mail.agent-native.com",
    ],
    [
      "Where does Agent-Native Mail keep my mail?",
      "**Your messages stay in Gmail.** Agent-Native Mail also keeps senders, subjects and preview lines on its own servers so your inbox opens sorted. Full messages are kept in your browser.",
      "How Google shares access with other apps",
      "https://support.google.com/accounts/answer/3466521?hl=en",
    ],
    [
      "Can I use both while I decide?",
      "**Yes.** Superhuman and Agent-Native Mail read the same Gmail account, so mail you archive in one leaves the inbox in the other. Try both for a week before you cancel Superhuman.",
      "Superhuman’s plans",
      "https://superhuman.com/plans/mail",
    ],
    [
      "Should I keep Superhuman for read receipts?",
      "**Yes, if you depend on them.** Agent-Native Mail doesn’t track opens. Treat any read receipt as a hint, because blocked images can hide an open and automatic scans can fake one.",
      "What Superhuman’s plans include",
      "https://superhuman.com/plans/mail",
    ],
  ],
};
