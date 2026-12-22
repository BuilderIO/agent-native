import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIoAlternatives: AlternativesGuide = {
  slug: "dbdiagram-io",
  lead: "You type a few lines, and a map of your database appears. That’s why people love dbdiagram.io. Can a free, open source app do the same trick?",
  overview:
    "drawDB can. It reads the same text, draws as you type and also lets you build tables with the mouse. **What you give up is easy sharing.** dbdiagram.io is still the better home for a diagram that several people need to open.",
  original: {
    intro:
      "dbdiagram.io is a web editor where you describe a database in short, readable text and it draws the diagram.",
    unique:
      "**dbdiagram.io’s makers created the text format itself, called DBML.** The same text can open as a live diagram in VS Code or become a documentation site.",
    good: "**dbdiagram.io’s text is quick to learn and pleasant to read.** Click a link and it lights up, so you can trace it through a big diagram. Any number of people can view your work on the free plan.",
    bad: "**You need a dbdiagram.io account to save a picture or export anything.** Table groups, sticky notes and header colors cost money, and so does editing with someone else.",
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
  },
  apps: {
    drawdb: {
      intro:
        "drawDB is a free, open source database designer that lets you click, drag or type.",
      unique:
        "**drawDB lets you type and click on the same diagram.** Add a table in text, then change one of its columns from a menu.",
      good: "**You can design a whole database in drawDB without an account.** Bring in SQL or DBML, then take out SQL, pictures, a PDF or a Mermaid diagram. Groups, notes and colors are free. drawDB also points out mistakes, such as a table with no primary key.",
      bad: "**Free drawDB keeps your diagrams in one browser.** Clearing that browser’s data can erase them, so export a copy. Solo Pro keeps them online for $14 a month, or $12 a month paid yearly. Link labels can overlap on a busy diagram until you hide them.",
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
    },
  },
};
