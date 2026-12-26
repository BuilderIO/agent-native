import { clipSlide, mailcraftInbox } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "MailCraft’s sample inbox shows its classic Outlook layout. Its makers say the desktop app can import .pst files, but it can’t save them back out.",
  edition: "Reviewed December 2026 · Agent-Native version 0.17.1",
  choice: "A free mail and calendar app that looks like classic Outlook",
  reason:
    "**Try the classic Outlook layout in Apps & Mods.** To open a .pst file or connect your Microsoft 365 work account, download MailCraft’s desktop app and check that you can sign in and send mail.",
  verdict: {
    intro:
      "**The version in Agent-Native lets you try the layout with sample mail.** It can also open mail you saved on this computer as .eml or .mbox files, but it can’t connect to a live inbox, send or receive mail. For that, you’ll need MailCraft’s free, open-source desktop app for Windows, Mac or Linux. Its makers describe support for Outlook archives and Microsoft 365 work accounts. We didn’t connect an account or import an archive.",
    good: [
      "**The layout is familiar if you use classic Outlook.** MailCraft’s guide says you can shrink the ribbon to one row to leave more room for your mail.",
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
    src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s inbox with the full ribbon open, folders on the left and a message on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
      alt: "A week of invented meetings in MailCraft’s calendar",
      source: "https://github.com/UCSLabs/mailcraft",
    },
    clipSlide(mailcraftInbox),
  ],
  originalLead: "/store-preview/interfaces/notesui-outlook.webp",
  headline: "Does MailCraft feel like Outlook?",
  body: "**MailCraft’s makers show a familiar view for anyone who used classic Outlook.** The Agent-Native version opens a sample mailbox in that layout, so you can try the arrangement. Mail saved as .eml or .mbox files opens in it too.",
  result:
    "MailCraft is free. MailCraft for Business adds paid deployment, support and features for organizations. You keep your address and your mail provider, so any charges for your mailbox continue.",
  snag: "The Agent-Native version opens a sample mailbox and can read .eml or .mbox files saved on this computer. To use your own account live, download the desktop app from MailCraft.",
  comparison: "Features",
  tradeoff:
    "**MailCraft’s desktop app looks strongest for handling several inboxes on Linux.** Its makers describe a combined list, rules and Outlook archive imports. Check two things before you move a work account. MailCraft can’t open or save attachments from encrypted messages, and it can’t book a meeting room.",
  compatibility: {
    heading: "Does MailCraft work with Gmail and Outlook.com?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Start with one account in the desktop app, send yourself a message, and keep Outlook installed while you check.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: ".eml or .mbox file (Agent-Native version)",
          cells: [
            { status: "partial", text: "Local files only" },
            "The Agent-Native version can open .eml and .mbox mail files saved on this computer. It can’t connect to a live inbox, send or receive mail, or open .pst files; those need the desktop app.",
          ],
        },
        {
          app: ".pst file (desktop app)",
          cells: [
            { status: "unknown", text: "Import described by its makers" },
            "MailCraft says the desktop app imports mail, contacts, calendar entries and tasks from an Outlook .pst file and keeps them on your computer. Notes and journal entries are kept with no screen to read them yet, and MailCraft can’t save a .pst back out.",
          ],
        },
        {
          app: "Microsoft 365 work account (desktop app)",
          cells: [
            { status: "unknown", text: "Described by its makers" },
            "MailCraft says you get mail, a calendar and invitations. You can check when colleagues are free, add a Teams link, track replies and suggest another time. Your employer may need to allow outside apps first; try an invitation with a colleague.",
          ],
        },
        {
          app: "Outlook.com and Gmail accounts",
          cells: [
            { status: "partial", text: "Partial by account" },
            "MailCraft says Outlook.com brings in mail and your calendar, but many newer accounts can’t send, and invitations may never arrive. Gmail brings in mail, but not your contacts. Drafts stay on that computer, and MailCraft can’t email invitations from a Gmail account yet. You can look at a Google calendar through a web link, but not change it.",
          ],
        },
      ],
    },
    body: "**With Microsoft 365, test an invitation before you rely on it.** With anything else, keep your meetings in the app you use now. MailCraft says iCloud, Fastmail and Nextcloud calendars can be shown but not changed.",
    evidence: {
      label: "MailCraft’s own list of what’s missing",
      href: "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Try MailCraft if you miss classic Outlook or want a desktop mail app on Linux.** In MailCraft’s desktop app, start with one account and send yourself a message. If you use Microsoft 365, answer a meeting invitation too. Keep Outlook installed while you check that your account works.\n\n**Stay with Outlook if you depend on Quick Steps or your employer won’t approve another mail app.**",
  feedback:
    "We used MailCraft’s documentation, release notes and list of known gaps, along with reports from people who use it. In the Agent-Native version, 0.17.1, we chose the .pst import command. MailCraft said the browser couldn’t import the file. We didn’t select a file or connect an account. Our information about the desktop app comes from MailCraft’s documentation. We used Microsoft pages recorded by December 21, 2026, for Outlook. For Outlook for Mac 16.118, we checked the English menu commands and account choices in the app’s files. We didn’t connect a mailbox, send messages or book rooms. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it. The GitHub issue quotes shown here are not included in the user-report count.",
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
      miss: "**Getting an account connected.** One person’s employer blocked third-party apps in Microsoft 365. Another couldn’t set up their POP3 accounts. These GitHub reports aren’t included in the count above.",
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
      body: "**First check where the old mail lives.** If it’s still on the server, connect the account in MailCraft’s desktop app. If the only copy is an Outlook .pst file, MailCraft says the desktop app can import it and show what came across. It can’t open an .ost file.\n\n**Keep the original archive.** The imported mail is a separate copy. Changes won’t carry back to Outlook, and MailCraft can’t save a new .pst file. We haven’t tried the desktop import. The Agent-Native version’s import command says the browser can’t do it.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window, with choices for where an old Outlook file’s mail and calendar should go",
        },
      ],
      credit: ["Use the desktop app to import your own."],
    },
    {
      kind: "story",
      id: "meetings",
      heading: "Can I run my meetings from it?",
      blocks: [
        {
          text: [
            "**It depends on the address you send invitations from.** With a Microsoft 365 work account, MailCraft’s desktop guide describes checking when colleagues are free, inviting them, adding a Teams link and tracking replies. The app asks before sending updates or cancellations. We haven’t tried this, so test one invitation with a colleague first.",
          ],
        },
        {
          text: [
            "For a personal Outlook.com account, keep using Outlook. MailCraft’s makers warn that invitations, replies and cancellations may never arrive. MailCraft can’t email invitations from a Gmail account or a calendar kept only on your computer.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "newsletters",
      heading: "Can it keep newsletters away from real people?",
      body: "**Gmail users have a head start.** MailCraft’s guide says the desktop app shows Gmail’s own groups, including Promotions and Social. For other accounts, the release notes describe starting a rule by right-clicking a newsletter.\n\nThe separate tabs for people and mailing lists in the picture come from our Split inbox mod, part of the sample inbox in Agent-Native. You’ll still need to set up rules for your own mail in the desktop app.",
      images: [
        {
          label: "MailCraft with the Split inbox mod",
          src: "/store-preview/mods/mailcraft-split-inbox.webp",
          alt: "MailCraft’s sample inbox with separate Direct and Lists tabs above the messages",
        },
      ],
      credit: ["Shown with our Split inbox mod."],
    },
  ],
};
