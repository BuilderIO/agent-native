import { clipSlide, gridcraftEdit, gridcraftFill } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheetsAlternatives: AlternativesGuide = {
  slug: "google-sheets",
  credits: [
    {
      text: "Univer Sheets bird-counts picture: Univer Sheets 1.6.3 in a plain test page of ours. The version from our Store looks a little different. The bird counts are made up.",
    },
    {
      text: "GridCraft pictures: the bird-counts table is GridCraft in Chrome and the counts are made up. The PivotTable picture is GridCraft web 0.20.0 (the edition our Store installs), and the sales list is made up.",
    },
    {
      text: "LibreOffice Calc picture: The same Excel file opened in LibreOffice Calc. The bars and numbers carry over, under a different set of toolbars. Striped bars are filled in solid here too.",
    },
  ],
  lead: "**Google Sheets is hard to beat when several people work in one spreadsheet.** For a sheet only you use, a free app that keeps Excel files on your computer can do the job, as long as your formulas survive the move.",
  overview:
    "**GridCraft** suits spreadsheets only you use, kept as Excel files on your computer. **Univer Sheets** is for developers who want a spreadsheet inside their own app. **LibreOffice Calc** is the free spreadsheet in the LibreOffice suite, for Excel files you keep yourself.",
  original: {
    intro:
      "The spreadsheet from Google that **a whole team can open from one link**.",
    slides: [],
    review: {
      intro:
        "Google Sheets opens in a browser tab and saves as you type, so **there’s nothing to install and no file to email around**.",
      good: [
        "**Sharing is far ahead of the free alternatives.** One link lets you choose who can edit, comment or only view, and everyone sees changes as they’re typed. Neither app here offers that for free.",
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
        },
        {
          kind: "good",
          text: "It Just Works: There's zero fuss. I don't need to install anything, I don't need to save it, and I don't need to worry about the format. It's always there, and it saves automatically.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45438432",
        },
        {
          kind: "bad",
          text: "My current issue with Google Sheets is that it gets really slow when I connect tries to load data from dozens of sheets into a single one using multiple importrange.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39557348",
        },
        {
          kind: "bad",
          text: "I’ve always found it unbelievable how bad Gemini’s Google Sheets interaction is. Copying the sheets into Claude and then modifying them there and copying them back actually outperforms it.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47788461",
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
        "GridCraft is a free, open-source spreadsheet that keeps your work as ordinary Excel files. Get installs **its web version**.",
      slides: [
        clipSlide(gridcraftEdit),
        clipSlide(gridcraftFill),
        {
          src: "/store-preview/interfaces/local-gridcraft.webp",
          alt: "GridCraft with a table of bird counts for eight places, with a total for each place at the end of its row",
          caption: "GridCraft in Chrome. The bird counts are made up.",
          width: 1440,
          height: 920,
        },
        {
          src: "/store-preview/guides/gridcraft/pivot-gridcraft.webp?v=71e189e418",
          alt: "A PivotTable in GridCraft adding up sales by region and month, with the list of fields beside it",
          caption: "Made-up sales list in GridCraft web 0.20.0.",
          width: 1440,
          height: 900,
        },
      ],
      review: {
        intro:
          "GridCraft handles everyday sheets you keep to yourself, but formulas that only Google has don’t keep working after the move.",
        good: [
          "**Your files stay with you.** They’re ordinary Excel files on your own computer, so you can copy them, back them up or open them in Excel, with no account in the way.",
          "**Everyday formulas carry over.** In a workbook made to match a Google Sheets download, SUM and a FILTER with one condition recalculated correctly in GridCraft’s command-line tool.",
          "**PivotTables add up.** Summing sales by region or month in GridCraft’s separate Mac app gave the same totals as Excel.",
        ],
        bad: [
          "**A total can look right and still be wrong.** Formulas that only Google has, such as QUERY, keep their last result instead of updating, and GridCraft doesn’t warn you. Even a FILTER with two conditions gave a wrong total in our sample.",
          "**It’s for one person at a time.** Save downloads a copy, so anyone using the original Google Sheets link won’t see your changes, and two people’s copies have to be combined by hand.",
          "**There’s no version history to fall back on.** Save a copy before making big changes so you have a way back.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I used gridcraft and it worked incredibly well for my needs.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50662657",
          },
          {
            kind: "bad",
            text: "i can't save the file, i've tried save as then save it to my Desktop and still doesn't work at all",
            source: "GitHub, 2026, about a CSV file",
            url: "https://github.com/storytold/gridcraft/issues/5331",
          },
        ],
        questions: [
          {
            q: "What happens to QUERY and IMPORTRANGE formulas in GridCraft?",
            a: "GridCraft’s command-line tool left the old QUERY result in place in our sample workbook. GridCraft’s documentation says to expect the same for IMPORTRANGE. Rewrite any formulas that need to update. **Check FILTER and SORT too.** In the same tool, filtering on two conditions gave the wrong total, and sorting from high to low gave an error.",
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
        "A free, open-source spreadsheet that **developers can put inside their own web apps**.",
      slides: [
        {
          src: "/store-preview/workflows/office-univer.webp",
          alt: "Univer Sheets with a table of bird counts for eight places and a formula that adds up each row",
          caption:
            "Univer Sheets 1.6.3 in a plain test page of ours. The version from our Store looks a little different. The bird counts are made up.",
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
        "The spreadsheet in LibreOffice, a free office suite. **It opens Excel files, so you can download a sheet from Google Sheets as Excel and keep working on it on your own computer.** We haven’t tried that with a Google Sheets download, so check your totals after the move.",
      slides: [
        {
          src: "/store-preview/guides/excel/dash-libreoffice.webp",
          alt: "A Project Planner file open in LibreOffice Calc",
        },
      ],
      review: {
        intro:
          "Much of the everyday spreadsheet work is there, but the sharing and Google services around a sheet are not.",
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
          },
          {
            kind: "bad",
            text: "Calc is a poor man's version of Excel: I've found it slow with many rows of data and crash-prone (Office is surprisingly solid).",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44257684",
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
            a: "In our test, Calc kept both MAR1 and 1-2 as text.",
            sources: [["How we tested the files", "#scoring"]],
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
      ungraded: true,
    },
  ],
  compatibility: {
    heading: "What happens to a Google Sheet you download?",
    table: {
      takeaway: "Check the copy's totals before deleting the Google original.",
      columns: ["Excel download", "Live sharing", "What to expect"],
      rows: [
        {
          app: "GridCraft",
          cells: [
            { status: "partial", text: "Opens, some formulas frozen" },
            { status: "missing", text: "No live editing" },
            "QUERY, ARRAYFORMULA and SPLIT kept old results after a value changed, a two-condition FILTER gave a wrong total with no warning, and SORT from high to low errored. Rewrite formulas that must update.",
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
            { status: "partial", text: "Opens Excel downloads" },
            { status: "partial", text: "Shared file, saved changes" },
            "In Google Sheets, download your spreadsheet as a Microsoft Excel file, then open the .xlsx file in Calc. Sharing, version history and Apps Script stay with the Google original, so check the totals and a saved copy.",
          ],
        },
      ],
      caption:
        "The formula results come from small workbooks we made to match a Google Sheets download and opened with GridCraft’s command-line tool; Get installs its web edition.",
    },
    body: "**Moving suits a sheet that’s finished or only yours.** A live team sheet loses its sharing, version history and Apps Script macros, because the Excel download is only a copy.",
    evidence: {
      label: "Google on downloading a sheet",
      href: "https://support.google.com/docs/answer/9331167?hl=en",
    },
  },
};
