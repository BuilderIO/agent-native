import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  lead: "If you design databases in **dbdiagram.io**, can you keep your text and add tables with the mouse in **drawDB**?",
  overview:
    "**Choose drawDB if you design databases on your own.** It reads DBML, the text format dbdiagram.io uses, and lets you save a picture without signing in. Check the result after an import: 4 of the 12 files we tried didn’t open in the drawDB edition Get installs. Keep dbdiagram.io if several people edit the same diagram. It says a Personal Pro subscriber can invite up to four free editors to a diagram.",
  compatibility: {
    heading:
      "Can you edit a diagram in drawDB and take it back to dbdiagram.io?",
    body: "**Keep a copy of your original DBML.** We tried to rename a column in 12 diagrams, and none came back complete. Four didn’t open in the drawDB edition Get installs. drawDB couldn’t reopen its own copy of two more. The other six lost a setting that starts some text fields empty. We made the files from our own apps’ database designs. drawDB’s export code includes notes attached to tables and columns in the DBML file, while leaving out areas and sticky notes.",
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
      slides: [],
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
  },
};
