import type { GuideData } from "./types";

export const excel: GuideData = {
  "slug": "excel",
  "grid": {
    "apps": [
      "Microsoft Excel",
      "GridCraft",
      "LibreOffice Calc",
      "GenOffice Sheets",
      "Univer Sheets"
    ],
    "rows": [
      {
        "id": "excel-macros",
        "name": "Excel macros",
        "values": [
          "verified",
          "missing",
          "partial",
          "missing",
          "missing"
        ],
        "note": "LibreOffice Calc runs some of them if you turn that on. GenOffice Sheets doesn’t run them but leaves them in the file. GridCraft’s web version, the one in our Store, leaves them out. Its command-line tool kept them. We haven’t tested saving from its desktop app.",
        "sources": [
          "https://support.microsoft.com/en-us/excel/get-started-with-excel/quick-start-create-a-macro",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          ""
        ]
      },
      {
        "id": "importing-and-cleaning-data-on-repeat",
        "name": "Importing and cleaning data on repeat",
        "values": [
          "verified",
          "missing",
          "partial",
          "missing",
          "missing"
        ],
        "note": "Excel does this with Power Query. LibreOffice Calc has a simpler tool, Data Provider, that imports web pages, CSV and XML files and can split, merge and sort them. It can’t run Excel’s queries. GenOffice Sheets keeps the queries in your file, according to its documentation, but can’t refresh them.",
        "sources": [
          "https://support.microsoft.com/en-us/excel/about-power-query-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/data_provider.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          ""
        ]
      },
      {
        "id": "several-people-editing-at-once",
        "name": "Several people editing at once",
        "values": [
          "verified",
          "missing",
          "partial",
          "missing",
          "partial"
        ],
        "note": "Excel shows everyone’s changes as they type. LibreOffice Calc lets several people edit a shared file, but changes are combined only when each person saves. Univer Sheets does it live if you run its server. GenOffice Sheets doesn’t have it. A proposal to add it was closed in December 2026.",
        "sources": [
          "https://support.microsoft.com/en-us/office/collaborate-on-excel-workbooks-at-the-same-time-with-co-authoring-7152aa8b-b791-414c-a3bb-3024e46fb104",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/collab.html",
          "https://github.com/genspark-ai/genoffice/pull/2826",
          "https://univer.ai/pricing/"
        ]
      },
      {
        "id": "pivottables",
        "name": "PivotTables",
        "values": [
          "verified",
          "verified",
          "verified",
          "verified",
          "mod"
        ],
        "note": "A PivotTable sums up a long list by group. GridCraft’s covers the basics but has no calculated items, and a Distinct Count turns into a plain Count if you refresh it in Excel. Univer Sheets gets one through the Quick pivot mod.",
        "sources": [
          "",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/datapilot.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot"
        ]
      },
      {
        "id": "charts-that-follow-your-data",
        "name": "Charts that follow your data",
        "values": [
          "verified",
          "partial",
          "partial",
          "partial",
          "missing"
        ],
        "note": "Ordinary charts work in all of them except Univer Sheets, which sells charts as a paid add-on. Special types are harder. A Pareto chart becomes a different chart in GridCraft, and stays blank in LibreOffice Calc and GenOffice Sheets. GenOffice Sheets also leaves out some details, such as second axes and trendlines.",
        "sources": [
          "",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/chart-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/chart_insert.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "https://univer.ai/pricing/"
        ]
      },
      {
        "id": "opens-and-saves-excel-files",
        "name": "Opens and saves Excel files",
        "values": [
          "verified",
          "verified",
          "verified",
          "verified",
          "missing"
        ],
        "note": "Univer Sheets needs its commercial version for this. How well the others do it is under Compatibility.",
        "sources": [
          "",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/shared/guide/ms_import_export_limitations.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/sheets/docs/compatibility.md",
          "/apps/store/univer/"
        ]
      },
      {
        "id": "sorting-and-filtering",
        "name": "Sorting and filtering",
        "values": [
          "verified",
          "verified",
          "verified",
          "verified",
          "verified"
        ],
        "note": "Every app sorts a column and filters a table down to the rows you want.",
        "sources": [
          "https://support.microsoft.com/en-us/excel/get-started/filter-data-in-a-range-or-table-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/target-app-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/guide/autofilter.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/filter"
        ]
      },
      {
        "id": "cell-formulas",
        "name": "Cell formulas",
        "values": [
          "verified",
          "verified",
          "verified",
          "verified",
          "verified"
        ],
        "note": "All five calculate everyday formulas like SUM, IF and COUNTIF. The formulas we saved from GridCraft kept working in Excel.",
        "sources": [
          "https://support.microsoft.com/en-us/excel/get-started/overview-of-formulas-in-excel",
          "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/function-parity.md",
          "https://help.libreoffice.org/latest/en-US/text/scalc/01/04060100.html",
          "https://github.com/genspark-ai/genoffice/blob/main/apps/shell/src/renderer/src/i18n/help/topics/sheets.en.md",
          "https://docs.univer.ai/guides/sheets/features/core/formula"
        ]
      }
    ]
  },
  "gridIntro": "For everyday work, **four of the five cover the basics**: formulas, filters, Excel files, charts and PivotTables. Excel pulls ahead when you need macros, Power Query or several people in one workbook.",
  "feedback": [
    {
      "name": "Microsoft Excel",
      "love": "**How much it can do**, from bookkeeping to complex financial models. People also like opening the same files on several devices, and how it copes with big ones.",
      "miss": "**Not losing work to a crash** comes up most. Next are the subscription, weaker Mac and phone versions, clunky menus and slowness.",
      "quotes": [
        {
          "text": "Thank you Excel, very cool. I love when you crash for absolutely no reason (logs didn't display any errors) and lose me 2 hours of progress.",
          "source": "Bluesky, 2026",
          "href": "https://bsky.app/profile/lilithrose.bsky.social/post/3mzq7bvbnqk2e"
        },
        {
          "text": "Unless someone comes up with an answer for Power Query,Dynamic Arrays & the likes, Microsoft has everyone beat.",
          "source": "Bluesky, 2026",
          "href": "https://bsky.app/profile/canuck666.bsky.social/post/3mi5qycwun22u"
        },
        {
          "text": "Every day I have a dataset corrupted by having CAS numbers switched to dates.",
          "source": "Bluesky, 2025",
          "href": "https://bsky.app/profile/kzrt.bsky.social/post/3lp2usn5z6s2s"
        }
      ]
    },
    {
      "name": "GridCraft",
      "love": "That it **covers everyday spreadsheets and feels fast**.",
      "miss": "**Excel features that aren’t there yet** and fonts that don’t show up in the list. A few people lost work, or found cells turned black when the file went back to Excel.",
      "quotes": [
        {
          "text": "I’ve been using Gridcraft for some spreadsheet stuff. It’s so fast, and the binary is only 23MB!",
          "source": "Bluesky, 2026",
          "href": "https://bsky.app/profile/iamstan.dev/post/3mxrfrjrygs2q"
        },
        {
          "text": "… I have almost 2000 fonts on my system but GridCraft can’t list them. I see only a few default fonts in font picker.",
          "source": "GitHub",
          "href": "https://github.com/storytold/gridcraft/issues/5077"
        }
      ]
    },
    {
      "name": "LibreOffice Calc",
      "love": "That it **handles everyday spreadsheets**. Some also say their Excel files open well enough to switch.",
      "miss": "**Excel features that aren’t there**, and an easier interface. People used to Excel say the change slows them down.",
      "quotes": [
        {
          "text": "cancelling my Office 365 subscription after finally migrating my accounting related Excel sheets successfully into LibreOffice (and getting no complaints from my accountant about the output).",
          "source": "Bluesky, 2025",
          "href": "https://bsky.app/profile/foosel.chaos.social.ap.brid.gy/post/3m4ebj35tcst2"
        },
        {
          "text": "Switched to Libreoffice Calc for an experiment and I feel so unproductive. The tool can do what I need to do, but the years of conditioning on Excel makes slower by a big factor.",
          "source": "Bluesky, 2025",
          "href": "https://bsky.app/profile/sokz.app/post/3lllm4nwwyc2u"
        }
      ]
    },
    {
      "name": "GenOffice Sheets",
      "love": "We haven’t found anyone describing what they like about its spreadsheets yet.",
      "miss": "**Files that open and look right.** Most reports come from a bug tracker and cover the whole GenOffice suite, not only spreadsheets.",
      "quotes": [
        {
          "text": "When I trying to open my old XLS file, I got: … Unable to read the workbook",
          "source": "GitHub",
          "href": "https://github.com/genspark-ai/genoffice/issues/2038"
        }
      ]
    },
    {
      "name": "Univer Sheets",
      "love": "The **power of the engine** underneath.",
      "miss": "**An easier setup and better documentation**, plus copy and paste that behaves.",
      "quotes": [
        {
          "text": "My experience with it has been that it’s very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          "source": "Hacker News, 2024",
          "href": "https://news.ycombinator.com/item?id=42099219"
        },
        {
          "text": "When copying text from Microsoft Excel and pasting it into Univer Sheet, extra whitespaces are unexpectedly inserted between words.",
          "source": "GitHub",
          "href": "https://github.com/dream-num/univer/issues/6531"
        }
      ]
    }
  ],
  "questions": [
    [
      "What’s the best free alternative to Excel?",
      "For most people it’s GridCraft. LibreOffice Calc does more, but GridCraft looks and works the most like Excel, so there’s less to relearn. If you often send designed workbooks back to people on Excel, try GenOffice Sheets too. Its command-line tool changed them less than GridCraft did, though they can look wrong while you work. Choose LibreOffice Calc if you also want a word processor and slides.",
      "Get GridCraft",
      "/apps/store/gridcraft/"
    ],
    [
      "Can I keep my Excel macros?",
      "Excel is the only one here that runs them all. LibreOffice Calc runs some. GenOffice Sheets and GridCraft can’t run them. Both kept them in the file when we saved with their command-line tools, but GridCraft’s web version leaves them out. We haven’t tested saving from either desktop app, so keep your original.",
      "What GridCraft keeps in Excel files",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/file-format-parity.md"
    ],
    [
      "Will it change my codes into dates, like Excel does?",
      "**Sometimes, but less often than Excel’s usual settings.** All four free apps leave a code like MAR1 alone. Excel turns it into a date unless you switch that off. A code like 1-2 still becomes a date in GridCraft, GenOffice Sheets and Univer Sheets, but not in LibreOffice Calc. Like Excel, all four drop the zeros from 00123 as you type. Start with an apostrophe to keep a code exactly as typed. GenOffice Sheets also leaves codes alone when you open a CSV file.",
      "How to change Excel’s automatic conversions",
      "https://support.microsoft.com/en-us/excel/set-automatic-data-conversions"
    ],
    [
      "Which apps protect my work if they crash?",
      "**Excel, LibreOffice Calc and GenOffice Sheets save recovery copies.** GridCraft has an AutoSave switch that starts off, so save the file once and turn it on. We haven’t tested what GridCraft recovers after a crash. Univer Sheets leaves saving to the app it’s built into.",
      "How recovery works in LibreOffice",
      "https://help.libreoffice.org/latest/en-US/text/shared/guide/doc_autosave.html"
    ],
    [
      "Can I send a file back to someone on Excel?",
      "Yes from GenOffice Sheets, GridCraft and LibreOffice Calc. Files saved with GenOffice’s command-line tool changed the least. GridCraft can alter charts and table colors, and LibreOffice Calc can trigger a repair message, so check the saved copy in Excel first. The open-source version of Univer Sheets can’t save Excel files.",
      "Compare Excel file results",
      "#compatibility"
    ],
    [
      "Will a password-protected workbook open?",
      "It opens in GridCraft, but GridCraft can’t save a password yet, so the copy is unprotected. LibreOffice Calc can set one when you save. GenOffice’s documentation says GenOffice Sheets keeps the same password when it saves.",
      "What GridCraft can’t do yet",
      "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/gaps.md"
    ],
    [
      "Which computers do they run on?",
      "GridCraft, LibreOffice Calc and GenOffice Sheets all have desktop apps for Windows, Mac and Linux. GridCraft also runs in a browser. Univer Sheets is made for the browser. Excel has desktop apps for Windows and Mac, and a web version for everything else. On a phone, Excel has a full app. LibreOffice’s own Android app is mainly a viewer, but Collabora Office, an app based on LibreOffice, can edit on iPhone and Android.",
      "Download LibreOffice",
      "https://www.libreoffice.org/download/download-libreoffice/"
    ],
    [
      "Why isn’t Google Sheets on this list?",
      "Google Sheets is free and good for working together, but it keeps your spreadsheets in Google’s cloud. This guide covers free apps you can run and change yourself. We compare Google Sheets in its own guide.",
      "Read the Google Sheets guide",
      "/apps/alternatives/google-sheets/"
    ]
  ],
  "takeaway": "**Yes, for the spreadsheets you keep yourself.** Start with GridCraft and keep Excel for the few workbooks that need macros, Power Query or live editing.",
  "method": "Features come from each project’s documentation and from using the apps. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more.\n\nFor compatibility, we changed one cell in each of 19 everyday workbooks, saved them from GridCraft, LibreOffice Calc and GenOffice Sheets, and opened the results in desktop Excel. GridCraft ran in its web version. LibreOffice Calc and GenOffice Sheets saved the files through their command-line tools. The chart shows the share Excel opened without a repair message. We don’t know whether the repairs lost anything. Excel has no bar because we haven’t tested its own saved copies yet. For macros, we changed a cell in public workbooks using the command-line tools for GridCraft and GenOffice Sheets, then checked that the macro code inside was identical. LibreOffice Calc saved one such workbook. It kept the macros but rewrote the part of the file that holds them. We didn’t run the macros afterwards. We tried one workbook with a password in GridCraft and LibreOffice Calc. The other GridCraft checks used its web version, which is the one in our Store.\n\nThe development score is the share of full months with a public release, over the last 12 months or since the first release if that’s more recent. LibreOffice Calc and Univer Sheets are counted through the projects they belong to. The charts show changes to the code and don’t affect the score.\n\nUser feedback comes from firsthand reports on Hacker News, Bluesky and Apple’s App Store. The grade is the share that are positive, with mixed reports counting as half. An app needs at least 40 reports from a source before that source counts toward a grade. Some of Excel’s reports are about its phone and tablet app. People use GitHub to report problems, so what they say there can appear under what users miss but never counts toward a grade.\n\nPerformance and overall grades will follow once every app has been measured."
};
