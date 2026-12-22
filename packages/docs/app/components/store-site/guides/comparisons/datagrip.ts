import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagrip: GuideData = {
  slug: "datagrip",
  grid: {
    apps: ["DataGrip", "DBeaver"],
    rows: [
      {
        id: "completion",
        name: "Suggestions as you type",
        values: ["verified", "verified"],
        note: "Both suggest tables, columns and keywords.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/auto-completing-code.html",
          "https://github.com/dbeaver/dbeaver/wiki/SQL-Assist-and-Auto-Complete",
        ],
        tested: [0],
      },
      {
        id: "join-completion",
        name: "Finish a join from your table links",
        values: ["verified", "verified"],
        note: "Both can write the matching columns of a join from the links between your tables.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/auto-completing-code.html",
          "https://github.com/dbeaver/dbeaver/releases/tag/26.2.5",
        ],
      },
      {
        id: "safe-rename",
        name: "Rename something everywhere it’s used",
        values: ["verified", "missing"],
        note: "DataGrip updates the places that use the old name and shows you the list first. For DBeaver, even renaming an alias across one script is an open request.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/refactoring-source-code.html",
          "https://github.com/dbeaver/dbeaver/issues/37146",
        ],
      },
      {
        id: "pending-edits",
        name: "Hold edits until you save",
        values: ["verified", "verified"],
        note: "A changed cell waits in both apps, and both can show you the SQL first.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-Editor",
        ],
        tested: [0, 1],
      },
      {
        id: "manual-commit",
        name: "Commit or undo a group of changes",
        values: ["verified", "verified"],
        note: "Both have a manual mode that keeps changes open until you commit them or roll them back.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/submitting-and-reverting-changes.html",
          "https://github.com/dbeaver/dbeaver/wiki/Auto-and-Manual-Commit-Modes",
        ],
      },
      {
        id: "protect-production",
        name: "Protect a live database",
        values: ["verified", "verified"],
        note: "Both can make a connection read-only. DBeaver can also ask before each change.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/data-sources-and-drivers-dialog.html",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-security-restrictions-for-database-connection",
        ],
      },
      {
        id: "diagrams",
        name: "Database diagrams",
        values: ["verified", "verified"],
        note: "Both draw your tables and the links between them, and both can export the picture.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/creating-diagrams.html",
          "https://github.com/dbeaver/dbeaver/wiki/ER-Diagrams",
        ],
        tested: [0, 1],
      },
      {
        id: "query-plans",
        name: "See how a query runs",
        values: ["verified", "partial"],
        note: "Both show a tree with costs, and DataGrip can draw a diagram too. Free DBeaver leaves out plans for some databases, including SQL Server and ClickHouse.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/query-execution-plan.html",
          "https://github.com/dbeaver/dbeaver/wiki/Query-Execution-Plan",
        ],
        tested: [0, 1],
      },
      {
        id: "compare-data",
        name: "Compare the data in two tables",
        values: ["verified", "missing"],
        note: "Comparing whole tables needs DBeaver Enterprise or Ultimate. For free DBeaver, the Compare results mod covers two open results, using only the rows already loaded.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/compare-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-compare",
        ],
      },
      {
        id: "compare-structure",
        name: "Compare two database structures",
        values: ["verified", "partial"],
        note: "Both list the differences. DataGrip also writes the script that makes them match, which DBeaver keeps for Enterprise and Ultimate.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/differences-viewer-for-table-structures.html",
          "https://github.com/dbeaver/dbeaver/wiki/Simple-Structure-Compare",
        ],
      },
      {
        id: "result-charts",
        name: "Turn a result into a chart",
        values: ["verified", "missing"],
        note: "DBeaver’s charts for query results start with its paid Lite edition.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/tables-view-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Managing-Charts",
        ],
      },
      {
        id: "common-databases",
        name: "PostgreSQL, MySQL, SQLite, SQL Server, Oracle and DuckDB",
        values: ["verified", "verified"],
        note: "Both connect to all six. DBeaver does it for free.",
        sources: [
          "https://www.jetbrains.com/datagrip/features/",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "mongodb",
        name: "MongoDB",
        values: ["verified", "missing"],
        note: "DBeaver connects to MongoDB only in its paid editions.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/mongodb.html",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "less-common-databases",
        name: "Firebird and Teradata",
        values: ["partial", "verified"],
        note: "DataGrip connects to both with basic support, and people have asked for more for years. Free DBeaver lists both.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/other-databases.html",
          "https://github.com/dbeaver/dbeaver#readme",
        ],
      },
      {
        id: "import-csv",
        name: "Import a CSV file",
        values: ["verified", "verified"],
        note: "Both load a CSV into a table.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/import-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-import",
        ],
      },
      {
        id: "export-text",
        name: "Export to CSV and JSON",
        values: ["verified", "verified"],
        note: "Both export a table or a query result.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-transfer",
        ],
      },
      {
        id: "export-excel",
        name: "Export to Excel",
        values: ["verified", "partial"],
        note: "Free DBeaver needs its Office extension first. Without it, export a CSV and open that in Excel.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-transfer",
        ],
      },
      {
        id: "copy-tables",
        name: "Copy tables to another database",
        values: ["verified", "verified"],
        note: "Both can copy between two connections.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/import-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Data-migration",
        ],
      },
      {
        id: "ssh",
        name: "Connect through SSH",
        values: ["verified", "verified"],
        note: "Both reach a private database through an SSH tunnel.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/configuring-ssh-and-ssl.html",
          "https://github.com/dbeaver/dbeaver/wiki/SSH-Configuration",
        ],
      },
      {
        id: "backups",
        name: "Back up a database",
        values: ["verified", "verified"],
        note: "DataGrip covers PostgreSQL and MySQL, using their own backup tools. DBeaver has its own list of supported databases.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/export-data.html",
          "https://github.com/dbeaver/dbeaver/wiki/Backup-Restore",
        ],
      },
      {
        id: "ai-chat",
        name: "Ask AI about your database",
        values: ["verified", "verified"],
        note: "DataGrip’s assistant is a plug-in that needs a JetBrains AI plan, your own AI key or a model on your computer. Free DBeaver’s chat works with OpenAI, GitHub Copilot, or a model on your computer through Ollama.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/ai-assistant.html",
          "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
        ],
      },
      {
        id: "coding-agents",
        name: "Let a coding agent use your database",
        values: ["verified", "partial"],
        note: "DataGrip can let an agent such as Claude Code work through it. Free DBeaver does it through DataDam, an online service you sign in to. Doing it on your own computer is a paid feature.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/mcp-server.html",
          "https://github.com/dbeaver/dbeaver/wiki/DataDam-MCP",
        ],
      },
      {
        id: "git",
        name: "Keep your SQL files in Git",
        values: ["verified", "partial"],
        note: "Free DBeaver needs an extension for Git. DataGrip has it built in.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/version-control-integration.html",
          "https://github.com/dbeaver/dbeaver/wiki/Project-team-work",
        ],
      },
      {
        id: "plugins",
        name: "Plug-ins",
        values: ["verified", "verified"],
        note: "Both accept plug-ins. DBeaver’s come from the Eclipse world.",
        sources: [
          "https://www.jetbrains.com/help/datagrip/managing-plugins.html",
          "https://github.com/dbeaver/dbeaver/wiki/Eclipse-extensions",
        ],
      },
      {
        id: "visual-query-builder",
        name: "Build a query by dragging tables",
        values: ["missing", "missing"],
        note: "It’s a long-standing request for DataGrip. DBeaver has one in its paid editions.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-2638",
          "https://github.com/dbeaver/dbeaver/wiki/Visual-Query-Builder",
        ],
      },
      {
        id: "scheduled-tasks",
        name: "Run a job on a schedule",
        values: ["missing", "missing"],
        note: "It’s an open request for DataGrip. DBeaver keeps its scheduler for Enterprise and Ultimate.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-6657",
          "https://github.com/dbeaver/dbeaver/wiki/Task-Scheduler",
        ],
      },
      {
        id: "postgres-debugger",
        name: "Step through PostgreSQL functions",
        values: ["missing", "partial"],
        note: "It’s one of DataGrip’s most wanted additions. Free DBeaver needs an extension, and your server needs one too.",
        sources: [
          "https://youtrack.jetbrains.com/issue/DBE-4377",
          "https://github.com/dbeaver/dbeaver/wiki/PGDebugger",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "DataGrip",
      love: "**DataGrip’s fans talk about its suggestions more than anything else.** A few still rely on it after leaving JetBrains’ other apps.",
      miss: "**They wish DataGrip were lighter.** Slow starts, memory use and the odd crash come up again and again.",
      quotes: [
        {
          text: "DataGrip is the one JetBrains IDE I can’t work without and continue to pay for.",
          source: "Lemmy, 2023",
          href: "https://lemmy.ca/comment/2149775",
        },
        {
          text: "Switched from DBeaver to DataGrip and I couldn't be happier.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47326535",
        },
        {
          text: "But I absolutely hate opening DataGrip it feels like you're trying to start a crank car from the 40's.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50432528",
        },
      ],
    },
    {
      name: "DBeaver",
      love: "**People like that one free app opens whatever database they’re given.** Several praise its diagrams, and a couple like how it guards live data.",
      miss: "**DBeaver can feel cluttered.** People complain about popups, too many clicks and a dated look.",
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
      "Is DataGrip free?",
      "**DataGrip is free for non-commercial use.** Paid work needs a subscription, which starts at $109 a year for one person and gets cheaper in the second and third years. DBeaver Community is free at work too.",
      "DataGrip’s prices",
      "https://www.jetbrains.com/datagrip/buy/",
    ],
    [
      "Which free DataGrip alternative works with MongoDB?",
      "**DbGate does, in its free edition.** DBeaver and Beekeeper Studio keep MongoDB in their paid editions.",
      "DbGate’s supported databases",
      "https://github.com/dbgate/dbgate#readme",
    ],
    [
      "Will I lose my data if I leave DataGrip?",
      "**No. Your data stays in your database, whichever app you open it with.** DBeaver can import your DataGrip connections, but not their passwords, so keep those handy. Your SQL files open in either app, and you can run both side by side while you decide.",
      "How DBeaver imports connections",
      "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    ],
    [
      "Who should stay with DataGrip?",
      "**Stay if you compare databases, chart results and rename things often.** No one free app here does all of that. Stay, too, if you only use it for personal projects, where it’s already free. Switch if you mostly look things up and fix the odd row.",
      "How DataGrip compares two databases",
      "https://www.jetbrains.com/help/datagrip/differences-viewer-for-table-structures.html",
    ],
  ],
  takeaway:
    "**Switch to DBeaver** if you use many kinds of database at work and want one free app.\n\n**Switch to Beekeeper Studio** if you mostly look things up, write queries and fix the odd row.\n\n**Switch to DbGate** if MongoDB or Redis sits next to your SQL databases.\n\n**Switch to pgAdmin** if you look after PostgreSQL servers.\n\n**Switch to HeidiSQL** if MySQL or MariaDB is your world and you value a light app.",
};
