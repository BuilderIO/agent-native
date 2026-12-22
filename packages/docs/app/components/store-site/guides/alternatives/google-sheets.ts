import type { AlternativesGuide } from "../types";

const sample = {
  text: "Google’s sample sheet",
  href: "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit",
};

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleSheetsAlternatives: AlternativesGuide = {
  slug: "google-sheets",
  lead: "Google Sheets is already free, so the reason to leave is rarely the price. More often you want your files on your own computer, or a spreadsheet you can change. We compared it with **GridCraft** and **Univer Sheets** to see what you’d gain, and what your team would lose.",
  overview:
    "**Neither replaces Google Sheets for a team that edits together.** GridCraft suits the spreadsheets only you use. Univer Sheets is for developers who want a spreadsheet inside their own app.",
  heroNote:
    "Univer Sheets can’t open the file, so we put the data in with code.",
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
        "**Working together is easy.** Everyone’s edits appear as they type, and you choose who can edit, comment or only view.",
        "**You can undo last week’s mistake.** Version history keeps earlier copies of the sheet, and you can bring one back.",
        "**It’s free on almost any device.** All you need is a Google account. Your sheets share its 15 GB of free storage with Gmail and Google Photos.",
      ],
      bad: [
        "**Big sheets can get slow.** It’s one of the most common complaints. Some people blame formulas that pull in data from other files.",
        "**Working offline takes some setup.** You need Chrome or Microsoft Edge and an extension from Google, and it won’t work in a private window.",
        "**The AI costs extra, and people are split on it.** Gemini, Google’s AI, usually needs a paid plan. Some say it writes good formulas, and others say it gets things wrong.",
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
          a: "Often it’s the size, or formulas such as IMPORTRANGE that pull in data from other files. Those are what people blame most. Try moving old rows to another file, and pasting finished results as plain values so they stop recalculating. Google’s limit is 20 million cells or 100 MB, and people describe slow sheets well below that.",
          sources: [
            [
              "Google’s file size limits",
              "https://support.google.com/drive/answer/37603?hl=en",
            ],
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
          a: "Not for ads, according to Google. It also says it doesn’t use your private content to train Gemini or its other main AI models. It does process your files to run the service, such as checking for viruses and letting you search them.",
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
        "A free, open-source spreadsheet that **keeps your files on your own computer** and looks a lot like Excel.",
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
          "GridCraft feels like Excel, with tabs and a ribbon across the top, so expect to hunt for a few things at first. **Each spreadsheet is a file you keep**, not a page you visit. It first came out in October 2026, so back up anything that matters.",
        good: [
          "**Your files stay with you.** They’re ordinary Excel files on your own computer, so you can copy them, back them up or open them in Excel.",
          "**Simple formulas carry on working.** In GridCraft’s command-line tool, SUM and a FILTER with one condition updated as they should. We haven’t repeated that in the full app.",
          "**There’s plenty in it.** A simple PivotTable we made in its Mac app gave the right totals, though people report that some lose fields when saved. Its documentation also lists charts and Flash Fill, which spots a pattern and fills in the rest. You can also add a mod, a small add-on that changes the app, or have an AI agent build what’s missing.",
        ],
        bad: [
          "**Some Google formulas freeze or give a wrong answer, with no warning.** We built test files the way Google Sheets exports them, then changed a number in each with GridCraft’s command-line tool. QUERY, ARRAYFORMULA and SPLIT kept their old results. A FILTER with two conditions ignored the second and gave the wrong total.",
          "**Nobody can work in it with you.** There’s no live editing, so you’re back to sending copies around.",
          "**You have to save it yourself, and there’s no version history.** The AutoSave switch starts off, so turn it on. It does nothing until you’ve saved the sheet as an Excel file. To go back to last week, you need a copy you kept.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I used gridcraft and it worked incredibly well for my needs.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50662657",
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
        ],
        questions: [
          {
            q: "What happens to QUERY and IMPORTRANGE formulas in GridCraft?",
            a: "They show the last result Google saved and never change again. The same goes for any formula that uses a function only Google has. Before you rely on the file, rewrite those formulas, or paste their results as plain values so nobody mistakes them for live ones. Check FILTER and SORT too. GridCraft has both, but a FILTER with two conditions gave a wrong total, and a SORT formula written to go from high to low showed an error. We tested QUERY, FILTER and SORT with GridCraft’s command-line tool, which works without opening the app. For IMPORTRANGE, we’re going by GridCraft’s documentation.",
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
            a: "In Google Sheets, choose File, then Download, then Microsoft Excel, and open that file in GridCraft. Google’s sample class list came across this way with its rows, columns and frozen heading in place. One person on Windows saw an error about a Google feature and said some formulas didn’t load, so compare the totals before you delete anything.",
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
          alt: "The same class list rebuilt in Univer Sheets",
          caption:
            "The same class list in Univer Sheets. **The open-source version can’t open Excel files, so we put the data in with code.**",
          credit: sample,
        },
      ],
      review: {
        intro:
          "Univer Sheets is **mostly for developers building their own product**. The version in our Store runs as an app of its own: a clean spreadsheet with a short menu and one row of tools.",
        good: [
          "**You can shape it around your own product.** Write a plugin, add a mod or change the source.",
          "**Everyday tools are free.** The version in our Store comes with formulas, sorting, filtering and comments, and a free mod adds a simple PivotTable-style summary.",
        ],
        bad: [
          "**Working together costs money.** Live editing and version history are both in the paid version, which starts at $99 a month.",
          "**You can’t open your downloaded Google Sheets in it.** The open-source version doesn’t read Excel files, and it has no charts. Both need the paid version.",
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
            a: "Yes. While you’re building, it’s free for up to three live editing connections, with watermarks. Once your product is live, using it needs a license.",
            sources: [["Univer’s prices", "https://univer.ai/pricing/"]],
          },
        ],
      },
    },
  },
};
