import { clipSlide, drawdbEdit, drawdbSchema } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const drawdb: AppGuide = {
  id: "drawdb",
  name: "drawDB",
  path: "/apps/reviews/drawdb/",
  title: "drawDB review: Can it replace dbdiagram.io?",
  description:
    "drawDB suits people who design databases on their own and don’t want an account. Keep dbdiagram.io to edit with colleagues or work inside VS Code.",
  edition: "December 2026 · drawDB in a browser",
  choice: "A free, open-source designer for databases",
  reason:
    "**drawDB lets you design a database and save a picture without signing in.** For a team editing one diagram together, dbdiagram.io’s guest policy can make it cheaper.",
  verdict: {
    intro:
      "In drawDB’s web editor, **you can add a table with the mouse or type it in DBML.** If a colleague needs to edit alongside you, compare the cost of two drawDB seats with the guest editors included in dbdiagram.io’s Personal Pro plan.",
    good: [
      "**You can bring your DBML.** drawDB reads the text you use in dbdiagram.io. Check the result, because 5 of the 20 database designs from our own apps didn’t open in the drawDB edition Get installs. You can also start with the SQL that creates your tables.",
      "**You can tidy up a busy diagram.** A layered layout arranges linked tables for you. Hide the link names before saving a picture if they get in the way.",
      "**You can group tables for free.** Gather related tables into a subject area and give them matching colors. dbdiagram.io lists groups and colored headers under Personal Pro.",
    ],
    bad: [
      "**Live editing costs extra.** drawDB lists it under Team Pro, at $17 a month per person. A colleague who just needs to see the design can use a picture.",
      "**Be careful with private designs.** Opening Share can put a copy online. Send a file directly if you need to control who sees it.",
      "**Free diagrams stay in one browser.** Clearing its data can erase your work. Keep a project file of your own and avoid editing the same diagram in two tabs.",
      "**Check your imports.** The tables in our PostgreSQL file came through, but a view was missing. A SQLite user reported the same problem.",
    ],
  },
  window: {
    src: "/store-preview/apps/drawdb-clip.webp",
    width: 1280,
    height: 800,
    alt: "drawDB’s web editor with our own made-up botanic garden database of eleven linked tables: a list of the tables on the left and the diagram on the drawing",
  },
  slides: [clipSlide(drawdbSchema), clipSlide(drawdbEdit)],
  headline: "How does drawDB feel next to dbdiagram.io?",
  body: "If you already write DBML in dbdiagram.io, you can keep typing in drawDB. **Switch between Structure and Code** to see the same design as a list of tables or as text.",
  result:
    "In a made-up database, we added a table with the mouse. We also typed a crew table and linked it to the flights table.",
  snag: "Check your table groups and sticky notes after an import. They didn’t come through in our DBML example.",
  comparison: "Features",
  tradeoff:
    "**Who needs to edit the diagram with you?** According to dbdiagram.io, one Personal Pro subscriber can invite up to four free editors to a diagram. With annual billing, that costs $8 a month. Two drawDB Team Pro editors cost $28 a month on an annual plan. If you keep your design alongside your code, dbdiagram.io also offers a VS Code extension.",
  compatibility: {
    heading:
      "Can you edit a diagram in drawDB and take it back to dbdiagram.io?",
    body: "**Keep a copy of your original DBML.** In a test with 24 published designs, 19 in SQL and 5 in DBML, we left out 8 that dbdiagram.io couldn’t open and used the DBML from its editor for the other 16. drawDB couldn’t open 10 of those 16. Of the 6 exports it made after a column rename, 3 wouldn’t reopen in drawDB or dbdiagram.io, and 1 came back without its named composite key definitions. Only 2 of the 16 came back complete. In two exports, an index still referred to the column’s old name. Separately, we tried to rename a column in 20 database designs from our own apps, and only 1 came back complete. Five didn’t open in the drawDB edition Get installs, drawDB couldn’t reopen its own copy of 2 more, and 12 lost a setting that starts some text fields empty. Only 4 of the 20 had links between tables and drawDB opened none of those, so this test doesn’t show whether links survive. drawDB’s DBML export code includes notes attached to tables and columns in the DBML file, while leaving out areas and sticky notes, so save a drawDB project file to keep those too.",
    evidence: {
      label: "What drawDB writes to a DBML file",
      href: "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
    },
  },
  takeaway:
    "**Switch to drawDB if you design databases on your own** and prefer to work without an account. Save a project file as you go. **Stay with dbdiagram.io if you edit with colleagues** or use its VS Code extension. Before moving a shared design, check the links and notes in a copy.",
  feedback:
    "We used drawDB’s web editor without signing in. We tried a made-up database, a separate DBML file with notes and a PostgreSQL file with a view. For dbdiagram.io’s features, we used its documentation, pricing page and user reports, and tried its automatic layout ourselves. We couldn’t verify whether dbdiagram.io can run on your own server, so we gave no point for that. Its Features grade is a C either way.",
  method: [
    [
      "dbdiagram.io sets the standard for its own files, so we didn’t measure its A for compatibility.",
    ],
    [
      "We used a script to turn 20 database designs from our own apps into SQL. We imported each SQL file into dbdiagram.io and saved the DBML text from its editor, because its Export menu doesn’t offer DBML. We checked whether we could import the DBML into drawDB, rename a column, export the DBML and reopen it in both editors without losing anything else in the database structure. In one design, a key made of three columns came back written on each column instead of on one line. dbdiagram.io still showed the same three key columns. We report the count without a letter because these files came from our script.",
    ],
    [
      "We started with 24 published designs, 19 in SQL and 5 in DBML. We took the DBML from the 16 designs dbdiagram.io opened and tried it in drawDB. For the 6 that opened, we renamed one column, exported DBML and tried to reopen each export in both editors. Only 2 of 16 came back complete. We needed 20 published designs for a letter, so we report this count separately from the 20 designs from our own apps. Before loading dbdiagram.io, we blocked Sentry, Crisp and community.dbdiagram.io. Of those three, the page tried to contact only Sentry.",
    ],
    [
      "drawDB’s Features grade went from a B to a C because we now give half a point for features its maker sells in paid plans. The free version didn’t change. We count dbdiagram.io’s paid features the same way.",
    ],
  ],
  credits: [
    {
      text: "Opening clip: We made up the botanic garden database.",
    },
  ],
  original: "dbdiagram-io",
  stories: [
    {
      kind: "story",
      id: "type-or-click",
      heading: "Can I type or click to build a table in drawDB?",
      blocks: [
        {
          text: [
            "**Either works.** Click Add table to put a new table on the diagram. If you already write DBML, switch to Code. We typed a crew table with four columns and linked it to the flights table.",
          ],
        },
        {
          images: [
            {
              label: "drawDB web editor, typing our made-up example",
              src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
              alt: "Our own made-up example in drawDB’s web editor: DBML text naming links between tables beside the diagram, with a crew_members table typed at the bottom",
              width: 2880,
              height: 1800,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "sql",
      heading: "What should I check when moving SQL in and out?",
      blocks: [
        {
          text: [
            "**Look for missing views.** A view is a saved query. drawDB imported the two tables from our PostgreSQL file but left out the view. A SQLite user reported the same problem.",
          ],
        },
        {
          text: [
            "**Try exported SQL on an empty database first.** One person reported MySQL errors after starting with a DBML file. Check the column types, default values and indexes before you use the SQL on a live database.",
          ],
        },
      ],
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
      heading: "Can drawDB open your dbdiagram.io diagrams?",
      blocks: [
        {
          text: [
            "**Some of them.** Five of the 20 database designs from our own apps didn’t open in the drawDB edition Get installs. One setting can go missing even in files that open. In a separate example outside those 20, a small made-up file set an empty default on a text column. The drawDB edition Get installs imported the column, but its Default field was empty, and exporting dropped the empty default. In a separate copy of the same file with a non-empty default instead, drawDB kept that value. The picture shows the column’s settings after the empty-default import.",
          ],
        },
        {
          images: [
            {
              label: "drawDB, empty default",
              src: "/store-preview/guides/drawdb-review/empty-default-drawdb.webp",
              alt: "Our small made-up books table in the drawDB edition Get installs, with the settings for the note column open and the Default field empty",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "arrange",
      heading: "How do I make a busy diagram easier to read?",
      blocks: [
        {
          text: [
            "**Start with a layered layout.** In our example, that put related tables in rows. We hid the link names in the View menu and saved a PNG without signing in.",
          ],
        },
        {
          text: [
            "If you only need to show one part of the database, drawDB’s release notes say you can move or hide a whole subject area at once.",
          ],
        },
      ],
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
      heading: "Can I share a drawDB diagram privately?",
      blocks: [
        {
          text: [
            "**Send a file or a picture directly.** drawDB’s code shows that opening Share can put a copy online before you send the link. dbdiagram.io says new diagrams start out private.",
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
      "**You run the query yourself.** According to drawDB’s release notes, you paste the result into the editor. This works with PostgreSQL, MySQL, MariaDB, SQL Server, SQLite and Oracle.",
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
      "**Choose drawDB if you start with SQL or DBML.** Lucidchart also covers flowcharts and org charts. If you move a database diagram from Lucidchart, keep the picture for reference. Lucid’s help page says its SQL export leaves out the links between tables.",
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
          text: "Like when you have a small group of folks that need to iterate on a DB design, it's super simple to change things.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43812690",
        },
        {
          text: "It's a fantastic tool that I use for documenting all my schemas.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41375530",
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
      love: "**Importing tables.** One user’s SQLite tables came through intact.",
      miss: "**Smoother imports.** The same import left out the views.",
      quotes: [
        {
          text: "when I uploaded the schema for one of our SQLite databases, the tables came out perfectly, but the views were ignored.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43628402",
        },
      ],
    },
  ],
};
