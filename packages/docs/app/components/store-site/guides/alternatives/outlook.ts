import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlookAlternatives: AlternativesGuide = {
  slug: "outlook",
  lead: "MailCraft brings back the folders, reading pane and ribbon of classic Outlook. **Can you use it for your work mail and your old Outlook archives?**",
  overview:
    "**For your own mail, download MailCraft’s desktop app.** It imports .pst files and connects to Microsoft 365 work accounts. The Store edition opens a sample inbox and can’t do either. Keep Outlook if you depend on Quick Steps or your employer won’t approve another mail app.",
  original: {
    intro:
      "Outlook is Microsoft’s mail and calendar app, with contacts and tasks in the same place.",
    slides: [
      {
        src: "/store-preview/interfaces/notesui-outlook.webp",
        alt: "Microsoft Outlook’s Message List settings with Focused and Other selected",
        caption:
          "Microsoft Outlook’s Message List settings show where to split incoming mail into Focused and Other. Picture by Microsoft.",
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
        "**One click can do several jobs.** Outlook’s Quick Steps let you group actions you repeat. MailCraft doesn’t have an equivalent.",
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
          a: "Yes. The Store opens a sample mailbox. You can explore the folders and reading pane there without connecting your account.",
          sources: [
            [
              "MailCraft in the Store",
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
    mailcraft: {
      intro:
        "MailCraft is a free, open-source mail and calendar app for Windows, Mac and Linux. You can explore its classic Outlook layout in the Store. To connect your own mailbox, download the desktop app from MailCraft.",
      slides: [
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
          alt: "MailCraft’s sample inbox with the ribbon across the top, folders on the left and a message open on the right",
          caption:
            "MailCraft’s sample inbox with the full ribbon open. Picture from MailCraft’s makers.",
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
          caption:
            "A week in MailCraft’s sample calendar. Picture from MailCraft’s makers.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-create-rule.webp",
          alt: "MailCraft’s Rules window open over the sample inbox, ready to make a rule from an invoice",
          caption:
            "MailCraft offers to run a new rule on messages already in the sample inbox.",
        },
      ],
      review: {
        intro:
          "MailCraft puts folders, a message list and a reading pane under a ribbon that folds down to one row. We tried the sample mailbox in web version 0.18.0. The Store installs web version 0.17.1. MailCraft’s documentation describes how accounts and imports work in the desktop app.",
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
};
