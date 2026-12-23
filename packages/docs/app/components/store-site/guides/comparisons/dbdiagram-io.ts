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
        note: "Both draw the diagram from DBML text as you type.",
        sources: [
          "https://docs.dbdiagram.io/basic-editing-experience",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorSidePanel/DBMLEditor.jsx",
        ],
        tested: [0, 1],
      },
      {
        id: "mouse",
        name: "Build tables with the mouse",
        values: ["partial", "verified"],
        note: "In dbdiagram.io you can drag to link two tables, but you add tables and columns in text. drawDB does all of it with buttons and menus.",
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
        note: "Both export SQL for free. dbdiagram.io needs you to sign in.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://www.drawdb.app/pricing",
        ],
        tested: [1],
      },
      {
        id: "export-image",
        name: "Export pictures and PDF",
        values: ["verified", "verified"],
        note: "Both save PNG, SVG and PDF for free. dbdiagram.io needs you to sign in.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/ControlPanel.jsx",
        ],
      },
      {
        id: "no-account",
        name: "Export without an account",
        values: ["missing", "verified"],
        note: "dbdiagram.io asks you to sign in before any export. drawDB doesn’t.",
        sources: [
          "https://news.ycombinator.com/item?id=43810270",
          "https://www.drawdb.app/pricing",
        ],
        tested: [0, 1],
      },
      {
        id: "export-mermaid",
        name: "Export to Mermaid",
        values: ["missing", "verified"],
        note: "Mermaid text can go straight into a README. dbdiagram.io exports SQL, PDF, PNG and SVG.",
        sources: [
          "https://dbdiagram.io/pricing",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/mermaid.js",
        ],
      },
      {
        id: "auto-arrange",
        name: "Arrange tables for you",
        values: ["verified", "verified"],
        note: "dbdiagram.io offers four layouts and drawDB five. Both can arrange tables by group.",
        sources: [
          "https://community.dbdiagram.io/t/improvements-to-auto-arrange-feature/2551",
          "https://github.com/drawdb-io/drawdb/blob/main/src/utils/autoArrange.js",
        ],
        tested: [0, 1],
      },
      {
        id: "groups",
        name: "Table groups",
        values: ["verified", "verified"],
        note: "dbdiagram.io needs Personal Pro for groups. They’re free in drawDB, which calls them subject areas.",
        sources: [
          "https://docs.dbdiagram.io/table-groups",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "notes",
        name: "Sticky notes on the diagram",
        values: ["verified", "verified"],
        note: "dbdiagram.io needs Personal Pro for sticky notes. They’re free in drawDB.",
        sources: [
          "https://docs.dbdiagram.io/sticky-notes",
          "https://www.drawdb.app/",
        ],
      },
      {
        id: "colors",
        name: "Color your tables",
        values: ["verified", "verified"],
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
        values: ["missing", "verified"],
        note: "drawDB writes the SQL that updates a database from one saved version to the next. It lists saved versions in a paid plan, Solo Pro. It’s an open request for dbdiagram.io’s text format.",
        sources: [
          "https://github.com/holistics/dbml/issues/61",
          "https://github.com/drawdb-io/drawdb#readme",
        ],
      },
      {
        id: "live-editing",
        name: "Edit together live",
        values: ["verified", "verified"],
        note: "Both charge for it. dbdiagram.io includes a few free guests in Personal Pro. drawDB needs a Team Pro seat for each person.",
        sources: [
          "https://docs.dbdiagram.io/collaborations",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "history",
        name: "Version history",
        values: ["verified", "verified"],
        note: "Both list it in a paid plan: dbdiagram.io’s Personal Pro and drawDB’s Solo Pro.",
        sources: [
          "https://docs.dbdiagram.io/version-history",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "password",
        name: "Password-protected links",
        values: ["verified", "missing"],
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
        values: ["missing", "verified"],
        note: "People have asked for a self-hosted dbdiagram.io. drawDB runs with Docker, without its paid features.",
        sources: [
          "https://community.dbdiagram.io/t/feature-request-self-hosted-version/1506",
          "https://www.drawdb.app/pricing",
        ],
      },
      {
        id: "ai-chat",
        name: "Design by chatting with AI",
        values: ["verified", "verified"],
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
      love: "**People find dbdiagram.io’s text easy to pick up**, and like keeping it with their code.",
      miss: "**The complaints vary.** They include having to sign in to export, trouble bringing in SQL, and tables that move after you’ve arranged them.",
      quotes: [
        {
          text: "I enjoyed learning dbml with dbdiagram.io.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43827863",
        },
        {
          text: "I use dbdiagram.io as a focused way to design DB schemas.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/chiroptical.dev/post/3lsrghq5cis2q",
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
      love: "**One person chose drawDB after finding ten-table limits on free plans elsewhere.**",
      miss: "**Importing can go wrong.** On drawDB’s GitHub page, people report SQL files that wouldn’t open, and one hit an error exporting to MySQL after bringing in DBML. Keeping one diagram open in two tabs can also erase newer work.",
      quotes: [
        {
          text: "But I have been happy with what it offers so far.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44078255",
        },
        {
          text: "this Project does it astoundingly well",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/tomellm.bsky.social/post/3lnvj3wjbxk2l",
        },
      ],
    },
  ],
  questions: [
    [
      "Can drawDB open my dbdiagram.io diagram?",
      "**Yes. Save the text from dbdiagram.io as a file, then import the DBML into drawDB.** Use Auto arrange if the tables land in an awkward spot. You’ll need to add table groups and sticky notes again, and replace each many-to-many link with a table in between.",
      "How dbdiagram.io’s text works",
      "https://dbml.dbdiagram.io/docs/",
    ],
    [
      "Is it safe to share a private design from free drawDB?",
      "**Send a file instead.** Free drawDB puts a copy online as soon as you open its Share window, and you may not be able to take it down. dbdiagram.io keeps new diagrams private until you publish a link.",
      "Private diagrams in dbdiagram.io",
      "https://docs.dbdiagram.io/password-private",
    ],
    [
      "Where does free drawDB keep my work?",
      "**In the browser you used.** Clearing that browser’s data can erase it. Export a DBML file before you switch computers or clean up, and keep each diagram in one tab.",
      "The two-tab bug",
      "https://github.com/drawdb-io/drawdb/issues/1250",
    ],
    [
      "What does it cost to work on diagrams with a team?",
      "**For a small group, dbdiagram.io can cost less.** One person on Personal Pro, at $14 a month, can edit with up to four people who don’t pay. drawDB charges $17 a month for each person. Both cost less if you pay yearly.",
      "Who can edit in dbdiagram.io",
      "https://docs.dbdiagram.io/collaborations",
    ],
    [
      "Who should stay with dbdiagram.io?",
      "**Stay if colleagues open your diagrams, or if DBML files live in your project.** Its sharing, VS Code extension and documentation site all work from the same text. drawDB can sync with GitHub too, on Solo Pro. Switch to drawDB if you design alone, want SQL without signing up, or like to mix typing with clicking.",
      "Try drawDB without an account",
      "https://www.drawdb.app/editor",
    ],
  ],
  takeaway:
    "**Switch to drawDB** if you design databases on your own, want SQL without signing up, or like to mix typing with clicking. It’s free, and your DBML comes with you.\n\n**Stay with dbdiagram.io** if you work on diagrams with a few colleagues, keep DBML files in VS Code, or publish documentation from the same text. For a small group, one paid account there can cost less than a drawDB seat for everyone.\n\nNot sure? Bring one real diagram into drawDB. You don’t need an account to find out.",
  method:
    "We opened the same airline database in both apps, in windows of the same size. It’s the Airlines demo by Postgres Professional, simplified to nine tables. Quotes link to the original posts. Prices come from each maker’s own page.",
  recordedTimings: "graded",
};
