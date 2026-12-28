import { superhumanTrial } from "../superhuman-mail";
import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhuman: GuideData = {
  trial: superhumanTrial,
  slug: "superhuman",
  grid: {
    apps: ["Superhuman", "Agent-Native Mail", "Thunderbird"],
    rows: [
      {
        id: "accounts",
        name: "All your accounts in one inbox",
        values: ["missing", "verified", "verified"],
        note: "Thunderbird’s Unified Folders mode brings accounts together in one list. Agent-Native Mail joins several Gmail accounts in one inbox. Superhuman takes several accounts, but in November 2025 its head of community wrote that it had no plans for a unified inbox.",
        sources: [
          "https://connect.superhuman.com/t/introducing-superhuman/57946/57",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/README.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "split",
        name: "Split inbox",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Mail has an Add Split button for making your own tabs. Thunderbird has no automatic groups. Its saved search folders and tags split mail into groups you set up.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://www.agent-native.com/apps/mods/mail-split-pane/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/virtualFolderProperties.ftl",
        ],
      },
      {
        id: "keyboard",
        name: "Clear mail from the keyboard",
        tested: [0],
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Mail’s code binds J and K or arrow keys to move through conversations, E to archive, R to reply and Enter to open. Thunderbird has shortcuts, including a button for its filter bar, but it is not built around clearing mail from the keyboard alone.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005701270541-Keyboard-Shortcuts-in-Superhuman-Mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/email/EmailList.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/about3Pane.ftl",
        ],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        tested: [0],
        values: ["verified", "verified", "missing"],
        note: "Agent-Native Mail snoozes a message until a time you pick. No snooze for a message was found in Thunderbird. You can archive it or leave it unread.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/i18n/en-US.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Mail sends later at a time you pick. Thunderbird’s Send Later saves a message to send later instead of sending it now. No pick-a-time option was found in the built-in app.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/email/SendLaterButton.test.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageSend.ftl",
        ],
      },
      {
        id: "reminders",
        name: "Reminders if nobody replies",
        tested: [0],
        values: ["verified", "missing", "missing"],
        note: "We found no remind-me-if-nobody-replies option in Agent-Native Mail. No remind-me-if-nobody-replies option was found in Thunderbird. Its reminders are for calendar events and for a forgotten attachment while you write.",
        sources: [
          "https://superhuman.com/plans/mail",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messengercompose/messengercompose.ftl",
        ],
      },
      {
        id: "auto-archive",
        name: "File unwanted mail automatically",
        values: ["verified", "verified", "verified"],
        note: "Agent-Native Mail files mail automatically with rules you describe in plain words, including archiving. Thunderbird’s filters can file new mail into folders as it arrives.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/README.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/filterEditor.ftl",
        ],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "missing", "verified"],
        note: "Agent-Native Mail needs a connection. We found no offline mode in it. Thunderbird can start offline and keeps copies of your mail on the computer.",
        sources: [
          "https://superhuman.com/plans/mail",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/preferences/offline.ftl",
        ],
      },
      {
        id: "snippets",
        name: "Snippets for text you reuse",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Mail has snippets you can drop into any reply. Thunderbird can save a message as a template and reply with that template. That reuses a whole message, not a snippet dropped into any reply.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/settings/SnippetsSection.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/searchWidgets.ftl",
        ],
      },
      {
        id: "block",
        name: "Unsubscribe and block senders",
        values: ["verified", "verified", "partial"],
        tested: [1, 2],
        note: "Agent-Native Mail offers Unsubscribe for mailing lists. We blocked a sender with “Report spam & block sender” using a simulated Gmail account on Linux. Thunderbird showed no Unsubscribe button on either newsletter we tried. You can block a sender with a filter.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/email/EmailThread.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageheader/headerFields.ftl",
        ],
      },
      {
        id: "summaries",
        name: "Summaries of long conversations",
        values: ["verified", "verified", "missing"],
        note: "Agent-Native Mail summarizes a conversation when you ask. No built-in written summaries were found in Thunderbird. Its Message Summary pane only lists the messages you selected.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/i18n/en-US.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/multimessageview.ftl",
        ],
      },
      {
        id: "ask",
        name: "Ask questions about your mail",
        values: ["partial", "verified", "missing"],
        note: "Superhuman needs its Business plan. Agent-Native Mail lets you ask its agent questions about your mail. No built-in way to ask questions about your mail was found in Thunderbird.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/i18n/en-US.ts",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "auto-drafts",
        name: "Replies drafted before you open the message",
        values: ["partial", "missing", "missing"],
        note: "Superhuman needs its Business plan. Agent-Native Mail drafts replies when you ask its agent. We found no drafts waiting before you open a message. No built-in replies drafted before you ask were found in Thunderbird.",
        sources: [
          "https://superhuman.com/plans/mail",
          "",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messengercompose/messengercompose.ftl",
        ],
      },
      {
        id: "opens",
        name: "See when someone opened your mail",
        values: ["verified", "verified", "partial"],
        note: "Agent-Native Mail can track opens and clicks on mail you send when you turn tracking on, off by default. Thunderbird can ask for a return receipt on every message, but that depends on the other person’s mail app sending one back.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005603745293-Read-Statuses-and-Recent-Opens-Feed",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/README.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/preferences/receipts.ftl",
        ],
      },
      {
        id: "share",
        name: "Share a conversation and comment on it",
        values: ["verified", "partial", "partial"],
        note: "Agent-Native Mail can copy a link to a conversation. We found no commenting on it. Thunderbird can copy a link to a message, but it opens in a mail app, not on a web page, and nobody can comment on it.",
        sources: [
          "https://superhuman.com/plans/mail",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/layout/AppLayout.tsx",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/base/content/msgHdrView.js",
        ],
      },
      {
        id: "gmail",
        name: "Gmail accounts",
        tested: [0],
        values: ["verified", "verified", "verified"],
        note: "We opened and searched a Gmail inbox in Superhuman. Agent-Native Mail also works with Gmail. Thunderbird connects to a Gmail account and shows its “All Mail” folder.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "https://www.agent-native.com/apps/mail/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "m365",
        name: "Microsoft 365 accounts",
        values: ["verified", "missing", "partial"],
        note: "Superhuman works with Gmail and Microsoft 365. The Agent-Native Mail version live on December 23, 2026, connects only to Gmail. You can set up a Microsoft 365 account in Thunderbird. We haven’t confirmed that sending works, so check that before you rely on it for work.",
        sources: [
          "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
          "https://www.agent-native.com/apps/mail/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountcreation/accountHub.ftl",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "missing", "partial"],
        note: "Thunderbird has an Android app, but its iPhone app is still being built. Superhuman has iPhone and Android apps. Agent-Native Mail has no phone app of its own.",
        sources: [
          "https://superhuman.com/apps/mail",
          "",
          "https://github.com/thunderbird/thunderbird-android/blob/fb74f0127de26d34b8ce0ea5897ed500ec32c389/README.md",
        ],
      },
      {
        id: "desktop",
        name: "Desktop app",
        values: ["verified", "partial", "verified"],
        note: "Superhuman has desktop apps for Mac and Windows. Agent-Native Mail opens inside the Agent-Native desktop app instead of having one to itself. Thunderbird is a desktop app for Windows, Mac and Linux.",
        sources: [
          "https://superhuman.com/apps/mail",
          "https://www.agent-native.com/apps/mail/",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountCentral.ftl",
        ],
      },
    ],
  },
  gridIntro:
    "Superhuman still owns the **fastest keyboard routine, follow-up reminders and built-in offline support** across Gmail, Microsoft 365 and mobile.\n\nAgent-Native Mail covers keyboard triage, split tabs, snooze, send later and AI summaries for Gmail in a browser, while Thunderbird adds free desktop offline mail and Microsoft 365 setup without a monthly fee.",
  feedback: [
    {
      name: "Superhuman",
      love: "**Speed and shortcuts.** One person says doing “absolutely everything” from the keyboard, in an app that responds so fast, makes a huge difference.",
      miss: "**A price that’s easier to justify.** One person stopped using it because of what it cost.",
      quotes: [
        {
          text: "The ability to do absolutely everything from the keyboard and being so responsive really makes a huge difference.",
          emphasis: "really makes a huge difference",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=23868917",
        },
        {
          text: "At the end I dropped it because of the price.",
          emphasis: "dropped it because of the price",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=25627119",
        },
      ],
    },
  ],
  questions: [
    [
      "Does Agent-Native Mail work with Outlook?",
      "**Agent-Native Mail doesn’t.** The version live on December 23, 2026, connects only to Gmail. Superhuman works with Gmail and Microsoft 365.",
      "Accounts Superhuman supports",
      "https://help.superhuman.com/hc/en-us/articles/46005777934733-Managing-Accounts",
    ],
    [
      "Will my Superhuman splits come with me?",
      "**Don’t count on it.** We haven’t confirmed that your splits can come across, so check whether you can recreate the ones you rely on.",
      "Try Agent-Native Mail",
      "https://mail.agent-native.com",
    ],
    [
      "What can Agent-Native Mail do with my mail?",
      "**Our privacy policy says our Mail app can read your messages and attachments, send mail you write, and change labels and Gmail settings, with your permission.** It doesn’t say which version it means. It says that information isn’t sold, used for ads or used to train general AI models.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "Can I use more than one while I decide?",
      "**All three work with Gmail.** You can keep Superhuman while you decide whether Thunderbird or Agent-Native Mail suits you.",
      "Superhuman’s plans",
      "https://superhuman.com/plans/mail",
    ],
    [
      "Should I keep Superhuman for read receipts?",
      "**Yes, if you depend on them.** Agent-Native Mail has a setting for tracking opens. It’s off by default, and we haven’t tried it. Treat any read receipt as a hint, because the person you wrote to can block the tracking behind it.",
      "How Superhuman’s read statuses work",
      "https://help.superhuman.com/hc/en-us/articles/46005603745293-Read-Statuses-and-Recent-Opens-Feed",
    ],
    [
      "Which one brings several accounts into one inbox?",
      "**Thunderbird and Agent-Native Mail both do.** Thunderbird’s Unified Folders groups accounts in one list, and Agent-Native Mail combines multiple Gmail accounts. Superhuman connects to several accounts, but its head of community wrote it has no plans for a unified inbox.",
      "Superhuman community thread",
      "https://connect.superhuman.com/t/introducing-superhuman/57946/57",
    ],
  ],
  takeaway:
    "**Try Thunderbird first** if you want a free desktop app that works offline, brings several accounts into one inbox, or needs to connect to Microsoft 365.\n\n**Try Agent-Native Mail beside your current app** if you use Gmail and want keyboard triage, split tabs, snooze and AI summaries in a browser without paying monthly.\n\n**Keep Superhuman** if you depend on its speed, follow-up reminders, read receipts, or iPhone and offline support all in one place.",
  method:
    "On December 27, 2026, we signed in to Superhuman and timed opening the inbox, opening a message and searching by subject. On December 28 we used eight sample messages in Superhuman to check search, keyboard shortcuts, labels and a reminder if nobody replied. We attached a text file to a draft and discarded it without sending. We used Superhuman’s help and plan pages for the remaining features. This page covers the newer Agent-Native Mail web app. We checked its public code in templates/mail, its listing in Apps & Mods and published mod pictures. On Linux we also tested sender blocking with a local stand-in for Gmail and checked two newsletters in Thunderbird 162.0. Anything we couldn’t confirm is marked unknown. We don’t grade an app’s features while the unknown ones could change its grade. We make Agent-Native Mail. Thunderbird’s answers come from its public code and release dates. For the pictures, we opened Thunderbird 153.9, its long-term release, on Linux with made-up mail and events. For that earlier photo session, we used no live account. In the later Linux test, Agent-Native Mail combined two simulated Gmail accounts in one inbox. Each app’s user feedback sources are listed with its reports. A user feedback grade needs 3 reports. Compatibility here means opening saved mail files (.eml and .mbox). All three apps can work with the same Gmail mailbox, so it only matters if you keep mail as files. We didn’t check attachment delivery.",
};
