import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "MailCraft looks like classic Outlook and costs nothing. See what happens to your old mail files, meetings, newsletters and work sign-in before you switch.",
  edition:
    "Reviewed December 2026 · Version 0.18.0, a public beta · Tried with sample mail only",
  choice: "A free mail and calendar app that looks like classic Outlook",
  reason:
    "MailCraft suits people who miss classic Outlook, use Linux or have an old Outlook file to open. **Keep Outlook installed while you find out whether your account can sign in and send.**",
  verdict: {
    intro:
      "MailCraft is a free, open-source mail app modeled on classic Outlook, for Windows, Mac and Linux. **Try it if you miss that layout or have an old Outlook file to open, but don’t rely on it yet for mail you can’t afford to miss.** It’s a public beta for Microsoft accounts that first came out in October 2026. Gmail and other mail work with it, its makers say, but aren’t part of the beta yet. We used it in a browser with invented mail, so what we say about accounts, sending and meetings comes from its documentation and the people who use it.",
    good: [
      "**Your hands will know where to go.** In the sample mailbox, the folders, reading pane and ribbon were where classic Outlook puts them. Mail you flag joins your tasks in one list, sorted by when it’s due. If the ribbon takes up too much room, you can fold it to a single row.",
      "**Your old Outlook file can come with you.** Its documentation says a .pst, the file Outlook saves on your computer, brings in mail, contacts, calendar and tasks together, and that it all stays on your computer. Notes and journal entries are kept, but there’s no screen to read them in yet. If you go back to Outlook, MailCraft can’t save a .pst for you.",
      "**It has a lot of meeting tools for a beta.** With Microsoft 365, the documentation covers checking when people are free, adding a Teams link, tracking replies and suggesting another time. You compare calendars one day at a time, and you can’t book a room. Its makers call this part unproven, so test it with a colleague first.",
    ],
    bad: [
      "**Signing in may be where you stop.** It’s the most common complaint we found in MailCraft’s problem tracker. An employer can block the app, and Microsoft has switched off the sending method MailCraft uses for many newer Outlook.com accounts. Send yourself a test message before you change any habits.",
      "**You sort most of the mail yourself.** Outlook’s Focused Inbox, Quick Steps and Snooze button are missing. Gmail accounts keep Gmail’s own groups, such as Promotions. For other accounts, rules can move newsletters as they arrive, but you make each rule.",
      "**It’s quiet when it’s closed.** On a computer, meeting reminders and new mail alerts appear only while MailCraft is running, and a message you set to send later goes out late if it isn’t. A setting can keep MailCraft on in the background after you close the window. There’s no iPhone app, and the Android one takes Microsoft accounts only.",
    ],
  },
  window: {
    src: "/store-preview/guides/mailcraft/mailcraft-one-row-ribbon.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s sample inbox, with a one-row ribbon across the top, folders on the left and a message open on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
      alt: "MailCraft’s sample inbox with the ribbon opened to its full height",
      caption:
        "The full ribbon, closer to older versions of Outlook. Picture from MailCraft’s makers.",
      source: "https://github.com/UCSLabs/mailcraft",
    },
    {
      src: "/store-preview/guides/mailcraft/mailcraft-tasks.webp",
      alt: "MailCraft’s to-do list, with tasks and two flagged messages grouped by due date",
      caption: "Tasks and flagged mail share one list, grouped by due date.",
    },
    {
      src: "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
      alt: "A week of invented meetings in MailCraft’s calendar",
      caption:
        "A week in the sample calendar. Picture from MailCraft’s makers.",
      source: "https://github.com/UCSLabs/mailcraft",
    },
  ],
  originalLead:
    "/store-preview/guides/outlook-alternatives/outlook-focused-inbox-setting.webp",
  headline: "Does MailCraft feel like Outlook?",
  body: "Yes, if you mean classic Outlook. Folders sit on the left, the open message is on the right, and the ribbon keeps Delete, Reply and Move where you’d reach for them. The small habits carry over too, such as colored categories, pinned messages and folders you keep under Favorites. **If the new Outlook is what you’re trying to get away from, MailCraft brings the older layout back.**",
  result:
    "MailCraft is free, and no features are held back for a paid plan. **You keep your email address and the company that runs your mailbox**, so you still pay them if you do now.",
  snag: "The Store version of MailCraft is a sample mailbox for looking around. **For your own mail, download the full app from MailCraft.** On a Mac, you’ll have to allow it once in System Settings before it opens, because the Mac version isn’t signed with Apple yet.",
  comparison: "Features",
  tradeoff:
    "On paper, MailCraft covers more of Outlook than you’d expect from an app this young, including rules, old .pst files and one list for every inbox. Encrypted mail is only partly there: for example, you can’t open or save the files attached to an encrypted message yet. **Outlook pulls ahead when other people are involved.** It books rooms, sends invitations from more kinds of account and has both iPhone and Android apps. MailCraft’s clearest win is Linux, where Outlook only runs in a browser.",
  compatibility: {
    heading: "Does MailCraft work with Gmail and Outlook.com?",
    body: "Partly, by its makers’ own account. **A Microsoft 365 work account gets the most: mail, calendar and invitations.** Outlook.com brings in mail and your calendar, but many newer accounts can’t send, and meeting invitations and replies may never arrive. Gmail brings in mail, but not your contacts, and a draft you start in MailCraft stays on that computer. You can look at a Google calendar through a web link, but you can’t change it there. iCloud, Fastmail and Nextcloud calendars can be shown but not changed. MailCraft can’t email meeting invitations from a Gmail account yet. Whatever you connect, send a friend a message before you rely on it. With Microsoft 365, test an invitation with a colleague too. With anything else, keep your meetings in the app you use now.",
    evidence: {
      label: "MailCraft’s own list of what’s missing",
      href: "https://github.com/UCSLabs/mailcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Switch to MailCraft if you miss classic Outlook, want a real mail app on Linux or need to read an old .pst.** Start with one account and send yourself a message. With Microsoft 365, answer an invitation too. If it all goes through, give it a few weeks with Outlook still installed.\n\n**Stay with Outlook if your company manages your computer, you book rooms, or you do most of your mail on an iPhone.** Stay, too, if one missed email could cost you a client. MailCraft may suit you in a year, and it won’t cost anything to look again.",
  feedback:
    "We used the browser version of MailCraft 0.18.0 with its sample mailbox, where every person and message is invented. We haven’t connected it to a real account. Features we couldn’t try there come from its documentation, release notes and list of known gaps. Outlook’s come from Microsoft’s help pages. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it.",
  original: "outlook",
  questions: [
    [
      "Is MailCraft really free?",
      "**Yes, all of it.** The code is public under the MIT and Apache 2.0 licenses, which let anyone use or change it. You still pay for your mailbox if you do today.",
      "MailCraft’s license",
      "https://github.com/UCSLabs/mailcraft#license",
    ],
    [
      "Can I use MailCraft and Outlook at the same time?",
      "**Yes, if your mail lives on a server, as it does with Microsoft 365 and Gmail.** Both apps can open the same mailbox while you decide. A .pst you import is different: it’s a copy, so later changes won’t show up in the other app.",
      "What MailCraft connects to",
      "https://github.com/UCSLabs/mailcraft#what-works-today",
    ],
    [
      "Will MailCraft work with my work account?",
      "**Try signing in before you plan anything else.** Some companies need an administrator to approve MailCraft first, and it gives you a short message to send them. If yours says no, nothing in MailCraft’s settings will get around it.",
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
      love: "**A fast, clean window.** One person also had its calendar and shared calendars working with a test account.",
      miss: "**Account setup that works the first time.** In MailCraft’s problem tracker, people also ask for signatures that survive a reply and everyday settings such as a default font.",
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
          text: "Testing MailCraft, I like it! It has lot of promise. Open source ! It's fast !",
          source: "Bluesky, November 2026",
          href: "https://bsky.app/profile/ephramstcloud.eu/post/3n2fe5unack2k",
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
      body: "If your history is in a .pst, this is the best reason to try MailCraft. You choose where the mail and calendar go, and it writes a report of what came in and what didn’t. **The import stays on your computer, so nothing gets sent to anyone while you look around.** We haven’t tried it with a real file, so keep the original. MailCraft can’t open .ost files, which is how Outlook stores a copy of mail from a work account. For those, connect the account and let the mail download again.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
          alt: "MailCraft’s import window, with choices for where an old Outlook file’s mail and calendar should go",
        },
      ],
      credit: [
        "Picture from ",
        {
          text: "MailCraft’s makers",
          href: "https://github.com/UCSLabs/mailcraft",
        },
        ", showing a sample file.",
      ],
    },
    {
      kind: "images",
      id: "meetings",
      heading: "Can I run my meetings from it?",
      body: "It depends on whose calendar it is. **With a Microsoft 365 work account, probably.** Its documentation says you can invite people, see when they’re free, add a Teams link and watch the replies come in. MailCraft asks before it sends anyone an update or a cancellation. Don’t use it for meetings on a personal Outlook.com account yet, because its makers say invitations, replies and cancellations may not reach anyone. Support for a company’s own Exchange server is an early preview. MailCraft won’t email invitations from a calendar kept only on your computer. The striped rows in this sample are two people it had no information for.",
      images: [
        {
          label: "MailCraft",
          src: "/store-preview/guides/mailcraft/mailcraft-find-a-time.webp",
          alt: "MailCraft’s meeting window comparing three people on one day, with no information for two of them",
        },
      ],
      credit: ["MailCraft’s sample calendar. The people are invented."],
    },
    {
      kind: "images",
      id: "newsletters",
      heading: "Can it keep newsletters away from real people?",
      body: "With Gmail, it should: MailCraft’s guide says it can show Gmail’s own groups, such as Promotions and Social. With other accounts, it takes some work. Outlook’s Focused Inbox sorts mail without being asked, while in MailCraft you make a rule from a message, tick the sender and pick a folder. **The rule can also run over mail already in that inbox, so the old ones go at the same time.** Another tool, Clean Up, lists the senders in a folder and is meant to unsubscribe you from several at once. We made a mod that shows people and mailing lists as two tabs. It only works in the Store version of MailCraft, which holds sample mail.",
      images: [
        {
          label: "Outlook",
          src: "/store-preview/guides/outlook-alternatives/outlook-focused-inbox-setting.webp",
          alt: "Outlook’s settings with the Focused Inbox option switched on",
        },
        {
          label: "MailCraft",
          src: "/store-preview/guides/outlook-alternatives/mailcraft-create-rule.webp",
          alt: "MailCraft’s rule window, with the sender and subject of a sample invoice offered as conditions",
        },
        {
          label: "MailCraft with the Split inbox mod",
          src: "/store-preview/mods/mailcraft-split-inbox.webp",
          alt: "MailCraft’s sample inbox with separate Direct and Lists tabs above the messages",
        },
      ],
      credit: [
        "Outlook picture from ",
        {
          text: "Microsoft",
          href: "https://support.microsoft.com/en-us/office/focused-inbox-for-outlook-f445ad7f-02f4-4294-a82e-71d8964e3978",
        },
        ", used with permission from Microsoft. The people and messages in MailCraft are invented.",
      ],
    },
  ],
};
