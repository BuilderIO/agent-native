import type { GuideData } from "./types";

const GRIDCRAFT = "https://github.com/storytold/gridcraft/blob/v0.20.0/docs/";
const UNIVER = "https://docs.univer.ai/guides/sheets/features/";
const PRICES = "https://univer.ai/pricing/";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheets: GuideData = {
  slug: "google-sheets",
  grid: {
    apps: ["Google Sheets", "GridCraft", "Univer Sheets"],
    rows: [
      {
        id: "live-coauthoring",
        name: "Several people editing at once",
        values: ["verified", "missing", "missing"],
        note: "Google Sheets shows edits as people type. Univer Sheets has this only in its paid version.",
        sources: [
          "https://support.google.com/drive/answer/2494822?hl=en",
          `${GRIDCRAFT}gaps.md`,
          PRICES,
        ],
      },
      {
        id: "version-history",
        name: "Version history",
        values: ["verified", "missing", "missing"],
        note: "Google Sheets lets you open and restore earlier versions. Univer Sheets has this only in its paid version. In GridCraft, save copies as you go.",
        sources: [
          "https://support.google.com/docs/answer/190843?hl=en",
          "https://github.com/storytold/gridcraft/issues/243",
          `${UNIVER}edit-history`,
        ],
      },
      {
        id: "data-from-another-spreadsheet",
        name: "Live data from another spreadsheet",
        values: ["verified", "missing", "partial"],
        note: "Google Sheets does this with IMPORTRANGE, which updates while the sheet is open. GridCraft can’t, and a file from Google keeps the last value it had. In Univer Sheets, developers can load two spreadsheets together and link them with a formula.",
        sources: [
          "https://support.google.com/docs/answer/3093340?hl=en",
          `${GRIDCRAFT}file-format-parity.md`,
          `${UNIVER}core/formula`,
        ],
      },
      {
        id: "macros-and-scripts",
        name: "Macros and scripts",
        values: ["verified", "partial", "partial"],
        note: "Google Sheets can record a macro or run a script you write. GridCraft can record and replay its own macros, according to its documentation, but it can’t run Google’s. Univer Sheets has no recorder or script editor, but developers can control it with code.",
        sources: [
          "https://support.google.com/docs/answer/7665004?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://docs.univer.ai/guides/sheets/getting-started/facade",
        ],
      },
      {
        id: "phone-app",
        name: "An app for your phone",
        values: ["verified", "missing", "missing"],
        note: "Google Sheets has apps for iPhone, iPad and Android, though people often complain about editing on a small screen. Neither of the others has a phone app.",
        sources: [
          "https://support.google.com/docs/answer/6000292?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://docs.univer.ai/guides/sheets",
        ],
      },
      {
        id: "excel-files",
        name: "Opens and saves Excel files",
        values: ["verified", "verified", "missing"],
        note: "Google Sheets can edit an Excel file in Drive and save it in the same format. The open-source version of Univer Sheets can’t open one.",
        sources: [
          "https://support.google.com/docs/answer/9331167?hl=en",
          `${GRIDCRAFT}file-format-parity.md`,
          PRICES,
        ],
      },
      {
        id: "charts",
        name: "Charts that follow your data",
        values: ["verified", "partial", "missing"],
        note: "Ordinary charts work in GridCraft. A Pareto chart changed type when we saved an Excel workbook in GridCraft’s web version. Charts are a paid add-on for Univer Sheets.",
        sources: [
          "https://support.google.com/docs/answer/63824?hl=en",
          `${GRIDCRAFT}chart-parity.md`,
          PRICES,
        ],
      },
      {
        id: "pivots",
        name: "PivotTables",
        values: ["verified", "partial", "mod"],
        note: "A PivotTable sums up a long list by group. A simple one we made in GridCraft’s Mac app gave the right totals, but people report that some lose fields when it saves. Univer Sheets can make a one-time summary with the Quick pivot mod.",
        sources: [
          "https://support.google.com/docs/answer/1272900?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
        ],
      },
      {
        id: "cell-formulas",
        name: "Cell formulas",
        values: ["verified", "verified", "verified"],
        note: "All three handle everyday formulas like SUM, IF and COUNTIF. Functions such as QUERY and GOOGLETRANSLATE belong to Google Sheets. GridCraft has FILTER and SORT, but in its command-line tool, some written for Google Sheets gave a wrong answer or an error.",
        sources: [
          "https://support.google.com/docs/table/25273?hl=en",
          `${GRIDCRAFT}function-parity.md`,
          `${UNIVER}core/formula`,
        ],
      },
      {
        id: "sorting-and-filtering",
        name: "Sorting and filtering",
        values: ["verified", "verified", "verified"],
        note: "Google Sheets also has filter views, so you can narrow a list without changing what your teammates see. In GridCraft, clear the filter before you delete rows. People report that it deletes the hidden ones too.",
        sources: [
          "https://support.google.com/docs/answer/3540681?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          `${UNIVER}filter`,
        ],
      },
      {
        id: "cell-comments",
        name: "Comments on a cell",
        values: ["verified", "verified", "verified"],
        note: "All three let you leave a comment and reply to it. In Google Sheets, your teammates see it right away. In GridCraft it stays in the file until you send it to someone.",
        sources: [
          "https://support.google.com/docs/answer/65129?hl=en",
          `${GRIDCRAFT}target-app-parity.md`,
          `${UNIVER}comments`,
        ],
      },
    ],
  },
  gridIntro:
    "The everyday tools are in all three. What sets Google Sheets apart is mostly working with other people.",
  feedback: [
    {
      name: "Google Sheets",
      love: "**Sharing a sheet with other people**, and not having to install or save anything. Many also use it to run small things in their lives, such as budgets and trip plans.",
      miss: "People report **slowdowns in large sheets**, crashes, limits on automation and mistakes by Gemini.",
      quotes: [
        {
          text: "… google sheets is so much easier if you have more than one person interacting with the data. It just works, easily, every time.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45437467",
        },
      ],
    },
    {
      name: "GridCraft",
      love: "That it **covers everyday spreadsheets**. Some also call it fast.",
      miss: "**Excel features that aren’t there yet** and fonts that don’t show up in the list. Some say large files lag or freeze the window. A few people lost work.",
      quotes: [
        {
          text: "I used gridcraft and it worked incredibly well for my needs.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50662657",
        },
      ],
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
  questions: [
    [
      "What’s the best free alternative to Google Sheets?",
      "**GridCraft, if you work alone.** For a team, Google Sheets is already free and hard to replace. Developers building their own tool should look at Univer Sheets.",
      "Get GridCraft",
      "/apps/store/gridcraft/",
    ],
    [
      "What gets left behind when I move a sheet?",
      "**Sharing, version history and anything live.** The Excel file you download is a copy, so the people you shared the sheet with, its earlier versions and its Apps Script stay with the original. In GridCraft, formulas that only Google has keep their last result, and some FILTER and SORT formulas failed in GridCraft’s command-line tool. Don’t delete the original until you’ve checked the copy.",
      "How Google Sheets downloads a file",
      "https://support.google.com/docs/answer/9331167?hl=en",
    ],
    [
      "Will a slow Google Sheet run faster in GridCraft?",
      "We haven’t tested that, so don’t switch for speed alone. Some people say GridCraft lags or freezes with large files too. You can try it with your own: download it as an Excel file and open it in GridCraft. Check the totals as well as the speed.",
      "Get GridCraft",
      "/apps/store/gridcraft/",
    ],
    [
      "Can a team edit together in GridCraft?",
      "**No.** One person works on a file at a time, so keep shared spreadsheets in Google Sheets.",
      "What GridCraft can’t do yet",
      `${GRIDCRAFT}gaps.md`,
    ],
    [
      "Is Excel a better choice than either?",
      "It can be, if you need live editing outside Google. Excel on the web is free and lets several people edit at once, but those shared files live in Microsoft’s cloud instead. The desktop app costs money.",
      "Compare Excel alternatives",
      "/apps/alternatives/excel/",
    ],
    [
      "Which computers do they run on?",
      "Google Sheets runs in any modern browser and has apps for iPhone and Android. GridCraft has desktop apps for Windows, Mac and Linux. Our Store installs its web version. Univer Sheets is made for the browser, and the version in our Store is a Mac app.",
      "Get Univer Sheets",
      "/apps/store/univer/",
    ],
  ],
  takeaway:
    "**Yes, for spreadsheets that are only yours.** Start with GridCraft, rewrite any formula that only Google has, and check your totals against the original. Stay with Google Sheets when other people edit the file, because neither free app gives a team the same shared link, permissions and history.",
  method:
    "Features come from each project’s documentation and from using the apps. We opened Google’s sample class list in GridCraft’s web version and made a PivotTable in its Mac app. We checked charts in the web version with Excel workbooks and formulas with GridCraft’s command-line tool. Other features come from documentation. The open-source version of Univer Sheets can’t open Excel files, so we put the data in with code for the pictures. The score is the share of the list an app covers, with partial support, or support through a mod, counting as half. A is 90 or more, B is 75 or more, C is 50 or more.\n\nFor the formula check, we made a small workbook with formulas stored the way Google Sheets stores them in an Excel download. We used GridCraft’s command-line tool to open the workbook, change one number and save it. SUM and a FILTER with one condition gave the new answer. QUERY and ARRAYFORMULA should have changed too, but kept their old one. In a second file, SPLIT kept its old answer, a FILTER with two conditions gave a wrong total, and SORT from high to low showed an error. GridCraft gave no warning about the frozen formulas or the wrong total. We didn’t test a live IMPORTRANGE. GridCraft’s documentation says formulas like that keep their saved value. A report about the missing warning was closed on December 17, 2026, after version 0.20.0 came out, so a later version may tell you.\n\nWe count the share of full months with a dated app release, up to the last 12 months. We need at least six full months and a complete record. Univer Sheets is counted through the project it belongs to. The charts show changes to the code and don’t affect the score.\n\nWe count Hacker News comments for Google Sheets and GridCraft. We also count Linux app store reviews for GridCraft. The grade is the share that are positive, with mixed reports counting as half. We don’t count reviews of the Google Sheets iPhone and iPad app. People use GitHub to report problems, so what they say there can appear among the quotes but never counts toward a grade.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Sheets.\n\nGoogle Sheets is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
