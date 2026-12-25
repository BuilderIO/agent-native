import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhumanAlternatives: AlternativesGuide = {
  slug: "superhuman",
  credits: [
    {
      text: "Thunderbird picture: The studio and its mail are made up.",
    },
    {
      text: "Agent-Native Mail pictures: The Priority Inbox mod is added in one picture. In this published example, the Unanswered questions mod points out a question the reply missed in another.",
    },
    {
      text: "Unanswered questions picture: A crop of our own mod picture, showing invented mail.",
    },
  ],
  lead: "Superhuman lets you split your inbox and work through it from the keyboard. **How much of that routine can you keep for free, on your computer or in the browser?**",
  overview:
    "**Try Thunderbird first if you want a free desktop inbox for Gmail.** You can set up Microsoft 365 too, but check that a work account can send mail before you rely on it. Agent-Native Mail is the lighter web option for Gmail, and it is still in alpha. Keep Superhuman if you rely on its read receipts or its keyboard routine.",
  original: {
    intro:
      "Superhuman is a premium mail app for Gmail and Microsoft 365 that’s designed to be driven from the keyboard.",
    slides: [],
    review: {
      intro:
        "Superhuman puts a conversation in front of you and gives you keyboard shortcuts to reply, archive it or set a reminder. Split your inbox into groups and you can work through one kind of mail at a time.",
      good: [
        "**You rarely need the mouse.** Almost everything has a key. One person says doing “absolutely everything” that way makes a huge difference.",
        "**You can deal with mail in batches.** Split it into groups, and send a message away until the day you need it.",
        "**It works with Microsoft 365 too.** You can use Superhuman with a work account on Microsoft 365 as well as with Gmail.",
      ],
      bad: [
        "**It’s a lot to pay for email.** Starter is $30 a month, or $25 if you pay yearly, and there’s no free plan. Replies drafted before you ask, and answers to questions about your mail, cost more: $40, or $33 yearly.",
        "**You still need a mailbox.** Superhuman connects to Gmail or Microsoft 365. If you pay for your mailbox, that bill continues.",
      ],
      quotes: [
        {
          kind: "good",
          text: "The ability to do absolutely everything from the keyboard and being so responsive really makes a huge difference.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=23868917",
        },
        {
          kind: "bad",
          text: "At the end I dropped it because of the price.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=25627119",
        },
      ],
      questions: [
        {
          q: "Does Superhuman work offline?",
          a: "Yes. Its plans page lists offline support on every plan, Starter included. We haven’t tried it, so test it before a long flight.",
          sources: [
            ["Superhuman’s plans", "https://superhuman.com/plans/mail"],
          ],
        },
        {
          q: "Does Superhuman include a calendar?",
          a: "Yes, according to Superhuman’s website. You can see your day or week beside your mail, create events and share booking links. The events stay in your Google or Microsoft calendar.",
          sources: [
            ["Superhuman’s plans", "https://superhuman.com/plans/mail"],
            ["Superhuman’s website", "https://superhuman.com/mail"],
          ],
        },
      ],
    },
  },
  apps: {
    thunderbird: {
      intro:
        "Thunderbird is a free desktop mail app from Mozilla that works with Gmail, lets you set up Microsoft 365 accounts and keeps copies of your mail on your computer.",
      slides: [
        {
          src: "/store-preview/guides/superhuman/mail-thunderbird.webp",
          alt: "Thunderbird with folders on the left, a list of orders in the middle and one order open on the right",
          caption: "The studio and its mail are made up.",
        },
        {
          src: "/store-preview/guides/superhuman/filter-thunderbird.webp",
          alt: "Thunderbird’s Filter Rules window, set to move messages about orders to a folder and tag them",
        },
      ],
      review: {
        intro:
          "Thunderbird runs on Windows, Mac and Linux. It does not copy Superhuman’s keyboard-first routine. You sort mail with tags, filters that run when new mail arrives, and saved search folders that act as your own splits.",
        good: [
          "**No monthly bill for the app.** It is open source and free, for Gmail and Microsoft 365 accounts alike. Your mailbox bill, if you have one, stays whatever it is now.",
          "**Several accounts in one list.** Unified Folders brings accounts together, and saved search folders split the mail back into groups such as one sender or one project.",
          "**It works without a connection.** Thunderbird keeps copies of your mail on the computer and can start offline, and messages you write meanwhile wait to be sent.",
        ],
        bad: [
          "**It is not built around the keyboard.** Shortcuts exist, including a button for its filter bar, but clearing mail without the mouse is not the routine Thunderbird is organized around.",
          "**Sending later is not a clock.** Its Send Later button saves a message to send later instead of sending it now. We found no pick-a-time option in the built-in app.",
          "**Check a work account before you rely on it.** Setup can find Microsoft Exchange and Office 365 servers, and your employer may still need to allow another mail app.",
        ],
        questions: [
          {
            q: "Can Thunderbird tell me when someone opened my mail?",
            a: "Only if you ask for a return receipt and the other person’s mail app sends one back. That is not automatic open tracking, and a receipt can be blocked or arrive late.",
            sources: [
              [
                "Thunderbird’s read receipt settings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/preferences/receipts.ftl",
              ],
            ],
          },
          {
            q: "Can I send a message at a chosen time?",
            a: "Not in the built-in app. Send Later saves a message to send later instead of sending it now. We found no pick-a-time option in the built-in app.",
            sources: [
              [
                "Thunderbird’s send strings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageSend.ftl",
              ],
            ],
          },
        ],
      },
    },
    mail: {
      intro:
        "We make Agent-Native Mail, a free inbox for Gmail. It’s still in alpha.",
      slides: [
        {
          src: "/store-preview/guides/superhuman-alternatives/mail-priority-inbox.webp",
          alt: "Agent-Native Mail’s inbox, with messages sorted into High, Medium and Low, below tabs for All, Important, Other and Studio",
          caption: "The Priority Inbox mod is added here.",
        },
        {
          src: "/store-preview/mods/mail-unanswered-questions-2.webp",
          alt: "A reply in Agent-Native Mail with the Unanswered questions mod listing what the reply hasn’t covered",
          caption:
            "In this published example, Agent-Native Mail’s Unanswered questions mod points out a question the reply missed.",
        },
      ],
      review: {
        intro:
          "This page covers the newer Agent-Native Mail web app. It’s separate from the older open-source version.",
        good: [
          "**You can try it beside Superhuman.** Both work with Gmail accounts, so you don’t have to choose on day one.",
          "**You can work from the keyboard.** Our listing says you can move through conversations with the keyboard and see the thread as you reply.",
        ],
        bad: [
          "**Check where your work mail lives.** Agent-Native Mail connects only to Gmail. If you use Microsoft 365, keep Superhuman.",
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
        ],
        questions: [
          {
            q: "Will my Superhuman reminders and snippets come across?",
            a: "We haven’t confirmed that they transfer. Save the snippets you use most in a document, and let your reminders finish in Superhuman before you cancel.",
            sources: [["Superhuman’s website", "https://superhuman.com/mail"]],
          },
          {
            q: "Can I cut off its access to my Gmail later?",
            a: "Yes. Open your Google Account, find it in the list of linked apps and choose Remove access. That stops it reading your mail. It doesn’t delete anything the app has already stored, so ask for that too. The privacy policy says how.",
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
