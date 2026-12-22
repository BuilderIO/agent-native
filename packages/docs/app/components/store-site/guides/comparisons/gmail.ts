import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmail: GuideData = {
  slug: "gmail",
  grid: {
    apps: ["Gmail", "Agent-Native Mail"],
    rows: [
      {
        id: "accounts",
        name: "All your accounts in one inbox",
        values: ["partial", "missing"],
        note: "Gmail’s phone app has an All inboxes view. On a computer you open each account separately. Agent-Native Mail shows one account at a time, and you switch between them.",
        sources: ["https://support.google.com/mail/answer/6078445?hl=en", ""],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial"],
        note: "Gmail has its own Android and iPhone apps. Agent-Native Mail has no phone app of its own, but it opens in a phone’s browser. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/6078445?hl=en", ""],
      },
      {
        id: "reading-pane",
        name: "Read beside the message list",
        values: ["verified", "mod"],
        note: "In Gmail, turn on the reading pane in the Inbox settings. In Agent-Native Mail, add the Split Reading Pane mod.",
        sources: [
          "https://support.google.com/mail/answer/9499937?hl=en",
          "https://www.agent-native.com/apps/store/mail/",
        ],
        mod: "Split Reading Pane",
      },
      {
        id: "share",
        name: "Share a conversation by link",
        values: ["unknown", "verified"],
        note: "Agent-Native Mail can share a conversation by link, with comments, once you turn on Sharing in Settings. We haven’t found an answer for Gmail. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["", "https://mail.agent-native.com"],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "unknown"],
        note: "Gmail works offline in Chrome once you turn it on. We haven’t confirmed how Agent-Native Mail behaves without a connection.",
        sources: ["https://support.google.com/mail/answer/1306849?hl=en", ""],
      },
      {
        id: "address",
        name: "Keep your Gmail address",
        values: ["verified", "verified"],
        note: "Agent-Native Mail connects to your Google Account with your permission. You can remove its access in your Google settings. We checked Agent-Native Mail in its code, not by using it.",
        sources: [
          "https://support.google.com/accounts/answer/3466521?hl=en",
          "",
        ],
      },
      {
        id: "summaries",
        name: "Summaries of long conversations",
        values: ["verified", "partial"],
        note: "Gmail summarizes long conversations for free in supported languages, with smart features turned on. Agent-Native Mail needs an AI account, and you turn summaries on in Settings. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/16561387?hl=en", ""],
      },
      {
        id: "tabs",
        name: "Split up the inbox",
        values: ["verified", "verified"],
        note: "Gmail has set tabs such as Promotions and Social, and can show searches as extra sections on one screen. Agent-Native Mail gives any search a tab of its own. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/3094499?hl=en", ""],
      },
      {
        id: "rules",
        name: "Sort mail automatically",
        values: ["verified", "verified"],
        note: "Gmail uses filters. Agent-Native Mail takes rules in plain words, and your Gmail filters keep running too. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/6579?hl=en", ""],
      },
      {
        id: "labels",
        name: "Labels",
        values: ["verified", "verified"],
        note: "We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/118708?hl=en", ""],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "verified"],
        note: "Messages snoozed in Agent-Native Mail don’t appear in Gmail’s own Snoozed list. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/7622010?hl=en", ""],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "verified"],
        note: "We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/9214606?hl=en", ""],
      },
      {
        id: "shortcuts",
        name: "Keyboard shortcuts",
        values: ["verified", "verified"],
        note: "Gmail’s shortcuts are off until you switch them on in Settings. We checked Agent-Native Mail in its code, not by using it.",
        sources: ["https://support.google.com/mail/answer/6594?hl=en", ""],
      },
    ],
  },
  feedback: [
    {
      name: "Gmail",
      love: "**Labels, categories and a simple web page to work in.** Some people still call Gmail’s spam filter the best they’ve used.",
      miss: "**A calmer inbox.** People find Gmail’s layout confusing, say search has got worse and are tired of AI prompts and ads they can’t remove.",
      quotes: [
        {
          text: "Also, Gmail actually blocks true spam, whereas nothing I tried on my shared-hosting server with SpamAssassin ever worked.",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43565325",
        },
        {
          text: "I love Gmail labels and use them all the time. Many of my email threads have multiple labels and the kb shortcuts work well",
          source: "Bluesky, November 2026",
          href: "https://bsky.app/profile/justingarrison.com/post/3n2hvfz3pok2g",
        },
        {
          text: "I'm switching my email away from gmail because I hate that AI summarizes my emails for me.",
          source: "Bluesky, April 2026",
          href: "https://bsky.app/profile/smocarski.bsky.social/post/3mj6cj4mc3k2t",
        },
      ],
    },
  ],
  questions: [
    [
      "Do I need a new email address, and where is my mail kept?",
      "**You keep your Gmail address, and your messages stay in Gmail.** Agent-Native Mail also keeps senders, subjects and preview lines on its own servers so your inbox opens sorted. Full messages are kept in your browser, and drafts are normally saved to Gmail as you type. If you share a conversation or draft by link, Agent-Native’s servers keep a copy of its text.",
      "How Google shares access with other apps",
      "https://support.google.com/accounts/answer/3466521?hl=en",
    ],
    [
      "Will my Gmail filters still work?",
      "**Yes.** Google runs your Gmail filters before any app sees the message. Check for overlap before you add a rule in Agent-Native Mail, or the same newsletter may be labeled by one and archived by the other.",
      "How Gmail filters work",
      "https://support.google.com/mail/answer/6579?hl=en",
    ],
    [
      "Can I turn off AI in Gmail?",
      "**Mostly, and you don’t need to switch apps to do it.** Turning off smart features in Google Workspace stops Gemini’s summaries and drafts. A separate Gmail setting stops suggested text, but it also removes the Promotions and Social tabs. Agent-Native Mail has an AI assistant too, so moving there won’t end it.",
      "Gmail’s smart feature settings",
      "https://support.google.com/mail/answer/15604322?hl=en",
    ],
    [
      "Can I save a copy of my old Gmail messages?",
      "**Yes, with Google Takeout.** It gives you a download of your mail and leaves the originals in Gmail. You don’t need a copy to try Agent-Native Mail, but make one before you ever close a Google account.",
      "How to download your Google data",
      "https://support.google.com/accounts/answer/3024190?hl=en",
    ],
    [
      "Can I use Agent-Native Mail with Outlook or iCloud mail?",
      "**No.** Agent-Native Mail connects to Gmail and Google Workspace accounts only. Gmail’s phone app can add Outlook, iCloud and Yahoo accounts, and Thunderbird can do it on a computer.",
      "Add another account in the Gmail app",
      "https://support.google.com/mail/answer/6078445?hl=en",
    ],
  ],
  method: "Gmail’s 86 SiteJabber reviews are from 2007 to 2022.",
};
