import { clipSlide, dbeaverFerries } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplusAlternatives: AlternativesGuide = {
  slug: "tableplus",
  credits: [{ text: "TablePlus picture: the bars don’t start at zero." }],
  lead: "**A free database client may cover everyday queries.** Editing a schema visually or comparing entire tables can change which edition you need.",
  quickTake:
    "Use **TablePlus** for iPhone, live dashboards and diagram editing.\n**DBeaver** handles SQL for free. Charts and advanced comparisons cost extra.\n**DbGate** includes MongoDB and also charges for charts and advanced comparisons.",
  overview:
    "DBeaver shows PostgreSQL query plans as a tree, and DbGate includes MongoDB and Redis for free. TablePlus keeps a tidier window and can turn a query result straight into a chart on Mac.",
  original: {
    intro:
      "TablePlus suits **quick edits and live charts on a Mac**. The free edition limits you to two tabs, two windows and two advanced filters.",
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
        caption: "The bars don’t start at zero.",
      },
    ],
    review: {
      intro:
        "**TablePlus is the tidiest option for quick edits and live charts**, though the free edition stops at two tabs, two windows and two advanced filters.",
      good: [
        "**Small fixes don’t need any SQL.** Change a cell in the table and TablePlus highlights it until you commit, and TablePlus says you can check the SQL first.",
        "**You can turn a result into a chart.** On a Mac, TablePlus graphs a query result right in the app, and TablePlus says you can combine charts and tables on a live dashboard.",
        "**You can check a table from your phone.** TablePlus offers iPhone and iPad apps alongside its native desktop app for Mac, Windows and Linux.",
      ],
      bad: [
        "**The free version limits filters too.** TablePlus lists two advanced filters at a time. If you need to narrow the results further, write the conditions in SQL.",
        "**A query plan takes more work to read.** A visual plan is still a request in TablePlus. On PostgreSQL you can run EXPLAIN yourself and read the text it returns.",
        "**TablePlus doesn’t list Firebird or Teradata.** DBeaver Community lists both.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "Beats typing SQL for simple stuff",
          text: "I absolutely love them for the fast editing as well as quick and dirty filters. Beats typing SQL for simple stuff.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31254574",
        },
        {
          kind: "good",
          emphasis: "a real-time dashboard in about an hour",
          text: "I had a real-time dashboard in about an hour once I figured out all the job info I wanted to capture.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42324003",
        },
        {
          kind: "good",
          emphasis: "a nice iOS app",
          text: "…even has a nice iOS app for on the run queries.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37498138",
        },
        {
          kind: "bad",
          emphasis: "which is a little sneaky",
          text: "Seems it auto updated itself out of a supported version which is a little sneaky.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50804746",
        },
        {
          kind: "bad",
          emphasis: "is not ideal",
          text: "I've been using TablePlus for a while but writing queries in there, without keyboard shortcuts etc that I'm used to, is not ideal.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44073190",
        },
      ],
      link: ["Visit TablePlus", "https://tableplus.com/"],
      questions: [
        {
          q: "How does TablePlus’s one-time license hold up?",
          a: "**You keep the app, not newer updates.** A one-time desktop license lets you keep the last version covered by your year of updates, though one TablePlus user thinks the app updated itself past what their license covered.",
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
          q: "Can you share a TablePlus license across two computers?",
          a: "**Not with the standard license.** A single-device license covers one computer at a time: you can unlink it to move to another machine, or buy the two-device Combo license for $129.",
          sources: [
            [
              "TablePlus on licenses",
              "https://tableplus.com/docs/utilities/licensing",
            ],
            ["TablePlus’s prices", "https://tableplus.com/pricing"],
          ],
        },
        {
          q: "Can TablePlus handle database users without SQL?",
          a: "**For PostgreSQL, MySQL and MariaDB, yes.** TablePlus documents user management for all three, letting you add users and choose their permissions without writing SQL.",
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
        "DBeaver Community is a free, open source choice for **keeping related queries and tables open together**. If the table list feels crowded, DBeaver recommends Simple view.",
      slides: [
        clipSlide(dbeaverFerries),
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
          "**DBeaver Community lifts TablePlus’s two-tab limit** and adds visual PostgreSQL query plans for free at work, at the cost of a busier window and no phone app.",
        good: [
          "**You can keep related work open.** Leave the tables on either side of a join in their own tabs while you check the result in a third.",
          "**You can trace a PostgreSQL query step by step.** DBeaver shows the plan as a tree with an estimated cost beside each step, though SQL Server plans require a paid edition.",
          "**You still get to review your edits.** As in TablePlus, a changed cell stays highlighted, and DBeaver lets you read the SQL before you save.",
        ],
        bad: [
          "**There’s more to navigate.** You may have to open several branches of the tree to reach a table, though DBeaver recommends Simple view for a shorter list.",
          "**You lose the phone app.** DBeaver lists desktop downloads for Mac, Windows and Linux. Keep TablePlus handy if you check a database from an iPhone.",
          "**Charts of query results, MongoDB and Redis cost extra.** DBeaver lists all three in its paid editions, starting with Lite at $113 a year.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "every feature you can think of",
            text: "It has every feature you can think of, and pretty well organized to.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37248932",
          },
          {
            kind: "good",
            emphasis: "install it on all of my computers",
            text: "I install it on all of my computers.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=39662047",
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
            q: "How much work is moving from TablePlus to DBeaver?",
            a: "**Your data stays in the database.** The work is setting up connections again and copying any saved queries you need.",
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
            q: "Can you make DBeaver less cluttered?",
            a: "**Yes, though it won’t be as spare as TablePlus.** DBeaver recommends Simple view to shorten the database tree, and you can hide toolbar buttons separately.",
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
            q: "Does DBeaver work on a phone or tablet?",
            a: "**No.** DBeaver Community is desktop-only; TablePlus offers the iPhone and iPad apps.",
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
        "DbGate Community is a free, open source choice if you **work with both SQL and MongoDB**. You can check the SQL behind your edits before you save.",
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
          "**DbGate Community is the pick if you need MongoDB or Redis for free at work**, though result charts and database comparisons cost extra and there is no live dashboard.",
        good: [
          "**MongoDB and Redis are free.** DbGate includes MongoDB, Redis, Firebird and DuckDB in its free edition, where DBeaver holds MongoDB and Redis for paid tiers.",
          "**You can check a change before it runs.** Held edits sit in a change list, and DbGate previews the SQL script before you save.",
          "**You can arrange the diagram.** Add tables to it, move them around and export the picture. You change the tables themselves in DbGate’s separate table editor.",
        ],
        bad: [
          "**Charts need Premium, and there is no live dashboard.** DbGate’s result charts are a paid Premium feature, and the free edition has no live dashboard screen.",
          "**There is no phone app.** DbGate runs on Mac, Windows and Linux only. A mobile web version is only planned, so keep TablePlus handy if you check a database from an iPhone.",
          "**Comparing databases costs extra.** DbGate reserves its comparison tool for Premium.",
        ],
        questions: [
          {
            q: "What does free DbGate leave out?",
            a: "**Charts, live dashboards and database comparisons.** DbGate Community is GPL-3.0 and free for any purpose, while result charts, database compare and the AI assistant need Premium and there is no live dashboard.",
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
            q: "Which databases does free DbGate cover?",
            a: "**Most major SQL databases, plus MongoDB and Redis.** Its maker lists PostgreSQL, MySQL, MariaDB, CockroachDB, SQL Server, Oracle, SQLite, DuckDB, Firebird, ClickHouse, Cassandra, MongoDB and Redis. Amazon Redshift and a few others need Premium.",
            sources: [
              [
                "DbGate’s supported databases",
                "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
              ],
            ],
          },
          {
            q: "Can a coding agent use your database through DbGate?",
            a: "**Yes, read-only in the free edition.** Through MCP, a common way to connect an AI agent to other apps, the agent can look at your data in free DbGate but not change it. Letting it make changes needs Team Premium.",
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
        "**Plan to set up your connections again.** Your data stays in the database.",
      columns: ["Saved connections", "Saved queries", "What to expect"],
      rows: [
        {
          app: "DBeaver Community",
          cells: [
            { status: "missing", text: "No TablePlus import listed" },
            {
              status: "missing",
              text: "No TablePlus query import listed",
              source:
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
            },
            "Set connections up again, or import the details from a CSV.",
          ],
        },
        {
          app: "DbGate Community",
          cells: [
            {
              status: "missing",
              text: "No TablePlus import listed",
              source: "https://github.com/dbgate/dbgate",
            },
            {
              status: "missing",
              text: "No TablePlus import listed",
              source: "https://github.com/dbgate/dbgate",
            },
            "DbGate lists no TablePlus import, so **allow time to set up both again**.",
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
