import speed from "../../../../../scripts/store-evidence/fieldwork/excel/speed.json";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const opening = "Start the app and open a large workbook";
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
        id: "cell-formulas",
        name: "Cell formulas",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five include spreadsheet formulas. In GridCraft’s Mac app, XLOOKUP found the same price as in Excel. In Univer Sheets, nine formulas we tried on a small list gave the right answers.",
        sources: [
          "https://support.microsoft.com/en-us/excel/overview-of-formulas-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/04060100.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/core/formula",
        ],
      },
      {
        id: "sorting-and-filtering",
        name: "Sorting and filtering",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Every app sorts a column and filters a table down to the rows you want. In GridCraft, clear the filter before you delete rows. In Univer Sheets, deleting filtered rows left the hidden ones alone.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/autofilter.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/filter",
        ],
      },
      {
        id: "charts-that-follow-your-data",
        name: "Charts that follow your data",
        values: ["verified", "partial", "partial", "partial", "partial"],
        note: "Ordinary charts work in all of them except the free version of Univer Sheets. Its maker sells charts in the paid commercial version. Special types are harder. GridCraft’s documentation lists no support for error bars. A Pareto chart stayed blank in LibreOffice Calc and GenOffice Sheets. GenOffice Sheets also leaves out some details, such as second axes and trendlines.",
        sources: [
          "https://support.microsoft.com/en-us/excel/basic-tasks-in-excel-for-the-web",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/chart_insert.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "pivottables",
        name: "PivotTables",
        values: ["verified", "partial", "verified", "verified", "mod"],
        mod: "Quick pivot",
        note: "A PivotTable sums up a long list by group. We made a simple one in GridCraft’s Mac app, and its totals matched Excel’s. GridCraft has no calculated items, and a Distinct Count turns into a plain Count if you refresh it in Excel. GenOffice Sheets documents PivotTables, but we haven’t tested them there. Univer Sheets can make a one-time summary with the Quick pivot mod.",
        sources: [
          "https://support.microsoft.com/en-us/excel/calculate-values-in-a-pivottable",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/datapilot.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
        ],
      },
      {
        id: "opens-and-saves-excel-files",
        name: "Opens and saves Excel files",
        values: ["verified", "verified", "verified", "verified", "partial"],
        note: "Univer lists Excel import and export as paid features. See Compatibility for our file results.",
        sources: [
          "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/",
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
        values: ["verified", "missing", "partial", "missing", "partial"],
        note: "Excel shows everyone’s changes as they type. LibreOffice Calc lets several people edit a shared file, but changes are combined only when each person saves. Univer Sheets has it only in its paid commercial version. GenOffice Sheets doesn’t have it. A proposal to add it was closed in December 2026.",
        sources: [
          "https://support.microsoft.com/en-us/excel/co-author-a-workbook",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
          "https://github.com/genspark-ai/genoffice/pull/2826",
          "https://univer.ai/pricing/",
        ],
      },
      {
        id: "excel-macros",
        name: "Excel macros",
        values: ["verified", "missing", "partial", "missing", "missing"],
        note: "LibreOffice Calc runs some of them if you allow it in its security settings. GenOffice Sheets and GridCraft can’t run Excel macros. Their command-line tools kept the macros in the files we edited.",
        sources: [
          "https://support.microsoft.com/en-us/excel/run-a-macro-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://docs.univer.ai/guides/sheets",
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
      love: "That it **handles everyday spreadsheets**. Some also say it can open their Excel files.",
      miss: "**Excel features that aren’t there**, and an easier interface. One person found Calc slow and prone to crashes on large sheets.",
    },
    {
      name: "GenOffice Sheets",
      love: "One blogger uses it often and likes that it has charts and PivotTables.",
      miss: "**Charts that fit in a PDF.** One person had a chart cut off when they turned a workbook into a PDF with GenOffice’s command-line tool.",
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
        },
      ],
    },
  ],
  trial: {
    metric: "Five everyday jobs on one large workbook",
    scope:
      "The Excel speed test covered only the Mac versions of Excel, GridCraft and LibreOffice Calc. We graded recalculating, filtering, sorting, refreshing a PivotTable and saving one large workbook on one M4 Max.",
    summary:
      "All three apps ran the same jobs on the same workbook, one after another, and the order changed every round. We checked that each result was correct before counting its time.",
    method:
      "December 22, 2026 · M4 Max, macOS 27.2 · Excel 16.118, GridCraft 0.20.0 and LibreOffice 26.8.3. The workbook has 120,000 rows and about 600,000 formulas. Agent-Native installs GridCraft’s web version. Scripts gave every command in the Mac apps. The times leave out how long a command takes to reach each app. Any app within a tenth of a second of the fastest gets full credit. We chose this rule about small differences after these runs. Without it, Excel would get a D and LibreOffice Calc a C. GridCraft would still get a D.",
    source:
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/excel/speed.md",
    gradeNotes: {
      GridCraft:
        "We timed GridCraft’s Mac app. Get installs the web edition, and we haven’t tested its speed yet.",
    },
    runs: speed.runs.map(({ app, tasks }) => ({
      app,
      tasks: tasks.filter(({ task }) => task !== opening),
    })),
    images: [],
  },
  // Each app opened at its own window size, so these times show without counting.
  additionalTrials: [
    {
      metric: "Starting the app and opening a large workbook",
      scope:
        "We timed starting each app and opening the workbook, but these times don’t count toward the grade.",
      summary:
        "Each app was closed before we started it, and each opened at its own window size.",
      method:
        "We also timed starting each app and opening the workbook, but those times don’t count toward the grade, because each app opened at its own window size. For the other five jobs, all windows were the same size. Until December 23, the opening times did count. Leaving them out changed Excel’s score from 63.9 to 58.4, GridCraft’s from 34.3 to 29.0 and LibreOffice Calc’s from 75.7 to 77.0. No letter changed.",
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
      "For features, LibreOffice Calc. It covers more of what Excel does than the other free apps here. GridCraft looks and works the most like Excel. If you send workbooks back and forth, open a copy in Excel and check the formatting before you switch.",
      "Get LibreOffice Calc",
      "https://www.libreoffice.org/download/download-libreoffice/",
    ],
    [
      "Can I keep my Excel macros?",
      "Keep the original workbook if you rely on macros. LibreOffice Calc runs some Excel macros. GenOffice Sheets and GridCraft can’t run them, but their command-line tools kept them in the files we edited.",
      "What GridCraft keeps in Excel files",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
    ],
    [
      "Will it change my codes into dates, like Excel does?",
      "Excel for Mac turned MAR1 and 1-2 into dates. GenOffice Sheets kept MAR1 as text but treated 1-2 as a date. GridCraft’s web version and Univer Sheets did the same, though Univer’s date still looks like 1-2. LibreOffice Calc kept both as text. All five dropped the leading zeros from 00123. In GridCraft’s web version and Univer Sheets, starting with an apostrophe kept 1-2 and 00123 as typed. We typed the codes in Excel and GenOffice Sheets and used a script in the other three.",
      "How we tested the files",
      "#scoring",
    ],
    [
      "Which apps protect my work if they crash?",
      "**LibreOffice Calc saves recovery copies while you work.** In GenOffice Sheets, save the file once and turn AutoSave on. In GridCraft’s web version, Save downloads a copy. We haven’t tested what either app recovers after a crash. Univer Sheets leaves saving to the app it’s built into.",
      "How recovery works in LibreOffice",
      "https://help.libreoffice.org/latest/en-US/text/shared/guide/doc_autosave.html",
    ],
    [
      "Can I send a file back to someone on Excel?",
      "**Check the copy in Excel before you send it.** The table shows how many copies kept our edit and looked right in both apps. We used GridCraft’s web version, a script in LibreOffice Calc and GenOffice Sheets’ command-line tool. We haven’t tested saving from GenOffice Sheets’ window. Univer lists Excel export as a paid feature.",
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
    "Excel sets the standard for its own files, so we didn't measure its A for compatibility.\n\nWe couldn’t verify a full year of dated releases for Excel, so we removed its Development grade.\n\nFeatures come from each project’s documentation and from using the apps. We checked formulas, sorting and filtering in Univer Sheets 1.6.3 with a script in a browser. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more. Univer Sheets’ features grade went from a D to a C because we now give half a point for features its maker sells in the paid commercial version. The free version didn’t change.\n\nWe replaced two of our original 20 workbooks after the first round. Someone who hadn’t seen any results picked the new ones, and every app got the same two. Two of the 20 are sample files that a software library keeps for its own tests. Ten came from their publishers’ own websites. Eight are templates from someone else’s public collection, and we can tell who made them only from the files themselves. GridCraft, LibreOffice Calc and GenOffice Sheets have file grades from 20 workbooks published by other people. GridCraft’s Development grade covers one full month and GenOffice Sheets’ covers three.\n\nWe put together Univer Sheets 1.6.3 from its maker’s free packages and opened every menu. Nothing there opens or saves an Excel file. We checked in two runs, because the first one missed four small arrows. We didn’t try keyboard shortcuts, side panels or dropping a file on the sheet. The version you install with Get has four more free parts. We didn’t open that one, but we searched the code its maker publishes for the same version and found no way to open or save Excel files there.\n\nWe changed one cell in each workbook and saved copies in GridCraft’s web version, with a script in LibreOffice Calc and with GenOffice Sheets’ command-line tool. We opened each copy in Excel for Mac. We counted copies that opened without repairs and kept the edit, copies that also looked right in Excel, and copies that looked right in both apps. We checked values, number formats, colors, charts and pictures on the first screen. For every workbook that passed, we also looked at each sheet with a drawing, both in the app and in the saved copy in Excel. A drawing that had lost a part counted as a fault. In one workbook that passed in GridCraft and LibreOffice Calc, the bottom and right side of a picture were outside the app’s window. It was complete in the saved copies. We allowed small spacing changes, different fonts and missing bold text. At least two AI models judged each picture without being told which app it came from. Where they disagreed and it could change the result, another reader looked without seeing their answers, at least once using the same model as an earlier reader. That reader’s answer didn’t always settle it. In a few cases, we made the final decision ourselves or measured the picture. If a picture looked stretched, we measured it against Excel’s version. A picture failed if its shape was at least 20% wider or narrower for its height than in Excel, for all three apps. In two workbooks saved by LibreOffice Calc, three of four AI readers accepted the copy. We counted both as fails because a picture was clearly stretched. We set our exact limits for stretching after those readings, when we already knew they would decide the result for one of the two workbooks. In one GridCraft workbook, three of five AI readers accepted the copy. We counted it as a fail because a blue arrow had turned black, and our rule was that every color must stay the same. After we saw a count displayed as dollars, we checked number formats across the workbooks and counted that change as a failure.\n\nFor macros, we changed a cell in public workbooks using the command-line tools for GridCraft and GenOffice Sheets, then checked that the macro code inside was identical. LibreOffice Calc saved one such workbook. It kept the macros but rewrote the part of the file that holds them. We didn’t run the macros afterwards. We checked the PivotTable and XLOOKUP and measured speed in GridCraft’s Mac app.\n\nFor speed, we timed six jobs on one workbook with 120,000 rows, in the Mac apps of Excel, GridCraft and LibreOffice Calc. Five of them count toward the grade. Scripts gave every command, and we took off the time each app’s commands need to arrive. Four rounds of recalculating, filtering, sorting and saving ran in the afternoon of December 22, 2026, and a fifth that evening. The Mac was busy with other work in the afternoon, but within limits we set beforehand. Starting the app with the workbook, and refreshing the PivotTable, were timed that evening. Every app was closed before it was timed starting up. The Performance section says where each job ends and how the grade works. We didn’t time GenOffice Sheets or Univer Sheets.\n\nWe count the share of full months with a dated app release, up to the last 12 months. We need a complete record. An app with fewer than six full months also needs two public updates after its first release, at least two weeks apart. LibreOffice Calc and Univer Sheets are counted through the projects they belong to. The charts show changes to the code and don’t affect the score.\n\nWe count Hacker News comments for Excel, GridCraft and LibreOffice Calc. We also count Linux app store reviews for GridCraft and LibreOffice Calc. The grade is the share that are positive, with mixed reports counting as half. We don’t count reviews of Excel’s iPhone and iPad app. People use GitHub to report problems, so what they say there can appear among the quotes but never counts toward a grade.",
};
