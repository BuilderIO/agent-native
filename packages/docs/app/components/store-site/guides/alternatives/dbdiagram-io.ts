import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  lead: "In **dbdiagram.io**, you type a few lines and a map of your database appears. Can you take that text to **drawDB**, edit the tables with a mouse and still send the design back?",
  overview:
    "**Choose drawDB if you design databases on your own.** Its web editor reads dbdiagram.io’s text and lets you export SQL without an account. Keep dbdiagram.io if several people edit the same diagram. dbdiagram.io says a Personal Pro subscriber can invite up to four free editors to a diagram.",
  original: {
    intro:
      "dbdiagram.io is a web editor where you describe a database in short, readable text and it draws the diagram.",
    slides: [
      {
        src: "/store-preview/guides/dbdiagram-io/diagram-dbdiagram.webp",
        alt: "An airline database in dbdiagram.io, with its text on the left and the diagram on the right.",
        caption: "dbdiagram.io keeps the text beside the diagram it draws.",
      },
      {
        src: "/store-preview/guides/dbdiagram-io/code-dbdiagram.webp",
        alt: "A crew table typed into dbdiagram.io and drawn below the flights table.",
        caption:
          "dbdiagram.io adds a crew table and its link to flights as you type.",
      },
      {
        src: "/store-preview/guides/dbdiagram-io/arrange-dbdiagram.webp",
        alt: "A menu of four automatic layouts over an airline diagram in dbdiagram.io.",
        caption: "dbdiagram.io offers four ways to tidy the tables for you.",
      },
      {
        src: "/store-preview/guides/dbdiagram-io/relationship-dbdiagram.webp",
        alt: "The link between boarding passes and segments highlighted in dbdiagram.io.",
        caption:
          "dbdiagram.io lights up one link so you can follow it, even behind a table.",
      },
    ],
    review: {
      intro:
        "Type a table’s name and columns on the left and dbdiagram.io draws a blue card on the right. **You can see which tables depend on each other** as you write the links between them.",
      good: [
        "**You can change the design during a meeting.** Add a table in the text and everyone watching your screen can see where it fits.",
        "**Viewers don’t need a paid seat.** dbdiagram.io lists unlimited viewers on its free plan and says new diagrams start out private.",
        "**The diagram can live with your code.** Keep the text in your project and review a change to your database like any other change. dbdiagram.io’s documentation says you can open it as a picture inside VS Code.",
      ],
      bad: [
        "**You have to sign in to export.** That includes a simple picture. You can type a whole design first and only find out when you try to save it.",
        "**Your careful arrangement can disappear.** People have reopened a diagram and found the tables moved, as recently as July 2026.",
        "**Grouping tables costs extra.** dbdiagram.io puts groups, sticky notes and colored headers in Personal Pro, at $14 a month or $8 a month paid yearly.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It's a fantastic tool that I use for documenting all my schemas.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41375530",
        },
        {
          kind: "good",
          text: "Like when you have a small group of folks that need to iterate on a DB design, it's super simple to change things.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43812690",
        },
        {
          kind: "good",
          text: "I enjoyed learning dbml with dbdiagram.io.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43827863",
        },
        {
          kind: "bad",
          text: "…that one is kinda slow and sometimes messes up the organization just because it felt like it.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38528314",
        },
        {
          kind: "bad",
          text: "My table layout settings resets to default almost every time I open browser with a page with opened diagram.",
          source: "dbdiagram.io forum, 2026",
          url: "https://community.dbdiagram.io/t/loosing-manually-arranged-layout-after-reopening-dbdiagram/5852",
        },
      ],
      link: ["Visit dbdiagram.io", "https://dbdiagram.io/"],
      questions: [
        {
          q: "Is dbdiagram.io free?",
          a: "Yes, for up to 10 diagrams that only you edit. Any number of people can view them, and you can import and export SQL. Personal Pro removes the limit of 10.",
          sources: [["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"]],
        },
        {
          q: "Is dbdiagram.io free for students?",
          a: "Yes. Students, teachers and researchers can apply for a free year of Personal Pro, and renew it while they’re still at school or university.",
          sources: [["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"]],
        },
        {
          q: "Can dbdiagram.io draw a database I already have?",
          a: "Yes. Import the SQL that creates your tables. dbdiagram.io also documents a VS Code extension that can connect to a database. If a large file won’t upload, try the command-line tool. That worked for one reader with 25,000 lines.",
          sources: [
            ["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"],
            [
              "dbdiagram.io’s VS Code extension",
              "https://docs.dbdiagram.io/vs-code-extension",
            ],
            [
              "A dbdiagram.io forum thread",
              "https://community.dbdiagram.io/t/large-ddl-files/6111",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    drawdb: {
      intro:
        "drawDB is a free, open source database designer that lets you click, drag or type.",
      slides: [
        {
          src: "/store-preview/guides/dbdiagram-io/diagram-drawdb.webp",
          alt: "The same airline database in drawDB, with a list of tables beside the diagram.",
          caption:
            "drawDB lists the airline’s tables beside the diagram and keeps their colors.",
        },
        {
          src: "/store-preview/guides/dbdiagram-io/table-drawdb.webp",
          alt: "The columns of the flights table open for editing in drawDB.",
          caption: "drawDB lets you change a column with fields and buttons.",
        },
        {
          src: "/store-preview/guides/dbdiagram-io/code-drawdb.webp",
          alt: "A crew table typed as text in drawDB and linked to flights in the diagram.",
          caption: "drawDB draws a new crew table from the same kind of text.",
        },
        {
          src: "/store-preview/guides/dbdiagram-io/problems-drawdb.webp",
          alt: "A drawDB warning that the routes table has no primary key.",
          caption: "drawDB warns that the routes table has no primary key.",
        },
      ],
      review: {
        intro:
          "In drawDB, **the diagram doubles as an editor**. Click a table to see its column settings or switch to Code to type in DBML, the language dbdiagram.io uses.",
        good: [
          "**Type one minute, click the next.** Both change the same diagram, and it’s the same text format dbdiagram.io uses. Type a new table and the ones you’ve arranged stay put.",
          "**Colors, groups and notes are free.** Color a table, gather several into an area or leave yourself a note, all without paying or signing in.",
          "**Check your design before you build it.** drawDB warns you about missing primary keys. Its web editor produced SQL that recreated our tables, keys and links in PostgreSQL. Check defaults and indexes before using it on a live database.",
        ],
        bad: [
          "**Editing together costs extra.** drawDB lists live editing at $17 per person a month on Team Pro. Online storage and version history start at $14 a month on Solo Pro.",
          "**Keep a project file.** Clearing your browser’s data can erase free diagrams. A bug report describes an older tab saving over newer changes, so work in one tab at a time.",
          "**Sharing is riskier than it looks.** A copy can go online the moment you open the Share window, and taking it down may not work. For a private design, send a file.",
          "**Check your MySQL export.** One person reported errors with columns such as VARCHAR(50) after importing DBML and exporting MySQL.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "Navigating large diagrams is hard currently.",
            source: "GitHub, 2026",
            url: "https://github.com/drawdb-io/drawdb/issues/1110",
          },
          {
            kind: "bad",
            text: "When there are a large number of tables in the diagram, the table list on the left sidebar becomes cluttered and hard to navigate.",
            source: "GitHub, 2025",
            url: "https://github.com/drawdb-io/drawdb/issues/574",
          },
        ],
        questions: [
          {
            q: "Can I go back to dbdiagram.io later?",
            a: "Export DBML from drawDB. In the web editors, dbdiagram.io drew our airline tables and links but showed warnings. Check the copy before relying on it. Keep the drawDB project too, because its DBML leaves out areas and sticky notes.",
            sources: [
              [
                "drawDB’s export code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
              ],
            ],
          },
          {
            q: "Can drawDB draw a database I already have?",
            a: "Yes. Open a SQL file and check for missing views, which drawDB skipped in our PostgreSQL import. For a running database, drawDB’s instructions say to run a query yourself and paste back the result.",
            sources: [
              [
                "drawDB’s prices and questions",
                "https://www.drawdb.app/pricing",
              ],
              [
                "A Hacker News post",
                "https://news.ycombinator.com/item?id=43628402",
              ],
            ],
          },
          {
            q: "Can drawDB handle a big database?",
            a: "Yes, but plan how you’ll show it. We opened one with more than 150 tables, and everything shrank until we couldn’t read it. Use the search box to find a table. You can also gather tables into areas, and drawDB’s release notes say you can hide what’s in them.",
            sources: [
              ["drawDB", "https://www.drawdb.app/"],
              [
                "drawDB’s release notes",
                "https://github.com/drawdb-io/drawdb/releases/tag/v1.9.0",
              ],
            ],
          },
        ],
      },
    },
  },
};
