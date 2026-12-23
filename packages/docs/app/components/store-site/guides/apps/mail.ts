import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mail: AppGuide = {
  id: "mail",
  name: "Agent-Native Mail",
  path: "/apps/reviews/mail/",
  title: "Agent-Native Mail review 2027: Can it replace Gmail’s inbox?",
  description:
    "Agent-Native Mail is a free, simpler-looking inbox for your Gmail account. See who it suits, what it can read and keep, and who should stay in Gmail.",
  edition: "Reviewed December 2026 · Alpha · Not yet tried",
  choice: "A free, early inbox for the Gmail account you already have",
  reason:
    "Agent-Native Mail suits people with one Gmail account who like trying new tools early. **It works with the account you have, so you can keep using Gmail beside it.** Stay with Gmail if you want several accounts together on your phone.",
  verdict: {
    intro:
      "Agent-Native Mail is another way to work through the Gmail account you already have. We make it. It’s a newer version of Mail, separate from the open-source one. Agent-Native’s privacy policy says its Mail app can search and open your mail, send messages, change labels and archive conversations, but not which version it means. **We’ve only read about it and haven’t used it, so we can’t recommend it over Gmail yet.** Try it beside Gmail if you’re curious.",
    good: [
      "**It works with the Gmail account you have.** The policy describes opening and labeling the mail that’s already there, so you keep your address.",
      "**Filters you’ve already made should still run.** They’re set up in Gmail, and Google uses them to sort new mail.",
    ],
    bad: [
      "**Too much is still unchecked.** We haven’t confirmed the everyday jobs, such as snoozing, reminders and shortcuts. Test the ones you depend on first.",
      "**Disconnecting doesn’t delete what it stored.** Removing its access in your Google Account stops it reading your mail. The privacy policy says you have to ask to have anything already stored deleted.",
    ],
  },
  window: {
    src: "/store-preview/mods/mail-priority-inbox.webp",
    width: 1440,
    height: 900,
    alt: "Agent-Native Mail with tabs for All, Important, Other and Project Updates above a short list of invented messages",
  },
  slides: [
    {
      src: "/store-preview/guides/mail/split-reading-pane-agent-native-mail.webp",
      alt: "Agent-Native Mail with a narrow message list on the left and a conversation open beside it",
      caption:
        "The Split Reading Pane mod opens a message beside the list. It leaves little room for names and subjects. An email address is removed.",
    },
    {
      src: "/store-preview/guides/mail/unanswered-questions-agent-native-mail.webp",
      alt: "A reply in Agent-Native Mail, with a list showing that one of three questions hasn’t been answered",
      caption:
        "The Unanswered questions mod compares your reply with what you were asked. Email addresses are removed.",
    },
    {
      src: "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
      alt: "Google’s illustration of the Gmail compose window with a message being written",
      caption: "Writing a message in Gmail. This is Google’s own illustration.",
      source: "https://workspace.google.com/products/gmail/",
    },
  ],
  originalLead:
    "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
  headline: "What does Agent-Native Mail look like?",
  body: "It’s less crowded than Gmail. In this picture, tabs run across the top, one line per conversation fills the page, and a few icons sit at the side. **There’s very little in the inbox besides your messages.** The Priority Inbox mod is added here, which is meant to put important conversations first.",
  result:
    "Connecting your Google account gives the app access to your mail. **If the account belongs to an employer or a school, ask them first**, because they can block outside apps and may have rules about who can read your mail.",
  snag: "Agent-Native Mail is still an alpha. **Keep Gmail on your phone**, and look there first if a message seems to be missing.",
  comparison: "Features",
  tradeoff:
    "The Agent-Native Mail column is mostly blank because nobody has tried those features for this review yet. Gmail’s answers come from Google’s help pages. **Gmail is hard to beat on the basics.** It has filters, labels, snoozing, sending later, a reading pane and shortcuts, though some need switching on. It works offline in Chrome, and it summarizes long conversations for free in some languages.",
  compatibility: {
    heading: "Does Agent-Native Mail work with Outlook or several accounts?",
    body: "Our listing names only Gmail, not Outlook, iCloud or Yahoo. **If you want those in the same list, Gmail’s phone app already does that.** On a computer, Gmail lets you switch from one Google account to another, and Thunderbird is a free app that can show them all in one inbox. We haven’t confirmed how Agent-Native Mail handles two Gmail accounts, so don’t switch for that reason alone.",
    evidence: {
      label: "How to add other accounts to the Gmail app",
      href: "https://support.google.com/mail/answer/6078445?hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Mail if you have one Gmail account, find Gmail’s page too busy and enjoy testing new tools.** Start with a spare Gmail account if you have one, and keep Gmail open beside it while you decide.\n\n**Stay with Gmail if you need several accounts together on your phone, offline mail or a phone app.** We haven’t confirmed any of those here. Stay, too, if you have mail you wouldn’t want another company to have access to. If AI in Gmail is what bothers you, try turning it off in Gmail’s settings before you switch anything.",
  feedback:
    "Builder.io makes Agent-Native Mail and runs this site. Nobody has used the app for this review yet. Its built-in features don’t count until someone sees them working, so its features aren’t graded. The one mod in the table is there because a published picture shows it, though we haven’t tried it. We found no public reviews of Agent-Native Mail, so its user feedback isn’t graded either. Nor is its development, so there’s no overall grade. What we say about Gmail’s features comes from Google’s help pages, and its user feedback comes from public reviews and posts.",
  original: "gmail",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "less-noise",
      heading: "What’s the quickest way to a quieter inbox?",
      body: "**Start in Gmail, because you already have it.** Turn on the Promotions and Social tabs, and make a filter for any sender you’re tired of. If the list still feels crowded after that, a different view may help. In this picture, Agent-Native Mail’s inbox is split into tabs such as Important and Other. The Priority Inbox mod is meant to put important conversations first, but we haven’t seen how well it chooses them with real mail.",
      images: [
        {
          label: "Agent-Native Mail with the Priority Inbox mod",
          src: "/store-preview/mods/mail-priority-inbox.webp",
          alt: "Agent-Native Mail’s Important tab with eleven invented conversations, one line each",
        },
      ],
      credit: ["Our own published picture, with an invented mailbox."],
    },
    {
      kind: "images",
      id: "missed-questions",
      heading: "Can it catch a question I forgot to answer?",
      body: "There’s a mod for that, called Unanswered questions. In this example, someone asked about a budget, a finish and who signs off on the lighting. **The reply covers the first two, and the mod points out the third.** We haven’t tried it on real mail, so read the original email again before you send anything that matters.",
      images: [
        {
          label: "Agent-Native Mail with the Unanswered questions mod",
          src: "/store-preview/guides/mail/unanswered-questions-agent-native-mail.webp",
          alt: "A reply in Agent-Native Mail, with a list showing that one of three questions hasn’t been answered",
        },
      ],
      credit: [
        "Our own published picture, with invented people. Email addresses are removed.",
      ],
    },
    {
      kind: "images",
      id: "reading-pane",
      heading: "Can I read mail beside the list?",
      body: "There’s a mod for that, called Split Reading Pane. **In our picture, the list gets so narrow that you lose most of each name and subject.** That’s fine for working through mail in order and awkward for finding one message. Gmail has a reading pane of its own, in its Inbox settings. We haven’t tried the mod.",
      images: [
        {
          label: "Agent-Native Mail with the Split Reading Pane mod",
          src: "/store-preview/guides/mail/split-reading-pane-agent-native-mail.webp",
          alt: "Agent-Native Mail with a narrow message list on the left and a conversation open beside it",
        },
      ],
      credit: [
        "Our own published picture, with an invented mailbox. An email address is removed.",
      ],
    },
  ],
  questions: [
    [
      "Will my Gmail filters still work?",
      "**They should.** They’re set up in Gmail, and Google uses them to sort new mail. Our privacy policy says our Mail app can change Gmail settings, including filters, so look through yours after you connect it. We haven’t tried this.",
      "How Gmail filters work",
      "https://support.google.com/mail/answer/6579?hl=en",
    ],
    [
      "What can Agent-Native Mail read and keep?",
      "**Our privacy policy says our Mail app can read your messages and attachments, send mail you write, and change labels and Gmail settings such as filters.** It doesn’t say which version it means. It says that information isn’t sold, used for ads or used to train general AI models. It also says Mail looks up your contacts, that Google data can be shared with companies that help run the service, and that deleted information may stay in backups for a while. Don’t connect an account that holds mail you couldn’t share.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "How do I remove Agent-Native Mail?",
      "**Take away its access in your Google Account, in the list of linked apps.** That stops it reading your mail. It doesn’t delete what’s already stored, so email support@builder.io and ask for that too.",
      "Contact us about Agent-Native",
      "https://www.agent-native.com/contact/",
    ],
    [
      "Will it free up my Gmail storage?",
      "**No.** Your mail still counts toward your Google account’s storage limit, which is up to 15 GB for a free account. To get space back, delete large messages, or files in Google Drive and Google Photos, then empty the trash in each one.",
      "What counts toward Google storage",
      "https://support.google.com/drive/answer/6374270?hl=en",
    ],
    [
      "Can I turn off the AI in Gmail instead?",
      "**Mostly, and you don’t need another app to do it.** In Gmail’s settings, turn off “Smart features in Google Workspace” to stop Gemini’s summaries and drafts. Turning off “Smart features in Gmail, Chat, and Meet” stops suggested text too, but it also takes away the Promotions and Social tabs.",
      "Gmail’s smart feature settings",
      "https://support.google.com/mail/answer/15604322?hl=en",
    ],
    [
      "Which version does this review cover?",
      "**The newer one, which opens in the Agent-Native desktop app.** It’s separate from the open-source version.",
      "Agent-Native Mail",
      "https://www.agent-native.com/apps/mail/",
    ],
  ],
  method: [
    [
      "Compatibility doesn’t apply here. Both apps open the same mailbox, and neither has a file format of its own for another app to open.",
    ],
  ],
};
