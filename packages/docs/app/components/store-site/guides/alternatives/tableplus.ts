import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplusAlternatives: AlternativesGuide = {
  slug: "tableplus",
  credits: [
    {
      text: "TablePlus picture: These bars don’t start at zero, so read the axis before you compare them.",
    },
  ],
  lead: "Open two tables in free **TablePlus** and you’re out of tabs for the query that joins them. **DBeaver Community** and **DbGate Community** both give you room for all three, but what else changes when you switch?",
  overview:
    "**DBeaver Community and DbGate Community both let you keep two tables and a query open at once.** DBeaver also shows PostgreSQL query plans as a tree. **DbGate** includes MongoDB and Redis for free, and previews the SQL for your edits before you save. TablePlus has a tidier window, and you can turn a query result straight into a chart in the Mac app. DBeaver’s import guide doesn’t list TablePlus, so plan to set up your connections again.",
  original: {
    intro:
      "TablePlus is a paid native app for Mac, Windows and Linux, with iPhone and iPad versions and a free edition that has limits.",
    slides: [
      {
        src: "/store-preview/guides/tableplus/query-tableplus.webp",
        alt: "A query ranking airline routes by revenue in TablePlus, with its results below.",
      },
      {
        src: "/store-preview/guides/tableplus/edit-tableplus.webp",
        alt: "A flight status changed to Delayed and highlighted in TablePlus.",
      },
      {
        src: "/store-preview/guides/tableplus/diagram-tableplus.webp",
        alt: "A TablePlus diagram with lines connecting the airline’s tables.",
      },
      {
        src: "/store-preview/guides/tableplus/chart-tableplus.webp",
        alt: "A bar chart of revenue by airline route in TablePlus.",
        caption:
          "These bars don’t start at zero, so read the axis before you compare them.",
      },
    ],
    review: {
      intro:
        "**TablePlus keeps the query and its answer together.** On a Mac, the table list sits to one side, with just a strip of controls between the SQL and the results.",
      good: [
        "**Small fixes don’t need any SQL.** Change a cell in the table and TablePlus highlights it until you commit. Its guide also shows how to check the SQL first.",
        "**You can turn a result into a chart.** In the airline example, the bars show which routes bring in the most revenue. TablePlus also documents how to put charts and tables together on a live dashboard.",
        "**You can check a table from your phone.** TablePlus offers iPhone and iPad apps alongside the desktop app.",
      ],
      bad: [
        "**The free version limits filters too.** TablePlus lists two advanced filters at a time. If you need to narrow the results further, write the conditions in SQL.",
        "**A query plan takes more work to read.** A visual plan is still a request in TablePlus. On PostgreSQL you can run EXPLAIN yourself and read the text it returns.",
        "**Check your database first.** TablePlus doesn’t list Firebird or Teradata among its supported databases. DBeaver Community lists both.",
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
          a: "A one-time desktop license lets you keep the last version covered by your year of updates. One TablePlus user thinks the app updated itself to a version their license didn’t cover. Check the renewal terms separately if you’re on a yearly team plan.",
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
          a: "A single-device license covers one computer at a time. You can unlink it to move to another computer, or buy the two-device Combo license for $129.",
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
          a: "TablePlus documents user management for PostgreSQL, MySQL and MariaDB. You can add users and choose their permissions without writing SQL.",
          sources: [
            [
              "TablePlus on database users",
              "https://tableplus.com/docs/gui-tools/user-management",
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
          src: "/store-preview/guides/tableplus/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
        },
        {
          src: "/store-preview/guides/tableplus/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
        },
        {
          src: "/store-preview/guides/tableplus/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
        },
        {
          src: "/store-preview/guides/tableplus/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
        },
        {
          src: "/store-preview/guides/tableplus/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
        },
      ],
      review: {
        intro:
          "**The familiar parts are still there.** Tables sit on the left and results appear below the query. The extra rows of buttons in DBeaver stand out next to TablePlus.",
        good: [
          "**You can keep related work open.** Leave the tables on either side of a join in their own tabs while you check the result in a third.",
          "**You can trace a PostgreSQL query step by step.** DBeaver shows the plan as a tree, with an estimated cost beside each step. Its guide lists SQL Server plans as a paid feature.",
          "**You still get to review your edits.** As in TablePlus, a changed cell stays highlighted. DBeaver lets you read the SQL before you save.",
        ],
        bad: [
          "**There’s more to navigate.** You may have to open several branches of the tree to reach a table. DBeaver’s guide recommends Simple view for a shorter list.",
          "**You lose the phone app.** DBeaver lists desktop downloads for Mac, Windows and Linux. Keep TablePlus handy if you check a database from an iPhone.",
          "**Charts of query results, MongoDB and Redis cost extra.** DBeaver lists all three in its paid editions, starting with Lite at $113 a year.",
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
            a: "DBeaver’s import guide doesn’t list TablePlus. Set up the connections again, or put the connection details in a CSV file and import that. Your data stays in the database.",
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
            a: "DBeaver’s guide explains how to trim the database tree for each connection. Right-click the database and choose Customize view, then Simple, to shorten the list. You can also hide toolbar buttons.",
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
            a: "DBeaver Community is a desktop app. TablePlus has an app for iPhone and iPad.",
            sources: [
              ["DBeaver’s downloads", "https://dbeaver.io/download/"],
              ["TablePlus for iPhone and iPad", "https://tableplus.com/"],
            ],
          },
        ],
      },
    },
    dbgate: {
      intro:
        "DbGate Community is a free, open source database app for SQL databases, MongoDB and Redis.",
      slides: [
        {
          src: "/store-preview/guides/tableplus/query-dbgate.webp",
          alt: "Airline routes ranked by revenue in DbGate, with the query above the results.",
        },
        {
          src: "/store-preview/guides/tableplus/diagram-dbgate.webp",
          alt: "The airline database as a diagram in DbGate.",
        },
      ],
      review: {
        intro:
          "**DbGate keeps your tables, your query and the results in one window, in a free edition you can use at paid work.** Table editing with a SQL preview, a diagram of your tables and imports and exports are all in it.",
        good: [
          "**MongoDB and Redis are free.** DbGate lists MongoDB, Redis, Firebird and DuckDB among its supported databases with no Premium mark, so MongoDB and Redis are free here where DBeaver holds them back for paid editions.",
          "**You can check a change before it runs.** Held edits sit in a change list, and DbGate previews the SQL script before you save.",
          "**You can arrange the diagram.** Add tables to it, move them around and export the picture. You change the tables themselves in DbGate’s separate table editor.",
        ],
        bad: [
          "**Charts need Premium, and there is no live dashboard.** DbGate’s result charts are a paid Premium feature, and the free edition has no live dashboard screen.",
          "**There is no phone app.** DbGate runs on Mac, Windows and Linux only. A mobile web version is only planned, so keep TablePlus handy if you check a database from an iPhone.",
          "**Comparing databases needs Premium.** DbGate’s compare tool moved to its paid Premium edition, so checking two databases against each other costs extra.",
        ],
        questions: [
          {
            q: "Is DbGate free to use at work?",
            a: "Yes. DbGate Community is GPL-3.0 and free for any purpose, its maker says. Premium adds features such as database compare, charts and the AI assistant.",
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
            q: "Can DbGate turn a result into a chart or a live dashboard for free?",
            a: "No. Charts are part of DbGate Premium, and the free edition has no live dashboard. TablePlus keeps its lead here.",
            sources: [
              [
                "DbGate’s chart component",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/charts/JslChart.svelte",
              ],
              [
                "DbGate’s changelog",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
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
    heading: "Can I bring my TablePlus connections and queries?",
    table: {
      takeaway:
        "Plan to set up your connections again. Your data stays in the database.",
      columns: ["Saved connections", "Saved queries", "What to expect"],
      rows: [
        {
          app: "DBeaver Community",
          cells: [
            { status: "missing", text: "No TablePlus import listed" },
            { status: "unknown", text: "Not checked here" },
            "Set connections up again, or import the details from a CSV.",
          ],
        },
        {
          app: "DbGate Community",
          cells: [
            { status: "unknown", text: "Not checked here" },
            { status: "unknown", text: "Not checked here" },
            "We didn’t check whether DbGate can bring over either one, so allow time to set them up again.",
          ],
        },
      ],
      caption: "DBeaver’s import guide does not list TablePlus.",
    },
    body: "**Your TablePlus charts have no free match here.** DBeaver and DbGate both keep charts of query results for paid editions.",
    evidence: {
      label: "DBeaver on importing connections",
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
