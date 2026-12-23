import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbeaver: AppGuide = {
  id: "dbeaver",
  name: "DBeaver",
  path: "/apps/reviews/dbeaver/",
  title: "DBeaver review: Can it replace DataGrip or TablePlus?",
  description:
    "DBeaver suits people who work with many kinds of database and want one free app. Keep DataGrip if you write SQL all day or often compare databases.",
  edition:
    "Tested December 2026 · DBeaver Community 26.3.1 · On a Mac, with PostgreSQL",
  choice: "A free, open source app for almost any SQL database",
  reason:
    "DBeaver gives you diagrams, query plans and careful editing without a subscription, across more kinds of database than most people will ever meet. The price is a crowded window.",
  verdict: {
    intro:
      "DBeaver is the app to have when you never know which database the next project will use. The free Community edition handles the daily work, and you can use it at your job without paying. You put up with a crowded window in return, and a few jobs cost extra.",
    good: [
      "**One app opens nearly every SQL database.** DBeaver connects to around a hundred kinds, so what you learn on PostgreSQL still helps when a client uses MySQL or Oracle. Unlike free TablePlus, it lets you open as many tabs as you like.",
      "**It helps you understand a database for free.** DBeaver draws a map of the tables and the links between them. It can also list the steps of a query with the cost of each, for PostgreSQL, MySQL and Oracle but not SQL Server.",
      "**It gives you a chance to catch a mistake.** Change a value and nothing reaches the database until you press Save. You can also read the SQL before it runs. Label your live database as Production on day one. New connections don’t ask before a change. Production ones do, and they wait for you to commit it.",
    ],
    bad: [
      "**The screen is busy.** Toolbars and panels surround every query, and people complain about popups too. You can hide the parts you never use, but don’t expect it to feel as calm as TablePlus.",
      "**A few jobs need a paid edition.** To open MongoDB or chart the answer to a query, you need Lite, at $113 a year. Checking whether two tables hold the same rows takes Enterprise, at $255. Free DBeaver can still show you how two databases are built differently. DataGrip’s single paid edition does all of this, so compare the two before you upgrade.",
      "**DataGrip helps more while you write SQL.** Both apps suggest names and finish joins. DataGrip can also rename a column in every place that uses it, and DBeaver has no match for that. It matters most if SQL fills your day.",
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
      caption: "DBeaver draws the airline’s tables and how they connect.",
    },
    {
      src: "/store-preview/guides/dbeaver/preview-dbeaver.webp",
      alt: "A window in DBeaver showing the SQL that will change one flight to Delayed.",
      caption: "DBeaver can show you the exact change before it’s made.",
    },
  ],
  originalLead: "/store-preview/guides/dbeaver/query-datagrip.webp",
  headline: "How does DBeaver feel next to DataGrip and TablePlus?",
  body: "You’ll know your way around. Your databases are on the left, your SQL is on top and the answer is below. **DBeaver puts far more buttons around them**, so give yourself a day or two to learn which ones to ignore. If you chose TablePlus for its tidy window, this will be the hardest part of moving.",
  result:
    "What you get in return is reach. One free app opens almost any SQL database, so a new job or client rarely means learning a new tool. Diagrams, query plans, imports and backups come with it.",
  snag: "DataGrip does more to help you write and tidy SQL. It can rename a column everywhere it’s used. In DBeaver, even renaming a nickname inside one script is still a request. Turning a query result into a chart and opening MongoDB both cost extra in DBeaver. DataGrip and TablePlus include them. Free DBeaver does have a dashboard with ready-made charts of how some databases are running. To chart your own data there, you write a query.",
  comparison: "Features",
  tradeoff:
    "DBeaver covers the daily jobs: writing queries, fixing rows, moving data in and out, and backing up. **The gaps are around the edges**: turning a result into a chart, MongoDB, and comparing the data in two tables. It can list how two databases differ in structure, but it won’t write the script that makes them match. If you need one of those often, compare prices before you upgrade. DataGrip has them all for $109 in the first year if you pay for it yourself, or $259 a year for a company seat. In DBeaver, comparing data takes the Enterprise edition, at $255 a year.",
  compatibility: {
    heading: "Can you bring your DataGrip or TablePlus setup to DBeaver?",
    body: "Your data doesn’t move. It stays in the database, so you can keep your old app open while you try DBeaver. **DBeaver can import your connections from DataGrip**: open File, then Import, and choose your DataGrip project. Passwords and SSH keys don’t come along, so have them ready. TablePlus isn’t on DBeaver’s import list, so you’d set those connections up again.",
    evidence: {
      label: "How DBeaver imports connections",
      href: "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    },
  },
  takeaway:
    "**Switch to DBeaver if your work jumps between different databases**, or if you’re paying for DataGrip and mostly look things up and fix the odd row. **Stay with DataGrip if you write SQL all day** or compare databases often. DataGrip is also free for personal projects. **Stay with TablePlus if you’d miss its calm window**, its charts or its iPhone app. If you use TablePlus for free and keep hitting its limit on open tabs, DBeaver has no such limit.",
  feedback:
    "This review covers DBeaver’s free Community edition. Most of DBeaver’s reports come from Hacker News. The rest come from Bluesky and Linux app store reviews. Speed isn’t graded. Compatibility doesn’t apply, because there are no files to compare.",
  original: "datagrip",
  studies: {
    "everyday-query": {
      heading: "Can DBeaver handle everyday queries?",
      body: "Yes. DBeaver suggests tables and columns as you type, and it can finish a join from the links between your tables. **DataGrip’s fans still praise its suggestions more than anything else**, so try your own longest query in DBeaver before you cancel.",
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
      body: "It helps a lot, once you tell it which database is live. A changed cell waits until you save, and you can read the SQL first. **Mark a connection as Production and DBeaver turns it red, asks before each change and waits for you to commit.** One person who works this way says, “I sorta stopped making unrecoverable mistakes.” What to watch: new connections start as Development, where Save changes the database without asking. Fix that before your first edit. DataGrip and TablePlus hold your edits back too. TablePlus can warn you or ask for a password first, and DataGrip can make a connection read-only.",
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
      body: "Yes, for free, and it’s a good reason to keep DBeaver around even if you work in something else. Open a database you didn’t build and DBeaver draws the tables with a line between the linked ones. **You can also make a diagram of just the tables you need**, add notes and save it as a picture. Do that for a big database, because one person found the full drawing falls apart at that size. DataGrip and TablePlus draw one too. TablePlus gives linked tables the same color.",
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
          alt: "The airline’s tables in TablePlus, with linked tables in one color.",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        "The report about big databases is ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=41251742",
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
    "slow-query": {
      heading: "Can DBeaver tell me why a query is slow?",
      body: "Partly. DBeaver breaks a query into steps and shows what each one costs, so you can look for the expensive one. **You have to spot it yourself.** The colored row in DBeaver’s picture is an index lookup, one of the cheapest steps, not the slow one. DataGrip gives you a similar list and can draw it as a diagram. TablePlus doesn’t have a view for this yet. Check your database first: free DBeaver does this for PostgreSQL, MySQL and Oracle, but not for SQL Server or ClickHouse.",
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
      "**Yes. DBeaver Community is open source and free for any use.** You’d only pay for extras: DBeaver Lite adds charts of query results, MongoDB and Redis for $113 a year, and Enterprise adds comparing data for $255. DataGrip costs $109 for your first year of paid work if you buy it yourself, or $259 a year for a company seat. On February 1, 2027, those rise to $119 and $285. A TablePlus license is $99 once for one computer.",
      "DBeaver’s editions and prices",
      "https://dbeaver.com/edition/",
    ],
    [
      "Can I use DBeaver with MongoDB or Redis?",
      "**Not in the free edition.** You’d need DBeaver Lite or above. DbGate opens both for free, and DataGrip and TablePlus include them.",
      "DbGate’s supported databases",
      "https://github.com/dbgate/dbgate#readme",
    ],
    [
      "Is DBeaver good for SQLite and DuckDB files?",
      "**It opens both for free, and people seem happier with it for DuckDB.** Several use the two together regularly, and one joins CSV and Excel files that way as if they were tables. With SQLite, one person uses DBeaver every day. Others say it doesn’t suit SQLite well: one finds opening one file after another awkward, and another has to refresh to see changes.",
      "One person on SQLite in DBeaver",
      "https://news.ycombinator.com/item?id=42240341",
    ],
    [
      "Can I make DBeaver less cluttered?",
      "**Yes. You can close the panels you don’t use and hide toolbar buttons.** Look for Customize Perspective in DBeaver’s Window menu. If it still feels like too much, Beekeeper Studio is a calmer free app for looking things up and fixing the odd row.",
      "Customizing DBeaver’s toolbar",
      "https://github.com/dbeaver/dbeaver/wiki/Toolbar-Customization",
    ],
    [
      "Can DBeaver write SQL for me?",
      "**Yes, if you connect an AI.** Free DBeaver has a chat that turns a plain question into SQL. It works with OpenAI, GitHub Copilot, or a model on your own computer through Ollama. The free edition forgets the chat when you close DBeaver.",
      "DBeaver’s AI chat",
      "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
    ],
    [
      "What can mods add to DBeaver?",
      "**Compare results finds the cells that changed between two results you have open.** It checks only the rows already loaded and needs a column with unique values, so it’s no match for DataGrip’s full comparison. Another mod, Copy Mermaid, turns your tables into a diagram you can paste into a README.",
      "Mods for DBeaver",
      "https://www.agent-native.com/apps/store/dbeaver/",
    ],
  ],
  reports: [
    {
      name: "DataGrip",
      love: "**DataGrip’s fans talk about its suggestions more than anything else.** Several keep paying for it after dropping JetBrains’ other apps.",
      miss: "**They wish DataGrip were lighter.** Many call it heavy, and a few mention slow starts, memory use or crashes.",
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
      love: "**People love how TablePlus looks and how quick it feels.** Many are glad they could pay once and keep it.",
      miss: "**The free version’s limits annoy some people**, starting with how few tabs they can open.",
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
      love: "**People like that one free app opens whatever database they’re given.** Several came from pgAdmin and stayed.",
      miss: "**DBeaver can feel cluttered.** People complain about popups, too many clicks and a dated look. A few also call it heavy or laggy, or run out of memory.",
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
