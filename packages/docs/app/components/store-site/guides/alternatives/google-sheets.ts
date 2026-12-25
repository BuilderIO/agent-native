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
  ],
  lead: "Google Sheets lets a team edit one spreadsheet from a single link. What happens to your formulas and the people you share with if you move to a file on your computer in **GridCraft**, or build **Univer Sheets** into your own app?",
  overview:
    "GridCraft suits spreadsheets only you use, kept as Excel files on your computer. Univer Sheets is for developers who want a spreadsheet inside their own app. Editing together from one link is what keeps a team on Google Sheets.",
  original: {
    intro:
      "The spreadsheet from Google that **a whole team can open from one link**.",
    slides: [],
    review: {
      intro:
        "Google Sheets opens in a browser tab and saves as you type, so **there’s nothing to install and no file to email around**. It’s at its best when several people share one sheet.",
      good: [
        "**One link keeps everyone on the same sheet.** Google lets you choose who can edit, comment or only view, and shows changes as people type.",
        "**You can undo last week’s mistake.** Version history keeps earlier copies of the sheet, and you can bring one back.",
        "**Google Sheets is free for personal use.**",
      ],
      bad: [
        "**Big sheets can get slow.** One person noticed delays when formulas pulled in data from dozens of other sheets.",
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
        "Get installs **GridCraft’s web version**. Its PivotTable totals matched Excel’s in the Mac app, and simple formulas recalculated correctly through its command-line tool.",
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
          "GridCraft is a free, open-source spreadsheet that runs on your computer. **Save downloads a copy**, so anyone still using the Google Sheets link will see the original.",
        good: [
          "**Your files stay with you.** They’re ordinary Excel files on your own computer, so you can copy them, back them up or open them in Excel.",
          "**Simple formulas can keep working.** In a workbook made to match a Google Sheets download, SUM and a FILTER with one condition recalculated correctly in GridCraft’s command-line tool.",
          "**You can sum up sales by region or month.** A PivotTable in GridCraft’s separate Mac app matched Excel’s totals.",
        ],
        bad: [
          "**A total can look right and still be wrong.** In our sample files, GridCraft’s command-line tool kept old results for QUERY, ARRAYFORMULA and SPLIT after a value changed. A FILTER with two conditions ignored the second and returned the wrong total without a warning.",
          "**You can’t edit together live.** Save downloads a copy, so anyone using the original Google Sheets link won’t see your changes. If two people change separate copies, someone has to combine their edits.",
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
          "Univer Sheets is **mostly for developers building their own product**. The Agent-Native version runs as an app of its own.",
        good: [
          "**You can shape it around your own product.** Write a plugin, change the source or add a mod, a small extension from Apps & Mods.",
          "**Everyday tools are free.** Univer lists formulas, sorting, filtering and comments in the free edition. The Quick pivot mod makes a one-time summary by group. Run it again when the numbers change.",
        ],
        bad: [
          "**Working together costs money.** Live editing and version history are both in the paid version, which starts at $99 a month.",
          "**Excel files cost extra.** Univer lists Excel import and export as paid features in a finished product. That includes spreadsheets you download from Google Sheets as Excel files.",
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
  },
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
      ],
      caption:
        "The formula results come from small workbooks we made to match a Google Sheets download and opened with GridCraft’s command-line tool; Get installs its web edition.",
    },
    body: "**The link stays behind.** Sharing, version history and Apps Script macros stay with the Google original, because the Excel download is only a copy.",
    evidence: {
      label: "Google on downloading a sheet",
      href: "https://support.google.com/docs/answer/9331167?hl=en",
    },
  },
};
