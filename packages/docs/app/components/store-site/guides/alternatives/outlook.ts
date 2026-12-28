import { clipSlide, mailcraftInbox } from "../clips";
import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlookAlternatives: AlternativesGuide = {
  slug: "outlook",
  credits: [
    {
      text: "Outlook picture: we removed email addresses and avatars from the sample inbox.",
    },
    { text: "MailCraft picture: the Import window rejected our test .pst." },
  ],
  lead: "**Taking an old mail archive to Thunderbird?** Importing a .pst file requires Outlook on Windows.",
  quickTake:
    "**Outlook** fits when meetings and Quick Steps run your day. **Thunderbird** is free across accounts, with mail sorted by you. **MailCraft** suits classic Outlook, once IT allows it and sending tests pass.",
  overview:
    "Thunderbird and MailCraft both keep mail and calendar together without a monthly bill, but they start from opposite ends. Thunderbird can show mail from Gmail, Outlook.com and Microsoft 365 work accounts in one list, and it can show Google calendars too.\n\nMailCraft recreates the classic Outlook layout. The version in Agent-Native rejected our test .pst archive.",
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
        "**Outlook is hard to beat if your day runs on meeting invitations**, but its search and syncing draw complaints.",
      good: [
        "**Mail and calendar live together.** An invitation arrives, you see what else is on that day, and you answer it. One person moved their phone over for just that reason and wouldn’t go back.",
        "**You can separate important mail from the rest.** Focused Inbox puts messages in two groups, Focused and Other.",
        "**One click can do several jobs.** Outlook’s Quick Steps let you group actions you repeat.",
      ],
      bad: [
        "**Important mail can be out of sight.** If you use Focused Inbox and can’t find a message, look in Other before you assume it never arrived.",
        "**Finding an old email can be a struggle.** People say search misses messages they know are there.",
        "**Mail can stop arriving.** Some reviewers describe trouble signing in or syncing. If a message seems to be missing, check your inbox on the web before you reinstall Outlook.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "Can’t imagine going back",
          text: "I hate having my mail and calendar apps separated, so on the phone moved from Apple Mail+Calendar to the Outlook iOS app. Been using it for a couple of years. Can’t imagine going back.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45678056",
        },
      ],
      questions: [
        {
          q: "What do you give up by leaving Outlook?",
          a: "**Mostly the shortcuts that save clicks.** MailCraft has no Quick Steps. In Thunderbird, the Quick Steps add-on lets you combine actions such as copying and archiving a message in one click. We haven’t tried the add-on. MailCraft has no automatic Focused Inbox, and Thunderbird relies on filters you set yourself. Try those jobs by hand for a few days before you switch.",
          sources: [
            [
              "Quick Steps for Thunderbird",
              "https://addons.thunderbird.net/en-US/thunderbird/addon/quick-steps/",
            ],
            [
              "MailCraft’s list of missing features",
              "https://github.com/UCSLabs/mailcraft/blob/b7136c823e071d14ec82e07ce69a17a5c9c366a6/docs/gaps.md#L35",
            ],
          ],
        },
        {
          q: "Can you keep Outlook while you try something else?",
          a: "**Yes, and that’s the safest way to switch.** Mail kept on a server, as it is with Microsoft 365 and Gmail, shows up in Outlook and in MailCraft’s desktop app at the same time. Run both for a while before you decide.",
          sources: [
            [
              "MailCraft’s documentation",
              "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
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
        },
        {
          src: "/store-preview/guides/outlook/calendar-thunderbird.webp",
          alt: "A working week in Thunderbird’s calendar with events from three calendars in three colors",
        },
        {
          src: "/store-preview/guides/outlook/filter-thunderbird.webp",
          alt: "Thunderbird’s Filter Rules window, set to move messages about orders to a folder and tag them",
        },
      ],
      review: {
        intro:
          "**Thunderbird suits anyone who juggles several accounts and a Google calendar**, but it won’t sort your mail for you.",
        good: [
          "**One list can hold several accounts.** Unified Folders can show every inbox in one list, including Gmail and work mail.",
          "**Calendar invitations work by email.** Thunderbird can email guests when you make an event, and save invitations people send you to a synced calendar.",
          "**It costs nothing and needs no new account.** The app is free. You only need the mail and calendar accounts you already have.",
        ],
        bad: [
          "**An old .pst file is not enough.** Thunderbird imports Outlook mail only through Outlook itself, on the same Windows computer. A .pst file on its own brings nothing in.",
          "**Sorting mail is up to you.** Thunderbird has filters you set yourself. We found no automatic Focused Inbox like Outlook’s, and we found no snooze for a message.",
          "**Your phone still needs help.** Thunderbird has an Android app, but its iPhone app is still being built. Keep phone calendar alerts set up in another app too.",
        ],
        questions: [
          {
            q: "How well does Thunderbird handle your calendar?",
            a: "**It’s a good fit if you use Google Calendar.** Thunderbird can show and change your Google events in its own calendar, and they stay in Google Calendar. For invitations, it can email guests when you make an event.",
            sources: [
              [
                "Thunderbird’s code for Google calendars",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/calendar/providers/caldav/CalDavProvider.sys.mjs#L267-L300",
              ],
            ],
          },
          {
            q: "Will Thunderbird work with your work account?",
            a: "**Yes, if your employer allows another mail app.** Thunderbird can set up Microsoft 365 work accounts and show them in one list beside Gmail and Outlook.com. Receiving mail doesn’t prove that sending works, so send a test message before you rely on it.",
            sources: [
              [
                "Thunderbird account setup for Microsoft 365",
                "https://github.com/thunderbird/thunderbird-desktop/blob/79386e4eb5f7e185cb58f6f158041a1fe05714d4/mail/locales/en-US/messenger/accountcreation/accountHub.ftl",
              ],
            ],
          },
        ],
      },
    },
    mailcraft: {
      intro:
        "MailCraft is a free, open-source mail and calendar app. You can explore its classic Outlook layout in Apps & Mods. On a Mac, Get builds the Mac edition.\n\nTo connect your own mailbox, download the desktop app from MailCraft and check it yourself; we haven’t tested a real account in the Mac edition.",
      slides: [
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
          alt: "MailCraft’s sample inbox with the ribbon across the top, folders on the left and a message open on the right",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window with choices for where an old Outlook file’s contents go",
          caption: "The Import window rejected our synthetic .pst file.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
          alt: "A week of invented meetings in MailCraft’s calendar",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        clipSlide(mailcraftInbox),
      ],
      review: {
        intro:
          "**MailCraft is for people who miss classic Outlook**, and the real test is whether your workplace lets it sign in.",
        good: [
          "**You can plan meetings in the desktop app.** With a Microsoft 365 work account, MailCraft says you can send and answer invitations and see when colleagues are free, with a Teams link.",
          "**It’s an escape from the new Outlook.** It keeps the classic layout, costs nothing and runs on Windows, Mac and Linux.",
        ],
        bad: [
          "**It’s new.** MailCraft first came out in October 2026.",
          "**Keep your original Outlook archive.** MailCraft 0.19.0 in Agent-Native rejected our test .pst on a Mac. The separate command-line tool imported mail in an earlier test.",
          "**Your company may not let it in.** One person’s work account refused it because their employer doesn’t allow outside apps. Ask your IT team first.",
          "**Some Outlook.com accounts leave outgoing mail stuck in the Outbox.** MailCraft’s makers warn of this.",
          "**Some everyday tools are missing.** There’s no Snooze button, Quick Steps or Focused Inbox, and it can’t save your mail back out as a .pst.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "MailCraft connected and worked without any issues",
            text: "This morning, Outlook was stuck on “Trying to connect,” while MailCraft connected and worked without any issues.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2269",
          },
          {
            kind: "bad",
            emphasis: "does not allow custom (third-party) applications",
            text: "My organisation’s Microsoft 365 tenant does not allow custom (third-party) applications, so I cannot sign in to MailCraft with my work account.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2902",
          },
          {
            kind: "good",
            emphasis: "genuinely impressed by performance, clean UI",
            text: "Been using it for some time as an user on several different email accounts and I’m genuinely impressed by performance, clean UI and overall approach.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/1695",
          },
          {
            kind: "bad",
            emphasis: "it seems to be impossible",
            text: "I wanted to configure all my pop3 accounts ( I only have pop3 ) in mailcraft, but it seems to be impossible.",
            source: "GitHub, 2026",
            url: "https://github.com/UCSLabs/mailcraft/issues/2874",
          },
        ],
        questions: [
          {
            q: "Is MailCraft a good home for old Outlook archives?",
            a: "**Don’t rely on the version Agent-Native installs for old archives.** MailCraft 0.19.0 installed through Agent-Native rejected our synthetic .pst on a Mac. The separate command-line tool imported mail in an earlier test. MailCraft can’t save a .pst back out.",
            sources: [
              [
                "MailCraft’s documentation",
                "https://github.com/UCSLabs/mailcraft/blob/v0.17.1/README.md?plain=1#L43-L98",
              ],
            ],
          },
          {
            q: "How well does MailCraft work away from your desk?",
            a: "**Not as well as Outlook.** There’s an Android app for Microsoft accounts only and nothing for iPhone, where you’d use the built-in Mail app; on a computer, meeting alerts appear only while MailCraft runs (a setting keeps it running in the background), so keep phone calendar alerts on if you can’t miss a meeting.",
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
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you move your Outlook mail and archives?",
    table: {
      takeaway:
        "**Thunderbird needs Outlook on Windows. MailCraft installed through Agent-Native rejected our .pst.**",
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
            "Your employer may still need to allow another mail app, and **a work account must be able to send, not just receive**.",
          ],
        },
        {
          app: "MailCraft",
          cells: [
            {
              status: "missing",
              text: "Our test archive was rejected",
              source: "https://github.com/storytold/mailcraft#readme",
            },
            {
              status: "partial",
              text: "Desktop app can show the same server mail (documentation)",
            },
            "The separate command-line tool imports a copy. **Later changes won’t carry over.** Quick Steps have no equivalent.",
          ],
        },
      ],
      caption:
        "MailCraft 0.19.0 installed through Agent-Native rejected our synthetic .pst on a Mac. The separate command-line tool imported mail in an earlier test.",
    },
    body: "**Mail on a server moves itself.** When you connect a Microsoft 365 or Gmail account, that mail comes down on its own, so a .pst file only matters for mail stored on your computer.",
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
