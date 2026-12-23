import speed from "../../../../../scripts/store-evidence/fieldwork/excel/speed.json";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excel: GuideData = {
  slug: "excel",
  grid: {
    apps: [
      "Microsoft Excel",
      "GridCraft",
      "LibreOffice Calc",
      "GenOffice Sheets",
      "Univer Sheets",
    ],
    rows: [
      {
        id: "excel-macros",
        name: "Excel macros",
        values: ["verified", "missing", "partial", "missing", "missing"],
        note: "LibreOffice Calc runs some of them if you allow it in its security settings. GenOffice Sheets can’t run them, but its command-line tool kept them in the workbooks we saved. GridCraft’s web version, the one in our Store, leaves them out. Its command-line tool kept them. We haven’t tested whether its desktop app does.",
        sources: [
          "https://support.microsoft.com/en-us/excel/run-a-macro-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://docs.univer.ai/guides/sheets",
        ],
      },
      {
        id: "importing-and-cleaning-data-on-repeat",
        name: "Importing and cleaning data on repeat",
        values: ["verified", "missing", "partial", "missing", "missing"],
        note: "Excel does this with Power Query. LibreOffice Calc has a simpler tool, Data Provider, that imports web pages, CSV and XML files and can split, merge and sort them. It can’t run Excel’s queries. GenOffice Sheets keeps the queries in your file, according to its documentation, but can’t refresh them.",
        sources: [
          "https://support.microsoft.com/en-us/excel/about-power-query-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/data_provider.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://docs.univer.ai/guides/sheets",
        ],
      },
      {
        id: "several-people-editing-at-once",
        name: "Several people editing at once",
        values: ["verified", "missing", "partial", "missing", "missing"],
        note: "Excel shows everyone’s changes as they type. LibreOffice Calc lets several people edit a shared file, but changes are combined only when each person saves. Univer Sheets has it only in its paid version. GenOffice Sheets doesn’t have it. A proposal to add it was closed in December 2026.",
        sources: [
          "https://support.microsoft.com/en-us/excel/co-author-a-workbook",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
          "https://github.com/genspark-ai/genoffice/pull/2826",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "pivottables",
        name: "PivotTables",
        values: ["verified", "partial", "verified", "verified", "mod"],
        note: "A PivotTable sums up a long list by group. We made a simple one in GridCraft’s Mac app, and its totals matched Excel’s. GridCraft has no calculated items, and a Distinct Count turns into a plain Count if you refresh it in Excel. People report that some PivotTables lose fields when it saves, or turn into plain numbers that no longer update. GenOffice Sheets has them too, according to its documentation, but we haven’t tested those. Univer Sheets can make a one-time summary with the Quick pivot mod.",
        sources: [
          "https://support.microsoft.com/en-us/excel/calculate-values-in-a-pivottable",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/datapilot.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
        ],
      },
      {
        id: "charts-that-follow-your-data",
        name: "Charts that follow your data",
        values: ["verified", "partial", "partial", "partial", "missing"],
        note: "Ordinary charts work in all of them except Univer Sheets, which sells charts as a paid add-on. Special types are harder. A Pareto chart became a histogram in GridCraft’s web version, and stayed blank in LibreOffice Calc and GenOffice Sheets. GenOffice Sheets also leaves out some details, such as second axes and trendlines.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/chart_insert.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "opens-and-saves-excel-files",
        name: "Opens and saves Excel files",
        values: ["verified", "verified", "verified", "verified", "missing"],
        note: "Univer Sheets needs its commercial version for this. How well the others do it is under Compatibility.",
        sources: [
          "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "sorting-and-filtering",
        name: "Sorting and filtering",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Every app sorts a column and filters a table down to the rows you want. In GridCraft, clear the filter before you delete rows. People report that it deletes the hidden ones too.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/autofilter.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/filter",
        ],
      },
      {
        id: "cell-formulas",
        name: "Cell formulas",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five calculate everyday formulas like SUM, IF and COUNTIF. The formulas we saved from GridCraft’s web version kept working in Excel.",
        sources: [
          "https://support.microsoft.com/en-us/excel/overview-of-formulas-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/04060100.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/core/formula",
        ],
      },
    ],
  },
  gridIntro:
    "For everyday work, **four of the five cover the basics**: formulas, filters, Excel files and ordinary charts. Excel pulls ahead when you need macros, Power Query or several people in one workbook.",
  feedback: [
    {
      name: "Microsoft Excel",
      love: "**Trying out an idea quickly.** One person says nothing beats how you can think, make a change and see the result.",
      miss: "**Macros that work on every computer.** One person says macros from colleagues on Windows still break regularly on their Mac.",
      quotes: [
        {
          text: 'the experience of "think/change/see-results" is second to none',
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37452416",
        },
        {
          text: "Excel on Mac has been closing the gap, but VBA macros from Windows colleagues still break regularly",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47322931",
        },
      ],
    },
    {
      name: "GridCraft",
      love: "That it **covers everyday spreadsheets and feels fast**.",
      miss: "**Excel features that aren’t there yet** and fonts that don’t show up in the list. A few people lost work, or found cells turned black when the file went back to Excel.",
      quotes: [
        {
          text: "I used gridcraft and it worked incredibly well for my needs.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50662657",
        },
      ],
    },
    {
      name: "LibreOffice Calc",
      love: "That it **handles everyday spreadsheets**. Some also say their Excel files open well enough to switch.",
      miss: "**Excel features that aren’t there**, and an easier interface. One person found Calc slow and prone to crashes on large sheets.",
    },
    {
      name: "GenOffice Sheets",
      love: "One blogger uses it often and likes that it has charts and PivotTables.",
      miss: "**Smoother scrolling and quicker filtering.** One person’s workbook lags as they scroll through sheets of about 2,000 rows, and another finds filtering too slow. A third had a chart cut off when they turned a workbook into a PDF with GenOffice’s command-line tool.",
    },
    {
      name: "Univer Sheets",
      love: "One developer who builds with it calls it **very powerful**.",
      miss: "The same developer found it hard to set up and wanted **better documentation**.",
      quotes: [
        {
          text: "My experience with it has been that it's very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42099219",
        },
      ],
    },
  ],
  trial: {
    metric: "Six everyday jobs on one large workbook",
    scope:
      "The Excel speed test covered only the Mac versions of Excel, GridCraft and LibreOffice Calc. We timed starting the app and opening a large workbook, recalculating, filtering, sorting, refreshing a PivotTable and saving on one M4 Max.",
    summary:
      "All three apps ran the same six jobs on the same workbook, one after another, and the order changed every round. We checked that each result was correct before counting its time.",
    method:
      "December 22, 2026 · M4 Max, macOS 27.2 · Excel 16.118, GridCraft 0.20.0 and LibreOffice 26.8.3. The workbook has 120,000 rows and about 600,000 formulas. Our Store installs GridCraft’s web version. Scripts gave every command in the Mac apps. The times leave out how long a command takes to reach each app. Any app within a tenth of a second of the fastest gets full credit. We chose this rule about small differences after these runs. Without it, LibreOffice Calc would get a C, and the other grades would stay the same.",
    source:
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/speed.md",
    runs: speed.runs,
    images: [],
  },
  questions: [
    [
      "What’s the best free alternative to Excel?",
      "LibreOffice Calc. It covers more of what Excel does than the other free apps here, and only GenOffice Sheets did as well in our file test. Its menus are laid out differently, so expect to hunt at first. GridCraft looks and works the most like Excel, but fewer of our workbooks passed in it. Don’t pick either one if you send workbooks back and forth with people on Excel. Some copies saved by a script in Calc or by GridCraft’s web version looked wrong when we reopened them in Excel. No free app here is safe for a designed workbook, so keep Excel for those.",
      "Get LibreOffice Calc",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "Can I keep my Excel macros?",
      "Excel is the only one here that runs them all. LibreOffice Calc runs some. GenOffice Sheets and GridCraft can’t run them. Both kept them in the file when we saved with their command-line tools, but GridCraft’s web version leaves them out. We haven’t tested whether either desktop app does, so keep your original.",
      "What GridCraft keeps in Excel files",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Will it change my codes into dates, like Excel does?",
      "**Sometimes, but less often than Excel did for us.** All four free apps left MAR1 alone, and Excel for Mac turned it into a date. We typed the codes in Excel and GenOffice Sheets, and used a script in the other three. A code like 1-2 still becomes a date in GridCraft, GenOffice Sheets and Univer Sheets, but not in LibreOffice Calc. Like Excel, all four drop the zeros from 00123 as you type. Start with an apostrophe to keep a code exactly as typed. GenOffice Sheets also leaves codes alone when you open a CSV file.",
      "How we tested the files",
      "#scoring",
    ],
    [
      "Which apps protect my work if they crash?",
      "**LibreOffice Calc saves recovery copies while you work.** GenOffice Sheets and GridCraft each have an AutoSave switch that starts off, so save the file once and turn it on. In GridCraft’s web version, Save downloads a copy. We haven’t tested what either app recovers after a crash. Univer Sheets leaves saving to the app it’s built into.",
      "How recovery works in LibreOffice",
      "https://help.libreoffice.org/latest/en-US/text/shared/guide/doc_autosave.html",
    ],
    [
      "Can I send a file back to someone on Excel?",
      "Yes, from GenOffice Sheets, GridCraft and LibreOffice Calc. **Open the copy in Excel before you send it.** Plain tables held up best when we changed a cell and saved. GenOffice Sheets’ command-line tool made the most faithful copies. We haven’t tested saving from its window. The open-source version of Univer Sheets can’t save Excel files.",
      "How we tested the files",
      "#scoring",
    ],
    [
      "Will a password-protected workbook open?",
      "GridCraft’s documentation says it can open a protected workbook, but the copy it saves has no password. LibreOffice Calc can set one when you save. GenOffice’s documentation says GenOffice Sheets keeps the same password when it saves.",
      "What GridCraft can’t do yet",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
    ],
    [
      "Which computers do they run on?",
      "GridCraft, LibreOffice Calc and GenOffice Sheets all have desktop apps for Windows, Mac and Linux. GridCraft also runs in a browser. Univer Sheets is made for the browser. Excel has desktop apps for Windows and Mac, and a web version for everything else. On a phone, Excel has a full app. LibreOffice’s own Android app is mainly a viewer, but Collabora Office, an app based on LibreOffice, can edit on iPhone and Android.",
      "Download LibreOffice",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "Why isn’t Google Sheets on this list?",
      "Google Sheets is free and good for working together, but it keeps your spreadsheets in Google’s cloud. This guide covers free apps you can run and change yourself. We compare Google Sheets in its own guide.",
      "Read the Google Sheets guide",
      "/apps/alternatives/google-sheets/",
    ],
  ],
  takeaway:
    "**Yes, for the spreadsheets you keep yourself.** Start with LibreOffice Calc. Choose GridCraft if you’d rather have something that looks like Excel and your workbooks stay with you. Keep Excel for macros, Power Query and live editing, and for any workbook you send back and forth.",
  method:
    "Features come from each project’s documentation and from using the apps. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more.\n\nFor compatibility, we used 20 public Excel workbooks: plain tables, reports and designed templates. We opened each one in GridCraft’s web version, LibreOffice Calc and GenOffice Sheets, compared the first screen with Excel’s, changed one cell, saved, and opened the copy in desktop Excel. GridCraft’s copies came from its web version, LibreOffice Calc’s from a script and GenOffice Sheets’ from its command-line tool. We haven’t tested saving from GenOffice Sheets’ own window. A workbook passes if the first screen shows every value, color, chart and picture Excel shows, Excel opens the copy without offering to repair it, and the copy looks right there too. Different fonts, missing bold and small spacing changes are fine. We set that rule after seeing three workbooks in GridCraft and before looking at the other apps. Two readers judged most pictures, one without knowing which app was which. The stricter answer counted unless a measurement or our own edit explained the difference. A third reader checked the other workbooks and the disputed points. Later we saw that LibreOffice Calc had turned a count of units into dollars. We decided that counts as a fail, and checked the number formats in every copy for the same change.\n\nGenOffice Sheets and LibreOffice Calc each passed 9 of 20, GridCraft 6 of 20. Of GenOffice’s copies, 19 looked right in Excel and one needed repair. All eight designed templates had black areas in GenOffice. Excel asked to repair six Calc copies, all templates. Calc missed a C by one workbook. Either of two close calls would have made the difference. A sales table showed 1,321 units as $1,321.00 and a box of black text turned blue in a company valuation. In Excel, 11 copies each from Calc and GridCraft looked right. All GridCraft copies opened without a repair message, but nine looked wrong in Excel and five more looked right there but wrong in GridCraft. Some lost table colors or state names, and a chart changed type. Univer Sheets scored 0 of 20 because we couldn’t open the files in the free version. Excel’s A is for its own format. We didn’t measure it.\n\nFor macros, we changed a cell in public workbooks using the command-line tools for GridCraft and GenOffice Sheets, then checked that the macro code inside was identical. LibreOffice Calc saved one such workbook. It kept the macros but rewrote the part of the file that holds them. We didn’t run the macros afterwards. We tried one workbook with a password in GridCraft and LibreOffice Calc. We checked the PivotTable and XLOOKUP and measured speed in GridCraft’s Mac app. The workbook compatibility test used GridCraft’s web version, the one our Store installs. The open-source version of Univer Sheets can’t open Excel files, so we put the data in with code for the pictures.\n\nFor speed, we timed six jobs on one workbook with 120,000 rows, in the Mac apps of Excel, GridCraft and LibreOffice Calc. Scripts gave every command, and we took off the time each app’s commands need to arrive. Four rounds of recalculating, filtering, sorting and saving ran in the afternoon of December 22, 2026, and a fifth that evening. The Mac was busy with other work in the afternoon, but within limits we set beforehand. Starting the app with the workbook, and refreshing the PivotTable, were timed that evening. Every app was closed before it was timed starting up. The Performance section says where each job ends and how the grade works. We didn’t time GenOffice Sheets or Univer Sheets.\n\nWe count the share of full months with a dated app release, up to the last 12 months. We need at least six full months and a complete record. LibreOffice Calc and Univer Sheets are counted through the projects they belong to. The charts show changes to the code and don’t affect the score.\n\nWe count Hacker News comments for Excel, GridCraft and LibreOffice Calc. We also count Linux app store reviews for GridCraft and LibreOffice Calc. The grade is the share that are positive, with mixed reports counting as half. We don’t count reviews of Excel’s iPhone and iPad app. People use GitHub to report problems, so what they say there can appear among the quotes but never counts toward a grade.",
};
