import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mail: AppGuide = {
  id: "mail",
  name: "Agent-Native Mail",
  path: "/apps/reviews/mail/",
  title: "Agent-Native Mail review 2027: Can it replace Gmail’s inbox?",
  description:
    "Agent-Native Mail is a quieter inbox for the Gmail account you already have, and you can move through conversations with the keyboard. See what it can and cannot do beside Gmail.",
  edition: "Reviewed December 2026",
  choice: "A free, early inbox for the Gmail account you already have",
  reason:
    "Agent-Native Mail is a free, early inbox for the Gmail account you already have, for people who find Gmail’s page too busy and want to move through conversations from the keyboard. Keep Gmail beside it: we haven’t confirmed a phone app, offline mail or several accounts in one list yet, and it is our own app.",
  verdict: {
    intro:
      "Agent-Native Mail is an early inbox for the Gmail account you already have. We make it. **Can a quieter list handle your mail, or do you still need Gmail beside it?**",
    good: [
      "**You can keep your address.** Our Mail page says you can use the Gmail account you already have.",
      "**You can work from the keyboard.** Our listing says you can move through conversations with the keyboard and see the thread as you reply.",
    ],
    bad: [
      "**It may not replace the Gmail app on your phone.** We haven’t confirmed a phone app, offline mail or several accounts in one list.",
      "**Disconnecting doesn’t delete what it stored.** Removing its access in your Google Account stops it reading your mail.",
      "**Stored mail stays until you ask.** The privacy policy says you have to ask to have anything already stored deleted.",
    ],
  },
  window: {
    src: "/store-preview/mods/mail-priority-inbox.webp?v=68e33e8f51",
    width: 992,
    height: 620,
    alt: "Agent-Native Mail with the Priority Inbox mod, showing tabs for All, Important, Other and Studio above invented messages sorted into High, Medium and Low",
  },
  slides: [
    {
      src: "/store-preview/guides/mail/mail-unanswered-questions-close.webp",
      alt: "A reply in Agent-Native Mail, with a list showing that one of three questions hasn’t been answered",
      caption: "Shown with our Unanswered questions mod.",
    },
  ],
  originalLead:
    "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
  headline: "What does Agent-Native Mail look like?",
  body: "**It will feel like a quieter Gmail: one line per conversation, in the account you already have.** The optional Priority Inbox mod is designed to group messages by importance.\n\nIf you’d prefer to read a message alongside the list, Gmail already has that option.",
  result:
    "Connecting your Google account gives the app access to your mail. If it belongs to an employer or school, check whether they allow outside apps to read it.",
  snag: "Agent-Native Mail is still in alpha. Keep Gmail on your phone and check there first if a message seems to be missing.",
  comparison: "Features",
  tradeoff:
    "**Gmail has filters, a reading pane, its own phone apps and offline mail in Chrome.** Some of those need switching on, and Gmail also summarizes long conversations for free in some languages.\n\nA question mark for Agent-Native Mail means we haven’t confirmed that feature. Gmail’s answers come from Google’s help pages. We haven’t confirmed a phone app, offline mail or several accounts in one list for Agent-Native Mail yet.",
  compatibility: {
    heading: "Does Agent-Native Mail work with Outlook or several accounts?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep Gmail beside it while you decide, especially for phone, offline and multi-account mail.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Gmail account",
          cells: [
            { status: "unknown", text: "Listed, not tested" },
            "Our listing says you can use the Gmail account you already have. **You can keep using Gmail beside it**.",
          ],
        },
        {
          app: "Outlook, iCloud or Yahoo mail",
          cells: [
            { status: "missing", text: "Gmail only" },
            "Connects only to Gmail, not Outlook, iCloud or Yahoo.",
          ],
        },
        {
          app: "Several accounts in one list",
          cells: [
            { status: "unknown", text: "Not confirmed" },
            "**We haven’t confirmed that it can show more than one account together**.",
          ],
        },
      ],
    },
    body: "**If the account belongs to an employer or school, check whether outside apps may read it first.** Gmail’s phone app already shows several accounts together, and Thunderbird can show them all in one inbox on a computer.",
    evidence: {
      label: "How to add other accounts to the Gmail app",
      href: "https://support.google.com/mail/answer/6078445?hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Mail if you have one Gmail account, find Gmail’s page too busy and enjoy testing new tools.** Start with a spare Gmail account if you have one, and keep Gmail open beside it while you decide.\n\n**Stay with Gmail if you need several accounts together on your phone, offline mail or a phone app.** We haven’t confirmed any of those here, and staying suits you too if you have mail you wouldn’t want another company to have access to.\n\nIf AI in Gmail is what bothers you, try turning it off in Gmail’s settings before you switch anything.",
  feedback:
    "Builder.io makes Agent-Native Mail and runs this site. Too many features in the table are still unknown, so its features aren’t graded yet.\n\nThe pictures show how the Split Reading Pane and Priority Inbox mods change the inbox. We haven’t tried those mods. We grade our own apps by the same rules as the others. Gmail’s feature descriptions come from Google’s help pages. The close-up of the Unanswered questions mod is cropped from our own picture and shows invented mail.",
  original: "gmail",
  notes: {
    accounts:
      "Gmail’s phone app has an All inboxes view. On a computer, you switch between accounts. Agent-Native Mail joins several Gmail accounts in one inbox.",
    "search-mail":
      "Gmail searches by sender, by subject line and by words inside messages. Agent-Native Mail searches across every connected inbox with one query.",
    "attach-files":
      "In Gmail you attach files when composing, and you can download attachments you receive. Agent-Native Mail attaches files while you write, and lets you download what you receive.",
    "reading-pane":
      "In Gmail, turn on the reading pane in the Inbox settings. In Agent-Native Mail, there’s the Split Reading Pane mod. A published picture shows it, but we haven’t tried it.",
    labels:
      "Agent-Native Mail keeps your Gmail labels and adds labels of its own, each with its own tab.",
    tabs: "Gmail has set tabs such as Promotions and Social. Agent-Native Mail has an Add Split button for making your own.",
    rules:
      "Gmail uses filters. Agent-Native Mail sorts mail with rules you describe in plain words, including labelling and archiving.",
    snooze: "Agent-Native Mail snoozes a message until a time you pick.",
    "send-later": "Agent-Native Mail sends later at a time you pick.",
    offline:
      "Gmail works offline in Chrome once you turn it on. Agent-Native Mail needs a connection. We found no offline mode in it.",
    summaries:
      "Gmail summarizes long conversations for free in supported languages, with smart features turned on. Agent-Native Mail summarizes a conversation when you ask.",
    shortcuts:
      "Many Gmail shortcuts are off until you turn them on in Settings. Our listing says you can work through your inbox from the keyboard.",
    share: "Agent-Native Mail can copy a link to a conversation.",
    phone:
      "Gmail has its own Android and iPhone apps. Agent-Native Mail has no phone app of its own.",
    address: "Our Mail page says you can keep using your Gmail account.",
  },
  studies: {},
  stories: [
    {
      kind: "images",
      id: "less-noise",
      heading: "What’s the quickest way to a quieter inbox?",
      body: "**Start with the clutter you can name.** If it’s newsletters or social updates, try Gmail’s Promotions and Social tabs or filter a particular sender.\n\nIf the problem is picking out what needs an answer first, Agent-Native Mail shows tabs such as Important and Other.\n\nThe optional Priority Inbox mod adds High, Medium and Low groups. We haven’t tested how well it sorts real mail.",
      images: [
        {
          label: "Agent-Native Mail with the Priority Inbox mod",
          src: "/store-preview/mods/mail-priority-inbox.webp?v=68e33e8f51",
          alt: "Agent-Native Mail’s inbox with invented conversations in three groups: High, Medium and Low",
        },
      ],
    },
    {
      kind: "images",
      id: "missed-questions",
      heading: "Can it catch a question I forgot to answer?",
      body: "**The Unanswered questions mod is designed to spot gaps in a draft.** Imagine someone asks how much a job will cost, when it will be ready and who signs off.\n\nYou give a price and a date.\n\nThe missing answer is a name.\n\nOur published example shows the mod pointing out an unanswered question. We haven’t tested it on real mail, so compare an important reply with the original before you send it.",
      images: [
        {
          label: "Agent-Native Mail with the Unanswered questions mod",
          src: "/store-preview/guides/mail/mail-unanswered-questions-full.webp",
          alt: "A reply in Agent-Native Mail, with a list showing that one of three questions hasn’t been answered",
          width: 1440,
          height: 900,
        },
      ],
    },
    {
      kind: "images",
      id: "reading-pane",
      heading: "Can I read mail beside the list?",
      body: "**Yes, and Gmail can already do it.** Turn on the reading pane in Gmail’s Inbox settings if that’s all you need.\n\nIn our published example, the optional Split Reading Pane mod keeps Agent-Native Mail’s inbox on the left and opens a conversation on the right. The sender and subject take up two short lines in the list.\n\nWe haven’t tried the mod.",
      images: [
        {
          label: "Agent-Native Mail with the Split Reading Pane mod",
          src: "/store-preview/mods/mail-split-pane.webp?v=2b8bf469e3",
          alt: "Agent-Native Mail with a list of senders and subjects on the left and an open conversation on the right",
          width: 1248,
          height: 780,
        },
      ],
    },
  ],
  questions: [
    [
      "Will my Gmail filters still work?",
      "**They should.** They’re set up in Gmail, and Google uses them to sort new mail. Our privacy policy says our Mail app can change Gmail settings, including filters.\n\nWe haven’t tested filters with it, so look through yours after you connect.",
      "How Gmail filters work",
      "https://support.google.com/mail/answer/6579?hl=en",
    ],
    [
      "What can Agent-Native Mail read and keep?",
      "**Our privacy policy says our Mail app can read your messages and attachments, send mail you write, and change labels and Gmail settings such as filters.** It doesn’t say which version it means; the information isn’t sold, used for ads or used to train general AI models, and Mail also looks up your contacts.\n\nGoogle data can be shared with companies that help run the service, and deleted information may stay in backups for a while, so don’t connect an account with mail you couldn’t share.",
      "How Agent-Native handles Google data",
      "https://www.agent-native.com/privacy",
    ],
    [
      "How do I remove Agent-Native Mail?",
      "**Take away its access in your Google Account, in the list of linked apps.** That stops it reading your mail. It doesn’t delete what’s already stored, so write to us through our contact page and ask for that too.",
      "Contact us about Agent-Native",
      "https://www.agent-native.com/contact/",
    ],
    [
      "Will it free up my Gmail storage?",
      "**No.** Your mail still counts toward your Google account’s storage limit (15 GB free), so delete large messages or files in Drive and Photos, then empty the trash in each.",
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
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source version.",
      "Agent-Native Mail",
      "https://www.agent-native.com/apps/mail/",
    ],
  ],
  method: [
    [
      "We removed Gmail’s Development grade because blog posts, mobile updates and a limited rollout don’t give a complete web release record.",
    ],
    [
      "We used its listing in Apps & Mods and our published pictures of the mods. We haven’t tried those mods.",
    ],
    [
      "Both apps open the same mailbox. We haven’t tested how well rules, signatures and settings come across, so there’s no Compatibility grade.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Gmail.",
    ],
    [
      "Gmail is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
};
