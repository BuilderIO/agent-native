import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mailcraft: AppGuide = {
  id: "mailcraft",
  name: "MailCraft",
  path: "/apps/reviews/mailcraft/",
  title: "MailCraft review 2027: Can it replace Outlook?",
  description:
    "MailCraft looks like classic Outlook and costs nothing. See what happens to your old mail files, meetings, newsletters and work sign-in before you switch.",
  edition: "Reviewed December 2026 · Public beta",
  choice: "A free mail and calendar app that looks like classic Outlook",
  reason:
    "MailCraft suits people who miss classic Outlook, use Linux or have an old Outlook file to open. **Keep Outlook installed while you find out whether your account can sign in and send.**",
  verdict: {
    intro:
      "MailCraft is a free, open-source mail app modeled on classic Outlook, for Windows, Mac and Linux. **Try it if you miss that layout or have an old Outlook file to open, but don’t rely on it yet for mail you can’t afford to miss.** It’s a public beta for Microsoft accounts that first came out in October 2026. Gmail and other mail work with it, its makers say, but aren’t part of the beta yet.",
    good: [
      "**The layout is familiar if you use classic Outlook.** MailCraft’s guide says you can shrink the ribbon to one row to leave more room for your mail.",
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
    src: "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
    width: 2880,
    height: 1800,
    alt: "MailCraft’s inbox with the full ribbon open, folders on the left and a message on the right",
  },
  slides: [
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
  body: "**MailCraft looks like classic Outlook.** The opening picture from MailCraft’s makers shows the folders on the left, the message list in the middle and the open email on the right. The ribbon runs across the top.",
  result:
    "MailCraft is free for everyone. MailCraft for Business adds paid deployment, support and features for organizations. **You keep your email address and the company that runs your mailbox**, so you still pay them if you do now.",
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
    "We used MailCraft’s documentation, release notes and list of known gaps, along with reports from people who use it. Outlook’s features come from Microsoft’s help pages. Reports in MailCraft’s own problem tracker don’t count toward a grade, because people go there when something breaks. MailCraft’s makers are independent of us, but we made the two mods for it.",
  method: [
    [
      "Compatibility isn’t graded, because we haven’t tested MailCraft with a real Outlook mailbox.",
    ],
  ],
  original: "outlook",
  questions: [
    [
      "Is MailCraft really free?",
      "**Yes, the app is free for everyone.** MailCraft for Business adds paid deployment, support and features for organizations. The code is public under the MIT and Apache 2.0 licenses, which let anyone use or change it. You still pay for your mailbox if you do today.",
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
      kind: "story",
      id: "meetings",
      heading: "Can I run my meetings from it?",
      blocks: [
        {
          text: [
            "MailCraft’s calendar guide says the desktop app lets you see when colleagues are free, invite them, add a Teams link and track replies with a Microsoft 365 work account. It asks before sending updates or cancellations.",
          ],
        },
        {
          text: [
            "For a personal Outlook.com account, keep using Outlook. MailCraft’s makers warn that invitations, replies and cancellations may never arrive. MailCraft can’t email invitations from a calendar kept only on your computer.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "newsletters",
      heading: "Can it keep newsletters away from real people?",
      body: "MailCraft’s guide says the desktop app can show Gmail’s own groups, such as Promotions and Social. **For other accounts, you can make a rule for a newsletter.** MailCraft’s release notes say you can start a rule by right-clicking a message. Our Split inbox mod puts people and mailing lists on separate tabs in the Store’s sample inbox.",
      images: [
        {
          label: "MailCraft with the Split inbox mod",
          src: "/store-preview/mods/mailcraft-split-inbox.webp",
          alt: "MailCraft’s sample inbox with separate Direct and Lists tabs above the messages",
        },
      ],
      credit: ["The Split inbox mod is ours. The messages shown are examples."],
    },
  ],
};
