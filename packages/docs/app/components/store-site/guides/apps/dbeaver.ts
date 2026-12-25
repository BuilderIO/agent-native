import { datagripPerformance } from "../datagrip-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbeaver: AppGuide = {
  id: "dbeaver",
  name: "DBeaver",
  path: "/apps/reviews/dbeaver/",
  title: "DBeaver review: Can it replace DataGrip or TablePlus?",
  description:
    "DBeaver Community is a free SQL editor that keeps several databases in one window. It draws links between tables and previews edits as SQL before they run. Renaming a column across queries needs care, and charts of query results are a paid extra.",
  intro:
    "DBeaver Community has room for two tables and the query that joins them. That’s one tab more than free TablePlus allows. If you’re switching from DataGrip, what happens when you need to rename a column across several queries?",
  edition:
    "Tested December 2026 · DBeaver Community 26.3.1 · On a Mac, with PostgreSQL",
  choice: "A free, open source SQL editor for Mac, Windows and Linux",
  reason:
    "DBeaver draws the links between tables and lets you check an edit before you save it. The window is busier than TablePlus, and DataGrip offers more help with changes across queries.",
  verdict: {
    intro:
      "**Explore a PostgreSQL database, edit a row and read a query plan without leaving the app.** DBeaver Community does all three for free. The harder choice comes if you often change a database’s structure or turn query results into charts.",
    good: [
      "**You can keep related tables open.** Check both sides of a join while you work on the query in a third tab. Free TablePlus stops at two tabs.",
      "**You can find your way around a new database.** DBeaver draws a line between related tables. On PostgreSQL you can also see the steps the database plans to take when it runs your query.",
      "**You can catch a mistake before you save.** In the SQL preview, SET shows the new value and WHERE identifies the row. In the flight example, you can check both the new status and the flight ID before the change reaches the database.",
    ],
    bad: [
      "**The screen is busy.** Toolbars surround both the SQL editor and the results. If you like the space TablePlus leaves for your query, try hiding the buttons you rarely use.",
      "**Some familiar tools cost extra.** DBeaver lists charts of query results and MongoDB support in Lite, at $113 a year. Comparing the rows in two whole tables takes Enterprise, at $255 a year, or Ultimate.",
      "**Renaming a column takes more care.** JetBrains shows how DataGrip lists the queries a rename would affect. We couldn’t find an equivalent in DBeaver, so check your saved SQL for the old name.",
    ],
  },
  window: {
    src: "/store-preview/guides/dbeaver/query-dbeaver.webp",
    width: 2880,
    height: 1800,
    alt: "A query ranking airline routes by revenue in DBeaver, with its results below.",
  },
  slides: [
    {
      src: "/store-preview/guides/dbeaver/diagram-dbeaver.webp",
      alt: "Nine tables of an airline database in DBeaver, with lines between the linked ones.",
    },
    {
      src: "/store-preview/guides/dbeaver/preview-dbeaver.webp",
      alt: "A window in DBeaver showing the SQL that will change one flight to Delayed.",
    },
  ],
  originalLead: "/store-preview/guides/dbeaver/query-datagrip.webp",
  headline: "How does DBeaver feel next to DataGrip and TablePlus?",
  body: "**Your tables are on the left, your SQL is on top and the answer is below.** The difference is most obvious next to TablePlus. DBeaver gives the editor and the results grid separate rows of buttons.",
  result:
    "The diagram is a good place to start. Follow the line from bookings to tickets and you can see which columns to use in a join.",
  snag: "If you usually turn the result into a chart, TablePlus puts that option beside the grid. DBeaver reserves charts of query results for its paid editions.",
  comparison: "Features",
  tradeoff:
    "**Look closely at what you need to compare.** DBeaver’s guide says Community can show where two schemas differ. Generating a script to make them match or checking whether the tables hold the same rows requires Enterprise or Ultimate. JetBrains documents both tools in DataGrip.",
  performance: datagripPerformance.summary,
  compatibility: {
    heading: "Can you bring your DataGrip or TablePlus setup to DBeaver?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your data stays in the database, so DBeaver can run alongside your current app until the connections are set up.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DataGrip project",
          cells: [
            { status: "partial", text: "Listed in DBeaver’s import guide" },
            "The guide covers connections. You’ll need to supply passwords and SSH keys separately. We haven’t tried the import.",
          ],
        },
        {
          app: "TablePlus connections",
          cells: [
            { status: "unknown", text: "Not on the import list" },
            "Plan to set up those connections again in DBeaver.",
          ],
        },
        {
          app: "Saved SQL after a column rename",
          cells: [
            { status: "unknown", text: "No affected-queries list found" },
            "Search your saved SQL for the old name yourself.",
          ],
        },
      ],
    },
    body: "**To bring in a DataGrip project**, choose File, then Import, and select the project folder.",
    evidence: {
      label: "How DBeaver imports connections",
      href: "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    },
  },
  takeaway:
    "**Switch to DBeaver Community** if you need more than two tabs for everyday queries and edits, or want a free way to explore databases at work.\n\n**Keep DataGrip** if you often rename columns across queries or compare whole tables. It’s free for non-commercial use.\n\n**Keep TablePlus** if you like its simpler layout or often turn query results into charts.",
  feedback:
    "This review covers DBeaver Community for Mac. We checked how version 26.3.1 displayed 50,000 rows after we raised the limit from 200. We measured one pause with PostgreSQL and two with SQLite. The feature comparison uses DataGrip as the reference. Most of DBeaver’s user feedback comes from Hacker News.",
  method: [
    [
      "DBeaver’s Features and Overall grades both went from a C to a B because we now give half a point for features its maker sells in paid editions. The free version didn’t change.",
    ],
  ],
  original: "datagrip",
  studies: {
    "everyday-query": {
      heading: "Can DBeaver handle everyday queries?",
      body: "Yes. **You can keep your query and the rows it returns in view together.** In the Mac app, you can read the top routes by revenue without leaving the SQL editor. DBeaver’s guide explains how to get suggestions for table and column names as you type. **Showing 50,000 rows can pause the app.** After we raised the row limit from its usual 200, DBeaver paused for about 20 seconds with PostgreSQL and about eight with SQLite, then recovered on its own. Raise the limit only as far as you need.",
      images: [
        {
          label: "DBeaver",
          src: "/store-preview/guides/dbeaver/query-dbeaver.webp",
          alt: "Airline routes ranked by revenue in DBeaver.",
          width: 2880,
          height: 1800,
        },
        {
          label: "DataGrip",
          src: "/store-preview/guides/dbeaver/query-datagrip.webp",
          alt: "The same routes ranked by revenue in DataGrip.",
          width: 2880,
          height: 1800,
        },
        {
          label: "TablePlus",
          src: "/store-preview/guides/dbeaver/query-tableplus.webp",
          alt: "The same routes ranked by revenue in TablePlus.",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
        " The times in the pictures are single runs, not a comparison.",
      ],
    },
    "fixing-data": {
      heading: "Can DBeaver stop me breaking live data?",
      body: "It helps a lot, once you tell it which database is live. A changed cell waits until you save, and you can read the SQL first. **DBeaver’s guide says the Production setting marks the connection in red and asks you to confirm changes.** One person who works this way says, “I sorta stopped making unrecoverable mistakes.” Check the connection type before you edit live data. DataGrip and TablePlus also hold table edits until you submit them.",
      images: [
        {
          label: "DBeaver, a change waiting",
          src: "/store-preview/guides/dbeaver/edit-dbeaver.webp",
          alt: "A flight changed to Delayed in DBeaver, not saved yet.",
          width: 2880,
          height: 1800,
        },
        {
          label: "DBeaver, the SQL first",
          src: "/store-preview/guides/dbeaver/preview-dbeaver.webp",
          alt: "The SQL for the same change in DBeaver, before it runs.",
          width: 2880,
          height: 1800,
        },
        {
          label: "DataGrip",
          src: "/store-preview/guides/dbeaver/edit-datagrip.webp",
          alt: "A flight changed to Delayed in DataGrip, not submitted yet.",
          width: 2880,
          height: 1800,
        },
        {
          label: "TablePlus",
          src: "/store-preview/guides/dbeaver/edit-tableplus.webp",
          alt: "A flight changed to Delayed in TablePlus, not committed yet.",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        "The quote is from ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=36735789",
        },
        ". The Production and Development settings are in ",
        {
          text: "DBeaver’s guide to connection types",
          href: "https://github.com/dbeaver/dbeaver/wiki/Connection-Types",
        },
        ". ",
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
    "database-diagram": {
      heading: "Can DBeaver show how my tables connect?",
      body: "Yes. **Follow the lines to see which columns connect two tables.** In the airline database, tickets link back to bookings. That gives you the columns to use when you join those tables. DataGrip and TablePlus draw those links too.",
      images: [
        {
          label: "DBeaver",
          src: "/store-preview/guides/dbeaver/diagram-dbeaver.webp",
          alt: "The airline’s tables and their links in DBeaver.",
          width: 2880,
          height: 1800,
        },
        {
          label: "DataGrip",
          src: "/store-preview/guides/dbeaver/diagram-datagrip.webp",
          alt: "The airline’s tables and their links in DataGrip.",
          width: 2880,
          height: 1800,
        },
        {
          label: "TablePlus",
          src: "/store-preview/guides/dbeaver/diagram-tableplus.webp",
          alt: "A TablePlus diagram with lines connecting the airline’s tables.",
          width: 2880,
          height: 1800,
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
    "slow-query": {
      heading: "Can DBeaver tell me why a query is slow?",
      body: "DBeaver shows the plan PostgreSQL intends to use. **The costs beside the steps are estimates.** Use them to decide where to investigate. DataGrip shows a similar tree. A visual query plan is still an open request in TablePlus. DBeaver’s guide says SQL Server and ClickHouse plans require a paid edition.",
      images: [
        {
          label: "DBeaver",
          src: "/store-preview/guides/dbeaver/plan-dbeaver.webp",
          alt: "The steps of a query and their costs in DBeaver.",
          width: 2880,
          height: 1800,
        },
        {
          label: "DataGrip",
          src: "/store-preview/guides/dbeaver/plan-datagrip.webp",
          alt: "The steps of another query and their costs in DataGrip.",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        "The pictures explain two different queries, so the numbers can’t be compared. ",
        "The airline is the Airlines demo database by ",
        {
          text: "Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", used under the MIT license. Its passengers are invented.",
      ],
    },
  },
  stories: [],
  questions: [
    [
      "Is DBeaver really free for work?",
      "**Yes. DBeaver Community is free and open source, including for commercial use.** The paid editions add tools such as charts of query results. You can keep using Community without a subscription.",
      "DBeaver’s editions and prices",
      "https://dbeaver.com/edition/",
    ],
    [
      "Can I use DBeaver with MongoDB or Redis?",
      "**DBeaver lists both in Lite and higher editions.** If you use MongoDB in DataGrip or either database in TablePlus, allow for a paid DBeaver license before switching.",
      "DBeaver’s editions",
      "https://dbeaver.com/edition/",
    ],
    [
      "Is DBeaver good for SQLite and DuckDB files?",
      "**DBeaver Community opens both.** One user describes connecting to DuckDB to join CSV and Excel files with SQL. For SQLite, one user reports having to refresh the connection to see changes.",
      "A user’s experience with SQLite",
      "https://news.ycombinator.com/item?id=45014439",
    ],
    [
      "Can I make DBeaver less cluttered?",
      "**Yes. You can hide toolbar buttons you don’t use.** DBeaver’s guide shows where to find Customize Perspective in the Window menu.",
      "Customizing DBeaver’s toolbar",
      "https://github.com/dbeaver/dbeaver/wiki/Toolbar-Customization",
    ],
    [
      "Can DBeaver write SQL for me?",
      "**Yes, if you connect an AI service or a local model.** DBeaver’s guide lists OpenAI, GitHub Copilot and Ollama as options for turning a question into SQL.",
      "DBeaver’s AI chat",
      "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
    ],
    [
      "What can mods add to DBeaver?",
      "**Compare results shows what changed between two open results.** It checks only the rows already loaded. Choose a column with unique values and no nulls in either result. Copy Mermaid turns selected tables and their links into a diagram you can paste into a README.",
      "Mods for DBeaver",
      "https://www.agent-native.com/apps/store/dbeaver/",
    ],
  ],
  reports: [
    {
      name: "DataGrip",
      love: "**DataGrip gets praise for its SQL suggestions.**",
      miss: "**One user compares starting DataGrip to cranking an old car.**",
      quotes: [
        {
          text: "Switched from DBeaver to DataGrip and I couldn't be happier.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47326535",
        },
        {
          text: "But I absolutely hate opening DataGrip it feels like you're trying to start a crank car from the 40's.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50432528",
        },
      ],
    },
    {
      name: "TablePlus",
      love: "**One user praises TablePlus for its design and how fast it feels.**",
      miss: "**One user finds the free version’s tab limit annoying.**",
      quotes: [
        {
          text: "I've been using TablePlus for some years now and really like it. Well designed and fast.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36629497",
        },
        {
          text: "the free version has annoying limitations (how many tabs you can open at the same time) but it’s more than enough if you’re just getting started.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36919915",
        },
      ],
    },
    {
      name: "DBeaver",
      love: "**One user likes being able to connect to different databases in DBeaver.**",
      miss: "**DBeaver can feel cluttered.** People complain about popups and too many clicks.",
      quotes: [
        {
          text: "Datagrip was and probably still is very powerful with top intellisense. Now I'm using DBeaver and it's very solid.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44078681",
        },
        {
          text: "DBeaver is somewhat clunky, yes, but for me that's a minor downside since it acts as a Swiss army knife, regardless of what DB I'm trying to access.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39665378",
        },
        {
          text: "It takes a million clicks to do basic things",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37498810",
        },
        {
          text: "Absolutely cannot stop all the frustrating popups.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44162371",
        },
      ],
    },
  ],
};
