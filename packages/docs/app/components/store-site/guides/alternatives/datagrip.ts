import { clipSlide, dbeaverFerries } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagripAlternatives: AlternativesGuide = {
  slug: "datagrip",
  lead: "Do you mostly browse and export data, or change the structure of the database? A column rename can **break saved queries**.",
  quickTake:
    "Choose **DataGrip** to preview renames and generate schema scripts.\n**DBeaver** connects to many database types for free.\n**DbGate** handles MongoDB and exports CSV or JSON.",
  overview:
    "DBeaver covers the widest range of databases and shows the SQL behind an edit before you save it. DbGate includes MongoDB for free and writes a join from the links between tables.",
  original: {
    intro:
      "DataGrip is JetBrains’ SQL editor, **free for non-commercial use** and available by subscription for paid work.",
    slides: [
      {
        src: "/store-preview/guides/datagrip/query-datagrip.webp",
        alt: "DataGrip showing a query that ranks airline routes by revenue, with the results below.",
      },
      {
        src: "/store-preview/guides/datagrip/completion-datagrip.webp",
        alt: "DataGrip suggesting four matching columns while a condition is being typed.",
      },
      {
        src: "/store-preview/guides/datagrip/edit-datagrip.webp",
        alt: "A flight status changed to Delayed and highlighted in DataGrip’s table editor.",
      },
      {
        src: "/store-preview/guides/datagrip/diagram-datagrip.webp",
        alt: "The tables of an airline database and the links between them, drawn by DataGrip.",
      },
      {
        src: "/store-preview/guides/datagrip/plan-datagrip.webp",
        alt: "A query plan shown as a tree with costs in DataGrip.",
      },
    ],
    review: {
      intro:
        "**DataGrip is the strongest of the three for people who write SQL all day**, and more app than you need for an occasional lookup.",
      good: [
        "**It suggests columns as you type.** Start a condition and DataGrip offers matching names from your tables. JetBrains says it can also fill in a join when a foreign key connects the tables.",
        "**You can check a rename before you make it.** JetBrains’ guide shows how to review the places that use a column name and leave individual references alone.",
        "**It helps you bring two databases into line.** JetBrains shows how to compare two schemas, generate a script to bring them into line and compare the rows in two tables.",
      ],
      bad: [
        "**It can feel heavy for a quick lookup.** One user compares starting DataGrip to cranking an old car. Another blames crashes on memory problems.",
        "**Paid work needs a subscription.** An individual pays $109 for the first year. DBeaver Community is free for the same work.",
        "**Support varies by database.** JetBrains lists Firebird and Teradata under basic support, so work on those databases relies on basic SQL help only.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "better than all of them",
          text: "I've used so many SQL GUIs and DataGrip is better than all of them in every way.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38305694",
        },
        {
          kind: "good",
          emphasis: "quickly get across the data model",
          text: "100%… any new project I get involved I use DataGrip to build visualization to quickly get across the data model",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43817152",
        },
        {
          kind: "good",
          emphasis: "a pleasure to use",
          text: "Works well on Ubuntu and is a pleasure to use for my many SQL needs.",
          source: "Linux app store reviews, 2026",
          url: "https://odrs.gnome.org/1.0/reviews/api/app/io.snapcraft.datagrip-UueDuFgOtZpJgI0RDYnfpRL0QVOV08si#673375",
        },
        {
          kind: "bad",
          emphasis: "way overkill for me",
          text: "…it has always felt like way overkill for me (and it's a heavy app).",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44074015",
        },
        {
          kind: "bad",
          emphasis: "started crashing due to memory",
          text: "The only one I was still using was datagrip, over the last months it became unbearable slow and started crashing due to memory.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48185775",
        },
      ],
      link: ["Visit DataGrip", "https://www.jetbrains.com/datagrip/"],
      questions: [
        {
          q: "Is free DataGrip the full app?",
          a: "**Yes, for non-commercial use.** JetBrains offers a free license for learning and hobby projects that includes the full editor. It requires anonymous usage statistics, which only a paid license lets you turn off, and commercial work needs a paid license.",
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
          q: "How well does DataGrip protect live data?",
          a: "**Reasonably, but don’t rely on the app alone.** Edits in the table wait until you submit them. JetBrains also documents a read-only setting, but warns that some databases may still accept changes through SQL, so for a connection you only use to look things up, check the database account’s permissions too.",
          sources: [
            [
              "DataGrip on saving changes",
              "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    dbeaver: {
      intro:
        "DBeaver Community is a free, open source choice for writing SQL at work. You can **trace a join in a diagram** and check the cost of a query in a tree.",
      slides: [
        {
          src: "/store-preview/guides/datagrip/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
        },
        {
          src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
        },
        {
          src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
        },
        {
          src: "/store-preview/guides/datagrip/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
        },
        {
          src: "/store-preview/guides/datagrip/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
        },
        clipSlide(dbeaverFerries),
      ],
      review: {
        intro:
          "**DBeaver Community is the broadest free choice here** if you work with many kinds of database, as long as you can live with a busy window.",
        good: [
          "**You can work across files with SQL.** One DBeaver user describes connecting to DuckDB to join CSV and Excel files as if they were tables.",
          "**A diagram helps you find the right tables.** Follow the links from bookings to tickets before you write a join. You can see which columns connect them.",
          "**You can check exactly what you’re about to change.** Edit a cell and preview the SQL before you save. Check the WHERE clause to see which row DBeaver will update.",
        ],
        bad: [
          "**The window gets busy.** Toolbars surround the editor and the results. If you only want a list of tables, try Simple view, covered in the questions below.",
          "**Free comparisons stop at structure.** Community can list differences between schemas. Comparing the rows in two whole tables takes Enterprise or Ultimate.",
          "**A rename leaves saved SQL behind.** DataGrip lists the queries that use a column before you rename it. DBeaver showed no such list on SQLite, so search your saved queries before renaming a column.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "the main reason I've used it at all",
            text: "DBeaver can show a relationship diagram between tables. It's the main reason I've used it at all.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47781039",
          },
          {
            kind: "good",
            emphasis: "It saves so much time and fuss",
            text: "With a duckdb session in dbeaver, I can literally select, project, and join the files on disk as if they were tables. It saves so much time and fuss",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50193943",
          },
          {
            kind: "good",
            emphasis: "every feature you can think of",
            text: "It has every feature you can think of, and pretty well organized to.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37248932",
          },
          {
            kind: "bad",
            emphasis: "it's quite annoying",
            text: "…simply getting to the data makes me drill 3-4 levels deep in a tree and it's quite annoying…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=39664635",
          },
          {
            kind: "bad",
            emphasis: "tired of giving 50% of my machine's resources",
            text: "I used DBeaver for a few years until I got tired of giving 50% of my machine's resources to it, then switched to TablePlus and have been quite happy.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=26903597",
          },
        ],
        questions: [
          {
            q: "How easy is the move from DataGrip to DBeaver?",
            a: "**DBeaver can import your connections.** Enter your passwords and set up SSH tunnels again. DBeaver kept the driver, host, port, database and username from our sample project files.",
            sources: [
              [
                "DBeaver on importing connections",
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
              ],
            ],
          },
          {
            q: "How much of DataGrip’s comparison tools does free DBeaver match?",
            a: "**Only the first step.** Community can show how the tables and columns differ, but generating a script to make the structures match or comparing the data in two whole tables requires Enterprise or Ultimate.",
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
            q: "Can you make DBeaver less cluttered?",
            a: "**Somewhat.** Simple view shortens the table list for each connection, and you can hide toolbar buttons.",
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
    dbgate: {
      intro:
        "DbGate Community is a free, open source choice if you **work with both SQL and MongoDB**. You can check the SQL behind your edits before you save.",
      slides: [
        {
          src: "/store-preview/guides/datagrip/query-dbgate.webp",
          alt: "Airline routes ranked by revenue in DbGate, with the query above the results.",
        },
        {
          src: "/store-preview/guides/datagrip/plan-dbgate.webp",
          alt: "A query plan as text in DbGate, from running EXPLAIN ANALYZE yourself.",
        },
      ],
      review: {
        intro:
          "**DbGate is the pick if you need MongoDB for free at work**, but comparisons, charts and its AI assistant cost extra.",
        good: [
          "**MongoDB is free.** DbGate lists MongoDB, DuckDB and Firebird among the databases its free edition supports, where DBeaver keeps MongoDB for paid editions.",
          "**You can check a change before it runs.** Held edits sit in a change list, and DbGate previews the SQL script before you save.",
          "**It writes the join for you.** Insert SQL Join fills in the matching columns from the foreign key between your tables.",
        ],
        bad: [
          "**Comparing databases costs extra.** DbGate reserves its comparison tool for Premium.",
          "**There is no plan view of its own.** Run EXPLAIN yourself and read the result as text, as the picture shows. To read a query plan as a tree with costs, use DataGrip or DBeaver.",
          "**Renaming does not update your saved SQL.** We found no way to update saved queries that use the old column name.",
        ],
        questions: [
          {
            q: "What does free DbGate leave out?",
            a: "**Several of the tools DataGrip users lean on.** DbGate Community is GPL-3.0 and free for any purpose, but its maker moved the compare tool, the visual query designer and charts to Premium, which also adds the AI assistant.",
            sources: [
              [
                "DbGate’s README",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
              ],
              [
                "DbGate Community downloads",
                "https://www.dbgate.io/download-community/",
              ],
              [
                "DbGate’s changelog",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
              ],
              [
                "DbGate’s chart component",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/charts/JslChart.svelte",
              ],
            ],
          },
          {
            q: "Which databases does free DbGate cover?",
            a: "**Most of the common ones, MongoDB included.** Its maker lists PostgreSQL, MySQL, MariaDB, CockroachDB, SQL Server, Oracle, SQLite, DuckDB, Firebird, ClickHouse, Cassandra, MongoDB and Redis. Amazon Redshift and a few others need Premium.",
            sources: [
              [
                "DbGate’s supported databases",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
              ],
            ],
          },
          {
            q: "Can a coding agent use my database through DbGate?",
            a: "**Yes, but only to read in the free edition.** MCP is a common way to connect an AI agent to other apps, and in free DbGate the agent can look at your data but not change it. Letting it make changes needs Team Premium.",
            sources: [
              [
                "DbGate’s changelog",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can DBeaver or DbGate open my DataGrip work?",
    table: {
      takeaway:
        "DBeaver and DbGate each opened all 10 published SQL files. The file grades cover opening those files, not running queries or moving connections.",
      columns: [
        "Connections and SQL files",
        "Schema and data compare",
        "What to expect",
      ],
      rows: [
        {
          app: "DataGrip",
          cells: [
            { status: "verified", text: "Source" },
            { status: "verified", text: "Compare and script" },
            "Lists the queries a rename touches before you rename, and writes the script that brings two schemas into line. Subscription for paid work.",
          ],
        },
        {
          app: "DBeaver",
          cells: [
            {
              status: "verified",
              text: "SQL opened, both connections imported",
            },
            { status: "partial", text: "Structure listed free" },
            "**Import the DataGrip project folder**, then enter passwords and set up SSH tunnels again. Generating a script to match schemas or comparing whole tables requires Enterprise or Ultimate.",
          ],
        },
        {
          app: "DbGate",
          cells: [
            {
              status: "partial",
              text: "SQL files open, no connection import",
              source: "https://github.com/dbgate/dbgate",
            },
            { status: "missing", text: "Compare is Premium" },
            "DbGate lists no DataGrip import. Have your server addresses, user names and passwords handy.",
          ],
        },
      ],
    },
    body: "**After a rename, search your saved SQL.** DataGrip lists the queries that use a column before you rename it. We found no list like that in DBeaver or DbGate.",
    evidence: {
      label: "How DBeaver imports connections",
      href: "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    },
  },
  outside: [
    {
      id: "dbgate",
      name: "DbGate",
      icon: "dbgate.png",
      href: "https://www.dbgate.io/",
      action: "Visit DbGate",
    },
  ],
};
