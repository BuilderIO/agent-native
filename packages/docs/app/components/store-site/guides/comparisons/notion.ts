import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notion: GuideData = {
  slug: "notion",
  grid: {
    apps: ["Notion", "AppFlowy", "AFFiNE"],
    rows: [
      {
        id: "offline",
        name: "Work without the internet",
        values: ["partial", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/use-pages-offline",
          "https://appflowy.com/pricing",
          "https://affine.pro/download",
        ],
        note: "Notion works offline in its desktop and phone apps, not in a browser. On the free plan you choose each page before you leave.",
        tested: [1],
      },
      {
        id: "own-computer",
        name: "Keep your work on your own computer",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/data-residency",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://affine.pro/download",
        ],
        tested: [1],
      },
      {
        id: "no-account",
        name: "Start without an account",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/create-delete-and-switch-workspaces",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://affine.pro/download",
        ],
        tested: [1, 2],
      },
      {
        id: "page-access",
        name: "Choose who can view or edit each page",
        values: ["verified", "partial", "partial"],
        sources: [
          "https://www.notion.com/help/sharing-and-permissions",
          "https://appflowy.com/pricing",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/i18n/src/resources/en.json",
        ],
        note: "AppFlowy’s and AFFiNE’s clouds need Pro for this. AppFlowy’s free server allows it for up to three guests.",
      },
      {
        id: "timeline",
        name: "See a table as a timeline",
        values: ["verified", "partial", "missing"],
        sources: [
          "https://www.notion.com/help/timelines",
          "https://appflowy.com/pricing",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks-with-databases",
        ],
        note: "In AppFlowy’s cloud, the timeline comes with Pro. It was switched off when we worked without an account.",
        tested: [1],
      },
      {
        id: "relations",
        name: "Link one table to another",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://www.notion.com/help/relations-and-rollups",
          "https://github.com/AppFlowy-IO/AppFlowy/blob/main/CHANGELOG.md",
          "https://github.com/toeverything/AFFiNE/tree/canary/blocksuite/affine/data-view/src/property-presets",
        ],
      },
      {
        id: "formulas",
        name: "Formulas in a table",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://www.notion.com/help/formulas",
          "https://github.com/AppFlowy-IO/AppFlowy/releases/tag/0.14.5",
          "https://github.com/toeverything/AFFiNE/tree/canary/blocksuite/affine/data-view/src/property-presets",
        ],
        note: "AppFlowy’s formulas arrived in September 2026.",
      },
      {
        id: "whiteboard",
        name: "A whiteboard behind every page",
        values: ["missing", "missing", "verified"],
        sources: [
          "https://www.notion.com/help/embed-and-connect-other-apps",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://affine.pro/download",
        ],
        note: "In AFFiNE, one button switches a page to its whiteboard. Notion can show a board from another app, such as Miro.",
        tested: [1, 2],
      },
      {
        id: "import-files",
        name: "Open Markdown and CSV files",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.notion.com/help/import-data-into-notion",
          "https://docs.appflowy.io/docs/guides/import-from-notion",
          "https://affine.pro/blog/import-your-data-from-notion-into-affine",
        ],
        note: "AFFiNE opens Markdown, but its import window has no CSV.",
        tested: [1, 2],
      },
      {
        id: "export-pdf",
        name: "Save a page as PDF",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.notion.com/help/export-your-content",
          "https://appflowy.com/pricing",
          "https://affine.pro/download",
        ],
        note: "In AFFiNE you print the page to a PDF.",
        tested: [1, 2],
      },
      {
        id: "linux",
        name: "An app for Linux",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.notion.com/desktop",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://affine.pro/download",
        ],
      },
      {
        id: "own-server",
        name: "Run it on your own server",
        values: ["missing", "partial", "partial"],
        sources: [
          "https://www.notion.com/pricing",
          "https://github.com/AppFlowy-IO/AppFlowy-SelfHost-Commercial",
          "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
        ],
        note: "AppFlowy’s free server takes one person and up to three guests, and doesn’t work with the desktop or phone apps. AFFiNE’s server is a separate edition you install yourself. It’s free for up to ten people, under its own license.",
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "partial", "partial"],
        sources: [
          "https://www.notion.com/pricing",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
        ],
        note: "AppFlowy’s app and AFFiNE’s editor are open source. Their servers have separate licenses, and so does some native code in AFFiNE’s desktop app.",
      },
      {
        id: "publish",
        name: "Publish a page to the web",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.notion.com/help/public-pages-and-web-publishing",
          "https://appflowy.com/pricing",
          "https://github.com/toeverything/AFFiNE/blob/canary/packages/frontend/i18n/src/resources/en.json",
        ],
        note: "In AppFlowy’s cloud, publishing needs Pro. Its free server includes it. In AFFiNE, turn on sync first.",
      },
      {
        id: "invite-free",
        name: "Work with other people for free",
        values: ["partial", "partial", "partial"],
        sources: [
          "https://www.notion.com/pricing",
          "https://appflowy.com/pricing",
          "https://affine.pro/pricing",
        ],
        note: "Notion’s free plan takes ten guests and limits how much you can add. AppFlowy’s free cloud plan is for one person, and its free server takes one person and up to three guests. AFFiNE’s free cloud takes three people, and its own server takes ten for free.",
      },
      {
        id: "comments",
        name: "Comment on a page",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/comments-mentions-and-reminders",
          "https://github.com/AppFlowy-IO/AppFlowy/releases/tag/0.12.0",
          "https://github.com/toeverything/AFFiNE/releases/tag/v0.23.0",
        ],
        note: "In AFFiNE, turn on sync first.",
      },
      {
        id: "databases",
        name: "Tables with their own kinds of columns",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/intro-to-databases",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks-with-databases",
        ],
        tested: [1, 2],
      },
      {
        id: "boards",
        name: "See a table as a board",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/intro-to-databases",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks-with-databases",
        ],
        tested: [1, 2],
      },
      {
        id: "calendar",
        name: "See a table as a calendar",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/intro-to-databases",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/releases/tag/v0.27.0",
        ],
        note: "AFFiNE’s calendar arrived in July 2026.",
        tested: [1],
      },
      {
        id: "export-markdown",
        name: "Save a page as Markdown",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/export-your-content",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://affine.pro/download",
        ],
        tested: [1, 2],
      },
      {
        id: "history",
        name: "Go back to an older version",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/pricing",
          "https://appflowy.com/pricing",
          "https://affine.pro/pricing",
        ],
        note: "All three keep seven days in their free cloud plans.",
      },
      {
        id: "phone",
        name: "iPhone and Android apps",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/mobile",
          "https://appflowy.com/pricing",
          "https://affine.pro/download",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Notion",
      love: "**Notion keeps everything in one linked place.** People love how far its databases bend, and that a whole team can work in it.",
      miss: "**Typing can lag in Notion.** Some iPhone and iPad users also say the AI features get in the way. AppFlowy and AFFiNE have AI too, so switching won’t end that.",
      quotes: [
        {
          text: "Notion is so good to me, and it gets better every year. It's also easy & intuitive. And free.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/breadsticc.art/post/3macqh2gscc2s",
        },
        {
          text: "The lag when typing has become incredibly slow. From what I can tell, I'm not alone in finding Notion painfully slow.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/cruftbox.com/post/3mkljptoedc22",
        },
        {
          text: "It was great before they put all their AI features front and center.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
        },
        {
          text: "Limiting our blocks now on the free plan, huh? Time to move on to another app, then. I suggest Obsidian.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
        },
      ],
    },
    {
      name: "AppFlowy",
      love: "**AppFlowy feels familiar to people coming from Notion.** They also like that it’s free, open source and works offline.",
      miss: "**AppFlowy’s iPad layout frustrates people**, and one finds editing on mobile clunky. In the bug reports we read, lost or unsynced work came up most, so keep copies of anything important.",
      quotes: [
        {
          text: "If you’re familiar with Notion you’ll be right at home.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/amayasnep.bsky.social/post/3lmlveglpyc2x",
        },
        {
          text: "Clean UI, multi platform, free, open source. It's even offline compatible. This is amazing.",
          source: "App Store (iPhone and iPad), 2025",
          href: "https://apps.apple.com/us/app/id6457261352?see-all=reviews",
        },
        {
          text: "Block editing and reorganizing is overall quite clunky on the mobile applications as well.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id6457261352?see-all=reviews",
        },
        {
          text: "leaving Notion for something open source and/or AI-free hasn't gone well, as AppFlowy doesn't have the features I need.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/zoy.merveilles.town.ap.brid.gy/post/3m2p432tmma32",
        },
      ],
    },
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Is Notion free?",
      "For one person, up to a point. You can add others to try it out. The free plan holds a limited number of blocks, and every paragraph, list item and table row counts as one. Notion’s help pages don’t give the number, but Settings → Upgrade plan shows how many you’ve used. After that you can edit but not add, until you pay for Plus at $10 a person each month, paid yearly.",
      "Notion on block limits",
      "https://www.notion.com/help/understanding-block-usage",
    ],
    [
      "What is the best free Notion alternative?",
      "AppFlowy if you use databases. AFFiNE if you’d like a whiteboard built in.",
      "AppFlowy pricing",
      "https://appflowy.com/pricing",
    ],
    [
      "Is Notion open source?",
      "No. AppFlowy’s app and AFFiNE’s editor are. The servers that sync and share your work in AppFlowy and AFFiNE have separate licenses, and so does some native code in AFFiNE’s desktop app.",
      "AppFlowy’s server and its license",
      "https://github.com/AppFlowy-IO/AppFlowy-SelfHost-Commercial",
    ],
    [
      "What does a Notion alternative cost for a team?",
      "Paid yearly, AppFlowy Pro costs $12 a person each month, more than Notion Plus at $10. AFFiNE Pro costs $6.75 a month in all for up to ten people in a workspace, and AFFiNE Team costs $10 a person.",
      "AFFiNE pricing and licenses",
      "https://affine.pro/pricing",
    ],
    [
      "Can I move my Notion databases?",
      "Mostly. AFFiNE rebuilds them from Notion’s HTML export. AppFlowy imports each one as CSV and recognizes tags, dates and checkboxes, though the dates in our own sample CSV files landed a day early on a Mac set to US Pacific time. Relations between tables and working formulas don’t come across. You can set them up again in AppFlowy. AFFiNE has neither.",
      "AFFiNE’s Notion import guide",
      "https://affine.pro/blog/import-your-data-from-notion-into-affine",
    ],
  ],
  takeaway:
    "**Switch to AppFlowy** if you want Notion’s mix of pages and databases on your own computer, and you mostly work alone at a desk.\n\n**Switch to AFFiNE** if you think in sketches and boards as much as in documents, or a few of you want to share without paying for each person.\n\n**Who should stay with Notion?** Stay if other people depend on your workspace. Shared databases, permissions and comments are what you’d miss first. Stay, too, if the free plan has room for everything you keep and you’re happy with your work being online.",
  method:
    "AFFiNE’s Features grade went from a B to a C because we now give it half credit for running on your own server. That takes a separate edition you install yourself.\n\nWe used AFFiNE in a browser, and AppFlowy 0.15.3 on a Mac set to US Pacific time, without an account. For AFFiNE we brought in two real Notion exports that other people had shared publicly. The prints in its pictures come from a file we made ourselves in Notion’s format. For AppFlowy we used our own Markdown and CSV files, laid out the way Notion writes them, not a real export. We didn’t sign in to Notion to check its features. What we say about Notion comes from its help pages, its price page and the people who use it. The Notion picture is its maker’s own.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky, Apple’s App Store, Linux app store reviews, review sites and blogs, so they show patterns, not what everyone thinks. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 40 reports about it, and lists of bug reports never count, because people go there when something breaks. The reviews on Apple’s App Store cover the iPhone and iPad apps.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
