import {
  googleSheetsTrial,
  calcGridcraftMacTrial,
  univerGridcraftMacTrial,
} from "../google-sheets-performance";
import type { GuideData } from "./types";

const GRIDCRAFT = "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/";
const UNIVER = "https://docs.univer.ai/guides/sheets/features/";
const PRICES = "https://univer.ai/pricing/";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheets: GuideData = {
  slug: "google-sheets",
  trial: googleSheetsTrial,
  additionalTrials: [univerGridcraftMacTrial, calcGridcraftMacTrial],
  links: [
    {
      label: "Google Sheets: print area and orientation",
      href: "https://support.google.com/docs/answer/7663148?hl=en",
    },
    {
      label: "Google Sheets: sheet operations",
      href: "https://support.google.com/docs/answer/1218656?hl=en",
    },
    {
      label: "Google Sheets: formula instructions",
      href: "https://support.google.com/docs/answer/75943?hl=en",
    },
    {
      label: "Univer Sheets: freeze selection command",
      href: "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets-ui/src/commands/commands/set-frozen.command.ts#L117-L118",
    },
  ],
  grid: {
    apps: ["Google Sheets", "GridCraft", "Univer Sheets", "LibreOffice Calc"],
    rows: [
      {
        id: "cell-formulas",
        name: "Cell formulas",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four include spreadsheet formulas. Functions such as QUERY and GOOGLETRANSLATE belong to Google Sheets. GridCraft has FILTER and SORT, but in its command-line tool, some written for Google Sheets gave a wrong answer or an error. Nine formulas on a small list gave the right answers in Univer Sheets.",
        sources: [
          "https://support.google.com/docs/table/25273?hl=en",
          `${GRIDCRAFT}function-parity.md`,
          `${UNIVER}core/formula`,
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/04060100.html",
        ],
      },
      {
        id: "format-cells",
        name: "Format numbers and cells",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four format numbers, dates and currencies, and set cell colors and borders.",
        sources: [
          "https://support.google.com/docs/answer/46973?hl=en",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md?plain=1#L296-L313",
          "#scoring",
          "https://github.com/LibreOffice/help/blob/fe84c3c561b6b441ee1cfa6ab99af0b4d66a6f4e/source/text/scalc/01/05020000.xhp",
        ],
        tested: [2],
      },
      {
        id: "freeze-panes",
        name: "Freeze rows and columns",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four freeze the header row and first column while you scroll. Google Sheets freezes up to the current row from the View menu.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/09%3A_Working_with_Spreadsheets/9.08%3A_Formatting_and_Templates_in_Google_Sheets",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/parity-checklist.md",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets/src/facade/f-worksheet.ts#L1920-L1936",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/line_fix.xhp?plain=1#L42-L51",
        ],
      },
      {
        id: "several-sheets",
        name: "Work across several sheets",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four let a formula refer to a cell on another sheet. For example, a summary sheet can add up sales from a January sheet.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/09:_Working_with_Spreadsheets/9.05:_Google_Sheets_Basics",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/crates/engine/tests/it/cross_sheet_cut.rs#L43-L55",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/engine-formula/src/engine/reference-object/__tests__/cell-reference-object.spec.ts#L24-L35",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/multitables.xhp",
        ],
      },
      {
        id: "sorting-and-filtering",
        name: "Sorting and filtering",
        values: ["verified", "verified", "verified", "verified"],
        note: "Google Sheets also has filter views, so you can narrow a list without changing what your teammates see. In GridCraft, clear the filter before you delete rows. In Univer Sheets, deleting filtered rows left the hidden ones alone.",
        sources: [
          "https://support.google.com/docs/answer/3540681?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          `${UNIVER}filter`,
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/autofilter.html",
        ],
      },
      {
        id: "conditional-formatting",
        name: "Color cells by their value",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four can change a cell’s background color when its value rises above a number you choose.",
        sources: [
          "https://workforce.libretexts.org/Bookshelves/Information_Technology/Computer_Applications/Workplace_Software_and_Skills_(OpenStax)/09%3A_Working_with_Spreadsheets/9.08%3A_Formatting_and_Templates_in_Google_Sheets",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md#L309-L312",
          "https://github.com/dream-num/univer/blob/v1.6.3/packages/sheets-conditional-formatting/src/models/calculate-unit-v2/__tests__/calculate.highlight.spec.ts#L212-L244",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/cellstyle_conditional.xhp?plain=1#L40-L54",
        ],
      },
      {
        id: "charts",
        name: "Charts that follow your data",
        values: ["verified", "partial", "missing", "partial"],
        note: "Ordinary charts work in GridCraft. Its documentation says you can’t add error bars. Univer Sheets has charts only in its paid commercial version. Calc makes ordinary charts, but a Pareto chart stayed blank in our Excel file test.",
        sources: [
          "https://support.google.com/docs/answer/63824?hl=en",
          `${GRIDCRAFT}chart-parity.md`,
          PRICES,
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/chart_insert.html",
        ],
      },
      {
        id: "pivots",
        name: "PivotTables",
        values: ["verified", "partial", "mod", "verified"],
        mod: "Quick pivot",
        note: "A PivotTable sums up a long list by group. A simple PivotTable in GridCraft’s Mac app gave the right totals. GridCraft doesn’t support calculated items. Univer Sheets can make a one-time summary with the Quick pivot mod.",
        sources: [
          "https://support.google.com/docs/answer/1272900?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/datapilot.html",
        ],
      },
      {
        id: "excel-files",
        name: "Opens and saves Excel files",
        values: ["verified", "verified", "missing", "verified"],
        note: "Google Sheets can edit an Excel file in Drive and save it in the same format. Univer’s maker sells Excel import and export only in the paid commercial version.",
        sources: [
          "https://support.google.com/docs/answer/9331167?hl=en",
          `${GRIDCRAFT}file-format-parity.md`,
          PRICES,
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
        ],
      },
      {
        id: "live-coauthoring",
        name: "Several people editing at once",
        values: ["verified", "missing", "missing", "partial"],
        note: "Google Sheets shows edits as people type. Univer Sheets has this only in its paid commercial version. In Calc, people can edit a shared file together, but their changes merge when they save.",
        sources: [
          "https://support.google.com/drive/answer/2494822?hl=en",
          `${GRIDCRAFT}gaps.md`,
          PRICES,
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
        ],
      },
      {
        id: "print-sheet",
        name: "Print a sheet",
        values: ["verified", "partial", "missing", "verified"],
        note: "In Google Sheets, choose Current sheet, set the orientation and select Scale → Fit to page to print the whole sheet on one page. GridCraft lists the print area, orientation and scaling. GridCraft can cut off text that spills into an empty neighboring column. Widen the column containing the text first. In Agent-Native, Print opens a PDF. Print it from your PDF viewer. Univer Sheets has printing only in its paid version.",
        sources: [
          "https://spreadsheetpoint.com/print-selected-cells-google-sheets/",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/parity-checklist.md",
          "https://univer.ai/pricing/",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/05080100.xhp",
        ],
        tested: [1],
      },
      {
        id: "cell-comments",
        name: "Comments on a cell",
        values: ["verified", "verified", "verified", "partial"],
        note: "Calc lets you attach a comment to a cell. We could confirm replies only in Google Sheets, GridCraft and Univer Sheets. In Google Sheets, your teammates see it right away. In GridCraft it stays in the file until you send it to someone.",
        sources: [
          "https://support.google.com/docs/answer/65129?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          `${UNIVER}comments`,
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/guide/note_insert.xhp",
        ],
      },
      {
        id: "version-history",
        name: "Version history",
        values: ["verified", "missing", "missing", "partial"],
        note: "Google Sheets lets you open and restore earlier versions. Univer Sheets has this only in its paid commercial version. In GridCraft, save copies as you go. In Calc, choose File > Versions to save a version you can reopen later. You have to save those versions yourself.",
        sources: [
          "https://support.google.com/docs/answer/190843?hl=en",
          "https://github.com/storytold/gridcraft/issues/243",
          `${UNIVER}edit-history`,
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/shared/guide/redlining_versions.xhp",
        ],
      },
      {
        id: "data-from-another-spreadsheet",
        name: "Live data from another spreadsheet",
        values: ["verified", "missing", "partial", "verified"],
        note: "Google Sheets does this with IMPORTRANGE, which updates while the sheet is open. GridCraft can’t, and a file from Google keeps the last value it had. In Univer Sheets, developers can load two spreadsheets together and link them with a formula. Calc can reload a named range from another workbook at an interval you choose.",
        sources: [
          "https://support.google.com/docs/answer/3093340?hl=en",
          `${GRIDCRAFT}file-format-parity.md`,
          `${UNIVER}core/formula`,
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/scalc/01/04090000.xhp",
        ],
      },
      {
        id: "macros-and-scripts",
        name: "Macros and scripts",
        values: ["verified", "partial", "partial", "partial"],
        note: "Google Sheets can record a macro or run a script you write. GridCraft can record and replay its own macros, according to its documentation, but it can’t run Google’s. Univer Sheets has no recorder or script editor, but developers can control it with code. Calc records its own macros but can’t run Google Apps Script.",
        sources: [
          "https://support.google.com/docs/answer/7665004?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://docs.univer.ai/guides/sheets/getting-started/facade",
          "https://github.com/LibreOffice/help/blob/7decc199d5601038108cf04c2e265853d5c83a12/source/text/shared/guide/macro_recording.xhp",
        ],
      },
      {
        id: "phone-app",
        name: "An app for your phone",
        values: ["verified", "missing", "missing", "partial"],
        note: "Google Sheets has apps for iPhone, iPad and Android, though one person found it painful to use on a phone. LibreOffice Viewer for Android offers experimental editing. GridCraft and Univer Sheets have no phone app.",
        sources: [
          "https://support.google.com/docs/answer/6000292?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://docs.univer.ai/guides/sheets",
          "https://github.com/LibreOffice/core/blob/716a26446fbd693b3c87ada3c6aa0a67f26e3d1b/android/app/res/values/strings.xml#L4-L33",
        ],
      },
    ],
  },
  gridIntro:
    "All four handle formulas, sorting and filtering. If you work together, **Google Sheets shows changes as you type.** LibreOffice Calc combines edits when you save a shared file.",
  feedback: [
    {
      name: "Google Sheets",
      love: "**People like sharing a sheet with others**. Some use it for tasks, budgets or trip plans. One likes having nothing to install or save by hand.",
      miss: "People report **slowdowns in large sheets**, crashes, limits on automation and mistakes by Gemini.",
      quotes: [
        {
          text: "… google sheets is so much easier if you have more than one person interacting with the data. It just works, easily, every time.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45437467",
          emphasis: "so much easier",
        },
      ],
    },
    {
      name: "GridCraft",
      love: "That it **covers everyday spreadsheets**. Some also call it fast.",
      miss: "**Excel features that aren’t there yet** and fonts that don’t show up in the list. Some say large files lag or freeze the window. One person lost work.",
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
      name: "Univer Sheets",
      love: "One developer who builds with it calls it **very powerful**.",
      miss: "The same developer found it hard to use and wanted **better documentation**.",
      quotes: [
        {
          text: "My experience with it has been that it's very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42099219",
          emphasis: "very powerful, but quite difficult to use",
        },
      ],
    },
    {
      name: "LibreOffice Calc",
      love: "People use Calc for **everyday spreadsheets** and say it opens their Excel files.",
      miss: "Some miss **Excel features**. One person reported slowdowns and crashes with large sheets.",
    },
  ],
  questions: [
    [
      "What’s the best free alternative to Google Sheets?",
      "**LibreOffice Calc suits private Excel files**, and GridCraft is a familiar alternative for solo work. Google Sheets is already free for teams.\n\nUniver Sheets lets developers build a spreadsheet into their own app.",
      "Download LibreOffice",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "What gets left behind when I move a sheet?",
      "**Sharing, earlier versions and Apps Script stay with the original.** Google-specific formulas can keep stale results, and some FILTER and SORT formulas failed in GridCraft.",
      "How Google Sheets downloads a file",
      "https://support.google.com/docs/answer/9331167?hl=en",
    ],
    [
      "Will a slow Google Sheet run faster in GridCraft?",
      "**GridCraft’s web editor recalculated a large Excel workbook almost three times as fast as Google Sheets.** Google Sheets was faster at pasting and sorting. Some users report delays or freezes with large files in GridCraft.\n\nDownload an Excel copy and check the totals as well as the wait.",
      "Get GridCraft",
      "/apps/store/gridcraft/",
    ],
    [
      "Can a team edit together in GridCraft?",
      "**No.** One person works on a file at a time, and there’s no shared link.",
      "What GridCraft can’t do yet",
      `${GRIDCRAFT}gaps.md`,
    ],
    [
      "When is Excel a better choice?",
      "**When you need live editing outside Google.** Excel on the web is free and lets several people edit at once in Microsoft’s cloud, while the desktop app costs money.",
      "Compare Excel alternatives",
      "/apps/alternatives/excel/",
    ],
    [
      "Which computers do they run on?",
      "**Google Sheets runs in any modern browser and on phones**, while Calc and GridCraft offer desktop apps for Windows, Mac and Linux.\n\nUniver Sheets runs in a browser; Agent-Native offers Univer on Mac and installs GridCraft’s web editor.",
      "Get Univer Sheets",
      "/apps/store/univer/",
    ],
  ],
  takeaway:
    "**Try GridCraft or LibreOffice Calc for a personal spreadsheet** on your own computer. **Stay with Google Sheets for shared links, permissions and version history.**\n\nUse **Univer Sheets** to embed a spreadsheet in your app. The free local edition leaves out live collaboration and version history.\n\nKeep a shared budget in Sheets if it relies on IMPORTRANGE to update prices or totals from another file.",
  method:
    "The Univer Sheets picture shows our test page; the version in Apps & Mods looks a little different. Google’s release notes don’t always say when an update reached everyone, so we couldn’t confirm a full year of release dates for Google Sheets.\n\nFor Google Sheets printing, we read Google’s help and Spreadsheet Point’s February 27, 2021 guide. We checked both sources on December 26, 2026. We made a PivotTable in GridCraft’s Mac app. We checked formulas with GridCraft’s command-line tool. We checked formulas, sorting and filtering in Univer Sheets 1.6.3 with a script in a browser. On December 24, 2026, we formatted dates, currency, colors and borders in the edition that Get installs. In Chrome, GridCraft could print a selection, use landscape orientation and fit a sheet on one page. In Agent-Native, the PDF opened in Preview, but text that extended into an empty column could be cut off. Other features come from documentation. Univer lists Excel import and export as paid features. The score is the share of the list an app covers, with partial support, or support through a mod, counting as half. A is 90 or more, B is 75 or more, C is 50 or more. We graded the version of Univer Sheets you install here. Features that require a separate commercial version earned no points.\n\nGridCraft first came out in October 2026. Its Development grade covers one full month.\n\nWe put together Univer Sheets 1.6.3 from its maker’s free packages and opened every menu. Nothing there opens or saves an Excel file, including one downloaded from Google Sheets. We checked in two runs, because the first one missed four small arrows. We didn’t try keyboard shortcuts, side panels or dropping a file on the sheet. The version you install with Get has four more free parts. We didn’t try Excel files in that one, but we searched the code its maker publishes for the same version and found no way to open or save Excel files there.\n\nLibreOffice Calc’s compatibility grade comes from our Excel comparison. A script edited and saved 20 published Excel workbooks in Calc. Seven looked right in Calc and again in Excel with our edit intact. We timed Calc against GridCraft on a workbook with 120,000 rows. We timed Google Sheets separately against GridCraft. We didn’t test a Google Sheets download in Calc.\n\nGridCraft’s file grade comes from our Excel comparison: 6 of 20 published workbooks kept our edit and looked right in GridCraft and back in Excel.\n\nAs a separate check that isn’t in the grade, we opened 10 other published workbooks. Eight opened with the right sheet names and cell contents. Personal Scorecard differed in hundreds of cells, and Interactive Dashboard showed #REF! in seven formula cells.\n\nWe used GridCraft 0.20.0’s command-line tool on Linux without signing in. It shares the engine and file reader of the web edition Get installs.\n\nWe compared displayed values, allowing for currency, percent, date and accounting formats, and recalculated formulas with the tool’s own check. We skipped formulas based on today’s date or random numbers because their results can change each time.\n\nWe didn’t compare charts, pictures, colors or page layout. We haven’t tested saving back to Google Sheets yet.\n\nFor the formula check, we made a small workbook with formulas stored the way Google Sheets stores them in an Excel download. We used GridCraft’s command-line tool to open the workbook, change one number and save it. SUM and a FILTER with one condition gave the new answer. QUERY and ARRAYFORMULA should have changed too, but kept their old one. In a second file, SPLIT kept its old answer, a FILTER with two conditions gave a wrong total, and SORT from high to low showed an error. GridCraft gave no warning about the frozen formulas or the wrong total. We didn’t test a live IMPORTRANGE. GridCraft’s documentation says formulas like that keep their saved value. A report about the missing warning was closed on December 17, 2026, after version 0.20.0 came out, so a later version may tell you.\n\nWe count the share of full months with a dated app release, up to the last 12 months. If missing months could change the letter, we leave the grade blank. An app with fewer than six full months also needs two public updates after its first release, at least two weeks apart. Univer Sheets is counted through the project it belongs to. The charts show changes to the code and don’t affect the score.\n\nEach app’s user feedback sources are listed with its reports. The grade is the share that are positive, with mixed reports counting as half. We don’t count reviews of the Google Sheets iPhone and iPad app. People use GitHub to report problems, so what they say there can appear among the quotes but never counts toward a grade.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Sheets.\n\nGoogle Sheets is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
