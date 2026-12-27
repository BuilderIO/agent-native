import { clipSlide, mailcraftInbox } from "../clips";
import { outlookPerformance } from "../outlook-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "On a Mac, Get builds the Mac edition; elsewhere you get the browser edition with sample mail. The desktop app can import .pst files, but it can’t save them back out.",
  edition: "Reviewed December 2026",
  choice: "A free Microsoft Outlook alternative for email and calendars",
  reason:
    "**Try the classic Outlook layout in Apps & Mods.** On a Mac, Get builds the Mac edition, which can copy your browser mailbox when you choose. To connect a Microsoft 365 work account, download MailCraft’s desktop app and check sign-in and sending yourself; we haven’t tested a real account in the Mac edition.",
  verdict: {
    intro:
      "**On a Mac, Get now builds the Mac edition; elsewhere it installs the browser edition.** The browser edition opens sample mail and saved .eml and .mbox files, and we haven’t tested a real account in the Mac edition.",
    good: [
      "**The layout is familiar if you use classic Outlook.** You can shrink the ribbon to one row to leave more room for your mail.",
      "**The desktop app can bring your old mail with you.** It imports mail, contacts, calendar entries, tasks and notes from an Outlook .pst file and keeps them on your computer, though notes have no screen to read yet and it can’t save a .pst back out.",
      "**The desktop app helps you plan meetings.** With a Microsoft 365 work account, you can check colleagues’ free times, invite them, add a Teams link, track replies and suggest another time, but you can’t book a room, so test one invitation first.",
    ],
    bad: [
      "**On a Mac, Get builds a native edition; elsewhere it’s the browser.** The browser edition opens sample mail and .eml or .mbox files saved on this computer, but can’t connect to a live inbox or send mail. We haven’t tested real accounts in the Mac edition, and uninstalling it deletes the mail it stores on your Mac.",
      "**Your work account may block MailCraft.** An employer may need to allow outside apps first, and MailCraft’s makers warn some Outlook.com accounts can receive mail but can’t send it, so try sending yourself a message before you switch.",
      "**You sort most of the mail yourself.** Outlook’s Focused Inbox, Quick Steps and Snooze are missing, and in the desktop app Gmail accounts keep Gmail’s groups while rules for other accounts are yours to make.",
      "**It’s quiet when it’s closed.** Reminders and new-mail alerts appear only while MailCraft is running (a setting can keep it running in the background), scheduled mail goes out late if it isn’t, and there’s no iPhone app; Android takes Microsoft accounts only.",
    ],
  },
  window: {
    src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s inbox with the full ribbon open, folders on the left and a message on the right",
  },
  slides: [
    clipSlide(mailcraftInbox),
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
      alt: "A week of invented meetings in MailCraft’s calendar",
      source: "https://github.com/UCSLabs/mailcraft",
    },
  ],
  hideOriginalGallery: true,
  headline: "Does MailCraft feel like Outlook?",
  body: "**MailCraft’s makers show a familiar view for anyone who used classic Outlook.** The browser edition opens a sample mailbox in that layout, so you can try the arrangement.\n\nMail saved as .eml or .mbox files opens in it too. On a Mac, existing users keep their browser mail and choose **Get MailCraft for Mac** in Desktop. Save open drafts and quit the Mac edition before you choose **Bring my mail** to copy a mailbox across (32 MB per mailbox; single .eml and .mbox imports have no such limit).",
  result:
    "**MailCraft is free, and you keep your address and provider.** MailCraft for Business adds paid deployment and support for organizations, and any mailbox charges you already pay continue.",
  snag: "Elsewhere, Get installs the browser edition, which opens sample mail and .eml or .mbox files only. On a Mac, Get builds the Mac edition; we haven’t tested real accounts in it.",
  comparison: "Features",
  tradeoff:
    "**MailCraft’s desktop app looks strongest for handling several inboxes on Linux.** Its makers describe a combined list, rules and Outlook archive imports.\n\nCheck two things before you move a work account. MailCraft can’t open or save attachments from encrypted messages, and it can’t book a meeting room.",
  performance: outlookPerformance.summary,
  compatibility: {
    heading: "Does MailCraft work with Gmail and Outlook.com?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Start with one account in the desktop app, send yourself a message, and keep Outlook installed while you check.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: ".eml or .mbox file (browser edition)",
          cells: [
            { status: "partial", text: "Local files only" },
            "The browser edition can open .eml and .mbox mail files saved on this computer. It **can’t connect to a live inbox, send or receive mail**, or open .pst files; those need the desktop app.",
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
            "You get mail, a calendar and invitations, with free/busy checks, Teams links and reply tracking. Your employer may need to allow outside apps first, so try an invitation with a colleague.",
          ],
        },
        {
          app: "Outlook.com and Gmail accounts",
          cells: [
            { status: "partial", text: "Partial by account" },
            "Outlook.com brings in mail and calendar, but many newer accounts can’t send and invitations may never arrive. Gmail brings in mail without contacts and can’t email invitations, and its calendar can be viewed through a web link but not changed. Drafts stay on that computer.",
          ],
        },
      ],
    },
    body: "**With Microsoft 365, test an invitation before you rely on it.** With anything else, keep your meetings in the app you use now.\n\niCloud, Fastmail and Nextcloud calendars can be shown but not changed.",
    evidence: {
      label: "MailCraft’s own list of what’s missing",
      href: "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Try MailCraft if you miss classic Outlook or want a desktop mail app on Linux.** On a Mac, Get builds the Mac edition; save open drafts before copying your browser mailbox into it. In MailCraft’s desktop app, start with one account and send yourself a message.\n\nIf you use Microsoft 365, answer a meeting invitation too. Keep Outlook installed while you check that your account works.\n\n**Stay with Outlook if you depend on Quick Steps or your employer won’t approve another mail app.**",
  feedback:
    "We used MailCraft’s documentation, release notes and list of known gaps, along with reports from people who use it. In the browser edition, 0.17.1, we chose the .pst import command. MailCraft said the browser couldn’t import the file. We didn’t select a file or connect an account.\n\nApart from its speed, which we timed on Linux, our information about the desktop app comes from MailCraft’s documentation. We used Microsoft pages recorded by December 21, 2026, for Outlook. For Outlook for Mac 16.118, we checked the English menu commands and account choices in the app’s files. We didn’t connect a mailbox, send messages or book rooms. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it. The GitHub issue quotes shown here are not included in the user-report count.",
  original: "outlook",
  notes: {
    "all-inboxes":
      "New Outlook for Windows gained this in late 2026. In MailCraft it’s called All Inboxes.",
    focused:
      "Outlook calls this Focused Inbox. We couldn’t confirm which accounts have it. MailCraft can show Gmail’s own groups, such as Promotions, but only for Gmail accounts. You can sort mail yourself with filters you set.",
    invites:
      "MailCraft sends invitations and tracks replies with Microsoft 365 work accounts. Exchange servers are a preview, invitations from Outlook.com accounts may not arrive, and it won’t email them from a calendar kept on your computer.",
    rules:
      "In MailCraft, a Microsoft account’s rules stay on Microsoft’s server when it can run them. Others run on your computer, so leave the app open.",
    snooze:
      "On a Mac, Outlook can bring a message back to the inbox at a time you choose. MailCraft has no snooze button yet, though you can set a reminder on a message.",
    "send-later":
      "Outlook for Mac calls this Schedule Send. MailCraft keeps the message on your computer until it’s due. If the app is closed then, the message goes out late, the next time you open MailCraft.",
    "other-mail":
      "MailCraft works with Gmail, Yahoo and other mail that uses IMAP, a common standard for mail apps. Drafts you write there stay on that computer, so you won’t find them on your phone.",
    "google-calendar":
      "Outlook for Mac syncs Google calendars. On Windows, Google’s sync tool requires a Workspace account. MailCraft can only show one from a web link, so you can’t change it there.",
    shared:
      "Outlook for Mac lets you open a shared mailbox if you have permission. In MailCraft you need a work or school account for this. It works with Microsoft 365, not with an Exchange server yet.",
    rooms:
      "Outlook’s Room Finder uses your organization’s room lists. MailCraft can show when people are free, but not rooms.",
    encrypted:
      "Outlook for Mac supports S/MIME with a certificate. MailCraft’s desktop app can sign and encrypt mail, but you can’t open or save the files attached to an encrypted message yet.",
    pst: "Outlook for Mac offers an import command for Windows .pst archives. MailCraft’s desktop app imports the file but can’t save one. The browser edition can’t import it.",
    m365: "MailCraft’s desktop app can connect to it, though your company may need to approve that first. The browser edition can’t.",
    "outlook-com":
      "MailCraft can receive this mail. For many newer accounts Microsoft has switched off sending from other apps, so messages wait in the Outbox. Meeting invitations and replies you send may not arrive.",
    phone:
      "MailCraft has an Android app for Microsoft accounts only, and nothing for iPhone. Keep phone alerts set up in another app too.",
    linux:
      "On Linux, use Outlook in a browser. The unofficial Linux app wraps the web version. MailCraft has its own Linux app.",
  },
  questions: [
    [
      "Is MailCraft really free?",
      "**Yes, the app is free for everyone, under public MIT and Apache 2.0 code you can use or change.** MailCraft for Business adds paid deployment, support and features; you still pay for your mailbox if you pay today.",
      "MailCraft’s license",
      "https://github.com/UCSLabs/mailcraft#license",
    ],
    [
      "Can I use MailCraft and Outlook at the same time?",
      "**Yes, with MailCraft’s desktop app.** If your mail lives on a server (Microsoft 365, Gmail), both apps show the same mailbox; an imported .pst file is a separate copy, and later changes won’t carry over.",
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
      "**Only for Android, and only with Microsoft accounts.** On iPhone or with Gmail, keep using the mail app you have; read and deleted messages should still match through the shared mailbox.",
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
      "**No.** If your company relies on an add-in, such as a button for reporting suspicious mail, that alone may keep you on Outlook; one IT manager cited it as a reason not to switch.",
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
          emphasis: "it actually seems to work",
          source: "Mastodon, November 2026",
          href: "https://fosstodon.org/@gnuplusmatt/117675577371493018",
        },
        {
          text: "My organisation's Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
          emphasis: "does not allow custom (third-party) applications",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2902",
        },
        {
          text: "I wanted to configure all my pop3 accounts ( I only have pop3 ) in mailcraft, but it seems to be impossible.",
          emphasis: "it seems to be impossible",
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
      body: "**MailCraft’s desktop app can bring an old Outlook archive in, but the result stays a separate copy.** First check where the old mail lives, and note it can’t open an .ost file.\n\nIf it’s still on the server, connect the account there. If the only copy is an Outlook .pst file, import it in the desktop app and see what came across.\n\n**Keep the original archive.** The imported mail is a separate copy, changes won’t carry back to Outlook, and MailCraft can’t save a new .pst file. We haven’t tried the desktop import, so check the result before you rely on it.",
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
            "**It depends on the address you send invitations from.** With a Microsoft 365 work account, the desktop app checks when colleagues are free, invites them, adds a Teams link and tracks replies.",
          ],
        },
        {
          text: [
            "The app asks before sending updates or cancellations. We haven’t tried this, so test one invitation with a colleague first.",
          ],
        },
        {
          images: [
            {
              label: "MailCraft",
              src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
              alt: "A week of invented meetings in MailCraft’s calendar",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "For a personal Outlook.com account, keep using Outlook. Invitations, replies and cancellations may never arrive, and MailCraft can’t email invitations from a Gmail account or a calendar kept only on your computer.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "newsletters",
      heading: "Can it keep newsletters away from real people?",
      body: "**Gmail users have a head start.** The desktop app shows Gmail’s own groups, including Promotions and Social, and for other accounts you start a rule by right-clicking a newsletter.\n\nYou’ll still need to set up rules for your own mail in MailCraft. Our Split inbox mod shows Direct and Lists mail in separate tabs.",
      images: [
        {
          label: "MailCraft with our Split inbox mod",
          src: "/store-preview/mods/mailcraft-split-inbox-result.webp",
          alt: "MailCraft’s inbox split into Direct and Lists tabs by our Split inbox mod",
        },
      ],
    },
  ],
};
