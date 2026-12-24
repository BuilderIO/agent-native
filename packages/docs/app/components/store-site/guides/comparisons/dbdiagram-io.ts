import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIo: GuideData = {
  slug: "dbdiagram-io",
  grid: {
    apps: ["dbdiagram.io", "drawDB"],
    rows: [
      {
        id: "type-to-draw",
        name: "Type to draw",
        values: ["verified", "verified"],
        note: "dbdiagram.io documents how to write tables in DBML. In drawDB, the diagram updates as you type the same text.",
        sources: [
          "https://docs.dbdiagram.io/basic-editing-experience",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorSidePanel/DBMLEditor.jsx",
        ],
        tested: [1],
      },
      {
        id: "mouse",
        name: "Build tables with the mouse",
        values: ["partial", "verified"],
        note: "In dbdiagram.io, you link tables with the mouse and add tables in text. In drawDB, you can click Add table.",
        sources: [
          "https://docs.dbdiagram.io/relationships",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "import-sql",
        name: "Start from SQL",
        values: ["verified", "verified"],
        note: "Both turn SQL that creates tables into a diagram.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "import-database",
        name: "Start from a live database",
        values: ["verified", "verified"],
        note: "dbdiagram.io connects through its VS Code extension. drawDB gives you one query to run yourself, and you paste back the result.",
        sources: [
          "https://docs.dbdiagram.io/vs-code-extension",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "export-sql",
        name: "Export SQL",
        values: ["verified", "verified"],
        note: "Both free plans include SQL export. drawDB’s PostgreSQL export code writes foreign keys for links between tables.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportSQL/postgres.js#L103-L139",
        ],
      },
      {
        id: "export-image",
        name: "Export pictures and PDF",
        values: ["verified", "verified"],
        note: "Both free plans include PNG, SVG and PDF export.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/ControlPanel.jsx",
        ],
      },
      {
        id: "no-account",
        name: "Export without an account",
        values: ["missing", "verified"],
        note: "One dbdiagram.io user reports needing to sign in to export. We saved a PNG from drawDB without an account.",
        sources: [
          "https://news.ycombinator.com/item?id=43810270",
          "https://www.drawdb.app/pricing",
        ],
        tested: [1],
      },
      {
        id: "export-mermaid",
        name: "Export to Mermaid",
        values: ["missing", "verified"],
        note: "drawDB’s export code includes Mermaid. dbdiagram.io lists SQL, PDF, PNG and SVG.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/mermaid.js",
        ],
      },
      {
        id: "auto-arrange",
        name: "Arrange tables for you",
        values: ["verified", "verified"],
        note: "In drawDB, we used a layered layout to arrange linked tables. In dbdiagram.io, we tried the Left-right layout on a small diagram with four tables, without signing in. It rearranged them. We didn’t try it on a larger diagram.",
        sources: [
          "",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/autoArrange.js",
        ],
        tested: [0, 1],
      },
      {
        id: "groups",
        name: "Table groups",
        values: ["partial", "verified"],
        note: "dbdiagram.io needs Personal Pro for groups. They’re free in drawDB, which calls them subject areas.",
        sources: [
          "https://docs.dbdiagram.io/table-groups",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "notes",
        name: "Sticky notes on the diagram",
        values: ["partial", "verified"],
        note: "dbdiagram.io needs Personal Pro for sticky notes. They’re free in drawDB.",
        sources: [
          "https://docs.dbdiagram.io/sticky-notes",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "colors",
        name: "Color your tables",
        values: ["partial", "verified"],
        note: "dbdiagram.io needs Personal Pro for table colors. They’re free in drawDB.",
        sources: [
          "https://docs.dbdiagram.io/table-header-color",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorSidePanel/ColorPicker.jsx",
        ],
        tested: [1],
      },
      {
        id: "sql-views",
        name: "SQL views",
        values: ["missing", "verified"],
        note: "This is a view saved in the database itself. It’s an open request for dbdiagram.io’s text format. drawDB builds one from joins and columns.",
        sources: [
          "https://github.com/holistics/dbml/issues/336",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "sample-data",
        name: "Example rows in a table",
        values: ["verified", "missing"],
        note: "dbdiagram.io can show example rows and turn them into SQL. drawDB designs the tables only.",
        sources: [
          "https://docs.dbdiagram.io/data-sample",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "migrations",
        name: "SQL for what changed",
        values: ["missing", "partial"],
        note: "drawDB writes the SQL that updates a database from one saved version to the next. It lists saved versions in a paid plan, Solo Pro. It’s an open request for dbdiagram.io’s text format.",
        sources: [
          "https://github.com/holistics/dbml/issues/61",
          "https://github.com/drawdb-io/drawdb#readme",
        ],
      },
      {
        id: "live-editing",
        name: "Edit together live",
        values: ["partial", "partial"],
        note: "Both charge for it. dbdiagram.io includes a few free guests in Personal Pro. drawDB needs a Team Pro seat for each person.",
        sources: [
          "https://docs.dbdiagram.io/collaborations",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "history",
        name: "Version history",
        values: ["partial", "partial"],
        note: "Both list it in a paid plan: dbdiagram.io’s Personal Pro and drawDB’s Solo Pro.",
        sources: [
          "https://docs.dbdiagram.io/version-history",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "password",
        name: "Password-protected links",
        values: ["partial", "missing"],
        note: "dbdiagram.io needs Personal Pro. drawDB’s Team Pro sets who can open each diagram, but its plans don’t list passwords.",
        sources: [
          "https://docs.dbdiagram.io/password-private",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "embed",
        name: "Put a live diagram on a page",
        values: ["verified", "verified"],
        note: "drawDB sets this up in its Share window, which puts a copy of your diagram online. Its pricing page lists sharing under Solo Pro, though the free editor can do it too.",
        sources: [
          "https://docs.dbdiagram.io/embedding",
          "https://www.drawdb.app/docs/share",
        ],
      },
      {
        id: "docs-site",
        name: "Documentation site",
        values: ["verified", "partial"],
        note: "dbdiagram.io’s partner site, dbdocs, publishes pages from the same text. drawDB exports a Markdown file to host yourself.",
        sources: [
          "https://docs.dbdiagram.io/dbdocs/",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/documentation.js",
        ],
      },
      {
        id: "vs-code",
        name: "Work in VS Code",
        values: ["verified", "missing"],
        note: "dbdiagram.io’s extension shows the live diagram beside your file. It’s an open request for drawDB.",
        sources: [
          "https://docs.dbdiagram.io/vs-code-extension",
          "https://github.com/drawdb-io/drawdb/issues/85",
        ],
      },
      {
        id: "command-line",
        name: "Command line tool",
        values: ["verified", "missing"],
        note: "dbdiagram.io’s tool keeps a diagram in step with a file in your project. It’s an open request for drawDB.",
        sources: [
          "https://docs.dbdiagram.io/cli",
          "https://github.com/drawdb-io/drawdb/issues/716",
        ],
      },
      {
        id: "self-host",
        name: "Run it on your own server",
        values: ["unknown", "verified"],
        note: "You can run drawDB on your own server with Docker, without its paid features. We couldn’t verify whether dbdiagram.io offers that option.",
        sources: ["", "https://www.drawdb.app/pricing"],
      },
      {
        id: "ai-chat",
        name: "Design by chatting with AI",
        values: ["partial", "partial"],
        note: "Both charge for it, in dbdiagram.io’s Personal Pro and drawDB’s Solo Pro.",
        sources: [
          "https://docs.dbdiagram.io/ai-assistant",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "coding-agents",
        name: "Works with coding agents",
        values: ["verified", "partial"],
        note: "An agent can edit your dbdiagram.io file and update the diagram for free. drawDB’s paid connection lets an agent read your diagrams, but not change them.",
        sources: ["https://docs.dbdiagram.io/cli", "https://www.drawdb.app/"],
      },
    ],
  },
  feedback: [
    {
      name: "dbdiagram.io",
      love: "**One person enjoyed learning DBML with dbdiagram.io**. Another liked how easy it was to keep DBML in version control.",
      miss: "**Export and layout.** One user reported needing to sign in to export. Another said the layout sometimes changed unexpectedly.",
      quotes: [
        {
          text: "I enjoyed learning dbml with dbdiagram.io.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43827863",
        },
        {
          text: "that one is kinda slow and sometimes messes up the organization just because it felt like it.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38528314",
        },
        {
          text: "dbdiagram.io requires login to export.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43810270",
        },
      ],
    },
    {
      name: "drawDB",
      miss: "**Importing can go wrong.** On drawDB’s GitHub page, people report SQL files that wouldn’t open. Keeping one diagram open in two tabs can also erase newer work.",
      quotes: [
        {
          text: "But I have been happy with what it offers so far.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44078255",
        },
      ],
    },
  ],
  questions: [
    [
      "Can drawDB open my dbdiagram.io diagram?",
      "Sometimes. In our test, 4 of 12 files didn’t open in the drawDB edition Get installs, so keep your original DBML. In earlier examples in drawDB’s web editor, table colors and notes on tables and columns came through, but groups and sticky notes didn’t.",
      "How dbdiagram.io’s text works",
      "https://dbml.dbdiagram.io/docs/",
    ],
    [
      "Is it safe to share a private design from free drawDB?",
      "**Send a file directly to the people who need it.** drawDB’s code shows that opening Share can put a copy online before you send the link. dbdiagram.io says new diagrams start out private.",
      "How drawDB shares a diagram",
      "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/Modal/Share.jsx",
    ],
    [
      "Where does free drawDB keep my work?",
      "**In the browser you used.** Clearing that browser’s data can erase it. Save a drawDB project file before you switch computers or clear the browser. Keep each diagram in one tab.",
      "The two-tab bug",
      "https://github.com/drawdb-io/drawdb/issues/1250",
    ],
    [
      "What does it cost to work on diagrams with a team?",
      "**For a small group, dbdiagram.io can cost less.** With annual billing, Personal Pro costs $8 a month and lets you invite up to four free editors to a diagram. drawDB’s Team Pro costs $14 a month per editor on an annual plan.",
      "Who can edit in dbdiagram.io",
      "https://docs.dbdiagram.io/collaborations",
    ],
    [
      "Who should stay with dbdiagram.io?",
      "**Stay if colleagues open your diagrams, or if DBML files live in your project.** Its sharing, VS Code extension and documentation site all work from the same text. Switch to drawDB if you design alone, want SQL without signing up, or like to mix typing with clicking.",
      "Try drawDB without an account",
      "https://www.drawdb.app/editor",
    ],
  ],
  takeaway:
    "**Switch to drawDB** if you design databases on your own, want SQL without signing up, or like to mix typing with clicking. It’s free. Keep your original DBML until you’ve checked your copy: 4 of the 12 files we tried didn’t open in the drawDB edition Get installs.\n\n**Stay with dbdiagram.io** if you work on diagrams with a few colleagues, keep DBML files in VS Code, or publish documentation from the same text. For a small group, one paid account there can cost less than a drawDB seat for everyone.\n\nNot sure? Bring one real diagram into drawDB. You don’t need an account to find out.",
  method:
    "dbdiagram.io sets the standard for its own files, so we didn’t measure its A for compatibility.\n\nWe added tables to a made-up database in drawDB’s web editor without signing in. We also imported a PostgreSQL file and saved a diagram as a PNG. For dbdiagram.io’s features, we used its documentation, pricing page and user reports, and tried its automatic layout ourselves. We couldn’t verify whether dbdiagram.io can run on your own server, so we gave no point for that. Its Features grade is a C either way.\n\nWe used a script to turn the database designs from 12 of our apps into SQL. We imported each SQL file into dbdiagram.io and saved the DBML text from its editor, because its Export menu doesn’t offer DBML. We checked whether we could import the DBML into drawDB, rename a column, export the DBML and reopen it in both editors without losing anything else in the database structure. We report the count without a letter because these files came from our script.\n\ndrawDB’s Features grade went from a B to a C because we now give half a point for features its maker sells in paid plans. The free version didn’t change. We count dbdiagram.io’s paid features the same way.",
};
