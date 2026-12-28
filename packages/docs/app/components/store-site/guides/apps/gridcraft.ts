import { gridcraftUnpivot, workflowImage } from "../../workflow-clips";
import {
  clipSlide,
  gridcraftCharts,
  gridcraftCompareReshape,
  gridcraftFormula,
  gridcraftFormulas,
  gridcraftMacros,
  gridcraftPivottables,
  gridcraftPivot,
  gridcraftFill,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gridcraft: AppGuide = {
  id: "gridcraft",
  name: "GridCraft",
  path: "/apps/reviews/gridcraft/",
  opensWithClip: true,
  quickTake:
    "Use **GridCraft** for solo work. Clear filters before deleting rows because hidden rows can disappear too.",
  title: "GridCraft review: Can it replace Microsoft Excel in 2027?",
  description:
    "GridCraft is a free, open-source spreadsheet with Excel’s layout and XLSX files. Macros, Power Query and shared workbooks are where Excel differs.",
  edition:
    "Reviewed December 2026 · GridCraft 0.20.0 · Compared with Microsoft Excel for Mac",
  intro:
    "When a colleague opens your sales report in Excel, **will the totals and formatting still match**?",
  choice: "A free, open-source alternative to Microsoft Excel",
  reason:
    "GridCraft keeps Excel’s layout and saves Excel files, so there’s little to relearn. It’s a young app that can’t run Excel macros, refresh Power Query or let two people edit at once.",
  verdict: {
    intro:
      "Your edits in **GridCraft** can survive a trip back to Excel even when the layout changes.",
    good: [
      "**You can start working right away.** The tabs, the Name Box and the formula bar are in their Excel places, so most of what you know still applies.",
      "**Summarize sales by region and month.** A PivotTable can show how much each region sold without a separate formula for every month.",
      "**Open Excel files without converting them.** When you save here, look in Downloads for a new XLSX copy.",
      "**It costs nothing and runs on Windows, Mac and Linux.** There’s a browser version too, and you can add mods, such as one that highlights what changed between two sheets.",
    ],
    bad: [
      "**Update before pasting large tables.** In Agent-Native Desktop older than 0.2.2395, Command-V can drop most rows without an error.",
      "**Deleting filtered rows can destroy data.** GridCraft’s makers say the hidden rows go too. Don’t delete rows while a filter is on.",
      "**Most workbooks changed appearance** even though the edit survived. One user also couldn’t save a CSV file, even with Save As.",
      "**Keep team workbooks in Excel.** GridCraft can’t run Excel macros, refresh Power Query or let two people type in one file.",
    ],
  },
  originalLead: "/store-preview/guides/gridcraft/formula-excel.webp",
  slides: [
    {
      src: "/store-preview/guides/gridcraft/formula-gridcraft.webp",
      alt: "XLOOKUP finds the $95 price of a monitor arm in GridCraft for Mac.",
      width: 2000,
      height: 780,
    },
    clipSlide(gridcraftFill),
  ],
  headline: "Will GridCraft feel familiar after Excel?",
  body: "**Excel users will recognize the ribbon, formula bar and sheet tabs.** Files stay on your computer, with no Copilot or OneDrive.",
  result:
    "The first surprise may be a column of # signs where the sales figures should be.",
  snag: "GridCraft can substitute a wider font, even when the original is installed. Widen the column before you change a value.",
  comparison: "Features",
  tradeoff:
    "**GridCraft covers formulas, filters, charts and PivotTables for a workbook you manage yourself.** Keep Excel if you use Power Query to refresh data each week, edit live with colleagues or run Excel macros.",
  stories: [
    {
      kind: "story",
      id: "formulas",
      heading: "Which Excel formulas can I use in GridCraft?",
      blocks: [
        {
          text: [
            "GridCraft lists ",
            {
              text: "505 of Excel’s 523 functions",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
            },
            " as working, including SUM, IF, COUNTIF, FILTER, UNIQUE and LET. **XLOOKUP returned the same price for a monitor arm in both apps.**",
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
            "In the web edition, changing one item ID from EQ-101 to EQ-102 updates the price from 129 to 179. Open the price cell to see which columns XLOOKUP uses.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              detail: "Changing the item ID in the web edition",
              ...clipSlide(gridcraftFormula),
              width: gridcraftFormula.width,
              height: gridcraftFormula.height,
            },
          ],
        },
        {
          text: [
            "GridCraft also lists Flash Fill to finish a column and Goal Seek to work backward from a result. Most gaps involve outside data, such as STOCKHISTORY and WEBSERVICE. Python in Excel doesn’t run either.",
          ],
        },
        {
          text: [
            "**Dates and decimal commas can be misread.** One user reported that GridCraft ",
            {
              text: "ignored regional settings",
              href: "https://github.com/storytold/gridcraft/issues/889",
            },
            " without warning.",
          ],
        },
        {
          text: [
            "In that report, GridCraft read 107,689 in German as a number a thousand times too large and took 1/4 to mean January 4 instead of April 1. Formula names must be in English, so type SUM even if you usually use SUMME.",
          ],
        },
      ],
      clip: gridcraftFormulas,
    },
    {
      kind: "story",
      id: "macros",
      heading: "Will my Excel macros still work?",
      blocks: [
        {
          text: [
            "**GridCraft can’t run Excel macros.** It offers ",
            {
              text: "a recorder for simple macros",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/macros.md",
            },
            " of its own.",
          ],
        },
        {
          text: [
            "Saving our calculator as an ",
            {
              text: ".xlsx copy",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
            },
            " stripped out its macros.",
          ],
        },
        {
          text: [
            "GridCraft’s command-line tool kept the macro code in six editable .xlsm files. We haven’t verified that the macros still run in Excel or that the desktop app preserves them.",
          ],
        },
      ],
      clip: gridcraftMacros,
    },
    {
      kind: "story",
      id: "pivottables",
      heading: "Can I group sales by month in a PivotTable?",
      blocks: [
        {
          text: [
            "**GridCraft initially added our dates together as if they were sales figures.** We had to move the dates into monthly groups.",
          ],
        },
        {
          text: [
            "Excel grouped the dates automatically. Both Mac apps then gave us the same totals.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft",
              detail: "Web layout",
              ...clipSlide(gridcraftPivot),
              width: gridcraftPivot.width,
              height: gridcraftPivot.height,
            },
          ],
        },
        {
          text: [
            "One user ",
            {
              text: "couldn’t drag the date field",
              href: "https://github.com/storytold/gridcraft/issues/4903",
            },
            " into place.",
          ],
        },
        {
          images: [
            {
              label: "Microsoft Excel",
              src: "/store-preview/guides/gridcraft/pivot-excel.webp",
              alt: "Microsoft Excel showing sales by region and month for the 180 sales in our Mac comparison",
              width: 2660,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "GridCraft lists ",
            {
              text: "calculated fields",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
            },
            " and ",
            {
              text: "PivotCharts",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
            },
            ". You can’t add slicers or calculated items to a PivotTable or filter it by value.",
          ],
        },
        {
          text: [
            "**The dollar signs disappeared** when we reopened the PivotTable in Excel. The totals stayed the same.",
          ],
        },
        {
          text: [
            "Refreshing a ",
            {
              text: "Distinct Count",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/crates/xlsx/src/pivot.rs",
            },
            " in Excel turns it into a plain Count. The total can rise even when the underlying data hasn’t changed.",
          ],
        },
      ],
      clip: gridcraftPivottables,
    },
    {
      kind: "story",
      id: "compare-and-reshape",
      heading: "Can I refresh monthly reports?",
      blocks: [
        {
          text: [
            "**Keep Excel for imports you repeat each month.** GridCraft has no Power Query. For a one-off job, optional Agent-Native mods can compare two sheets or turn monthly columns into rows for a PivotTable.",
          ],
        },
        {
          images: [
            {
              label: "GridCraft with the Unpivot Columns mod",
              detail:
                "Two rows with three months each become six rows on a new sheet.",
              ...workflowImage(gridcraftUnpivot),
            },
          ],
        },
      ],
      clip: gridcraftCompareReshape,
    },
    {
      kind: "story",
      id: "charts",
      heading: "Can I give two charts the same scale?",
      blocks: [
        {
          text: [
            "**Finish client charts in Excel if the scale matters.** GridCraft handles everyday column, line and pie charts and lists ",
            {
              text: "treemaps, funnels and waterfalls",
              href: "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
            },
            " too.",
          ],
        },
        {
          text: [
            "You can’t set where an axis starts and ends or add error bars. Two charts meant to be compared may use different scales.",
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
      clip: gridcraftCharts,
    },
    {
      kind: "story",
      id: "big-files",
      heading: "Can GridCraft handle large workbooks?",
      blocks: [
        {
          text: [
            "**Large workbooks can stall.** GridCraft warns that files with many formulas or large sheets can ",
            {
              text: "take minutes to open or fail to load",
              href: "https://github.com/storytold/gridcraft/issues/4903",
            },
            ".",
          ],
        },
        {
          text: [
            "**One large sheet can stop the whole workbook from opening.** One person opened a sheet with ",
            {
              text: "8.4 million filled cells",
              href: "https://github.com/storytold/gridcraft/issues/5301",
            },
            ", but another workbook hit the ",
            {
              text: "size limit",
              href: "https://github.com/storytold/gridcraft/issues/175",
            },
            " when a single sheet expanded past 512 MB.",
          ],
        },
      ],
    },
  ],
  performance:
    "**Excel opened and saved a large workbook about three times as fast.** Pasting was almost instant in both.",
  compatibility: {
    heading: "Can GridCraft and Excel share the same files?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "A workbook can keep your edit and still look different in Excel.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "XLSX workbook in and saved copy out",
          cells: [
            { status: "partial", text: "6 of 20 intact" },
            "**An edit can survive even when the layout changes.** All 20 kept the edit, but only 11 looked right in Excel and six in both apps.",
          ],
        },
        {
          app: "Excel macros in an edited file",
          cells: [
            { status: "partial", text: "Depends on the file format" },
            "**Saving as .xlsx strips out macros**, even if you change only one cell.",
          ],
        },
        {
          app: "Password-protected workbook",
          cells: [
            { status: "partial", text: "Opens; protection lost on save" },
            "GridCraft says you can open the file with its password, but **the saved copy loses that protection**. Add the password again in Excel before sharing it.",
          ],
        },
        {
          app: "Old .xls file",
          cells: [
            { status: "partial", text: "Opens with losses, saves as XLSX" },
            "GridCraft says charts, pictures and comments don’t come across.",
          ],
        },
      ],
    },
    body: "**Saving drops slicers and timelines**, according to GridCraft. One person saw a repair prompt in Excel for a workbook with pictures.",
    evidence: {
      label: "How we checked the workbooks",
      href: "#scoring",
    },
  },
  takeaway:
    "**Choose GridCraft for a spreadsheet you manage yourself.** Large files can fail to open, and the layout can change in Excel.\n\n**Keep Excel for shared reports** if colleagues refresh data with Power Query, run macros or edit the same file together. LibreOffice Calc supports some Excel macros, but GridCraft’s layout is closer to Excel’s.",
  feedback:
    "GridCraft’s user feedback sources are listed with its reports. Bug reports and its makers’ own Reddit community don’t count, because each leans one way.",
  method: [
    [
      "We edited and saved 20 workbooks in GridCraft’s web editor. All 20 kept our edit, 11 looked right back in Excel and six looked right in both apps. In a separate check on a Mac, we grouped 180 sales by month manually after GridCraft first added the dates as amounts. The PivotTable matched Excel’s total of $147,567. When reopened in Excel, it kept the figures but lost the dollar signs.",
    ],
    [
      "GridCraft’s command-line tool kept the macros in six editable .xlsm files and refused the seventh because its sheet was protected. We didn’t check whether the macros ran in Excel or whether GridCraft’s desktop app preserved them. The web editor saved one calculator as .xlsx without its macros.",
    ],
    [
      "The size reports describe a 74 MB file rejected because one sheet exceeded 512 MB unpacked, a 100 MB file that opened and a sheet with 8.4 million filled cells that opened. The PivotTable picture, date-field report and filtered-row report concern GridCraft 0.20.0. The picture shows the web editor. We checked the totals in the Mac app.",
    ],
    [
      "Excel is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Homebrew lists a new version of Excel for Mac in each of the 12 months we checked.",
    ],
    [
      "We replaced two of our original 20 workbooks after the first round. Someone who hadn’t seen any results picked the new ones, and every app got the same two. Two of the 20 are sample files that a software library keeps for its own tests. Ten came from their publishers’ own websites. Eight are templates from someone else’s public collection, and we can tell who made them only from the files themselves. We changed one cell in GridCraft’s web version, saved a copy and checked it in Excel for Mac. On December 28, we repeated the edits in both the web version from GridCraft’s makers and the edition Get installs. The screens and saved copies matched for all 20 workbooks. The file grade counts copies that kept the edit and looked right in both apps. GridCraft’s Development grade covers only its first full month, November 2026. In a separate test, someone else ran ",
      {
        text: "a collection of 663 workbooks",
        href: "https://github.com/storytold/gridcraft/issues/891",
      },
      " through an early version of GridCraft’s command-line tool, 0.5.0. Excel couldn’t open some of the saved copies. The report says version 0.6.1 fixed some of these problems. We built the same PivotTable and XLOOKUP in Excel and in GridCraft’s Mac app. We used GridCraft’s command-line tool to check whether saved files kept their macros. We haven’t used Flash Fill or Goal Seek. Problems with sorting from the filter menu and deleting filtered rows, live editing, Power Query and desktop app problems come from GridCraft’s documentation and public reports, linked beside each section.",
    ],
  ],
  credits: [{ text: "Excel template: Microsoft" }],
  activity: "GridCraft first came out in October 2026.",
  original: "excel",
  studies: {},
  notes: {
    "print-sheet":
      "Excel lets you choose the area, orientation and scale. In Chrome, GridCraft lets you print a selection, use landscape orientation and fit a sheet on one page. GridCraft can cut off text that spills into an empty neighboring column. Widen the column containing the text first. In Agent-Native, Print opens a PDF. Print it from your PDF viewer.",
    csv: "Both open CSV files in editable columns. GridCraft guesses the separator and text encoding.",
    tables:
      "Both can add a total row. In GridCraft, typing directly below a table didn’t extend it to include the new row.",
    "split-column":
      "Both can split a column of full names into first and last names in one step.",
    "format-cells":
      "Both let you format numbers, dates and currencies and set cell colors and borders.",
    "freeze-panes":
      "Both can keep the header row and first column in view as you scroll.",
    "several-sheets":
      "You can add, move and copy sheets in both apps. A formula on one sheet can read values from another.",
    "conditional-formatting":
      "Both can change a cell’s color when its value passes a limit you set.",
    lookups:
      "Both can find an exact match in another list, such as the price of a product.",
    "conditional-totals":
      "Both offer SUMIFS, COUNTIFS and AVERAGEIFS for calculations with several conditions.",
    dropdowns: "Both can limit entries to a list or a range of numbers.",
    "named-ranges":
      "In either app, you can name a range once and use its name in formulas.",
    "excel-macros":
      "GridCraft can’t run Excel macros. Saving our calculator as .xlsx removed them.",
    "importing-and-cleaning-data-on-repeat":
      "Excel uses Power Query to pull in and clean up data. GridCraft can’t refresh those queries.",
    "several-people-editing-at-once":
      "Excel shows everyone’s changes as they type. In GridCraft, one person works on the file at a time.",
    pivottables:
      "You can group sales by month in both apps. Excel grouped our dates automatically, while GridCraft needed manual grouping.",
    "charts-that-follow-your-data":
      "Both make ordinary charts. GridCraft lists no option to add error bars or set the ends of an axis.",
    "opens-and-saves-excel-files":
      "GridCraft opens and saves XLSX files. Our PivotTable lost its dollar signs in Excel even though the totals stayed the same.",
    "sorting-and-filtering":
      "Both apps sort and filter rows. Clear the filter before deleting rows in GridCraft. Its makers say the hidden rows get deleted too.",
    "cell-formulas":
      "Both apps calculate everyday formulas. XLOOKUP returned the same price in both.",
  },
  questions: [
    [
      "Is it safe to delete rows in a filtered list?",
      "**Clear the filter first.** GridCraft’s makers say it also deletes hidden rows between the ones you select. Excel leaves them alone.\n\nSorting from GridCraft’s filter menu sometimes leaves the order unchanged.",
      "Known problems with filters and sorting",
      "https://github.com/storytold/gridcraft/issues/4903",
    ],
    [
      "Does GridCraft turn codes into dates?",
      "**Yes, and leading zeros can disappear too.** Typing 1-2 here turned it into a date, 00123 lost its zeros and MAR1 stayed as text.\n\nA leading apostrophe protected both 1-2 and 00123 when typing. Opening a CSV changed both codes again.",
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
      "**Yes, but a saved copy loses its password protection.** Add the password again in Excel before sharing anything private.\n\nGridCraft says older XLS files open without charts, pictures or comments. Your copy saves as XLSX.",
      "GridCraft’s supported formats",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Will I lose work if GridCraft crashes?",
      "**One person lost work when GridCraft closed without asking to save.** We haven’t checked what it recovers after a crash.",
      "The lost work report",
      "https://github.com/storytold/gridcraft/issues/2074",
    ],
    [
      "Can I print a spreadsheet in GridCraft?",
      "**Yes. In Agent-Native, Print opens a PDF.** Print it from your computer’s PDF viewer. Text that spills into an empty neighboring column can get cut off. Widen the column containing the text before printing.",
      "How Agent-Native opens print previews",
      "https://github.com/BuilderIO/agent-native-desktop/pull/3723",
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
          emphasis: "worked incredibly well for my needs",
        },
        {
          text: "… it went through a slightly tougher test since I saved SUM, AVERAGE and MAX formulas in my workbook but without their results. Well, it recalculated them on its own without a single error!",
          source: "Korben, 2026",
          href: "https://korben.info/en/i-tested-the-12-free-clones-of-adobe-and-microsoft.html",
          emphasis: "without a single error",
        },
        {
          text: "I tried GridCraft, a free Excel look-alike, but it had no print option, so I'm back to Numbers.",
          source: "jamin labs, 2026",
          href: "https://jaminlabs.com/stack/",
          emphasis: "it had no print option",
        },
        {
          text: "… I have almost 2000 fonts on my system but GridCraft can't list them. I see only a few default fonts in font picker.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/gridcraft/issues/5077",
          emphasis: "I see only a few default fonts",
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
          emphasis: "without realising it's been changed",
        },
      ],
    },
  ],
};
