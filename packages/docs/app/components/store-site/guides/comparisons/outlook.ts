import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlook: GuideData = {
  slug: "outlook",
  grid: {
    apps: ["Microsoft Outlook", "MailCraft"],
    rows: [
      {
        id: "outlook-com",
        name: "Outlook.com and Hotmail accounts",
        values: ["verified", "partial"],
        note: "MailCraft can receive this mail. For many newer accounts Microsoft has switched off sending from other apps, so messages wait in the Outbox. Meeting invitations and replies you send may not arrive.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "focused",
        name: "Sort important mail to the top for you",
        values: ["partial", "partial"],
        note: "Outlook calls this Focused Inbox, and it depends on your account. New Outlook has it for Microsoft, Gmail and Yahoo accounts. MailCraft can show Gmail’s own groups, such as Promotions, but only for Gmail accounts.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/getstarted/sync-your-account-in-outlook-to-the-microsoft-cloud",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/google-accounts.md",
        ],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "missing"],
        note: "New Outlook has it and classic Outlook doesn’t. MailCraft has no snooze button yet, though you can set a reminder on a message.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft/issues/949",
        ],
      },
      {
        id: "rooms",
        name: "Book a meeting room",
        values: ["partial", "missing"],
        note: "Outlook’s Room Finder needs a Microsoft 365 or Exchange account whose rooms are set up. MailCraft can show when people are free, but not rooms.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/use-the-scheduling-assistant-and-room-finder-for-meetings-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "invites",
        name: "Meetings with invitations",
        values: ["verified", "partial"],
        note: "MailCraft sends invitations and tracks replies with Microsoft 365 work accounts. Exchange servers are a preview, invitations from Outlook.com accounts may not arrive, and it won’t email them from a calendar kept on your computer.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "google-calendar",
        name: "Google Calendar",
        values: ["verified", "partial"],
        note: "New Outlook and its phone apps can sync a Gmail account’s calendar. MailCraft can only show one from a web link, so you can’t change it there.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/getstarted/sync-your-account-in-outlook-to-the-microsoft-cloud",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial"],
        note: "Outlook has iPhone and Android apps. MailCraft has an Android app for Microsoft accounts only, and nothing for iPhone.",
        sources: [
          "https://apps.apple.com/us/app/id951937596",
          "https://play.google.com/store/apps/details?id=work.mailcraft.android",
        ],
      },
      {
        id: "linux",
        name: "Linux",
        values: ["partial", "verified"],
        note: "Outlook works on Linux in a browser. MailCraft has its own Linux app.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/about-ads-in-outlook",
          "https://github.com/UCSLabs/mailcraft",
        ],
      },
      {
        id: "m365",
        name: "Microsoft 365 work mail",
        values: ["verified", "verified"],
        note: "Your company may need to approve MailCraft before you can sign in.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft",
        ],
      },
      {
        id: "other-mail",
        name: "Gmail and other mail",
        values: ["verified", "partial"],
        note: "Outlook works with Gmail, Yahoo and other mail that uses IMAP, a common standard for mail apps. MailCraft does too, but drafts you write there stay on that computer, so you won’t find them on your phone.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "all-inboxes",
        name: "All your inboxes in one list",
        values: ["verified", "verified"],
        note: "New Outlook for Windows gained this in late 2026. In MailCraft it’s called All Inboxes.",
        sources: [
          "https://mc.merill.net/message/MC1519843",
          "https://github.com/UCSLabs/mailcraft/releases/tag/v0.16.0",
        ],
      },
      {
        id: "pst",
        name: "Open old Outlook data files (.pst)",
        values: ["partial", "verified"],
        note: "Classic Outlook opens these, but it’s a paid app. New Outlook needs a Microsoft 365 subscription and classic Outlook installed too. MailCraft imports the file for free, but can’t save one.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/open-and-find-items-in-an-outlook-data-file-pst",
          "https://github.com/UCSLabs/mailcraft",
        ],
      },
      {
        id: "rules",
        name: "Rules",
        values: ["verified", "verified"],
        note: "Classic Outlook has more kinds of rules than new Outlook. In MailCraft, a Microsoft account’s rules stay on Microsoft’s server when it can run them. Others run on your computer, so leave the app open.",
        sources: [
          "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["partial", "partial"],
        note: "New Outlook can’t schedule mail for some accounts that aren’t Microsoft’s (IMAP or POP). Classic Outlook can hold a message, but has to be online to send it. MailCraft keeps the message on your computer until it’s due. If the app is closed then, the message goes out late, the next time you open MailCraft.",
        sources: [
          "https://support.microsoft.com/en-us/office/delay-or-schedule-sending-email-messages-in-outlook-026af69f-c287-490a-a72f-6c65793744ba",
          "https://github.com/UCSLabs/mailcraft/releases/tag/v0.14.0",
        ],
      },
      {
        id: "shared",
        name: "Shared mailboxes",
        values: ["partial", "partial"],
        note: "Both need a work or school account for this. In MailCraft it works with Microsoft 365, not with an Exchange server yet.",
        sources: [
          "https://support.microsoft.com/en-us/office/open-and-use-a-shared-mailbox-in-outlook-d94a8e9e-21f1-4240-808b-de9c9c088afd",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "encrypted",
        name: "Signed and encrypted mail",
        values: ["partial", "partial"],
        note: "Outlook needs a qualifying Microsoft 365 subscription to encrypt mail. MailCraft’s desktop app can sign and encrypt mail too, but you can’t open or save the files attached to an encrypted message yet.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/mail/send-s-mime-or-microsoft-purview-encrypted-emails-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Microsoft Outlook",
      love: "**Mail and calendar in one place.** One person switched to Outlook on their phone for that reason and can’t imagine going back.",
      miss: "**Mail and search you can count on.** One person couldn’t get new Outlook to sync with some of their accounts. Another says search doesn’t find messages even when they type the exact words.",
      quotes: [
        {
          text: "I hate having my mail and calendar apps separated, so on the phone moved from Apple Mail+Calendar to the Outlook iOS app. Been using it for a couple of years. Can’t imagine going back.",
          source: "Hacker News, October 2025",
          href: "https://news.ycombinator.com/item?id=45678056",
        },
        {
          text: "I couldn’t even get new Outlook to sync with some email accounts.",
          source: "Hacker News, June 2026",
          href: "https://news.ycombinator.com/item?id=48587010",
        },
        {
          text: "I have the pro Microsoft copilot subscription at work just so I can search Outlook and teams since the native search doesn’t turn up things when I search exact strings that are in the messages or use filters for other things like sender or recipient.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50478256",
        },
      ],
    },
    {
      name: "MailCraft",
      love: "**Connecting when Outlook couldn’t.** One person had MailCraft working on a morning when Outlook wouldn’t connect.",
      miss: "**Signing in at work.** One person couldn’t sign in because their workplace blocks third-party apps in Microsoft 365. Most reports come from MailCraft’s own problem tracker, where people go when something breaks, so they show what can go wrong, not how often.",
      quotes: [
        {
          text: "This morning, Outlook was stuck on “Trying to connect,” while MailCraft connected and worked without any issues. One feature preventing us from switching is the lack of support for the KnowBe4 Phish Alert Button (PAB).",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2269",
        },
        {
          text: "My organisation’s Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2902",
        },
      ],
    },
  ],
  questions: [
    [
      "Will MailCraft work with my work account?",
      "**Try signing in before you plan anything else.** Some companies block mail apps they haven’t approved, and an administrator has to allow MailCraft. If yours says no, no setting in MailCraft will get around it.",
      "MailCraft’s account setup",
      "https://github.com/UCSLabs/mailcraft",
    ],
    [
      "Can I bring my old Outlook mail to MailCraft?",
      "**Yes.** MailCraft imports .pst files. Mail that’s still on the server comes down when you connect the account, so you only need the file for mail stored on your computer.",
      "What MailCraft can import",
      "https://github.com/UCSLabs/mailcraft",
    ],
    [
      "Can I turn off Copilot in Outlook?",
      "**Yes, with a personal Microsoft account.** New Outlook, the web, Mac and phone apps have a Copilot switch in their settings. Microsoft says it isn’t available when you’re signed in with a work or school account, and classic Outlook on Windows doesn’t have it.",
      "Turn off Copilot in Outlook",
      "https://support.microsoft.com/en-us/office/turn-off-copilot-in-microsoft-365-apps-bc7e530b-152d-4123-8e78-edc06f8b85f1",
    ],
    [
      "Does the Store version of MailCraft work with my email?",
      "**No.** It opens a sample mailbox with invented mail so you can look around. It can’t send or receive. The full MailCraft app is a separate free download.",
      "Download MailCraft",
      "https://github.com/UCSLabs/mailcraft/releases",
    ],
    [
      "Will leaving Outlook delete my mail?",
      "**Not mail kept on the server.** Outlook and MailCraft can both read the same account while you decide. Export anything stored only on your computer before you remove Outlook.",
      "Save Outlook items to a file",
      "https://support.microsoft.com/en-us/outlook/export-emails-contacts-and-calendar-items-to-outlook-using-a-pst-file",
    ],
  ],
  takeaway:
    "**Try MailCraft if you miss classic Outlook or need to open an old .pst file, and keep Outlook while you do.** Stay with Outlook if you book meeting rooms, need to change a Google calendar, do your mail on an iPhone or can’t get MailCraft approved at work.",
  method:
    "We compared Microsoft’s help pages for Outlook with MailCraft’s own documentation, release notes and list of known gaps, up to version 0.18.0. We also used MailCraft’s browser version with its sample mailbox. We haven’t imported a real .pst file or connected either app to a live account, so sign-in, sending and meetings come from those pages and from people’s reports.",
};
