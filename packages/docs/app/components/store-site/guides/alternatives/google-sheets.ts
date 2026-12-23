import type { AlternativesGuide } from "../types";

const sample = {
  text: "Google’s sample sheet",
  href: "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit",
};

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheetsAlternatives: AlternativesGuide = {
  slug: "google-sheets",
  lead: "Google Sheets lets a team edit one spreadsheet from a single link. What happens to your formulas and the people you share with if you move to a file on your computer in **GridCraft**, or build **Univer Sheets** into your own app?",
  overview:
    "**Neither replaces Google Sheets for a team that edits together.** GridCraft suits the spreadsheets only you use. Univer Sheets is for developers who want a spreadsheet inside their own app.",
  original: {
    intro:
      "The spreadsheet from Google that **a whole team can open from one link**.",
    slides: [
      {
        src: "/store-preview/guides/google-sheets/class-data-google-sheets.webp",
        alt: "Google’s sample class list open in Google Sheets",
        caption:
          "A sample sheet that Google shares with everyone. **It’s view-only, so Google Sheets hides most of its toolbar here.** You get the full set of tools in a sheet of your own.",
        credit: sample,
      },
    ],
    review: {
      intro:
        "Google Sheets opens in a browser tab and saves as you type, so **there’s nothing to install and no file to email around**. It’s at its best when several people share one sheet.",
      good: [
        "**One link keeps everyone on the same sheet.** Google lets you choose who can edit, comment or only view, and shows changes as people type.",
        "**You can undo last week’s mistake.** Version history keeps earlier copies of the sheet, and you can bring one back.",
        "**It’s free on almost any device.** All you need is a Google account. Your sheets share its 15 GB of free storage with Gmail and Google Photos.",
      ],
      bad: [
        "**Big sheets can get slow.** Some people notice delays when formulas pull in data from other files.",
        "**Working offline takes some setup.** You need Chrome or Microsoft Edge and an extension from Google, and it won’t work in a private window.",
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
        "Get installs **GridCraft’s web version**, but we checked the PivotTable in its Mac app and formulas with its command-line tool.",
      slides: [
        {
          src: "/store-preview/guides/google-sheets/class-data-gridcraft.webp",
          alt: "The same class list open in GridCraft",
          caption:
            "The same class list, downloaded from Google Sheets as an Excel file and opened in GridCraft. **The rows, columns and frozen heading came across.** The headings are set to bold, but GridCraft’s web version shows them in regular weight.",
          credit: sample,
        },
      ],
      review: {
        intro:
          "GridCraft is a free, open-source spreadsheet that runs on your computer. The ribbon sits above the formula bar, as it does in Excel. **Save downloads a copy.** Anyone still using the Google Sheets link will see the original.",
        good: [
          "**Your files stay with you.** They’re ordinary Excel files on your own computer, so you can copy them, back them up or open them in Excel.",
          "**Simple formulas can keep working.** In a workbook we made to match a Google Sheets download, GridCraft’s command-line tool recalculated SUM and a FILTER with one condition correctly.",
          "**You can sum up sales by region or month.** A PivotTable in GridCraft’s separate Mac app matched Excel’s totals. Check the saved copy, because people report that some PivotTables lose fields.",
        ],
        bad: [
          "**A total can look right and still be wrong.** In our sample files, GridCraft’s command-line tool kept old results for QUERY, ARRAYFORMULA and SPLIT after a value changed. A FILTER with two conditions ignored the second and returned the wrong total without a warning.",
          "**You can’t edit together live.** If two people change separate copies, someone has to combine their edits.",
          "**You lose Google’s version history.** Save a copy before making big changes so you have a way back.",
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
            a: "GridCraft’s command-line tool kept the old QUERY result in our sample workbook. GridCraft’s documentation says to expect the same for IMPORTRANGE. Rewrite any formulas that need to update. **Check FILTER and SORT too.** In the same tool, filtering on two conditions gave the wrong total and sorting from high to low gave an error.",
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
            a: "In Google Sheets, choose File, then Download, then Microsoft Excel, and open that file in GridCraft. In GridCraft’s web version, Google’s sample class list kept its rows, columns and frozen heading. One Windows user reported missing formulas, so check the totals and keep the original.",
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
          src: "/store-preview/guides/google-sheets/class-data-univer.webp",
          alt: "The same class list recreated in Univer Sheets from Google’s sample data",
          caption:
            "A script copied the values into **Univer Sheets** to show the same class list. The free version can’t open the Excel file that Google Sheets downloads.",
          credit: sample,
        },
      ],
      review: {
        intro:
          "Univer Sheets is **mostly for developers building their own product**. The version in our Store runs as an app of its own: a clean spreadsheet with a short menu and one row of tools.",
        good: [
          "**You can shape it around your own product.** Write a plugin, change the source or add a mod, a small extension from our Store.",
          "**Everyday tools are free.** The version in our Store comes with formulas, sorting, filtering and comments, and the free Quick pivot mod makes a one-time summary by group. Run it again when the numbers change.",
        ],
        bad: [
          "**Working together costs money.** Live editing and version history are both in the paid version, which starts at $99 a month.",
          "**You can’t open a Google Sheet downloaded as an Excel workbook for free.** Excel import and export require a paid Univer license in a finished product. Charts cost extra too.",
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
            a: "Yes. The version in our Store opens as an ordinary app and saves each edit on your Mac. It suits sheets you start from scratch.",
            sources: [["Univer Sheets in our Store", "/apps/store/univer/"]],
          },
          {
            q: "Can you try Univer’s live editing before paying?",
            a: "Yes. While you’re building, you can try up to three live editing connections and export ten files a month without a watermark. Once your product is live, using it needs a license.",
            sources: [["Univer’s prices", "https://univer.ai/pricing/"]],
          },
        ],
      },
    },
  },
};
