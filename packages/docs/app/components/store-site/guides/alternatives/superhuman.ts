import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superhumanAlternatives: AlternativesGuide = {
  slug: "superhuman",
  lead: "Superhuman turned email into something you can race through, then put a premium price on it. Agent-Native Mail splits your inbox into tabs too, and costs nothing. **Which parts of Superhuman are really worth $30 a month to you?**",
  overview:
    "Try Agent-Native Mail if you use Gmail and want split tabs without a monthly fee. Stay with Superhuman if you have Microsoft 365 mail, need proper phone apps, or want replies drafted before you open a message, which takes the $40 Business plan.",
  original: {
    intro:
      "Superhuman is a premium mail app for Gmail and Microsoft 365 that’s designed to be driven from the keyboard.",
    slides: [
      {
        src: "/store-preview/guides/superhuman-alternatives/superhuman-shared-conversation-by-superhuman.webp",
        alt: "Superhuman’s illustration of an email conversation with a line saying a teammate is replying",
        caption:
          "Superhuman shows when a teammate is already replying. This is Superhuman’s own illustration.",
        source: "https://superhuman.com/mail",
      },
      {
        src: "/store-preview/guides/superhuman-alternatives/superhuman-snippets-by-superhuman.webp",
        alt: "Superhuman’s illustration of a library of snippets shared by a team",
        caption:
          "Team snippets in Superhuman. This is Superhuman’s own illustration.",
        source: "https://superhuman.com/mail",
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
        "Agent-Native Mail is a free inbox for Gmail with split tabs and an assistant. The assistant needs an AI account of your own, which may cost money.",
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
          "Agent-Native Mail is a free inbox made for Gmail that splits your mail into tabs, one of the habits Superhuman is known for. It has an assistant too, which needs an AI account of your own and may cost money. We haven’t connected a Gmail account to it yet, or checked whether it has shortcuts, snoozing or scheduled sending. Test the ones you rely on before you cancel anything.",
        good: [
          "**Split tabs don’t cost anything here.** Give a big client or a project a tab of its own, and that mail stops getting lost among the rest. You’ll have to set your tabs up again, because the ones you made in Superhuman won’t come across.",
          "**You can add features one at a time.** These add-ons are called mods. Priority Inbox puts important conversations first. Unanswered questions points out questions your reply hasn’t answered.",
          "**You don’t have to choose on day one.** Both apps are made to work with the Gmail account you already have, so you can try them side by side. Archive one message in Agent-Native Mail first, and check that it leaves your inbox in Superhuman too.",
        ],
        bad: [
          "**It’s made for Gmail only.** If your work mail is on Microsoft 365, you can’t use it. As in Superhuman, you see one account at a time.",
          "**It lacks some things Superhuman has.** It can’t tell you when someone opened your mail. It also won’t draft replies before you open a message, which Superhuman does on its Business plan. There’s no phone app of its own, so on a phone you’d open it in the browser. On a computer, it runs in the browser or inside the Agent-Native desktop app.",
          "**You’d be early.** We found no public reviews, and we haven’t tried it with a live mailbox. Run it for a week before you cancel Superhuman.",
        ],
        questions: [
          {
            q: "Will my Superhuman reminders and snippets come across?",
            a: "We found no way to bring them across, and we haven’t checked whether Agent-Native Mail has reminders or snippets of its own. Save the snippets you use most in a document, and let your reminders finish in Superhuman before you cancel.",
            sources: [["Superhuman’s website", "https://superhuman.com/mail"]],
          },
          {
            q: "Can I cut off its access to my Gmail later?",
            a: "Yes. Open your Google Account, find it in the list of linked apps and choose Remove access. That stops it reading your mail. The senders, subjects and preview lines it saved may stay on its servers, so ask for those to be deleted too. Clear the site’s data in your browser as well.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/accounts/answer/13533235",
              ],
            ],
          },
        ],
      },
    },
  },
};
