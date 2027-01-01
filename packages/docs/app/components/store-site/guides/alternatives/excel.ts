import {
  clipSlide,
  gridcraftEdit,
  gridcraftFill,
  gridcraftPivot,
  gridcraftFormula,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excelAlternatives: AlternativesGuide = {
  slug: "excel",
  credits: [
    { text: "Excel template: Microsoft" },
    {
      text: "LibreOffice Calc recalculation picture: our test workbook in Calc, December 2026, cropped to the Calc window from a larger screenshot.",
    },
  ],
  lead: "What has to **keep working in your Excel files**? Starting a spreadsheet is easier than moving a workbook full of macros and queries.",
  quickTake:
    "Keep **Excel** for Power Query, VBA and live co-editing.\n**LibreOffice Calc** runs some Excel macros for free.\n**GridCraft** has the most familiar layout.",
  overview:
    "**LibreOffice Calc covers the most Excel features on our list.** GridCraft looks and works the most like Excel. GenOffice Sheets puts an AI agent beside your spreadsheet. Univer Sheets is for developers building a spreadsheet into an app.",
  original: {
    intro:
      "Excel brings formulas, charts and automated reports into **a workbook several people can edit together**.",
    slides: [
      {
        src: "/store-preview/guides/excel/excel-dashboard.webp",
        alt: "A sales dashboard with three charts and data bars open in Microsoft Excel",
      },
    ],
    review: {
      intro:
        "If your team already works in Excel, **there’s nothing to relearn and nobody to convince**.",
      good: [
        "**It’s the only app here with macros, Power Query and live editing together.** Power Query pulls in and cleans data for you, macros run your buttons, and several people can type in one workbook at once.",
        "**Some people stay for big, complicated workbooks.** A few say other spreadsheet apps slowed down or crashed on files like theirs.",
        "**It goes where you go.** There’s an Excel for Windows, Mac, the web and your phone.",
      ],
      bad: [
        "**Excel can change your codes.** Excel for Mac can turn product codes into dates or drop leading zeros. With typed entries, MAR1 became March 1 and 00123 became 123.",
        "**The desktop app costs money.** Microsoft 365 Personal is $9.99 a month. You can use Excel on the web for free.",
        "**Macros can fail silently on a Mac.** One Excel user says a workbook that ran on Windows opened on the Mac without running its macros or showing an error.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I myself use it for low-stakes tasks such as personal budgeting and quick analysis to validate my assumptions on tabular data.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37452416",
          emphasis: "personal budgeting and quick analysis",
        },
        {
          kind: "bad",
          text: "A workbook that runs perfectly on Windows will open on Mac and just do nothing, with no error.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47322931",
          emphasis: "just do nothing, with no error",
        },
      ],
      link: [
        "Visit Microsoft Excel",
        "https://www.microsoft.com/en-us/microsoft-365/excel",
      ],
      questions: [
        {
          q: "Can I use Excel for free?",
          a: "Yes. Excel is free in your browser. Microsoft 365 Personal includes the desktop app for $9.99 a month.",
          sources: [
            [
              "Microsoft’s plans and prices",
              "https://www.microsoft.com/en-us/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    libreoffice: {
      keepsWindow: true,
      intro:
        "The spreadsheet in LibreOffice, a free office suite, and **the only free app here that tries to run Excel macros**.",
      slides: [
        {
          src: "/store-preview/guides/excel/dash-libreoffice.webp",
          alt: "The same Project Planner file open in LibreOffice Calc",
        },
        {
          src: "/store-preview/guides/excel/calc-recalculate.webp",
          width: 665,
          height: 581,
          alt: "LibreOffice Calc with our Margin workbook after the exchange rate change to 1.1: the Total margin and Visible net formulas have recalculated",
          caption:
            "Calc after the exchange rate changed to 1.1, with the totals recalculated.",
        },
      ],
      review: {
        intro:
          "**Much of what you need is there, but not where you’d reach for it in Excel.** If you never got on with the ribbon, that may suit you fine.",
        good: [
          "**You get a whole office suite for free,** with a word processor and slides beside the spreadsheet.",
          "**It’s the only free app here that can run Excel macros,** though not all of them.",
          "**It’s less eager to make dates.** Our part number, 1-2, stayed as text in Calc. Excel for Mac and GenOffice Sheets turned it into a date.",
        ],
        bad: [
          "**Only seven of 20 workbooks** kept our edit and looked right in both Calc and Excel.",
          "**Large sheets can slow it down.** One person found Calc slow with many rows and prone to crashes.",
          "**Some newer charts don’t work.** A Pareto chart stayed blank in our test, and a funnel chart came out slanted.",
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
            q: "Can you give LibreOffice Calc a ribbon like Excel’s?",
            a: "Close to it. Choose View, then User Interface, and pick Tabbed. The tools move into tabs, much like Microsoft Office. Our pictures show the standard toolbars.",
            sources: [
              [
                "LibreOffice’s guide to its layouts",
                "https://help.libreoffice.org/latest/en-US/text/shared/01/notebook_bar.html",
              ],
            ],
          },
          {
            q: "Do Excel macros really run in LibreOffice Calc?",
            a: "**Some do.** LibreOffice says it supports part of Excel’s macro language, and your security settings determine what can run.\n\nIn the one workbook a script changed and saved in LibreOffice, the macros were still there, but LibreOffice had rewritten that part of the file. We haven’t checked that they still run in Excel.",
            sources: [
              [
                "LibreOffice on Microsoft Office files",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
              ],
              [
                "LibreOffice on macro security",
                "https://help.libreoffice.org/latest/en-US/text/shared/optionen/macrosecurity_sl.html",
              ],
            ],
          },
          {
            q: "Can LibreOffice Calc replace Power Query?",
            a: "Only for simple jobs. Its Data Provider imports web pages, CSV and XML files, and can split, merge and sort what comes in. It can’t run the queries already in your Excel workbook.",
            sources: [
              [
                "LibreOffice’s Data Provider",
                "https://help.libreoffice.org/latest/en-US/text/scalc/01/data_provider.html",
              ],
            ],
          },
          {
            q: "Can several people edit one LibreOffice Calc file?",
            a: "Yes, but not live. Keep the file in a folder everyone can reach and turn on Share Document, then everyone opens the same file. You see other people’s changes only when you save, and if two of you changed the same cell, you choose which one to keep.",
            sources: [
              [
                "LibreOffice on sharing a spreadsheet",
                "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
              ],
            ],
          },
        ],
      },
    },
    gridcraft: {
      intro:
        "GridCraft is a free, open-source spreadsheet with a familiar Excel layout. **Keep Excel if you rely on macros.**",
      slides: [
        clipSlide(gridcraftEdit),
        clipSlide(gridcraftFill),
        clipSlide(gridcraftPivot),
        clipSlide(gridcraftFormula),
        {
          src: "/store-preview/interfaces/local-gridcraft.webp",
          alt: "GridCraft with a table of bird counts for eight places, with a total for each place at the end of its row",
          width: 1440,
          height: 920,
        },
      ],
      review: {
        intro:
          "**Excel users will recognize the ribbon, formula bar and sheet tabs.** The version you install here runs on your computer and downloads a copy when you save.",
        good: [
          "**You can summarize sales by region or month.** Our PivotTable in GridCraft for Mac matched Excel’s totals. GridCraft also lists Flash Fill and Forecast Sheet.",
          "**You can add what’s missing.** Pick a ready-made mod, or describe a change and have an agent build it.",
        ],
        bad: [
          "All 20 workbooks kept our edit, but **only six looked right in both apps**. One user saw a repair prompt for a workbook with pictures.",
          "**Update before pasting large tables.** In Agent-Native Desktop older than 0.2.2395, Command-V can drop most rows without an error.",
          "**Clear the filter before deleting rows.** Otherwise you can lose the hidden rows too. One user also lost work when GridCraft closed without asking to save.",
          "**Saving can be awkward.** In GridCraft’s own Mac app, Save As can leave out XLSX or close the app.",
          "**There are no Excel macros, Power Query or live co-editing.** If your team works in one file together, this isn’t the app for it.",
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
          {
            kind: "bad",
            text: "Ubuntu 26.04. App opens to a black screen then ... nothing.",
            source: "Linux app store reviews, 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/ai.storyteller.gridcraft#684100",
            emphasis: "opens to a black screen",
          },
          {
            kind: "bad",
            text: "I always use spreadsheets in Italian and unfortunately I don't like it here as my knowledge of formulas in English is 0 …",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/gridcraft/issues/4927",
            emphasis: "my knowledge of formulas in English is 0",
          },
        ],
        questions: [
          {
            q: "Will my own fonts show up in GridCraft?",
            a: "Maybe not yet. People on Windows and Linux say the font list shows only a short set of common fonts, however many they’ve installed.",
            sources: [
              [
                "The Windows report",
                "https://github.com/storytold/gridcraft/issues/3725",
              ],
              [
                "The Linux report",
                "https://github.com/storytold/gridcraft/issues/5077",
              ],
              [
                "GridCraft’s known problems",
                "https://github.com/storytold/gridcraft/issues/4903",
              ],
            ],
          },
          {
            q: "Will GridCraft keep the macros in my file?",
            a: "The web editor saved our calculator as an .xlsx file **without its macros**.\n\nThe command-line tool kept macros in the files we could edit but refused a protected sheet. We haven’t checked the desktop window or run the saved macros in Excel, so try yours there before you rely on them.",
            sources: [
              [
                "GridCraft’s file format notes",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
              ],
            ],
          },
          {
            q: "Which Excel features don’t survive a save in GridCraft?",
            a: "**GridCraft drops slicers and timelines** when it saves. It can also drop some color scales, icon sets, data bar settings and chart settings.\n\nSome files keep their Power Pivot data, but you can’t edit or refresh it in GridCraft.",
            sources: [
              [
                "GridCraft’s list of gaps",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
              ],
              [
                "Its file format notes",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
              ],
            ],
          },
          {
            q: "Can GridCraft open old XLS files and files with a password?",
            a: "**A saved copy loses its password.** You can open a protected XLSX file with its password, but you’ll need to protect the copy again.\n\nOlder XLS files open without charts, pictures or comments and save as XLSX.",
            sources: [
              [
                "GridCraft’s file format notes",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
              ],
            ],
          },
        ],
      },
    },
    genoffice: {
      intro:
        "The spreadsheet in GenOffice, a free office suite from Genspark with **an AI agent beside every document**.",
      slides: [
        {
          src: "/store-preview/guides/excel/genoffice-dashboard.webp",
          alt: "A sales dashboard with charts and data bars open in GenOffice Sheets",
        },
      ],
      review: {
        intro:
          "GenOffice Sheets pairs a familiar Excel layout with an AI assistant. It’s only months old.",
        good: [
          "**Macros stay intact when saved**, though GenOffice Sheets can’t run them.",
          "**It’s careful with codes in a CSV file.** 1-2 stayed as it was, and 00123 kept its zeros. Typing them is different: 1-2 becomes a date and 00123 loses its zeros.",
        ],
        bad: [
          "**A total can stay out of date.** In an imported workbook, we changed a number and GenOffice Sheets kept the old total, even after recalculating.",
          "**Save a copy before pasting over data.** In GenOffice Sheets on a Mac, we pasted in thousands of rows and pressed Command-Z once. Most of the rows were empty in the copy we saved, and some formulas had turned into plain numbers. The original file stayed intact.",
          "Most saved copies looked right back in Excel, but **fewer than half looked right in GenOffice Sheets** itself.",
          "**A designed workbook can be hard to read on screen.** In some templates, black areas hid the text in GenOffice Sheets, though the colors stayed in the saved copies.",
          "**It can’t run macros, refresh Power Query or let several people edit at once.** In December 2026 its team said live editing together wasn’t on the roadmap.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Excel still can’t open tab-delimited or UTF-8 CSV files in one go, but GenOffice detects the format automatically and opens them cleanly on the first try. That’s a big plus for me.",
            source: "note.com, 2026, translated from Japanese",
            url: "https://note.com/lumidina/n/n18faec84fa4b",
            emphasis: "detects the format automatically",
          },
          {
            kind: "bad",
            text: "The bar chart, though, honestly came out wrong. The frame carried over, but in my file the chart was squashed down to a tiny size.",
            source: "note.com, 2026, translated from Japanese",
            url: "https://note.com/sugurukun_ai/n/n1b2f87036e92",
            emphasis: "the chart was squashed down",
          },
        ],
        questions: [
          {
            q: "Does the AI agent in GenOffice Sheets cost anything?",
            a: "The app is free, but the AI may not be. You sign in with Genspark, which uses its credits, or connect your own paid account with a company like OpenAI or Google, using a code called an API key. You can also connect a model that runs on your own computer. The spreadsheet works without any of them.",
            sources: [
              [
                "GenOffice on GitHub",
                "https://github.com/genspark-ai/genoffice#readme",
              ],
            ],
          },
          {
            q: "How close are GenOffice Sheets charts to Excel’s?",
            a: "**You can edit ordinary charts in Excel.** Their appearance can change in GenOffice Sheets, where a second axis, trendline or 3D effect may be missing. Our Pareto chart appeared blank.",
            sources: [
              [
                "What GenOffice Sheets supports",
                "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
              ],
            ],
          },
          {
            q: "Does my workbook leave my computer with GenOffice Sheets?",
            a: "Not when you open, edit or save it. That all happens on your computer. When you use the AI, your request and the cells it needs go to the AI service you chose. You can hide cells from it, or connect a model that runs on your own computer. The app also sends usage statistics unless you turn them off in Settings. GenOffice says those never include your file’s name or contents.",
            sources: [
              [
                "GenOffice’s privacy page",
                "https://github.com/genspark-ai/genoffice/blob/main/PRIVACY.md",
              ],
              [
                "GenOffice on GitHub",
                "https://github.com/genspark-ai/genoffice#readme",
              ],
            ],
          },
        ],
      },
    },
    univer: {
      intro:
        "Developers can embed Univer Sheets in a web app for free. **Opening and saving Excel files costs extra.**",
      slides: [
        {
          src: "/store-preview/workflows/office-univer.webp",
          alt: "Univer Sheets with a table of bird counts for eight places and a formula that adds up each row",
          caption: "The version in Apps & Mods looks a little different.",
          width: 1440,
          height: 915,
        },
      ],
      review: {
        intro:
          "Univer Sheets is **mostly a building block for developers**, who can fit its code into their own product. The Agent-Native version runs as an app of its own.",
        good: [
          "**You can shape it around your own product.** Write a plugin, add a mod or change the source.",
          "**Everyday tools are built in.** Univer lists formulas, sorting and filtering in the free edition. A free mod adds a one-time summary by group.",
        ],
        bad: [
          "**Excel files and charts cost extra.** Univer lists opening and saving Excel files and making charts as paid features in a finished product.",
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
            q: "Can you use Univer Sheets without writing code?",
            a: "Yes. The Agent-Native version opens as an ordinary app and saves each edit on your Mac. It suits sheets you start from scratch.",
            sources: [["Univer Sheets in Apps & Mods", "/apps/store/univer/"]],
          },
          {
            q: "What does the paid version of Univer add?",
            a: "Excel files, charts, printing and live editing with other people. It starts at $99 a month. You can try all of it free while you’re building, with up to three live editing connections and ten watermark-free exports a month. A live product needs the license only if it uses those paid parts.",
            sources: [["Univer’s prices", "https://univer.ai/pricing/"]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Do Excel files survive the round trip?",
    table: {
      takeaway:
        "**Even a one-cell edit resaves the whole workbook.** The layout can change elsewhere.",
      columns: [
        "Opens in Excel, edit kept",
        "Copy looks right in Excel",
        "Looks right in the app too",
        "How we saved it",
      ],
      rows: [
        { app: "LibreOffice Calc", cells: [14, 9, 7, "Script"] },
        { app: "GridCraft", cells: [20, 11, 6, "Web version"] },
        {
          app: "GenOffice Sheets",
          cells: [19, 19, 8, "Command-line tool"],
        },
      ],
      caption:
        "Each number counts how many of the 20 workbooks passed that check.",
    },
    body: "Univer lists Excel import and export as paid features, so it isn’t in this table.",
    evidence: {
      label: "What Univer’s paid version adds",
      href: "https://univer.ai/pricing/",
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
    {
      id: "genoffice",
      name: "GenOffice Sheets",
      icon: "genoffice.png",
      href: "https://github.com/genspark-ai/genoffice",
      action: "GenOffice on GitHub",
    },
  ],
};
