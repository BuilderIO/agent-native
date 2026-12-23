import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excelAlternatives: AlternativesGuide = {
  slug: "excel",
  lead: "Excel is the spreadsheet everyone knows, and for most people the desktop app means another subscription. We compared it with **GridCraft**, **LibreOffice Calc**, **GenOffice Sheets** and **Univer Sheets** to find out which free one could take over the workbook you open every week.",
  overview:
    "**LibreOffice Calc is the best free alternative.** It covers the most of what Excel does, and no other free app here did better in our file test. GridCraft looks and works the most like Excel. Don’t pick either one if you send workbooks back and forth with people on Excel, because Excel asked to repair some of Calc’s copies and both apps changed how others looked. GenOffice Sheets puts an AI agent beside your spreadsheet. Univer Sheets is for people building a spreadsheet into something else.",
  original: {
    intro:
      "The original, from Microsoft: **the spreadsheet every other one gets measured against**, and still the only one here with everything on our list.",
    slides: [
      {
        src: "/store-preview/guides/excel/dash-excel.webp",
        alt: "Microsoft’s Project Planner template open in Microsoft Excel",
        caption:
          "Microsoft’s own Project Planner template in **Excel**. The colored bars are drawn by rules that follow the plan’s numbers.",
      },
      {
        src: "/store-preview/guides/excel/excel-dashboard.webp",
        alt: "A sales dashboard with three charts and data bars open in Microsoft Excel",
        caption:
          "A sales dashboard in **Excel**, with charts, data bars, growth arrows and small trend lines on one sheet.",
      },
    ],
    review: {
      intro:
        "You probably know Excel already, so **there’s nothing to relearn and nobody to convince**. Some people do find that Copilot prompts and the push to save in OneDrive get in the way.",
      good: [
        "**It’s the only app here with macros, Power Query and live editing together.** Power Query pulls in and cleans data for you, macros run your buttons, and several people can type in one workbook at once.",
        "**Some people stay for big, complicated workbooks.** A few say other spreadsheet apps slowed down or crashed on files like theirs.",
        "**It goes where you go.** There’s an Excel for Windows, Mac, the web and your phone.",
      ],
      bad: [
        "**Crashes and lost work come up often.** Some describe losing hours, so check that AutoSave or AutoRecover is on.",
        "**Most plans keep charging you.** Microsoft 365 Personal is $9.99 a month. The free web version leaves out the desktop app.",
        "**The Mac and phone versions let some people down.** They describe missing features and slower work than on Windows.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "Thank you Excel, very cool. I love when you crash for absolutely no reason (logs didn't display any errors) and lose me 2 hours of progress.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/lilithrose.bsky.social/post/3mzq7bvbnqk2e",
        },
        {
          kind: "good",
          text: "When I type a formula in Excel, I can trust that it will execute it correctly and reproducibly, unless I made an error with the input.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/oddish.net/post/3mtkxue6jss2s",
        },
        {
          kind: "good",
          text: "Unless someone comes up with an answer for Power Query,Dynamic Arrays & the likes, Microsoft has everyone beat.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/canuck666.bsky.social/post/3mi5qycwun22u",
        },
        {
          kind: "good",
          text: "One daily use for me: I use CoPilot to write Excel formulas that can scrub through 5000 rows of a spreadsheet in seconds. It used to take me hours to get through the same data set, with identical outcomes.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/jimmylittle.bsky.social/post/3lwmc5f3y7c2c",
        },
        {
          kind: "bad",
          text: "Every day I have a dataset corrupted by having CAS numbers switched to dates. I know I can format as text, but sometimes it doesn't matter, Excel thinks it knows my data better than me.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/kzrt.bsky.social/post/3lp2usn5z6s2s",
        },
        {
          kind: "bad",
          text: "Microsoft have just upped my annual subscription by 40%. This infuriates me as I only use Word & Excel & don't want anything else.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/amandagillender.bsky.social/post/3lw3eqrtwck24",
        },
      ],
      link: [
        "Visit Microsoft Excel",
        "https://www.microsoft.com/en-us/microsoft-365/excel",
      ],
      questions: [
        {
          q: "Can you get your work back after Excel crashes?",
          a: "Often, yes. Open Excel again and it lists the files it recovered, as they were when last saved automatically. You can lose whatever you did after that. With Microsoft 365, AutoSave keeps saving as you work, but only if the file is in OneDrive or SharePoint.",
          sources: [
            [
              "Microsoft on recovering files",
              "https://support.microsoft.com/en-us/office/recover-your-office-files-dc901de2-acae-47f2-9175-fb5a91e9b3c8",
            ],
            [
              "Microsoft on AutoSave and AutoRecover",
              "https://support.microsoft.com/en-us/office/help-protect-your-files-in-case-of-a-crash-551c29b1-6a4b-4415-a3ff-a80415b92f99",
            ],
          ],
        },
        {
          q: "How do you stop Excel turning codes into dates?",
          a: "In Microsoft 365 or Excel 2024 on Windows, go to File, Options, Data and turn off the date option under Automatic Data Conversion. On a Mac it’s in Preferences, under Edit. That covers codes like MAR1. Codes with a dash or a space, such as JAN-1, may still turn into dates, so format those cells as text first.",
          sources: [
            [
              "Microsoft on automatic data conversion",
              "https://support.microsoft.com/en-us/excel/set-automatic-data-conversions",
            ],
          ],
        },
        {
          q: "Can you still buy Excel once instead of subscribing?",
          a: "Yes. Office Home 2024 costs $179.99 once, for one PC or Mac. It gets security updates, but no new features and no upgrade to the next version.",
          sources: [
            [
              "Microsoft’s plans and prices",
              "https://www.microsoft.com/en-US/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
            [
              "Microsoft 365 or Office 2024",
              "https://support.microsoft.com/en-us/office/what-s-the-difference-between-microsoft-365-and-office-2024-ed447ebf-6060-46f9-9e90-a239bd27eb96",
            ],
          ],
        },
        {
          q: "Is free Excel on the web enough?",
          a: "For everyday sheets, it may be. You get Excel in the browser and 5 GB of storage with a free Microsoft account. It keeps the macros in a workbook but can’t run them, and some features work differently from the desktop app.",
          sources: [
            [
              "Microsoft’s plans and prices",
              "https://www.microsoft.com/en-US/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
            [
              "Microsoft on Excel in the browser",
              "https://support.microsoft.com/en-us/office/differences-between-using-a-workbook-in-the-browser-and-in-excel-f0dc28ed-b85d-4e1d-be6d-5878005db3b6",
            ],
            [
              "Microsoft on macros on the web",
              "https://support.microsoft.com/en-us/office/work-with-vba-macros-in-excel-for-the-web-98784ad0-898c-43aa-a1da-4f0fb5014343",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    gridcraft: {
      intro:
        "A free, open-source spreadsheet that looks **so much like Excel you may check the title bar**.",
      slides: [
        {
          src: "/store-preview/guides/excel/dash-gridcraft.webp",
          alt: "The same Project Planner file open in GridCraft",
          caption:
            "The same Excel file opened in **GridCraft**, with its bars and legend in place. Striped bars are filled in solid, and some narrow columns show # instead of the period number.",
        },
        {
          src: "/store-preview/guides/excel/gridcraft-dashboard.webp",
          alt: "A sales dashboard with charts and data bars open in GridCraft",
          caption:
            "A sales dashboard in **GridCraft**: three charts, data bars and growth arrows on one sheet. The bold and italic text shows as plain here.",
        },
      ],
      review: {
        intro:
          "Open GridCraft and **your hands already know where to go**, because the tabs, ribbon and formula bar sit where Excel puts them. It’s only months old, though, so keep a backup of anything that matters.",
        good: [
          "**It goes well past the basics.** Flash Fill and Forecast Sheet are here, and so are PivotTables, with some limits.",
          "**Its files open in Excel.** Excel opened every workbook we saved from GridCraft without a repair message. Nearly half looked different there, though, so check even a plain table.",
          "**You can add what’s missing.** Pick a ready-made mod, or describe a change and have an agent build it.",
        ],
        bad: [
          "**It can change a workbook someone designed.** Some charts come out differently, custom table colors can disappear for good, and some cells can turn black in Excel. Text can vanish too, if part of a cell had its own color. It happened to the state names in a census table we saved.",
          "**Pictures inside cells and some PivotTables can break when it saves.**",
          "**Some reported bugs can cost you work.** Deleting rows while a filter is on also deletes the hidden ones, so clear the filter first. One person lost work when GridCraft closed without asking to save.",
          "**Saving can be awkward.** People say it keeps asking them to save CSV files. In GridCraft’s own Mac app, Save As can also leave out XLSX or close the app. The version in our Store does save XLSX.",
          "**There are no Excel macros, Power Query or live co-editing.** If your team works in one file together, this isn’t the app for it.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It's in the same ribbon and has the same name as in Excel. Which means that I can use the muscle memory from Excel.",
            source: "Lemmy, 2026",
            url: "https://feddit.org/comment/16159822",
          },
          {
            kind: "good",
            text: "PrintCraft, DeckCraft, GridCraft, and WordCraft are viable and useful for most of what I need and they get better daily.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/mergy.self.social.ap.brid.gy/post/3n3u5cvvxfcv2",
          },
          {
            kind: "good",
            text: "I don't use office software as my primary thing, but I sometimes read or output files that need to be opened by spreadsheets and Gridcraft and PDFcraft is now what I use.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/apertum.ie/post/3n26ouydro22j",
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
            a: "Maybe not yet. People on Windows, Mac and Linux say the font list shows only a short set of common fonts, however many they’ve installed. If your workbook uses a company font, try a copy first.",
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
            a: "Not if you save from the web version, which is the one in our Store. It saves .xlsx files, and those can’t hold macros. GridCraft’s command-line tool, which works without opening the app, kept them when we tried it. We haven’t tested whether the desktop app does, so keep the original.",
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
          "**It’s less eager to make dates.** Type a part number like 1-2 and it stays 1-2. Every other app here turned it into a date.",
        ],
        bad: [
          "**Sending files back to Excel is the risk.** Excel asked to repair nearly a third of the workbooks we saved from it, so open your copy there before you send it.",
          "**Large sheets can slow it down.** One person reports crashes when working with many rows.",
          "**Some newer charts don’t work.** A Pareto chart stayed blank in our test, and a funnel chart came out slanted.",
        ],
        quotes: [
          {
            kind: "good",
            text: "… cancelling my Office 365 subscription after finally migrating my accounting related Excel sheets successfully into LibreOffice (and getting no complaints from my accountant about the output).",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/foosel.chaos.social.ap.brid.gy/post/3m4ebj35tcst2",
          },
          {
            kind: "good",
            text: "For my use case, mainly science stuff, works like a charm. I find Calc better because I could never get used to the ribbon, and it's also way faster.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50490446",
          },
          {
            kind: "good",
            text: "LibreOffice Calc is really useful. It handles weird character encodings and CSV dialects much better than Excel.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/davstott.bsky.social/post/3lwdzqd6qfc2q",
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
            a: "Some do. LibreOffice supports part of Excel’s macro language, but it blocks most macros until you set Macro Security to Medium in its Security settings. After that it asks before running one, so say yes only for files you trust. When we changed and saved a workbook in LibreOffice with a script, the macros were still there, but LibreOffice had rewritten that part of the file. We haven’t checked that they still run in Excel, so keep the original.",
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
            "A sales dashboard in **GenOffice Sheets**, where the colors and charts come through. The small trend lines in the last column are drawn flat.",
        },
      ],
      review: {
        intro:
          "The ribbon in GenOffice Sheets is close to Excel’s, so **you won’t hunt for much**, and an AI agent sits beside the sheet. It’s only months old, so keep a backup.",
        good: [
          "**Files that go back to Excel are its strong point.** Nearly all the copies we saved looked right in Excel, though Excel asked to repair one. Check your first few.",
          "**It leaves macros in the file.** It can’t run them, but they were still there in the copies we saved.",
          "**It’s careful with codes in a CSV file.** 1-2 stayed as it was, and 00123 kept its zeros. Typing them is different: 1-2 becomes a date and 00123 loses its zeros.",
        ],
        bad: [
          "**A designed workbook can be hard to read on screen.** Every designed template we opened had black areas, often hiding the text, though the colors stayed in the files we saved.",
          "**It can’t run macros, refresh Power Query or let several people edit at once.** In December 2026 its team said live editing together wasn’t on the roadmap.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…GenOffice detects the format automatically and opens [tab-delimited or UTF-8 CSV files] cleanly on the first try. That’s a big plus for me.",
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
          src: "/store-preview/guides/univer/univer-sales.webp",
          alt: "A sales list in Univer Sheets with orange data bars, and three formulas beside it",
          caption:
            "A sales list in **Univer Sheets**, with orange data bars and three formulas beside it.",
        },
      ],
      review: {
        intro:
          "Univer Sheets is **mostly a building block for developers**, who can fit its code into their own product. The version in our Store runs as an app of its own: a clean spreadsheet with a short menu and one row of tools.",
        good: [
          "**You can shape it around your own product.** Write a plugin, add a mod or change the source.",
          "**Everyday tools are built in.** Formulas, sorting and filtering work from the start, and a free mod adds a simple PivotTable-style summary.",
        ],
        bad: [
          "**It’s not for opening the workbook someone emailed you.** The open-source version can’t open or save Excel files, and it has no charts. Both need the paid version.",
          "**Setting it up takes patience.** Developers have reported errors along the way and wished for better documentation.",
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
            a: "Yes. The version in our Store opens as an ordinary app and saves each edit on your Mac. It suits sheets you start from scratch.",
            sources: [["Univer Sheets in our Store", "/apps/store/univer/"]],
          },
          {
            q: "What does the paid version of Univer add?",
            a: "Excel files, charts, printing and live editing with other people. It starts at $99 a month. You can try all of it free while you’re building, with watermarks and up to three live editing connections. A live product needs the license only if it uses those paid parts.",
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
      graded: 2,
      rows: [
        { app: "GenOffice Sheets", cells: [19, 19, 9, "Command-line tool"] },
        { app: "LibreOffice Calc", cells: [14, 11, 9, "Script"] },
        { app: "GridCraft", cells: [20, 11, 6, "Web version"] },
        {
          app: "Univer Sheets",
          note: "0. The free version can’t open Excel files.",
        },
      ],
      caption:
        "Out of the same 20 workbooks. “Looks right in the app too” sets the grade.",
    },
    body: "**Plain tables did better. Designed templates failed in every app.** We opened the same 20 workbooks in GenOffice Sheets, LibreOffice Calc and GridCraft, changed one cell, saved, and opened each copy in Excel. A workbook passes only if it looks right in the app and again in Excel, and Excel doesn’t ask to repair it. The grade is the share that pass.\n\n**GenOffice Sheets: 9 of 20.** Its saved copies held up best, and 19 of them looked right in Excel. Excel asked to repair the other one. On screen it’s a different story: all eight designed templates had black areas, often with the text hidden. We made these copies with its command-line tool, not from its window.\n\n**LibreOffice Calc: 9 of 20, one short of a C.** We saved these copies with a script, not by clicking Save. Excel asked to repair six of them, all designed templates. Two of its other fails were close calls, and it would get a C if you excused either one. In a sales table, 1,321 units sold became $1,321.00. In a company valuation workbook, a box of black text turned blue on screen.\n\n**GridCraft: 6 of 20.** We saved these copies from its web version. Excel opened them all without complaint, but nine didn’t look right there. Some templates lost their table colors, one chart turned into a different kind, and the state names in a census table disappeared. Five more workbooks looked right in Excel but wrong in GridCraft itself.\n\n**Univer Sheets: 0 of 20.** We never got as far as testing the files, because the free version can’t open an Excel file. Its maker sells that as part of the paid version.\n\nExcel gets an A because the format is its own. We didn’t measure it.",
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
