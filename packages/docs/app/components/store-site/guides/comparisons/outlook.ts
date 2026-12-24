import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlook: GuideData = {
  slug: "outlook",
  grid: {
    apps: ["Microsoft Outlook", "MailCraft"],
    rows: [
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
        id: "focused",
        name: "Sort important mail to the top for you",
        values: ["partial", "partial"],
        note: "Outlook calls this Focused Inbox. We couldn’t confirm which accounts have it. MailCraft can show Gmail’s own groups, such as Promotions, but only for Gmail accounts.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/google-accounts.md",
        ],
      },
      {
        id: "invites",
        name: "Meetings with invitations",
        values: ["verified", "partial"],
        note: "MailCraft sends invitations and tracks replies with Microsoft 365 work accounts. Exchange servers are a preview, invitations from Outlook.com accounts may not arrive, and it won’t email them from a calendar kept on your computer.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "rules",
        name: "Rules",
        values: ["verified", "verified"],
        note: "In MailCraft, a Microsoft account’s rules stay on Microsoft’s server when it can run them. Others run on your computer, so leave the app open.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["unknown", "missing"],
        note: "MailCraft has no snooze button yet, though you can set a reminder on a message.",
        sources: ["", "https://github.com/UCSLabs/mailcraft/issues/949"],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["unknown", "partial"],
        note: "MailCraft keeps the message on your computer until it’s due. If the app is closed then, the message goes out late, the next time you open MailCraft.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/releases/tag/v0.14.0",
        ],
      },
      {
        id: "other-mail",
        name: "Gmail and other mail",
        values: ["unknown", "partial"],
        note: "MailCraft works with Gmail, Yahoo and other mail that uses IMAP, a common standard for mail apps. Drafts you write there stay on that computer, so you won’t find them on your phone.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "google-calendar",
        name: "Google Calendar",
        values: ["unknown", "partial"],
        note: "MailCraft can only show one from a web link, so you can’t change it there.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "shared",
        name: "Shared mailboxes",
        values: ["unknown", "partial"],
        note: "In MailCraft you need a work or school account for this. It works with Microsoft 365, not with an Exchange server yet.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "rooms",
        name: "Book a meeting room",
        values: ["unknown", "missing"],
        note: "MailCraft can show when people are free, but not rooms.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "encrypted",
        name: "Signed and encrypted mail",
        values: ["unknown", "partial"],
        note: "MailCraft’s desktop app can sign and encrypt mail, but you can’t open or save the files attached to an encrypted message yet.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "pst",
        name: "Open old Outlook data files (.pst)",
        values: ["unknown", "partial"],
        note: "MailCraft’s desktop app imports the file but can’t save one. The Agent-Native version can’t import it.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/docs/file-format-parity.md?plain=1#L17",
        ],
      },
      {
        id: "m365",
        name: "Microsoft 365 work mail",
        values: ["unknown", "partial"],
        note: "MailCraft’s desktop app can connect to it, though your company may need to approve that first. The Agent-Native version can’t.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
        ],
      },
      {
        id: "outlook-com",
        name: "Outlook.com and Hotmail accounts",
        values: ["unknown", "partial"],
        note: "MailCraft can receive this mail. For many newer accounts Microsoft has switched off sending from other apps, so messages wait in the Outbox. Meeting invitations and replies you send may not arrive.",
        sources: [
          "",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["unknown", "partial"],
        note: "MailCraft has an Android app for Microsoft accounts only, and nothing for iPhone.",
        sources: [
          "",
          "https://play.google.com/store/apps/details?id=work.mailcraft.android",
        ],
      },
      {
        id: "linux",
        name: "Linux",
        values: ["unknown", "verified"],
        note: "MailCraft has its own Linux app.",
        sources: ["", "https://github.com/UCSLabs/mailcraft"],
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
      "**Maybe, in the desktop app.** Try signing in there before you plan anything else. Some companies block mail apps they haven’t approved, and an administrator has to allow MailCraft. If yours says no, no setting in MailCraft will get around it.",
      "MailCraft’s account setup",
      "https://github.com/UCSLabs/mailcraft",
    ],
    [
      "Can I bring my old Outlook mail to MailCraft?",
      "**Yes, in the desktop app.** It imports .pst files. Mail that’s still on the server comes down when you connect the account, so you only need the file for mail stored on your computer.",
      "What MailCraft can import",
      "https://github.com/UCSLabs/mailcraft",
    ],
    [
      "Will my Outlook rules keep sorting mail if I stop using Outlook?",
      "**Server rules keep running.** Rules marked “on this computer only” in classic Outlook for Windows depend on that app. Check any rule that moves mail into a local folder before you stop using it.",
      "Microsoft’s guide to client and server rules",
      "https://support.microsoft.com/en-us/outlook/mail/edit-or-fix-a-broken-rule-in-outlook",
    ],
    [
      "Does the Agent-Native version of MailCraft work with my email?",
      "**No.** It opens a sample mailbox with invented mail so you can look around. It can’t send or receive. The full MailCraft app is a separate free download.",
      "Download MailCraft",
      "https://github.com/UCSLabs/mailcraft/releases",
    ],
    [
      "Will leaving Outlook delete my mail?",
      "**Check that you can see your mail in MailCraft before you remove Outlook.** Back up anything stored only on your computer.",
      "MailCraft’s account setup",
      "https://github.com/UCSLabs/mailcraft",
    ],
  ],
  takeaway:
    "**Try MailCraft’s desktop app if you miss classic Outlook or need to open an old .pst file, and keep Outlook while you do.** Stay with Outlook if your employer won’t approve MailCraft.",
  method:
    "We compared Microsoft’s help pages with MailCraft’s documentation, release notes and list of known gaps. We removed Outlook’s Features grade because we couldn’t confirm enough of its features to give a fair grade. In the Agent-Native version, 0.17.1, we chose the .pst import command. MailCraft said the browser couldn’t import the file. We didn’t select a file or connect an account. We relied on documentation and user reports for sign-in, sending mail and arranging meetings.",
};
