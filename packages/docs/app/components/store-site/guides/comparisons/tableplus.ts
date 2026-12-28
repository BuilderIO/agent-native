import { tableplusTrial, tableplusDbgateTrial } from "../tableplus-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplus: GuideData = {
  slug: "tableplus",
  trial: tableplusTrial,
  additionalTrials: [tableplusDbgateTrial],
  grid: {
    apps: ["TablePlus", "DBeaver", "DbGate"],
    rows: [
      {
        id: "browse-tables",
        name: "Browse and filter table data",
        values: ["verified", "verified", "verified"],
        note: "In TablePlus, DBeaver and DbGate, you can open a table, move through its rows, and sort and filter them without writing SQL. Free TablePlus allows two advanced filters at a time.",
        sources: [
          "https://tableplus.com/docs/gui-tools/working-with-table/row",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
          "https://github.com/dbgate/dbgate/blob/a2b36ee098b586811c89d5dcbe454c44023ee389/packages/web/src/datagrid/DataGridCore.svelte#L2448-L2520",
        ],
      },
      {
        id: "completion",
        name: "Suggestions as you type",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both suggest tables, columns and keywords. DbGate’s editor completes table and column names as you type.",
        sources: [
          "https://tableplus.com/docs/query-editor/autocomplete",
          "https://github.com/dbeaver/dbeaver/wiki/SQL-Assist-and-Auto-Complete",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "pending-edits",
        name: "Hold edits until you save",
        values: ["verified", "verified", "verified"],
        note: "A changed cell waits in TablePlus and DBeaver until you approve it. DbGate holds table edits in a change list until you save them.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "sql-preview",
        name: "Read the SQL before it runs",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both can show you the exact change before it reaches the database. DbGate previews the SQL change script for your edits before you save.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [1],
      },
      {
        id: "protect-production",
        name: "Protect a live database",
        values: ["verified", "verified", "verified"],
        note: "TablePlus can ask for a password before risky queries. DBeaver can make a connection read-only, or ask before each change. DbGate can mark a connection read only.",
        sources: [
          "https://tableplus.com/docs/gui-tools/code-review-and-safemode",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-security-restrictions-for-database-connection",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/settings/ConnectionDriverFields.svelte",
        ],
      },
      {
        id: "common-databases",
        name: "PostgreSQL, MySQL, SQLite, SQL Server, Oracle and DuckDB",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both connect to all six, and free TablePlus doesn’t hold any of them back. DbGate lists all six, and none of them needs Premium.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "import-csv",
        name: "Import a CSV file",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both load a CSV into a table. DbGate imports CSV files too.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-import",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "export-text",
        name: "Export to CSV and JSON",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both export a table or a query result. DbGate exports CSV and JSON too.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-transfer",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "diagrams",
        name: "Database diagrams",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both draw your tables and the links between them. DbGate draws an ER diagram of your tables and their links.",
        sources: [
          "https://tableplus.com/docs/gui-tools/diagram",
          "https://github.com/dbeaver/dbeaver/wiki/ER-Diagrams",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "diagram-editing",
        name: "Change tables from the diagram",
        values: ["verified", "missing", "missing"],
        note: "TablePlus can add tables, columns and links on the diagram. DBeaver keeps that for Enterprise and Ultimate. DbGate’s diagram arranges tables and links for looking, but changing tables from a model is part of Premium’s compare tool. In free DbGate you change a table’s structure in its separate table editor.",
        sources: [
          "https://tableplus.com/docs/gui-tools/diagram",
          "https://github.com/dbeaver/dbeaver/wiki/Edit-mode",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/commands/stdCommands.ts",
        ],
      },
      {
        id: "query-plans",
        name: "See how a query runs",
        values: ["missing", "partial", "missing"],
        note: "A picture of the plan is an open request for TablePlus. Free DBeaver shows a tree with costs, but not for every database. SQL Server and ClickHouse are left out. DbGate has no built-in plan view either. You can run EXPLAIN yourself and read the result as text. A built-in display is still an open request in DbGate.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/228",
          "https://github.com/dbeaver/dbeaver/wiki/Query-Execution-Plan",
          "https://github.com/dbgate/dbgate/issues/1059",
        ],
        tested: [1],
      },
      {
        id: "compare-data",
        name: "Compare the data in two tables",
        values: ["missing", "partial", "missing"],
        note: "It’s an open request for TablePlus, and DBeaver keeps it for Enterprise and Ultimate. For free DBeaver, the Compare results mod covers two open results, using only the rows already loaded. Comparing whole tables needs DbGate Premium.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/2213",
          "https://github.com/dbeaver/dbeaver/wiki/Data-compare",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "compare-structure",
        name: "Compare two database structures",
        values: ["missing", "partial", "missing"],
        note: "It’s an open request for TablePlus. DBeaver lists the differences for free. The script that makes two databases match needs Enterprise or Ultimate. DbGate’s database compare tool is part of Premium, so free DbGate has no structure compare.",
        sources: [
          "https://github.com/TablePlus/TablePlus/issues/3930",
          "https://github.com/dbeaver/dbeaver/wiki/Simple-Structure-Compare",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "result-charts",
        name: "Turn a result into a chart",
        values: ["verified", "missing", "missing"],
        note: "TablePlus draws line, bar and pie charts. DBeaver’s charts for query results start with its paid Lite edition. DbGate’s charts are part of its paid Premium edition.",
        sources: [
          "https://tableplus.com/docs/query-editor/working-with-query-results",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-Charts",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/charts/JslChart.svelte",
        ],
        tested: [0],
      },
      {
        id: "dashboards",
        name: "Live dashboards",
        values: ["verified", "partial", "missing"],
        note: "A TablePlus board can mix charts, tables and form fields. Free DBeaver has a dashboard of live charts only. DbGate has no live dashboard. Its charts are part of Premium, and the free app has no dashboard screen.",
        sources: [
          "https://tableplus.com/docs/gui-tools/metrics-board",
          "https://github.com/dbeaver/dbeaver/wiki/Dashboards",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/tabs/index.js",
        ],
      },
      {
        id: "export-excel",
        name: "Export to Excel",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both save a table or a query result as an Excel file. DbGate exports Excel files too.",
        sources: [
          "https://tableplus.com/docs/gui-tools/import-and-export",
          "https://github.com/dbeaver/dbeaver/wiki/Data-export",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "copy-tables",
        name: "Copy tables to another database",
        values: ["partial", "verified", "partial"],
        note: "TablePlus copies between two PostgreSQL, two MySQL or two MariaDB databases, and replaces tables that already exist. DBeaver can copy between different kinds of database. Copying straight between connections is DbGate’s paid data deployer. Free DbGate copies by exporting from one database and importing to the other.",
        sources: [
          "https://tableplus.com/docs/gui-tools/sync-database",
          "https://github.com/dbeaver/dbeaver/wiki/Data-migration",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "ssh",
        name: "Connect through SSH",
        values: ["verified", "verified", "verified"],
        note: "TablePlus and DBeaver both reach a private database through an SSH tunnel. DbGate connects through an SSH tunnel too.",
        sources: [
          "https://tableplus.com/docs/gui-tools/manage-connections",
          "https://github.com/dbeaver/dbeaver/wiki/SSH-Configuration",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/settings/ConnectionSshTunnelFields.svelte",
        ],
      },
      {
        id: "backups",
        name: "Back up a database",
        values: ["verified", "verified", "verified"],
        note: "TablePlus brings its own tools for PostgreSQL, MySQL and MariaDB. DBeaver has its own list of supported databases. DbGate has its own backup screen for your databases. Choosing individual tables to back up is part of Premium.",
        sources: [
          "https://tableplus.com/docs/gui-tools/backup-and-restore",
          "https://github.com/dbeaver/dbeaver/wiki/Backup-Restore",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/tabs/BackupDatabaseTab.svelte",
        ],
      },
      {
        id: "scheduled-backups",
        name: "Back up on a schedule",
        values: ["verified", "missing", "partial"],
        note: "DBeaver keeps its scheduler for Enterprise and Ultimate. DbGate has no built-in scheduled backup. Its scheduler runs your own scripts with a cron line at the top of the script.",
        sources: [
          "https://tableplus.com/docs/gui-tools/schedule-tasks",
          "https://github.com/dbeaver/dbeaver/wiki/Task-Scheduler",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/api/src/controllers/scheduler.js",
        ],
      },
      {
        id: "plugins",
        name: "Plug-ins",
        values: ["verified", "verified", "verified"],
        note: "TablePlus plug-ins are written in JavaScript. DBeaver’s come from the Eclipse world. DbGate’s plug-ins add database drivers, file formats and exports.",
        sources: [
          "https://tableplus.com/docs/utilities/plugin",
          "https://github.com/dbeaver/dbeaver/wiki/Eclipse-extensions",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "ai-chat",
        name: "Ask AI about your database",
        values: ["verified", "verified", "missing"],
        note: "TablePlus works with many AI providers. Free DBeaver works with OpenAI, GitHub Copilot, or a model on your own computer through Ollama. DbGate’s AI assistant is part of Premium.",
        sources: [
          "https://tableplus.com/docs/llm-plugin",
          "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/ai/QueryAiAssistant.svelte",
        ],
      },
      {
        id: "coding-agents",
        name: "Let a coding agent use your database",
        values: ["partial", "partial", "partial"],
        note: "TablePlus can let an agent such as Claude Code work through it, but its guide covers only the Mac app. Free DBeaver does it through DataDam, an online service you sign in to. Doing it on your own computer is a paid feature. Free DbGate’s MCP server is read only. Changing data through an agent needs the advanced Team Premium server.",
        sources: [
          "https://tableplus.com/docs/preferences/mcp",
          "https://github.com/dbeaver/dbeaver/wiki/DataDam-MCP",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "nosql",
        name: "MongoDB and Redis",
        values: ["verified", "missing", "verified"],
        note: "DBeaver connects to them in Lite and higher editions. DbGate includes both MongoDB and Redis in its free edition.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "less-common-databases",
        name: "Firebird and Teradata",
        values: ["missing", "verified", "partial"],
        note: "Firebird is one of the most requested additions to TablePlus, and neither database is on its list. Free DBeaver lists both. DbGate lists Firebird, but not Teradata.",
        sources: [
          "https://tableplus.com/",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "phone",
        name: "Use it on an iPhone or iPad",
        values: ["verified", "missing", "missing"],
        note: "DBeaver runs on Mac, Windows and Linux only. DbGate runs on Mac, Windows and Linux. A mobile web version is only planned.",
        sources: [
          "https://tableplus.com/",
          "https://dbeaver.io/download/",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**Keep TablePlus for live dashboards.** Both free alternatives let you preview edits, but their charts cost extra.",
  feedback: [
    {
      name: "TablePlus",
      love: "**People love how TablePlus looks and how quick it feels.** Several are glad they could pay once and keep it.",
      miss: "**The free version’s limits annoy some people.** Others asked to work with cells as they would in a spreadsheet, and TablePlus for Mac now lets you select, copy and paste a block of them.",
      quotes: [
        {
          emphasis: "Well designed and fast",
          text: "I've been using TablePlus for some years now and really like it. Well designed and fast.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36629497",
        },
        {
          emphasis: "I used to love table plus",
          text: "I used to love table plus. My favorite part was that you could hook a query up to a chart.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42324003",
        },
        {
          emphasis: "the free version has annoying limitations",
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
          emphasis: "it was extremely pleasing",
          text: "On a project with very little documentation, it was extremely pleasing to point it to the staging database and be able to visualize the relationships between various entities.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39665106",
        },
        {
          emphasis: "sorta stopped making unrecoverable mistakes",
          text: "I sorta stopped making unrecoverable mistakes.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36735789",
        },
        {
          emphasis: "a million clicks to do basic things",
          text: "It takes a million clicks to do basic things",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37498810",
        },
        {
          emphasis: "cannot stop all the frustrating popups",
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
      "**Choose DbGate or DBeaver, the two free alternatives here.** Both run on Windows. DbGate includes MongoDB and Redis for free. TablePro doesn’t have a finished Windows version yet.",
      "DbGate’s supported databases",
      "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
    ],
    [
      "Can I bring my TablePlus connections to DBeaver?",
      "**DBeaver’s import guide doesn’t list TablePlus.** You can import connection details from a CSV file.",
      "Apps DBeaver can import from",
      "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    ],
    [
      "Who should stay with TablePlus?",
      "**Stay if you’ve already paid and it suits you**, or if you rely on its live dashboards. A one-time desktop license doesn’t run out, and two tabs stay free indefinitely.\n\nIf it’s the iPhone app you’d miss, TablePro also has a free one.",
      "TablePlus licenses",
      "https://tableplus.com/docs/utilities/licensing",
    ],
  ],
  takeaway:
    "**Switch to DBeaver if you’ve outgrown free TablePlus’s two tabs** and want the most depth, including visual PostgreSQL query plans.\n\n**Switch to DbGate if you want MongoDB, Redis and a free diagram in one app**, and don’t need the iPhone app or live dashboards.\n\n**Stay with TablePlus if you’ve already paid and it suits you**, or if you use its iPhone app or rely on its live dashboards.",
  method:
    "Features that require a separate paid edition earn no points. DBeaver Community gets half credit for comparing data because the Compare results mod checks only the rows loaded in two open results. Untested feature, pricing, license and supported-database details come from each app’s documentation, pricing pages and public source code (including DbGate 7.4.0).",
};
