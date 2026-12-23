import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhumanAlternatives: AlternativesGuide = {
  slug: "superhuman",
  lead: "Superhuman turned email into something you can race through, then put a premium price on it. Agent-Native Mail splits your inbox into tabs too, and costs nothing. **Which parts of Superhuman are really worth $30 a month to you?**",
  overview:
    "Try Agent-Native Mail if you use Gmail and want split tabs without a monthly fee. Stay with Superhuman if you have Microsoft 365 mail, need phone apps, or want replies drafted before you open a message, which takes the $40 Business plan.",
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
        "Superhuman shows you one conversation at a time and very little else. You press a key to reply, archive or set a reminder, and the next message appears. Reach the end of your inbox and you get a photograph as a reward.",
      good: [
        "**You rarely need the mouse.** Almost everything has a key. One person says doing “absolutely everything” that way makes a huge difference.",
        "**It helps some people reach an empty inbox.** One says it’s the only app that ever got them there. You can split your mail into groups and send a message away until the day you need it.",
        "**It works with Outlook mail too.** Superhuman takes Gmail and Microsoft 365, on a computer or a phone.",
      ],
      bad: [
        "**It’s a lot to pay for email.** Starter is $30 a month, or $25 if you pay yearly, and there’s no free plan. Replies drafted before you ask, and answers to questions about your mail, cost more: $40, or $33 yearly.",
        "**The new look upset some regulars.** In iPhone and iPad reviews from autumn 2026, people say the redesign took away features they relied on.",
        "**Your accounts stay apart.** You switch between inboxes instead of seeing them together, which wears on you if you check three.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I’ve only ever been able to get to inbox zero using superhuman.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/jonotron.ca/post/3lfp57bc2722r",
        },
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
        {
          kind: "bad",
          text: "I’ve used superhuman for years and the redesign killed some of my favorite features.",
          source: "App Store (iPhone and iPad), 2026",
          url: "https://apps.apple.com/us/app/id1120837655?see-all=reviews",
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
          a: "Yes. You can see your day or week beside your mail, create events and share booking links. The events themselves stay in your Google or Microsoft calendar.",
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
        "Agent-Native Mail is a free inbox made for Gmail, with split tabs. We make Agent-Native Mail. It’s an alpha, which means an early version.",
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
            "The Unanswered questions mod in Agent-Native Mail points out what your reply missed.",
        },
      ],
      review: {
        intro:
          "Agent-Native Mail is a free inbox for people who use Gmail. Agent-Native’s privacy policy says its Mail app connects to Gmail and can search and open your mail, send messages, change labels and archive conversations. There’s an older Mail app too, and the policy doesn’t say which one it means. We’ve only read about it and haven’t used it, so we can’t say whether it’s as quick as Superhuman.",
        good: [
          "**You can try it beside Superhuman.** Both are made for Gmail accounts, so you don’t have to choose on day one. Archive one message in Agent-Native Mail first, and check that it leaves your inbox in Superhuman too.",
          "**You can disconnect it.** Remove its access in your Google Account and it can’t read your mail any more.",
        ],
        bad: [
          "**It may not have everything you use in Superhuman.** Shortcuts, reminders, scheduled sending, read receipts and a phone app are all unconfirmed. Look for the ones you use every day before you cancel anything.",
          "**Don’t count on it for Outlook mail.** The privacy policy describes Gmail. Superhuman says it works with Gmail and Outlook, so keep it if your work mail is on Outlook.",
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
        ],
        questions: [
          {
            q: "Will my Superhuman reminders and snippets come across?",
            a: "We haven’t checked whether they can, or whether Agent-Native Mail has reminders or snippets of its own. Save the snippets you use most in a document, and let your reminders finish in Superhuman before you cancel.",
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
