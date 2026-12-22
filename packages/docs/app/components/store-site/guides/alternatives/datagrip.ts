import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagripAlternatives: AlternativesGuide = {
  slug: "datagrip",
  lead: "Can a free app take over from DataGrip without making your work worse? For many people, yes. No free app here puts comparing databases, charting results and opening MongoDB in one place, though, so what you’d miss depends on how often you do those things.",
  overview:
    "DBeaver is the closest free match, because **it covers nearly as much ground**: diagrams, query plans, safe editing and around a hundred kinds of database. If you want something simpler, Beekeeper Studio is calmer. DbGate adds MongoDB and Redis, pgAdmin goes deepest on PostgreSQL, and HeidiSQL is a light pick for MySQL.",
  original: {
    intro:
      "DataGrip is JetBrains’ paid database app, and it’s the one to keep if you write SQL for most of the day.",
    unique:
      "DataGrip **treats your SQL with the care of a code editor**. Rename a column and it finds the places that use the old name, shows you the list and updates them together.",
    good: "DataGrip **keeps the whole job in one app**. Table comparison, structure comparison, charts, diagrams and query plans all sit beside your queries. It also finishes joins for you from the links between your tables.",
    bad: "**DataGrip can feel heavy.** Some people mention slow starts or how much memory it uses. Paid work needs a subscription, though personal projects are free.",
    slides: [
      {
        src: "/store-preview/guides/datagrip/query-datagrip.webp",
        alt: "A query ranking airline routes by revenue in DataGrip, with 50 rows of results below it.",
        caption:
          "DataGrip keeps your tables, your query and the answer in one window.",
      },
      {
        src: "/store-preview/guides/datagrip/completion-datagrip.webp",
        alt: "DataGrip suggesting four matching columns while a condition is being typed.",
        caption: "DataGrip puts matching columns first as you type.",
      },
      {
        src: "/store-preview/guides/datagrip/edit-datagrip.webp",
        alt: "A flight status changed to Delayed and highlighted in DataGrip’s table editor.",
        caption:
          "DataGrip highlights a changed flight and waits for you to submit it.",
      },
      {
        src: "/store-preview/guides/datagrip/diagram-datagrip.webp",
        alt: "The tables of an airline database and the links between them, drawn by DataGrip.",
        caption:
          "DataGrip draws the airline database so you can see how its tables connect.",
      },
      {
        src: "/store-preview/guides/datagrip/plan-datagrip.webp",
        alt: "A query plan shown as a tree with costs in DataGrip.",
        caption:
          "DataGrip breaks a query into steps, with the cost of each one.",
      },
    ],
  },
  apps: {
    dbeaver: {
      intro:
        "DBeaver Community is a free, open source app that connects to around a hundred kinds of database.",
      unique:
        "**One free app reaches almost any SQL database.** If your work jumps between very different systems, you only have to learn DBeaver once.",
      good: "**Diagrams and query plans are free in DBeaver.** Your edits wait until you save them, and you can read the SQL first. It can finish a join as you type, and it asks before changing anything on a connection you mark as production.",
      bad: "**DBeaver’s screen is crowded**, and it takes time to learn which buttons matter. Charts and MongoDB start with the Lite edition at $113 a year. DBeaver compares the structure of two databases for free, but comparing their rows needs Enterprise at $255 a year.",
      slides: [
        {
          src: "/store-preview/guides/datagrip/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
          caption:
            "DBeaver shows more buttons around the same query and answer.",
        },
        {
          src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
          caption:
            "DBeaver’s free diagram shows how the airline tables connect.",
        },
        {
          src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
          caption: "DBeaver marks a changed flight and waits for Save.",
        },
        {
          src: "/store-preview/guides/datagrip/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
          caption:
            "DBeaver can show you the exact SQL before a change is saved.",
        },
        {
          src: "/store-preview/guides/datagrip/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
          caption:
            "DBeaver lists the steps of a query and what each one costs.",
        },
      ],
    },
  },
};
