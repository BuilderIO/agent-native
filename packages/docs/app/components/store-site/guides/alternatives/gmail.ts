import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmailAlternatives: AlternativesGuide = {
  slug: "gmail",
  lead: "You probably don’t want a new email address. You want fewer messages in the way of the ones that matter. Agent-Native Mail is made for the Gmail account you already have, and gives you another inbox to read it in. **So is it worth reading the same mail somewhere else?**",
  overview:
    "Try Agent-Native Mail if you want a project to have its own tab in your inbox and don’t mind testing an early version. We made a new tab but couldn’t switch it on, because our test account was at its limit of three. Check that yours catches the right messages. Gmail already has free tabs for promotions and social mail. Stay in Gmail if you check your mail on your phone or read it offline. We haven’t confirmed either in Agent-Native Mail.",
  original: {
    intro:
      "Gmail is Google’s free mail, with spam filtering, labels and automatic sorting built in.",
    slides: [
      {
        src: "/store-preview/guides/gmail-alternatives/gmail-inbox-by-google.webp",
        alt: "The Gmail inbox with sample messages in the middle, labels on the left and Google app icons on the right",
        caption:
          "The Gmail inbox on a computer, with sample messages. Picture by Google, 2022.",
        source:
          "https://blog.google/products-and-platforms/products/gmail/gmail-design-update/",
        width: 2000,
        height: 1250,
      },
      {
        src: "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
        alt: "Google’s illustration of the Gmail compose window with a message being written",
        caption:
          "Writing a message in Gmail. This is Google’s own illustration, not a screenshot.",
        source: "https://workspace.google.com/products/gmail/",
      },
    ],
    review: {
      intro:
        "Gmail is a long list of messages with a search box above it. Instead of filing mail in folders, you put labels on it, archive it and search for it later. Tabs such as Promotions and Social keep some of the noise out of your main list.",
      good: [
        "**It’s good at catching spam.** Even people who’ve used the same address for ten or twenty years say very little junk gets through, though some think it has slipped.",
        "**One message can have several labels.** A flight receipt can sit under both Travel and Taxes, and a filter can add those labels for you as mail arrives.",
        "**It works before you set anything up.** Your account, address and mail are in one place, on the web and your phone. An app that connects to Gmail still depends on it.",
      ],
      bad: [
        "**Search can bury the message you want.** One person says a single keyword brings back hundreds of unrelated emails. Others still swear by it. Typing from: or has:attachment narrows things down.",
        "**The AI gets on some people’s nerves.** One person is leaving because Gmail summarizes their mail. If that’s all that bothers you, try turning it off in settings first.",
        "**A full account stops your mail.** Gmail shares 15 GB with Drive and Photos. Fill it with holiday videos and you can’t send or receive email until you clear space or pay.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I love Gmail labels and use them all the time. Many of my email threads have multiple labels and the kb shortcuts work well",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/justingarrison.com/post/3n2hvfz3pok2g",
        },
        {
          kind: "bad",
          text: "A search for a keyword will return hundreds of unrelated emails.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50946923",
        },
        {
          kind: "bad",
          text: "I'm switching my email away from gmail because I hate that AI summarizes my emails for me.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/smocarski.bsky.social/post/3mj6cj4mc3k2t",
        },
        {
          kind: "good",
          text: "…Gmail search works as well as it always did for me (which is pretty great especially if you know how to use filter keywords).",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/ivyabid.bsky.social/post/3mrrrzb4ops2l",
        },
      ],
      link: ["Visit Gmail", "https://workspace.google.com/products/gmail/"],
      questions: [
        {
          q: "Can I turn off the AI in Gmail?",
          a: "Yes, mostly. There are two settings. “Smart features in Google Workspace” covers Gemini’s summaries and drafts. “Smart features in Gmail, Chat, and Meet” covers Smart Compose, but turning it off also removes tabs such as Promotions and Social.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/mail/answer/15604322",
            ],
          ],
        },
        {
          q: "Can I download all my Gmail before I try something else?",
          a: "Yes. Google’s Takeout page makes a copy of your mail and leaves the original where it is. An app that connects to Gmail doesn’t move your mail, so this is a backup, not a step you have to do.",
          sources: [
            [
              "Google’s help page",
              "https://support.google.com/accounts/answer/3024190",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    mail: {
      intro:
        "Agent-Native Mail is a free inbox made for the Gmail account you already have. We make Agent-Native Mail. It’s an alpha, which means an early version.",
      slides: [
        {
          src: "/store-preview/guides/gmail-alternatives/mail-priority-inbox.webp",
          alt: "Agent-Native Mail showing an inbox split into tabs for All, Important, Other and Project Updates",
          caption:
            "Agent-Native Mail with its inbox split into tabs. The Priority Inbox mod is added here.",
        },
        {
          src: "/store-preview/guides/gmail-alternatives/mail-unanswered-questions.webp",
          alt: "A reply in Agent-Native Mail with the Unanswered questions mod listing what the reply hasn’t covered",
          caption:
            "The Unanswered questions mod in Agent-Native Mail points out what your reply missed.",
        },
      ],
      review: {
        intro:
          "Agent-Native Mail is another place to read the Gmail account you already have. You can search, reply, add labels, snooze a message and send one later. There’s an older, open-source Mail app too. This is the newer one. We used the web version for one evening with a test account, so we don’t know how it copes with years of real mail.",
        good: [
          "**You keep your address and your mail.** It connects to Gmail, so there’s nothing to import and nobody needs a new address for you.",
          "**Your Gmail filters should still run.** They’re set up in Gmail, and Google uses them to sort new mail.",
          "**You can clear your inbox from the keyboard.** J and K move through the list, R replies and E archives. Press H to send a message away until later.",
        ],
        bad: [
          "**It’s an early version.** We found no way to share a whole conversation. You can share a draft by link. We could put saved text into a new message, but not into one that was already open. Try it beside Gmail for a week.",
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
        ],
        questions: [
          {
            q: "Will using Agent-Native Mail free up my Gmail storage?",
            a: "No. Your mail stays in Gmail, so it still counts toward your Google storage. A free personal account includes up to 15 GB, shared by Gmail, Drive and Photos. To get space back, delete big messages, or files in Drive and Photos, and then empty the trash.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/drive/answer/6374270",
              ],
            ],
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
