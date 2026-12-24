import { tableplusTrial } from "../tableplus-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplus: GuideData = {
  slug: "tableplus",
  trial: tableplusTrial,
  grid: {
    apps: ["TablePlus", "DBeaver"],
    rows: [
      {
        id: "completion",
        name: "Suggestions as you type",
        values: ["verified", "verified"],
        note: "Both suggest tables, columns and keywords.",
        sources: [
          "https://tableplus.com/docs/query-editor/autocomplete",
          "https://github.com/dbeaver/dbeaver/wiki/SQL-Assist-and-Auto-Complete",
        ],
      },
      {
        id: "pending-edits",
        name: "Hold edits until you save",
        values: ["verified", "verified"],
        note: "A changed cell waits in both apps until you approve it.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
        ],
        tested: [0, 1],
      },
      {
        id: "sql-preview",
        name: "Read the SQL before it runs",
        values: ["verified", "verified"],
        note: "Both can show you the exact change before it reaches the database.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
        ],
        tested: [1],
      },
      {
        id: "protect-production",
        name: "Protect a live database",
        values: ["verified", "verified"],
        note: "TablePlus can ask for a password before risky queries. DBeaver can make a connection read-only, or ask before each change.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-security-restrictions-for-database-connection",
        ],
      },
      {
        id: "common-databases",
        name: "PostgreSQL, MySQL, SQLite, SQL Server, Oracle and DuckDB",
        values: ["verified", "verified"],
        note: "Both connect to all six, and free TablePlus doesn’t hold any of them back.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "import-csv",
        name: "Import a CSV file",
        values: ["verified", "verified"],
        note: "Both load a CSV into a table.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-import",
        ],
      },
      {
        id: "export-text",
        name: "Export to CSV and JSON",
        values: ["verified", "verified"],
        note: "Both export a table or a query result.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-transfer",
        ],
      },
      {
        id: "diagrams",
        name: "Database diagrams",
        values: ["verified", "verified"],
        note: "Both draw your tables and the links between them.",
        sources: [
          "https://tableplus.com/docs/gui-tools/diagram",
          "https://github.com/dbeaver/dbeaver/wiki/ER-Diagrams",
        ],
        tested: [0, 1],
      },
      {
        id: "diagram-editing",
        name: "Change tables from the diagram",
        values: ["verified", "partial"],
        note: "TablePlus can add tables, columns and links on the diagram. DBeaver keeps that for Enterprise and Ultimate.",
        sources: [
          "https://tableplus.com/docs/gui-tools/diagram",
          "https://github.com/dbeaver/dbeaver/wiki/Edit-mode",
        ],
      },
      {
        id: "query-plans",
        name: "See how a query runs",
        values: ["missing", "partial"],
        note: "A picture of the plan is an open request for TablePlus. Free DBeaver shows a tree with costs, but not for every database. SQL Server and ClickHouse are left out.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/228",
          "https://github.com/dbeaver/dbeaver/wiki/Query-Execution-Plan",
        ],
        tested: [1],
      },
      {
        id: "compare-data",
        name: "Compare the data in two tables",
        values: ["missing", "partial"],
        note: "It’s an open request for TablePlus, and DBeaver keeps it for Enterprise and Ultimate. For free DBeaver, the Compare results mod covers two open results, using only the rows already loaded.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/2213",
          "https://github.com/dbeaver/dbeaver/wiki/Data-compare",
        ],
      },
      {
        id: "compare-structure",
        name: "Compare two database structures",
        values: ["missing", "partial"],
        note: "It’s an open request for TablePlus. DBeaver lists the differences for free. The script that makes two databases match needs Enterprise or Ultimate.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/3930",
          "https://github.com/dbeaver/dbeaver/wiki/Simple-Structure-Compare",
        ],
      },
      {
        id: "result-charts",
        name: "Turn a result into a chart",
        values: ["verified", "partial"],
        note: "TablePlus draws line, bar and pie charts. DBeaver’s charts for query results start with its paid Lite edition.",
        sources: [
          "https://tableplus.com/docs/query-editor/working-with-query-results",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-Charts",
        ],
        tested: [0],
      },
      {
        id: "dashboards",
        name: "Live dashboards",
        values: ["verified", "partial"],
        note: "A TablePlus board can mix charts, tables and form fields. Free DBeaver has a dashboard of live charts only.",
        sources: [
          "https://tableplus.com/docs/gui-tools/metrics-board",
          "https://github.com/dbeaver/dbeaver/wiki/Dashboards",
        ],
      },
      {
        id: "export-excel",
        name: "Export to Excel",
        values: ["verified", "verified"],
        note: "Both save a table or a query result as an Excel file.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-export",
        ],
      },
      {
        id: "copy-tables",
        name: "Copy tables to another database",
        values: ["partial", "verified"],
        note: "TablePlus copies between two PostgreSQL, two MySQL or two MariaDB databases, and replaces tables that already exist. DBeaver can copy between different kinds of database.",
        sources: [
          "https://tableplus.com/docs/gui-tools/sync-database",
          "https://github.com/dbeaver/dbeaver/wiki/Data-migration",
        ],
      },
      {
        id: "ssh",
        name: "Connect through SSH",
        values: ["verified", "verified"],
        note: "Both reach a private database through an SSH tunnel.",
        sources: [
          "https://tableplus.com/docs/gui-tools/manage-connections",
          "https://github.com/dbeaver/dbeaver/wiki/SSH-Configuration",
        ],
      },
      {
        id: "backups",
        name: "Back up a database",
        values: ["verified", "verified"],
        note: "TablePlus brings its own tools for PostgreSQL, MySQL and MariaDB. DBeaver has its own list of supported databases.",
        sources: [
          "https://tableplus.com/docs/gui-tools/backup-and-restore",
          "https://github.com/dbeaver/dbeaver/wiki/Backup-Restore",
        ],
      },
      {
        id: "scheduled-backups",
        name: "Back up on a schedule",
        values: ["verified", "partial"],
        note: "DBeaver keeps its scheduler for Enterprise and Ultimate.",
        sources: [
          "https://tableplus.com/docs/gui-tools/schedule-tasks",
          "https://github.com/dbeaver/dbeaver/wiki/Task-Scheduler",
        ],
      },
      {
        id: "plugins",
        name: "Plug-ins",
        values: ["verified", "verified"],
        note: "TablePlus plug-ins are written in JavaScript. DBeaver’s come from the Eclipse world.",
        sources: [
          "https://tableplus.com/docs/utilities/plugin",
          "https://github.com/dbeaver/dbeaver/wiki/Eclipse-extensions",
        ],
      },
      {
        id: "ai-chat",
        name: "Ask AI about your database",
        values: ["verified", "verified"],
        note: "TablePlus works with many AI providers. Free DBeaver works with OpenAI, GitHub Copilot, or a model on your own computer through Ollama.",
        sources: [
          "https://tableplus.com/docs/llm-plugin",
          "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
        ],
      },
      {
        id: "coding-agents",
        name: "Let a coding agent use your database",
        values: ["partial", "partial"],
        note: "TablePlus can let an agent such as Claude Code work through it, but its guide covers only the Mac app. Free DBeaver does it through DataDam, an online service you sign in to. Doing it on your own computer is a paid feature.",
        sources: [
          "https://tableplus.com/docs/preferences/mcp",
          "https://github.com/dbeaver/dbeaver/wiki/DataDam-MCP",
        ],
      },
      {
        id: "nosql",
        name: "MongoDB and Redis",
        values: ["verified", "partial"],
        note: "DBeaver connects to them in Lite and higher editions.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "less-common-databases",
        name: "Firebird and Teradata",
        values: ["missing", "verified"],
        note: "Firebird is one of the most requested additions to TablePlus, and neither database is on its list. Free DBeaver lists both.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "phone",
        name: "Use it on an iPhone or iPad",
        values: ["verified", "missing"],
        note: "DBeaver runs on Mac, Windows and Linux only.",
        sources: ["https://tableplus.com/", "https://dbeaver.io/download/"],
      },
    ],
  },
  feedback: [
    {
      name: "TablePlus",
      love: "**People love how TablePlus looks and how quick it feels.** Several are glad they could pay once and keep it.",
      miss: "**The free version’s limits annoy some people.** Others asked to work with cells as they would in a spreadsheet, and TablePlus for Mac now lets you select, copy and paste a block of them.",
      quotes: [
        {
          text: "I've been using TablePlus for some years now and really like it. Well designed and fast.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36629497",
        },
        {
          text: "I used to love table plus. My favorite part was that you could hook a query up to a chart.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42324003",
        },
        {
          text: "the free version has annoying limitations (how many tabs you can open at the same time) but it’s more than enough if you’re just getting started.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36919915",
        },
      ],
    },
    {
      name: "DBeaver",
      love: "**People like that one free app opens whatever database they’re given.** Several praise its diagrams, and a couple like how it guards live data.",
      miss: "**DBeaver can feel cluttered.** People complain about popups and too many clicks. One person finds it dated.",
      quotes: [
        {
          text: "On a project with very little documentation, it was extremely pleasing to point it to the staging database and be able to visualize the relationships between various entities.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39665106",
        },
        {
          text: "I sorta stopped making unrecoverable mistakes.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36735789",
        },
        {
          text: "It takes a million clicks to do basic things",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37498810",
        },
        {
          text: "Absolutely cannot stop all the frustrating popups.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44162371",
        },
      ],
    },
  ],
  questions: [
    [
      "Is TablePlus free?",
      "**TablePlus has a free version that never expires, with limits.** You get two tabs, two windows and two advanced filters at a time. A one-time license for one computer costs $99.",
      "What free TablePlus includes",
      "https://tableplus.com/docs/utilities/licensing",
    ],
    [
      "Is TablePlus a subscription?",
      "**No. You pay once, get a year of updates and keep the app.** You only pay again if you want newer versions. Teams can choose a yearly plan.",
      "TablePlus prices",
      "https://tableplus.com/pricing",
    ],
    [
      "What is the best free TablePlus alternative for Mac?",
      "**Try Sequel Ace if you only use MySQL.** For several kinds of database, TablePro has the native feel and Beekeeper Studio has the longer track record. Pick DBeaver if you want the most depth.",
      "What TablePro includes for free",
      "https://tablepro.app/pricing",
    ],
    [
      "What is the best free TablePlus alternative for Windows?",
      "**Choose Beekeeper Studio for simplicity or HeidiSQL for a light native app.** DBeaver goes deepest. TablePro doesn’t have a finished Windows version yet.",
      "Download HeidiSQL",
      "https://www.heidisql.com/download.php",
    ],
    [
      "Can I bring my TablePlus connections to DBeaver?",
      "**DBeaver doesn’t list TablePlus as a direct import.** Set up each connection again or import a CSV of connection details. Your data stays in your database either way. Copy across any saved queries you want to keep.",
      "Apps DBeaver can import from",
      "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    ],
    [
      "Who should stay with TablePlus?",
      "**Stay if you’ve already paid and it suits you.** A one-time desktop license doesn’t run out. Stay, too, if you rely on its live boards. If it’s the iPhone app you’d miss, TablePro has a free one. And if two tabs are enough, the free version costs nothing for as long as you need it.",
      "TablePlus licenses",
      "https://tableplus.com/docs/utilities/licensing",
    ],
  ],
  takeaway:
    "**Switch to DBeaver** if you’ve outgrown TablePlus and need more depth.\n\n**Stay with TablePlus** if you’ve already paid and it suits you. A one-time desktop license doesn’t expire. You only pay again if you want newer versions. Stay, too, if you use the iPhone app or rely on its dashboards.",
  method:
    "DBeaver’s Features and Overall grades both went from a C to a B because we now give half a point for features its maker sells in paid editions. The free version didn’t change.",
};
