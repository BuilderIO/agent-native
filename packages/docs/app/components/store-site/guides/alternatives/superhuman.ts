import { thunderbirdOrders } from "../clips";
import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhumanAlternatives: AlternativesGuide = {
  slug: "superhuman",
  credits: [
    {
      text: "Agent-Native Mail pictures: shown with our Priority Inbox and Unanswered questions mods.",
    },
    {
      text: "Thunderbird clip: our recording of an invented Orders folder - no real messages.",
    },
  ],
  lead: "**What are you paying for with Superhuman?** A keyboard-driven inbox, while Gmail or Microsoft 365 still holds your mail.",
  quickTake:
    "**Superhuman** for keyboard shortcuts at $25/mo billed yearly or $30 month to month, plus any mailbox fees. **Thunderbird** is free offline, with Unified Folders. **Agent-Native Mail** beside Gmail adds browser split tabs and snooze.",
  overview:
    "Thunderbird is the free desktop inbox, for Gmail and Microsoft 365 alike. Agent-Native Mail is the lighter web option for Gmail and still in alpha.\n\nIf you rely on Superhuman’s read receipts or keyboard routine, check those first.",
  original: {
    intro:
      "Superhuman is a paid mail app for Gmail and Microsoft 365 **built to clear your inbox from the keyboard**.",
    slides: [],
    review: {
      intro:
        "**Superhuman is built for people who want to clear their mail from the keyboard**, and its price is what drives some of them away.",
      good: [
        "**You rarely need the mouse.** Almost everything has a key. One person says doing “absolutely everything” that way makes a huge difference.",
        "**You can deal with mail in batches.** Split it into groups, and send a message away until the day you need it.",
        "**It works with Microsoft 365 too.** You can use Superhuman with a work account on Microsoft 365 as well as with Gmail.",
      ],
      bad: [
        "**It’s a lot to pay for email.** Starter is $30 a month, or $25 if you pay yearly, and there’s no free plan. Business adds automatic drafts and answers about your mail for $40 per person per month, or $33 per month billed yearly.",
        "**You still need a mailbox.** Superhuman connects to Gmail or Microsoft 365. If you pay for your mailbox, that bill continues.",
        "**No unified inbox across accounts.** Superhuman connects to several Gmail and Microsoft 365 accounts, but its head of community wrote that it has no plans to merge them into one inbox.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "really makes a huge difference",
          text: "The ability to do absolutely everything from the keyboard and being so responsive really makes a huge difference.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=23868917",
        },
        {
          kind: "bad",
          emphasis: "dropped it because of the price",
          text: "At the end I dropped it because of the price.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=25627119",
        },
      ],
      questions: [
        {
          q: "Can you rely on Superhuman without a connection?",
          a: "**On paper, yes.** Offline support is listed on every plan, Starter included. We haven’t tried it, so test it before a long flight.",
          sources: [
            ["Superhuman’s plans", "https://superhuman.com/plans/mail"],
          ],
        },
        {
          q: "How much calendar do you get in Superhuman?",
          a: "**The basics, right beside your mail.** You can see your day or week, create events and share booking links, and the events stay in your Google or Microsoft calendar.",
          sources: [
            ["Superhuman’s plans", "https://superhuman.com/plans/mail"],
            ["Superhuman’s website", "https://superhuman.com/mail"],
          ],
        },
        {
          q: "Can Superhuman put all your accounts in one inbox?",
          a: "**No.** You can connect multiple Gmail and Microsoft 365 accounts and switch between them, but in November 2025 Superhuman’s head of community wrote that it had no plans for a unified inbox.",
          sources: [
            [
              "Superhuman community thread",
              "https://connect.superhuman.com/t/introducing-superhuman/57946/57",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    thunderbird: {
      intro:
        "Thunderbird is a free desktop mail app from Mozilla that **works with Gmail and Microsoft 365 and keeps copies offline**. In the clip, Order is already in Quick Filter with 24 invented messages selected, and Tag 1 Important turns the selected rows red by hand. Remove All Tags then clears every tag on the selection - sorting help, not an automatic rule.",
      slides: [
        {
          src: "/store-preview/guides/superhuman/mail-thunderbird.webp",
          alt: "Thunderbird with folders on the left, a list of orders in the middle and one order open on the right",
        },
        {
          src: "/store-preview/guides/superhuman/filter-thunderbird.webp",
          alt: "Thunderbird’s Filter Rules window, set to move messages about orders to a folder and tag them",
        },
      ],
      review: {
        clip: thunderbirdOrders,
        intro:
          "**Thunderbird can recreate Superhuman’s splits with filters and saved searches**, but not its keyboard-first routine.",
        good: [
          "**No monthly bill for the app.** It is open source and free, for Gmail and Microsoft 365 accounts alike. Your mailbox bill, if you have one, stays whatever it is now.",
          "**Several accounts in one list.** Unified Folders brings accounts together, and saved search folders split the mail back into groups such as one sender or one project.",
          "**It works without a connection.** Thunderbird keeps copies of your mail on the computer and can start offline, and messages you write meanwhile wait to be sent.",
        ],
        bad: [
          "**It is not built around the keyboard.** Shortcuts exist, including a button for its filter bar, but clearing mail without the mouse is not the routine Thunderbird is organized around.",
          "**Sending later is not a clock.** Its Send Later button saves a message to send later instead of sending it now. We found no pick-a-time option in the built-in app.",
          "**Setup finds Exchange and Office 365 servers.** Your employer may still need to allow another mail app.",
        ],
        questions: [
          {
            q: "Can Thunderbird replace Superhuman’s read receipts?",
            a: "**No.** It can ask for a return receipt, but only the other person’s mail app decides whether to send one back. That is not automatic open tracking, and a receipt can be blocked or arrive late.",
            sources: [
              [
                "Thunderbird’s read receipt settings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/preferences/receipts.ftl",
              ],
            ],
          },
          {
            q: "How close can Thunderbird get to Superhuman’s routine?",
            a: "**Close on sorting, further off on speed.** Filters that run as mail arrives, tags and saved search folders can split your inbox into groups such as one sender or one project. Shortcuts exist, but clearing mail without the mouse isn’t what it’s organized around, and Send Later holds a message without letting you pick a time.",
            sources: [
              [
                "Thunderbird’s send strings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageSend.ftl",
              ],
            ],
          },
          {
            q: "Does Thunderbird have a phone app and snooze?",
            a: "**Android only, and no built-in snooze.** Thunderbird has an Android app while its iPhone app is still being built, and we found no snooze option in the desktop app.",
            sources: [
              [
                "Thunderbird for Android",
                "https://github.com/thunderbird/thunderbird-android/blob/fb74f0127de26d34b8ce0ea5897ed500ec32c389/README.md",
              ],
              [
                "Thunderbird’s desktop strings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
              ],
            ],
          },
        ],
      },
    },
    mail: {
      intro:
        "We make Agent-Native Mail, a free **keyboard-driven web inbox for Gmail** that’s still in alpha.",
      slides: [
        {
          src: "/store-preview/mods/mail-priority-inbox.webp?v=68e33e8f51",
          alt: "Agent-Native Mail’s inbox, with messages sorted into High, Medium and Low, below tabs for All, Important, Other and Studio",
          caption: "Shown with our Priority Inbox mod.",
        },
        {
          src: "/store-preview/mods/mail-unanswered-questions-2.webp",
          alt: "A reply in Agent-Native Mail with the Unanswered questions mod listing what the reply hasn’t covered",
          caption: "Shown with our Unanswered questions mod.",
        },
      ],
      review: {
        intro:
          "This covers the newer web app, separate from the older open-source version: **an early alpha to try beside Superhuman, not yet a replacement**.",
        good: [
          "**You can try it beside Superhuman.** Both connect to Gmail, and Agent-Native Mail brings multiple Gmail accounts into one inbox, so you don’t have to choose on day one.",
          "**You can triage mail from the keyboard.** Its code binds J and K or the arrow keys to move through conversations, E to archive and R to reply.",
          "**Custom split tabs, snooze, send later and snippets are built in.** You can also file mail with plain-English rules and ask the agent to summarize long threads or search across accounts.",
        ],
        bad: [
          "**Agent-Native Mail connects only to Gmail.** Microsoft 365 mail needs Thunderbird or Superhuman.",
          "**No phone app or offline mode yet.** It runs in a browser or inside the Agent-Native desktop app, so keep Gmail on your phone and expect to need a connection.",
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
        ],
        questions: [
          {
            q: "Which Superhuman keyboard shortcuts work in Agent-Native Mail?",
            a: "**The core triage keys are in its code.** J and K or the arrow keys move between conversations, Enter or O opens a thread, E archives, D or # moves to trash, and R or A replies. We haven’t timed or tested a full inbox session.",
            sources: [
              [
                "Agent-Native Mail’s inbox keyboard shortcuts",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/email/EmailList.tsx",
              ],
              [
                "Agent-Native Mail’s thread keyboard shortcuts",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/mail/app/components/email/EmailThread.tsx",
              ],
            ],
          },
          {
            q: "What will you have to rebuild from Superhuman?",
            a: "**Possibly your reminders and snippets.** We haven’t confirmed that they transfer. Save the snippets you use most in a document, and let your reminders finish in Superhuman before you cancel.",
            sources: [["Superhuman’s website", "https://superhuman.com/mail"]],
          },
          {
            q: "Can you cut off its access to your Gmail later?",
            a: "**Yes, but that alone doesn’t erase anything.** Open your Google Account, find it in linked apps and remove access to stop it reading your mail; stored data stays until you ask for deletion, as the privacy policy describes.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/accounts/answer/13533235",
              ],
              [
                "Agent-Native’s privacy policy",
                "https://www.agent-native.com/privacy",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "thunderbird",
      name: "Thunderbird",
      icon: "thunderbird.png",
      href: "https://www.thunderbird.net/",
      action: "Visit Thunderbird",
    },
  ],
};
