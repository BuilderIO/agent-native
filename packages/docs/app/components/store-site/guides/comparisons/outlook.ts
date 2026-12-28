import { outlookTrial } from "../outlook-performance";
import type { GuideData } from "./types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlook: GuideData = {
  slug: "outlook",
  trial: outlookTrial,
  grid: {
    apps: ["Microsoft Outlook", "MailCraft", "Thunderbird"],
    rows: [
      {
        id: "all-inboxes",
        name: "All your inboxes in one list",
        values: ["verified", "verified", "verified"],
        note: "New Outlook for Windows gained this in late 2026. In MailCraft it’s called All Inboxes. Thunderbird’s Unified Folders mode brings accounts together in one list.",
        sources: [
          "https://mc.merill.net/message/MC1519843",
          "https://github.com/UCSLabs/mailcraft/releases/tag/v0.16.0",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "focused",
        name: "Sort important mail to the top for you",
        values: ["partial", "partial", "missing"],
        note: "Outlook calls this Focused Inbox. We couldn’t confirm which accounts have it. MailCraft can show Gmail’s own groups, such as Promotions, but only for Gmail accounts. We found no automatic sort like this in Thunderbird. You can sort mail yourself with filters you set.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/google-accounts.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/about3Pane.ftl",
        ],
      },
      {
        id: "invites",
        name: "Meetings with invitations",
        values: ["verified", "partial", "verified"],
        note: "MailCraft sends invitations and tracks replies with Microsoft 365 work accounts. Exchange servers are a preview, invitations from Outlook.com accounts may not arrive, and it won’t email them from a calendar kept on your computer. Thunderbird emails guests when you make an event, and saves invitations people send you.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/basic-tasks-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-itip.ftl",
        ],
      },
      {
        id: "rules",
        name: "Rules",
        values: ["verified", "verified", "verified"],
        note: "In MailCraft, a Microsoft account’s rules stay on Microsoft’s server when it can run them. Others run on your computer, so leave the app open. Thunderbird’s message filters can run when new mail arrives.",
        sources: [
          "https://support.microsoft.com/en-us/outlook/mail/manage-email-messages-by-using-rules-in-outlook",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/filterEditor.ftl",
        ],
      },
      {
        id: "snooze",
        name: "Snooze a message",
        values: ["verified", "missing", "missing"],
        note: "On a Mac, Outlook can bring a message back to the inbox at a time you choose. MailCraft has no snooze button yet, though you can set a reminder on a message. We found no snooze for a message in Thunderbird. You can archive it or leave it unread.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/issues/949",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "send-later",
        name: "Send later",
        values: ["verified", "partial", "partial"],
        note: "Outlook for Mac calls this Schedule Send. MailCraft keeps the message on your computer until it’s due. If the app is closed then, the message goes out late, the next time you open MailCraft. Thunderbird’s Send Later saves a message to send later instead of sending it now. We found no pick-a-time option in the browser edition here.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/releases/tag/v0.14.0",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messageSend.ftl",
        ],
      },
      {
        id: "other-mail",
        name: "Gmail and other mail",
        values: ["verified", "partial", "verified"],
        note: "MailCraft works with Gmail, Yahoo and other mail that uses IMAP, a common standard for mail apps. Drafts you write there stay on that computer, so you won’t find them on your phone. Thunderbird works with Gmail and other mail that uses IMAP too.",
        sources: [
          "https://support.google.com/a/answer/1366863?hl=en",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/messenger.ftl",
        ],
      },
      {
        id: "google-calendar",
        name: "Google Calendar",
        values: ["verified", "partial", "verified"],
        note: "Outlook for Mac syncs Google calendars. On Windows, Google’s sync tool requires a Workspace account. MailCraft can only show one from a web link, so you can’t change it there. Thunderbird can show and change your Google events, with no add-on. The events stay in Google Calendar.",
        sources: [
          "https://support.google.com/a/answer/1366863?hl=en",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavProvider.sys.mjs#L267-L300",
        ],
      },
      {
        id: "shared",
        name: "Shared mailboxes",
        values: ["verified", "partial", "partial"],
        note: "Outlook for Mac lets you open a shared mailbox if you have permission. In MailCraft you need a work or school account for this. It works with Microsoft 365, not with an Exchange server yet. Thunderbird can show shared folders that your mail server gives you access to. Whether that includes a shared mailbox depends on the server.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mailnews/imap/src/nsImapCore.h",
        ],
      },
      {
        id: "rooms",
        name: "Book a meeting room",
        values: ["verified", "missing", "partial"],
        note: "Outlook’s Room Finder uses your organization’s room lists. MailCraft can show when people are free, but not rooms. In Thunderbird you can add a room as a guest, but there is no room list to browse and book from.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/locales/en-US/calendar/calendar-event-dialog-attendees.ftl",
        ],
      },
      {
        id: "encrypted",
        name: "Signed and encrypted mail",
        values: ["verified", "partial", "verified"],
        note: "Outlook for Mac supports S/MIME with a certificate. MailCraft’s desktop app can sign and encrypt mail, but you can’t open or save the files attached to an encrypted message yet. Thunderbird can sign and encrypt mail. You set up your own key or certificate first.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/openpgp/openpgp.ftl",
        ],
      },
      {
        id: "pst",
        name: "Open old Outlook data files (.pst)",
        values: ["verified", "missing", "partial"],
        tested: [1],
        note: "Outlook for Mac can import a Windows .pst archive. MailCraft 0.19.0 installed through Agent-Native rejected our synthetic .pst on a Mac. The separate command-line tool imported mail in an earlier test. Thunderbird needs Outlook on the same Windows PC.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/docs/file-format-parity.md?plain=1#L17",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mailnews/import/src/nsOutlookImport.cpp",
        ],
      },
      {
        id: "m365",
        name: "Microsoft 365 work mail",
        values: ["verified", "partial", "partial"],
        note: "MailCraft’s desktop app can connect to it, though your company may need to approve that first. The browser edition here can’t. You can set up a Microsoft 365 account in Thunderbird. We haven’t confirmed that sending works, so check that before you rely on it for work.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountcreation/accountHub.ftl",
        ],
      },
      {
        id: "outlook-com",
        name: "Outlook.com and Hotmail accounts",
        values: ["verified", "partial", "partial"],
        note: "MailCraft can receive this mail. For many newer accounts Microsoft has switched off sending from other apps, so messages wait in the Outbox. Meeting invitations and replies you send may not arrive. Thunderbird can sign in to Outlook.com and Hotmail accounts with Microsoft sign-in.",
        sources: [
          "#scoring",
          "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/components/accountcreation/modules/ExchangeAutoDiscover.sys.mjs",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial", "partial"],
        note: "MailCraft has an Android app for Microsoft accounts only, and nothing for iPhone. Thunderbird has an Android app, but its iPhone app is still being built. Keep phone alerts set up in another app too.",
        sources: [
          "https://its.uiowa.edu/support/article/101199",
          "https://play.google.com/store/apps/details?id=work.mailcraft.android",
          "https://github.com/thunderbird/thunderbird-android/blob/fb74f0127de26d34b8ce0ea5897ed500ec32c389/README.md",
        ],
      },
      {
        id: "linux",
        name: "Linux",
        values: ["missing", "verified", "verified"],
        note: "On Linux, use Outlook in a browser. The unofficial Linux app wraps the web version. MailCraft has its own Linux app. Thunderbird does too, as it does for Windows and the Mac.",
        sources: [
          "https://github.com/mahmoudbahaa/outlook-for-linux/blob/910d1cd09786e5fd67582a2f107468db5ae48f6c/README.md",
          "https://github.com/UCSLabs/mailcraft",
          "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountCentral.ftl",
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
          emphasis: "Can’t imagine going back",
          source: "Hacker News, October 2025",
          href: "https://news.ycombinator.com/item?id=45678056",
        },
        {
          text: "I couldn’t even get new Outlook to sync with some email accounts.",
          emphasis: "couldn’t even get new Outlook to sync",
          source: "Hacker News, June 2026",
          href: "https://news.ycombinator.com/item?id=48587010",
        },
        {
          text: "I have the pro Microsoft copilot subscription at work just so I can search Outlook and teams since the native search doesn’t turn up things when I search exact strings that are in the messages or use filters for other things like sender or recipient.",
          emphasis: "the native search doesn’t turn up things",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50478256",
        },
      ],
    },
    {
      name: "MailCraft",
      love: "**Connecting when Outlook couldn’t.** One person had MailCraft working on a morning when Outlook wouldn’t connect.",
      miss: "**Signing in at work.** One person couldn’t sign in because their workplace blocks third-party apps in Microsoft 365.\n\nMost reports come from MailCraft’s own problem tracker, where people go when something breaks, so they show what can go wrong, not how often.",
      quotes: [
        {
          text: "This morning, Outlook was stuck on “Trying to connect,” while MailCraft connected and worked without any issues. One feature preventing us from switching is the lack of support for the KnowBe4 Phish Alert Button (PAB).",
          emphasis: "MailCraft connected and worked without any issues",
          source: "GitHub, December 2026",
          href: "https://github.com/UCSLabs/mailcraft/issues/2269",
        },
        {
          text: "My organisation’s Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
          emphasis: "does not allow custom (third-party) applications",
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
      "**Keep Outlook for your archives.** The MailCraft app that Agent-Native installed on our Mac couldn’t open our .pst file. A separate command-line tool imported mail in an earlier test, but MailCraft can’t save it back to a .pst.",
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
      "**It opens sample mail, and it can read mail you saved on this computer.** You can import local .eml or .mbox files to read them here. It can’t connect to a live inbox, send or receive mail, or open .pst files. On a Mac, Get builds the Mac edition instead; we haven’t tested a real account in it, so for a live account check the free desktop app yourself.",
      "Download MailCraft",
      "https://github.com/UCSLabs/mailcraft/releases",
    ],
    [
      "Can I use Thunderbird instead of Outlook?",
      "**Yes, for mail and synced calendars.** You can set up Gmail, Outlook.com and Microsoft 365 work accounts in one app. An old .pst file still needs Outlook itself on Windows to import.",
      "Thunderbird account setup for Microsoft 365",
      "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountcreation/accountHub.ftl",
    ],
    [
      "Will leaving Outlook delete my mail?",
      "**Outlook can be removed only after MailCraft shows the same mail.** Anything stored only on your computer exists nowhere else.",
      "MailCraft’s account setup",
      "https://github.com/UCSLabs/mailcraft",
    ],
  ],
  links: [
    {
      label: "MailCraft and Thunderbird with 100,000 messages",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/mailcraft-thunderbird-linux/README.md",
    },
  ],
  takeaway:
    "**Try Thunderbird first** if you want a free mail and calendar app for several accounts.\n\n**Try MailCraft’s desktop app** if you miss classic Outlook, and keep Outlook while you do. Keep your original .pst files. The version Agent-Native installs couldn’t import ours.\n\nStay with Outlook if your employer won’t approve another mail app.",
  method:
    "We compared Microsoft’s help pages with MailCraft’s documentation, release notes and list of known gaps. For Outlook for Mac 16.118, we checked the English menu commands and account choices in the app’s files. We didn’t connect a mailbox, send messages or book rooms. In the browser edition, 0.17.1, we chose the .pst import command. MailCraft said the browser couldn’t import the file. We didn’t select a file or connect an account. On a Mac we also tried importing a synthetic .pst with two messages into MailCraft 0.19.0 installed through Agent-Native. We didn’t try an archive created by Outlook. We relied on documentation and user reports for sign-in, sending mail and arranging meetings. Thunderbird’s answers come from its makers’ code in the current stable release. For the pictures, we opened Thunderbird 153.9, its long-term release, on Linux with made-up mail and events. We didn’t connect an account or test its features there. The feature comparison doesn’t cover searching mail or attaching files. In a separate test on Linux with 100,000 made-up messages, MailCraft’s desktop app opened the folder, sorted and found mail in half a second or less each, while Thunderbird took about two and a half seconds for each. Outlook wasn’t part of it.",
};
