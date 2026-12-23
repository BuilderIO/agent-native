import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagripAlternatives: AlternativesGuide = {
  slug: "datagrip",
  lead: "Can a free app take over from DataGrip without making your work worse? For many people, yes. No free app here puts comparing databases, charting results and opening MongoDB in one place, though, so what you’d miss depends on how often you do those things.",
  overview:
    "DBeaver is the closest free match, because **it covers nearly as much ground**: diagrams, query plans, safe editing and around a hundred kinds of database. If you want something simpler, Beekeeper Studio is calmer. DbGate adds MongoDB and Redis, pgAdmin goes deepest on PostgreSQL, and HeidiSQL is a light pick for MySQL.",
  original: {
    intro:
      "DataGrip is JetBrains’ paid database app, and it’s the one to keep if you write SQL for most of the day.",
    slides: [
      {
        src: "/store-preview/guides/datagrip/query-datagrip.webp",
        alt: "A query ranking airline routes by revenue in DataGrip, with 50 rows of results below it.",
        caption:
          "DataGrip keeps your tables, your query and the answer in one window.",
      },
      {
        src: "/store-preview/guides/datagrip/completion-datagrip.webp",
        alt: "DataGrip suggesting four matching columns while a condition is being typed.",
        caption: "DataGrip puts matching columns first as you type.",
      },
      {
        src: "/store-preview/guides/datagrip/edit-datagrip.webp",
        alt: "A flight status changed to Delayed and highlighted in DataGrip’s table editor.",
        caption:
          "DataGrip highlights a changed flight and waits for you to submit it.",
      },
      {
        src: "/store-preview/guides/datagrip/diagram-datagrip.webp",
        alt: "The tables of an airline database and the links between them, drawn by DataGrip.",
        caption:
          "DataGrip draws the airline database so you can see how its tables connect.",
      },
      {
        src: "/store-preview/guides/datagrip/plan-datagrip.webp",
        alt: "A query plan shown as a tree with costs in DataGrip.",
        caption:
          "DataGrip breaks a query into steps, with the cost of each one.",
      },
    ],
    review: {
      intro:
        "DataGrip **feels like a code editor that knows your database**. Your tables sit on the left, your query fills the middle, and suggestions drop down as you type. It’s made for people who write a lot of SQL, and it can feel like too much app if you only look things up.",
      good: [
        "**It helps you write the SQL, not just run it.** DataGrip can finish a join from the foreign keys between your tables. It can also pull a tangled subquery out into a named step, so the query is easier to read.",
        "**You can rename a column without hunting for it.** DataGrip lists the places that use the old name. Exclude any you want left alone, and it changes the rest.",
        "**It shows you how two databases differ.** Compare the structure of your test and live databases, and it writes the script that makes them match. It compares data too, but only the first 500 rows of each table until you raise the limit.",
      ],
      bad: [
        "**It’s a heavy app to keep open.** People describe slow starts and high memory use, and one got a refund because it crashed on a database with over a thousand tables. JetBrains’ own advice for slowdowns is to give DataGrip more memory.",
        "**Stop paying and you go back in time.** After a full year of payments you can keep DataGrip, but only the version that was current when that year began. Pay for less than a year and you don’t get to keep a paid version.",
        "**Some databases get second-class treatment.** DataGrip connects to Databricks, Trino and SAP HANA, but it won’t point out your mistakes there, and its suggestions know less.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I've used so many SQL GUIs and DataGrip is better than all of them in every way.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38305694",
        },
        {
          kind: "good",
          text: "100%… any new project I get involved I use DataGrip to build visualization to quickly get across the data model",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43817152",
        },
        {
          kind: "good",
          text: "I still very much love DataGrip, but it's the last of their IDEs I'm using, after being a Webstorm and IntelliJ enthusiast for ten years.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50220456",
        },
        {
          kind: "bad",
          text: "…it has always felt like way overkill for me (and it's a heavy app).",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44074015",
        },
        {
          kind: "bad",
          text: "The only one I was still using was datagrip, over the last months it became unbearable slow and started crashing due to memory.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48185775",
        },
      ],
      link: ["Visit DataGrip", "https://www.jetbrains.com/datagrip/"],
      questions: [
        {
          q: "Can I use the free version of DataGrip at work?",
          a: "No. The free license is for individuals doing unpaid work, such as learning, hobby projects and open source. If you’re paid for the work, you need a subscription, even at a nonprofit. Making paid courses or videos is allowed.",
          sources: [
            [
              "JetBrains’ licensing answers",
              "https://sales.jetbrains.com/hc/en-gb/articles/18950890312210",
            ],
            [
              "JetBrains on free DataGrip",
              "https://blog.jetbrains.com/datagrip/2025/10/01/datagrip-is-now-free-for-non-commercial-use/",
            ],
          ],
        },
        {
          q: "Is anything missing from free DataGrip?",
          a: "No, you get the full app. The catch is privacy: the free license sends JetBrains anonymous statistics about how you use DataGrip, and you can’t turn that off. The paid license lets you.",
          sources: [
            [
              "JetBrains’ licensing answers",
              "https://sales.jetbrains.com/hc/en-gb/articles/18950890312210",
            ],
          ],
        },
        {
          q: "Can DataGrip stop me from changing live data by mistake?",
          a: "Yes, mostly. Edits in a table wait until you submit them, and you can mark a connection read-only. JetBrains warns that with some databases a typed query can still make changes, so use a read-only database account for the ones that matter.",
          sources: [
            [
              "DataGrip on saving changes",
              "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
            ],
            [
              "DataGrip on connection settings",
              "https://www.jetbrains.com/help/datagrip/data-sources-and-drivers-dialog.html",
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
          src: "/store-preview/guides/datagrip/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
          caption:
            "DBeaver shows more buttons around the same query and answer.",
        },
        {
          src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
          caption:
            "DBeaver’s free diagram shows how the airline tables connect.",
        },
        {
          src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
          caption: "DBeaver marks a changed flight and waits for Save.",
        },
        {
          src: "/store-preview/guides/datagrip/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
          caption:
            "DBeaver can show you the exact SQL before a change is saved.",
        },
        {
          src: "/store-preview/guides/datagrip/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
          caption:
            "DBeaver lists the steps of a query and what each one costs.",
        },
      ],
      review: {
        intro:
          "DBeaver feels like a classic desktop tool. A tree lists everything in your database, tables and queries open in tabs, and there are small buttons on almost every side. **The daily loop will be familiar from DataGrip**: write a query, read the answer, fix a row.",
        good: [
          "**It handles spreadsheets too, and it’s free at work.** Add a DuckDB connection and you can join CSV and Excel files with plain SQL, as if they were tables. DataGrip can do this as well, but not for free at your job.",
          "**You can draw only the part you care about.** Pick a handful of tables from a big database, arrange them, add notes and export the picture. That’s far easier to read than one giant diagram of everything.",
          "**Your live database looks different from your test one.** Mark a connection as Production and it turns red. DBeaver then asks before each change and waits for you to commit it. Leave it for 10 minutes, though, and by default it’s undone.",
        ],
        bad: [
          "**Simple jobs take more clicks.** Reaching a table can mean opening three or four levels of the tree, and people complain about popups they can’t stop.",
          "**Very big jobs can be too much for it.** One person ran out of memory with large tables, and another couldn’t import a CSV with millions of rows.",
          "**You’ll do more SQL housekeeping by hand.** We found nothing in DBeaver’s guide for renaming a column everywhere your queries use it. If you rely on that in DataGrip, expect to use find and replace.",
        ],
        quotes: [
          {
            kind: "good",
            text: "DBeaver can show a relationship diagram between tables. It's the main reason I've used it at all.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47781039",
          },
          {
            kind: "good",
            text: "With a duckdb session in dbeaver, I can literally select, project, and join the files on disk as if they were tables. It saves so much time and fuss",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50193943",
          },
          {
            kind: "good",
            text: "It has every feature you can think of, and pretty well organized to.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37248932",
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
            q: "Can DBeaver import my DataGrip connections?",
            a: "Yes. Choose File, then Import, and point DBeaver at your DataGrip project folder, or copy the connections in DataGrip and paste them in. Passwords and SSH keys don’t come along, so have those ready.",
            sources: [
              [
                "DBeaver on importing connections",
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
              ],
            ],
          },
          {
            q: "Can free DBeaver compare two databases?",
            a: "It depends what you need. The free edition can compare two databases, schemas or tables and show you how their structure differs. Writing the script that makes them match, or comparing whole tables of data, needs the Enterprise edition, at $255 a year.",
            sources: [
              [
                "DBeaver’s free comparison",
                "https://github.com/dbeaver/dbeaver/wiki/Simple-Structure-Compare",
              ],
              [
                "DBeaver on comparing databases",
                "https://github.com/dbeaver/dbeaver/wiki/Schema-compare",
              ],
              [
                "DBeaver on comparing data",
                "https://github.com/dbeaver/dbeaver/wiki/Data-compare",
              ],
            ],
          },
          {
            q: "Can I make DBeaver less cluttered?",
            a: "Yes, to a point. Right-click a database and choose Customize view, then Simple, and the tree shows only your tables. You can also remove buttons from the toolbars. You set the simple view for each database separately.",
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
        ],
      },
    },
  },
};
