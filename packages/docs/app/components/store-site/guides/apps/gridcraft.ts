import { clipSlide, gridcraftFill } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gridcraft: AppGuide = {
  id: "gridcraft",
  name: "GridCraft",
  path: "/apps/reviews/gridcraft/",
  opensWithClip: true,
  title: "GridCraft review: Can it replace Microsoft Excel in 2027?",
  description:
    "GridCraft is a free, open-source spreadsheet with Excel’s layout and XLSX files. Macros, Power Query and shared workbooks are where Excel differs.",
  edition:
    "Reviewed December 2026 · GridCraft 0.20.0 · Compared with Microsoft Excel for Mac",
  intro:
    "GridCraft gives you a familiar spreadsheet for free. If you send workbooks back to people who use Excel, what will they see when they open your copy?",
  choice: "A free, open-source alternative to Excel",
  reason:
    "GridCraft keeps Excel’s layout and saves Excel files, so there’s little to relearn. It’s a young app that can’t run Excel macros, refresh Power Query or let two people edit at once.",
  verdict: {
    intro:
      "**GridCraft suits a personal budget.** Check the formatting before you send a report to someone who uses Excel. A PivotTable we saved in the Mac app came back to Excel with the right totals but without its dollar signs. Agent-Native installs the web version, which downloads a copy when you save. We timed the separate Mac app.",
    good: [
      "**You can start working right away.** The tabs, the Name Box and the formula bar are in their Excel places, so most of what you know still applies.",
      "**You can summarize sales by region and month.** A PivotTable in GridCraft’s Mac app matched Excel’s totals. The documentation also lists Flash Fill to finish a column for you, and Goal Seek to work backward from an answer.",
      "**There’s no file to convert.** GridCraft opens and saves XLSX files.",
      "**It costs nothing and runs on Windows, Mac and Linux.** There’s a browser version too, and you can add mods, such as one that highlights what changed between two sheets.",
    ],
    bad: [
      "**Deleting filtered rows can destroy data.** GridCraft’s makers say the hidden rows go too. Don’t delete rows while a filter is on.",
      "**Keep the original when you edit an Excel file.** Only six of 20 workbooks kept our edit and looked right in both GridCraft’s web edition and Excel. One person couldn’t save a file even with Save As.",
      "**Keep team workbooks in Excel.** GridCraft can’t run Excel macros, refresh Power Query or let two people type in one file.",
    ],
  },
  slides: [clipSlide(gridcraftFill)],
  headline: "How much of your Excel habit carries over to GridCraft?",
  body: "**Conditional Formatting is right where Excel users expect it.** Files stay on your computer, and there’s no Copilot or OneDrive.",
  result:
    "The ribbon sits above the formula bar, with the sheet tabs along the bottom. The surprise comes when you open a carefully formatted report.",
  snag: "Fonts are the first thing you may notice. GridCraft often shows a substitute, so text gets wider and a narrow column can fill with # signs. Try widening the column before you change the value. The font list can also miss fonts you’ve installed.",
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
            "**XLOOKUP gave the same price in GridCraft’s Mac app and in Excel** on a small price list. SUM, IF and COUNTIF also work. GridCraft’s documentation lists other newer favorites too, including FILTER, UNIQUE and LET. It counts 505 of Excel’s 523 functions as working. The ones left out mostly fetch something from outside the workbook, such as STOCKHISTORY and WEBSERVICE. Python in Excel doesn’t run either.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              detail: "Mac app",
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
            "**Check numbers and dates stored as text.** One person reported that GridCraft could ignore regional settings without warning. With a German decimal comma, 107,689 means 107.689. GridCraft read it as a number a thousand times as large. It also read 1/4 as January 4 instead of April 1. Formula names work only in English, so use SUM even if you normally type SUMME.",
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
      id: "pivottables",
      heading: "Can GridCraft make PivotTables?",
      blocks: [
        {
          text: [
            "Yes, for a plain summary. **GridCraft’s Mac app gave us the same sales totals by region and month as Excel, to the dollar.** Setting it up takes more steps. Excel groups dates by month for you. In GridCraft, ticking a date field adds the dates up as if they were amounts, so you have to move it to Columns and choose Group by Months. You do that from the field’s menu, because dragging doesn’t work in this version.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              detail: "Web edition 0.20.0",
              src: "/store-preview/guides/gridcraft/pivot-gridcraft.webp?v=71e189e418",
              alt: "A PivotTable in GridCraft adding up sales by region and month, with the list of fields beside it",
              width: 1440,
              height: 900,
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
            "The picture shows the web edition. We compared totals in the Mac app. GridCraft’s documentation also lists calculated fields and PivotCharts, but **no slicers for a PivotTable, calculated items or filters by value.** Be careful when a PivotTable has to go back to Excel. The PivotTable we saved in GridCraft’s Mac app opened in Excel with the right numbers but without its dollar signs. A Distinct Count turns into a plain Count once someone refreshes it in Excel, so the total can go up while the data stays the same.",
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
      heading: "Can you make charts for a client in GridCraft?",
      blocks: [
        {
          text: [
            "**Fine for your own numbers, but finish client charts in Excel.** Everyday column, line and pie charts work, and GridCraft’s documentation also lists treemaps, funnels and waterfalls. You can’t set where an axis starts and ends, or add error bars, so two charts meant to be compared may not share a scale.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              src: "/store-preview/apps/gridcraft-2.webp",
              alt: "A made-up Quarterly Sales Dashboard in GridCraft with a region table, data bars, sparklines, a column chart and a pie chart",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: [
        "Made-up sales dashboard in GridCraft. Source: ",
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
            "**Keep Excel if a macro does part of your work.** GridCraft’s documentation says it can record simple macros of its own, but it can’t run Excel’s. Keep the original. The web edition saved our macro calculator as an .xlsx file without its macros. The command-line tool kept the macros in all six .xlsm files we could edit. It refused a seventh because the sheet was protected. We didn’t test saving macros in the desktop window or running them in Excel.",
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
            "**Don’t count on it until you’ve tried your own.** GridCraft’s makers warn that large or formula-heavy files can take minutes or fail to open, and the size on disk won’t tell you much. A 74 MB workbook was refused because one sheet unpacks to over 512 MB, while a 100 MB one opened. One person did open a sheet with 8.4 million filled cells. Try your biggest file before you plan a move around it.",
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
      id: "compare-and-reshape",
      heading: "Can you compare two sheets or reshape wide columns?",
      blocks: [
        {
          text: [
            "GridCraft has no Power Query, so repeating imports stay in Excel. **For one-off cleanup and review, optional Agent-Native mods can compare two sheets or unpivot monthly columns** into flat rows ready for a PivotTable.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              detail: "Compare sheets mod",
              src: "/store-preview/mods/gridcraft-compare-sheets.webp",
              alt: "GridCraft with our Compare sheets mod highlighting 7 changed, 5 added and 5 removed cells against an earlier Q1 Quote sheet",
              width: 704,
              height: 440,
            },
            {
              label: "GridCraft",
              detail: "Unpivot columns mod",
              src: "/store-preview/mods/gridcraft-unpivot-columns.webp",
              alt: "GridCraft with our Unpivot columns mod turning wide monthly columns into flat Customer, Region, Month and Revenue rows",
              width: 720,
              height: 450,
            },
          ],
        },
      ],
    },
  ],
  launch:
    "We timed starting each app and opening the workbook, but these times don’t count toward the grade.",
  performance:
    "**GridCraft’s Mac app sorted the workbook in under three seconds, compared with nearly ten in Excel.** Excel took less time to open it, recalculate, filter and refresh a PivotTable. These results don’t cover GridCraft’s web edition.",
  compatibility: {
    heading: "Can GridCraft and Excel share the same files?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the Excel original, and check a saved copy in Excel before sending it on.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "XLSX workbook in and saved copy out",
          cells: [
            { status: "partial", text: "6 of 20 intact" },
            "Six web-version copies kept our edit and looked right in both apps. A PivotTable we saved in the Mac app opened in Excel with the right totals but without its dollar signs.",
          ],
        },
        {
          app: "Excel macros in an edited file",
          cells: [
            { status: "partial", text: "Depends on the file format" },
            "Keep Excel for running macros. The web edition’s .xlsx copy of one calculator lost its macros. The command-line tool kept them in all six .xlsm files we could edit.",
          ],
        },
        {
          app: "Password-protected workbook",
          cells: [
            { status: "partial", text: "Opens; protection lost on save" },
            "GridCraft’s documentation says a workbook opens with its password, but the saved copy loses that protection. Add the password again in Excel before sharing anything private.",
          ],
        },
        {
          app: "Old .xls file",
          cells: [
            { status: "partial", text: "Opens with losses, saves as XLSX" },
            "GridCraft’s documentation says charts, pictures and comments don’t come across.",
          ],
        },
      ],
    },
    body: "One person saw a repair prompt in Excel for a workbook with pictures. In someone else’s test, Excel couldn’t open some files saved by an early version of GridCraft’s command-line tool. GridCraft’s documentation says it drops slicers and timelines when it saves.",
    evidence: {
      label: "How we checked the workbooks",
      href: "#scoring",
    },
  },
  takeaway:
    "**Choose GridCraft for a new spreadsheet you’ll manage yourself.** A household budget or a project tracker will feel familiar. If you’re bringing an existing workbook, edit a copy and open it in Excel before you switch. Check the figures and the layout.\n\n**Keep Excel for shared reports.** If a colleague refreshes a query, runs a macro or edits the same file while you work, GridCraft leaves a gap in that routine. Try your largest workbook before making a decision, too.\n\n**Consider LibreOffice Calc if you need some support for Excel macros.** GridCraft has the more familiar layout for someone coming from Excel.",
  feedback:
    "GridCraft’s user feedback sources are listed with its reports. Bug reports and its makers’ own Reddit community don’t count, because each leans one way.",
  method: [
    [
      "Excel is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We couldn’t verify a full year of dated releases for Excel, so we removed its Development grade.",
    ],
    [
      "We replaced two of our original 20 workbooks after the first round. Someone who hadn’t seen any results picked the new ones, and every app got the same two. Two of the 20 are sample files that a software library keeps for its own tests. Ten came from their publishers’ own websites. Eight are templates from someone else’s public collection, and we can tell who made them only from the files themselves. We tested GridCraft’s web version, the one Get installs. We changed one cell, saved a copy and checked it in Excel for Mac. The file grade counts copies that kept the edit and looked right in both apps. GridCraft’s Development grade covers only its first full month, November 2026. In a separate test, someone else ran ",
      {
        text: "a collection of 663 workbooks",
        href: "https://github.com/storytold/gridcraft/issues/891",
      },
      " through an early version of GridCraft’s command-line tool, 0.5.0. Excel couldn’t open some of the saved copies. The report says version 0.6.1 fixed some of these problems. We built the same PivotTable and XLOOKUP in Excel and in GridCraft’s Mac app. We used GridCraft’s command-line tool to check whether saved files kept their macros. We haven’t used Flash Fill or Goal Seek. Problems with sorting from the filter menu and deleting filtered rows, live editing, Power Query and desktop app problems come from GridCraft’s documentation and public reports, linked beside each section. The speed test used GridCraft’s Mac app, not the web version in Apps & Mods.",
    ],
  ],
  credits: [
    {
      text: "Excel picture: This is Microsoft’s own Project Planner template.",
    },
  ],
  activity:
    "GridCraft first came out in October 2026. Check the release notes before you update in the middle of important work.",
  original: "excel",
  studies: {},
  notes: {
    "excel-macros":
      "GridCraft can’t run Excel macros. Its command-line tool kept them in the files we edited.",
    "importing-and-cleaning-data-on-repeat":
      "Excel uses Power Query to pull in and clean up data. GridCraft can’t refresh those queries.",
    "several-people-editing-at-once":
      "Excel shows everyone’s changes as they type. In GridCraft, one person works on the file at a time.",
    pivottables:
      "Our PivotTable in GridCraft’s Mac app matched Excel’s totals. When we opened the saved copy in Excel, the numbers were right but the dollar signs were gone.",
    "charts-that-follow-your-data":
      "Both apps make ordinary charts. GridCraft’s documentation says you can’t add error bars or set the limits of an axis.",
    "opens-and-saves-excel-files":
      "GridCraft opens and saves XLSX files. Our PivotTable from GridCraft’s Mac app opened in Excel with the right totals but lost its dollar signs.",
    "sorting-and-filtering":
      "Both apps sort and filter rows. Clear the filter before deleting rows in GridCraft. Its makers say the hidden rows get deleted too.",
    "cell-formulas":
      "Both apps calculate everyday formulas. XLOOKUP found the same price in GridCraft’s Mac app and Excel.",
  },
  questions: [
    [
      "Is it safe to delete rows in a filtered list?",
      "**Clear the filter first.** GridCraft’s makers say version 0.20.0 also deletes hidden rows between the ones you select. Excel leaves them alone. If you sort from GridCraft’s filter menu, check the order afterward. Sometimes it doesn’t change.",
      "Known problems in GridCraft 0.20.0",
      "https://github.com/storytold/gridcraft/issues/4903",
    ],
    [
      "Does GridCraft turn codes into dates?",
      "**Sometimes.** In our test of the web version, 0.20.0, 1-2 became a date, MAR1 stayed as text and 00123 lost its zeros. Starting with an apostrophe kept 1-2 and 00123 as typed. When we opened a CSV file with the same codes, GridCraft changed 1-2 and 00123 again.",
      "Compare how spreadsheet apps handle codes",
      "/apps/alternatives/excel/",
    ],
    [
      "Is GridCraft really free?",
      "**Yes, for work as well as home.** GridCraft is open source, with no subscription for the spreadsheet itself. Its makers sell optional AI credits from $8 a month, billed yearly. Excel costs $9.99 a month with Microsoft 365 Personal, or nothing if the web version is enough for you.",
      "See the prices for AI credits",
      "https://getartcraft.com/pricing",
    ],
    [
      "Can GridCraft open password-protected and old XLS files?",
      "**Yes, but the copy you save is different.** GridCraft’s documentation says you can open a workbook with its password, but the saved copy loses that protection. Add the password again in Excel before you share anything private. GridCraft’s documentation says an old XLS file opens without its charts, pictures and comments, and saves as XLSX.",
      "GridCraft’s supported formats",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Will I lose work if GridCraft crashes?",
      "**You could.** Save an XLSX copy first. In GridCraft’s web version, check your downloads for the saved file. In October, one person lost work when GridCraft closed without asking. We haven’t tested what it recovers after a crash, so save early and often.",
      "The lost work report",
      "https://github.com/storytold/gridcraft/issues/2074",
    ],
    [
      "Can I print a spreadsheet in GridCraft?",
      "**Print depends on the edition.** When we pressed Print in Agent-Native Desktop, nothing happened. The same web edition opened the print window in Chrome.",
      "Our print test",
      "#scoring",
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
      love: "**It handles everyday spreadsheets.** One reviewer opened a workbook with formulas but no saved results and saw GridCraft calculate them correctly.",
      miss: "**Finding fonts and printing can be tricky.** One person saw only a few installed fonts. Another couldn’t find a way to print, though GridCraft’s documentation lists printing and PDF export.",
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
      love: "**It’s easy to try out an idea.** One person uses Excel for a personal budget and to check assumptions against a table of numbers.",
      miss: "**Codes can turn into dates.** One person describes typing 2-9 and getting a date without realizing it.",
      quotes: [
        {
          text: "I myself use it for low-stakes tasks such as personal budgeting and quick analysis to validate my assumptions on tabular data.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37452416",
        },
        {
          text: 'Works okay until someone opens the file in Excel, writes "2-9" into a cell, and saves it without realising it\'s been changed to "02/09/2025" behind the scenes.',
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45195622",
        },
      ],
    },
  ],
};
