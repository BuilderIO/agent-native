import { datagripPerformance } from "../datagrip-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const datagrip: OriginalGuide = {
  slug: "datagrip",
  name: "DataGrip",
  icon: "/store-preview/brands/datagrip.png",
  window: {
    src: "/store-preview/guides/datagrip/query-datagrip.webp",
    width: 2880,
    height: 1800,
    alt: "A query ranking airline routes by revenue in DataGrip, with its results below",
  },
  slides: [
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
        "DataGrip shows the steps in a query plan and what the database expects each to cost.",
    },
  ],
  plans:
    "DataGrip is **free for non-commercial use**. For commercial work, an individual subscription costs $109 for the first year, $87 for the second and $65 a year after that, or $10.90 a month. JetBrains announced new prices starting February 1, 2027. Prices checked December 2026.",
  choices: [
    [
      "Beekeeper Studio",
      "https://www.beekeeperstudio.io/",
      "for a simple view of your query and the rows it returns",
    ],
    [
      "DbGate",
      "https://github.com/dbgate/dbgate#readme",
      "for working with MongoDB and SQL databases in one free app, according to DbGate’s list of supported databases",
    ],
    [
      "pgAdmin",
      "https://www.pgadmin.org/",
      "for a picture of how PostgreSQL runs a query",
    ],
    [
      "HeidiSQL",
      "https://www.heidisql.com/",
      "for editing MySQL tables, if you’re comfortable saving a change as you move to the next row",
    ],
  ],
  guideLink: "Compare DataGrip alternatives",
  performance: datagripPerformance,
  studies: [
    {
      kind: "images",
      id: "everyday-query",
      heading: "What does a day’s work look like in each app?",
      body: "**You can keep the tables, the SQL and the result in sight together.** On a Mac, DataGrip and DBeaver Community both put the query above the rows it returns. Beekeeper Studio leaves more space around them. The HeidiSQL example uses a smaller MySQL copy and ranks routes by flights instead of revenue.",
      images: [
        {
          label: "DataGrip",
          src: "/store-preview/guides/datagrip/query-datagrip.webp",
          alt: "Airline routes ranked by revenue in DataGrip",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/datagrip/query-dbeaver.webp",
          alt: "Airline routes ranked by revenue in DBeaver",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/datagrip/query-beekeeper.webp",
          alt: "Airline routes ranked by revenue in Beekeeper Studio",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/datagrip/query-dbgate.webp",
          alt: "Airline routes ranked by revenue in DbGate",
        },
        {
          label: "pgAdmin",
          src: "/store-preview/guides/datagrip/query-pgadmin.webp",
          alt: "Airline routes ranked by revenue in pgAdmin",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/datagrip/query-heidisql.webp",
          alt: "Airline routes ranked by number of flights in HeidiSQL",
        },
      ],
      credit: [
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
    {
      kind: "images",
      id: "fixing-data",
      heading: "Can I fix data without breaking anything?",
      body: "**DataGrip and DBeaver Community give you a chance to catch a slip.** Change a flight status in the table and the edit stays highlighted until you submit or save it. Beekeeper Studio, DbGate and pgAdmin also hold edits. In HeidiSQL, moving to another row saves the change.",
      images: [
        {
          label: "DataGrip",
          src: "/store-preview/guides/datagrip/edit-datagrip.webp",
          alt: "A changed flight waiting to be submitted in DataGrip",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/datagrip/edit-dbeaver.webp",
          alt: "A changed flight waiting to be saved in DBeaver",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/datagrip/edit-beekeeper.webp",
          alt: "A changed flight waiting for Apply in Beekeeper Studio",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/datagrip/edit-dbgate.webp",
          alt: "A changed flight waiting to be saved in DbGate",
        },
        {
          label: "pgAdmin",
          src: "/store-preview/guides/datagrip/edit-pgadmin.webp",
          alt: "A changed flight waiting to be saved in pgAdmin",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/datagrip/edit-heidisql.webp",
          alt: "A changed flight in HeidiSQL, just before moving to the next row saves it",
        },
      ],
      credit: [
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
    {
      kind: "images",
      id: "database-diagram",
      heading: "Can I see how my database fits together?",
      body: "**Start with a diagram when you inherit a database.** DataGrip, DBeaver Community, DbGate and pgAdmin draw lines between related tables. The free Beekeeper Studio and HeidiSQL windows below show the columns of a single table instead.",
      images: [
        {
          label: "DataGrip",
          src: "/store-preview/guides/datagrip/diagram-datagrip.webp",
          alt: "The airline database as a diagram in DataGrip",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/datagrip/diagram-dbeaver.webp",
          alt: "The airline database as a diagram in DBeaver",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/datagrip/diagram-dbgate.webp",
          alt: "The airline database as a diagram in DbGate",
        },
        {
          label: "pgAdmin",
          src: "/store-preview/guides/datagrip/diagram-pgadmin.webp",
          alt: "The airline database as a diagram in pgAdmin",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/datagrip/structure-beekeeper.webp",
          alt: "The columns of one table listed in Beekeeper Studio",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/datagrip/structure-heidisql.webp",
          alt: "The flights table open in HeidiSQL’s table editor",
        },
      ],
      credit: [
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
    {
      kind: "images",
      id: "slow-query",
      heading: "Can I find out why a query is slow?",
      body: "**DataGrip and DBeaver Community show a query plan as a tree.** The estimates beside each step help you decide where to investigate. pgAdmin draws a diagram, while DbGate and Beekeeper Studio show the plan as text. The queries differ, so use these pictures to compare the views, not the costs.",
      images: [
        {
          label: "DataGrip",
          src: "/store-preview/guides/datagrip/plan-datagrip.webp",
          alt: "A query plan as a tree in DataGrip",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/datagrip/plan-dbeaver.webp",
          alt: "A query plan as a tree in DBeaver",
        },
        {
          label: "pgAdmin",
          src: "/store-preview/guides/datagrip/plan-pgadmin.webp",
          alt: "A query plan drawn as connected steps in pgAdmin",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/datagrip/plan-dbgate.webp",
          alt: "A query plan as text in DbGate",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/datagrip/plan-beekeeper.webp",
          alt: "A query plan as text in Beekeeper Studio",
        },
      ],
      credit: [
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
  ],
};
