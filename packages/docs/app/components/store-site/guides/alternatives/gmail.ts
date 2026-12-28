import { thunderbirdOrders } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmailAlternatives: AlternativesGuide = {
  slug: "gmail",
  credits: [
    {
      text: "Agent-Native Mail pictures: shown with our Priority Inbox and Unanswered questions mods.",
    },
    {
      text: "Thunderbird clip: our recording of an invented Orders folder - no real messages.",
    },
  ],
  lead: "**Thunderbird lets you read Gmail offline across accounts.** It runs on Android, but you’ll need another app on iPhone.",
  quickTake:
    "**Thunderbird** keeps offline desktop Gmail across accounts, free. **Agent-Native Mail** gives a lighter web inbox on the same Gmail. **Gmail** still fits if its tabs and phone apps work.",
  overview:
    "Thunderbird is a free desktop app that connects to your Gmail account, works offline and brings several accounts together. Agent-Native Mail is the lighter web option, and it is still in alpha.\n\nIf you rely on Gmail’s phone apps, there’s less reason to leave.",
  original: {
    intro:
      "Gmail is Google’s free mail, with spam filtering, labels and automatic sorting built in. In January 2027, Gmail on the web will drop Gmailify and stop fetching mail from other providers via POP. You can still check those accounts separately in the Gmail mobile app.",
    slides: [
      {
        src: "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
        alt: "Google’s illustration of the Gmail compose window with a message being written",
        source: "https://workspace.google.com/products/gmail/",
      },
    ],
    review: {
      intro:
        "Gmail sorts mail with labels and tabs such as Promotions and Social. Instead of filing mail in folders, you archive it and search for it later, and the tabs keep some noise out of your main list.",
      good: [
        "**It’s good at catching spam.** Even people who’ve used the same address for ten or twenty years say very little junk gets through, though some think it has slipped.",
        "**One message can have several labels.** A flight receipt can sit under both Travel and Taxes, and a filter can add those labels for you as mail arrives.",
        "**It works before you set anything up.** Your account, address and mail are in one place, on the web and your phone. An app that connects to Gmail still depends on it.",
      ],
      bad: [
        "**A broad search can bury the message you want.** Try limiting it to one sender with from: or looking only for messages with files using has:attachment.",
        "**You may not want its AI.** If that’s all that bothers you, try turning it off in settings first.",
        "**A full account stops your mail.** Gmail shares 15 GB with Drive and Photos. Fill it with holiday videos and you can’t send or receive email until you clear space or pay.",
      ],
      quotes: [
        {
          kind: "bad",
          emphasis: "will return hundreds of unrelated emails",
          text: "A search for a keyword will return hundreds of unrelated emails.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50946923",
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
    thunderbird: {
      intro:
        "Thunderbird is a free desktop mail app from Mozilla that connects to your existing accounts and keeps copies of your mail on your computer. In the clip, Order is already in Quick Filter with 24 invented messages selected, and Tag 1 Important turns the selected rows red by hand. Remove All Tags then clears every tag on the selection - sorting help, not an automatic rule.",
      slides: [
        {
          src: "/store-preview/guides/gmail/mail-thunderbird.webp",
          alt: "Thunderbird with folders on the left, a list of orders in the middle and one order open on the right",
        },
        {
          src: "/store-preview/guides/gmail/filter-thunderbird.webp",
          alt: "Thunderbird’s Filter Rules window, set to move messages about orders to a folder and tag them",
        },
      ],
      review: {
        clip: thunderbirdOrders,
        intro:
          "Thunderbird runs on Windows, Mac and Linux. You keep your Gmail address: it connects to your Gmail account and reads your Gmail labels.\n\nIts own tags, filters and saved search folders are how you sort mail.",
        good: [
          "**Several accounts in one place, on this computer.** Unified Folders brings accounts together into one list, and tags and saved search folders split mail back into groups you choose.",
          "**It keeps working when the connection drops.** Thunderbird stores copies of your mail on your computer and can start offline. Messages you write offline wait to be sent.",
          "**Free, with no account to make.** The app is open source and costs nothing. Your Gmail account stays where it is, with its storage and its filters.",
        ],
        bad: [
          "**Sending later is not a clock.** Its Send Later button saves a message to send later instead of sending it now. We found no pick-a-time option in the built-in app.",
          "**There is no iPhone app yet.** Thunderbird has an Android app. Its iPhone app is still being built, so iPhone users keep Gmail or another mail app beside it.",
          "**No built-in summaries or snoozing.** We found no built-in written summaries or snooze. Its only summary pane lists the messages you selected, and a message can be archived instead.",
        ],
        questions: [
          {
            q: "Will my Gmail labels still work in Thunderbird?",
            a: "Thunderbird reads your Gmail labels. It also has tags of its own, such as Important and Work.",
            sources: [
              [
                "Thunderbird’s code for Gmail labels",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mailnews/imap/src/nsImapServerResponseParser.h",
              ],
            ],
          },
          {
            q: "Can Thunderbird send a message at a chosen time?",
            a: "Not in the built-in app. Send Later saves a message to send later instead of sending it now. We found no pick-a-time option in the built-in app.",
            sources: [
              [
                "Thunderbird’s send strings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageSend.ftl",
              ],
            ],
          },
          {
            q: "Do I need to move my mail out of Gmail?",
            a: "No. Thunderbird connects to your existing account, so there is nothing to import for Gmail mail. It keeps copies on this computer so you can read offline, and the originals stay in Gmail.",
            sources: [
              [
                "Thunderbird’s account screen strings",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountCentral.ftl",
              ],
            ],
          },
        ],
      },
    },
    mail: {
      intro:
        "We make Agent-Native Mail, a free inbox for your Gmail account. It’s still in alpha.",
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
          "This covers Agent-Native Mail’s newer web app, **separate from its older open-source version**.",
        good: [
          "**You keep your address and your mail.** It connects to Gmail, so there’s nothing to import and nobody needs a new address for you.",
          "**Your Gmail filters should still run.** Google applies them to incoming mail. We haven’t tested them with Agent-Native Mail, so check yours after you connect.",
          "**You can work from the keyboard.** Move through conversations with j and k or the arrow keys, and see the thread as you reply.",
        ],
        bad: [
          "**Disconnecting doesn’t delete what it stored.** Its privacy policy says you have to get in touch to have that removed.",
          "**You need a connection.** Agent-Native Mail has no offline mode or phone app of its own.",
        ],
        questions: [
          {
            q: "Will using Agent-Native Mail free up my Gmail storage?",
            a: "No. Your mail stays in Gmail and counts toward your Google storage limit (15 GB free, shared with Drive and Photos), so delete big messages or files in Drive and Photos, then empty the trash.",
            sources: [
              [
                "Google’s help page",
                "https://support.google.com/drive/answer/6374270",
              ],
            ],
          },
          {
            q: "Can I cut off its access to my Gmail later?",
            a: "Yes. Open your Google Account, find it in linked apps and remove access to stop it reading your mail; ask for stored data to be deleted too, as the privacy policy describes.",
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
