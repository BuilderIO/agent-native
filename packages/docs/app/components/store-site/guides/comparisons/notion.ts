import { notionTrial } from "../notion-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notion: GuideData = {
  slug: "notion",
  trial: notionTrial,
  grid: {
    apps: ["Notion", "AppFlowy", "AFFiNE"],
    rows: [
      {
        id: "format-pages",
        name: "Write with headings, lists and pictures",
        values: ["verified", "verified", "verified"],
        note: "You can put headings, lists, checkboxes and pictures on a page in all three. The Notion pages in our file test had all of these.",
        sources: [
          "#scoring",
          "https://github.com/AppFlowy-IO/AppFlowy/blob/8fcee27/frontend/appflowy_flutter/lib/plugins/document/presentation/editor_configuration.dart#L312-L338",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/model/src/blocks/list/list-model.ts#L12-L18",
        ],
        tested: [0],
      },
      {
        id: "databases",
        name: "Tables with their own kinds of columns",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/intro-to-databases",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/data-view/src/property-presets/index.ts#L13-L22",
        ],
        tested: [0, 1],
      },
      {
        id: "boards",
        name: "See a table as a board",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/intro-to-databases",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/blocks/database/src/configs/slash-menu.ts#L80-L110",
        ],
        tested: [0, 1],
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
        tested: [0, 1],
      },
      {
        id: "search",
        name: "Search every page",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/search",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE",
        ],
        note: "All three found a page by its title and by a word that appeared only in its text.",
        tested: [0, 1, 2],
      },
      {
        id: "templates",
        name: "Make your own templates",
        values: ["verified", "partial", "verified"],
        sources: [
          "https://www.notion.com/help/database-templates",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE",
        ],
        note: "We made and used a template in a Notion table and one for a whole page in AFFiNE. AppFlowy has templates for table rows, but we found none for ordinary pages.",
        tested: [0, 1, 2],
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
        tested: [0],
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
        id: "history",
        name: "Go back to an older version",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/pricing",
          "https://appflowy.com/pricing",
          "https://affine.pro/pricing",
        ],
        note: "All three keep seven days in their free cloud plans.",
        tested: [0],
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
        tested: [0],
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
        note: "Notion’s free plan lets you invite up to ten guests. AppFlowy’s free cloud plan is for one person, and its free server takes one person and up to three guests. AFFiNE’s free cloud takes three people, and its own server takes ten for free.",
      },
      {
        id: "relations",
        name: "Link one table to another",
        note: "In AppFlowy, we turned on Two-way relation and linked an order to a product. Renaming the product updated the order right away. Both links survived a restart.",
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
        note: "In AppFlowy, changing the quantity from 4 to 6 updated the order total from 100 to 150, even after reopening the app.",
        tested: [0],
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
        tested: [0],
      },
      {
        id: "whiteboard",
        name: "A whiteboard behind every page",
        values: ["missing", "missing", "verified"],
        sources: [
          "https://www.notion.com/help/embed-and-connect-other-apps",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/blocksuite/block-suite-mode-switch/index.tsx#L38-L100",
        ],
        note: "In AFFiNE, one button switches a page to its whiteboard. Notion can show a board from another app, such as Miro.",
        tested: [1],
      },
      {
        id: "import-files",
        name: "Open Markdown and CSV files",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.notion.com/help/import-data-into-notion",
          "https://docs.appflowy.io/docs/guides/import-from-notion",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/import/index.tsx#L151-L284",
        ],
        note: "AFFiNE opens Markdown, but its import window has no CSV.",
        tested: [1],
      },
      {
        id: "export-markdown",
        name: "Save a page as Markdown",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/export-your-content",
          "https://github.com/AppFlowy-IO/AppFlowy",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/components/page-list/operation-menu-items/export.tsx#L107-L113",
        ],
        tested: [0, 1],
      },
      {
        id: "export-pdf",
        name: "Save a page as PDF",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://www.notion.com/help/export-your-content",
          "https://appflowy.com/pricing",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/components/page-list/operation-menu-items/export.tsx#L62-L76",
        ],
        note: "In AFFiNE you print the page to a PDF.",
        tested: [0, 1],
      },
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
        tested: [0],
      },
      {
        id: "sync",
        name: "Keep your devices in sync",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://www.notion.com/help/notion-for-web",
          "https://appflowy.com/",
          "https://affine.pro/pricing",
        ],
        note: "This comes from each maker’s own pages. We didn’t test it with a second device. AFFiNE needs an account for this, and its free plan covers three devices.",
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
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/dialogs/create-workspace/index.tsx#L139-L171",
        ],
        tested: [1],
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
        note: "AppFlowy’s free server takes one person and up to three guests, and doesn’t work with the desktop or phone apps. AFFiNE’s server is a separate edition you install yourself. It’s free for up to ten people.",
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
    ],
  },
  gridIntro:
    "**AppFlowy can show the same table as a board or calendar.** AFFiNE gives you a whiteboard behind each page.",
  feedback: [
    {
      name: "Notion",
      love: "**Working together.** One person finds Notion’s collaboration tools “really powerful”.",
      miss: "**An easier way around.** One person finds Notion clunky to move through once pages sit under other pages.",
      quotes: [
        {
          text: "The collaborative components feel really powerful.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43378851",
          emphasis: "collaborative components feel really powerful",
        },
        {
          text: "Everything is in your face and navigation seems clunky when you organise things one under the other.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45214412",
          emphasis: "navigation seems clunky",
        },
      ],
    },
    {
      name: "AppFlowy",
      love: "**Plans and to-do lists.** In 2024, one person found AppFlowy easy to use and good for “making plans, todo lists” and organizing a project.",
      miss: "**Updates that don’t break it.** In June 2026, one Linux user said AppFlowy “completely broke” after the latest update, and reinstalling didn’t help. Keep copies of anything important.",
      quotes: [
        {
          text: "Good for making plans, todo lists, orginize project and so on.",
          source: "Linux app store, 2024",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#616803",
          emphasis: "Good for making plans",
        },
        {
          text: "It used to work well, but after the most recent update it completely broke on my system, and doing a purge and reinstall did not solve the problem.",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/io.appflowy.AppFlowy#675981",
          emphasis: "it completely broke on my system",
        },
      ],
    },
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Is Notion free?",
      "**Yes, for one person.** Plus costs $10 per person a month when you pay yearly.",
      "Notion’s pricing",
      "https://www.notion.com/pricing",
    ],
    [
      "What is the best free Notion alternative?",
      "**AppFlowy if you use databases, or AFFiNE if you want a whiteboard built in.**",
      "AppFlowy pricing",
      "https://appflowy.com/pricing",
    ],
    [
      "Is Notion open source?",
      "**No.** AppFlowy’s app and AFFiNE’s editor are open source, while their sync servers and some native code in AFFiNE’s desktop app use separate licenses.",
      "AppFlowy’s server and its license",
      "https://github.com/AppFlowy-IO/AppFlowy-SelfHost-Commercial",
    ],
    [
      "What does a Notion alternative cost for a team?",
      "**AFFiNE Pro is cheaper for small teams, while AppFlowy Pro costs more per seat.** Paid yearly, AFFiNE Pro is $6.75 a month total for up to ten people (Team is $10 a person), while AppFlowy Pro is $12 a person versus Notion Plus at $10.",
      "AFFiNE pricing and licenses",
      "https://affine.pro/pricing",
    ],
    [
      "Can I move my Notion databases?",
      "**All three of our databases went missing in AFFiNE’s recommended HTML import.**\n\nAppFlowy recognized tags, dates and checkboxes in CSV files, though dates shifted a day early on US Pacific time. You’ll need to rebuild formulas and links between tables in AppFlowy, and AFFiNE lacks both.",
      "AFFiNE’s Notion import guide",
      "https://affine.pro/blog/import-your-data-from-notion-into-affine",
    ],
  ],
  takeaway:
    "**Try AppFlowy for a personal project** with pages, boards and calendars on your own computer. Both AppFlowy and AFFiNE let you start without an account.\n\n**Switch to AFFiNE if you think in whiteboards as much as documents**, or want a small group to share without paying per person. Plan to start with new pages, because imported Notion pages lost headings and bullet lists.\n\n**Stay with Notion if other people depend on your workspace.** Shared databases, permissions and comments are what you’d miss first, and neither alternative brought our pages back to Notion intact.\n\nIf you work alone and are happy keeping your notes online, Notion’s free plan is still the simplest choice.",
  method:
    "All 12 AppFlowy edits came back in Notion, but the Markdown had almost no blank lines and formatting marks such as ##, > and | appeared as text. In the offline AFFiNE check on Mac, all three pages containing databases lost them. The Compatibility grade comes from the round trip back to Notion. A separate check of opening published Markdown files isn’t part of it: ten pages opened in AppFlowy kept their titles and text, and ten other articles opened in AFFiNE.\n\nWe checked AFFiNE’s features, column types, apps and plans against its public code, guides, pricing and download pages. We made the AFFiNE board and page in the pictures ourselves, in version 0.27.4 on a Mac.\n\nFor AFFiNE’s file test, we made 22 pages and exported them from Notion as HTML. We opened them in AFFiNE 0.27.4, using its own Notion import, which it marks as experimental. Twenty-one of them, including all three with databases, ran on a Mac without an account and without internet. The first page ran on another Mac with internet, and we didn’t record whether AFFiNE was signed in there. On each page we changed a short phrase, exported the page as HTML and imported it back into Notion. All 22 pages kept our edit on the way back to Notion, though none looked right. The page with pictures went back as a ZIP file, and for the page with two subpages we brought back only the main page. AFFiNE and the browser we used for Notion ran with a stand-in keychain instead of the Mac’s own password store. A page passed if it looked right in AFFiNE and again in Notion, with our edit in place. Two different AI models judged pictures of every page, which we keep private. We didn’t test AFFiNE’s other import commands.\n\nFor AppFlowy’s file test, we used 12 of the same 22 pages, this time exported from Notion as Markdown. We settled on the 12 before the two judges saw any of AppFlowy’s pages. We opened them in AppFlowy 0.15.3. Eleven ran on a Mac without an account and with the app’s internet access blocked. The first ran on another Mac, which was online, and we didn’t record whether AppFlowy itself went online or was signed in. On each main page we changed a short phrase, exported the page as Markdown and imported it back into Notion. We gave Notion the ZIP file exactly as AppFlowy saved it. We didn’t try unpacking it and importing the Markdown file by itself. The browser we used for Notion ran with a stand-in keychain instead of the Mac’s own password store. One page has a database, which we brought in as CSV and judged only inside AppFlowy. Another has two subpages, and we judged only its main page. We imported those parts later than planned, so we didn’t hold it against AppFlowy that they appeared as separate pages. None of the 12 pages had pictures. The pass rule was the same as for AFFiNE. In both tests, a title that appeared twice or picked up extra text from the file’s name didn’t fail a page by itself. The judges were two different AI models. They looked at pictures of every page, which we keep private. AppFlowy’s count is out of 12 and AFFiNE’s is out of 22, and the two apps started from different file formats, so don’t compare the counts directly.\n\nFor AppFlowy’s features and pictures, we used version 0.15.3 on a Mac set to US Pacific time, without an account. We made our own Markdown and CSV files in Notion’s format for that check. In separate local workspaces in AppFlowy 0.16.0 on a Mac, we checked a formula and a two-way link between tables. The formula recalculated after all three restarts. We lost one edit when the app exited unexpectedly. We confirmed both links after restarting in the other workspace. For cloud workspace import and plan limits, we used AppFlowy’s guides, release notes and pricing page. We signed in to Notion to export pages and import them back. Most of the feature table draws on Notion’s help and pricing pages and accounts from people who use it. One row is different: we saw headings, lists, checkboxes and pictures on our own test pages in Notion. We left searching all pages out of the feature table, because we couldn’t check it in Notion. The Notion picture is its maker’s own. We give AFFiNE half credit for running on your own server, because that takes a separate edition you install yourself.\n\nEach report is one person describing their own use. Each app’s sources are listed with its reports. The reports show patterns, not what everyone thinks. The score counts praise as one and mixed feelings as half, so 100 would mean praise from everyone. An app only gets a grade once we have 3 reports about it, and lists of bug reports never count, because people go there when something breaks.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
