import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplus: OriginalGuide = {
  slug: "tableplus",
  name: "TablePlus",
  icon: "/store-preview/brands/tableplus.png",
  window: {
    src: "/store-preview/guides/tableplus/query-tableplus.webp",
    width: 2880,
    height: 1800,
    alt: "A query ranking airline routes by revenue in TablePlus, with its results below",
  },
  slides: [
    {
      src: "/store-preview/guides/tableplus/edit-tableplus.webp",
      alt: "A flight status changed to Delayed and highlighted in TablePlus.",
      caption:
        "TablePlus highlights a changed flight and waits for you to commit it.",
    },
    {
      src: "/store-preview/guides/tableplus/diagram-tableplus.webp",
      alt: "The tables of an airline database in TablePlus, with linked tables sharing a color.",
      caption: "TablePlus gives linked tables the same color in its diagram.",
    },
    {
      src: "/store-preview/guides/tableplus/chart-tableplus.webp",
      alt: "A bar chart of revenue by airline route in TablePlus.",
      caption:
        "TablePlus turns a result into a chart. These bars don’t start at zero, so read the axis before you compare them.",
    },
  ],
  plans:
    "A TablePlus license is **$99 once for one computer**, with a year of updates and use on two iPhones or iPads while those updates last. You keep the computer app after that, and another year of updates costs $59. The free version never expires, but it stops at two tabs, two windows, two filters and one dashboard, with no filters on Windows. Prices checked December 2026.",
  choices: [
    [
      "TablePro",
      "https://tablepro.app/",
      "for the closest thing to an open source TablePlus, on Mac, Linux, iPhone and iPad. It’s young, and charts need its paid plan",
    ],
    [
      "Sequel Ace",
      "https://sequel-ace.com/",
      "for MySQL and MariaDB on a Mac, with nothing to buy. It saves an edit as soon as you move to another row",
    ],
    [
      "Beekeeper Studio",
      "https://www.beekeeperstudio.io/",
      "for the same simple approach on Mac, Windows and Linux. Its free edition also stops at two filters, and its maker asks larger organizations to buy a license",
    ],
    [
      "DbGate",
      "https://www.dbgate.io/",
      "for MongoDB and Redis for free, or an app your team can open in a browser",
    ],
    [
      "HeidiSQL",
      "https://www.heidisql.com/",
      "for light, quick work on MySQL and MariaDB, mainly on Windows. It saves an edit as soon as you move to another row",
    ],
  ],
  guideLink: "Compare TablePlus alternatives",
  studies: [
    {
      kind: "images",
      id: "everyday-query",
      heading: "How close do the free apps feel to TablePlus?",
      body: "Here’s an airline’s flight data in each app, with the routes ranked. **TablePro looks most like TablePlus, and DBeaver looks least like it.** Beekeeper Studio is just as sparing with buttons. Sequel Ace and HeidiSQL have a smaller MySQL copy, ranked by flights instead of revenue.",
      images: [
        {
          label: "TablePlus",
          src: "/store-preview/guides/tableplus/query-tableplus.webp",
          alt: "Airline routes ranked by revenue in TablePlus",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/tableplus/query-dbeaver.webp",
          alt: "Airline routes ranked by revenue in DBeaver",
        },
        {
          label: "TablePro",
          src: "/store-preview/guides/tableplus/query-tablepro.webp",
          alt: "Airline routes ranked by revenue in TablePro",
        },
        {
          label: "Sequel Ace",
          src: "/store-preview/guides/tableplus/query-sequelace.webp",
          alt: "Airline routes ranked by number of flights in Sequel Ace",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/tableplus/query-beekeeper.webp",
          alt: "Airline routes ranked by revenue in Beekeeper Studio",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/tableplus/query-dbgate.webp",
          alt: "Airline routes ranked by revenue in DbGate",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/tableplus/query-heidisql.webp",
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
      heading: "Can I change data as safely as in TablePlus?",
      body: "TablePlus holds your changes until you commit them. That habit is worth keeping, and DBeaver, TablePro, Beekeeper Studio and DbGate all share it. **Sequel Ace and HeidiSQL don’t: move to another row and your change is already in the database.** Take care with them on live data.",
      images: [
        {
          label: "TablePlus",
          src: "/store-preview/guides/tableplus/edit-tableplus.webp",
          alt: "A changed flight waiting to be committed in TablePlus",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/tableplus/edit-dbeaver.webp",
          alt: "A changed flight waiting to be saved in DBeaver",
        },
        {
          label: "TablePro",
          src: "/store-preview/guides/tableplus/edit-tablepro.webp",
          alt: "A changed flight waiting to be saved in TablePro",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/tableplus/edit-beekeeper.webp",
          alt: "A changed flight waiting for Apply in Beekeeper Studio",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/tableplus/edit-dbgate.webp",
          alt: "A changed flight waiting to be saved in DbGate",
        },
        {
          label: "Sequel Ace",
          src: "/store-preview/guides/tableplus/edit-sequelace.webp",
          alt: "Sequel Ace after moving to another row, with the changed flight already saved",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/tableplus/edit-heidisql.webp",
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
      body: "TablePlus draws a diagram and lets you change tables from it. **DBeaver, TablePro and DbGate draw one for free.** Sequel Ace, Beekeeper Studio’s free edition and HeidiSQL list each table’s structure instead.",
      images: [
        {
          label: "TablePlus",
          src: "/store-preview/guides/tableplus/diagram-tableplus.webp",
          alt: "The airline database as a diagram in TablePlus",
        },
        {
          label: "DBeaver",
          src: "/store-preview/guides/tableplus/diagram-dbeaver.webp",
          alt: "The airline database as a diagram in DBeaver",
        },
        {
          label: "TablePro",
          src: "/store-preview/guides/tableplus/diagram-tablepro.webp",
          alt: "The airline database as a diagram in TablePro",
        },
        {
          label: "DbGate",
          src: "/store-preview/guides/tableplus/diagram-dbgate.webp",
          alt: "The airline database as a diagram in DbGate",
        },
        {
          label: "Sequel Ace",
          src: "/store-preview/guides/tableplus/structure-sequelace.webp",
          alt: "The links from the flights table listed in Sequel Ace",
        },
        {
          label: "Beekeeper Studio",
          src: "/store-preview/guides/tableplus/structure-beekeeper.webp",
          alt: "The columns of one table listed in Beekeeper Studio",
        },
        {
          label: "HeidiSQL",
          src: "/store-preview/guides/tableplus/structure-heidisql.webp",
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
  ],
};
