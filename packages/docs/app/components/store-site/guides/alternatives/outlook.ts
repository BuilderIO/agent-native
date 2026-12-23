import type { AlternativesGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlookAlternatives: AlternativesGuide = {
  slug: "outlook",
  lead: "Outlook is where work mail lives, and plenty of people would leave if their calendar could come too. MailCraft keeps the ribbon and the folders, works with Microsoft 365 calendars, and costs nothing. **Can something this familiar stand in for the one your office runs on?**",
  overview:
    "Try MailCraft if you miss classic Outlook, use Linux or have old Outlook files you still need to read. Stay with Outlook if your company blocks mail apps it hasn’t approved, you book meeting rooms or you do most of your mail on an iPhone.",
  original: {
    intro:
      "Outlook is Microsoft’s mail and calendar app, and the usual choice wherever a company runs on Microsoft 365.",
    slides: [
      {
        src: "/store-preview/guides/outlook-alternatives/outlook-inbox-by-microsoft.webp",
        alt: "The Outlook inbox with folders on the left, messages in the middle and an open message on the right",
        caption:
          "The new Outlook for Windows, with sample messages. The summary above the open message comes from Copilot, Microsoft’s AI helper. Used with permission from Microsoft.",
        source:
          "https://techcommunity.microsoft.com/blog/microsoft-copilot-blog/whats-new-in-microsoft-365-copilot--april-2025/4370396",
        width: 1106,
        height: 621,
      },
      {
        src: "/store-preview/guides/outlook-alternatives/outlook-focused-inbox-setting.webp",
        alt: "Outlook’s settings window with the Focused Inbox option switched on",
        caption:
          "Turning on Focused Inbox in Outlook’s settings. Used with permission from Microsoft.",
        source:
          "https://support.microsoft.com/en-us/office/focused-inbox-for-outlook-f445ad7f-02f4-4294-a82e-71d8964e3978",
        width: 1800,
        height: 414,
      },
    ],
    review: {
      intro:
        "Outlook puts your whole working day in one window: folders on the left, messages in the middle, and the calendar a click away. It feels at home in an office, with meeting invitations, shared mailboxes and rules. There are two Windows versions now, classic and new, and they don’t do all the same things.",
      good: [
        "**Mail and calendar live together.** An invitation arrives, you see what else is on that day, and you answer it. One person moved their phone over for just that reason and wouldn’t go back.",
        "**It handles a team’s mail.** Several people can look after one shared address, such as accounts@, or an assistant can manage a manager’s calendar.",
        "**It copes with several accounts.** Work, Gmail and Outlook.com can all sit in the same app. One person who added all three had no problems.",
      ],
      bad: [
        "**The new version leaves things behind.** Older add-ins don’t run in it, and rules and Quick Steps only partly carry over. If your office depends on those, check before you switch the toggle.",
        "**Finding an old email can be a struggle.** People say search misses messages they know are there. One person hates that it guesses what they want instead of listing matches by date.",
        "**It can stop connecting.** Sign-in and sync trouble comes up often in the reviews we read. Before you reinstall, see whether your mail opens at outlook.com.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "Oh ya the Outlook search function is awful now. I hate how it predicts what it thinks you want instead of just being chronological.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/dwmiller18.bsky.social/post/3mvkv3k5mx223",
        },
        {
          kind: "good",
          text: "I hate having my mail and calendar apps separated, so on the phone moved from Apple Mail+Calendar to the Outlook iOS app. Been using it for a couple of years. Can’t imagine going back.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45678056",
        },
        {
          kind: "good",
          text: "Have switched to the Outlook app and have had no problems combining Gmail, Outlook and my work account (using Microsoft servers)",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/pdstevenson.bsky.social/post/3mzy7czktys2o",
        },
        {
          kind: "bad",
          text: "they didn’t port over various features of old outlook. No, New Outlook, I cannot use a “poll” to replace voting buttons that I use to collect certification responses!",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/very-simple.com/post/3mg4c5f4wws2c",
        },
      ],
      link: [
        "Visit Outlook",
        "https://www.microsoft.com/en-us/microsoft-365/outlook/email-and-calendar-software-microsoft-outlook",
      ],
      questions: [
        {
          q: "Is classic Outlook going away?",
          a: "Yes, but not yet. Microsoft says it will support copies already installed until at least 2029. It wants companies to start making the new Outlook the default from March 2027, and people can still switch back at that stage.",
          sources: [
            [
              "Microsoft’s help page",
              "https://learn.microsoft.com/en-us/microsoft-365-apps/outlook/get-started/guide-product-availability",
            ],
          ],
        },
        {
          q: "Can I go back after trying the new Outlook?",
          a: "Yes, for now. Turn off the toggle in the top right corner, or run both side by side. If you use Outlook at work, your company may decide which one you get.",
          sources: [
            [
              "Microsoft’s help page",
              "https://learn.microsoft.com/en-us/microsoft-365-apps/outlook/get-started/guide-product-availability",
            ],
          ],
        },
        {
          q: "Will the new Outlook open my .pst file?",
          a: "Yes, but not everything classic does with one. It can import mail, calendar events, contacts and tasks from a .pst. Microsoft still lists its support as partial, so keep classic installed if you work out of old files.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/office/feature-comparison-between-new-outlook-and-classic-outlook-de453583-1e76-48bf-975a-2e9cd2ee16dd",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    mailcraft: {
      intro:
        "MailCraft is a free, open-source mail and calendar app for Windows, Mac and Linux that looks a lot like classic Outlook. The Store version is a sample mailbox, so download the full app from MailCraft for your own mail.",
      slides: [
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
          alt: "MailCraft’s sample inbox with the ribbon across the top, folders on the left and a message open on the right",
          caption:
            "MailCraft’s sample inbox. The layout will be familiar from classic Outlook.",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window with choices for where an old Outlook data file goes",
          caption:
            "Bringing an old Outlook data file into MailCraft. The picture is from MailCraft’s makers.",
          source: "https://github.com/UCSLabs/mailcraft",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
          alt: "A week of invented meetings in MailCraft’s calendar",
          caption: "A week in MailCraft’s sample calendar.",
        },
        {
          src: "/store-preview/guides/outlook-alternatives/mailcraft-create-rule.webp",
          alt: "MailCraft’s Rules window open over the sample inbox, ready to make a rule from an invoice",
          caption:
            "Making a rule from a message in MailCraft. It can also sort mail you already have.",
        },
      ],
      review: {
        intro:
          "MailCraft looks like the Outlook many offices grew up with: folders, a message list, a reading pane and a ribbon that folds down to one row. Mail, calendar, people and tasks share one window. It’s only about ten weeks old, and we’ve used it only with its sample mailbox.",
        good: [
          "**Your old Outlook file comes along.** Its makers say a .pst import brings in your mail, contacts, calendar and tasks. Keep the original file.",
          "**It takes meetings seriously.** With a Microsoft 365 account, its makers say you can send and answer invitations, see when colleagues are free and add a Teams link.",
          "**It’s an escape from the new Outlook.** It keeps the classic layout, costs nothing and runs on Windows, Mac and Linux.",
        ],
        bad: [
          "**Your company may not let it in.** One person’s work account refused it because their employer doesn’t allow outside apps. Ask your IT team first.",
          "**Some Outlook.com addresses can’t send.** Microsoft has switched off the route it uses for many newer accounts. Their mail waits in the Outbox. You can send it from Outlook on the web instead.",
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
            a: "Yes, if your mail lives on a server, as it does with Microsoft 365 and Gmail. Both apps then show the same mailbox. A .pst you import is different: it’s a copy, so later changes won’t appear in the other app.",
            sources: [
              [
                "MailCraft’s documentation",
                "https://github.com/UCSLabs/mailcraft#readme",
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
