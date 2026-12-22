import type { AlternativesGuide } from "../types";

// i18n-ignore: English comparison guide.
export const excelAlternatives: AlternativesGuide = {
  slug: "excel",
  lead: "Excel is the spreadsheet everyone knows, and for most people the desktop app means another subscription. We compared it with **GridCraft**, **LibreOffice Calc**, **GenOffice Sheets** and **Univer Sheets** to find out which free one could take over the workbook you open every week.",
  overview:
    "**GridCraft is the one you won’t have to relearn.** LibreOffice Calc and GenOffice Sheets each come with a full office suite. Univer Sheets is the odd one out: it’s for people building a spreadsheet into something else.",
  heroNote:
    "Univer Sheets can’t open the file, so we rebuilt its planner by hand.",
  original: {
    intro:
      "The original, from Microsoft: **the spreadsheet every other one gets measured against**, and still the only one here with everything on our list.",
    slides: [
      {
        src: "/store-preview/guides/excel/dash-excel.webp",
        alt: "Microsoft’s Project Planner template open in Microsoft Excel",
        caption:
          "Microsoft’s own Project Planner template in **Excel**. The colored bars are drawn by rules that follow the dates.",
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
        "**Crashes and lost work are what people complain about most.** Some describe losing hours, so check that AutoSave or AutoRecover is on.",
        "**Most plans keep charging you.** Microsoft 365 Personal is $9.99 a month. The free web version leaves out the desktop app.",
        "**The Mac and phone versions let some people down.** They describe missing features and slower work than on Windows.",
      ],
      quote: {
        text: "Thank you Excel, very cool. I love when you crash for absolutely no reason (logs didn't display any errors) and lose me 2 hours of progress.",
        source: "Bluesky, 2026",
        url: "https://bsky.app/profile/lilithrose.bsky.social/post/3mzq7bvbnqk2e",
      },
      more: {
        like: [
          {
            text: "When I type a formula in Excel, I can trust that it will execute it correctly and reproducibly, unless I made an error with the input.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/oddish.net/post/3mtkxue6jss2s",
          },
          {
            text: "Unless someone comes up with an answer for Power Query,Dynamic Arrays & the likes, Microsoft has everyone beat.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/canuck666.bsky.social/post/3mi5qycwun22u",
          },
          {
            text: "One daily use for me: I use CoPilot to write Excel formulas that can scrub through 5000 rows of a spreadsheet in seconds. It used to take me hours to get through the same data set, with identical outcomes.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/jimmylittle.bsky.social/post/3lwmc5f3y7c2c",
          },
        ],
        dislike: [
          {
            text: "Every day I have a dataset corrupted by having CAS numbers switched to dates. I know I can format as text, but sometimes it doesn't matter, Excel thinks it knows my data better than me.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/kzrt.bsky.social/post/3lp2usn5z6s2s",
          },
          {
            text: "Microsoft have just upped my annual subscription by 40%. This infuriates me as I only use Word & Excel & don't want anything else.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/amandagillender.bsky.social/post/3lw3eqrtwck24",
          },
          {
            text: "I have 3 Excel sheets open, none bigger than 30kB. How is it that Excel uses 1,6GB of memory?",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/markusdeserno.bsky.social/post/3mecmrd4xk225",
          },
        ],
      },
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
        note: "New: first released October 2026",
        good: [
          "**It goes well past the basics.** PivotTables, Flash Fill and Forecast Sheet are all here.",
          "**Your files still open in Excel.** Excel opened the workbooks we saved without a repair message, and their formulas kept working. Pictures placed inside cells are the exception. Several people say Excel had to repair those workbooks or couldn’t open them, and one lost every picture.",
          "**You can add what’s missing.** Pick a ready-made mod, or describe a change and have an agent build it.",
        ],
        bad: [
          "**It can change a workbook someone designed.** Some charts come out differently, custom table colors can disappear for good, and some cells can turn black in Excel.",
          "**Some people have had trouble saving.** The clearest reports are about CSV files, where GridCraft can keep asking you to save. One person also lost work when it closed without asking. Use XLSX files where you can, and keep a backup. In GridCraft’s own Mac app, people say Save As can leave out XLSX or close the app. The version in our Store does save XLSX.",
          "**There are no Excel macros, Power Query or live co-editing.** If your team works in one file together, this isn’t the app for it.",
        ],
        quote: {
          text: "… If you are not a poweruser, but want to keep some lists and to calculation with the standard formulas, that does work. PowerQuery and more advanced features are still missing …",
          source: "Lemmy, 2026",
          url: "https://feddit.org/comment/16159822",
        },
        more: {
          like: [
            {
              text: "I used gridcraft and it worked incredibly well for my needs.",
              source: "Hacker News, 2026",
              url: "https://news.ycombinator.com/item?id=50662657",
            },
            {
              text: "PrintCraft, DeckCraft, GridCraft, and WordCraft are viable and useful for most of what I need and they get better daily.",
              source: "Bluesky, 2026",
              url: "https://bsky.app/profile/mergy.self.social.ap.brid.gy/post/3n3u5cvvxfcv2",
            },
          ],
          dislike: [
            {
              text: "Also Gridcraft at least equals Google Sheets for me in functionality. Too bad copy paste from Excel or Google Sheets doesn't work correctly. It does work, which is already impressive.",
              source: "Hacker News, 2026",
              url: "https://news.ycombinator.com/item?id=50052553",
            },
            {
              text: "Most of the formulas worked as expected, and I could edit the spreadsheet just as I normally would. I did notice a slight lag when navigating around larger spreadsheets, particularly when selecting cells.",
              source: "MakeUseOf, 2026",
              url: "https://www.makeuseof.com/replaced-word-excel-powerpoint-with-free-vibe-coded-apps",
            },
            {
              text: "… I have almost 2000 fonts on my system but GridCraft can't list them. I see only a few default fonts in font picker.",
              source: "GitHub, 2026",
              url: "https://github.com/storytold/gridcraft/issues/5077",
            },
          ],
        },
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
            ],
          },
          {
            q: "Will GridCraft keep the macros in my file?",
            a: "Not if you save from the web version, which is the one in our Store. It saves .xlsx files, and those can’t hold macros. GridCraft’s command-line tool, which works without opening the app, kept them when we tried it. We haven’t tested saving from the desktop app, so keep the original.",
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
            "The same Excel file opened in **LibreOffice Calc**. The bars and dates carry over, under a different set of toolbars.",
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
          "**Sending files back to Excel is the risk.** Excel asked to repair some of the workbooks we saved, so open the copy there before you send it.",
          "**People call the interface clunky and dated.** Those used to Excel also say the change slows them down.",
          "**Some newer charts don’t work.** A Pareto chart stayed blank in our test, and a funnel chart came out slanted.",
        ],
        quote: {
          text: "… cancelling my Office 365 subscription after finally migrating my accounting related Excel sheets successfully into LibreOffice (and getting no complaints from my accountant about the output).",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/foosel.chaos.social.ap.brid.gy/post/3m4ebj35tcst2",
        },
        more: {
          like: [
            {
              text: "For my use case, mainly science stuff, works like a charm. I find Calc better because I could never get used to the ribbon, and it's also way faster.",
              source: "Hacker News, 2026",
              url: "https://news.ycombinator.com/item?id=50490446",
            },
            {
              text: "LibreOffice Calc is really useful. It handles weird character encodings and CSV dialects much better than Excel.",
              source: "Bluesky, 2025",
              url: "https://bsky.app/profile/davstott.bsky.social/post/3lwdzqd6qfc2q",
            },
            {
              text: "Switched to @libreoffice.bsky.social and have done all my work without problems;never missed Excel and I could even work with older excel files on LibreOffice.",
              source: "Bluesky, 2026",
              url: "https://bsky.app/profile/ardsur.bsky.social/post/3mlafpildkk2x",
            },
          ],
          dislike: [
            {
              text: "Switched to Libreoffice Calc for an experiment and I feel so unproductive. The tool can do what I need to do, but the years of conditioning on Excel makes slower by a big factor.",
              source: "Bluesky, 2025",
              url: "https://bsky.app/profile/sokz.app/post/3lllm4nwwyc2u",
            },
            {
              text: "There are some spreadsheets I can't feasibly convert to LibreOffice Calc without equivalents to Excel's lambdas and tables. But LibreOffice does the job in most cases.",
              source: "Hacker News, 2025",
              url: "https://news.ycombinator.com/item?id=43043582",
            },
            {
              text: "Calc is a poor man's version of Excel: I've found it slow with many rows of data and crash-prone (Office is surprisingly solid).",
              source: "Hacker News, 2025",
              url: "https://news.ycombinator.com/item?id=44257684",
            },
          ],
        },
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
            a: "Some do. LibreOffice supports part of Excel’s macro language, but it blocks most macros until you set Macro Security to Medium in its Security settings. After that it asks before running one, so say yes only for files you trust. It kept the macros in the workbook we saved, but rewrote them on the way. We haven’t checked that they still run in Excel, so keep the original.",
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
            "The same Excel file opened in **GenOffice Sheets**. Every number is there, but the colored bars are missing.",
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
        note: "New: first released August 2026",
        good: [
          "**Files that go back to Excel are its strong point.** Designed templates saved with its command-line tool, which works without opening the app, looked the same there afterwards, though Excel asked to repair one of the other workbooks we saved. We haven’t tested saving from its own window, so check your first few.",
          "**It leaves macros in the file.** It can’t run them, but its command-line tool kept them when we saved.",
          "**It’s careful with codes in a CSV file.** 1-2 stayed as it was, and 00123 kept its zeros. Typing them is different: 1-2 becomes a date and 00123 loses its zeros.",
        ],
        bad: [
          "**A designed workbook can be hard to read on screen.** Colored backgrounds often turn black and hide the text on them, though the colors stayed in the files we saved.",
          "**It can’t run macros, refresh Power Query or let several people edit at once.** In December 2026 its team said live editing together wasn’t on the roadmap.",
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
          src: "/store-preview/guides/excel/dash-univer.webp",
          alt: "The Project Planner rebuilt by hand in Univer Sheets",
          caption:
            "The planner rebuilt in **Univer Sheets**. The open-source version can’t open the Excel file, so we entered the data and colored the cells ourselves.",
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
        quote: {
          text: "My experience with it has been that it's very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42099219",
        },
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
