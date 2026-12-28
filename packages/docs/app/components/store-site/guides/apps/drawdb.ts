import {
  clipSlide,
  drawdbEdit,
  drawdbEmptyDefault,
  drawdbSchema,
  drawdbExport,
  drawdbSql,
  drawdbTypeOrClick,
  drawdbShare,
} from "../clips";
import { dbdiagramPerformance } from "../dbdiagram-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const drawdb: AppGuide = {
  id: "drawdb",
  name: "drawDB",
  path: "/apps/reviews/drawdb/",
  quickTake:
    "Sketch in **drawDB** without an account. Download a project copy before switching browsers.",
  title: "drawDB review: Can it replace dbdiagram.io?",
  description:
    "drawDB is a free, open-source database designer you can use in the browser without an account. Free diagrams stay in one browser, and live editing with colleagues costs extra.",
  edition: "December 2026 · drawDB in a browser",
  choice:
    "A free, open-source dbdiagram.io alternative for designing databases",
  reason:
    "**drawDB lets you design a database and save a picture without signing in.** For a team editing one diagram together, dbdiagram.io’s guest policy can make it cheaper.",
  verdict: {
    intro:
      "A schema can look fine in **drawDB** and still lose details when you export it back to DBML.",
    good: [
      "**Start with text or a diagram.** Import DBML from dbdiagram.io or the SQL that creates your tables, then check the result against the original.",
      "**You can tidy up a busy diagram.** A layered layout arranges linked tables for you. Hide the link names before saving a picture if they get in the way.",
      "**You can group tables for free.** Gather related tables into a subject area and give them matching colors. dbdiagram.io lists groups and colored headers under Personal Pro.",
    ],
    bad: [
      "**Live editing costs extra.** drawDB lists it under Team Pro, at $17 a month per person, billed monthly. A colleague who just needs to see the design can use a picture.",
      "**Be careful with private designs.** Opening Share can put a copy online. Send a file directly if you need to control who sees it.",
      "**Free diagrams stay in one browser.** Clearing its data can erase your work. Keep a project file of your own and avoid editing the same diagram in two tabs.",
      "**Imports can lose tables and views.** Many DBML files didn’t open, and a PostgreSQL file’s tables came through without the view.",
      "**Large imports can freeze the page.** The public app stopped responding after the diagram appeared, then recovered; we didn’t check for this pause in the version you install here.",
    ],
  },
  window: {
    src: "/store-preview/apps/drawdb-clip.webp",
    width: 1280,
    height: 800,
    alt: "drawDB’s web editor with our own made-up botanic garden database of eleven linked tables: a list of the tables on the left and the diagram on the drawing",
  },
  slides: [clipSlide(drawdbEdit), clipSlide(drawdbExport)],
  headline: "How does drawDB feel next to dbdiagram.io?",
  body: "**You can switch between typing and drawing without starting over.** If you write DBML in dbdiagram.io, you can use the same language in drawDB.",
  result:
    "A new table can be added with the mouse or typed as DBML, then linked to the tables it relates to.",
  snag: "**Table groups and sticky notes can be lost on import.** They didn’t come through from drawDB’s DBML export.",
  comparison: "Features",
  tradeoff:
    "**Two editors pay less with dbdiagram.io.** For $8 a month billed annually, one Personal Pro subscriber can invite up to four free editors to a diagram.\n\nTwo drawDB Team Pro editors cost $28 a month on an annual plan. If you keep your design alongside your code, dbdiagram.io also offers a VS Code extension.",
  performance: dbdiagramPerformance.summary,
  compatibility: {
    heading: "Can I take my design back to dbdiagram.io?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Only published designs that made it back intact after a column rename count toward the grade. Keep your original DBML beside any copy you move.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Published DBML design, round trip",
          cells: [
            { status: "partial", text: "2 of 16 complete" },
            "Ten designs didn’t open. Of the six we edited, **three exports wouldn’t reopen** in drawDB or dbdiagram.io. One lost its named composite key definitions and two kept the old column name in an index. Some exports had several problems.",
          ],
        },
        {
          app: "Published DBML design, opening only",
          cells: [
            { status: "partial", text: "7 of 10 opened with every table" },
            "In a separate opening test, drawDB dropped one table from a 56-table design and refused two other files.",
          ],
        },
        {
          app: "Own-app design after a column rename",
          cells: [
            { status: "partial", text: "1 of 20 complete" },
            "Most designs failed to open in the version you install here, wouldn’t reopen after saving, or lost empty-text defaults (5 didn’t open, 2 wouldn’t reopen, and 12 lost empty-text defaults).",
          ],
        },
        {
          app: "Notes, areas and sticky notes in a DBML export",
          cells: [
            {
              status: "partial",
              text: "Export code keeps table and column notes",
            },
            "drawDB’s DBML export code includes notes attached to tables and columns, while leaving out areas and sticky notes. **Save a drawDB project file** to keep those too.",
          ],
        },
      ],
    },
    body: "**Links between tables went unchecked in drawDB.** None of the linked designs from our own apps opened, so whether drawDB preserves them is unknown.",
    evidence: {
      label: "What drawDB writes to a DBML file",
      href: "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
    },
  },
  takeaway:
    "**Switch to drawDB if you design databases on your own** and prefer to work without an account. Many dbdiagram.io files didn’t open in it, so try yours first. Save a project file as you go.\n\n**Stay with dbdiagram.io if you edit with colleagues** or use its VS Code extension. One Personal Pro subscription includes guest editors, while two people editing together in drawDB need two Team Pro seats.\n\nBefore moving a shared design, check the links and notes in a copy.",
  feedback:
    "We used drawDB’s web editor without signing in. We tried a made-up database, a separate DBML file with notes and a PostgreSQL file with a view.",
  method: [
    [
      "Of 20 designs from our apps, five failed to open in the version you install here, including all four designs with links.",
    ],
    [
      "In all six checks of public drawDB 1.9.0, the app paused for about 22 seconds after importing the large diagram and recovered without crashing. We don’t know why, and we didn’t repeat this check in the modified version you install here.",
    ],
    [
      "For dbdiagram.io’s features, we used its documentation, pricing page and user reports, and tried its automatic layout ourselves.",
    ],
    [
      "We couldn’t verify whether dbdiagram.io can run on your own server, so we gave no point for that. Its Features grade is a C either way.",
    ],
    [
      "dbdiagram.io is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We used a script to turn 20 database designs from our own apps into SQL. We imported each SQL file into dbdiagram.io and saved the DBML text from its editor, because its Export menu doesn’t offer DBML. We checked whether we could import the DBML into drawDB, rename a column, export the DBML and reopen it in both editors without losing anything else in the database structure. In one design, a key made of three columns came back written on each column instead of on one line. dbdiagram.io still showed the same three key columns. We report the count without a letter because these files came from our script.",
    ],
    [
      "We started with 24 published designs, 19 in SQL and 5 in DBML. We took the DBML from the 16 designs dbdiagram.io opened and tried it in drawDB. For the 6 that opened, we renamed one column, exported DBML and tried to reopen each export in both editors. Only 2 of 16 came back complete. Only the published designs count toward the grade. Before loading dbdiagram.io, we blocked Sentry, Crisp and community.dbdiagram.io. Of those three, the page tried to contact only Sentry.",
    ],
    [
      "Opening-only test, December 26, 2026: we opened the same 10 published DBML designs in drawDB and ChartDB on Linux and counted a design only when every table in the file appeared in the diagram. drawDB opened 7 and ChartDB opened 4. One published file held no tables, so we set it aside and froze a replacement schema with 4 tables before either editor was tested on it. This test opens files; it does not rename a column or export a copy back, so the round-trip counts above stay as they are.",
    ],
    [
      "Paid features earn half a point only when you can unlock them in the same app. Features that require switching to another version earn no points.",
    ],
  ],
  original: "dbdiagram-io",
  stories: [
    {
      kind: "story",
      id: "type-or-click",
      heading: "Can I build a diagram by typing the table definitions?",
      blocks: [
        {
          text: [
            "**Type a table once in DBML and it appears in the diagram.** Links between tables update as you type.",
          ],
        },
        {
          images: [
            {
              label: "drawDB web editor, DBML and diagram",
              src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
              alt: "Our own made-up example in drawDB’s web editor: DBML text naming links between tables beside the diagram, with a crew_members table typed at the bottom",
              width: 2880,
              height: 1800,
            },
          ],
        },
      ],
      clip: drawdbTypeOrClick,
    },
    {
      kind: "story",
      id: "sql",
      heading: "Will drawDB preserve my database structure?",
      blocks: [
        {
          text: [
            "**SQL imports can drop views with no warning.** Our PostgreSQL file brought in the tables but lost a view, a saved query that uses them. A SQLite user reported the same problem.",
          ],
        },
        {
          text: [
            "One person reported MySQL errors after starting with a DBML file. Trying the SQL on an empty database first surfaces them without touching live data.",
          ],
        },
      ],
      clip: drawdbSql,
      credit: [
        {
          text: "The SQLite report",
          href: "https://news.ycombinator.com/item?id=43628402",
        },
        " and ",
        {
          text: "the MySQL report",
          href: "https://github.com/drawdb-io/drawdb/issues/1051",
        },
      ],
    },
    {
      kind: "story",
      id: "empty-default",
      heading: "Can I trust imported column defaults?",
      blocks: [
        {
          text: [
            "**drawDB can drop an empty-string default on import.** In our sample books table, the Default field for the note column came back blank. A default containing text survived.",
          ],
        },
        {
          text: [
            "A blank field looks harmless, but the distinction matters. An empty string gives new rows a value for that column even when you omit it.",
          ],
        },
        {
          images: [
            {
              label: "drawDB, empty default",
              src: "/store-preview/guides/drawdb-review/empty-default-drawdb.webp",
              alt: "Our small made-up books table in the drawDB version you install here, with the settings for the note column open and the Default field empty",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
      clip: drawdbEmptyDefault,
    },
    {
      kind: "story",
      id: "arrange",
      heading: "Can I simplify a busy diagram for a presentation?",
      blocks: [
        {
          text: [
            "**Move tables apart without redrawing the links.** In this twelve-table diagram, you can make room around one table while keeping its connections in view.",
          ],
        },
        {
          text: [
            "If too many lines still cross, try a layered layout or hide the link names. You can also hide a whole subject area and export a simpler PNG for a presentation without signing in.",
          ],
        },
      ],
      clip: drawdbSchema,
      credit: [
        {
          text: "drawDB’s release notes",
          href: "https://github.com/drawdb-io/drawdb/releases/tag/v1.9.0",
        },
      ],
    },
    {
      kind: "story",
      id: "share",
      clip: drawdbShare,
      heading: "Can I share a drawDB diagram privately?",
      blocks: [
        {
          text: [
            "**A file sent directly is the safer choice for a private diagram.** Choose File → Export as → DBML to send the table definitions. drawDB’s code shows that opening Share can put a copy online before you send the link. dbdiagram.io says new diagrams start out private.",
          ],
        },
      ],
      credit: [
        {
          text: "How drawDB shares a diagram",
          href: "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/Modal/Share.jsx",
        },
        " and ",
        {
          text: "how dbdiagram.io’s private mode works",
          href: "https://docs.dbdiagram.io/password-private",
        },
      ],
    },
  ],
  studies: {},
  notes: {
    "type-to-draw":
      "dbdiagram.io documents how to write tables in DBML. In drawDB, the diagram updates as you type the same text.",
    relationships:
      "Both let you link two columns and show how the tables relate, for example when one customer has many orders.",
    mouse:
      "You can draw links with the mouse in both editors. To add a table, click in drawDB or type the definition in dbdiagram.io.",
    "import-sql":
      "Both editors turn SQL statements that create tables into a diagram.",
    "import-database":
      "dbdiagram.io connects through its VS Code extension. drawDB gives you one query to run yourself, and you paste back the result.",
    "export-sql":
      "The free plans of dbdiagram.io and drawDB include SQL export. drawDB’s PostgreSQL export code writes foreign keys for links between tables.",
    "export-image":
      "The free plans of dbdiagram.io and drawDB include PNG, SVG and PDF export.",
    "auto-arrange":
      "drawDB can arrange linked tables in layers. In dbdiagram.io, the Left-right layout rearranged a four-table diagram without signing in. We didn’t check larger diagrams.",
    groups:
      "dbdiagram.io needs Personal Pro for groups. They’re free in drawDB, which calls them subject areas.",
    notes:
      "dbdiagram.io needs Personal Pro for sticky notes. They’re free in drawDB.",
    colors:
      "dbdiagram.io needs Personal Pro for table colors. They’re free in drawDB.",
    "sql-views":
      "This is a view saved in the database itself. It’s an open request for dbdiagram.io’s text format. drawDB builds one from joins and columns.",
    "sample-data":
      "dbdiagram.io can show example rows and turn them into SQL. drawDB designs the tables only.",
    migrations:
      "drawDB writes the SQL that updates a database from one saved version to the next. It lists saved versions in a paid plan, Solo Pro. dbdiagram.io’s text format has no migration SQL.",
    history:
      "Version history requires Solo Pro in drawDB or Personal Pro in dbdiagram.io.",
    "live-editing":
      "Each editor needs a Team Pro seat in drawDB. In dbdiagram.io, one Personal Pro subscriber can invite up to four guest editors to a diagram.",
    "export-mermaid":
      "drawDB’s export code includes Mermaid. dbdiagram.io lists SQL, PDF, PNG and SVG.",
    password:
      "dbdiagram.io needs Personal Pro. drawDB’s Team Pro sets who can open each diagram, but its plans don’t list passwords.",
    embed:
      "drawDB sets this up in its Share window, which puts a copy of your diagram online. Its pricing page lists sharing under Solo Pro, though the free editor can do it too.",
    "docs-site":
      "dbdiagram.io’s partner site, dbdocs, publishes pages from the same text. drawDB exports a Markdown file to host yourself.",
    "vs-code":
      "dbdiagram.io’s extension shows the live diagram beside your file. drawDB has no VS Code extension.",
    "command-line":
      "dbdiagram.io’s tool keeps a diagram in step with a file in your project. It’s an open request for drawDB.",
    "ai-chat":
      "Designing a database by chat requires Solo Pro in drawDB or Personal Pro in dbdiagram.io.",
    "coding-agents":
      "An agent can edit your dbdiagram.io file and update the diagram for free. drawDB’s paid connection lets an agent read your diagrams, but not change them.",
    "self-host":
      "You can run drawDB on your own server with Docker, without its paid features. We couldn’t confirm whether you can host dbdiagram.io yourself because the public code we found covers only the DBML tools.",
    "no-account":
      "One dbdiagram.io user reports needing to sign in to export. drawDB saved a PNG with no account.",
  },
  questions: [
    [
      "Is drawDB free?",
      "**You can keep unlimited local diagrams for free without an account.** drawDB lists online storage and version history in Solo Pro at $14 a month. Team Pro adds live editing at $17 per person per month. With annual billing, the monthly prices are $12 and $14 respectively.",
      "drawDB’s prices",
      "https://www.drawdb.app/pricing",
    ],
    [
      "Can I lose my work in drawDB?",
      "**Yes, if the only copy is in your browser.** Save a project file before you clear browser data or change computers. A bug report describes one tab overwriting changes made in another, so stick to one tab per diagram.",
      "The two-tab report",
      "https://github.com/drawdb-io/drawdb/issues/1250",
    ],
    [
      "Can drawDB connect to my database?",
      "**Run the query yourself and paste the result into drawDB.** This works with PostgreSQL, MySQL, MariaDB, SQL Server, SQLite and Oracle.",
      "How the import works",
      "https://github.com/drawdb-io/drawdb/releases/tag/v1.9.0",
    ],
    [
      "Can my company use drawDB?",
      "**Yes.** drawDB publishes its code under the AGPL. Its pricing page says you can run a copy on your own server, though paid features require drawDB’s site.",
      "drawDB’s license",
      "https://github.com/drawdb-io/drawdb/blob/main/LICENSE",
    ],
    [
      "Can drawDB draw flowcharts?",
      "**No, only databases.** Try Excalidraw or Mermaid Live Editor for those.",
      "Mermaid Live Editor",
      "https://mermaid.live/",
    ],
    [
      "Is drawDB better than Lucidchart for databases?",
      "**Choose drawDB if you start with SQL or DBML.** Lucidchart also covers flowcharts and org charts. If you move a database diagram from Lucidchart, keep the picture for reference. Lucid’s help page says its SQL export leaves out the links between tables, and our free account gave no SQL file drawDB could use.",
      "What Lucidchart’s database export covers",
      "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
    ],
  ],
  reports: [
    {
      name: "dbdiagram.io",
      love: "**Text that’s easy to pick up.** One person liked agreeing on a design with others and changing it as they talked.",
      miss: "**Export without signing in.** One user points out that dbdiagram.io requires a login to export.",
      quotes: [
        {
          emphasis: "super simple to change things",
          text: "Like when you have a small group of folks that need to iterate on a DB design, it's super simple to change things.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43812690",
        },
        {
          emphasis: "a fantastic tool",
          text: "It's a fantastic tool that I use for documenting all my schemas.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41375530",
        },
        {
          emphasis: "requires login to export",
          text: "dbdiagram.io requires login to export.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43810270",
        },
      ],
    },
    {
      name: "drawDB",
      love: "**Importing tables.** One user’s SQLite tables came through intact.",
      miss: "**Smoother imports.** The same import left out the views.",
      quotes: [
        {
          emphasis: "the views were ignored",
          text: "when I uploaded the schema for one of our SQLite databases, the tables came out perfectly, but the views were ignored.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43628402",
        },
        {
          emphasis: "cluttered and hard to navigate",
          text: "When there are a large number of tables in the diagram, the table list on the left sidebar becomes cluttered and hard to navigate.",
          source: "GitHub, 2025",
          href: "https://github.com/drawdb-io/drawdb/issues/574",
        },
      ],
    },
  ],
};
