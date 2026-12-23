import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbdiagramIo: OriginalGuide = {
  slug: "dbdiagram-io",
  name: "dbdiagram.io",
  icon: "/store-preview/brands/dbdiagram-io.png",
  window: {
    src: "/store-preview/guides/dbdiagram-io/diagram-dbdiagram.webp",
    width: 2880,
    height: 1800,
    alt: "An airline database in dbdiagram.io, with its text on the left and the diagram on the right",
  },
  slides: [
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
  plans:
    "dbdiagram.io is **free for ten diagrams**, with one editor, private diagrams and any number of viewers. Personal Pro costs $14 a month, or $8 a month paid yearly. It adds unlimited diagrams, version history, password-protected links and editing with a few other people. Team costs $100 a month for three editors, or $75 a month paid yearly. Students, teachers and researchers can get Personal Pro free for a year. Prices checked December 2026.",
  choices: [],
  guideLink: "Compare dbdiagram.io alternatives",
  performance: {
    summary:
      "**drawDB imported a small PostgreSQL file sooner in all six rounds**, in about 0.14 seconds against 1.34. Growing the diagram from two tables to five took both about 0.56 seconds.",
    scope:
      "Two jobs in the web versions, six rounds each, on one M4 Max. These grades don’t count toward Overall for now.",
    method:
      "On December 20, 2026, we ran both websites in Chromium 159 and switched which one went first each round. The import time includes choosing the file and confirming the import. For the second job we pasted the same longer DBML text into both. Once the expected diagram appeared, our script waited two more animation frames before stopping the clock. For each job we divide the app’s median time by the faster median. We average those two ratios and divide 100 by the result.",
    limits:
      "We checked the drawing every 10 milliseconds, and the two apps were closer than that on the second job. The times include the clicks our script made and the pauses in each app, so they don’t show how fast either app reads a file. We didn’t time the drawDB app from the Store.",
    evidence: "Test files and measurements",
    shortLabels: {
      "Import a two-table PostgreSQL file": "Import a file",
      "Expand the diagram to five tables": "Add three tables",
    },
  },
  studies: [
    {
      kind: "images",
      id: "typing-a-diagram",
      heading: "Can I keep typing my diagrams?",
      body: "Yes. Save your DBML from dbdiagram.io, open it in drawDB and carry on. **Tables, most links, colors and notes on tables come across.** Table groups and sticky notes don’t, so add those again. drawDB has no single link for a many-to-many relationship, so you’ll need a table in between. In both apps, a new table appears in the diagram as you type it. You can go back, too: drawDB saves DBML that dbdiagram.io can open.",
      images: [
        {
          label: "dbdiagram.io",
          src: "/store-preview/guides/dbdiagram-io/code-dbdiagram.webp",
          alt: "A crew table typed into dbdiagram.io",
        },
        {
          label: "drawDB",
          src: "/store-preview/guides/dbdiagram-io/code-drawdb.webp",
          alt: "A crew table typed into drawDB",
        },
      ],
      credit: [
        "The airline is a simplified version of the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license.",
      ],
    },
    {
      kind: "images",
      id: "reading-the-diagram",
      heading: "Which diagram is easier to read?",
      body: "**It’s close, and both are easy to follow.** dbdiagram.io fits full column names, though a line can run behind a table. drawDB shortens long names but shows your table colors for free. It also labels every link, and those labels can overlap. We’ve hidden them here, with “Show relationship labels” in the View menu.",
      images: [
        {
          label: "dbdiagram.io",
          src: "/store-preview/guides/dbdiagram-io/diagram-dbdiagram.webp",
          alt: "The airline database as a diagram in dbdiagram.io",
        },
        {
          label: "drawDB",
          src: "/store-preview/guides/dbdiagram-io/diagram-drawdb.webp",
          alt: "The airline database as a diagram in drawDB",
        },
      ],
      credit: [
        "The airline is a simplified version of the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license.",
      ],
    },
    {
      kind: "images",
      id: "taking-work-out",
      heading: "Can I take my work with me?",
      body: "Both apps export SQL and pictures for free, but **dbdiagram.io asks you to sign in first and drawDB doesn’t**. drawDB shows you the SQL before you save it, and for PostgreSQL it keeps your tables, keys and links. Try any export on an empty database before you use it on a real one.",
      images: [
        {
          label: "drawDB, SQL",
          src: "/store-preview/guides/dbdiagram-io/sql-drawdb.webp",
          alt: "SQL for the airline database ready to export from drawDB",
        },
        {
          label: "drawDB, other formats",
          src: "/store-preview/guides/dbdiagram-io/export-drawdb.webp",
          alt: "drawDB’s export menu, with PNG, SVG, PDF, DBML, Mermaid and Markdown",
        },
      ],
      credit: [
        "The airline is a simplified version of the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license.",
      ],
    },
  ],
};
