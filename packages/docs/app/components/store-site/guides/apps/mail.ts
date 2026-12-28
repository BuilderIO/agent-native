import { mailKeyboardTriage } from "../clips";
import { mailPerformance } from "../gmail-mail";
import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mail: AppGuide = {
  performance: mailPerformance.summary,
  id: "mail",
  name: "Agent-Native Mail",
  path: "/apps/reviews/mail/",
  quickTake:
    "Try **Agent-Native Mail** for keyboard shortcuts across inboxes. This alpha needs an internet connection.",
  title: "Agent-Native Mail review 2027: Can it replace Gmail’s inbox?",
  description:
    "Agent-Native Mail brings several Gmail accounts into one keyboard-first inbox with one search across all of them. See what it handles beside Gmail.",
  edition: "Reviewed December 2026",
  choice: "A free email client for Gmail",
  reason:
    "We make Agent-Native Mail, a free inbox that combines several Gmail accounts into one keyboard-first list you can search at once. **Keep Gmail beside it for phone alerts and offline mail.**",
  verdict: {
    intro:
      "**Agent-Native Mail** brings your Gmail accounts together on your computer. You’ll still need Gmail for phone alerts.",
    good: [
      "**Search several Gmail accounts at once.** One inbox brings connected Gmail accounts together so a single query covers all of them, instead of switching tabs as in Gmail on a computer.",
      "**Move through mail from the keyboard.** Step through threads with j and k or arrow keys, mark done or snooze in one keypress, and reply inline beside the conversation.",
      "**Shape your own inbox splits and rules.** Keep your Gmail labels, add custom tabs with Add Split, and write plain-language rules that label, archive, star or trash incoming mail.",
    ],
    bad: [
      "**Gmail accounts only.** It doesn’t connect to Outlook, iCloud or Yahoo mail.",
      "**No offline mode or phone app.** You need an internet connection, and you’ll keep Gmail on your phone for mobile mail and alerts.",
      "**Disconnecting stops new access, not stored data.** Revoking access in your Google Account stops it reading mail, while removing anything already stored requires contacting us.",
    ],
  },
  window: {
    src: "/store-preview/mods/mail-priority-inbox.webp?v=68e33e8f51",
    width: 992,
    height: 620,
    alt: "Agent-Native Mail with the optional Priority Inbox mod, showing All, Important, Other and Studio tabs above synthetic messages grouped into High, Medium and Low",
  },
  slides: [
    {
      src: "/store-preview/guides/mail/workshop-draft.webp",
      width: 762,
      height: 404,
      alt: "An unsent workshop agenda in Agent-Native Mail with the To field empty and Send, Send later and Remind me below the draft",
    },
    {
      src: "/store-preview/mods/mail-compose-dock-2.webp",
      width: 1440,
      height: 900,
      alt: "Agent-Native Mail’s single-line inbox list with All, Important and Add Split tabs, plus a docked reply draft showing Send, Send later and Remind me on synthetic mail",
      caption: "Shown with our Docked Compose mod.",
    },
  ],
  hideOriginalGallery: true,
  headline: "What does Agent-Native Mail look like?",
  body: "**It feels like a quieter Gmail: one line per conversation, your existing Gmail labels, and custom tabs you create with Add Split.**\n\nWe wrote the workshop agenda in the web app and left it unsent. The High, Medium and Low groups in the opening picture come from the Priority Inbox mod. The reply box in the second gallery picture comes from Docked Compose.",
  result:
    "**Everyday triage stays on the keyboard.** Move with j and k, press E to mark done or H to set a reminder, and open Mail Commands with ⌘K without turning on Gmail’s hidden shortcut settings.",
  snag: "**Agent-Native Mail is still in alpha and needs a live connection.** Phone alerts and offline mail still come from Gmail, and an employer or school can block outside apps.",
  comparison: "Features",
  tradeoff:
    "**Agent-Native Mail brings several Gmail accounts into one inbox on your computer and searches across all of them in one query.** In Gmail on a computer you switch accounts, while Gmail’s phone app already has an All inboxes view.\n\n**You give up Gmail’s offline mode in Chrome and its phone apps.** Both apps open the same Gmail mailbox, so you can try Agent-Native Mail without moving your address.",
  compatibility: {
    heading: "Does Agent-Native Mail work with Outlook or several accounts?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Use Agent-Native Mail for Gmail accounts. For an inbox that also includes Outlook or Yahoo, try Thunderbird.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Gmail account",
          cells: [
            {
              status: "verified",
              text: "Signs in with Google",
              source:
                "https://github.com/BuilderIO/agent-native/tree/main/templates/mail",
            },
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
            { status: "verified", text: "Tested with simulated accounts" },
            "**Read several accounts in one list.** On Linux, Agent-Native Mail combined two simulated Gmail accounts in one inbox. We tested search with one connected Gmail account, so we can’t say how it ranks matches across accounts.",
          ],
        },
      ],
    },
    body: "**An employer or school may not allow outside apps on its Google accounts.** Gmail’s phone app already shows several accounts together, and Thunderbird can combine Gmail, Outlook and Yahoo in one desktop inbox.",
    evidence: {
      label: "How to add other accounts to the Gmail app",
      href: "https://support.google.com/mail/answer/6078445?hl=en",
    },
  },
  takeaway:
    "**Try Agent-Native Mail if you juggle several Gmail accounts on a computer** and want one search across all of them, keyboard triage and custom inbox splits without leaving your Gmail address.\n\n**Stay with Gmail if you rely on offline access in Chrome or one app across phone and desktop.** If you only want less clutter in a single inbox, switch off Gmail’s Promotions and Social tabs first.",
  feedback:
    "Builder.io makes Agent-Native Mail and runs this site. We grade our own apps by the same rules as the others.\n\nOn Linux, Agent-Native Mail combined two simulated Gmail accounts in one inbox. We tested search with one connected Gmail account, so we can’t say how it ranks matches across accounts. The Compatibility grade covers opening saved .eml and .mbox files. We didn’t test whether Gmail rules, signatures or settings carry over. We didn’t test the pictured mods (Priority Inbox, Docked Compose, Unanswered questions and Split Reading Pane). Gmail’s feature descriptions come from Google’s help pages.",
  original: "gmail",
  notes: {
    accounts:
      "Gmail’s phone app has an All inboxes view. On a computer, you switch between accounts. Agent-Native Mail joins several Gmail accounts in one inbox.",
    "search-mail":
      "Gmail searches by sender, by subject line and by words inside messages. Agent-Native Mail searches across every connected inbox with one query using Gmail search syntax, and can filter to one account or save a search.",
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
      "Many Gmail shortcuts are off until you turn them on in Settings. In Agent-Native Mail, j and k or the arrow keys move through conversations.",
    share: "Agent-Native Mail can copy a link to a conversation.",
    phone:
      "Gmail has its own Android and iPhone apps. Agent-Native Mail has no phone app of its own.",
    address: "Our Mail page says you can keep using your Gmail account.",
  },
  studies: {},
  stories: [
    {
      kind: "images",
      id: "multi-account-search",
      heading: "Can I search several Gmail accounts at once?",
      body: "**Mail’s documentation says one search covers every connected Gmail account.** You can narrow the results with Gmail filters like from: and is:unread.\n\nA subject search found the right conversation in the one mailbox we connected. We haven’t tested a search across two accounts.",
      images: [],
    },
    {
      kind: "images",
      id: "keyboard-triage",
      heading: "Can I clear my inbox without using the mouse?",
      body: "**Press E to mark a thread done or H to set a reminder.** You can read, reply, snooze and archive from the keyboard, with your draft right below the conversation.\n\nThe checklist beside the draft comes from the optional Unanswered questions mod. It flags one missed question in this sample thread.",
      images: [
        {
          label: "Agent-Native Mail with the Unanswered questions mod",
          src: "/store-preview/guides/mail/mail-unanswered-questions-full.webp",
          alt: "An open synthetic thread in Agent-Native Mail with a reply draft, Send later and Remind me controls, keyboard hints along the bottom, and the optional Unanswered questions mod flagging one missed question",
          width: 1440,
          height: 900,
        },
      ],
      clip: mailKeyboardTriage,
    },
    {
      kind: "images",
      id: "splits-and-rules",
      heading: "How can I sort incoming mail into tabs?",
      body: "**Choose Add Split to give a person or topic its own inbox tab.** You can also describe a rule in plain words to label, archive, star or trash incoming messages.\n\nReading a message beside your inbox is a separate feature. The optional Split Reading Pane mod adds it to Mail. Gmail includes a reading pane in its Inbox settings.",
      images: [
        {
          label: "Agent-Native Mail",
          src: "/store-preview/guides/mail/new-split.webp",
          alt: "The New Split Inbox form in Agent-Native Mail, with Studio reviews as the tab name and “Studio review” as the subject filter",
          width: 1022,
          height: 1126,
        },
      ],
    },
  ],
  questions: [
    [
      "Will my Gmail filters still work?",
      "**They should.** They’re set up in Gmail, and Google uses them to sort new mail. Our privacy policy says our Mail app can change Gmail settings, including filters.\n\nWe haven’t tested filters with it.",
      "How Gmail filters work",
      "https://support.google.com/mail/answer/6579?hl=en",
    ],
    [
      "What can Agent-Native Mail read and keep?",
      "**Our privacy policy says our Mail app can read your messages and attachments, send mail you write, and change labels and Gmail settings such as filters.** It doesn’t specify which edition it means; the data isn’t sold, used for ads or used to train general AI models, and Mail also looks up your contacts.\n\nGoogle data can be shared with companies that help run the service, and deleted information may stay in backups for a while.",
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
      "**The newer one, which opens on the web or in the Agent-Native desktop app.** It’s separate from the open-source template.",
      "Agent-Native Mail",
      "https://www.agent-native.com/apps/mail/",
    ],
  ],
  method: [
    [
      "We confirmed Gmail updates on the web in five months. Google’s announcements don’t tell us when every rollout finished.",
    ],
    [
      "We checked the product listing, template code and screenshots. On Linux, Agent-Native Mail combined two simulated Gmail accounts in one inbox. We tested search with one connected Gmail account, so we can’t say how it ranks matches across accounts. We didn’t test the pictured mods.",
    ],
    [
      "The Compatibility grade covers opening saved .eml and .mbox files. We didn’t test whether Gmail rules, signatures or settings carry over.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Gmail.",
    ],
    [
      "Gmail is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
};
