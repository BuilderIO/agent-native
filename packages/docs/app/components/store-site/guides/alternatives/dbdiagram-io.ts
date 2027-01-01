import { clipSlide, drawdbEdit, drawdbSchema, drawdbTyping } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  lead: "Starting with a sketch or **an existing database**? One calls for easy design changes, the other for an import you can trust.",
  quickTake:
    "Use **drawDB** for new DBML designs and free SQL export.\nPick **ChartDB** to start from SQL or a live database.\nChoose **dbdiagram.io** to publish diagrams or work in VS Code.",
  overview:
    "ChartDB can start from SQL or a live database and write SQL without an account. For teams editing the same diagram, a dbdiagram.io Personal Pro subscriber can invite up to four free editors.",
  compatibility: {
    heading:
      "Can you edit a diagram in drawDB or ChartDB and take it back to dbdiagram.io?",
    table: {
      takeaway:
        "Both grades cover opening existing designs, not saving them back. Keep your original DBML beside any copy you move.",
      columns: [
        "DBML from dbdiagram.io",
        "Saving and reopening",
        "What to expect",
      ],
      rows: [
        {
          app: "dbdiagram.io",
          cells: [
            { status: "verified", text: "Native format" },
            { status: "verified", text: "Nothing to convert" },
            "Keep a copy here so you can compare table links, defaults and indexes after an edit.",
          ],
        },
        {
          app: "drawDB",
          cells: [
            { status: "partial", text: "Very few came back complete" },
            { status: "partial", text: "Half of exports reopened" },
            "Most published designs we tried didn’t open in drawDB. After renaming a column, **half of the exports wouldn’t reopen in either editor**, and another lost named composite key definitions.",
          ],
        },
        {
          app: "ChartDB",
          cells: [
            {
              status: "partial",
              text: "Fewer than half opened with every table",
            },
            { status: "partial", text: "Almost none came back complete" },
            "More than half of the designs we tried didn’t open with every table, and more than half lost empty text defaults. We couldn’t check table links because none of the opened copies had any, and we only reopened copies in ChartDB, not dbdiagram.io.",
          ],
        },
      ],
    },
    body: "**Column defaults and indexes can break when moving a DBML file.** In drawDB, an empty-string default can disappear while a text default survives, and renaming a column left an index pointing at the old column name in two of our exports. Its DBML export includes table and column notes but leaves out areas and sticky notes.",
    evidence: {
      label: "How we check file compatibility",
      href: "/oss-benchmarks/methodology/#scoring",
    },
  },
  original: {
    intro:
      "dbdiagram.io is a web editor where you **describe a database in short, readable text** and it draws the diagram.",
    slides: [],
    review: {
      intro:
        "**dbdiagram.io is still the cleanest choice if a small team edits DBML diagrams together** or keeps them in VS Code, though grouping tables costs extra.",
      good: [
        "**You can change the design during a meeting.** Add a table in the text and everyone watching your screen can see where it fits.",
        "**Viewers don’t need a paid seat.** dbdiagram.io lists unlimited viewers on its free plan and says new diagrams start out private.",
        "**The diagram can live with your code.** Keep the text in your project and review a change to your database like any other change. dbdiagram.io’s documentation says you can open it as a picture inside VS Code.",
      ],
      bad: [
        "**Export may require an account.** One user reported having to sign in to export a diagram.",
        "**A user reported dbdiagram.io moved their tables during a presentation.**",
        "**Grouping tables costs extra.** dbdiagram.io lists groups, sticky notes and colored headers under Personal Pro, at $8 a month paid yearly.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "a fantastic tool",
          text: "It's a fantastic tool that I use for documenting all my schemas.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41375530",
        },
        {
          kind: "good",
          emphasis: "super simple to change things",
          text: "Like when you have a small group of folks that need to iterate on a DB design, it's super simple to change things.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43812690",
        },
        {
          kind: "good",
          emphasis: "enjoyed learning dbml",
          text: "I enjoyed learning dbml with dbdiagram.io.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43827863",
        },
        {
          kind: "bad",
          emphasis: "sometimes messes up the organization",
          text: "…that one is kinda slow and sometimes messes up the organization just because it felt like it.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=38528314",
        },
      ],
      link: ["Visit dbdiagram.io", "https://dbdiagram.io/"],
      questions: [
        {
          q: "How far does dbdiagram.io’s free plan go?",
          a: "**Far enough for small projects, as long as you edit alone.** You get up to 10 diagrams that only you edit, unlimited viewers, and SQL import and export. Personal Pro removes the 10-diagram limit.",
          sources: [["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"]],
        },
        {
          q: "Can students get Personal Pro for free?",
          a: "**Yes.** Students, teachers and researchers can apply for a free year of Personal Pro, and renew it while they’re still at school or university.",
          sources: [["dbdiagram.io’s prices", "https://dbdiagram.io/pricing"]],
        },
        {
          q: "Can dbdiagram.io start from an existing database?",
          a: "**Yes, via SQL or VS Code.** Import the SQL that creates your tables, or use its VS Code extension to connect to a database.",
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
      intro:
        "drawDB is a free, open source editor for designing a database on your own. You can **mix typing DBML with moving tables by hand**.",
      slides: [
        clipSlide(drawdbSchema),
        clipSlide(drawdbEdit),
        {
          src: "/store-preview/apps/drawdb-clip.webp",
          alt: "Eleven linked tables of a made-up botanic garden database in drawDB, with a list of the tables on the left and the diagram on the right",
          width: 1280,
          height: 800,
        },
        {
          src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
          alt: "A made-up flights database in drawDB as DBML text beside the diagram, with a crew_members table typed at the bottom",
          width: 2880,
          height: 1800,
        },
        clipSlide(drawdbTyping),
      ],
      review: {
        intro:
          "**drawDB is a good free choice for designing new schemas solo with DBML**, but bringing an existing dbdiagram.io file across can drop parts of the schema.",
        good: [
          "**You can keep notes beside your columns.** drawDB read table colors and table and column notes from DBML in our checks. Groups and sticky notes didn’t come through.",
          "**Colors, groups and notes are free.** Color a table, gather several into an area or leave yourself a note, all without paying or signing in.",
          "**You can export a clean picture without an account.** Hide the link names in the View menu and save a PNG straight from the editor.",
        ],
        bad: [
          "**Editing together costs extra.** drawDB lists live editing at $17 per person a month on Team Pro. Online storage and version history start at $14 a month on Solo Pro.",
          "**Keep a project file.** Clearing your browser’s data can erase free diagrams. A bug report describes an older tab saving over newer changes, so work in one tab at a time.",
          "**Take care with private diagrams.** drawDB’s code shows that opening Share can put a copy online. Send a file directly if the design needs to stay private.",
        ],
        quotes: [
          {
            kind: "bad",
            emphasis: "Navigating large diagrams is hard",
            text: "Navigating large diagrams is hard currently.",
            source: "GitHub, 2026",
            url: "https://github.com/drawdb-io/drawdb/issues/1110",
          },
          {
            kind: "bad",
            emphasis: "cluttered and hard to navigate",
            text: "When there are a large number of tables in the diagram, the table list on the left sidebar becomes cluttered and hard to navigate.",
            source: "GitHub, 2025",
            url: "https://github.com/drawdb-io/drawdb/issues/574",
          },
        ],
        questions: [
          {
            q: "What can you lose when moving between drawDB and dbdiagram.io?",
            a: "**Areas, sticky notes and sometimes column defaults or keys.** Table and column notes come through in drawDB’s DBML export, while areas and sticky notes do not. Keep your original DBML and save a drawDB project file too.",
            sources: [
              [
                "drawDB’s export code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
              ],
            ],
          },
          {
            q: "Can drawDB draw an existing database?",
            a: "**For tables, yes, though views can be left out.** In a PostgreSQL import, drawDB brought in the tables and skipped a view. For a running database, drawDB’s instructions say to run a query yourself and paste back the result.",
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
            q: "How well does drawDB handle large diagrams?",
            a: "**Our 2,000-table diagram froze the page for close to half a minute after a reload.**\n\nTry a layered layout and hide the link names to reduce clutter. Group related tables into a subject area so you can hide them all at once.",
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
        "ChartDB is an open-source diagram editor for people who **start from SQL and want to export SQL again**.",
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
          "**ChartDB suits developers who start from SQL or a live database** and want SQL back without an account, but it’s a weaker match if you edit DBML live.",
        good: [
          "**Start from SQL you already have.** Its import choices include SQL files that create tables, DBML text, and the result of one query you run in your own database.",
          "**Export SQL without an account or an API key.** For the kind of database you picked, its own code writes the script. Using AI to move a design to a different kind of database asks for your own key.",
          "**Add tables, colors, areas and notes directly.** ChartDB can also reorder linked tables for you, and it saves pictures as PNG, JPEG or SVG.",
        ],
        bad: [
          "**Typing DBML is not live.** Changes wait for a preview and accept before the diagram redraws. drawDB redraws as you type.",
          "**You can’t save a PDF.** Its picture export offers PNG, JPEG and SVG only. It has no Mermaid export either.",
          "**Editing together costs extra.** Its pricing page lists it under Team, at $59 a month. The open-source editor keeps diagrams in your browser.",
        ],
        questions: [
          {
            q: "What does ChartDB cost if your database grows?",
            a: "**Nothing if you self-host it, or $25 to $59 a month hosted.** The hosted free plan covers one database with up to 10 tables. Pro is $25 a month for one person and up to 100 tables, and Team is $59 a month for up to 200 tables. Running your own copy with Docker avoids the hosted table limits, though it leaves out hosted Team features such as live editing, version history and embeds.",
            sources: [
              ["ChartDB’s prices", "https://chartdb.io/pricing"],
              ["ChartDB", "https://github.com/chartdb/chartdb"],
            ],
          },
          {
            q: "Can you export SQL without an account or an AI key?",
            a: "**Yes, as long as you stay on the same database type.** ChartDB writes the SQL itself for the database you picked. AI export to a different kind of database asks you to configure your own OpenAI API key or endpoint.",
            sources: [
              ["ChartDB", "https://github.com/chartdb/chartdb"],
              [
                "ChartDB’s SQL export dialog in its code",
                "https://github.com/chartdb/chartdb/blob/ee95448d154cfdcf65264c45745f440c0480ef84/src/dialogs/export-sql-dialog/export-sql-dialog.tsx",
              ],
            ],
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
