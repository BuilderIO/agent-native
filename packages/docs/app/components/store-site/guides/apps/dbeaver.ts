import { clipSlide, dbeaverErDiagram, dbeaverFerries } from "../clips";
import { datagripPerformance } from "../datagrip-performance";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dbeaver: AppGuide = {
  id: "dbeaver",
  name: "DBeaver",
  path: "/apps/reviews/dbeaver/",
  title: "DBeaver review: Can it replace DataGrip or TablePlus?",
  description:
    "DBeaver Community is a free SQL editor that keeps several databases in one window. It draws links between tables and previews edits as SQL before they run. Renaming a column across queries needs care, and charts of query results are a paid extra.",
  edition: "Tested December 2026",
  choice: "A free, open-source alternative to DataGrip and TablePlus",
  reason:
    "DBeaver draws the links between tables and lets you check an edit before you save it. The window is busier than TablePlus, and DataGrip offers more help with changes across queries.",
  verdict: {
    intro:
      "**DBeaver Community** lets you explore several databases and edit SQL in one window for free. Charts of your query results cost extra.",
    good: [
      "**You can keep related tables open.** Check both sides of a join while you work on the query in a third tab. Free TablePlus stops at two tabs.",
      "**You can find your way around a new database.** DBeaver draws a line between related tables. On PostgreSQL you can also see the steps the database plans to take when it runs your query.",
      "**You can catch a mistake before you save.** In the SQL preview, SET shows the new value and WHERE identifies the row. You can check both before the change reaches the database.",
    ],
    bad: [
      "**The screen is busy.** Toolbars surround both the SQL editor and the results. If you like the space TablePlus leaves for your query, try hiding the buttons you rarely use.",
      "**Some familiar tools cost extra.** DBeaver lists charts of query results and MongoDB support in Lite, at $113 a year. Comparing the rows in two whole tables takes Enterprise, at $255 a year, or Ultimate.",
      "**Renaming a column takes more care.** JetBrains shows how DataGrip lists the queries a rename would affect. DBeaver 26.3.1 didn’t list ours in a SQLite test, so check your saved SQL for the old name.",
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
    clipSlide(dbeaverFerries),
  ],
  originalLead: "/store-preview/guides/datagrip/diagram-datagrip.webp",
  headline: "Will DBeaver feel familiar?",
  body: "**You can keep your query and its results in view together.** DBeaver gives each its own controls, so the window feels busier than TablePlus.",
  result:
    "The diagram is a good place to start with a database you don’t know. Follow the line between two tables and you can see which columns to use in a join.",
  snag: "If you usually turn the result into a chart, TablePlus puts that option beside the grid. DBeaver reserves charts of query results for its paid editions.",
  comparison: "Features",
  tradeoff:
    "**DBeaver Community shows where two database schemas differ.** To generate the SQL that makes them match, you need Enterprise or Ultimate.\n\nThose editions can also check whether two tables hold the same rows. DataGrip includes both tools.",
  performance: datagripPerformance.summary,
  compatibility: {
    heading: "Can I bring my SQL files and connections over?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "The grade covers only opening SQL files. You can keep using your current app while you set up connections in DBeaver.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Saved SQL files",
          cells: [
            { status: "verified", text: "10 of 10 opened" },
            "DBeaver opened all ten files. We didn’t connect to a database or run the SQL.",
          ],
        },
        {
          app: "DataGrip project",
          cells: [
            { status: "partial", text: "Connection details imported" },
            "**You’ll need to enter passwords and set up SSH tunnels again.** DBeaver kept the host and username from our sample project files.",
          ],
        },
        {
          app: "TablePlus connections",
          cells: [
            {
              status: "missing",
              text: "Not on the import list",
              source:
                "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
            },
            "Plan to set up those connections again in DBeaver.",
          ],
        },
        {
          app: "Saved SQL after a column rename",
          cells: [
            { status: "missing", text: "Didn’t list the affected queries" },
            "**Search your saved SQL for the old name.** DBeaver previewed the column change but didn’t flag the queries it would break. The error surfaced only when the queries ran.",
          ],
        },
      ],
    },
    body: "**Keep your DataGrip project folder** if you want to import its connections.",
    evidence: {
      label: "How DBeaver imports connections",
      href: "https://github.com/dbeaver/dbeaver/wiki/How-to-import-Connections-from-External-Tools",
    },
  },
  takeaway:
    "**Switch to DBeaver Community** if you need more than two tabs for everyday queries and edits, or want a free way to explore databases at work.\n\n**Keep DataGrip** if you often rename columns across queries or compare whole tables. It’s free for non-commercial use.\n\n**Keep TablePlus** if you like its simpler layout or often turn query results into charts.",
  feedback:
    "This review covers DBeaver Community for Mac. We used the makers’ documentation for project imports, comparison tools, SQL suggestions, toolbar settings and AI chat.",
  method: [
    [
      "We opened 10 published SQL files in DBeaver Community 26.3.1 on Linux and checked the editor tabs and the file-open log.\n\nOn a Mac, DBeaver 26.3.1 imported two connections from DataGrip project files we wrote by hand.\n\nWe renamed a column in DBeaver Community 26.3.1 with two saved scripts connected to SQLite. The preview showed only the ALTER TABLE statement. Neither script highlighted the old name.",
    ],
    [
      "We checked how version 26.3.1 displayed 50,000 rows after we raised the limit from 200. We measured one pause with PostgreSQL and two with SQLite.\n\nThe waits were about 20 seconds with PostgreSQL and about eight with SQLite.",
    ],
    [
      "The feature comparison uses DataGrip as the reference. Most of DBeaver’s user feedback comes from Hacker News.",
    ],
    [
      "Features that require a separate paid edition earn no points. DBeaver Community gets half credit for comparing data because the Compare results mod checks only the rows loaded in two open results.",
    ],
  ],
  original: "datagrip",
  studies: {
    "everyday-query": {
      heading: "How does DBeaver handle large query results?",
      body: "**You can read the results without leaving the SQL editor.** DBeaver can suggest table and column names as you type.\n\n**Larger results made the editor pause.** When we raised the row limit, DBeaver stalled on both PostgreSQL and SQLite, then recovered on its own. Filtering the query first reduces how much it has to load.",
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
        ...creditParts([works.airlines]),
        ". Single runs, not a comparison.",
      ],
    },
    "fixing-data": {
      clipFirst: true,
      clip: {
        src: "/store-preview/dbeaver-preview-sql.mp4?v=b53ccef224",
        width: 1280,
        height: 800,
        poster: "/store-preview/dbeaver-preview-sql.webp?v=15487ef250",
        caption:
          "Preview Changes shows the SQL that would mark flight 104 as Delayed. The change hasn’t run.",
        alt: "DBeaver previews an UPDATE for flight 104 with the Execute button still available.",
      },
      heading: "Can I check a database edit before it goes live?",
      body: "**You can read the SQL behind a changed cell before you save it.** DataGrip and TablePlus also hold table edits until you submit them.\n\nCheck the connection type before editing live data. DBeaver lists two safeguards for Production connections. It marks them in red and asks you to confirm changes.\n\nOne person who works this way says, “I sorta stopped making unrecoverable mistakes.”",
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
      body: "**DBeaver shows which columns connect two tables, so you can see how to join them.** DataGrip and TablePlus draw those links too.",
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
      credit: [...creditParts([works.airlines])],
      clip: dbeaverErDiagram,
    },
    "slow-query": {
      heading: "Can DBeaver tell me why a query is slow?",
      body: "**DBeaver shows which steps PostgreSQL expects to cost the most.** These are estimates, so the plan tells you where to investigate.\n\nDataGrip shows a similar tree, while a visual query plan is still an open request in TablePlus. DBeaver reserves SQL Server and ClickHouse plans for paid editions.",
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
        ...creditParts([works.airlines]),
        ". Two different queries, so don’t compare the numbers.",
      ],
    },
  },
  notes: {
    "browse-tables":
      "Both let you sort and filter without writing SQL. In DataGrip, use the arrows in the header to sort and a cell’s Filter by menu to search the whole table. The header filter searches only loaded rows, which meant 500 in our example.",
    completion:
      "DataGrip and DBeaver both suggest tables, columns and keywords.",
    "pending-edits":
      "Both let you inspect the SQL behind a cell edit before saving it.",
    "manual-commit":
      "DataGrip and DBeaver both have a manual mode that keeps changes open until you commit them or roll them back.",
    "protect-production":
      "DataGrip and DBeaver both can make a connection read-only. DBeaver can also ask before each change.",
    "common-databases":
      "DataGrip and DBeaver both connect to all six. DBeaver does it for free.",
    "import-csv": "DataGrip and DBeaver both load a CSV into a table.",
    "export-text":
      "DataGrip and DBeaver both export a table or a query result.",
    "safe-rename":
      "DataGrip shows you where the old name appears before updating those references. Renaming an alias throughout a saved script is still an open request for DBeaver.",
    "join-completion":
      "DataGrip and DBeaver both can write the matching columns of a join from the links between your tables.",
    diagrams:
      "DataGrip and DBeaver both draw your tables and the links between them, and both can export the picture.",
    "query-plans":
      "DataGrip and DBeaver both show a tree with costs, and DataGrip can draw a diagram too. Free DBeaver leaves out plans for some databases, including SQL Server and ClickHouse.",
    "compare-data":
      "Comparing whole tables needs DBeaver Enterprise or Ultimate. For free DBeaver, the Compare results mod covers two open results, using only the rows already loaded.",
    "compare-structure":
      "DataGrip and DBeaver both list the differences. DataGrip also writes the script that makes them match, which DBeaver keeps for Enterprise and Ultimate.",
    "result-charts":
      "DBeaver’s charts for query results start with its paid Lite edition.",
    "export-excel":
      "DataGrip and DBeaver both save a table or a query result as an Excel file, and DBeaver does it for free.",
    "copy-tables":
      "DataGrip and DBeaver both can copy between two connections.",
    ssh: "DataGrip and DBeaver both reach a private database through an SSH tunnel.",
    backups:
      "DataGrip covers PostgreSQL and MySQL, using their own backup tools. DBeaver has its own list of supported databases.",
    git: "Free DBeaver needs an extension for Git. DataGrip has it built in.",
    "visual-query-builder":
      "It’s a long-standing request for DataGrip. DBeaver has one in Lite and higher editions.",
    plugins:
      "DataGrip and DBeaver both accept plug-ins. DBeaver’s come from the Eclipse world.",
    "scheduled-tasks":
      "DataGrip has no built-in scheduler for a query. DBeaver keeps its scheduler for Enterprise and Ultimate.",
    "ai-chat":
      "DataGrip’s assistant is a plug-in that needs a JetBrains AI plan, your own AI key or a model on your computer. Free DBeaver’s chat works with OpenAI, GitHub Copilot, or a model on your computer through Ollama.",
    "coding-agents":
      "DataGrip can let an agent such as Claude Code work through it. Free DBeaver does it through DataDam, an online service you sign in to. Doing it on your own computer is a paid feature.",
    mongodb: "DBeaver connects to MongoDB in Lite and higher editions.",
    "less-common-databases":
      "DataGrip connects to both with basic support. Free DBeaver lists both.",
    "postgres-debugger":
      "DataGrip has no PostgreSQL debugger. Free DBeaver needs an extension, and your server needs one too.",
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
      "**DBeaver Community opens both.** One user joined CSV and Excel files through DuckDB, while another had to refresh a SQLite connection to see changes.",
      "A user’s experience with SQLite",
      "https://news.ycombinator.com/item?id=45014439",
    ],
    [
      "Can I make DBeaver less cluttered?",
      "**Hide the toolbar buttons you don’t use.** Choose Customize Perspective in the Window menu.",
      "Customizing DBeaver’s toolbar",
      "https://github.com/dbeaver/dbeaver/wiki/Toolbar-Customization",
    ],
    [
      "Can DBeaver write SQL for me?",
      "**Yes, if you connect an AI service or a local model.** OpenAI, GitHub Copilot and Ollama are options for turning a question into SQL.",
      "DBeaver’s AI chat",
      "https://github.com/dbeaver/dbeaver/wiki/AI-chat",
    ],
    [
      "Can a coding assistant use DBeaver through MCP?",
      "**DBeaver Community connects through DataDam, an online service you sign in to.** DBeaver’s guide puts a local MCP server in the paid editions.",
      "DBeaver’s DataDam MCP guide",
      "https://github.com/dbeaver/dbeaver/wiki/DataDam-MCP",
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
      miss: "**A quicker start.** Waiting for DataGrip to open can be frustrating.",
      quotes: [
        {
          emphasis: "a pleasure to use",
          text: "Works well on Ubuntu and is a pleasure to use for my many SQL needs.",
          source: "Linux app store reviews, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/io.snapcraft.datagrip-UueDuFgOtZpJgI0RDYnfpRL0QVOV08si#673375",
        },
        {
          emphasis: "absolutely hate opening DataGrip",
          text: "But I absolutely hate opening DataGrip it feels like you're trying to start a crank car from the 40's.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50432528",
        },
      ],
    },
    {
      name: "TablePlus",
      love: "**A polished interface** that feels quick to use.",
      miss: "**More open tabs** in the free version.",
      quotes: [
        {
          emphasis: "Well designed and fast",
          text: "I've been using TablePlus for some years now and really like it. Well designed and fast.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36629497",
        },
        {
          emphasis: "the free version has annoying limitations",
          text: "the free version has annoying limitations (how many tabs you can open at the same time) but it’s more than enough if you’re just getting started.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36919915",
        },
      ],
    },
    {
      name: "DBeaver",
      love: "**Connecting to different databases** in one app.",
      miss: "**DBeaver can feel cluttered.** People complain about popups and too many clicks.",
      quotes: [
        {
          emphasis: "it's very solid",
          text: "Datagrip was and probably still is very powerful with top intellisense. Now I'm using DBeaver and it's very solid.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44078681",
        },
        {
          emphasis: "acts as a Swiss army knife",
          text: "DBeaver is somewhat clunky, yes, but for me that's a minor downside since it acts as a Swiss army knife, regardless of what DB I'm trying to access.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39665378",
        },
        {
          emphasis: "a million clicks to do basic things",
          text: "It takes a million clicks to do basic things",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37498810",
        },
        {
          emphasis: "cannot stop all the frustrating popups",
          text: "Absolutely cannot stop all the frustrating popups.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44162371",
        },
      ],
    },
  ],
};
