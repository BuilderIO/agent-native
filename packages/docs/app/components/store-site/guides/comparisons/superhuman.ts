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
        values: ["verified", "unknown"],
        note: "Superhuman works with Gmail and Microsoft 365. Our own pages only describe Agent-Native Mail for Gmail.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "unknown"],
        note: "Superhuman has iPhone and Android apps. We haven’t confirmed this in Agent-Native Mail yet.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005778798605-Download-Superhuman-Mail",
          "",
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
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "opens",
        name: "See when someone opened your mail",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail yet.",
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
        values: ["verified", "verified"],
        note: "Our Mail page says you can keep using your Gmail account.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "https://www.agent-native.com/apps/mail/",
        ],
      },
      {
        id: "accounts",
        name: "All your accounts in one inbox",
        values: ["missing", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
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
        values: ["verified", "verified"],
        note: "The Store listing says you can work through your inbox from the keyboard.",
        sources: [
          "https://superhuman.com/mail",
          "https://www.agent-native.com/apps/store/mail/",
        ],
      },
      {
        id: "reminders",
        name: "Reminders if nobody replies",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "snippets",
        name: "Snippets for text you reuse",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "share",
        name: "Share a conversation and comment on it",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "auto-archive",
        name: "File unwanted mail automatically",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "block",
        name: "Unsubscribe and block senders",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "auto-drafts",
        name: "Replies drafted before you open the message",
        values: ["partial", "unknown"],
        note: "Superhuman needs its Business plan. We haven’t confirmed this in Agent-Native Mail yet.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
      {
        id: "ask",
        name: "Ask questions about your mail",
        values: ["partial", "unknown"],
        note: "Superhuman needs its Business plan. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://superhuman.com/plans/mail", ""],
      },
    ],
  },
  feedback: [
    {
      name: "Superhuman",
      love: "**Speed and shortcuts.** One person says doing “absolutely everything” from the keyboard, in an app that responds so fast, makes a huge difference.",
      miss: "**A price that’s easier to justify.** One person stopped using it because of what it cost.",
      quotes: [
        {
          text: "The ability to do absolutely everything from the keyboard and being so responsive really makes a huge difference.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=23868917",
        },
        {
          text: "At the end I dropped it because of the price.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=25627119",
        },
      ],
    },
  ],
  questions: [
    [
      "Does Agent-Native Mail work with Outlook?",
      "**We haven’t confirmed that it does.** Our own pages only describe Agent-Native Mail for Gmail. Superhuman works with Gmail and Microsoft 365.",
      "Accounts Superhuman supports",
      "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
    ],
    [
      "Will my Superhuman splits come with me?",
      "**Don’t count on it.** We haven’t confirmed that your splits can come across. Check whether you can recreate the ones you rely on before you cancel.",
      "Try Agent-Native Mail",
      "https://mail.agent-native.com",
    ],
    [
      "What can Agent-Native Mail do with my mail?",
      "**Our privacy policy says our Mail app can read your messages and attachments, send mail you write, and change labels and Gmail settings, with your permission.** It doesn’t say which version it means. It says that information isn’t sold, used for ads or used to train general AI models. You can take the access away in your Google Account.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "Can I use both while I decide?",
      "**Both apps work with Gmail.** You can keep Superhuman while you decide whether Agent-Native Mail suits you.",
      "Superhuman’s plans",
      "https://superhuman.com/plans/mail",
    ],
    [
      "Should I keep Superhuman for read receipts?",
      "**Yes, if you depend on them.** We haven’t confirmed that Agent-Native Mail can track opens. Treat any read receipt as a hint, because the person you wrote to can block the tracking behind it.",
      "How Superhuman’s read statuses work",
      "https://help.superhuman.com/hc/en-us/articles/46005603745293-Read-Statuses-and-Recent-Opens-Feed",
    ],
  ],
  takeaway:
    "**Try Agent-Native Mail alongside Superhuman if you use Gmail and want a free inbox.** Keep Superhuman if you use Microsoft 365 or rely on read receipts.",
  method:
    "Superhuman’s answers come from its plans and help pages, and we haven’t used it. This page covers the newer Agent-Native Mail web app. We used its Store listing and published mod pictures. Anything we couldn’t confirm is marked unknown, and too much is unknown to grade Agent-Native Mail’s features yet. We make Agent-Native Mail. Compatibility doesn’t apply here. Both apps open the same mailbox, and neither has a file format of its own for another app to open.",
};
