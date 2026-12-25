import { clipSlide, gridcraftEdit, gridcraftFormat } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excelAlternatives: AlternativesGuide = {
  slug: "excel",
  credits: [
    {
      text: "Univer Sheets bird-counts picture: Univer Sheets 1.6.3 in a plain test page of ours. The version from our Store looks a little different. The bird counts are made up.",
    },
    {
      text: "GridCraft pictures: the bird-counts table is GridCraft in Chrome and the counts are made up. The PivotTable picture is GridCraft web 0.20.0 (the edition our Store installs), and the sales list is made up.",
    },
    {
      text: "Excel dashboard picture: This is Microsoft’s own Project Planner template.",
    },
    {
      text: "LibreOffice Calc picture: The same Excel file opened in LibreOffice Calc. The bars and numbers carry over, under a different set of toolbars. Striped bars are filled in solid here too.",
    },
    {
      text: "GenOffice Sheets pictures: The same Excel file opened in GenOffice Sheets. The plan’s numbers are there, but the colored bars are missing and the box that sets the highlighted period is solid black. The colors and charts come through; the small trend lines in the last column are drawn flat.",
    },
  ],
  lead: "Excel is the spreadsheet everyone knows, and for most people the desktop app means another subscription. We compared it with **GridCraft**, **LibreOffice Calc**, **GenOffice Sheets** and **Univer Sheets** to find out which free one could take over the workbook you open every week.",
  overview:
    "**LibreOffice Calc covers the most Excel features on our list.** GridCraft looks and works the most like Excel. GenOffice Sheets puts an AI agent beside your spreadsheet. Univer Sheets is for developers building a spreadsheet into an app.",
  original: {
    intro:
      "The original, from Microsoft: **the spreadsheet every other one gets measured against**, and still the only one here with everything on our list.",
    slides: [
      {
        src: "/store-preview/guides/excel/dash-excel.webp",
        alt: "Microsoft’s Project Planner template open in Microsoft Excel",
        caption: "This is Microsoft’s own Project Planner template.",
      },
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
        "**Excel can change your codes.** When we typed MAR1 in Excel for Mac, it became March 1. The code 00123 lost its first two zeros.",
        "**The desktop app costs money.** Microsoft 365 Personal is $9.99 a month. You can use Excel on the web for free.",
        "**Check Windows macros on a Mac.** One Excel user says a workbook that ran on Windows opened on the Mac without running its macros or showing an error.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I myself use it for low-stakes tasks such as personal budgeting and quick analysis to validate my assumptions on tabular data.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37452416",
        },
        {
          kind: "bad",
          text: "A workbook that runs perfectly on Windows will open on Mac and just do nothing, with no error.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47322931",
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
      intro:
        "The spreadsheet in LibreOffice, a free office suite, and **the only free app here that tries to run Excel macros**.",
      slides: [
        {
          src: "/store-preview/guides/excel/dash-libreoffice.webp",
          alt: "The same Project Planner file open in LibreOffice Calc",
          caption:
            "The same Excel file opened in **LibreOffice Calc**. The bars and numbers carry over, under a different set of toolbars. Striped bars are filled in solid here too.",
        },
      ],
      review: {
        intro:
          "LibreOffice Calc gives you two rows of small buttons and a sidebar where Excel has a ribbon. **Much of what you need is there, but not where you’d reach for it.** If you never got on with the ribbon, that may suit you fine.",
        good: [
          "**You get a whole office suite for free,** with a word processor and slides beside the spreadsheet.",
          "**It’s the only free app here that can run Excel macros,** though not all of them.",
          "**It’s less eager to make dates.** When a script entered the part number 1-2 in Calc, it stayed as text. Excel for Mac and GenOffice Sheets treated it as a date.",
        ],
        bad: [
          "**Check the copy in Excel.** We saved workbooks in Calc with a script. Of 20 copies, seven kept our edit and looked right in both apps.",
          "**Large sheets can slow it down.** One person found Calc slow with many rows and prone to crashes.",
          "**Some newer charts don’t work.** A Pareto chart stayed blank in our test, and a funnel chart came out slanted.",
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
            a: "Some do. LibreOffice’s documentation says it supports part of Excel’s macro language. Your security settings determine which macros can run. When we changed and saved a workbook in LibreOffice with a script, the macros were still there, but LibreOffice had rewritten that part of the file. We haven’t checked that they still run in Excel, so keep the original.",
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
        "A free, open-source spreadsheet that looks **so much like Excel you may check the title bar**.",
      slides: [
        clipSlide(gridcraftEdit),
        clipSlide(gridcraftFormat),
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
          "**GridCraft puts the ribbon above the formula bar and the sheet tabs at the bottom**, just like Excel. Agent-Native installs the web version, which runs on your computer. We timed the separate Mac app.",
        good: [
          "**It goes well past the basics.** Our PivotTable in GridCraft’s Mac app matched Excel’s totals. GridCraft’s documentation also lists Flash Fill and Forecast Sheet.",
          "**You can add what’s missing.** Pick a ready-made mod, or describe a change and have an agent build it.",
        ],
        bad: [
          "**Check the saved workbook in Excel.** We saved workbooks in GridCraft’s web version. Of 20 copies, six kept our edit and looked right in both GridCraft and Excel. One person saw a repair prompt for a workbook with pictures. Check your pictures and PivotTable fields.",
          "**Some reported bugs can cost you work.** Deleting rows while a filter is on also deletes the hidden ones, so clear the filter first. One person lost work when GridCraft closed without asking to save.",
          "**Saving can be awkward.** In GridCraft’s own Mac app, Save As can leave out XLSX or close the app.",
          "**There are no Excel macros, Power Query or live co-editing.** If your team works in one file together, this isn’t the app for it.",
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
          {
            kind: "bad",
            text: "… I have almost 2000 fonts on my system but GridCraft can't list them. I see only a few default fonts in font picker.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/gridcraft/issues/5077",
          },
          {
            kind: "bad",
            text: "I always use spreadsheets in Italian and unfortunately I don't like it here as my knowledge of formulas in English is 0 …",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/gridcraft/issues/4927",
          },
        ],
        questions: [
          {
            q: "Will my own fonts show up in GridCraft?",
            a: "Maybe not yet. People on Windows and Linux say the font list shows only a short set of common fonts, however many they’ve installed. If your workbook uses a company font, try a copy first.",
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
            a: "GridCraft’s command-line tool kept the macros in the files we edited. That result doesn’t tell us what the web version in Apps & Mods or the desktop app will save. **Keep the original workbook.**",
            sources: [
              [
                "GridCraft’s file format notes",
                "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
              ],
            ],
          },
          {
            q: "Which Excel features don’t survive a save in GridCraft?",
            a: "Its documentation says slicers and timelines are dropped when it saves, along with some color scales, icon sets and data bar settings. Power Pivot data is kept in some files, but you can’t edit or refresh it. Charts can lose some settings too. If a workbook relies on any of those, work on a copy.",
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
            a: "Yes to both, according to its documentation, with limits. An old XLS file opens without its charts, pictures and comments, and saves as XLSX. A password-protected XLSX file opens once you enter the password, but the saved copy won’t have one.",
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
          src: "/store-preview/guides/excel/dash-genoffice.webp",
          alt: "The same Project Planner file open in GenOffice Sheets, without its colored bars",
          caption:
            "The same Excel file opened in **GenOffice Sheets**. The plan’s numbers are there, but the colored bars are missing and the box that sets the highlighted period is solid black.",
        },
        {
          src: "/store-preview/guides/excel/genoffice-dashboard.webp",
          alt: "A sales dashboard with charts and data bars open in GenOffice Sheets",
          caption:
            "The colors and charts come through. The small trend lines in the last column are drawn flat.",
        },
      ],
      review: {
        intro:
          "The ribbon in GenOffice Sheets is close to Excel’s, so **you won’t hunt for much**, and an AI agent sits beside the sheet. It’s only months old, so keep a backup.",
        good: [
          "**Its command-line tool kept the macros** in the files we saved. GenOffice Sheets can’t run them.",
          "**It’s careful with codes in a CSV file.** 1-2 stayed as it was, and 00123 kept its zeros. Typing them is different: 1-2 becomes a date and 00123 loses its zeros.",
        ],
        bad: [
          "**Check the copy in Excel.** We saved workbooks with GenOffice’s command-line tool. Of 20 copies, eight kept our edit and looked right in both apps. Most saved copies looked right back in Excel, but only 9 of the 20 workbooks looked right in GenOffice Sheets itself. We haven’t tested saving from the app’s window.",
          "**A designed workbook can be hard to read on screen.** In some templates, black areas hid the text in GenOffice Sheets. The colors stayed in the copies we saved with its command-line tool.",
          "**It can’t run macros, refresh Power Query or let several people edit at once.** In December 2026 its team said live editing together wasn’t on the roadmap.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Excel still can’t open tab-delimited or UTF-8 CSV files in one go, but GenOffice detects the format automatically and opens them cleanly on the first try. That’s a big plus for me.",
            source: "note.com, 2026, translated from Japanese",
            url: "https://note.com/lumidina/n/n18faec84fa4b",
          },
          {
            kind: "bad",
            text: "The bar chart, though, honestly came out wrong. The frame carried over, but in my file the chart was squashed down to a tiny size.",
            source: "note.com, 2026, translated from Japanese",
            url: "https://note.com/sugurukun_ai/n/n1b2f87036e92",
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
            a: "Everyday charts are saved as real Excel charts. Its documentation says they won’t match Excel exactly, and that second axes, trendlines and 3D effects may be missing on screen. A Pareto chart stayed blank in our test.",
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
        "A free spreadsheet for the browser that **developers can put inside their own web apps**.",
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
      caption: "We finished 20 workbooks in each app.",
    },
    body: "We changed one cell in each workbook and opened the saved copy in Excel. **Check a copy of your own workbook before you send it.** We used GridCraft’s web version, a script in LibreOffice Calc and GenOffice Sheets’ command-line tool. We haven’t tested saving from GenOffice Sheets’ window.\n\nUniver lists Excel import and export as paid features.",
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
