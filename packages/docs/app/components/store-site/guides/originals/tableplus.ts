import { tableplusPerformance } from "../tableplus-performance";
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
      alt: "A TablePlus diagram with lines connecting the airline’s tables.",
      caption:
        "In TablePlus, follow the line from tickets to bookings to see how the two tables fit together.",
    },
    {
      src: "/store-preview/guides/tableplus/chart-tableplus.webp",
      alt: "A bar chart of revenue by airline route in TablePlus.",
      caption:
        "TablePlus turns a result into a chart. These bars don’t start at zero, so read the axis before you compare them.",
    },
  ],
  plans:
    "A one-time TablePlus license costs **$99 for one computer** and includes a year of updates. You can keep using the last version it covers. The free version allows two tabs, two windows and two advanced filters at a time. Prices checked December 2026.",
  choices: [
    [
      "TablePro",
      "https://tablepro.app/",
      "for a Mac app with a spare layout and a diagram of your tables",
    ],
    [
      "Sequel Ace",
      "https://sequel-ace.com/",
      "for MySQL on a Mac, if you’re comfortable saving an edit as you move to the next row",
    ],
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
      "HeidiSQL",
      "https://www.heidisql.com/",
      "for editing MySQL tables on Windows, where moving to the next row saves your change",
    ],
  ],
  guideLink: "Compare TablePlus alternatives",
  performance: tableplusPerformance,
  studies: [
    {
      kind: "images",
      id: "everyday-query",
      heading: "How close do the free apps feel to TablePlus?",
      body: "**TablePro looks closest to TablePlus.** On a Mac, both leave the space around your SQL almost empty. DBeaver Community fits more controls around the same query. Sequel Ace and HeidiSQL use a smaller MySQL copy of the airline database and rank routes by flights instead of revenue.",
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
      body: "**TablePlus and DBeaver Community both let you review a change before it reaches the database.** TablePro, Beekeeper Studio and DbGate also hold edits. In Sequel Ace and HeidiSQL, moving to the next row saves the change.",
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
      body: "**DBeaver Community, TablePro and DbGate draw the links between tables for free.** TablePlus also lets you edit the diagram, according to its guide. The Sequel Ace, Beekeeper Studio and HeidiSQL windows below show one table at a time.",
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
