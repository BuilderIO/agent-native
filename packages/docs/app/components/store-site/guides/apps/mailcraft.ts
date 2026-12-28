import { clipSlide, mailcraftInbox } from "../clips";
import { mailcraftSummary } from "../outlook-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  quickTake:
    "Check the edition before switching. Outside the Mac, Get opens **MailCraft** in a browser without live mail.",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "MailCraft is a free mail and calendar app in classic Outlook style, with fast local search. See where it matches Outlook and where it stops.",
  edition: "Reviewed December 2026",
  choice: "A free Microsoft Outlook alternative for email and calendars",
  reason:
    "MailCraft pairs classic Outlook’s three-pane layout with fast local search, inbox rules, calendar views and command-line .pst import. **Your employer may block sign-in.** Sign-in, sending and meeting invitations remain unverified on a live work account.",
  verdict: {
    intro:
      "**MailCraft** looks like classic Outlook. Your employer’s Microsoft settings may still prevent you from sending mail.",
    good: [
      "**Familiar classic Outlook workspace.** Folders, message list and reading pane sit side by side, you can shrink the ribbon to one row, and Calendar, Contacts and Tasks live in the same window.",
      "**Fast local search.** MailCraft’s desktop app sorted and searched 100,000 made-up messages in under a second on Linux, and its command-line tool imported mail from a test Outlook .pst file (it can’t save a .pst back out).",
      "**Meeting scheduling for Microsoft 365 work accounts.** Its desktop app checks colleagues’ free times, sends invites with Teams links, tracks replies and suggests another time, though you can’t book a room.",
    ],
    bad: [
      "**Outside the Mac, Get opens a browser inbox that can’t connect to live mail.** It reads sample messages and local .eml or .mbox files. On a Mac, Get builds the native app from source and leaves your browser mailbox intact. Live accounts remain unverified in that edition.",
      "**Your work or Outlook.com account may block sign-in or sending.** An employer may need to allow third-party apps in Microsoft 365, and MailCraft’s makers warn many newer Outlook.com accounts can receive mail but can’t send.",
      "**Focused Inbox, Quick Steps and Snooze are missing.** In the desktop app, Gmail accounts keep Gmail’s groups while rules for other accounts are yours to make.",
      "**Quiet when closed, with limited phone coverage.** Reminders and new-mail alerts appear only while MailCraft is running (a setting keeps it running in the background), scheduled mail goes out late if it isn’t, and there’s no iPhone app; Android takes Microsoft accounts only.",
    ],
  },
  window: {
    src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s inbox on synthetic mail with the full ribbon open, folders on the left and a message on the right",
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
  body: "**Anyone who used classic Outlook will recognize the three-pane inbox right away.** Folders sit on the left, and you can shrink the ribbon to one row or switch to Calendar, Contacts and Tasks.\n\nThe browser edition opens sample mail and local .eml or .mbox files in that same layout. On a Mac, existing browser users keep their browser mailbox intact and can upgrade to the native Mac edition when ready.",
  result:
    "**MailCraft is free, and you keep your address and provider.** MailCraft for Business adds paid deployment and support for organizations, and any mailbox charges you already pay continue.",
  snag: "**Your account may be the sticking point.** Employers can block outside apps in Microsoft 365, and MailCraft’s makers warn that many newer Outlook.com accounts can’t send from it. We haven’t tested live accounts.",
  comparison: "Features",
  tradeoff:
    "**MailCraft’s desktop app looks strongest for handling several inboxes with classic Outlook folders and rules.** Its makers describe an All Inboxes view and server-side rules for Microsoft accounts.\n\nTwo limits matter for a work account: MailCraft can’t open or save attachments from encrypted messages, and it can’t book a meeting room.",
  performance: mailcraftSummary,
  compatibility: {
    heading: "Does MailCraft work with Gmail, Outlook.com and local mailboxes?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Live accounts need the desktop app.** What works depends on your provider, and we haven’t tested any of them.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: ".eml or .mbox file (browser edition)",
          cells: [
            { status: "partial", text: "Local files only" },
            "The browser edition opens .eml and .mbox mail files saved on this computer. It **can’t connect to a live inbox, send or receive mail**, or open .pst files; those need the desktop app.",
          ],
        },
        {
          app: "Saved browser mailbox on Mac (Desktop)",
          cells: [
            { status: "partial", text: "Local copy (32 MB limit)" },
            "Existing browser users keep their browser mailbox and its mods as they are. After you save open drafts and quit the Mac edition, **Bring my mail** copies your saved browser mailbox (including saved drafts) into the Mac edition, up to 32 MB per mailbox; previous native copies stay switchable.",
          ],
        },
        {
          app: ".pst file (desktop app)",
          cells: [
            { status: "partial", text: "Command line only in our test" },
            "In version 0.19.0 on a Mac, choosing a .pst in the Import window brought nothing in. MailCraft’s command-line tool added 7 messages from the same file. MailCraft can’t save a .pst back out.",
          ],
        },
        {
          app: "Microsoft 365 work account (desktop app)",
          cells: [
            {
              status: "verified",
              text: "Per its makers",
              source: "https://github.com/storytold/mailcraft#readme",
            },
            "You get mail, a calendar and invitations, with free/busy checks, Teams links and reply tracking. Your employer may need to allow outside apps first.",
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
    body: "**MailCraft lists full meeting scheduling only for Microsoft 365 work accounts.** Live scheduling remains unverified. iCloud, Fastmail and Nextcloud calendars can be shown but not changed.\n\nUninstalling MailCraft for Mac deletes mail stored locally by the Mac edition, including imported copies, while your browser mailbox, server mail and saved Keychain passwords stay.",
    evidence: {
      label: "MailCraft’s own list of what’s missing",
      href: "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Try MailCraft if you miss classic Outlook’s layout.** For a live inbox on Linux, try MailCraft’s own desktop app. The browser version you get here opens sample messages and local files. We haven’t checked a live account.\n\n**Stay with Outlook if you depend on Quick Steps, room booking, Outlook add-ins or an iPhone app**, or if your employer won’t approve another mail app.",
  feedback:
    "We used MailCraft’s documentation, release notes and list of known gaps, along with reports from people who use it. In the browser edition, 0.17.1, we chose the .pst import command. MailCraft said the browser couldn’t import the file. We didn’t select a file or connect an account.\n\nApart from its speed, which we timed on Linux in MailCraft 0.19.0 with 100,000 synthetic messages, our information about MailCraft’s desktop app comes from its documentation. Descriptions of the Mac edition’s build and browser-mailbox copy (including saved drafts and keeping the existing browser mailbox) come from Agent-Native Desktop’s source (public Desktop 0.2.2286), not live account tests, and all MailCraft screenshots and clips show synthetic sample mail. We used Microsoft pages recorded by December 21, 2026, for Outlook. For Outlook for Mac 16.118, we checked the English menu commands and account choices in the app’s files. We didn’t connect a mailbox, send messages or book rooms. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it. The GitHub issue quotes shown here are not included in the user-report count.",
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
    pst: "Outlook for Mac offers an import command for Windows .pst archives. Its command-line tool imports the mail, but the Mac Import window brought nothing in during our test of 0.19.0. It can’t save a .pst. The browser edition can’t import it.",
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
      "**Yes, with MailCraft’s desktop app.** If your mail lives on a server (Microsoft 365, Gmail), both apps show the same mailbox; an imported .pst file is a separate copy, and later changes won’t carry over. In our Mac test of 0.19.0, only the command-line tool imported one.",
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
      id: "daily-triage",
      heading: "How much of my Outlook inbox will feel familiar?",
      body: "MailCraft keeps Outlook’s three-pane layout and offers a single-row ribbon to leave more room for mail. You can pin, flag or color-code messages and combine accounts under All Inboxes.\n\n**Gmail keeps its Promotions and Social groups.** For other accounts, right-click a sender to create your own sorting rules.",
      images: [
        {
          label: "MailCraft",
          detail: "Demo inbox (0.17.1)",
          ...clipSlide(mailcraftInbox),
          alt: "Scrolling through MailCraft’s sample messages keeps the open email in view on the right.",
          width: mailcraftInbox.width,
          height: mailcraftInbox.height,
        },
        {
          label: "MailCraft",
          detail: "Collapsed ribbon",
          src: "/store-preview/workflows/comms-mailcraft-after.webp",
          alt: "MailCraft’s inbox with the ribbon collapsed to one row, showing a synthetic high-importance meeting update open in the reading pane",
          width: 1280,
          height: 800,
        },
      ],
    },
    {
      kind: "images",
      id: "old-mail",
      heading: "Can I open an old Outlook archive in MailCraft?",
      body: "**Import an Outlook .pst archive from the command line.** The browser edition stopped us before we could even choose a file.\n\nOn a Mac, the 0.19.0 Import window brought nothing in from a .pst, but the command-line tool imported its mail. MailCraft says it can’t open .ost files or save a new .pst.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window on synthetic data, with choices for where an old Outlook .pst file’s mail and calendar should go",
          width: 2880,
          height: 1800,
        },
      ],
    },
    {
      kind: "story",
      id: "meetings",
      heading: "Which accounts can send meeting invitations?",
      blocks: [
        {
          text: [
            "**Use a Microsoft 365 work account for invitations and Teams links.** MailCraft says its desktop app can check when colleagues are free and track their replies.",
          ],
        },
        {
          text: [
            "We could fill in the meeting details and add attendees without signing in. We closed the draft without sending it. MailCraft says it asks before sending updates or cancellations.",
          ],
        },
        {
          images: [
            {
              label: "MailCraft for Mac",
              detail: "Local calendar",
              src: "/store-preview/guides/mailcraft/new-meeting-local.webp",
              alt: "MailCraft’s New Meeting window with two required attendees and a half-hour poster review in Studio B",
              width: 758,
              height: 350,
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
  ],
};
