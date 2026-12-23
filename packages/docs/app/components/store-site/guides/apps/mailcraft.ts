import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "MailCraft brings back classic Outlook’s layout. Try the sample inbox in the Store. For Microsoft 365 work mail or .pst files, use MailCraft’s desktop app.",
  edition:
    "Reviewed December 2026 · Tested on the web in 0.18.0 · Store version 0.17.1",
  choice: "A free mail and calendar app that looks like classic Outlook",
  reason:
    "**Try the classic Outlook layout in the Store.** To open a .pst file or connect your Microsoft 365 work account, download MailCraft’s desktop app. Keep Outlook installed while you check that you can sign in and send mail.",
  verdict: {
    intro:
      "MailCraft is a free, open-source mail app for Windows, Mac and Linux. **The desktop app imports .pst files and connects to Microsoft 365 work accounts.** The Store edition does neither. It opens a sample mailbox so you can try the layout. We used invented mail in the browser. Our advice about real accounts and meetings comes from MailCraft’s documentation and people who use it.",
    good: [
      "**Your hands will know where to go.** In the sample mailbox, the folders, reading pane and ribbon were where classic Outlook puts them. Mail you flag joins your tasks in one list, sorted by when it’s due. If the ribbon takes up too much room, you can fold it to a single row.",
      "**The desktop app can bring your old mail with you.** MailCraft says it imports mail, contacts, calendar entries and tasks from an Outlook .pst file and keeps them on your computer. Notes and journal entries are kept, but there’s no screen to read them in yet. If you go back to Outlook, MailCraft can’t save a .pst for you.",
      "**The desktop app helps you plan meetings.** With a Microsoft 365 work account, MailCraft says you can check when colleagues are free, add a Teams link, track replies and suggest another time. You can compare calendars one day at a time, but you can’t book a room. Try an invitation with a colleague before you rely on it.",
    ],
    bad: [
      "**Your work account may block MailCraft.** One user’s employer wouldn’t allow outside apps. MailCraft’s makers also warn that some Outlook.com accounts can receive mail but can’t send it. Try sending yourself a message from the desktop app before you switch.",
      "**You sort most of the mail yourself.** Outlook’s Focused Inbox and Quick Steps are missing, and so is a Snooze button. In the desktop app, Gmail accounts keep Gmail’s own groups, such as Promotions. For other accounts, rules can move newsletters as they arrive, but you make each rule.",
      "**It’s quiet when it’s closed.** On a computer, meeting reminders and new mail alerts appear only while MailCraft is running, and a message you set to send later goes out late if it isn’t. A setting can keep MailCraft on in the background after you close the window. There’s no iPhone app, and the Android one takes Microsoft accounts only.",
    ],
  },
  window: {
    src: "/store-preview/guides/mailcraft/mailcraft-one-row-ribbon.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s sample inbox, with a one-row ribbon across the top, folders on the left and a message open on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
      alt: "MailCraft’s sample inbox with the ribbon opened to its full height",
      caption:
        "The full ribbon, closer to older versions of Outlook. Picture from MailCraft’s makers.",
      source: "https://github.com/UCSLabs/mailcraft",
    },
    {
      src: "/store-preview/guides/mailcraft/mailcraft-tasks.webp",
      alt: "MailCraft’s to-do list, with tasks and two flagged messages grouped by due date",
      caption: "Tasks and flagged mail share one list, grouped by due date.",
    },
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
      alt: "A week of invented meetings in MailCraft’s calendar",
      caption:
        "A week in the sample calendar. Picture from MailCraft’s makers.",
      source: "https://github.com/UCSLabs/mailcraft",
    },
  ],
  originalLead: "/store-preview/interfaces/notesui-outlook.webp",
  headline: "Does MailCraft feel like Outlook?",
  body: "Yes, if you mean classic Outlook. Folders sit on the left, the open message is on the right, and the ribbon keeps Delete, Reply and Move where you’d reach for them. The small habits carry over too, such as colored categories, pinned messages and folders you keep under Favorites. **If the new Outlook is what you’re trying to get away from, MailCraft brings the older layout back.**",
  result:
    "MailCraft is free. MailCraft for Business adds paid deployment, support and features for organizations. You keep your address and your mail provider, so any charges for your mailbox continue.",
  snag: "The Store opens a sample mailbox. To use your own account, download the desktop app from MailCraft.",
  comparison: "Features",
  tradeoff:
    "MailCraft’s desktop app supports rules, .pst imports and one list for all your inboxes. You can’t yet open or save attachments from an encrypted message. **It’s weaker when other people are involved.** MailCraft can’t show you meeting rooms or email invitations from a Gmail account yet, and it has no iPhone app. MailCraft’s clearest win is its own Linux app.",
  compatibility: {
    heading: "Does MailCraft work with Gmail and Outlook.com?",
    body: "MailCraft says the desktop app supports parts of both services. **With a Microsoft 365 work account, you get mail, a calendar and invitations.** Outlook.com brings in mail and your calendar, but many newer accounts can’t send, and meeting invitations and replies may never arrive. Gmail brings in mail, but not your contacts, and a draft you start in MailCraft stays on that computer. You can look at a Google calendar through a web link, but you can’t change it there. iCloud, Fastmail and Nextcloud calendars can be shown but not changed. MailCraft can’t email meeting invitations from a Gmail account yet. Whatever you connect, send a friend a message before you rely on it. With Microsoft 365, test an invitation with a colleague too. With anything else, keep your meetings in the app you use now.",
    evidence: {
      label: "MailCraft’s own list of what’s missing",
      href: "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Try MailCraft if you miss classic Outlook or want a desktop mail app on Linux.** In MailCraft’s desktop app, start with one account and send yourself a message. If you use Microsoft 365, answer a meeting invitation too. Keep Outlook installed while you check that your account works.\n\n**Stay with Outlook if you depend on Quick Steps or your employer won’t approve another mail app.**",
  feedback:
    "For this review we used MailCraft 0.18.0 in a browser with a sample mailbox. The Store installs web version 0.17.1. We haven’t connected a real account or tried the desktop app. For features outside the sample mailbox, we used MailCraft’s documentation, release notes and list of known gaps. What we say about Outlook comes from Microsoft pages we’d recorded by December 21, 2026. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it.",
  original: "outlook",
  questions: [
    [
      "Is MailCraft really free?",
      "**Yes, the app is free for everyone.** MailCraft for Business adds paid deployment, support and features for organizations. The code is public under the MIT and Apache 2.0 licenses, which let anyone use or change it. You still pay for your mailbox if you do today.",
      "MailCraft’s license",
      "https://github.com/UCSLabs/mailcraft#license",
    ],
    [
      "Can I use MailCraft and Outlook at the same time?",
      "**Yes, with MailCraft’s desktop app.** Both apps can show the same mailbox if your mail lives on a server, as it does with Microsoft 365 and Gmail. A .pst file you import into the desktop app is a separate copy. Later changes won’t carry over.",
      "What MailCraft connects to",
      "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
    ],
    [
      "Will MailCraft work with my work account?",
      "**Use MailCraft’s desktop app for a Microsoft 365 work account.** Your company may need to approve it first. Check with your administrator before you switch.",
      "MailCraft’s known gaps",
      "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    ],
    [
      "Is there a MailCraft app for my phone?",
      "**Only for Android, and only with Microsoft accounts.** On an iPhone, or with Gmail, keep using the mail app you have. Read and deleted messages should still match, because both apps use the same mailbox.",
      "MailCraft on Google Play",
      "https://play.google.com/store/apps/details?id=work.mailcraft.android",
    ],
    [
      "Does MailCraft have AI in it?",
      "**Not in its window.** There’s no assistant and no writing button. People who already use an AI app can connect it to MailCraft, but that takes some setup.",
      "Connecting an AI app to MailCraft",
      "https://github.com/UCSLabs/mailcraft/blob/main/docs/mcp.md",
    ],
    [
      "Do Outlook add-ins work in MailCraft?",
      "**No.** If your company relies on one, such as a button for reporting suspicious mail, that alone may keep you on Outlook. One IT manager gave it as a reason they couldn’t switch.",
      "Their request to MailCraft",
      "https://github.com/UCSLabs/mailcraft/issues/2269",
    ],
  ],
  reports: [
    {
      name: "MailCraft",
      love: "**Shared calendars worked.** One person tried an Exchange Online test account and could use both their own calendar and shared calendars.",
      miss: "**Getting an account connected.** One person’s employer blocked third-party apps in Microsoft 365. Another couldn’t set up their POP3 accounts.",
      quotes: [
        {
          text: "I have hooked up a test account to it and it actually seems to work, in a similar manner to Thunderbird's recent MSGraph based implementation, but with full calendar and shared calendar support in Exchange online",
          source: "Mastodon, November 2026",
          href: "https://fosstodon.org/@gnuplusmatt/117675577371493018",
        },
        {
          text: "My organisation's Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2902",
        },
        {
          text: "I wanted to configure all my pop3 accounts ( I only have pop3 ) in mailcraft, but it seems to be impossible.",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2874",
        },
      ],
    },
  ],
  studies: {},
  stories: [
    {
      kind: "images",
      id: "old-mail",
      heading: "Can I bring years of old mail?",
      body: "**You need the desktop app to import a .pst file.** MailCraft says you can choose where to put the mail and calendar entries and see a report of what came across. Keep the original file. We haven’t tried the desktop import, and MailCraft can’t save a .pst to take back to Outlook. It can’t open an .ost file. For mail still on the server, connect your account in the desktop app.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window, with choices for where an old Outlook file’s mail and calendar should go",
        },
      ],
      credit: [
        "Picture from ",
        {
          text: "MailCraft’s makers",
          href: "https://github.com/UCSLabs/mailcraft",
        },
        ", showing a sample .pst file. Use the desktop app to import your own.",
      ],
    },
    {
      kind: "images",
      id: "meetings",
      heading: "Can I run my meetings from it?",
      body: "**Use the desktop app with a Microsoft 365 work account.** MailCraft’s documentation says you can invite people, see when they’re free, add a Teams link and watch the replies come in. MailCraft asks before it sends anyone an update or a cancellation. Don’t use it for meetings on a personal Outlook.com account yet, because its makers say invitations, replies and cancellations may not reach anyone. Support for a company’s own Exchange server is an early preview. MailCraft won’t email invitations from a calendar kept only on your computer. The striped rows in this sample are two people it had no information for.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/mailcraft/mailcraft-find-a-time.webp",
          alt: "MailCraft’s meeting window comparing three people on one day, with no information for two of them",
        },
      ],
      credit: ["MailCraft’s sample calendar. The people are invented."],
    },
    {
      kind: "images",
      id: "newsletters",
      heading: "Can it keep newsletters away from real people?",
      body: "MailCraft’s guide says the desktop app can show Gmail’s own groups, such as Promotions and Social. With other accounts, it takes some work. Outlook can split mail into Focused and Other. In MailCraft, make a rule from a message, tick the sender and pick a folder. **MailCraft offers to run the rule on messages already in the inbox.** Another tool, Clean Up, lists the senders in a folder and is meant to unsubscribe you from several at once. We made a mod that shows people and mailing lists as two tabs. It only works in the Store version of MailCraft, which holds sample mail.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-create-rule.webp",
          alt: "MailCraft’s rule window, with the sender and subject of a sample invoice offered as conditions",
        },
        {
          label: "MailCraft with the Split inbox mod",
          src: "/store-preview/mods/mailcraft-split-inbox.webp",
          alt: "MailCraft’s sample inbox with separate Direct and Lists tabs above the messages",
        },
      ],
      credit: ["The people and messages in MailCraft are invented."],
    },
  ],
};
