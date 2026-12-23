import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  lead: "You type a few lines, and a map of your database appears. That’s why people love dbdiagram.io. Can a free, open source app do the same trick?",
  overview:
    "drawDB reads the same text as dbdiagram.io, draws as you type and also lets you build tables with the mouse. **What you give up is easy sharing.** dbdiagram.io is still the better home for a diagram that several people need to open.",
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
        "dbdiagram.io is a page split in two. You type a table’s name and its columns on the left, and a neat blue card appears on the right with lines to the tables it links to. The text reads almost like a shopping list, so **you can follow it even if you’ve never written SQL**.",
      good: [
        "**You can sketch a database during the meeting.** One person drafts something, brings it to a quick call and changes it while everyone watches. By the end, they’re close enough to build it.",
        "**Anyone can look for free.** Send a link to as many people as you like. New diagrams stay private until you decide to publish one.",
        "**The diagram can live with your code.** Keep the text in your project and review a change to your database like any other change. dbdiagram.io’s documentation says you can open it as a picture inside VS Code.",
      ],
      bad: [
        "**You have to sign in to export.** That includes a simple picture. You can type a whole design first and only find out when you try to save it.",
        "**Your careful arrangement can disappear.** People have reopened a diagram and found the tables moved, as recently as July 2026.",
        "**Tidying up costs money.** Groups, sticky notes and colored headers all need Personal Pro, at $14 a month, or $8 a month if you pay yearly.",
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
          a: "Yes. Paste in the SQL that creates your tables, or connect to the database itself through its VS Code extension. Very large files can be a problem. One person couldn’t upload 25,000 lines, but got them in with dbdiagram.io’s command-line tool.",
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
          "drawDB **looks like dbdiagram.io with a mouse**. Your tables are cards you can drag around, a list of them sits on the left, and a menu lets you change any column. If you’d rather type, open the text view and your old habits still work.",
        good: [
          "**Type one minute, click the next.** Both change the same diagram, and it’s the same text format dbdiagram.io uses. Type a new table and the ones you’ve arranged stay put.",
          "**Colors, groups and notes are free.** Color a table, gather several into an area or leave yourself a note, all without paying or signing in.",
          "**You can leave with working SQL.** Its PostgreSQL can rebuild your tables, keys and links. Check default values and indexes yourself. It also warns you about slips, such as a table with no primary key.",
        ],
        bad: [
          "**Your work lives in one browser.** Clear it and your diagrams can go too. Keep each diagram in one tab as well, because an older tab can save over newer changes.",
          "**Sharing is riskier than it looks.** A copy can go online the moment you open the Share window, and taking it down may not work. For a private design, send a file.",
          "**Check your SQL if you use MySQL.** There’s an open report of errors when a diagram starts as dbdiagram.io text and leaves as MySQL. It’s about columns with a set length, such as VARCHAR(50).",
        ],
        quotes: [
          {
            kind: "good",
            text: "…could not find a tool to do it that didn't have a ridiculous limit of 10 Tables on the Free Tier. But this Project does it astoundingly well",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/tomellm.bsky.social/post/3lnvj3wjbxk2l",
          },
          {
            kind: "good",
            text: "I'm really enjoying its simplicity. It is lightweight, looks great, and lets you export SQL scripts directly.",
            source: "LinkedIn, 2026",
            url: "https://www.linkedin.com/posts/jaci-turazzi-dba_drawdb-database-opensource-activity-7414330411679420416-9Agz",
          },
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
            a: "Yes. Save your diagram as DBML and dbdiagram.io will open it. We did this and every table and link arrived. Areas and sticky notes you add in drawDB don’t go with it.",
            sources: [
              [
                "drawDB’s export code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/utils/exportAs/dbml.js",
              ],
            ],
          },
          {
            q: "Can drawDB draw a database I already have?",
            a: "Yes. Open a SQL file, or follow drawDB’s instructions to run one read-only query and paste back the answer. Its makers say it never sees your password. Saved views get left out of a SQL file, so add those yourself.",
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
