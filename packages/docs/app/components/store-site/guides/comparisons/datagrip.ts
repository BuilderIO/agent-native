import { datagripTrial, dbgateTrial } from "../datagrip-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagrip: GuideData = {
  slug: "datagrip",
  trial: datagripTrial,
  additionalTrials: [dbgateTrial],
  grid: {
    apps: ["DataGrip", "DBeaver", "DbGate"],
    rows: [
      {
        id: "browse-tables",
        name: "Browse and filter table data",
        values: ["verified", "verified", "verified"],
        note: "In DBeaver and DbGate, you can open a table, scroll its rows, and sort and filter them without writing SQL. In DataGrip, the arrows in a column header sort the column (clicking the name only selects it), and a cell’s Filter by menu filters the whole table without typing SQL. The filter icon in the header only searches the rows already loaded. In our example, that meant just 500 rows.",
        sources: [
          "",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
          "https://github.com/dbgate/dbgate/blob/a2b36ee098b586811c89d5dcbe454c44023ee389/packages/web/src/datagrid/DataGridCore.svelte#L2448-L2520",
        ],
        tested: [0],
      },
      {
        id: "completion",
        name: "Suggestions as you type",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both suggest tables, columns and keywords. DbGate’s editor completes table and column names as you type.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/auto-completing-code.html",
          "https://github.com/dbeaver/dbeaver/wiki/SQL-Assist-and-Auto-Complete",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [0],
      },
      {
        id: "pending-edits",
        name: "Hold edits until you save",
        values: ["verified", "verified", "verified"],
        note: "A changed cell waits in DataGrip and DBeaver, and both can show you the SQL first. DbGate holds table edits in a change list until you save them.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "manual-commit",
        name: "Commit or undo a group of changes",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both have a manual mode that keeps changes open until you commit them or roll them back. DbGate’s query editor has Begin, Commit and Rollback transaction commands.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
          "https://github.com/dbeaver/dbeaver/wiki/Auto-and-Manual-Commit-Modes",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/tabs/QueryTab.svelte",
        ],
      },
      {
        id: "protect-production",
        name: "Protect a live database",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both can make a connection read-only. DBeaver can also ask before each change. DbGate can mark a connection read only.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/data-sources-and-drivers-dialog.html",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-security-restrictions-for-database-connection",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/settings/ConnectionDriverFields.svelte",
        ],
      },
      {
        id: "common-databases",
        name: "PostgreSQL, MySQL, SQLite, SQL Server, Oracle and DuckDB",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both connect to all six. DBeaver does it for free. DbGate lists all six, and none of them needs Premium.",
        sources: [
          "https://www.jetbrains.com/datagrip/features/",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "import-csv",
        name: "Import a CSV file",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both load a CSV into a table. DbGate imports CSV files too.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/import-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-import",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "export-text",
        name: "Export to CSV and JSON",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both export a table or a query result. DbGate exports CSV and JSON too.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-transfer",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "safe-rename",
        name: "Rename something everywhere it’s used",
        values: ["verified", "missing", "missing"],
        note: "DataGrip updates the places that use the old name and shows you the list first. DBeaver has no fix for renaming an alias across one saved script; it is still an open request. DbGate can rename a column, but we found no way to update saved queries that use the old name.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/refactoring-source-code.html",
          "https://github.com/dbeaver/dbeaver/issues/37146",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "join-completion",
        name: "Finish a join from your table links",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both can write the matching columns of a join from the links between your tables. DbGate’s Insert SQL Join writes the ON clause from the foreign key between your tables.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/auto-completing-code.html",
          "https://github.com/dbeaver/dbeaver/releases/tag/26.2.5",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/modals/InsertJoinModal.svelte",
        ],
      },
      {
        id: "diagrams",
        name: "Database diagrams",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both draw your tables and the links between them, and both can export the picture. DbGate draws an ER diagram of your tables and their links.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/creating-diagrams.html",
          "https://github.com/dbeaver/dbeaver/wiki/ER-Diagrams",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "query-plans",
        name: "See how a query runs",
        values: ["verified", "partial", "missing"],
        note: "DataGrip and DBeaver both show a tree with costs, and DataGrip can draw a diagram too. Free DBeaver leaves out plans for some databases, including SQL Server and ClickHouse. DbGate has no built-in plan view. Run EXPLAIN yourself and read the result as text, as the picture shows.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/query-execution-plan.html",
          "https://github.com/dbeaver/dbeaver/wiki/Query-Execution-Plan",
          "https://github.com/dbgate/dbgate/issues/1059",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "compare-data",
        name: "Compare the data in two tables",
        values: ["verified", "partial", "missing"],
        note: "Comparing whole tables needs DBeaver Enterprise or Ultimate. For free DBeaver, the Compare results mod covers two open results, using only the rows already loaded. Comparing whole tables needs DbGate Premium.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/compare-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-compare",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "compare-structure",
        name: "Compare two database structures",
        values: ["verified", "partial", "missing"],
        note: "DataGrip and DBeaver both list the differences. DataGrip also writes the script that makes them match, which DBeaver keeps for Enterprise and Ultimate. DbGate’s database compare tool is part of Premium, so free DbGate has no structure compare.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/schema-comparison-and-migration.html",
          "https://github.com/dbeaver/dbeaver/wiki/Simple-Structure-Compare",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "result-charts",
        name: "Turn a result into a chart",
        values: ["verified", "missing", "missing"],
        note: "DBeaver’s charts for query results start with its paid Lite edition. DbGate’s charts are part of its paid Premium edition.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/tables-view-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-Charts",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/charts/JslChart.svelte",
        ],
      },
      {
        id: "export-excel",
        name: "Export to Excel",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both save a table or a query result as an Excel file, and DBeaver does it for free. DbGate exports Excel files too.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-export",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "copy-tables",
        name: "Copy tables to another database",
        values: ["verified", "verified", "partial"],
        note: "DataGrip and DBeaver both can copy between two connections. Copying straight between connections is DbGate’s paid data deployer. Free DbGate copies by exporting from one database and importing to the other.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/import-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-migration",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "ssh",
        name: "Connect through SSH",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both reach a private database through an SSH tunnel. DbGate connects through an SSH tunnel too.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/configuring-ssh-and-ssl.html",
          "https://github.com/dbeaver/dbeaver/wiki/SSH-Configuration",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/settings/ConnectionSshTunnelFields.svelte",
        ],
      },
      {
        id: "backups",
        name: "Back up a database",
        values: ["verified", "verified", "verified"],
        note: "DataGrip covers PostgreSQL and MySQL, using their own backup tools. DBeaver has its own list of supported databases. DbGate has its own backup screen for your databases. Choosing individual tables to back up is part of Premium.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Backup-Restore",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/tabs/BackupDatabaseTab.svelte",
        ],
      },
      {
        id: "git",
        name: "Keep your SQL files in Git",
        values: ["verified", "partial", "missing"],
        note: "Free DBeaver needs an extension for Git. DataGrip has it built in. DbGate has no Git built in. Your saved SQL files are plain files, so you can keep them in a Git folder yourself.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/version-control-integration.html",
          "https://github.com/dbeaver/dbeaver/wiki/Project-team-work",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "visual-query-builder",
        name: "Build a query by dragging tables",
        values: ["missing", "missing", "missing"],
        note: "It’s a long-standing request for DataGrip. DBeaver has one in Lite and higher editions. DbGate’s visual query designer is part of Premium.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-2638",
          "https://github.com/dbeaver/dbeaver/wiki/Visual-Query-Builder",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "plugins",
        name: "Plug-ins",
        values: ["verified", "verified", "verified"],
        note: "DataGrip and DBeaver both accept plug-ins. DBeaver’s come from the Eclipse world. DbGate’s plug-ins add database drivers, file formats and exports.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/managing-plugins.html",
          "https://github.com/dbeaver/dbeaver/wiki/Eclipse-extensions",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "scheduled-tasks",
        name: "Run a job on a schedule",
        values: ["missing", "missing", "partial"],
        note: "DataGrip has no built-in scheduler for a query. DBeaver keeps its scheduler for Enterprise and Ultimate. DbGate schedules your own scripts from its server side, with a cron line at the top of the script.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-6657",
          "https://github.com/dbeaver/dbeaver/wiki/Task-Scheduler",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/api/src/controllers/scheduler.js",
        ],
      },
      {
        id: "ai-chat",
        name: "Ask AI about your database",
        values: ["verified", "verified", "missing"],
        note: "DataGrip’s assistant is a plug-in that needs a JetBrains AI plan, your own AI key or a model on your computer. Free DBeaver’s chat works with OpenAI, GitHub Copilot, or a model on your computer through Ollama. DbGate’s AI assistant is part of Premium.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/ai-assistant.html",
          "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/packages/web/src/ai/QueryAiAssistant.svelte",
        ],
      },
      {
        id: "coding-agents",
        name: "Let a coding agent use your database",
        values: ["verified", "partial", "partial"],
        note: "DataGrip can let an agent such as Claude Code work through it. Free DBeaver does it through DataDam, an online service you sign in to. Doing it on your own computer is a paid feature. Free DbGate’s MCP server is read only. Changing data through an agent needs the advanced Team Premium server.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/mcp-server.html",
          "https://github.com/dbeaver/dbeaver/wiki/DataDam-MCP",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/CHANGELOG.md",
        ],
      },
      {
        id: "mongodb",
        name: "MongoDB",
        values: ["verified", "missing", "verified"],
        note: "DBeaver connects to MongoDB in Lite and higher editions. DbGate includes MongoDB in its free edition.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/mongodb.html",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "less-common-databases",
        name: "Firebird and Teradata",
        values: ["partial", "verified", "partial"],
        note: "DataGrip connects to both with basic support. Free DBeaver lists both. DbGate lists Firebird, but not Teradata.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/other-databases.html",
          "https://github.com/dbeaver/dbeaver#readme",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
      {
        id: "postgres-debugger",
        name: "Step through PostgreSQL functions",
        values: ["missing", "partial", "missing"],
        note: "DataGrip has no PostgreSQL debugger. Free DBeaver needs an extension, and your server needs one too. We found no PostgreSQL debugger in DbGate.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-4377",
          "https://github.com/dbeaver/dbeaver/wiki/PGDebugger",
          "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**DbGate includes MongoDB for free.** DBeaver gives you a visual query plan. Keep DataGrip for renaming a column across saved queries.",
  feedback: [
    {
      name: "DataGrip",
      love: "**A welcome switch.** One person moved from DBeaver to DataGrip and “couldn’t be happier”.",
      miss: "**A quicker start.** One person hates opening DataGrip, and compares it to starting a hand-cranked car.",
      quotes: [
        {
          emphasis: "I couldn't be happier",
          text: "Switched from DBeaver to DataGrip and I couldn't be happier.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47326535",
        },
        {
          emphasis: "absolutely hate opening DataGrip",
          text: "But I absolutely hate opening DataGrip it feels like you're trying to start a crank car from the 40's.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50432528",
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
      "Is DataGrip free?",
      "**DataGrip is free for non-commercial use.** Paid work needs a subscription, which starts at $109 a year for one person and gets cheaper in the second and third years. DBeaver Community is free at work too.",
      "DataGrip’s prices",
      "https://www.jetbrains.com/datagrip/buy/",
    ],
    [
      "Which free DataGrip alternative works with MongoDB?",
      "**DbGate, one of the two free alternatives here.** DbGate includes MongoDB in its free edition. DBeaver keeps MongoDB in its paid editions.",
      "DbGate’s supported databases",
      "https://github.com/dbgate/dbgate/blob/v7.4.0/README.md",
    ],
    [
      "Will I lose my data if I leave DataGrip?",
      "**Your data stays in the database.** DBeaver can import your connections. You’ll need to enter passwords and set up SSH tunnels again. Both DBeaver and DbGate open your SQL files, so you can try them alongside DataGrip.",
      "How DBeaver imports connections",
      "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    ],
    [
      "Who should stay with DataGrip?",
      "**Stay if you compare databases, chart results and rename things often.** No one free app here does all of that. Switch if you mostly look things up and fix the odd row.",
      "How DataGrip compares two databases",
      "https://www.jetbrains.com/help/datagrip/schema-comparison-and-migration.html",
    ],
  ],
  takeaway:
    "Switch to DBeaver if you use many kinds of database at work and want one free app. DbGate scores a little higher overall, but DBeaver does more of what DataGrip does.\n\nDbGate Community is also free for work and includes MongoDB.\n\nStay with DataGrip if you write complex SQL for most of the day. **Its completion, safe renaming and comparisons are the parts the free apps don’t match together.**\n\nDataGrip shows which queries a rename affects and writes a script to bring two schemas into line. You need a subscription for paid work, but personal projects are free.",
  method:
    "Features that require a separate paid edition earn no points. DBeaver Community gets half credit for comparing data because the Compare results mod checks only the rows loaded in two open results.",
};
