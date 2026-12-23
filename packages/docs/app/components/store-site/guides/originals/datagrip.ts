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
      caption: "DataGrip breaks a query into steps, with the cost of each one.",
    },
  ],
  plans:
    "DataGrip is **free for non-commercial use**. For paid work, one person pays $109 for the first year, $87 for the second and $65 a year after that, or $10.90 a month. A company seat is $259 a year. JetBrains raises its prices on February 1, 2027. If you already pay for IntelliJ IDEA Ultimate, its database tools give you the same features. Prices checked December 2026.",
  choices: [
    [
      "Beekeeper Studio",
      "https://www.beekeeperstudio.io/",
      "for a calm window that keeps to your tables, your query and the answer. Diagrams and imports need a paid plan, and its maker asks larger organizations to buy a license",
    ],
    [
      "DbGate",
      "https://www.dbgate.io/",
      "for MongoDB and Redis beside your SQL databases, on your desktop or in a browser",
    ],
    [
      "pgAdmin",
      "https://www.pgadmin.org/",
      "for looking after PostgreSQL servers, with query plans drawn as a picture. It works with nothing else",
    ],
    [
      "HeidiSQL",
      "https://www.heidisql.com/",
      "for light, quick work on MySQL and MariaDB. It saves an edit as soon as you move to another row",
    ],
  ],
  guideLink: "Compare DataGrip alternatives",
  studies: [
    {
      kind: "images",
      id: "everyday-query",
      heading: "What does a day’s work look like in each app?",
      body: "Here’s an airline’s flight data in each app, with the routes ranked. **You get the same basic view everywhere: tables on the left, your query on top and the answer below.** What changes is how much surrounds it. Beekeeper Studio shows the least. DBeaver and pgAdmin show the most. HeidiSQL has a smaller MySQL copy, ranked by flights instead of revenue.",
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
      body: "The safest design holds your changes until you say so. DataGrip, DBeaver, Beekeeper Studio, DbGate and pgAdmin all do that, so a slip is easy to take back. **HeidiSQL is the exception: move to another row and your change is already in the database.** Take care with it on live data.",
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
      body: "A diagram is often the fastest way into a database you didn’t build. **DataGrip, DBeaver, DbGate and pgAdmin all draw one, and the last three do it for free.** Beekeeper Studio charges for diagrams, so its free edition lists each table’s structure instead. HeidiSQL has a table editor and no diagram.",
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
      body: "Databases can explain how they run a query, and these apps differ in how readable they make it. **pgAdmin gives the most help for free, because it draws the steps as a picture.** DataGrip and DBeaver show a tree with costs, and DataGrip can draw a diagram too. DbGate and Beekeeper Studio start with the database’s own text. Each picture explains its own query, so compare how easy they are to read.",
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
