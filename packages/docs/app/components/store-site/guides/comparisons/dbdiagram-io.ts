import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIo: GuideData = {
  slug: "dbdiagram-io",
  grid: {
    apps: ["dbdiagram.io", "drawDB", "ChartDB"],
    rows: [
      {
        id: "type-to-draw",
        name: "Type to draw",
        values: ["verified", "verified", "partial"],
        note: "dbdiagram.io documents how to write tables in DBML. In drawDB, the diagram updates as you type the same text. In ChartDB you edit DBML in a side panel, preview the changes, then accept them, so the canvas does not redraw with every keystroke.",
        sources: [
          "https://docs.dbdiagram.io/basic-editing-experience",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorSidePanel/DBMLEditor.jsx",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/pages/editor-page/side-panel/dbml-section/table-dbml/table-dbml.tsx",
        ],
        tested: [1],
      },
      {
        id: "relationships",
        name: "Connect tables",
        values: ["verified", "verified", "verified"],
        note: "In dbdiagram.io and drawDB, you can link a column in one table to a column in another table, see the line between them, and set its kind, such as many rows in one table pointing to one row in another. ChartDB links a column to a column in another table and shows the line with its one-to-many kind. You draw the link on the canvas or import it from SQL, DBML or the result of one query in your database.",
        sources: [
          "https://docs.dbdiagram.io/relationships",
          "https://github.com/drawdb-io/drawdb/blob/a72a92dfa6bf6d0a732d05a3d70eeb83fb19b7ef/src/components/EditorCanvas/Relationship.jsx#L212-L283",
          "https://github.com/chartdb/chartdb/blob/v1.21.0/src/pages/editor-page/canvas/canvas.tsx#L801-L856",
        ],
      },
      {
        id: "mouse",
        name: "Build tables with the mouse",
        values: ["partial", "verified", "verified"],
        note: "In dbdiagram.io, you link tables with the mouse and add tables in text. In drawDB, you can click Add table. In ChartDB you can add a table, an area or a note from the canvas menu.",
        sources: [
          "https://docs.dbdiagram.io/relationships",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/pages/editor-page/canvas/canvas-context-menu.tsx",
        ],
      },
      {
        id: "import-sql",
        name: "Start from SQL",
        values: ["verified", "verified", "verified"],
        note: "All three turn SQL that creates tables into a diagram. ChartDB also imports DBML text and the JSON result of one query in your database.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://www.drawdb.app/pricing",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/dialogs/import-database-dialog/import-database-dialog.tsx",
        ],
      },
      {
        id: "import-database",
        name: "Start from a live database",
        values: ["verified", "verified", "verified"],
        note: "dbdiagram.io connects through its VS Code extension. drawDB gives you one query to run yourself, and you paste back the result. ChartDB does the same: run one query in your database and paste back the JSON result.",
        sources: [
          "https://docs.dbdiagram.io/vs-code-extension",
          "https://www.drawdb.app/pricing",
          "https://github.com/chartdb/chartdb",
        ],
      },
      {
        id: "export-sql",
        name: "Export SQL",
        values: ["verified", "verified", "verified"],
        note: "The free plans of dbdiagram.io and drawDB include SQL export. drawDB’s PostgreSQL export code writes foreign keys for links between tables. ChartDB writes SQL for the database you picked without an account. Sending the design to a different kind of database can use AI, which asks for your own API key.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportSQL/postgres.js#L103-L139",
          "https://github.com/chartdb/chartdb",
        ],
      },
      {
        id: "export-image",
        name: "Export pictures and PDF",
        values: ["verified", "verified", "partial"],
        note: "The free plans of dbdiagram.io and drawDB include PNG, SVG and PDF export. ChartDB saves PNG, JPEG and SVG pictures. It has no PDF export.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/ControlPanel.jsx",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/context/export-image-context/export-image-context.tsx",
        ],
      },
      {
        id: "auto-arrange",
        name: "Arrange tables for you",
        values: ["verified", "verified", "verified"],
        note: "In drawDB, we used a layered layout to arrange linked tables. In dbdiagram.io, we tried the Left-right layout on a small diagram with four tables, without signing in. It rearranged them. We didn’t try it on a larger diagram. ChartDB has a reorder button that arranges linked tables for you.",
        sources: [
          "",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/autoArrange.js",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/context/canvas-context/canvas-provider.tsx",
        ],
        tested: [0, 1],
      },
      {
        id: "groups",
        name: "Table groups",
        values: ["partial", "verified", "verified"],
        note: "dbdiagram.io needs Personal Pro for groups. They’re free in drawDB, which calls them subject areas. ChartDB calls them areas. You can add one from the canvas menu, free in the open-source editor.",
        sources: [
          "https://docs.dbdiagram.io/table-groups",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/pages/editor-page/canvas/canvas-context-menu.tsx",
        ],
      },
      {
        id: "notes",
        name: "Sticky notes on the diagram",
        values: ["partial", "verified", "verified"],
        note: "dbdiagram.io needs Personal Pro for sticky notes. They’re free in drawDB. ChartDB has sticky notes on the canvas, free in the open-source editor.",
        sources: [
          "https://docs.dbdiagram.io/sticky-notes",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/pages/editor-page/canvas/canvas-context-menu.tsx",
        ],
      },
      {
        id: "colors",
        name: "Color your tables",
        values: ["partial", "verified", "verified"],
        note: "dbdiagram.io needs Personal Pro for table colors. They’re free in drawDB. ChartDB lets you color each table, free in the open-source editor.",
        sources: [
          "https://docs.dbdiagram.io/table-header-color",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorSidePanel/ColorPicker.jsx",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/lib/domain/db-table.ts",
        ],
        tested: [1],
      },
      {
        id: "sql-views",
        name: "SQL views",
        values: ["missing", "verified", "partial"],
        note: "This is a view saved in the database itself. It’s an open request for dbdiagram.io’s text format. drawDB builds one from joins and columns. ChartDB shows views it imports and lets you add one, but its SQL export for PostgreSQL skips views.",
        sources: [
          "https://github.com/holistics/dbml/issues/336",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/lib/data/sql-export/export-per-type/postgresql.ts",
        ],
      },
      {
        id: "sample-data",
        name: "Example rows in a table",
        values: ["verified", "missing", "missing"],
        note: "dbdiagram.io can show example rows and turn them into SQL. drawDB designs the tables only. ChartDB also designs tables only. Its fields have no place for example rows.",
        sources: [
          "https://docs.dbdiagram.io/data-sample",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/lib/domain/db-field.ts",
        ],
      },
      {
        id: "migrations",
        name: "SQL for what changed",
        values: ["missing", "partial", "partial"],
        note: "drawDB writes the SQL that updates a database from one saved version to the next. It lists saved versions in a paid plan, Solo Pro. It’s an open request for dbdiagram.io’s text format. ChartDB’s hosted Team plan lists database migration. The open-source editor shows a diff when you edit DBML, but we found no migration SQL export in its code.",
        sources: [
          "https://github.com/holistics/dbml/issues/61",
          "https://github.com/drawdb-io/drawdb#readme",
          "https://chartdb.io/pricing",
        ],
      },
      {
        id: "history",
        name: "Version history",
        values: ["partial", "partial", "partial"],
        note: "All three list it in a paid plan: dbdiagram.io’s Personal Pro, drawDB’s Solo Pro and ChartDB’s hosted Team plan.",
        sources: [
          "https://docs.dbdiagram.io/version-history",
          "https://www.drawdb.app/pricing",
          "https://chartdb.io/pricing",
        ],
      },
      {
        id: "live-editing",
        name: "Edit together live",
        values: ["partial", "partial", "partial"],
        note: "All three charge for it. dbdiagram.io includes a few free guests in Personal Pro. drawDB needs a Team Pro seat for each person. ChartDB lists real-time collaboration in its hosted Team plan. The open-source editor keeps diagrams in your browser, so there is no editing together there.",
        sources: [
          "https://docs.dbdiagram.io/collaborations",
          "https://www.drawdb.app/pricing",
          "https://chartdb.io/pricing",
        ],
      },
      {
        id: "export-mermaid",
        name: "Export to Mermaid",
        values: ["missing", "verified", "missing"],
        note: "drawDB’s export code includes Mermaid. dbdiagram.io lists SQL, PDF, PNG and SVG. ChartDB has no Mermaid export: its picture export offers PNG, JPEG and SVG, and its file export offers JSON. A request that asked for Mermaid alongside other formats was closed in May 2025 without Mermaid being added.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/mermaid.js",
          "https://github.com/chartdb/chartdb/issues/375",
        ],
      },
      {
        id: "password",
        name: "Password-protected links",
        values: ["partial", "missing", "missing"],
        note: "dbdiagram.io needs Personal Pro. drawDB’s Team Pro sets who can open each diagram, but its plans don’t list passwords. The open-source ChartDB editor keeps diagrams in your browser, so it has no shared links to protect with a password.",
        sources: [
          "https://docs.dbdiagram.io/password-private",
          "https://www.drawdb.app/pricing",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/context/storage-context/storage-provider.tsx",
        ],
      },
      {
        id: "embed",
        name: "Put a live diagram on a page",
        values: ["verified", "verified", "partial"],
        note: "drawDB sets this up in its Share window, which puts a copy of your diagram online. Its pricing page lists sharing under Solo Pro, though the free editor can do it too. ChartDB offers live embeds on its hosted site, with an iframe you paste into another page. The open-source editor has no embed option in its code.",
        sources: [
          "https://docs.dbdiagram.io/embedding",
          "https://www.drawdb.app/docs/share",
          "https://chartdb.io/features/embed",
        ],
      },
      {
        id: "docs-site",
        name: "Documentation site",
        values: ["verified", "partial", "missing"],
        note: "dbdiagram.io’s partner site, dbdocs, publishes pages from the same text. drawDB exports a Markdown file to host yourself. The open-source ChartDB editor has no documentation site and no Markdown export: its file export offers JSON, beside SQL, DBML and pictures.",
        sources: [
          "https://docs.dbdiagram.io/dbdocs/",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/documentation.js",
          "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/dialogs/export-diagram-dialog/export-diagram-dialog.tsx",
        ],
      },
      {
        id: "vs-code",
        name: "Work in VS Code",
        values: ["verified", "missing", "missing"],
        note: "dbdiagram.io’s extension shows the live diagram beside your file. It’s an open request for drawDB. We found no VS Code extension in ChartDB’s code.",
        sources: [
          "https://docs.dbdiagram.io/vs-code-extension",
          "https://github.com/drawdb-io/drawdb/issues/85",
          "https://github.com/chartdb/chartdb/tree/ee95448d154cfdcf65264c45745f440c0480ef84",
        ],
      },
      {
        id: "command-line",
        name: "Command line tool",
        values: ["verified", "missing", "missing"],
        note: "dbdiagram.io’s tool keeps a diagram in step with a file in your project. It’s an open request for drawDB. ChartDB has no command line tool either. Generating a diagram from the command line is an open request on its issue list.",
        sources: [
          "https://docs.dbdiagram.io/cli",
          "https://github.com/drawdb-io/drawdb/issues/716",
          "https://github.com/chartdb/chartdb/issues/47",
        ],
      },
      {
        id: "ai-chat",
        name: "Design by chatting with AI",
        values: ["partial", "partial", "partial"],
        note: "All three charge for it, in dbdiagram.io’s Personal Pro, drawDB’s Solo Pro and ChartDB’s hosted Team plan, which lists an AI assistant. In the open-source editor, AI helps export SQL to a different database and asks for your own API key.",
        sources: [
          "https://docs.dbdiagram.io/ai-assistant",
          "https://www.drawdb.app/pricing",
          "https://chartdb.io/pricing",
        ],
      },
      {
        id: "coding-agents",
        name: "Works with coding agents",
        values: ["verified", "partial", "missing"],
        note: "An agent can edit your dbdiagram.io file and update the diagram for free. drawDB’s paid connection lets an agent read your diagrams, but not change them. ChartDB has no connection for coding agents in its open-source code.",
        sources: [
          "https://docs.dbdiagram.io/cli",
          "https://www.drawdb.app/",
          "https://github.com/chartdb/chartdb/tree/ee95448d154cfdcf65264c45745f440c0480ef84",
        ],
      },
      {
        id: "self-host",
        name: "Run it on your own server",
        values: ["unknown", "verified", "verified"],
        note: "You can run drawDB on your own server with Docker, without its paid features. We couldn’t verify whether dbdiagram.io offers that option. You can run ChartDB on your own server with Docker too.",
        sources: [
          "",
          "https://www.drawdb.app/pricing",
          "https://github.com/chartdb/chartdb",
        ],
      },
      {
        id: "no-account",
        name: "Export without an account",
        values: ["missing", "verified", "verified"],
        note: "One dbdiagram.io user reports needing to sign in to export. We saved a PNG from drawDB without an account. ChartDB’s makers say you can use all features without an account, and the open-source editor keeps diagrams in your browser.",
        sources: [
          "https://news.ycombinator.com/item?id=43810270",
          "https://www.drawdb.app/pricing",
          "https://github.com/chartdb/chartdb",
        ],
        tested: [1],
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
      "Can ChartDB open my dbdiagram.io diagram?",
      "Sometimes. In our test, 7 of 20 database designs from our own apps didn’t open in ChartDB, although its makers list DBML as an import method. For two of them, it said the text was fine, but Import did nothing. The other 13 opened and kept their tables, fields, types and keys, but 12 of them lost a setting that starts some text fields empty. None of those 13 had links between tables, so we can’t say whether links survive. Keep your original DBML until you’ve checked the copy.",
      "ChartDB’s import choices in its code",
      "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/dialogs/import-database-dialog/import-database-dialog.tsx",
    ],
    [
      "Can drawDB open my dbdiagram.io diagram?",
      "Sometimes. We started with 24 published designs, 19 in SQL and 5 in DBML, and left out 8 that dbdiagram.io couldn’t open. We took the DBML from its editor for the other 16 and tried it in drawDB: it couldn’t open 10. Of the 6 it exported after a column rename, 3 failed to reopen in both editors, 1 came back without its named composite key definitions, and only 2 completed the whole trip. In a separate test, 5 of 20 database designs from our own apps didn’t open in the drawDB edition Get installs, and only 1 came back complete. Keep your original DBML either way. In earlier examples in drawDB’s web editor, table colors and notes on tables and columns came through, but groups and sticky notes didn’t.",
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
      "**Stay if colleagues open your diagrams, or if DBML files live in your project.** Its sharing, VS Code extension and documentation site all work from the same text. Switch to drawDB if you design alone, want SQL without signing up, or like to mix typing with clicking. Switch to ChartDB if you start from SQL files or a live database and want SQL back at the end.",
      "Try drawDB without an account",
      "https://www.drawdb.app/editor",
    ],
  ],
  takeaway:
    "**Switch to drawDB** if you design databases on your own by typing DBML, want SQL without signing up, or like to mix typing with clicking. It redraws as you type. Keep your original DBML until you’ve checked your copy: in our test with published designs, only 2 of 16 diagrams came back complete after a rename in drawDB.\n\n**Switch to ChartDB** if you start from SQL files or a live database and want SQL back at the end. It imports SQL files, DBML and the result of one query in your database, and writes SQL back without an account. Check your copy if you bring DBML: 7 of the 20 database designs we tried didn’t open. You can add tables, areas and notes with the mouse.\n\n**Stay with dbdiagram.io** if you work on diagrams with a few colleagues, keep DBML files in VS Code, or publish documentation from the same text. For a small group, one paid account there can cost less than a drawDB seat for everyone.\n\nNot sure? Bring one real diagram into drawDB or ChartDB. You don’t need an account for either to find out.",
  method:
    "dbdiagram.io sets the standard for its own files, so we didn’t measure its A for compatibility.\n\nWe added tables to a made-up database in drawDB’s web editor without signing in. We also imported a PostgreSQL file and saved a diagram as a PNG. For dbdiagram.io’s features, we used its documentation, pricing page and user reports, and tried its automatic layout ourselves. We couldn’t verify whether dbdiagram.io can run on your own server, so we gave no point for that. Its Features grade is a C either way.\n\nWe used a script to turn 20 database designs from our own apps into SQL. We imported each SQL file into dbdiagram.io and saved the DBML text from its editor, because its Export menu doesn’t offer DBML. We checked whether we could import the DBML into drawDB, rename a column, export the DBML and reopen it in both editors without losing anything else in the database structure. In one design, a key made of three columns came back from drawDB written on each column instead of on one line. dbdiagram.io still showed the same three key columns. We report the count without a letter because these files came from our script.\n\nWe started with 24 published designs, 19 in SQL and 5 in DBML. We took the DBML from the 16 designs dbdiagram.io opened and tried it in drawDB. For the 6 that opened, we renamed one column, exported DBML and tried to reopen each export in both editors. Only 2 of 16 came back complete. We needed 20 published designs for a letter, so we report this count separately from the 20 designs from our own apps. Before loading dbdiagram.io, we blocked Sentry, Crisp and community.dbdiagram.io. Of those three, the page tried to contact only Sentry.\n\ndrawDB’s Features grade went from a B to a C because we now give half a point for features its maker sells in paid plans. The free version didn’t change. We count dbdiagram.io’s paid features the same way.\n\nWhat we say about ChartDB comes from its code, documentation, issue list and pricing page, read on December 24, 2026. For the pictures, we ran its open-source version 1.21.0, opened a made-up airline database and exported it as SQL. We also ran our own copy of that version for the file test. We pasted in the DBML text of the 20 database designs from our own apps, renamed a column, reloaded the page and copied the DBML back out. We compared it with the original and opened it in ChartDB again, but not in dbdiagram.io. Two files stopped at the “Checks” blocks dbdiagram.io writes, three at “<?”, the sign it uses for some links between tables, and two at an index that uses a formula. We haven’t tested its other features ourselves. Its hosted Team plan is where its makers list collaboration, migration, versioning and its AI assistant, so those rows are partial. The free hosted plan allows one database with up to 10 tables. Running your own copy with Docker avoids that limit.",
};
