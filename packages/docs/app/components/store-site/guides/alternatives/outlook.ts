import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlookAlternatives: AlternativesGuide = {
  slug: "outlook",
  credits: [
    {
      text: "Thunderbird pictures: The studio and its mail are made up, and the events are made up.",
    },
    {
      text: "MailCraft pictures: MailCraft’s sample inbox and sample calendar. MailCraft’s makers show the import options for a sample .pst file; to import your own, use the desktop app.",
    },
  ],
  lead: "Thunderbird is a free mail and calendar app for several accounts at once. MailCraft brings back the folders, reading pane and ribbon of classic Outlook. **Can Thunderbird or MailCraft handle your work mail and your old Outlook archives?**",
  overview:
    "Thunderbird and MailCraft both keep mail and calendar together without a monthly bill, but they start from opposite ends. Thunderbird can show mail from Gmail, Outlook.com and Microsoft 365 work accounts in one list, and it can show Google calendars too. MailCraft recreates the classic Outlook layout, and its makers say the desktop app imports old .pst archives. We haven’t tried that import. Two checks come before either switch: whether your employer lets another mail app sign in, and whether a work account can actually send, not just receive. Quick Steps have no equivalent in either one.",
  original: {
    intro:
      "Outlook is Microsoft’s mail and calendar app, with contacts and tasks in the same place.",
    slides: [
      {
        src: "/store-preview/interfaces/notesui-outlook.webp",
        alt: "Microsoft Outlook’s Message List settings with Focused and Other selected",
        source:
          "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
        width: 1800,
        height: 414,
      },
    ],
    review: {
      intro:
        "Outlook puts your message list beside a reading pane, with your calendar, contacts and tasks close at hand. Rules can sort incoming mail, and Quick Steps let you run several actions with one click.",
      good: [
        "**Mail and calendar live together.** An invitation arrives, you see what else is on that day, and you answer it. One person moved their phone over for just that reason and wouldn’t go back.",
        "**You can separate important mail from the rest.** Focused Inbox puts messages in two groups, Focused and Other. Check both while you get used to the split.",
        "**One click can do several jobs.** Outlook’s Quick Steps let you group actions you repeat. MailCraft and Thunderbird don’t have a one-click version of that.",
      ],
      bad: [
        "**Important mail can be out of sight.** If you use Focused Inbox and can’t find a message, look in Other before you assume it never arrived.",
        "**Finding an old email can be a struggle.** People say search misses messages they know are there.",
        "**Mail can stop arriving.** Some reviewers describe trouble signing in or syncing. If a message seems to be missing, check your inbox on the web before you reinstall Outlook.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I hate having my mail and calendar apps separated, so on the phone moved from Apple Mail+Calendar to the Outlook iOS app. Been using it for a couple of years. Can’t imagine going back.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45678056",
        },
      ],
      questions: [
        {
          q: "Can I try MailCraft without giving it access to Outlook?",
          a: "Yes. The Agent-Native version opens a sample mailbox. You can explore the folders and reading pane there without connecting your account.",
          sources: [
            [
              "MailCraft in Apps & Mods",
              "https://www.agent-native.com/apps/store/mailcraft/",
            ],
          ],
        },
        {
          q: "Will my Outlook Quick Steps work in MailCraft?",
          a: "No. MailCraft doesn’t have Quick Steps. If you use one to run several actions at once, try doing those jobs separately before you switch.",
          sources: [
            [
              "MailCraft’s list of missing features",
              "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/docs/gaps.md#L35",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    thunderbird: {
      intro:
        "Thunderbird is a free, open-source mail and calendar app for Windows, Mac and Linux. Its calendar can show Google Calendar and calendars from other services.",
      slides: [
        {
          src: "/store-preview/guides/outlook/mail-thunderbird.webp",
          alt: "Thunderbird with folders on the left, a list of orders in the middle and one order open on the right",
          caption: "The studio and its mail are made up.",
        },
        {
          src: "/store-preview/guides/outlook/calendar-thunderbird.webp",
          alt: "A working week in Thunderbird’s calendar with events from three calendars in three colors",
          caption: "The events are made up.",
        },
        {
          src: "/store-preview/guides/outlook/filter-thunderbird.webp",
          alt: "Thunderbird’s Filter Rules window, set to move messages about orders to a folder and tag them",
        },
      ],
      review: {
        intro:
          "Thunderbird puts folders, a message list and a reading pane together, with a calendar and address book built in. Its makers release a new desktop version most months.",
        good: [
          "**One list can hold several accounts.** Unified Folders can show every inbox in one list, including Gmail and work mail.",
          "**Calendar invitations work by email.** Thunderbird can email guests when you make an event, and save invitations people send you to a synced calendar.",
          "**It costs nothing and needs no new account.** The app is free. You only need the mail and calendar accounts you already have.",
        ],
        bad: [
          "**An old .pst file is not enough.** Thunderbird imports Outlook mail only through Outlook itself, on the same Windows computer. Keep the original file until you have checked the copy.",
          "**Sorting mail is up to you.** Thunderbird has filters you set yourself. We found no automatic Focused Inbox like Outlook’s, and we found no snooze for a message.",
          "**Your phone still needs help.** Thunderbird has an Android app, but its iPhone app is still being built. Keep phone calendar alerts set up in another app too.",
        ],
        questions: [
          {
            q: "Can I keep my Google Calendar in Thunderbird?",
            a: "Yes. Thunderbird can show and change your Google events in its own calendar, and the events stay in Google Calendar.",
            sources: [
              [
                "Thunderbird’s code for Google calendars",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavProvider.sys.mjs#L267-L300",
              ],
            ],
          },
          {
            q: "Do I need a Thunderbird account?",
            a: "No. The desktop app works without one. The makers’ Appointment service, which makes booking pages, does ask you to sign in.",
            sources: [
              [
                "Thunderbird Appointment",
                "https://github.com/thunderbird/appointment/blob/9b8db54306ae63fd7c094e958f59db4f6b3db216/README.md",
              ],
            ],
          },
        ],
      },
    },
    mailcraft: {
      intro:
        "MailCraft is a free, open-source mail and calendar app for Windows, Mac and Linux. You can explore its classic Outlook layout in Apps & Mods. To connect your own mailbox, download the desktop app from MailCraft.",
      slides: [
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
          alt: "MailCraft’s sample inbox with the ribbon across the top, folders on the left and a message open on the right",
          caption: "This is MailCraft’s sample inbox.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window with choices for where an old Outlook file’s contents go",
          caption:
            "MailCraft’s makers show the import options for a sample .pst file. To import your own, use the desktop app.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
          alt: "A week of invented meetings in MailCraft’s calendar",
          caption: "This is MailCraft’s sample calendar.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
      ],
      review: {
        intro:
          "MailCraft’s makers show the folders, message list and reading pane side by side. Their guide says you can use the full ribbon or shrink it to one row.",
        good: [
          "**The desktop app can open an old Outlook archive.** MailCraft says it imports mail, contacts, calendar entries and tasks from a .pst file. Keep the original. We haven’t tried the desktop import.",
          "**You can plan meetings in the desktop app.** With a Microsoft 365 work account, MailCraft says you can send and answer invitations, see when colleagues are free and add a Teams link.",
          "**It’s an escape from the new Outlook.** It keeps the classic layout, costs nothing and runs on Windows, Mac and Linux.",
        ],
        bad: [
          "**Your company may not let it in.** One person’s work account refused it because their employer doesn’t allow outside apps. Ask your IT team first.",
          "**Check that you can send as well as receive.** MailCraft’s makers warn that outgoing mail can get stuck in the Outbox on some Outlook.com accounts. Send yourself a test message from the desktop app before you switch.",
          "**Some everyday tools are missing.** There’s no Snooze button, Quick Steps or Focused Inbox, and it can’t save your mail back out as a .pst.",
        ],
        quotes: [
          {
            kind: "good",
            text: "This morning, Outlook was stuck on “Trying to connect,” while MailCraft connected and worked without any issues.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2269",
          },
          {
            kind: "bad",
            text: "My organisation’s Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2902",
          },
          {
            kind: "good",
            text: "Been using it for some time as an user on several different email accounts and I’m genuinely impressed by performance, clean UI and overall approach.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/1695",
          },
          {
            kind: "bad",
            text: "I wanted to configure all my pop3 accounts ( I only have pop3 ) in mailcraft, but it seems to be impossible.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2874",
          },
        ],
        questions: [
          {
            q: "Can I use MailCraft and Outlook at the same time?",
            a: "Yes. MailCraft’s desktop app and Outlook can both show mail kept on a server, as it is with Microsoft 365 and Gmail. A .pst file imported into the desktop app is a separate copy. Later changes won’t carry over.",
            sources: [
              [
                "MailCraft’s documentation",
                "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
              ],
            ],
          },
          {
            q: "Is there a MailCraft app for my phone?",
            a: "It depends on the phone. There’s one for Android, and it only takes Microsoft accounts. There isn’t one for iPhone, so you’d use the Mail app already on it.",
            sources: [
              [
                "MailCraft on Google Play",
                "https://play.google.com/store/apps/details?id=work.mailcraft.android",
              ],
              [
                "MailCraft’s documentation",
                "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Will MailCraft remind me about meetings when it’s closed?",
            a: "No, not on a computer. Alerts only appear while it’s running. There’s a setting that keeps it going in the background when you close the window. If you can’t miss a meeting, keep your phone’s calendar alerts on too.",
            sources: [
              [
                "MailCraft’s documentation",
                "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you move your Outlook mail and archives?",
    table: {
      takeaway:
        "Keep the original .pst until the copy is checked, and test sending before you rely on a work account.",
      columns: [
        "Old .pst archive",
        "Server mail (Microsoft 365 / Gmail)",
        "What to expect",
      ],
      rows: [
        {
          app: "Thunderbird",
          cells: [
            {
              status: "partial",
              text: "Only through Outlook on the same Windows PC",
            },
            { status: "partial", text: "Several accounts in one list" },
            "Your employer may still need to allow another mail app, and a work account must be able to send, not just receive.",
          ],
        },
        {
          app: "MailCraft",
          cells: [
            {
              status: "unknown",
              text: "Not tested by us; makers say the desktop app imports it",
            },
            {
              status: "partial",
              text: "Desktop app can show the same server mail (documentation)",
            },
            "An imported .pst is a separate copy, so later changes won’t carry over. Quick Steps have no equivalent.",
          ],
        },
      ],
      caption:
        "We haven’t tried MailCraft’s desktop .pst import. The Agent-Native version opens a sample inbox; importing your own .pst needs the desktop app.",
    },
    body: "**Ask your IT team first**, keep the original file, and send yourself a test message before you switch.",
    evidence: {
      label: "MailCraft’s documentation",
      href: "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
    },
  },
  outside: [
    {
      id: "thunderbird",
      name: "Thunderbird",
      icon: "thunderbird.png",
      href: "https://www.thunderbird.net/",
      action: "Visit Thunderbird",
    },
  ],
};
