import { clipSlide, drawdbEdit, drawdbSchema } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  credits: [
    {
      text: "drawDB pictures: We made up the botanic garden and flights databases. The clip of the hosts table shows drawDB’s own sample.",
    },
  ],
  lead: "If you design databases in **dbdiagram.io**, can you keep what you have? **drawDB** lets you keep typing the text format you know, and **ChartDB** starts from your SQL.",
  overview:
    "**Choose drawDB if you design on your own by typing.** It reads DBML, the text format dbdiagram.io uses, redraws as you type, and lets you save a picture without signing in. **Choose ChartDB if you already have SQL files or a live database.** It turns them into a diagram and writes SQL again, without an account. Check your copy after an import. In a test with 24 published designs, we left out 8 that dbdiagram.io couldn’t open, and only 2 of the other 16 came back complete from drawDB after a rename. In a separate test with 20 database designs from our own apps, 5 didn’t open in the drawDB edition Get installs and 7 didn’t open in ChartDB. Only 1 came back complete, the same one in both apps. Keep dbdiagram.io if several people edit the same diagram. It says a Personal Pro subscriber can invite up to four free editors to a diagram.",
  compatibility: {
    heading:
      "Can you edit a diagram in drawDB or ChartDB and take it back to dbdiagram.io?",
    body: "**Keep a copy of your original DBML.** In a test with 24 published designs, 19 in SQL and 5 in DBML, we left out 8 that dbdiagram.io couldn’t open and used the DBML from its editor for the other 16. drawDB couldn’t open 10 of those 16. Of the 6 exports it made after a column rename, 3 wouldn’t reopen in either editor and 1 came back without its named composite key definitions, so only 2 of the 16 came back complete. In two exports, an index still referred to the column’s old name. Separately, we tried to rename a column in 20 database designs from our own apps, and only 1 came back complete from drawDB. Five didn’t open in the drawDB edition Get installs, drawDB couldn’t reopen its own copy of 2 more, and 12 lost a setting that starts some text fields empty. drawDB’s export code includes notes attached to tables and columns in the DBML file, while leaving out areas and sticky notes. We tried the same 20 designs in ChartDB, and again only 1 came back complete. Seven didn’t open, and 12 lost the same setting for empty text fields. Only 4 of the 20 had links between tables and neither app opened those, so this test doesn’t show whether links survive.",
    evidence: {
      label: "How we check file compatibility",
      href: "/oss-benchmarks/methodology/#scoring",
    },
  },
  original: {
    intro:
      "dbdiagram.io is a web editor where you describe a database in short, readable text and it draws the diagram.",
    slides: [],
    review: {
      intro:
        "In dbdiagram.io, you describe tables and columns in a text format called DBML. The diagram shows **which tables depend on each other** as you add links.",
      good: [
        "**You can change the design during a meeting.** Add a table in the text and everyone watching your screen can see where it fits.",
        "**Viewers don’t need a paid seat.** dbdiagram.io lists unlimited viewers on its free plan and says new diagrams start out private.",
        "**The diagram can live with your code.** Keep the text in your project and review a change to your database like any other change. dbdiagram.io’s documentation says you can open it as a picture inside VS Code.",
      ],
      bad: [
        "**Export may require an account.** One user reported having to sign in to export a diagram.",
        "**Check the layout before presenting.** One user reported that dbdiagram.io sometimes moved their tables.",
        "**Grouping tables costs extra.** dbdiagram.io lists groups, sticky notes and colored headers under Personal Pro, at $8 a month paid yearly.",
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
          a: "Yes. Import the SQL that creates your tables. dbdiagram.io also documents a VS Code extension that can connect to a database.",
          sources: [
            ["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"],
            [
              "dbdiagram.io’s VS Code extension",
              "https://docs.dbdiagram.io/vs-code-extension",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    drawdb: {
      intro: "drawDB is a free, open source editor for database diagrams.",
      slides: [
        clipSlide(drawdbSchema),
        clipSlide(drawdbEdit),
        {
          src: "/store-preview/apps/drawdb-clip.webp",
          alt: "Eleven linked tables of a made-up botanic garden database in drawDB, with a list of the tables on the left and the diagram on the right",
          caption: "The database is made up.",
          width: 1280,
          height: 800,
        },
        {
          src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
          alt: "A made-up flights database in drawDB as DBML text beside the diagram, with a crew_members table typed at the bottom",
          caption: "The database is made up.",
          width: 2880,
          height: 1800,
        },
      ],
      review: {
        intro:
          "Each card in drawDB is a table. The lines show how the tables connect. **You can add a table with the mouse or type it out.** In a made-up database, we typed a crew table and linked it to the flights table.",
        good: [
          "**You can keep your table colors.** drawDB also read the notes on our tables and columns. Check groups and sticky notes separately, since ours didn’t come through.",
          "**Colors, groups and notes are free.** Color a table, gather several into an area or leave yourself a note, all without paying or signing in.",
          "**You can share a picture without an account.** We hid the link names in the View menu and saved a PNG.",
        ],
        bad: [
          "**Editing together costs extra.** drawDB lists live editing at $17 per person a month on Team Pro. Online storage and version history start at $14 a month on Solo Pro.",
          "**Keep a project file.** Clearing your browser’s data can erase free diagrams. A bug report describes an older tab saving over newer changes, so work in one tab at a time.",
          "**Take care with private diagrams.** drawDB’s code shows that opening Share can put a copy online. Send a file directly if the design needs to stay private.",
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
            q: "What should I save before switching editors?",
            a: "Keep your original DBML and save a drawDB project file too. drawDB’s DBML export code includes notes attached to tables and columns in the DBML file, while leaving out areas and sticky notes.",
            sources: [
              [
                "drawDB’s export code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
              ],
            ],
          },
          {
            q: "Can drawDB draw a database I already have?",
            a: "Yes. drawDB imported the two tables from our PostgreSQL file but left out the view. For a running database, drawDB’s instructions say to run a query yourself and paste back the result.",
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
            q: "How can I make a big diagram easier to read?",
            a: "Try a layered layout and hide the link names in the View menu. To focus on just part of a database, drawDB’s release notes say you can gather related tables into a subject area and hide the area as a whole.",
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
    chartdb: {
      intro:
        "ChartDB is an open-source database diagram editor for people who start from SQL.",
      slides: [
        {
          src: "/store-preview/guides/dbdiagram-io/diagram-chartdb.webp",
          alt: "An airline booking database drawn in ChartDB, with tables grouped by color",
        },
        {
          src: "/store-preview/guides/dbdiagram-io/export-chartdb.webp",
          alt: "The Export SQL window in ChartDB with PostgreSQL code",
        },
      ],
      review: {
        intro:
          "**Paste SQL, import DBML or run one query in your database, and the tables appear linked.** You can also type DBML in a side panel, check a preview of the changes, and accept them. The editor is free and open source. Editing together live and version history need a paid hosted plan.",
        good: [
          "**Start from SQL you already have.** Its import choices include SQL files that create tables, DBML text, and the result of one query you run in your own database.",
          "**Export SQL without an account or an API key.** For the kind of database you picked, its own code writes the script. Using AI to move a design to a different kind of database asks for your own key.",
          "**Add tables, colors, areas and notes with the mouse.** ChartDB can also reorder linked tables for you, and it saves pictures as PNG, JPEG or SVG.",
        ],
        bad: [
          "**Typing DBML is not live.** You edit in a side panel, read a preview of what would change, and press accept. drawDB redraws as you type.",
          "**You can’t save a PDF.** Its picture export offers PNG, JPEG and SVG only. It has no Mermaid export either.",
          "**Editing together costs extra.** Its pricing page lists it under Team, at $59 a month. The open-source editor keeps diagrams in your browser.",
        ],
        questions: [
          {
            q: "Is ChartDB free?",
            a: "The hosted free plan covers one database with up to 10 tables. Pro costs $25 a month for one person and allows up to 100 tables in a hosted database, and Team costs $59 a month for up to 200 tables. You can also run your own copy with Docker for free, without the hosted limits.",
            sources: [["ChartDB’s prices", "https://chartdb.io/pricing"]],
          },
          {
            q: "Do I need an account or an API key to export SQL?",
            a: "No account, its makers say. For the same kind of database, its export code writes the SQL itself. AI export to a different kind of database asks you to configure your own OpenAI API key or endpoint.",
            sources: [
              ["ChartDB", "https://github.com/chartdb/chartdb"],
              [
                "ChartDB’s SQL export dialog in its code",
                "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/dialogs/export-sql-dialog/export-sql-dialog.tsx",
              ],
            ],
          },
          {
            q: "Can I run ChartDB on my own server?",
            a: "Yes. Its README gives a Docker command that runs the editor on your own computer.",
            sources: [["ChartDB", "https://github.com/chartdb/chartdb"]],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "chartdb",
      name: "ChartDB",
      icon: "chartdb.png",
      href: "https://chartdb.io",
      action: "Visit ChartDB",
    },
  ],
};
