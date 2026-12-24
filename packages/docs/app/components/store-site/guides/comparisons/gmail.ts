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
        values: ["partial", "unknown"],
        note: "Gmail’s phone app has an All inboxes view. On a computer, you switch between accounts. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/6078445?hl=en", ""],
      },
      {
        id: "search-mail",
        name: "Search your mail",
        values: ["verified", "unknown", "verified"],
        note: "Gmail searches by sender, by subject line and by words inside messages. We haven’t confirmed this in Agent-Native Mail. Thunderbird filters the open folder by sender, recipients, subject or body, and the same search can continue across all folders.",
        sources: [
          "https://support.google.com/mail/answer/7190?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/about3Pane.ftl",
        ],
      },
      {
        id: "attach-files",
        name: "Attach files",
        values: ["verified", "unknown", "verified"],
        note: "In Gmail you attach files when composing, and you can download attachments you receive. We haven’t confirmed this in Agent-Native Mail. Thunderbird attaches files while you write.",
        sources: [
          "https://support.google.com/mail/answer/6584?hl=en",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messengercompose/messengercompose.ftl",
        ],
      },
      {
        id: "reading-pane",
        name: "Read beside the message list",
        values: ["verified", "mod"],
        note: "In Gmail, turn on the reading pane in the Inbox settings. In Agent-Native Mail, there’s the Split Reading Pane mod. A published picture shows it, but we haven’t tried it.",
        sources: [
          "https://support.google.com/mail/answer/9499937?hl=en",
          "https://www.agent-native.com/apps/?tab=mods&mod=mail-split-pane",
        ],
        mod: "Split Reading Pane",
      },
      {
        id: "labels",
        name: "Labels",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/118708?hl=en", ""],
      },
      {
        id: "tabs",
        name: "Split up the inbox",
        values: ["verified", "verified"],
        note: "Gmail has set tabs such as Promotions and Social. Agent-Native Mail has an Add Split button for making your own.",
        sources: [
          "https://support.google.com/mail/answer/3094499?hl=en",
          "https://www.agent-native.com/apps/?tab=mods&mod=mail-split-pane",
        ],
      },
      {
        id: "rules",
        name: "Sort mail automatically",
        values: ["verified", "unknown"],
        note: "Gmail uses filters. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/6579?hl=en", ""],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/7622010?hl=en", ""],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/9214606?hl=en", ""],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "unknown"],
        note: "Gmail works offline in Chrome once you turn it on. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/1306849?hl=en", ""],
      },
      {
        id: "summaries",
        name: "Summaries of long conversations",
        values: ["verified", "unknown"],
        note: "Gmail summarizes long conversations for free in supported languages, with smart features turned on. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/16561387?hl=en", ""],
      },
      {
        id: "shortcuts",
        name: "Keyboard shortcuts",
        values: ["verified", "verified"],
        note: "Many Gmail shortcuts are off until you turn them on in Settings. Our listing says you can work through your inbox from the keyboard.",
        sources: [
          "https://support.google.com/mail/answer/6594?hl=en",
          "https://www.agent-native.com/apps/store/mail/",
        ],
      },
      {
        id: "share",
        name: "Share a conversation by link",
        values: ["partial", "unknown"],
        note: "We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/16385817?hl=en", ""],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "unknown"],
        note: "Gmail has its own Android and iPhone apps. We haven’t confirmed this in Agent-Native Mail.",
        sources: ["https://support.google.com/mail/answer/6078445?hl=en", ""],
      },
      {
        id: "address",
        name: "Keep your Gmail address",
        values: ["verified", "verified"],
        note: "Our Mail page says you can keep using your Gmail account.",
        sources: [
          "https://support.google.com/mail/answer/56256?hl=en",
          "https://www.agent-native.com/apps/mail/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Gmail",
      love: "**Labels, categories and a simple web page to work in.** Some people still call Gmail’s spam filter the best they’ve used.",
      miss: "**A calmer inbox.** Some people find Gmail’s layout confusing or dislike the AI prompts and ads. One says search has got worse.",
      quotes: [
        {
          text: "Also, Gmail actually blocks true spam, whereas nothing I tried on my shared-hosting server with SpamAssassin ever worked.",
          source: "Hacker News, April 2025",
          href: "https://news.ycombinator.com/item?id=43565325",
        },
      ],
    },
  ],
  questions: [
    [
      "Do I need a new email address?",
      "**No.** Agent-Native Mail is made for the Gmail account you already have. With your permission it can read your messages and attachments, send mail you write, and change labels and settings. You can take that access away in your Google Account.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "Will my Gmail filters still work?",
      "**They should, because they run in your Gmail account.** Our privacy policy says Agent-Native Mail can change Gmail settings, including filters. We haven’t tested filters with it, so check yours after you connect.",
      "How Gmail runs filters",
      "https://developers.google.com/workspace/gmail/api/guides/filter_settings",
    ],
    [
      "Can I turn off AI in Gmail?",
      "**Mostly, and you don’t need to switch apps to do it.** Turning off smart features in Google Workspace stops Gemini’s summaries and drafts. To stop suggested text as you write, turn off Smart Compose in Gmail’s own settings. Leave the wider smart features setting for Gmail, Chat and Meet on if you want to keep the Promotions and Social tabs.",
      "Gmail’s smart feature settings",
      "https://support.google.com/mail/answer/15604322?hl=en",
    ],
    [
      "Can I save a copy of my old Gmail messages?",
      "**Yes, with Google Takeout.** It gives you a download of your mail and leaves the originals in Gmail. Make one before you ever close a Google account.",
      "How to download your Google data",
      "https://support.google.com/accounts/answer/3024190?hl=en",
    ],
    [
      "Can I use Agent-Native Mail with Outlook or iCloud mail?",
      "**No.** The version live on December 23, 2026, connects only to Gmail. Gmail’s phone app can add Outlook, iCloud and Yahoo accounts, and Thunderbird can do it on a computer.",
      "Add another account in the Gmail app",
      "https://support.google.com/mail/answer/6078445?hl=en",
    ],
  ],
  takeaway:
    "**Try Agent-Native Mail if you want a different view of your Gmail inbox.** Stay in Gmail if you rely on its phone app or read your mail offline.",
  method:
    "We removed Gmail’s Development grade because blog posts, mobile updates and a limited rollout don’t give a complete web release record.\n\nGmail’s answers come from Google’s help pages. This page covers the newer Agent-Native Mail web app. We used its listing in Apps & Mods and published mod pictures. Anything we couldn’t confirm is marked unknown, and too much is unknown to grade its features yet. We make Agent-Native Mail.\n\nCompatibility doesn’t apply here. Both apps open the same mailbox, and neither has a file format of its own for another app to open.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Gmail.\n\nGmail is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
