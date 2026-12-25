import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagripAlternatives: AlternativesGuide = {
  slug: "datagrip",
  credits: [
    {
      text: "DbGate picture: DbGate shows a query plan as text after you run EXPLAIN yourself. DataGrip and DBeaver draw it as a tree with costs.",
    },
  ],
  lead: "**DataGrip** is free for non-commercial use, but a subscription adds up if you only need it for the occasional query at work. Could **DBeaver Community** or **DbGate Community** take its place when you need to change a table or untangle a query?",
  overview:
    "**Both alternatives are free to use at paid work.** DBeaver covers the most kinds of database, and you can check the SQL behind an edit before you save it. DbGate includes MongoDB for free and writes the matching join from your table links. DataGrip itself needs a subscription for paid work, and its edge is around schema change: it lists the queries a rename touches and writes the script that brings two schemas into line.",
  original: {
    intro:
      "DataGrip is JetBrains’ SQL editor, free for non-commercial use and available by subscription for paid work.",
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
        "DataGrip **feels like a code editor that knows your database**. Your tables sit on the left, your query fills the middle, and suggestions drop down as you type. It’s made for people who write a lot of SQL, and it can feel like too much app if you only look things up.",
      good: [
        "**It suggests columns as you type.** Start a condition and DataGrip offers matching names from your tables. JetBrains says it can also fill in a join when a foreign key connects the tables.",
        "**You can check a rename before you make it.** JetBrains’ guide shows how to review the places that use a column name and leave individual references alone.",
        "**It helps you bring two databases into line.** JetBrains shows how to compare two schemas, generate a script to bring them into line and compare the rows in two tables.",
      ],
      bad: [
        "**It can feel heavy for a quick lookup.** One user compares starting DataGrip to cranking an old car. Another blames crashes on memory problems.",
        "**Paid work needs a subscription.** An individual pays $109 for the first year. DBeaver Community is free for the same work.",
        "**Support varies by database.** JetBrains lists Firebird and Teradata under basic support. Check the SQL help you rely on before moving either one to DataGrip.",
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
          q: "When is DataGrip free?",
          a: "JetBrains offers a free license for non-commercial use, including learning and hobby projects. For commercial work, choose a paid license.",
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
          a: "JetBrains says its free non-commercial license includes the full editor. It also requires anonymous usage statistics, which you can turn off with a paid license.",
          sources: [
            [
              "JetBrains’ licensing answers",
              "https://sales.jetbrains.com/hc/en-gb/articles/18950890312210",
            ],
          ],
        },
        {
          q: "Can DataGrip stop me from changing live data by mistake?",
          a: "Edits in the table wait until you submit them. JetBrains also documents a read-only setting, but warns that some databases may still accept changes through SQL. For a connection you only use to look things up, check the permissions on the database account too.",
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
        "DBeaver Community is an open source database app you can use at work for free.",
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
      ],
      review: {
        intro:
          "**The daily routine is familiar on a Mac.** Your tables sit on the left, your SQL goes above the results and you can edit a row in place. DBeaver puts more buttons around that work than DataGrip does.",
        good: [
          "**You can work across files with SQL.** One DBeaver user describes connecting to DuckDB to join CSV and Excel files as if they were tables.",
          "**A diagram helps you find the right tables.** Follow the links from bookings to tickets before you write a join. You can see which columns connect them.",
          "**You can check exactly what you’re about to change.** Edit a cell and preview the SQL before you save. Check the WHERE clause to see which row DBeaver will update.",
        ],
        bad: [
          "**The window gets busy.** Toolbars surround the editor and the results. If you only want a list of tables, try Simple view, covered in the questions below.",
          "**Free comparisons stop at structure.** DBeaver’s guide says Community can list differences between schemas. Comparing the rows in two whole tables takes Enterprise or Ultimate.",
          "**A rename leaves saved SQL behind.** DataGrip lists the queries that use a column before you rename it. We found no equivalent list in DBeaver, so search your saved SQL for the old name after a rename.",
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
            a: "Yes. Choose File, then Import, and select your DataGrip project folder. Passwords and SSH keys don’t come across, so have those handy.",
            sources: [
              [
                "DBeaver on importing connections",
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
              ],
            ],
          },
          {
            q: "Can free DBeaver compare two databases?",
            a: "DBeaver’s guide says Community can show how the tables and columns differ. Generating a script to make the structures match or comparing the data in two whole tables requires Enterprise or Ultimate.",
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
            a: "DBeaver’s guide shows how to simplify the list of tables for each connection. Right-click the database and choose Customize view, then Simple, to shorten the list. You can also hide toolbar buttons.",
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
        "DbGate Community is a free, open source database app for SQL databases and MongoDB.",
      slides: [
        {
          src: "/store-preview/guides/datagrip/query-dbgate.webp",
          alt: "Airline routes ranked by revenue in DbGate, with the query above the results.",
        },
        {
          src: "/store-preview/guides/datagrip/plan-dbgate.webp",
          alt: "A query plan as text in DbGate, from running EXPLAIN ANALYZE yourself.",
          caption:
            "DbGate shows a query plan as text after you run EXPLAIN yourself. DataGrip and DBeaver draw it as a tree with costs.",
        },
      ],
      review: {
        intro:
          "**DbGate keeps your tables, your query and the results in one window, in a free edition you can use at paid work.** Table editing with a SQL preview, a diagram of your tables and imports and exports are all in it.",
        good: [
          "**MongoDB is free.** DbGate lists MongoDB, DuckDB and Firebird among the databases its free edition supports, where DBeaver keeps MongoDB for paid editions.",
          "**You can check a change before it runs.** Held edits sit in a change list, and DbGate previews the SQL script before you save.",
          "**It writes the join for you.** Insert SQL Join fills in the matching columns from the foreign key between your tables.",
        ],
        bad: [
          "**Comparing databases needs Premium.** DbGate’s compare tool moved to its paid Premium edition, so checking two databases against each other costs extra.",
          "**There is no plan view of its own.** Run EXPLAIN yourself and read the result as text, as the picture shows. To read a query plan as a tree with costs, use DataGrip or DBeaver.",
          "**Renaming does not update your saved SQL.** We found no way to update saved queries that use the old column name. Search your saved SQL for it after a rename.",
        ],
        questions: [
          {
            q: "Is DbGate free to use at work?",
            a: "Yes. DbGate Community is GPL-3.0 and free for any purpose. Premium adds features such as database compare, charts and the AI assistant.",
            sources: [
              [
                "DbGate’s README",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
              ],
              [
                "DbGate Community downloads",
                "https://www.dbgate.io/download-community/",
              ],
            ],
          },
          {
            q: "Which databases does free DbGate cover?",
            a: "Its maker lists PostgreSQL, MySQL, MariaDB, CockroachDB, SQL Server, Oracle, SQLite, DuckDB, Firebird, ClickHouse, Cassandra, MongoDB and Redis. Amazon Redshift and a few others need Premium.",
            sources: [
              [
                "DbGate’s supported databases",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
              ],
            ],
          },
          {
            q: "Can DbGate compare two databases or chart a result for free?",
            a: "No. Its maker moved the compare tool, the visual query designer and charts to Premium.",
            sources: [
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
            q: "Can a coding agent use my database through DbGate?",
            a: "Yes, through MCP, a common way to connect an AI agent to other apps. In free DbGate, the agent can look at your data but not change it. Letting it make changes needs Team Premium.",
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
        "Your data stays in your database; what changes is connection handling and which compare features are free.",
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
            { status: "verified", text: "Both open" },
            { status: "partial", text: "Structure listed free" },
            "Import the DataGrip project folder (File, then Import); passwords and SSH keys come separately. Matching script and whole-table data compare need Enterprise or Ultimate.",
          ],
        },
        {
          app: "DbGate",
          cells: [
            { status: "unknown", text: "SQL files open; connections unknown" },
            { status: "missing", text: "Compare is Premium" },
            "We haven’t checked whether DbGate can import DataGrip connections. Have your server addresses, user names and passwords handy.",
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
