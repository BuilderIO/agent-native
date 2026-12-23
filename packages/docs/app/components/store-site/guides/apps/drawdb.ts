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
    "drawDB is the better pick when you design alone. **You get text, mouse and SQL without giving anyone your email address.** dbdiagram.io is easier to share and to edit with other people.",
  verdict: {
    intro:
      "drawDB is a drawing board that understands databases. Each table is a card you can change by clicking or typing, lines show which tables belong together, and it can write the SQL that creates them. You can do all of that without signing in, so **it suits one person with a design to work out**.",
    good: [
      "**You don’t have to start over.** Open your dbdiagram.io text and the tables, links, colors and column notes come with it. You can also begin from a SQL file, or from a query you run on a database you already have.",
      "**It checks your work.** drawDB warns you about slips such as a table with no primary key. We ran its PostgreSQL in an empty database, and every table, key and link was there.",
      "**It can tidy up after you.** Choose one of five layouts and drawDB arranges the tables. Then gather the ones that belong together into areas and color their headers, which dbdiagram.io charges for.",
      "**You can find your way around a big design.** We opened one with more than 150 tables. That’s far too many to read at once, but there’s a search box and a list of every table.",
    ],
    bad: [
      "**A second person costs money.** Editing together needs Team Pro, at $17 a month for each of you. drawDB lists version history under Solo Pro, at $14 a month.",
      "**Don’t open Share on a private design.** Opening that window can be enough to put a copy online, and the button that removes it may not work. Send a saved file or a picture instead.",
      "**Free diagrams stay in one browser.** Clear its data and they can disappear. Opening the same diagram in two tabs can also erase newer changes, so save a file as you go.",
      "**Check SQL going in and coming out.** drawDB skips views, which are saved queries, when it opens a SQL file. There’s also an open report of errors in its MySQL. Whichever database you use, check the default values and indexes.",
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
  body: "drawDB feels familiar until you reach for the mouse and find that it works too. A list of tables sits on the left and the drawing fills the rest. **You can add a column from a menu or type it as text**, and both change the same diagram. dbdiagram.io is built around the text alone, which suits you if you never want to leave the keyboard.",
  result:
    "Type a new table in drawDB and the ones you’ve already arranged stay where they are.",
  snag: "Link names pile up on a busy drawDB diagram. Hide them from the View menu before you show anyone.",
  comparison: "Features",
  tradeoff:
    "For one person designing a database, drawDB does nearly everything dbdiagram.io does and asks for less in return. **The gaps appear when a second person arrives.** drawDB lists live collaboration and version history in its paid plans, the button that takes down a free shared copy may not work, and only dbdiagram.io works inside the code editor VS Code. One $14 dbdiagram.io account can edit with up to four people who don’t pay. Two drawDB editors cost $34 a month.",
  compatibility: {
    heading: "Can drawDB open your dbdiagram.io diagrams?",
    body: "Yes, and you can go back again. **Your dbdiagram.io text opens in drawDB with its tables, links, colors, two-column keys and any notes on tables or columns.** You’ll need to add table groups and sticky notes again. drawDB saves the same kind of text, and tables and links open in dbdiagram.io from there, without any areas or sticky notes you added. drawDB can also start from a SQL file, though it leaves out views.",
    evidence: {
      label: "What drawDB writes to a DBML file",
      href: "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
    },
  },
  takeaway:
    "**Switch to drawDB if you design databases on your own.** It’s free, it needs no account, and your dbdiagram.io diagrams come with you. **Stay with dbdiagram.io to edit with colleagues**, to share a link safely or to keep files in VS Code. Either way, keep a saved file, because free drawDB stores your work only in the browser you used.",
  feedback:
    "User feedback isn’t graded yet for either app. Most of what we read about drawDB is in its own bug tracker, which says little about how happy people are. The performance grade doesn’t count toward an overall grade for now. Some other grades are missing too, so there’s no overall grade.",
  original: "dbdiagram-io",
  performance:
    "**drawDB imported our small PostgreSQL file faster.** In our scripted browser test, drawDB took about 0.14 seconds and dbdiagram.io took 1.34. Adding three tables took both about 0.56 seconds.",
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
            "**Falls short:** Its text panel starts narrow, though you can widen it, and the new table lands off to one side.",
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
            "For ordinary PostgreSQL tables, keys and links, yes. **You can build a working database straight from it.** Check default values, extra rules and indexes yourself.",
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
            "**Falls short:** MySQL is less certain, with an open report of errors. Whatever you use, try the SQL on an empty database first.",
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
            "Yes. **Choose one of its five layouts, hide the link names, and you have a picture you can put in a document.** With the names showing, they overlap wherever tables sit close together. dbdiagram.io offers four layouts and doesn’t print names, so it looks cleaner before you change anything. Some of its lines run behind a table, though.",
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
            "**Works well:** You can gather tables into areas, then move or hide a whole area at once.",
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
            "Only if you don’t mind the design being online. **A copy can be published as soon as you open the Share window**, before you press anything else. The button that takes it down may not work, so a shared link can stay online. For a private design, send the saved file or a picture. dbdiagram.io is better here, because it keeps new diagrams private until you publish a link.",
          ],
        },
        {
          images: [],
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
      "**Yes. The editor is free with no account and no limit on diagrams.** Solo Pro costs $14 a month for online storage, version history and an AI assistant. Team Pro costs $17 a month for each person and adds live editing. Paid yearly, that’s $12 and $14.",
      "drawDB’s prices",
      "https://www.drawdb.app/pricing",
    ],
    [
      "Can I lose my work in drawDB?",
      "**Yes, if you rely on the browser alone.** Clearing it can erase your diagrams. Having one diagram open in two tabs can also erase newer changes, so keep to one tab and save a file.",
      "The two-tab report",
      "https://github.com/drawdb-io/drawdb/issues/1250",
    ],
    [
      "Can drawDB connect to my database?",
      "**Not directly, and that keeps your password safe.** drawDB gives you a query, you run it in your own tool, and you paste back the answer. This covers PostgreSQL, MySQL, MariaDB, SQL Server, SQLite and Oracle.",
      "How the import works",
      "https://github.com/drawdb-io/drawdb/releases/tag/v1.9.0",
    ],
    [
      "Can my company use drawDB?",
      "**Yes.** You can also run your own copy, though the paid features only work on drawDB’s site. Its AGPL license mostly matters if you change the code and offer it to others as a service.",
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
      "**For writing SQL, yes.** drawDB’s SQL includes the links between tables, and Lucidchart’s own help page says its SQL leaves them out. Lucidchart is the better choice if you also need flowcharts and org charts. We haven’t used Lucidchart ourselves.",
      "What Lucidchart’s database export covers",
      "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
    ],
  ],
  reports: [
    {
      name: "dbdiagram.io",
      love: "**Text that’s easy to pick up.** People like agreeing on a design with others and changing it as they talk.",
      miss: "**Tables that stay where you put them.** Others don’t like having to sign in before they can export.",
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
      love: "**A free tool without a table limit.** People like pasting in their SQL and seeing the tables appear.",
      miss: "**Smoother imports.** Views get left out, and an unusual line of SQL can stop a file from opening.",
      quotes: [
        {
          text: "when I uploaded the schema for one of our SQLite databases, the tables came out perfectly, but the views were ignored.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43628402",
        },
        {
          text: "this Project does it astoundingly well",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/tomellm.bsky.social/post/3lnvj3wjbxk2l",
        },
      ],
    },
  ],
};
