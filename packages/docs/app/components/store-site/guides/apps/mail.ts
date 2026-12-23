import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mail: AppGuide = {
  id: "mail",
  name: "Agent-Native Mail",
  path: "/apps/reviews/mail/",
  title: "Agent-Native Mail review 2027: Can it replace Gmail’s inbox?",
  description:
    "Agent-Native Mail is a free, simpler-looking inbox for your Gmail account. See who it suits, what it can read and keep, and who should stay in Gmail.",
  edition: "Reviewed December 2026 · Alpha · Web version",
  choice: "A free, early inbox for the Gmail account you already have",
  reason:
    "Agent-Native Mail suits people with one Gmail account who like trying new tools early. **It works with the account you have, so you can keep using Gmail beside it.** Stay with Gmail if you want several accounts together on your phone.",
  verdict: {
    intro:
      "Agent-Native Mail is another way to work through the Gmail account you already have. We make it. It’s a newer version of Mail, separate from the open-source one. **The everyday jobs work: reading and answering mail, searching, adding labels, snoozing and sending later.** We used the web version for one evening with a test account, so we don’t know how it copes with years of real mail. Keep Gmail as your main inbox for now, and try this one beside it.",
    good: [
      "**It works with the Gmail account you have.** You keep your address, your mail and your labels.",
      "**Mail can wait until you’re ready for it.** You can send a message away until later, schedule one to go out, or ask for a reminder if nobody replies.",
      "**You can clear your inbox from the keyboard.** J and K move through the list, R replies and E archives. You can open a full list of shortcuts inside the app.",
      "**The assistant can start a reply for you.** It finds the message, writes a draft and leaves the sending to you. It needs an AI account, which may cost money.",
    ],
    bad: [
      "**Some features are off and hard to find.** The button for sharing a conversation is hidden, and you can’t add saved text to a message that’s already open, until you turn on Sharing and Snippets under Labs. Labs isn’t in the Settings list, so search Settings for it.",
      "**It may not replace the Gmail app on your phone.** We haven’t confirmed a phone app, offline mail or several accounts in one list.",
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
      src: "/store-preview/guides/mail/unanswered-questions-agent-native-mail.webp",
      alt: "A reply in Agent-Native Mail, with a list showing that one of three questions hasn’t been answered",
      caption:
        "The Unanswered questions mod compares your reply with what you were asked. Email addresses are removed.",
    },
  ],
  originalLead:
    "/store-preview/guides/gmail-alternatives/gmail-inbox-by-google.webp",
  headline: "What does Agent-Native Mail look like?",
  body: "It’s less crowded than Gmail. In the picture at the top of this page, tabs run above the messages, one line per conversation fills the page, and a few icons sit at the side. **There’s very little in the inbox besides your messages.** The Priority Inbox mod is added there, which is meant to put important conversations first.",
  result:
    "Connecting your Google account gives the app access to your mail. **If the account belongs to an employer or a school, ask them first**, because they can block outside apps and may have rules about who can read your mail.",
  snag: "Agent-Native Mail is still an alpha. **Keep Gmail on your phone**, and look there first if a message seems to be missing.",
  comparison: "Features",
  tradeoff:
    "**Both apps have labels, snoozing, sending later and keyboard shortcuts.** Gmail does more that we can confirm. It has filters, a reading pane, its own phone apps and offline mail in Chrome, though some of those need switching on. It also summarizes long conversations for free in some languages. Agent-Native Mail’s assistant summed up our short test conversation when we named it, but we haven’t tried a long one. It needs an AI account, which may cost money. A question mark for Agent-Native Mail means we haven’t confirmed it. Gmail’s answers come from Google’s help pages.",
  compatibility: {
    heading: "Does Agent-Native Mail work with Outlook or several accounts?",
    body: "Our listing names only Gmail, not Outlook, iCloud or Yahoo. **If you want those in the same list, Gmail’s phone app already does that.** On a computer, Gmail lets you switch from one Google account to another, and Thunderbird is a free app that can show them all in one inbox. Agent-Native Mail’s menu offers to add another account, but we haven’t tried it with two, so don’t switch for that reason alone.",
    evidence: {
      label: "How to add other accounts to the Gmail app",
      href: "https://support.google.com/mail/answer/6078445?hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Mail if you have one Gmail account, find Gmail’s page too busy and enjoy testing new tools.** Start with a spare Gmail account if you have one, and keep Gmail open beside it while you decide.\n\n**Stay with Gmail if you need several accounts together on your phone, offline mail or a phone app.** We haven’t confirmed any of those here. Stay, too, if you have mail you wouldn’t want another company to have access to. If AI in Gmail is what bothers you, try turning it off in Gmail’s settings before you switch anything.",
  feedback:
    "Builder.io makes Agent-Native Mail and runs this site. We’ve used the web version for one evening. Too many features in the table are still unknown, so its features aren’t graded yet. The one mod in the table is there because a published picture shows it, though we haven’t tried it. Agent-Native Mail doesn’t have a user feedback grade. Its development isn’t graded either, and it gets an overall score only once every grade is in. What we say about Gmail’s features comes from Google’s help pages, and its user feedback comes from public reviews and posts.",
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
          alt: "A narrow message list with names and subjects cut short, beside an open conversation in Agent-Native Mail",
          width: 1098,
          height: 460,
        },
      ],
      credit: [
        "Our own published picture, with an invented mailbox. We cropped it.",
      ],
    },
  ],
  questions: [
    [
      "Will my Gmail filters still work?",
      "**They should.** They’re set up in Gmail, and Google uses them to sort new mail. Our privacy policy says our Mail app can change Gmail settings, including filters. We haven’t tested filters with it, so look through yours after you connect.",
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
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source version. We used it on the web.",
      "Agent-Native Mail",
      "https://www.agent-native.com/apps/mail/",
    ],
  ],
  method: [
    [
      "We used the web version of Agent-Native Mail on December 22, 2026, in one browser with one test account. We only sent messages to that same account. We haven’t tried the mods.",
    ],
    [
      "Compatibility doesn’t apply here. Both apps open the same mailbox, and neither has a file format of its own for another app to open.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Gmail.",
    ],
    [
      "Gmail is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
};
