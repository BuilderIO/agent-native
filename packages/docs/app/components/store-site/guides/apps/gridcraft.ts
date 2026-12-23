import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gridcraft: AppGuide = {
  id: "gridcraft",
  name: "GridCraft",
  path: "/apps/reviews/gridcraft/",
  title: "GridCraft review: Can it replace Microsoft Excel in 2027?",
  description:
    "GridCraft is a free spreadsheet that looks and works like Excel. See how it handles formulas, PivotTables, charts, macros, big files and workbooks you send back to Excel.",
  edition:
    "Reviewed December 2026 · GridCraft 0.20.0 · Compared with Microsoft Excel for Mac",
  intro:
    "If you’re thinking of leaving Excel, the worry is probably one particular workbook. Here’s what GridCraft does with formulas, PivotTables, charts, macros and big files, and **what your colleagues will see when you send one back**.",
  choice: "A free, open-source alternative to Excel",
  reason:
    "GridCraft keeps Excel’s layout and saves Excel files, so there’s little to relearn. It’s young, and best for spreadsheets you keep yourself.",
  verdict: {
    intro:
      "GridCraft is **a comfortable place to keep your own budgets, lists and trackers**. We’d be slower to trust it with a polished report, or with a file other people depend on.",
    good: [
      "**You can start working right away.** The tabs, the Name Box and the formula bar are in their Excel places, so most of what you know still applies.",
      "**It aims well past adding up a column.** A GridCraft PivotTable gave the same totals as Excel’s. The documentation also lists Flash Fill to finish a column for you, and Goal Seek to work backward from an answer.",
      "**There’s no file to convert.** GridCraft opens and saves XLSX, and formulas we saved from its web version kept working in Excel.",
      "**It costs nothing and runs on Windows, Mac and Linux.** There’s a browser version too, and you can add mods, such as one that highlights what changed between two sheets.",
    ],
    bad: [
      "**Deleting filtered rows can destroy data.** GridCraft’s makers say the hidden rows go too. Don’t delete rows while a filter is on.",
      "**A workbook may not come back looking the same.** Text can turn invisible, tables can lose their colors, striped cells can turn black and some charts change type.",
      "**Saving needs some care.** AutoSave starts off. People report a CSV file that keeps asking to be saved, and a Mac app that sometimes won’t offer XLSX or closes during Save As. The version in our Store does save XLSX.",
      "**Team workbooks should stay in Excel.** GridCraft can’t run Excel macros, refresh Power Query or let two people type in one file.",
    ],
  },
  window: {
    src: "/store-preview/guides/excel/gridcraft-dashboard.webp",
    width: 1600,
    height: 1000,
    alt: "A sales dashboard with three charts and data bars open in GridCraft",
  },
  slides: [
    {
      src: "/store-preview/guides/excel/dash-gridcraft.webp",
      alt: "Microsoft’s Project Planner template open in GridCraft",
      caption:
        "In **GridCraft**, the planner’s bars cover the right periods. Stripes become solid colors, and # signs replace the numbers that don’t fit.",
    },
  ],
  pairs: {
    windows: [
      {
        src: "/store-preview/guides/excel/gridcraft-dashboard.webp",
        width: 1600,
        height: 1000,
        alt: "A sales dashboard with three charts and data bars open in GridCraft",
      },
      {
        src: "/store-preview/guides/excel/excel-dashboard.webp",
        width: 1600,
        height: 1000,
        alt: "The same sales dashboard open in Microsoft Excel",
      },
    ],
    slides: [
      {
        src: "/store-preview/guides/excel/dash-gridcraft.webp",
        alt: "Microsoft’s Project Planner template open in GridCraft",
        caption:
          "In **GridCraft**, the planner’s bars cover the right periods. Stripes become solid colors, and # signs replace the numbers that don’t fit.",
        width: 1600,
        height: 1000,
      },
      {
        src: "/store-preview/guides/excel/dash-excel.webp",
        alt: "Microsoft’s Project Planner template open in Microsoft Excel",
        caption:
          "In **Excel**, the same planner uses stripes to tell planned work from finished work, and every period number fits.",
        width: 1600,
        height: 1000,
      },
    ],
  },
  headline: "How much of your Excel habit carries over to GridCraft?",
  body: "Most of it. If you know where Conditional Formatting lives in Excel, **you know where it is in GridCraft**. Sheet tabs run along the bottom, and typing = in a cell starts a formula. You won’t find Copilot or OneDrive here. Files stay on your computer.",
  result:
    "An existing workbook is easy to recognize. In the sales dashboard above, the numbers, charts and growth arrows all come through. Look closer and the data bars are drawn to a different scale, some bold and italic text turns plain, and the pie chart changes color.",
  snag: "Fonts are the first thing you may notice. GridCraft often shows a substitute, so text gets wider and a narrow column can fill with # signs. The numbers are still there, and widening the column brings them back. The font list can also miss fonts you’ve installed.",
  comparison: "Features",
  tradeoff:
    "One person can do a lot in GridCraft: **formulas, filters, charts and PivotTables are all on its list**. What it lacks is the part of Excel that companies build on. There’s no Power Query to pull in fresh data each week, no live editing with colleagues and no way to run Excel’s macros.",
  stories: [
    {
      kind: "story",
      id: "formulas",
      heading: "Do your formulas work in GridCraft?",
      blocks: [
        {
          text: [
            "Almost certainly, if you use the everyday ones. **SUM, IF and COUNTIF work, and so does XLOOKUP,** which gave the same answer as Excel. GridCraft’s documentation lists other newer favorites too, including FILTER, UNIQUE and LET. It counts 505 of Excel’s 523 functions as working. The ones left out mostly fetch something from outside the workbook, such as STOCKHISTORY and WEBSERVICE. Python in Excel doesn’t run either.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              src: "/store-preview/guides/gridcraft/formula-gridcraft.webp",
              alt: "An XLOOKUP formula in GridCraft finding the price of a monitor arm in a short list",
              width: 2000,
              height: 780,
            },
            {
              label: "Microsoft Excel",
              src: "/store-preview/guides/gridcraft/formula-excel.webp",
              alt: "The same XLOOKUP formula in Microsoft Excel, with the same answer",
              width: 2000,
              height: 780,
            },
          ],
        },
        {
          text: [
            "Settings outside the US need care. People report that GridCraft reads numbers and dates stored as text the American way, **without any warning**. A German 107,689 becomes more than a hundred thousand instead of a hundred and seven, and 1/4 becomes January 4 instead of April 1. Formula names work in English only, so type SUM, not SUMME.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "GridCraft’s list of functions",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
        },
        " and ",
        {
          text: "the report on European numbers and dates",
          href: "https://github.com/storytold/gridcraft/issues/889",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "filters",
      heading: "Is it safe to sort and filter in GridCraft?",
      blocks: [
        {
          text: [
            "Looking is safe. Deleting isn’t. If you filter a list and delete the rows you can see, **GridCraft 0.20.0 also deletes the hidden rows in between**, according to its makers. Excel leaves those alone. Until that’s fixed, clear the filter before you delete anything. Sorting from the filter menu can do nothing at all, so check the order before you rely on it.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "the known problems GridCraft’s makers list for this version",
          href: "https://github.com/storytold/gridcraft/issues/4903",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "pivottables",
      heading: "Can GridCraft make PivotTables?",
      blocks: [
        {
          text: [
            "Yes, for a plain summary. **Our sales by region and month came out the same as in Excel, to the dollar.** Setting it up takes more steps. Excel groups dates by month for you. In GridCraft, ticking a date field adds the dates up as if they were amounts, so you have to move it to Columns and choose Group by Months. You do that from the field’s menu, because dragging doesn’t work in this version.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              src: "/store-preview/guides/gridcraft/pivot-gridcraft.webp",
              alt: "A PivotTable in GridCraft adding up sales by region and month, with the list of fields beside it",
              width: 2660,
              height: 1800,
            },
            {
              label: "Microsoft Excel",
              src: "/store-preview/guides/gridcraft/pivot-excel.webp",
              alt: "The same PivotTable in Microsoft Excel, with the same totals",
              width: 2660,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "GridCraft’s documentation also lists calculated fields and PivotCharts, but **no slicers for a PivotTable, calculated items or filters by value.** Be careful when a PivotTable has to go back to Excel. Ours opened there with the right numbers but without its dollar signs. GridCraft’s makers say **a saved one can lose fields or disappear**. A Distinct Count turns into a plain Count once someone refreshes it in Excel, so the total can go up while the data stays the same.",
          ],
        },
      ],
      credit: [
        "The sales list is made up. Sources: ",
        {
          text: "what its PivotTables can do",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
        },
        ", ",
        {
          text: "its PivotCharts",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
        },
        ", ",
        {
          text: "lost fields",
          href: "https://github.com/storytold/gridcraft/issues/1447",
        },
        ", ",
        {
          text: "known problems",
          href: "https://github.com/storytold/gridcraft/issues/4903",
        },
        " and ",
        {
          text: "the Distinct Count code",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/crates/xlsx/src/pivot.rs",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "charts",
      heading: "Will your Excel charts survive in GridCraft?",
      blocks: [
        {
          text: [
            "Columns, lines and pies usually will, though their colors can change. Check any pie, because one counted its own total as a slice while it was open in GridCraft. **The special types are the bigger risk.** A Pareto chart, which ranks problems from biggest to smallest, comes back as a histogram. The names of the problems disappear, and so does the point of the chart.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/gridcraft/chart-original.webp",
              alt: "A Pareto chart in Excel ranking sewing faults, with a line showing the running total",
              width: 2040,
              height: 1338,
            },
            {
              label: "GridCraft",
              detail: "saved, then opened in Excel",
              src: "/store-preview/guides/gridcraft/chart-gridcraft.webp",
              alt: "The same chart after a save in GridCraft, now three wide bars with number ranges instead of names",
              width: 1400,
              height: 960,
            },
          ],
        },
        {
          text: [
            "GridCraft’s documentation says you can build treemaps, funnels and waterfalls in it. You can’t set where an axis starts and ends, or add error bars. If a chart is going in front of a client, finish it in Excel.",
          ],
        },
      ],
      credit: [
        "The chart is from a Microsoft template. Source: ",
        {
          text: "GridCraft’s chart documentation",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "macros",
      heading: "What happens to your Excel macros in GridCraft?",
      blocks: [
        {
          text: [
            "They won’t run, and they may not survive. **The version in our Store saves XLSX files, which can’t hold macros**, so any buttons in the workbook stop working for everyone who gets your copy. GridCraft’s command-line tool did keep them, but we haven’t tested whether the desktop app does. GridCraft can record simple macros of its own, though it can’t read Excel’s. If a macro does real work for you, leave that workbook in Excel.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "GridCraft on file formats",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
        },
        " and ",
        {
          text: "on its own macros",
          href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/macros.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "big-files",
      heading: "Can GridCraft open a really big workbook?",
      blocks: [
        {
          text: [
            "Sometimes. One person opened a sheet with 8.4 million filled cells. But GridCraft’s makers warn that **large or formula-heavy files can take minutes or fail to open**. The size on disk won’t tell you much. A 74 MB workbook was refused because one sheet unpacks to over 512 MB, while a 100 MB one opened. Try your biggest file before you plan a move around it.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "the 8.4-million-cell workbook",
          href: "https://github.com/storytold/gridcraft/issues/5301",
        },
        ", ",
        {
          text: "the size limit",
          href: "https://github.com/storytold/gridcraft/issues/175",
        },
        " and ",
        {
          text: "known problems",
          href: "https://github.com/storytold/gridcraft/issues/4903",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "sending-back",
      heading: "What will a colleague see when you send a GridCraft file back?",
      blocks: [
        {
          text: [
            "The right numbers, but maybe not the right look. We changed one figure in this report and saved it from GridCraft’s web version, as we did for the other pictures here. **The blue table header is gone, and its white headings are now invisible on a white page.** The colors aren’t just hidden. They’re no longer in the file, so your colleague would have to add them again.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/gridcraft/report-original.webp",
              alt: "A quarterly sales report in Excel with a colored table and white headings",
              width: 1690,
              height: 1150,
            },
            {
              label: "GridCraft",
              detail: "saved, then opened in Excel",
              src: "/store-preview/guides/gridcraft/report-gridcraft.webp",
              alt: "The same report after a save in GridCraft, with the table colors and headings gone",
              width: 1690,
              height: 1150,
            },
          ],
        },
        {
          text: [
            "Plain tables aren’t immune. **GridCraft drops formatting that covers only part of a cell**, such as one colored word or a small raised number. In this Census Bureau table, that made every state name invisible, both in GridCraft and back in Excel. The names are still in the cells, so a dark text color should bring them back. Alabama’s 2020 figure differs only because we changed it.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/gridcraft/table-original.webp",
              alt: "A Census Bureau population table in Excel, with state names down the left side",
              width: 1464,
              height: 946,
            },
            {
              label: "GridCraft",
              detail: "saved, then opened in Excel",
              src: "/store-preview/guides/gridcraft/table-gridcraft.webp",
              alt: "The same table after a save in GridCraft, with the state names invisible",
              width: 1464,
              height: 946,
            },
          ],
        },
        {
          text: [
            "Patterned cells can go wrong as well. In this sales pipeline, light stripes that marked empty cells came back black. The funnel itself differs only because we changed a number. One person found whole columns of a cash-flow workbook had turned black for their colleagues.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              src: "/store-preview/guides/gridcraft/pipeline-original.webp",
              alt: "A sales pipeline in Excel with light striped cells in its table",
              width: 2010,
              height: 1090,
            },
            {
              label: "GridCraft",
              detail: "saved, then opened in Excel",
              src: "/store-preview/guides/gridcraft/pipeline-gridcraft.webp",
              alt: "The same pipeline after a save in GridCraft, with the striped cells turned black",
              width: 2010,
              height: 1090,
            },
          ],
        },
      ],
      credit: [
        "The report and pipeline are Microsoft templates. The table is from the US Census Bureau. The cash-flow workbook is from ",
        {
          text: "a bug report",
          href: "https://github.com/storytold/gridcraft/issues/4582",
        },
        ".",
      ],
    },
  ],
  performance:
    "On one workbook with 120,000 rows, GridCraft took 6.4 seconds to start and open the file, against 4.9 in Excel, and 2.7 to sort it, against 9.6. Recalculating, filtering and refreshing a PivotTable took it **1.7 to 1.9 seconds each**. Excel’s middle time for each of those was under 0.6 seconds. The speed grades also count LibreOffice Calc, which we timed on the same workbook.",
  compatibility: {
    heading: "Can GridCraft and Excel share the same files?",
    body: "They can, but **keep the original and open every copy in Excel before you send it.** Excel opened every workbook we saved from GridCraft’s web version without asking for repairs, yet many looked different there and others looked wrong in GridCraft itself. People do report trouble with pictures placed inside cells. Excel had to repair those workbooks or couldn’t open them, and one person lost every picture. Some PivotTables lose fields or disappear when GridCraft saves. GridCraft also drops slicers and timelines when it saves.",
    evidence: {
      label: "How we tested compatibility",
      href: "#scoring",
    },
  },
  takeaway:
    "**Switch to GridCraft if the spreadsheets are yours.** A household budget, a stock list or a project tracker will feel familiar on day one, and you can stop paying for Excel. Turn on AutoSave and keep a backup.\n\n**Stay with Excel if other people depend on the file.** That means macros, Power Query, several editors, very large workbooks, and anything you send back and forth with people on Excel. If you’re in between, try GridCraft on copies of your five most important workbooks and check them in Excel before you cancel.\n\n**Look at LibreOffice Calc too.** It covers more of what Excel does, and more workbooks passed our file test in Calc than in GridCraft. GridCraft’s advantage is that it looks and works more like Excel.",
  feedback:
    "Reports about GridCraft from Reddit, Hacker News, Bluesky, app reviews and blogs count as user feedback. Bug reports and its makers’ own Reddit community don’t, because each leans one way.",
  method: [
    [
      "GridCraft is one of the apps in our Store. We looked for the problems people report as well as what works. We opened 20 public workbooks in GridCraft’s web version, compared the first screen with Excel’s, changed one cell, saved, and opened the results in Excel for Mac. None needed repair, but nine looked different in Excel. Only 6 looked right in both apps, against 9 for LibreOffice Calc. In a separate test, someone else ran ",
      {
        text: "about 400 real workbooks",
        href: "https://github.com/storytold/gridcraft/issues/891",
      },
      " through GridCraft’s command-line tool. None needed repair, though about a third changed in some way. We built the same PivotTable and XLOOKUP in Excel and in GridCraft’s Mac app. Everyday formulas, ordinary charts, opening and saving Excel files, and what happens to macros were checked in use too. We haven’t used Flash Fill or Goal Seek. Lost PivotTable fields, problems with sorting from the filter menu and deleting filtered rows, live editing, Power Query and desktop app problems come from GridCraft’s documentation and public reports, linked beside each section. The speed test used GridCraft’s Mac app, not the web version in our Store.",
    ],
  ],
  activity:
    "GridCraft’s first public release was in October 2026, so there’s only one full month to look at. It’s still changing often, so check what’s new before you update in the middle of important work.",
  original: "excel",
  studies: {},
  questions: [
    [
      "Is GridCraft really free?",
      "**Yes, for work as well as home.** GridCraft is open source, with no subscription for the spreadsheet itself. Its makers sell optional AI credits from $8 a month, billed yearly. Excel costs $9.99 a month with Microsoft 365 Personal, or nothing if the web version is enough for you.",
      "See the prices for AI credits",
      "https://getartcraft.com/pricing",
    ],
    [
      "Can GridCraft open password-protected and old XLS files?",
      "**Yes, but the copy you save is different.** A protected workbook opens with its password and is saved without one, so add it again in Excel before you share anything private. GridCraft’s documentation says an old XLS file opens without its charts, pictures and comments, and saves as XLSX.",
      "GridCraft’s supported formats",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Does GridCraft turn codes into dates?",
      "**Sometimes.** Type 1-2 and you get a date, as in Excel. MAR1 stays as you typed it. 00123 becomes 123. Start with an apostrophe and GridCraft leaves the code alone. That won’t help when you open a CSV file, so check any codes in it first.",
      "How to stop Excel doing it",
      "https://support.microsoft.com/en-us/excel/set-automatic-data-conversions",
    ],
    [
      "Will I lose work if GridCraft crashes?",
      "**You could.** GridCraft has AutoSave, but it starts off and needs a file you’ve already saved as XLSX. In October, one person lost work when it closed without asking. We haven’t tested what it recovers after a crash, so save early and often.",
      "The lost work report",
      "https://github.com/storytold/gridcraft/issues/2074",
    ],
    [
      "Can two people use the same GridCraft file?",
      "**Only by taking turns.** GridCraft doesn’t lock a file on a shared drive, so the last person to save can wipe out someone else’s changes. Agree who has it open, or keep it in Excel.",
      "The report on shared files",
      "https://github.com/storytold/gridcraft/issues/4714",
    ],
    [
      "Is there a GridCraft app for phones?",
      "**No.** GridCraft runs on Windows, Mac and Linux, and in a browser. Excel has apps for iPhone and Android.",
      "Get GridCraft",
      "/apps/store/gridcraft/",
    ],
  ],
  reports: [
    {
      name: "GridCraft",
      love: "**It covers the spreadsheets they actually use.** Several also like how small and quick it feels.",
      miss: "**Power Query and other advanced tools** come up, along with pasting from Excel or Google Sheets that doesn’t work properly. One person couldn’t find a way to print, though GridCraft’s documentation lists printing and PDF export.",
      quotes: [
        {
          text: "I used gridcraft and it worked incredibly well for my needs.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50662657",
        },
        {
          text: "… it went through a slightly tougher test since I saved SUM, AVERAGE and MAX formulas in my workbook but without their results. Well, it recalculated them on its own without a single error!",
          source: "Korben, 2026",
          href: "https://korben.info/en/i-tested-the-12-free-clones-of-adobe-and-microsoft.html",
        },
        {
          text: "I tried GridCraft, a free Excel look-alike, but it had no print option, so I'm back to Numbers.",
          source: "jamin labs, 2026",
          href: "https://jaminlabs.com/stack/",
        },
        {
          text: "… I have almost 2000 fonts on my system but GridCraft can't list them. I see only a few default fonts in font picker.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/gridcraft/issues/5077",
        },
      ],
    },
    {
      name: "Microsoft Excel",
      love: "**How much it can do.** People trust it with large, complicated workbooks and like having it on every device.",
      miss: "**Fewer crashes and less lost work.** The subscription bothers many people too.",
      quotes: [
        {
          text: "When I type a formula in Excel, I can trust that it will execute it correctly and reproducibly, unless I made an error with the input.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/oddish.net/post/3mtkxue6jss2s",
        },
        {
          text: "Thank you Excel, very cool. I love when you crash for absolutely no reason (logs didn't display any errors) and lose me 2 hours of progress.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/lilithrose.bsky.social/post/3mzq7bvbnqk2e",
        },
      ],
    },
  ],
};
