import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tableplusAlternatives: AlternativesGuide = {
  slug: "tableplus",
  lead: "TablePlus is easy to like. It’s quick, tidy and feels at home on a Mac. So why look elsewhere? Usually for one of three reasons: the free version’s limits, the price, or a wish for open source.",
  overview:
    "DBeaver gives you more depth than TablePlus for nothing, but **you’ll notice how much busier it is**. If the look and feel matter most, TablePro comes closest. Sequel Ace suits a Mac that only talks to MySQL. Beekeeper Studio is the simplest choice across Mac, Windows and Linux.",
  original: {
    intro:
      "TablePlus is a paid native app for Mac, Windows and Linux, with iPhone and iPad versions and a free edition that has limits.",
    unique:
      "TablePlus **goes wherever you do**, with apps for Mac, Windows, Linux, iPhone and iPad.",
    good: "**People who use TablePlus tend to love it.** It holds your changes until you approve them, charts results and gathers live charts on a board. You pay once and keep it.",
    bad: "**Free TablePlus allows only two tabs, two windows and two filters.** On Windows the free version has no filters at all. The app isn’t open source, and it doesn’t draw how a query runs.",
    slides: [
      {
        src: "/store-preview/guides/tableplus/query-tableplus.webp",
        alt: "A query ranking airline routes by revenue in TablePlus, with its results below.",
        caption:
          "TablePlus keeps the screen to your tables, your query and the answer.",
      },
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
  },
  apps: {
    dbeaver: {
      intro:
        "DBeaver Community is a free, open source app that connects to around a hundred kinds of database.",
      unique:
        "**DBeaver has no tab limit to buy your way out of.** Open as many tables and queries as you need, at home or at work.",
      good: "**DBeaver goes deeper than TablePlus for free.** It shows how a query runs as a tree with costs, draws full diagrams and reaches more kinds of database. Your edits still wait until you save them.",
      bad: "**DBeaver’s screen is far busier.** If you chose TablePlus for its looks, this will feel like a step back. MongoDB, Redis and charts from a query need a paid edition, and there’s no phone app.",
      slides: [
        {
          src: "/store-preview/guides/tableplus/query-dbeaver.webp",
          alt: "The same airline revenue query and its results in DBeaver.",
          caption:
            "DBeaver shows more buttons around the same query and answer.",
        },
        {
          src: "/store-preview/guides/tableplus/diagram-dbeaver.webp",
          alt: "The airline database drawn as a diagram in DBeaver.",
          caption:
            "DBeaver’s free diagram shows how the airline tables connect.",
        },
        {
          src: "/store-preview/guides/tableplus/edit-dbeaver.webp",
          alt: "A changed flight status highlighted in DBeaver’s table editor.",
          caption: "DBeaver marks a changed flight and waits for Save.",
        },
        {
          src: "/store-preview/guides/tableplus/preview-dbeaver.webp",
          alt: "A window in DBeaver showing the SQL for a pending change.",
          caption:
            "DBeaver can show you the exact SQL before a change is saved.",
        },
        {
          src: "/store-preview/guides/tableplus/plan-dbeaver.webp",
          alt: "A query plan shown as a tree with costs in DBeaver.",
          caption:
            "DBeaver lists the steps of a query and what each one costs. TablePlus has no picture like this.",
        },
      ],
    },
  },
};
