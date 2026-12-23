import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhumanAlternatives: AlternativesGuide = {
  slug: "superhuman",
  lead: "Superhuman lets you split your inbox and work through it from the keyboard. **If you use Gmail, how much of that routine can you keep for free with Agent-Native Mail?**",
  overview:
    "Try Agent-Native Mail if you use Gmail and want split tabs, snoozing and keyboard shortcuts without a monthly fee. Stay with Superhuman if you have Microsoft 365 mail, or want replies drafted before you open a message, which takes the $40 Business plan.",
  original: {
    intro:
      "Superhuman is a premium mail app for Gmail and Microsoft 365 that’s designed to be driven from the keyboard.",
    slides: [
      {
        src: "/store-preview/guides/superhuman-alternatives/superhuman-split-inbox-by-superhuman.webp",
        alt: "Superhuman’s inbox on an iPad, with six invented messages and tabs for Important, Calendar, News, Reminders and Other",
        caption:
          "Superhuman’s inbox on an iPad, with its split tabs enlarged at the bottom. This is Superhuman’s own App Store picture.",
        source: "https://apps.apple.com/us/app/superhuman-mail/id1120837655",
        width: 1690,
        height: 2010,
      },
      {
        src: "/store-preview/guides/superhuman-alternatives/superhuman-shared-conversation-by-superhuman.webp",
        alt: "Superhuman’s illustration of an email conversation with a line saying a teammate is replying",
        caption:
          "Superhuman shows when a teammate is already replying. This is Superhuman’s own illustration.",
        source: "https://superhuman.com/mail",
        width: 1872,
        height: 1629,
      },
      {
        src: "/store-preview/guides/superhuman-alternatives/superhuman-snippets-by-superhuman.webp",
        alt: "Superhuman’s illustration of a library of snippets shared by a team",
        caption:
          "Team snippets in Superhuman. This is Superhuman’s own illustration.",
        source: "https://superhuman.com/mail",
        width: 1560,
        height: 1358,
      },
    ],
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
    mail: {
      intro:
        "We make Agent-Native Mail, a free inbox for Gmail. It’s still in alpha.",
      slides: [
        {
          src: "/store-preview/guides/superhuman-alternatives/mail-priority-inbox.webp",
          alt: "Agent-Native Mail showing an inbox split into tabs for All, Important, Other and Project Updates",
          caption:
            "Agent-Native Mail with its inbox split into tabs. The Priority Inbox mod is added here.",
        },
        {
          src: "/store-preview/guides/superhuman-alternatives/mail-unanswered-questions.webp",
          alt: "A reply in Agent-Native Mail with the Unanswered questions mod listing what the reply hasn’t covered",
          caption:
            "In this published example, Agent-Native Mail’s Unanswered questions mod points out a question the reply missed.",
        },
      ],
      review: {
        intro:
          "You can work through your messages from the keyboard, snooze them and schedule a message to go out later. We tried the newer web app for one evening with a test account. It’s separate from the older open-source version. We haven’t timed it against Superhuman.",
        good: [
          "**You can try it beside Superhuman.** Both work with Gmail accounts, so you don’t have to choose on day one. Archive one message in Agent-Native Mail first, and check that it leaves your inbox in Superhuman too.",
          "**Several Superhuman habits carry over.** J and K move through the list, E archives and H sends a message away until later. You can schedule a message, or ask for a reminder if nobody replies.",
        ],
        bad: [
          "**You may miss some Superhuman features.** Sharing a conversation by link is off at first. Search Settings for “Labs” to turn it on. We haven’t confirmed read receipts. Look for the features you use every day before you cancel anything.",
          "**Check where your work mail lives.** We’ve only confirmed Gmail in Agent-Native Mail. If you use Microsoft 365, keep Superhuman until you know your account will work.",
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
        ],
        questions: [
          {
            q: "Will my Superhuman reminders and snippets come across?",
            a: "We haven’t found out whether they can. Agent-Native Mail has reminders and snippets of its own, so you can set them up again there. To add a snippet to a message that’s already open, search Settings for “Labs” and turn on Snippets first. Save the snippets you use most in a document, and let your reminders finish in Superhuman before you cancel.",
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
};
