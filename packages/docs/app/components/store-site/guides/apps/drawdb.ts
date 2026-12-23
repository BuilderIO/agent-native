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
    "**drawDB lets you design a database and export SQL without signing in.** For a team editing one diagram together, dbdiagram.io’s guest policy can make it cheaper.",
  verdict: {
    intro:
      "In drawDB’s web editor, you can start a table by typing and finish it with the mouse. **You can take the SQL straight to an empty database without signing up.** If a colleague needs to edit alongside you, compare the cost of two seats with the guest editors included in dbdiagram.io’s Personal Pro plan.",
    good: [
      "**You can bring your DBML.** drawDB reads the text you use in dbdiagram.io. You can also start with the SQL that creates your tables.",
      "**It checks your work.** drawDB flagged a table without a primary key. Its SQL created the tables, keys and links in our airline example in an empty PostgreSQL database.",
      "**You can group tables for free.** Gather related tables into a subject area and give them matching colors. dbdiagram.io lists groups and colored headers under Personal Pro.",
      "**You can find your way around a big design.** We opened one with more than 150 tables. That’s far too many to read at once, but there’s a search box and a list of every table.",
    ],
    bad: [
      "**Live editing costs extra.** drawDB lists it under Team Pro, at $17 a month per person. A colleague who just needs to see the design can use a picture.",
      "**Don’t open Share on a private design.** Opening that window can be enough to put a copy online, and the button that removes it may not work. Send a saved file or a picture instead.",
      "**Free diagrams stay in one browser.** Clearing its data can erase your work. Keep a project file of your own and avoid editing the same diagram in two tabs.",
      "**Check the SQL in both directions.** drawDB skipped views, which are saved queries, when we imported PostgreSQL. One person also reported errors in MySQL exported from a DBML design.",
    ],
  },
  window: {
    src: "/store-preview/guides/drawdb-review/diagram-drawdb.webp",
    width: 2880,
    height: 1800,
    alt: "An airline’s bookings, flights and airports in drawDB, with a list of tables on the left and no names on the links",
  },
  slides: [
    {
      src: "/store-preview/guides/drawdb-review/code-drawdb.webp",
      alt: "A crew table with four columns typed as text in drawDB, and the table it makes in the drawing",
      caption: "In drawDB, typing a table adds it to the drawing.",
    },
    {
      src: "/store-preview/guides/drawdb-review/table-drawdb.webp",
      alt: "drawDB with the flights table open and a button for each column setting",
      caption: "In drawDB, you can also change a table with buttons.",
    },
    {
      src: "/store-preview/guides/drawdb-review/sql-drawdb.webp",
      alt: "The SQL drawDB wrote for the airline tables, ready to copy",
      caption: "drawDB shows you the SQL before you save it.",
    },
    {
      src: "/store-preview/guides/drawdb-review/names-drawdb.webp",
      alt: "The same airline tables in drawDB with a name on every link, some of them overlapping",
      caption:
        "drawDB can show a name on every link. Hide them from the View menu.",
    },
  ],
  headline: "How does drawDB feel next to dbdiagram.io?",
  body: "In dbdiagram.io you type the columns of a table and watch it take shape. In drawDB you can also **open the table and change its settings with the mouse**. Switch between Structure and Code at the bottom of the sidebar to see both views of the same database.",
  result:
    "Type a new table in drawDB and the ones you’ve already arranged stay where they are.",
  snag: "Link names pile up on a busy drawDB diagram. Hide them from the View menu before you show anyone.",
  comparison: "Features",
  tradeoff:
    "**Who needs to edit the diagram with you?** According to dbdiagram.io, one Personal Pro subscriber can invite up to four free editors to a diagram. That costs $14 a month. At drawDB’s monthly Team Pro price, two editors cost $34. For a design you keep alongside your code, dbdiagram.io also offers a VS Code extension.",
  compatibility: {
    heading: "Can drawDB open your dbdiagram.io diagrams?",
    body: "**Keep a copy of your original DBML.** In the web editors, drawDB kept the airline tables, links, colors and two-column keys. Notes on tables and columns came through in a separate file, but table groups and sticky notes didn’t. Going back, dbdiagram.io drew all the airline tables and links from drawDB’s DBML and showed warnings. Check the copy before replacing your original.",
    evidence: {
      label: "What drawDB writes to a DBML file",
      href: "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
    },
  },
  takeaway:
    "**Switch to drawDB if you design databases on your own** and want to export SQL without an account. Save a project file as you go. **Stay with dbdiagram.io if you edit with colleagues** or use its VS Code extension. Before moving a shared design, have a colleague check the links and notes in a copy.",
  feedback:
    "We used both web editors signed out. Plan details come from the makers. We checked drawDB’s SQL in an empty PostgreSQL 16 database.",
  original: "dbdiagram-io",
  performance:
    "**In our scripted browser test, drawDB imported a small PostgreSQL file sooner.** The median was 0.14 seconds in drawDB and 1.34 seconds in dbdiagram.io.",
  stories: [
    {
      kind: "story",
      id: "type-or-click",
      heading: "Can I type or click to build a table in drawDB?",
      blocks: [
        {
          text: [
            "Both, on the same diagram, and it’s the best reason to choose drawDB. **Type a table and it appears. Click it and you can change it.** The text is DBML, the format dbdiagram.io uses, so what you’ve learned still counts.",
          ],
        },
        {
          images: [
            {
              label: "drawDB, typing",
              src: "/store-preview/guides/drawdb-review/code-drawdb.webp",
              alt: "A crew table with four columns typed as text in drawDB, and the table it makes in the drawing",
              width: 2880,
              height: 1800,
            },
            {
              label: "drawDB, clicking",
              src: "/store-preview/guides/drawdb-review/table-drawdb.webp",
              alt: "drawDB with the flights table open and a button for each column setting",
              width: 2880,
              height: 1800,
            },
            {
              label: "dbdiagram.io, typing",
              src: "/store-preview/guides/drawdb-review/code-dbdiagram.webp",
              alt: "The same crew table typed in dbdiagram.io, with the text on the left and the drawing on the right",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** drawDB doesn’t rearrange your tables when you type a new one.",
          ],
        },
        {
          text: [
            "**Falls short:** The Code panel starts narrow. Long lines can run past the edge, and a new table can land off to one side.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "sql",
      heading: "Can drawDB write SQL I can use?",
      blocks: [
        {
          text: [
            "**Yes, for ordinary PostgreSQL tables, keys and links.** The SQL from drawDB’s web editor created all three in an empty database. Check default values and indexes before you use it on a live one.",
          ],
        },
        {
          images: [
            {
              label: "drawDB’s SQL",
              src: "/store-preview/guides/drawdb-review/sql-drawdb.webp",
              alt: "The SQL drawDB wrote for the airline tables, ready to copy",
              width: 2880,
              height: 1800,
            },
            {
              label: "drawDB’s warnings",
              src: "/store-preview/guides/drawdb-review/problems-drawdb.webp",
              alt: "drawDB’s list of problems, naming a table with no primary key",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** You see the SQL before you save it, no account is needed, and drawDB warns you about slips such as a table with no primary key. dbdiagram.io asks you to sign in first.",
          ],
        },
        {
          text: [
            "**Falls short:** One person reported errors after importing DBML and exporting MySQL. Try the SQL on an empty database first.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "The MySQL report",
          href: "https://github.com/drawdb-io/drawdb/issues/1051",
        },
        ", ",
        {
          text: "Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "arrange",
      heading: "Can drawDB arrange my tables neatly?",
      blocks: [
        {
          text: [
            "Yes. **Choose a layout and hide the link names in the View menu** before you put the diagram in a document. Labels can overlap where tables sit close together. dbdiagram.io offers four layouts, though some lines ran behind a table in our airline diagram.",
          ],
        },
        {
          images: [
            {
              label: "drawDB, names hidden",
              src: "/store-preview/guides/drawdb-review/diagram-drawdb.webp",
              alt: "An airline’s bookings, flights and airports in drawDB, with a list of tables on the left and no names on the links",
              width: 2880,
              height: 1800,
            },
            {
              label: "drawDB, names showing",
              src: "/store-preview/guides/drawdb-review/names-drawdb.webp",
              alt: "The same airline tables in drawDB with a name on every link, some of them overlapping",
              width: 2880,
              height: 1800,
            },
            {
              label: "dbdiagram.io",
              src: "/store-preview/guides/drawdb-review/diagram-dbdiagram.webp",
              alt: "The same airline tables in dbdiagram.io, all with blue headers, with two lines running behind the tickets table",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Colored headers are free in drawDB, and dbdiagram.io charges for them.",
          ],
        },
        {
          text: [
            "**Falls short:** Long column names get cut short in drawDB, and dbdiagram.io shows them in full.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "large",
      heading: "Can drawDB handle a big database?",
      blocks: [
        {
          text: [
            "Yes, though you can’t read it in one glance. **At 150 tables, the search box and the table list matter more than the drawing.**",
          ],
        },
        {
          images: [
            {
              label: "drawDB",
              src: "/store-preview/guides/drawdb-review/large-drawdb.webp",
              alt: "More than 150 linked tables arranged in rows in drawDB, with a search box on the left",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** drawDB’s release notes say you can move or hide a whole area of tables at once.",
          ],
        },
        {
          text: [
            "**Falls short:** Everything becomes tiny. Split a large database into areas or separate diagrams before you present it.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Tables from MusicBrainz, an open music encyclopedia",
          href: "https://github.com/metabrainz/musicbrainz-server",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "share",
      heading: "Can I share a drawDB diagram safely?",
      blocks: [
        {
          text: [
            "**For a private design, send a file or a picture directly.** In the free web editor, opening Share put a copy online before we clicked anything else. The link still worked after we tried to take it down. dbdiagram.io says new diagrams start out private.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How dbdiagram.io’s private mode works",
          href: "https://docs.dbdiagram.io/password-private",
        },
        ".",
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
      "**Choose drawDB if you need SQL that connects your tables.** Its PostgreSQL export kept the links we tried. Lucidchart’s help page says its SQL leaves them out. Lucidchart also covers flowcharts and org charts. We based that comparison on Lucid’s documentation.",
      "What Lucidchart’s database export covers",
      "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
    ],
  ],
  reports: [
    {
      name: "dbdiagram.io",
      love: "**Text that’s easy to pick up.** People like agreeing on a design with others and changing it as they talk.",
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
