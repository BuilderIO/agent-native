import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmailAlternatives: AlternativesGuide = {
  slug: "gmail",
  lead: "You probably don’t want a new email address. You want fewer messages in the way of the ones that matter. Agent-Native Mail keeps your Gmail account and changes everything around it, while Gmail keeps adding to the inbox you know. **So is it worth reading the same mail somewhere else?**",
  overview:
    "Try Agent-Native Mail if you have one busy Gmail account and like working from the keyboard. Stay in Gmail if you check several accounts together on your phone or need your mail offline, which we haven’t confirmed in Agent-Native Mail.",
  original: {
    intro:
      "Gmail is the inbox most people already have, with a spam filter and labels that other mail apps are still measured against.",
    slides: [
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
        "Agent-Native Mail is a free, keyboard-first inbox for the web and desktop that works with the Gmail account you already have.",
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
          "Agent-Native Mail is a different window onto the Gmail account you already have. It’s built for reading a conversation, replying or archiving it, and moving to the next, all from the keyboard. An assistant beside your mail can find messages and write drafts, if you connect an AI account. We’ve studied how it works but haven’t used it with a live mailbox yet.",
        good: [
          "**You can describe the mail you’re sick of.** Say “cold sales pitches” in plain words and it shows you what it would archive. Say yes, and it keeps doing that. We built it to leave conversations with a real person alone. It judges by sender, subject and preview line, so check what it archives.",
          "**Any search can become a tab.** Search for your landlord or your biggest client, keep the search, and that mail has a place of its own.",
          "**You can show someone an email without forwarding it.** Turn on sharing in settings, then send a link to the conversation, and they can comment on it. You can share an unsent draft too, but only for them to read. If it’s a reply, they’ll see the earlier messages as well.",
        ],
        bad: [
          "**It only works with Gmail.** You can add more than one Google account, but you see and search them one at a time. For everything in one list, use Gmail’s phone app.",
          "**A copy of some details leaves Google.** Your mail stays in Gmail. The senders, subjects and preview lines are also kept on Agent-Native’s servers.",
          "**You’d be early.** We found no public reviews. Try it beside Gmail for a week before you rely on it.",
        ],
        questions: [
          {
            q: "Will using Agent-Native Mail free up my Gmail storage?",
            a: "No. Your mail stays in Gmail, so it still counts toward the 15 GB. To get space back, delete big messages or clear out Drive and Photos.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/drive/answer/6374270",
              ],
            ],
          },
          {
            q: "Can I cut off its access to my Gmail later?",
            a: "Yes. Open your Google Account, find it in the list of linked apps and choose Remove access. That stops it reading your mail. The senders, subjects and preview lines it saved may stay on its servers, so ask for those to be deleted too.",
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
