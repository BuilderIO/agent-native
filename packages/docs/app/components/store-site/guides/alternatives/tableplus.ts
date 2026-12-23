import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplusAlternatives: AlternativesGuide = {
  slug: "tableplus",
  lead: "TablePlus is easy to like. It’s quick, tidy and feels at home on a Mac. So why look elsewhere? Usually for one of three reasons: the free version’s limits, the price, or a wish for open source.",
  overview:
    "DBeaver gives you more depth than TablePlus for nothing, but **you’ll notice how much busier it is**. If the look and feel matter most, TablePro comes closest. Sequel Ace suits a Mac that only talks to MySQL. Beekeeper Studio is the simplest choice across Mac, Windows and Linux.",
  original: {
    intro:
      "TablePlus is a paid native app for Mac, Windows and Linux, with iPhone and iPad versions and a free edition that has limits.",
    slides: [
      {
        src: "/store-preview/guides/tableplus/query-tableplus.webp",
        alt: "A query ranking airline routes by revenue in TablePlus, with its results below.",
        caption:
          "TablePlus keeps the screen to your tables, your query and the answer.",
      },
      {
        src: "/store-preview/guides/tableplus/edit-tableplus.webp",
        alt: "A flight status changed to Delayed and highlighted in TablePlus.",
        caption:
          "TablePlus highlights a changed flight and waits for you to commit it.",
      },
      {
        src: "/store-preview/guides/tableplus/diagram-tableplus.webp",
        alt: "The tables of an airline database in TablePlus, with linked tables sharing a color.",
        caption: "TablePlus gives linked tables the same color in its diagram.",
      },
      {
        src: "/store-preview/guides/tableplus/chart-tableplus.webp",
        alt: "A bar chart of revenue by airline route in TablePlus.",
        caption:
          "TablePlus turns a result into a chart. These bars don’t start at zero, so read the axis before you compare them.",
      },
    ],
    review: {
      intro:
        "TablePlus shows you a list of tables, a box for your query and a clean grid of answers, with very little else on screen. It’s built as a native app, so it looks at home on your computer. **Most people can start clicking through their data without reading a guide.**",
      good: [
        "**Small fixes don’t need any SQL.** Filter a table, double-click a cell and change it. Click the arrow on a linked value to jump to the row it points to. Nothing reaches the database until you save, and you can read the SQL first.",
        "**You can build a live dashboard from your own queries.** Put charts, tables and dropdowns on a board, and have them refresh as often as every second.",
        "**You can check something from your phone.** TablePlus runs on iPhone and iPad, and a license for your computer covers two of them while its updates last.",
      ],
      bad: [
        "**The free version fills up fast.** Open two tables and there’s no tab left for your query. On Windows, free TablePlus has no filters either, so you’d have to write SQL to narrow down a table.",
        "**It won’t draw you a picture of a slow query.** People have asked for a visual query plan for years. You can still run EXPLAIN yourself, but you’ll be reading the database’s raw answer.",
        "**Some databases aren’t on the list.** Firebird, Databricks and Trino are among the most requested additions that TablePlus hasn’t made. If you use one of them, you’ll need another app beside it.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I absolutely love them for the fast editing as well as quick and dirty filters. Beats typing SQL for simple stuff.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31254574",
        },
        {
          kind: "good",
          text: "I had a real-time dashboard in about an hour once I figured out all the job info I wanted to capture.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42324003",
        },
        {
          kind: "good",
          text: "…even has a nice iOS app for on the run queries.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37498138",
        },
        {
          kind: "bad",
          text: "Seems it auto updated itself out of a supported version which is a little sneaky.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50804746",
        },
        {
          kind: "bad",
          text: "I've been using TablePlus for a while but writing queries in there, without keyboard shortcuts etc that I'm used to, is not ideal.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44073190",
        },
      ],
      link: ["Visit TablePlus", "https://tableplus.com/"],
      questions: [
        {
          q: "Will TablePlus stop working after the first year?",
          a: "No. It keeps working on your computer, with no limits, on the last version released before your year ended. You stop getting updates, and the iPhone and iPad app that came with them. If TablePlus updates itself past that version, it asks you to download the older one, which caught one person by surprise. Yearly team plans are different: 30 days after one ends, you’re back on the free version.",
          sources: [
            [
              "TablePlus on licenses",
              "https://tableplus.com/docs/utilities/licensing",
            ],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=50804746",
            ],
          ],
        },
        {
          q: "Can I use one TablePlus license on two computers?",
          a: "No, not at the same time. A single license covers one computer, though you can unlink it and move it to another. A license for two computers costs $129.",
          sources: [
            [
              "TablePlus on licenses",
              "https://tableplus.com/docs/utilities/licensing",
            ],
            ["TablePlus’s prices", "https://tableplus.com/pricing"],
          ],
        },
        {
          q: "Can TablePlus manage database users and permissions?",
          a: "Yes, for PostgreSQL, MySQL and MariaDB. You can add a user, set a password and choose what they can reach, without writing the commands. Older complaints say this is missing, but it’s there now.",
          sources: [
            [
              "TablePlus on database users",
              "https://tableplus.com/docs/gui-tools/user-management",
            ],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=32880472",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    dbeaver: {
      intro:
        "DBeaver Community is a free, open source app that connects to around a hundred kinds of database.",
      slides: [
        {
          src: "/store-preview/guides/tableplus/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
          caption:
            "DBeaver shows more buttons around the same query and answer.",
        },
        {
          src: "/store-preview/guides/tableplus/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
          caption:
            "DBeaver’s free diagram shows how the airline tables connect.",
        },
        {
          src: "/store-preview/guides/tableplus/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
          caption: "DBeaver marks a changed flight and waits for Save.",
        },
        {
          src: "/store-preview/guides/tableplus/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
          caption:
            "DBeaver can show you the exact SQL before a change is saved.",
        },
        {
          src: "/store-preview/guides/tableplus/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
          caption:
            "DBeaver lists the steps of a query and what each one costs. TablePlus has no picture like this.",
        },
      ],
      review: {
        intro:
          "DBeaver feels like a classic desktop tool, and next to TablePlus it looks crowded. A tree lists everything in your database, tables and queries open in tabs, and there are small buttons on almost every side. **The basics still work the way you’d expect**: click a table, change a cell, press Save.",
        good: [
          "**Nothing here stops you at two tabs.** Open as many tables, queries and filters as you need. The free edition has no timer either, and you can use it at work.",
          "**It can show you why a query is slow.** DBeaver lists each step the database takes with its cost, so you can look for the expensive one. TablePlus only gives you the database’s raw answer. Some databases, SQL Server included, need a paid edition for it.",
          "**Your live database looks different from your test one.** Mark a connection as Production and it turns red. DBeaver then asks before each change and waits for you to commit it. Leave it for 10 minutes, though, and by default it’s undone.",
        ],
        bad: [
          "**You’ll miss how tidy TablePlus is.** Reaching a table can mean opening three or four levels of the tree, and people complain about popups they can’t stop.",
          "**Some people find it heavy.** One person ran out of memory with large tables, and another moved to TablePlus over how much of their computer it used.",
          "**MongoDB, Redis and charts from a query cost extra.** If you use TablePlus for any of them, free DBeaver isn’t a full replacement. The paid Lite edition adds all three for $113 a year.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It has every feature you can think of, and pretty well organized to.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37248932",
          },
          {
            kind: "good",
            text: "I install it on all of my computers.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=39662047",
          },
          {
            kind: "bad",
            text: "…simply getting to the data makes me drill 3-4 levels deep in a tree and it's quite annoying…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=39664635",
          },
          {
            kind: "bad",
            text: "I used DBeaver for a few years until I got tired of giving 50% of my machine's resources to it, then switched to TablePlus and have been quite happy.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26903597",
          },
        ],
        questions: [
          {
            q: "Can DBeaver import my TablePlus connections?",
            a: "No, not directly. DBeaver can bring connections over from DataGrip, Navicat, pgAdmin and a few others, but TablePlus isn’t on the list. You can enter each one again, or list them in a CSV or XML file that DBeaver reads.",
            sources: [
              [
                "DBeaver on importing connections",
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
              ],
              [
                "DBeaver on connecting",
                "https://github.com/dbeaver/dbeaver/wiki/Create-Connection",
              ],
            ],
          },
          {
            q: "Can I make DBeaver look as simple as TablePlus?",
            a: "No, but you can get closer. Right-click a database and choose Customize view, then Simple, and the tree shows only your tables. You can also remove buttons from the toolbars. You set the simple view for each database separately.",
            sources: [
              [
                "DBeaver’s simple view",
                "https://github.com/dbeaver/dbeaver/wiki/Simple-and-Advanced-View",
              ],
              [
                "DBeaver on toolbars",
                "https://github.com/dbeaver/dbeaver/wiki/Toolbar-Customization",
              ],
            ],
          },
          {
            q: "Can I use DBeaver on an iPad or iPhone?",
            a: "No. DBeaver runs on Mac, Windows and Linux. If you check your database from a phone, keep the TablePlus phone app for that, or look at TablePro, which has a free iPhone app.",
            sources: [
              ["DBeaver’s downloads", "https://dbeaver.io/download/"],
              ["TablePro’s prices", "https://tablepro.app/pricing"],
            ],
          },
        ],
      },
    },
  },
};
