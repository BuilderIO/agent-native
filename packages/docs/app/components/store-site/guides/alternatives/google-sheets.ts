import {
  clipSlide,
  gridcraftEdit,
  gridcraftFill,
  gridcraftPivot,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheetsAlternatives: AlternativesGuide = {
  slug: "google-sheets",
  credits: [
    {
      text: "Univer Sheets picture: our test page. The version in Apps & Mods looks a little different.",
    },
    {
      text: "Excel template: Microsoft",
    },
  ],
  lead: "Your team shares a budget that pulls prices from another spreadsheet. If you move it off Google Sheets, **will the numbers still update for everyone**?",
  overview:
    "GridCraft suits spreadsheets only you use, kept as Excel files on your computer. **Univer Sheets is for developers who want a spreadsheet inside their own app.** LibreOffice Calc is the free spreadsheet in the LibreOffice suite, for Excel files you keep yourself.",
  original: {
    intro:
      "The spreadsheet from Google that **a whole team can open from one link**.",
    slides: [],
    review: {
      intro:
        "Google Sheets opens in a browser tab and saves as you type, so **there’s nothing to install and no file to email around**.",
      good: [
        "**Sharing is far ahead of the free alternatives.** One link lets you choose who can edit, comment or only view, and everyone sees changes as they’re typed. None of these three apps offers that for free.",
        "**Mistakes are easy to undo.** Version history keeps earlier copies of the sheet, so you can bring back last week’s numbers after a bad edit.",
        "**It’s free for personal use**, so the apps here don’t win on price.",
      ],
      bad: [
        "**Big, linked sheets can get slow.** One person noticed delays when formulas pulled in data from dozens of other sheets.",
        "**It’s built for being online.** Offline editing works only in Chrome or Microsoft Edge after some setup, and not in a private window.",
        "**Some AI features cost extra.** Google reserves some Gemini tools for paid plans. Check the answers before you use them.",
      ],
      quotes: [
        {
          kind: "good",
          text: "… google sheets is so much easier if you have more than one person interacting with the data. It just works, easily, every time.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45437467",
          emphasis: "so much easier",
        },
        {
          kind: "good",
          text: "It Just Works: There's zero fuss. I don't need to install anything, I don't need to save it, and I don't need to worry about the format. It's always there, and it saves automatically.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45438432",
          emphasis: "There's zero fuss",
        },
        {
          kind: "bad",
          text: "My current issue with Google Sheets is that it gets really slow when I connect tries to load data from dozens of sheets into a single one using multiple importrange.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39557348",
          emphasis: "it gets really slow",
        },
        {
          kind: "bad",
          text: "I’ve always found it unbelievable how bad Gemini’s Google Sheets interaction is. Copying the sheets into Claude and then modifying them there and copying them back actually outperforms it.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47788461",
          emphasis: "how bad Gemini’s Google Sheets interaction is",
        },
      ],
      link: [
        "Visit Google Sheets",
        "https://workspace.google.com/products/sheets/",
      ],
      questions: [
        {
          q: "Why is my Google Sheet so slow?",
          a: "Large sheets can slow down, especially when formulas such as IMPORTRANGE pull in data from other files. Try moving old rows to another file, and pasting finished results as plain values so they stop recalculating.",
          sources: [
            [
              "How IMPORTRANGE works",
              "https://support.google.com/docs/answer/3093340?hl=en",
            ],
          ],
        },
        {
          q: "Can you use Google Sheets without the internet?",
          a: "Yes, in Chrome or Microsoft Edge. Add the Google Docs Offline extension and turn on offline access while you’re still connected.",
          sources: [
            [
              "Google on working offline",
              "https://support.google.com/docs/answer/6388102?hl=en",
            ],
          ],
        },
        {
          q: "Does Google use what’s in your spreadsheets?",
          a: "Google says it processes files to run services such as search and virus checks and doesn’t use the contents of your sheets for ads.",
          sources: [
            [
              "Google on privacy in Docs and Sheets",
              "https://support.google.com/docs/answer/10381817?hl=en",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    gridcraft: {
      intro:
        "GridCraft is a free editor for personal spreadsheets. Saving downloads an Excel file, so **your changes won’t update the original Google Sheet**.",
      slides: [
        clipSlide(gridcraftEdit),
        clipSlide(gridcraftFill),
        {
          src: "/store-preview/interfaces/local-gridcraft.webp",
          alt: "GridCraft with a table of bird counts for eight places, with a total for each place at the end of its row",
          width: 1440,
          height: 920,
        },
        clipSlide(gridcraftPivot),
      ],
      review: {
        intro:
          "A sales list or budget can work well as a separate file. Check any totals that depend on Google’s formulas before you use them.",
        good: [
          "**Your files stay with you.** They’re ordinary Excel files on your own computer, so you can copy them, back them up or open them in Excel, with no account in the way.",
          "**Simple formulas can keep working.** In a workbook we modeled on a Google Sheets download, GridCraft’s command-line tool recalculated SUM and a FILTER with one condition correctly.",
          "**You can summarize sales by region or month.** GridCraft’s separate Mac app gave the same PivotTable totals as Excel.",
        ],
        bad: [
          "**A total can look right and still be wrong.** GridCraft’s command-line tool kept an old QUERY result without warning and returned the wrong total for a two-condition FILTER.",
          "**It’s for one person at a time.** Save downloads a copy, so anyone using the original Google Sheets link won’t see your changes, and two people’s copies have to be combined by hand.",
          "**There’s no version history to fall back on.** Save a copy before making big changes so you have a way back.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Very fast app, much better than LibreOffice",
            source: "Linux app store reviews, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.gridcraft#684907",
            emphasis: "Very fast app",
          },
          {
            kind: "bad",
            text: "i can't save the file, i've tried save as then save it to my Desktop and still doesn't work at all",
            source: "GitHub, 2026, about a CSV file",
            url: "https://github.com/storytold/gridcraft/issues/5331",
            emphasis: "i can't save the file",
          },
        ],
        questions: [
          {
            q: "Will Google formulas still update?",
            a: "**Rewrite formulas that need to stay current.** GridCraft’s command-line tool kept the old QUERY result after a value changed, and GridCraft says to expect the same with IMPORTRANGE.\n\n**Check FILTER and SORT too.** Filtering on two conditions gave a wrong total, and sorting from high to low returned an error.",
            sources: [
              [
                "GridCraft on files from Google Sheets",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
              ],
              [
                "The report about the missing warning",
                "https://github.com/storytold/gridcraft/issues/4632",
              ],
            ],
          },
          {
            q: "How do you move a Google Sheet to GridCraft?",
            a: "In Google Sheets, choose File, then Download, then Microsoft Excel, and open that file in GridCraft. One Windows user reported missing formulas, so check the totals and keep the original.",
            sources: [
              [
                "Google on downloading a sheet",
                "https://support.google.com/docs/answer/9331167?hl=en",
              ],
              [
                "The report from Windows",
                "https://github.com/storytold/gridcraft/issues/5638",
              ],
            ],
          },
          {
            q: "Can GridCraft run my Google Sheets macros?",
            a: "No. Google Sheets macros are written in Apps Script, which runs on Google’s servers. GridCraft can record and replay its own macros, according to its documentation, so you’d record them again.",
            sources: [
              [
                "Google on macros in Sheets",
                "https://support.google.com/docs/answer/7665004?hl=en",
              ],
              [
                "What GridCraft covers so far",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
              ],
            ],
          },
        ],
      },
    },
    univer: {
      intro:
        "Univer Sheets is a free, open-source spreadsheet for developers building a web app. **Live editing costs extra.**",
      slides: [
        {
          src: "/store-preview/workflows/office-univer.webp",
          alt: "Univer Sheets with a table of bird counts for eight places and a formula that adds up each row",
          caption:
            "Our test page. The version in Apps & Mods looks a little different.",
          width: 1440,
          height: 915,
        },
      ],
      review: {
        intro:
          "Univer Sheets is **mainly a building block for developers**, and most of what a team would miss from Google Sheets is in its paid version.",
        good: [
          "**Developers can shape it around their product.** You can write a plugin, change the source or add a mod, a small extension from Apps & Mods.",
          "**The everyday tools are free.** Univer lists formulas, sorting, filtering and comments in the free edition. The Quick pivot mod makes a one-time summary by group, which you run again when the numbers change.",
        ],
        bad: [
          "**Working together costs money.** Live editing and version history are both in the paid version, which starts at $99 a month, so it’s no free stand-in for a shared Google Sheet.",
          "**Your Google Sheets downloads need the paid version.** Univer lists Excel import and export as paid features in a finished product, and a sheet downloaded from Google is an Excel file.",
          "**Setting it up can take patience.** One developer found it hard to use and wanted better documentation.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "My experience with it has been that it's very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=42099219",
            emphasis: "very powerful, but quite difficult to use",
          },
        ],
        questions: [
          {
            q: "Can you host your own Google Sheets with Univer?",
            a: "Partly. The open-source version gives you the spreadsheet itself. Live editing and version history need the paid version and its server, and accounts, storage and sharing are yours to build.",
            sources: [
              ["Univer’s prices", "https://univer.ai/pricing/"],
              [
                "Univer on version history",
                "https://docs.univer.ai/guides/sheets/features/edit-history",
              ],
            ],
          },
          {
            q: "Can you use Univer Sheets without writing code?",
            a: "Yes. The Agent-Native version opens as an ordinary app and saves each edit on your Mac. It suits sheets you start from scratch.",
            sources: [["Univer Sheets in Apps & Mods", "/apps/store/univer/"]],
          },
          {
            q: "Can you try Univer’s live editing before paying?",
            a: "Yes. While you’re building, you can try up to three live editing connections and export ten files a month without a watermark. Once your product is live, using it needs a license.",
            sources: [["Univer’s prices", "https://univer.ai/pricing/"]],
          },
        ],
      },
    },
    libreoffice: {
      intro:
        "LibreOffice Calc is a free spreadsheet app that opens Excel files on your computer. Calc’s file and speed grades come from our Excel tests. We haven’t tried a Google Sheets download in Calc, so **check your totals before you switch**.",
      slides: [
        {
          src: "/store-preview/guides/excel/dash-libreoffice.webp",
          alt: "A Project Planner file open in LibreOffice Calc",
        },
      ],
      review: {
        intro:
          "Calc gives you formulas, PivotTables and print controls in one free spreadsheet. You’ll need a different way to work together because the downloaded copy no longer follows the Google link.",
        good: [
          "**You get a whole office suite for free,** with a word processor and slides beside the spreadsheet.",
          "**Everyday work is covered.** LibreOffice’s documentation covers formulas, sorting and filtering, freezing panes, conditional formatting, PivotTables and print choices.",
          "**It is less eager to make dates.** In our test, the part number 1-2 stayed as text in Calc.",
        ],
        bad: [
          "**There is no shared link like Google Sheets.** Several people can edit a shared file, but changes combine only when each person saves, and anyone on the Google link never sees your copy.",
          "**It drops leading zeros.** In our test, Calc turned the code 00123 into 123, so check codes that start with zero.",
          "**Your phone gets a viewer, not a full editor.** LibreOffice’s own Android app is mainly a viewer, though Collabora Office, based on LibreOffice, can edit on iPhone and Android.",
        ],
        quotes: [
          {
            kind: "good",
            text: "For my use case, mainly science stuff, works like a charm. I find Calc better because I could never get used to the ribbon, and it's also way faster.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50490446",
            emphasis: "works like a charm",
          },
          {
            kind: "bad",
            text: "Calc is a poor man's version of Excel: I've found it slow with many rows of data and crash-prone (Office is surprisingly solid).",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44257684",
            emphasis: "slow with many rows of data and crash-prone",
          },
        ],
        questions: [
          {
            q: "How do you move a Google Sheet into LibreOffice Calc?",
            a: "In Google Sheets, choose File, then Download, then Microsoft Excel, and open that file in Calc. Keep the Google original until you have checked the totals, because sharing, version history and Apps Script stay with it.",
            sources: [
              [
                "Google on downloading a sheet",
                "https://support.google.com/docs/answer/9331167?hl=en",
              ],
              [
                "LibreOffice on Microsoft Office files",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
              ],
            ],
          },
          {
            q: "Can LibreOffice Calc run my Google Sheets macros?",
            a: "**No.** Google Sheets macros use Apps Script, which runs on Google’s servers. You’ll need to recreate the automation in Calc.",
            sources: [
              [
                "Google on macros in Sheets",
                "https://support.google.com/docs/answer/7665004?hl=en",
              ],
              [
                "LibreOffice on Microsoft Office files",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
              ],
            ],
          },
          {
            q: "Will Calc change my codes into dates?",
            a: "In our Excel comparison, Calc kept both MAR1 and 1-2 as text.",
            sources: [["Our Excel comparison", "/apps/alternatives/excel/"]],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "libreoffice",
      name: "LibreOffice Calc",
      icon: "libreoffice.png",
      href: "https://www.libreoffice.org/discover/calc/",
      action: "Visit LibreOffice Calc",
    },
  ],
  compatibility: {
    heading: "What survives a download?",
    table: {
      takeaway: "Check the copy's totals before deleting the Google original.",
      columns: ["Excel download", "Live sharing", "What to expect"],
      rows: [
        {
          app: "GridCraft",
          cells: [
            { status: "partial", text: "Opens, some formulas frozen" },
            { status: "missing", text: "No live editing" },
            "Rewrite formulas that must update. QUERY, ARRAYFORMULA and SPLIT kept old results after a value changed. FILTER with two conditions **gave a wrong total without warning**. SORT returned an error when sorting from high to low.",
          ],
        },
        {
          app: "Univer Sheets",
          cells: [
            { status: "missing", text: "Not in the free edition" },
            { status: "partial", text: "Paid version only" },
            "Opening and saving Excel files is a paid feature. The free edition suits sheets you start from scratch.",
          ],
        },
        {
          app: "LibreOffice Calc",
          cells: [
            { status: "partial", text: "Excel files tested separately" },
            { status: "partial", text: "Shared file, saved changes" },
            "In Google Sheets, download your spreadsheet as a Microsoft Excel file, then open the .xlsx file in Calc. **Sharing, version history and Apps Script stay with the Google original**, so check the totals and a saved copy.",
          ],
        },
      ],
      caption:
        "GridCraft’s command-line tool opened 8 of 10 published Excel workbooks correctly. We checked opening only. Get installs the web edition. In a separate test, 7 of 20 Excel workbooks looked right in Calc and back in Excel with our edit intact. Neither file grade measures a Google Sheets download.",
    },
    body: "**Move a personal sheet only after you’ve checked the totals.** An Excel download leaves sharing, version history and Apps Script macros with Google.\n\nOur file grades come from Excel workbooks, so they can’t tell you whether your Google Sheets formulas will survive.",
    evidence: {
      label: "Google on downloading a sheet",
      href: "https://support.google.com/docs/answer/9331167?hl=en",
    },
  },
};
