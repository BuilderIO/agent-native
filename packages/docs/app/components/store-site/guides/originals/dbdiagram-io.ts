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
      "**In a scripted browser test, drawDB imported a small PostgreSQL file sooner in all six rounds.** The median was 0.14 seconds in drawDB and 1.34 seconds in dbdiagram.io.",
    scope:
      "We imported the same two-table file six times in each web editor on one M4 Max.",
    method:
      "On December 20, 2026, we ran both websites in Chromium 159, alternating which went first. Our script started when it supplied the file, included the confirmation step and waited two animation frames after the diagram appeared.",
    limits:
      "We checked the drawing every 10 milliseconds. The times include the clicks our script made and the pauses in each app, so they don’t show how fast either app reads a file. We didn’t time the drawDB app from the Store.",
    evidence: "Test files and measurements",
    shortLabels: {
      "Import a two-table PostgreSQL file": "Import a file",
    },
  },
  studies: [
    {
      kind: "images",
      id: "typing-a-diagram",
      heading: "Can I keep typing my diagrams?",
      body: "Yes. **Both web editors draw tables as you type in DBML.** When we opened the airline diagram in drawDB, it kept the tables, links and header colors. In a separate file, notes on tables and columns came through, but table groups and sticky notes disappeared. Keep the original if you use them.",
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
      body: "**dbdiagram.io leaves more room for column names.** A line can disappear behind a table, but selecting it reveals its path. In drawDB, colors help you pick out related tables. Long names get cut short, and labels on the lines can overlap. We hid those labels in the View menu.",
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
      body: "**drawDB lets you copy SQL and save a picture without signing in.** dbdiagram.io lists both options on its free plan but asks you to sign in first. The SQL from drawDB’s web editor created the airline tables, keys and links in an empty PostgreSQL database. Try yours on an empty database too.",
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
