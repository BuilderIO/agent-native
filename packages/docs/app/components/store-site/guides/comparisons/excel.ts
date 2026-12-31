import speed from "../../../../../scripts/store-evidence/fieldwork/excel/speed.json";
import { excelTrial, gridcraftWebTrial } from "../excel-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const opening = "Start the app and open a large workbook";
export const excel: GuideData = {
  slug: "excel",
  grid: {
    apps: [
      "Microsoft Excel",
      "LibreOffice Calc",
      "GridCraft",
      "GenOffice Sheets",
      "Univer Sheets",
    ],
    rows: [
      {
        id: "cell-formulas",
        name: "Cell formulas",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five include spreadsheet formulas. In GridCraft’s Mac app, XLOOKUP found the same price as in Excel. Nine formulas on a small list gave the right answers in Univer Sheets.",
        sources: [
          "https://support.microsoft.com/en-us/excel/overview-of-formulas-in-excel-for-the-web",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/04060100.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/core/formula",
        ],
      },
      {
        id: "format-cells",
        name: "Format numbers and cells",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five format numbers, dates and currencies, and set cell colors and borders.",
        sources: [
          "",
          "https://github.com/LibreOffice/help/blob/fe84c3c561b6b441ee1cfa6ab99af0b4d66a6f4e/source/text/scalc/01/05020000.xhp",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md?plain=1#L296-L313",
          "https://github.com/genspark-ai/genoffice/blob/e378f2f8d8d25e8233b765dd6428c9436a834aab/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "",
        ],
        tested: [0, 4],
      },
      {
        id: "sorting-and-filtering",
        name: "Sorting and filtering",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Every app sorts a column and filters a table down to the rows you want. In GridCraft, clear the filter before you delete rows. In Univer Sheets, deleting filtered rows left the hidden ones alone.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/autofilter.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/filter",
        ],
      },
      {
        id: "freeze-panes",
        name: "Freeze rows and columns",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five keep the header row and first column in view while you scroll.",
        sources: [
          "https://www.bauer.uh.edu/undergraduate/advising/excel-topics.php",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/line_fix.xhp?plain=1#L42-L51",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/parity-checklist.md#L320-L322",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets/src/facade/f-worksheet.ts#L1920-L1936",
        ],
      },
      {
        id: "several-sheets",
        name: "Work across several sheets",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "You can add, move and copy sheets in all five, and a formula can read from another sheet.",
        sources: [
          "https://ittraining.iu.edu/cewit/cewit-excel/index.html",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/multitables.xhp",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/parity-checklist.md#L99-L116",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets/src/facade/f-workbook.ts#L387",
        ],
      },
      {
        id: "conditional-formatting",
        name: "Color cells by their value",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Set a rule, such as “more than 100”, and the matching cells change color in all five.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/09%3A_Working_with_Spreadsheets/9.10%3A_Chapter_Review_-_Summary",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/cellstyle_conditional.xhp?plain=1#L40-L54",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md#L309-L312",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets-conditional-formatting/README.md?plain=1#L10",
        ],
      },
      {
        id: "charts-that-follow-your-data",
        name: "Charts that follow your data",
        values: ["verified", "partial", "partial", "partial", "missing"],
        note: "Ordinary charts work in all of them except the free version of Univer Sheets. Its maker sells charts in the paid commercial version. Special types are harder. GridCraft’s documentation lists no support for error bars. In our test, a Pareto chart stayed blank in LibreOffice Calc and GenOffice Sheets. GenOffice Sheets also leaves out some details, such as second axes and trendlines.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/chart_insert.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "print-sheet",
        name: "Print a sheet",
        values: ["verified", "verified", "partial", "verified", "missing"],
        note: "Microsoft Excel, LibreOffice Calc and GenOffice Sheets let you choose the print area, orientation and scaling. GridCraft can cut off text that spills into an empty neighboring column. Widen the column containing the text first. In Agent-Native, Print opens a PDF. Print it from your PDF viewer. Univer Sheets has printing only in its paid version.",
        sources: [
          "",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/05080100.xhp",
          "",
          "",
          "https://univer.ai/pricing/",
        ],
        tested: [0, 2, 3],
      },
      {
        id: "lookups",
        name: "Look up a value in another list",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five find an exact match in another list, such as a price for a product name. In GenOffice Sheets, VLOOKUP and XLOOKUP gave the right answers from a second sheet.",
        sources: [
          "https://ittraining.iu.edu/cewit/cewit-excel/index.html",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/04060109.xhp#L288",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md#L182",
          "",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/engine-formula/src/functions/lookup/xlookup/index.ts#L28-L38",
        ],
        tested: [3],
      },
      {
        id: "conditional-totals",
        name: "Add up only matching rows",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five have SUMIFS, COUNTIFS and AVERAGEIFS. We tried them with two conditions in GenOffice Sheets, and the results were right.",
        sources: [
          "https://www.bauer.uh.edu/undergraduate/advising/excel-topics.php",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/func_sumifs.xhp#L27",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md#L182",
          "",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/engine-formula/src/functions/math/sumifs/index.ts#L25-L56",
        ],
        tested: [3],
      },
      {
        id: "csv",
        name: "Open a CSV file",
        values: ["verified", "verified", "partial", "partial", "missing"],
        note: "Excel, LibreOffice Calc, GridCraft and GenOffice Sheets open a CSV file into columns you can edit. Check product codes after import. Typing them can give different results. In Excel for Mac, typing MAR1 gave us March 1 and 00123 became 123. GridCraft and GenOffice Sheets guess the separator and text encoding without letting you choose, so an unusual file can come in wrong. In Univer Sheets, we found no menu command to open one in the Agent-Native version. In a local build from the Agent-Native source for Univer Sheets 1.6.3, dropping our CSV file onto the sheet left it unchanged.",
        sources: [
          "https://libguides.brown.edu/gis_data_tutorials/s4excel",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/csv_files.xhp",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md#L298-L300",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/src/renderer/data-tools-actions.ts",
          "",
        ],
        tested: [4],
      },
      {
        id: "pivottables",
        name: "PivotTables",
        values: ["verified", "verified", "partial", "verified", "mod"],
        mod: "Quick pivot",
        note: "A PivotTable sums up a long list by group. We made a simple one in GridCraft’s Mac app, and its totals matched Excel’s. GridCraft has no calculated items, and a Distinct Count turns into a plain Count if you refresh it in Excel. On December 22, GenOffice Sheets refused to refresh the PivotTable in our 120,000-row workbook because the file was too large to load in full. Univer Sheets can make a one-time summary with the Quick pivot mod.",
        sources: [
          "https://support.microsoft.com/en-us/excel/calculate-values-in-a-pivottable",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/datapilot.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
        ],
      },
      {
        id: "opens-and-saves-excel-files",
        name: "Opens and saves Excel files",
        values: ["verified", "verified", "verified", "verified", "missing"],
        note: "Univer lists Excel import and export as paid features. See Compatibility for our file results.",
        sources: [
          "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "tables",
        name: "Tables with a total row",
        values: ["verified", "partial", "partial", "partial", "missing"],
        note: "Excel, GridCraft and GenOffice Sheets can add a total row to a table. LibreOffice Calc can mark one, but you write its formula yourself. A new row typed just below a table didn’t grow the table in any of the four free apps. Univer Sheets makes a table with filter buttons, without a total row.",
        sources: [
          "https://ittrainingcontent.iu.edu/training/exlbs/files/pc/creating-excel-table.html",
          "",
          "",
          "",
          "",
        ],
        tested: [1, 2, 3, 4],
      },
      {
        id: "split-column",
        name: "Split a column in two",
        values: ["verified", "verified", "verified", "verified", "partial"],
        note: "One command splits full names into two columns in every app except Univer Sheets. We found no split command in the Agent-Native version’s menus. The free Split rows mod splits lists into rows, not columns. In Univer’s free web version, the TEXTSPLIT formula split a name into two cells, but we haven’t confirmed that in the Agent-Native version.",
        sources: [
          "https://ittrainingcontent.iu.edu/training/exlnnd/files/pc/splitting-cell-contents.html",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/text2columns.xhp?plain=1#L35-L58",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md#L314-L316",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "",
        ],
        tested: [],
      },
      {
        id: "dropdowns",
        name: "Drop-down lists in cells",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "You can limit a cell to a list or a range of numbers in all five.",
        sources: [
          "https://ittrainingcontent.iu.edu/training/exlnnd/files/pc/working-with-data-validation.html",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/validity.xhp?plain=1#L50-L69",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md#L315-L316",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets-data-validation/src/validators/list-validator.ts#L122-L134",
        ],
      },
      {
        id: "named-ranges",
        name: "Name cells and use the names",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Name a range once and use that name in your formulas. All five can do it.",
        sources: [
          "https://ittrainingcontent.iu.edu/training/exlbs/files/pc/utilizing-named-ranges.html",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/04070100.xhp",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md#L77-L78",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets-ui/src/views/defined-name/DefinedName.tsx#L226-L248",
        ],
      },
      {
        id: "importing-and-cleaning-data-on-repeat",
        name: "Importing and cleaning data on repeat",
        values: ["verified", "partial", "missing", "missing", "missing"],
        note: "Excel does this with Power Query. LibreOffice Calc has a simpler tool, Data Provider, that imports web pages, CSV and XML files and can split, merge and sort them. It can’t run Excel’s queries. GenOffice Sheets keeps the queries in your file, according to its documentation, but can’t refresh them.",
        sources: [
          "https://support.microsoft.com/en-us/excel/about-power-query-in-excel",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/data_provider.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://docs.univer.ai/guides/sheets",
        ],
      },
      {
        id: "several-people-editing-at-once",
        name: "Several people editing at once",
        values: ["verified", "partial", "missing", "missing", "missing"],
        note: "Excel shows everyone’s changes as they type. LibreOffice Calc lets several people edit a shared file, but changes are combined only when each person saves. Univer Sheets has it only in its paid commercial version. GenOffice Sheets doesn’t have it. A proposal to add it was closed in December 2026.",
        sources: [
          "https://support.microsoft.com/en-us/excel/co-author-a-workbook",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://github.com/genspark-ai/genoffice/pull/2826",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "excel-macros",
        name: "Excel macros",
        values: ["verified", "partial", "missing", "missing", "missing"],
        note: "LibreOffice Calc runs some of them if you allow it in its security settings. GenOffice Sheets and GridCraft can’t run Excel macros. Their command-line tools kept the macros in the files we edited.",
        sources: [
          "https://support.microsoft.com/en-us/excel/run-a-macro-in-excel",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://docs.univer.ai/guides/sheets",
        ],
      },
    ],
  },
  gridIntro:
    "For everyday work, four of the five cover the basics: formulas, filters, Excel files and ordinary charts. **Excel pulls ahead when you need macros, Power Query or several people in one workbook.**",
  feedback: [
    {
      name: "Microsoft Excel",
      love: "**Trying out an idea quickly** and seeing the result as the numbers change.",
      miss: "**Macros that work across platforms.** Windows macros can break on a Mac.",
      quotes: [
        {
          text: 'the experience of "think/change/see-results" is second to none',
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37452416",
          emphasis: '"think/change/see-results" is second to none',
        },
        {
          text: "Excel on Mac has been closing the gap, but VBA macros from Windows colleagues still break regularly",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47322931",
          emphasis: "macros from Windows colleagues still break regularly",
        },
      ],
    },
    {
      name: "LibreOffice Calc",
      love: "That it **handles everyday spreadsheets**. Some also say it can open their Excel files.",
      miss: "**More Excel features**, a simpler interface and better stability with large files.",
    },
    {
      name: "GridCraft",
      love: "That it **covers everyday spreadsheets and feels fast**.",
      miss: "**Excel features that aren’t there yet** and fonts that don’t show up in the list. A few people lost work, or found cells turned black when the file went back to Excel.",
      quotes: [
        {
          text: "Very fast app, much better than LibreOffice",
          source: "Linux app store reviews, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.gridcraft#684907",
          emphasis: "Very fast app",
        },
      ],
    },
    {
      name: "GenOffice Sheets",
      love: "**Charts and PivotTables** for summarizing data.",
      miss: "**PDF exports that keep charts intact.** Command-line conversion can cut off a chart.",
    },
    {
      name: "Univer Sheets",
      love: "**A powerful spreadsheet engine** for developers.",
      miss: "**Clearer documentation** for integrating the engine.",
      quotes: [
        {
          text: "My experience with it has been that it's very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42099219",
          emphasis: "very powerful, but quite difficult to use",
        },
      ],
    },
  ],
  trial: excelTrial,
  additionalTrials: [
    {
      platform: "mac",
      metric:
        "Recalculating, filtering, sorting, refreshing a PivotTable and saving",
      scope:
        "GridCraft’s Mac app, Excel and LibreOffice Calc · December 22, 2026",
      summary:
        "**Sorting a large workbook was much quicker in GridCraft’s Mac app and Calc than in Excel.** For recalculating and filtering, Calc led Excel and Excel beat GridCraft.\n\nExcel saved the workbook and refreshed a PivotTable fastest. This earlier test isn’t part of the speed grades.",
      method:
        "December 22, 2026 · M4 Max, macOS 27.2 · Excel 16.118, GridCraft’s Mac app 0.20.0 and LibreOffice 26.8.3. The workbook has 120,000 rows and about 600,000 formulas. Scripts gave every command in the Mac apps. The times leave out how long a command takes to reach each app. On these five jobs, Calc scored 77.0, a B, Excel 58.4, a C, and GridCraft’s Mac app 29.0, a D. We replaced this test in the grades on December 28. GenOffice Sheets 0.15.893 could filter this file, but couldn’t recalculate or sort it. We checked the front app before and after each step, not in between.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/speed.md",
      runs: speed.runs.map(({ app, tasks }) => ({
        app,
        tasks: tasks.filter(({ task }) => task !== opening),
      })),
      images: [],
    },
    gridcraftWebTrial,
    {
      graded: true,
      apart: true,
      platform: "mac",
      fullGroup: true,
      metric: "Opening, searching and saving on a Mac",
      scope: "Three rounds on one Mac, December 30, 2026",
      summary:
        "**On a Mac, Calc opened the file faster than GenOffice Sheets and finished Find faster**, in all three rounds. Saving a copy was a tie.\n\nThe grades here compare only these two apps on these three jobs. The speed grades in the table come from a different test, where four apps opened, pasted and saved. On the Excel test workbook, GenOffice failed to recalculate, sort or refresh a PivotTable.",
      detailNotes: {
        "GenOffice Sheets":
          "GenOffice Sheets 0.15.893 earned a C and LibreOffice Calc 26.8.4.1 earned an A. Calc’s A is against GenOffice Sheets only, while its speed grade in the table is against Excel, GridCraft and GenOffice Sheets. We left out formulas and PivotTables because on December 22 GenOffice didn’t recalculate the Excel workbook and refused to sort it or refresh its PivotTable.",
      },
      method:
        "On December 30, 2026, we timed GenOffice Sheets 0.15.893 and LibreOffice Calc 26.8.4.1 on one Mac mini with an M4, 16 GB of memory and macOS 26.6.2, with a 1920 × 1080 screen. GenOffice couldn’t reach the internet.\n\nOpening and saving used a workbook with 120,000 rows, eight columns and no formulas. Find used a separate workbook with the same columns and 600,000 rows, where 120 cells matched. Each job started with a fresh profile, a fresh copy of the file and a new process, with the window maximized. We alternated which app went first and used the middle of three rounds. A script sent the clicks and keys, and we recorded the screen as it changed, up to 60 times a second.\n\nOpening starts when we press Open in the file window. We pressed Command-End as soon as the first rows appeared, and the time ends when row 120,001, the last one, is complete and readable. The four-app test used a workbook with about 600,000 formulas and didn’t include that jump, so its opening times can’t be compared with these.\n\nFind starts with the first letter of NEEDSREVIEW typed into an empty search box and ends with the full result list and the count of 120. We clicked Find All right after typing in Calc, and once the match count appeared in GenOffice. That wait counted for GenOffice. We took off the 150 ms our script paused before clicking in Calc. GenOffice’s time ends when it outlines the current match.\n\nBefore saving, we changed D2 from 1 to 777777. Saving starts when we press Save in the save window and ends with the last change to the new file or to the window, leaving out the toolbars, formula bar, status bar and Calc’s sidebar icons. We took off only the time between Calc showing its file format question and our answer. GenOffice reloading the sheet after saving counts. Times that start with a click include the 30 ms the mouse button was held down.\n\nAll six saved copies had 120,001 rows, 777777 in D2 and END120000 in the last row’s receipt. The original files stayed unchanged.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/genoffice-calc-mac.md",
      runs: [
        {
          app: "GenOffice Sheets",
          tasks: [
            {
              task: "Open 120,000 rows and jump to the last cell",
              ms: [4149, 4152, 4155],
              rounds: [1, 2, 3],
            },
            {
              task: "Find all 120 matches",
              ms: [2531, 2540, 2527],
              rounds: [1, 2, 3],
            },
            {
              task: "Save a copy after one edit",
              ms: [1590, 1602, 1587],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "LibreOffice Calc",
          tasks: [
            {
              task: "Open 120,000 rows and jump to the last cell",
              ms: [1496, 1481, 1500],
              rounds: [1, 2, 3],
            },
            {
              task: "Find all 120 matches",
              ms: [1881, 1836, 1903],
              rounds: [1, 2, 3],
            },
            {
              task: "Save a copy after one edit",
              ms: [1571, 1563, 1541],
              rounds: [1, 2, 3],
            },
          ],
        },
      ],
      images: [],
    },
    {
      platform: "mac",
      metric: "Opening, pasting and saving on a Mac",
      scope: "Not graded · Three rounds on one Mac · December 27, 2026",
      summary:
        "**Not graded.** GenOffice Sheets opened the Excel workbook in less than half the time GridCraft’s Mac app took. GridCraft’s Mac app opened the CSV, pasted 20,001 rows and saved a copy sooner.\n\nWe don’t grade this test because it used GridCraft’s Mac app, not the edition Get gives you.",
      method:
        "GenOffice Sheets opened the Excel workbook in 1.9 seconds, against 4.0 for GridCraft’s Mac app. We alternated which app went first, using fresh copies in GenOffice Sheets 0.15.893 and GridCraft 0.20.0. We timed each launch until we could read the last row. For the paste, we checked the last cell of the pasted data. We used the Save As dialog in GenOffice and the save command in GridCraft, then checked both copies and sampled their cells. We kept the first three measurements from an interrupted round and repeated only the missing save for that app. We used the middle time for each job.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/mac-sheets.md",
      images: [],
      runs: [
        {
          app: "GenOffice Sheets",
          tasks: [
            {
              task: "Open an Excel workbook with 120,000 rows",
              ms: [1947, 1928, 1945],
              rounds: [1, 2, 3],
            },
            {
              task: "Open a CSV with 120,000 rows",
              ms: [4662, 4670, 4667],
              rounds: [1, 2, 3],
            },
            {
              task: "Paste 20,001 rows",
              ms: [7361, 7467, 7460],
              rounds: [1, 2, 3],
            },
            {
              task: "Save an Excel copy",
              ms: [5011, 5012, 5015],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "GridCraft",
          tasks: [
            {
              task: "Open an Excel workbook with 120,000 rows",
              ms: [3961, 4044, 4050],
              rounds: [1, 2, 3],
            },
            {
              task: "Open a CSV with 120,000 rows",
              ms: [557, 588, 595],
              rounds: [1, 2, 3],
            },
            {
              task: "Paste 20,001 rows",
              ms: [131, 136, 132],
              rounds: [1, 2, 3],
            },
            {
              task: "Save an Excel copy",
              ms: [2226, 2211, 2236],
              rounds: [1, 2, 3],
            },
          ],
        },
      ],
    },
    {
      platform: "mac",
      metric: "Starting the app and opening a large workbook",
      scope:
        "Not graded · GridCraft’s Mac app, Excel and LibreOffice Calc · December 22, 2026",
      summary:
        "**Not graded.** When starting from a closed app, Excel opened the workbook about a second and a half sooner than GridCraft’s Mac app.",
      method:
        "We also timed starting each app and opening the workbook, but those times don’t count toward the grade, because each app opened at its own window size. For the other five jobs, all windows were the same size.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/speed.md",
      runs: speed.runs.map(({ app, tasks }) => ({
        app,
        tasks: tasks
          .filter(({ task }) => task === opening)
          .map((entry) => ({ ...entry, task: opening + " (not graded)" })),
      })),
      images: [],
    },
  ],
  questions: [
    [
      "What’s the best free alternative to Excel?",
      "**LibreOffice Calc covers the most Excel features**, while GridCraft looks and works the most like Excel. For each of the three editors we tried, fewer than half the workbooks kept our edit and looked right in both apps.",
      "Get LibreOffice Calc",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "Can I keep my Excel macros?",
      "**Calc can run some Excel macros.** GenOffice Sheets and GridCraft can’t run them.\n\nBoth command-line tools preserved the macro code in the .xlsm files they saved. GridCraft’s web editor saved our calculator as .xlsx and stripped out its macros.",
      "What GridCraft keeps in Excel files",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Will it change my codes into dates, like Excel does?",
      "**Typing a product code can change it.** All five apps dropped the leading zeros from 00123.\n\nExcel for Mac treated MAR1 and 1-2 as dates, while Calc kept both as text. GenOffice Sheets, GridCraft’s web editor and Univer converted only 1-2, even though Univer still displayed it as 1-2.\n\nStarting with an apostrophe kept 1-2 and 00123 as typed in GridCraft’s web editor and Univer.",
      "Workbook checks and results",
      "#scoring",
    ],
    [
      "Which apps protect my work if they crash?",
      "**LibreOffice Calc saves recovery copies while you work.** In GenOffice Sheets, save the file once and turn AutoSave on. We haven’t tested what it recovers after a crash. The GridCraft that Agent-Native installs brings unsaved changes back after a crash, except in workbooks with a password. Univer Sheets leaves saving to the app it’s built into.",
      "How recovery works in LibreOffice",
      "https://help.libreoffice.org/latest/en-US/text/shared/guide/doc_autosave.html",
    ],
    [
      "Can I send a file back to someone on Excel?",
      "**A saved file can open in Excel with a different layout.** The table counts copies that kept our edit and looked right in both apps.\n\nThe copies came from GridCraft’s web version, a script in Calc and GenOffice Sheets’ command-line tool. We used GenOffice Sheets’ window to save a different workbook in a separate speed test against Calc.\n\nUniver lists Excel export as a paid feature.",
      "Workbook checks and results",
      "#scoring",
    ],
    [
      "Will a password-protected workbook open?",
      "**GridCraft opens protected workbooks, but strips the password on save.** LibreOffice Calc can set a password when saving, and GenOffice says GenOffice Sheets keeps the original password.",
      "What GridCraft can’t do yet",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
    ],
    [
      "Which computers do they run on?",
      "**GridCraft, LibreOffice Calc and GenOffice Sheets all run on Windows, Mac and Linux**, while GridCraft and Univer Sheets also run in a browser. Excel has Windows, Mac, web and full phone apps.\n\nLibreOffice’s Android app is mainly a viewer, though Collabora Office (based on LibreOffice) edits on iPhone and Android.",
      "Download LibreOffice",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "Why isn’t Google Sheets on this list?",
      "**Google Sheets lives in Google’s cloud**, whereas this guide covers free apps you can run yourself. We cover Google Sheets in its own guide.",
      "Read the Google Sheets guide",
      "/apps/alternatives/google-sheets/",
    ],
  ],
  takeaway:
    "**For spreadsheets you manage yourself, LibreOffice Calc covers the most Excel features** on our list. Choose GridCraft if familiar controls matter more.\n\nChoose **Univer Sheets** to build a spreadsheet into your app. The free local edition can’t open or save Excel files.\n\n**Keep Excel for shared workbooks, macros and Power Query.** A copy that looks right in another editor can still change when a colleague opens it in Excel.",
  method:
    "Of 20 files per app, seven in Calc, six in GridCraft and eight in GenOffice Sheets kept our edit and looked right in both apps. Nine looked right in GenOffice Sheets itself. The Univer Sheets picture shows our test page; the version in Apps & Mods looks a little different. We checked TEXTSPLIT in Univer’s free web version 1.6.3.\n\nIn GenOffice Sheets 0.15.893 on a Mac, we pasted 12 columns over existing data starting at A1 in fresh copies of a workbook with 120,000 records. We pressed Command-Z once and waited a minute. After a 10,000-row paste, row 5,000 was blank on screen and rows 122 to 10,000 were empty in the saved copy. After a 1,000-row paste, row 500 was blank on screen and rows 122 to 1,000 were empty in the saved copy. We didn’t try a second undo before saving. In the saved copy, rows 5 to 121 contained plain numbers where formulas had been. The original file stayed unchanged.\n\nGridCraft’s command-line tool kept macros in all six editable .xlsm files and refused a seventh because the sheet was protected. The PivotTable picture shows GridCraft 0.20.0 in the web editor. For these 20 files, we used GenOffice Sheets’ command-line tool to save copies.\n\nExcel is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nFeatures come from each project’s documentation and from using the apps. We checked formulas, sorting and filtering in Univer Sheets 1.6.3 with a script in a browser. On December 24, 2026, we formatted dates, currency, colors and borders in Excel 16.118 and Univer Sheets 1.6.3. We also looked through the print choices in Excel and GenOffice Sheets 0.15.259, without printing. In Chrome, GridCraft could print a selection, use landscape orientation and fit a sheet on one page. In Agent-Native, the PDF opened in Preview, but text that extended into an empty column could be cut off. In GridCraft 0.20.0, LibreOffice Calc 26.8.4, GenOffice Sheets and Univer Sheets, we typed a new row under a table. In GenOffice Sheets, we tried lookups and totals with two conditions, and in Univer Sheets we looked for ways to open a CSV file and split a column. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more. We graded the version of Univer Sheets you install here. Features that require a separate commercial version earned no points.\n\nWe replaced two of our original 20 workbooks after the first round. Someone who hadn’t seen any results picked the new ones, and every app got the same two. Two of the 20 are sample files that a software library keeps for its own tests. Ten came from their publishers’ own websites. Eight are templates from someone else’s public collection, and we can tell who made them only from the files themselves. GridCraft, LibreOffice Calc and GenOffice Sheets have file grades from 20 workbooks published by other people.\n\nWe put together Univer Sheets 1.6.3 from its maker’s free packages and opened every menu. Nothing there opens or saves an Excel file. We checked in two runs, because the first one missed four small arrows. We didn’t try keyboard shortcuts, side panels or dropping a file on the sheet. The version you install with Get has four more free parts. We didn’t try Excel files in that one, but we searched the code its maker publishes for the same version and found no way to open or save Excel files there.\n\nWe changed one cell in each workbook and saved copies in GridCraft’s web version, with a script in LibreOffice Calc and with GenOffice Sheets’ command-line tool. We opened each copy in Excel for Mac. We counted copies that opened without repairs and kept the edit, copies that also looked right in Excel, and copies that looked right in both apps. We checked values, number formats, colors, charts and pictures on the first screen. For every workbook that passed, we also looked at each sheet with a drawing, both in the app and in the saved copy in Excel. A drawing that had lost a part counted as a fault. In one workbook that passed in GridCraft and LibreOffice Calc, the bottom and right side of a picture were outside the app’s window. It was complete in the saved copies. We allowed small spacing changes, different fonts and missing bold text. At least two AI models judged each picture without being told which app it came from. Where they disagreed and it could change the result, another reader looked without seeing their answers, at least once using the same model as an earlier reader. That reader’s answer didn’t always settle it. In a few cases, we made the final decision ourselves or measured the picture. If a picture looked stretched, we measured it against Excel’s version. A picture failed if its shape was at least 20% wider or narrower for its height than in Excel, for all three apps. In two workbooks saved by LibreOffice Calc, three of four AI readers accepted the copy. We counted both as fails because a picture was clearly stretched. We set our exact limits for stretching after those readings, when we already knew they would decide the result for one of the two workbooks. In one GridCraft workbook, three of five AI readers accepted the copy. We counted it as a fail because a blue arrow had turned black, and our rule was that every color must stay the same. After we saw a count displayed as dollars, we checked number formats across the workbooks and counted that change as a failure.\n\nFor macros, we changed a cell in public workbooks using the command-line tools for GridCraft and GenOffice Sheets, then checked that the macro code inside was identical. LibreOffice Calc saved one such workbook. It kept the macros but rewrote the part of the file that holds them. We didn’t run the macros afterwards. We checked the PivotTable and XLOOKUP and measured speed in GridCraft’s Mac app.\n\nFor speed, we timed six jobs on one workbook with 120,000 rows, in the Mac apps of Excel, GridCraft and LibreOffice Calc. Five of them count toward the grade. Scripts gave every command, and we took off the time each app’s commands need to arrive. Four rounds of recalculating, filtering, sorting and saving ran in the afternoon of December 22, 2026, and a fifth that evening. The Mac was busy with other work in the afternoon, but within limits we set beforehand. Starting the app with the workbook, and refreshing the PivotTable, were timed that evening. Every app was closed before it was timed starting up. The Performance section says where each job ends and how the grade works. We also timed GenOffice Sheets against Calc alone on a different Mac, opening, searching and saving a plain workbook. We timed Univer Sheets 1.7.0 separately against GridCraft in Chrome on a Mac.\n\nEach app’s user feedback sources are listed with its reports. The grade is the share that are positive, with mixed reports counting as half. We don’t count reviews of Excel’s iPhone and iPad app. People use GitHub to report problems, so what they say there can appear among the quotes but never counts toward a grade.",
};
