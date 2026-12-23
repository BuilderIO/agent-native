import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// launch, speed and performance are left out until the timings exist.
export const univer: AppGuide = {
  id: "univer",
  name: "Univer Sheets",
  path: "/apps/reviews/univer/",
  title: "Univer Sheets review: a free spreadsheet for your own app",
  description:
    "Univer Sheets is a free, open-source spreadsheet that developers can put inside their own apps. See what it does well, what costs extra and who should stay with Excel.",
  edition:
    "Reviewed December 2026 · Univer Sheets 1.6.3 in a browser · Compared with Microsoft Excel",
  intro:
    "Univer Sheets looks like a small Excel, but it’s made for a different job. Here’s how it does with formulas, filters and a real web page, and **which everyday Excel tools you’d have to pay for**.",
  choice: "A free, open-source spreadsheet for developers",
  reason:
    "Univer Sheets puts a working spreadsheet inside your own web app, free for commercial use. As a replacement for Excel on your desk, it leaves out too much.",
  verdict: {
    intro:
      "Univer Sheets is **a good find if you’re building an app that needs a spreadsheet in it**. If you just want to open and edit workbooks, choose something else.",
    good: [
      "**It works inside your own page.** We put it in a sample quote form. When a script changed a quantity in the sheet, the total and deposit beside it changed too.",
      "**It got our sums right.** A script typed nine formulas, including newer ones such as XLOOKUP and FILTER, and every answer was correct.",
      "**Deleting filtered rows left the hidden ones alone.** A script ran this on a short sales list, and every hidden row was still there afterward.",
      "**The core is free, even in a product you sell.** That covers formulas, sorting, filtering, comments and color rules.",
    ],
    bad: [
      "**It can’t open or save Excel files for free.** That’s part of the commercial version, from $99 a month.",
      "**Charts and PivotTables cost extra too.** So do printing, version history and several people editing at once.",
      "**You need to write code to get the most from it.** One developer who uses it calls it very powerful but hard to set up, with too little documentation.",
      "**Saving is your job.** Univer Sheets doesn’t store anything until a developer adds that. The version in our Store does save your sheet, but only on that computer.",
    ],
  },
  window: {
    src: "/store-preview/guides/univer/univer-sales.webp",
    width: 1600,
    height: 1000,
    alt: "A sales list in Univer Sheets with orange data bars, and three formulas beside it",
  },
  slides: [
    {
      src: "/store-preview/guides/google-sheets/class-data-univer.webp",
      alt: "Google’s sample class list in Univer Sheets",
      caption: "Google’s sample class list in **Univer Sheets**.",
      credit: {
        text: "Google’s sample sheet",
        href: "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit",
      },
      width: 1600,
      height: 1000,
    },
  ],
  headline: "Will Univer Sheets feel familiar after Excel?",
  body: "The basics will. **There’s a formula bar above the cells and sheet tabs along the bottom**, and typing = starts a formula. The toolbar is one short strip with five tabs: Start, Insert, Formulas, Data and View. You’ll find sorting, filtering and color rules under Data.",
  result:
    "For a list or a budget you type in yourself, most of what you know carries over. A script added the orange data bars in the sales list at the top of this review from a menu under Data, much like Excel’s Conditional Formatting.",
  snag: "Once you go past the basics, the gaps show. There’s no chart button, and nowhere to open a workbook. Those tools exist, but only in the commercial version.",
  comparison: "Features",
  tradeoff:
    "The free version of Univer Sheets covers **formulas, sorting, filtering, comments and color rules**. Excel files, charts and live editing are in the commercial version. That’s a fair split if you’re building a product. It’s a poor one if you only want a spreadsheet, because LibreOffice Calc, GenOffice Sheets and GridCraft open Excel files for free.",
  stories: [
    {
      kind: "story",
      id: "in-your-own-page",
      heading: "Can you put Univer Sheets inside your own web page?",
      blocks: [
        {
          text: [
            "Yes, and this is the reason to choose it. We made a quote page for an imaginary furniture shop and put Univer Sheets in the middle, with its toolbar hidden. Then a script clicked into the sheet and changed the chairs from 6 to 8, as someone filling in the quote might. **The quote total went from $3,140 to $3,510, and the deposit beside it followed.** Your customer gets a real spreadsheet, and never has to leave your page.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets",
              detail: "6 chairs",
              src: "/store-preview/guides/univer/quote-before.webp",
              alt: "A quote page with a small spreadsheet of furniture, and a total of $3,140 beside it",
              width: 1920,
              height: 880,
            },
            {
              label: "Univer Sheets",
              detail: "8 chairs",
              src: "/store-preview/guides/univer/quote-after.webp",
              alt: "The same quote page with 8 chairs, and a total of $3,510 beside it",
              width: 1920,
              height: 880,
            },
          ],
        },
        {
          text: [
            "You’ll need a developer for this. It also makes a page heavier: the code for ours was about 2.7 MB to download, so load it only where people need it. **Plan for saving from the start.** When the script reloaded the page, the change was gone, because we hadn’t written the part that stores it.",
          ],
        },
      ],
      credit: [
        "The shop and its prices are made up. Source: ",
        {
          text: "how to add Univer Sheets to a page",
          href: "https://docs.univer.ai/guides/sheets",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "formulas",
      heading: "Do your formulas work in Univer Sheets?",
      blocks: [
        {
          text: [
            "The common ones should. We had a script type SUM, SUMIF, AVERAGE and IF beside a short sales list, then newer ones: XLOOKUP, FILTER, SORT, UNIQUE and LET. **Every answer was right.** Univer’s documentation lists hundreds more. We didn’t test specialized ones, so try any formula your work depends on first.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "Univer’s formula documentation",
          href: "https://docs.univer.ai/guides/sheets/features/core/formula",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "filters",
      heading: "Is it safe to sort and filter in Univer Sheets?",
      blocks: [
        {
          text: [
            "It was in our tests, where a script clicked through the menus. Sorting by total kept each row together. On a fresh copy, it filtered the list to the West region and deleted the three rows left on screen. **All 21 hidden rows were still there.** That matters, because GridCraft 0.20.0 deletes the hidden rows as well, according to its makers.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets",
              src: "/store-preview/guides/univer/filter-west.webp",
              alt: "A sales list in Univer Sheets filtered to three rows from the West region",
              width: 1500,
              height: 560,
            },
          ],
        },
      ],
      credit: [
        "The sales list is made up. Source: ",
        {
          text: "the filter problem in GridCraft",
          href: "https://github.com/storytold/gridcraft/issues/4903",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "what-costs-extra",
      heading: "What does Univer Sheets charge for?",
      blocks: [
        {
          text: [
            "Most of what makes Excel useful in an office. **Excel files, charts, PivotTables, printing, version history and live editing are all in the commercial version.** It starts at $99 a month, or $1,000 a year. The price depends on how many people edit together and how many files you export, not on how many people use your app. Developers can try those tools for free while they build, with watermarks and up to three live connections. For a simple summary without paying, our Store has a free mod called Quick pivot. It makes a one-time copy, so run it again when your numbers change.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        { text: "Univer’s prices", href: "https://univer.ai/pricing/" },
        " and ",
        {
          text: "how Quick pivot works",
          href: "https://github.com/BuilderIO/agent-native/tree/main/mods/univer/univer-quick-pivot",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Can Univer Sheets open an Excel workbook?",
    body: "Not in the free version. **It can’t open an XLSX file or save one**, so you can’t edit someone’s workbook and send it back. That’s why it scores 0 of 20: we never got as far as testing the workbooks we used for the other apps. The commercial version can open Excel files, but we haven’t tried it. We used code to put the data into Univer Sheets for the pictures on this page. To move a small sheet over for free, you’d copy the cells and check the result. To open a whole workbook of your own, LibreOffice Calc, GenOffice Sheets and GridCraft are free. Keep Excel for designed workbooks and files you send back and forth.",
    evidence: {
      label: "See what’s in each version",
      href: "https://univer.ai/pricing/",
    },
  },
  takeaway:
    "**Choose Univer Sheets if you’re building an app and people need to work with rows and numbers in it.** A quote form, a price list or an order sheet are good fits. Budget for the commercial version if they’ll expect charts or Excel files.\n\n**Stay with Excel if you just need a spreadsheet.** With the free version, you couldn’t open the workbook a colleague emails you. If you want to stop paying for Excel, start with our guide to Excel alternatives instead.",
  feedback:
    "Univer Sheets doesn’t have a user feedback grade. We leave bug reports out of that grade for every app, because people file them only when something is wrong.",
  method: [
    [
      "We used Univer Sheets 1.6.3 in December 2026, the release our Store uses, in a copy we built from its free packages. A script ran it in a browser, clicking and typing as a person would. On a made-up sales list of 24 rows, it typed formulas, sorted, filtered, deleted filtered rows, added data bars and started a comment. It also opened every menu to look for charts and for a way to open or save a file. We built a small quote page around the spreadsheet too. We didn’t test the commercial version, large sheets, phones or the Quick pivot mod. What we say about the commercial version, prices, macros and repeat data cleanup comes from Univer’s website and documentation. The Quick pivot details come from the mod’s own notes, the phone problem from a public bug report, and how the Store version saves from its Store listing.",
    ],
  ],
  original: "excel",
  studies: {},
  notes: {
    "excel-macros":
      "Univer Sheets can’t run Excel macros. Developers can automate it with their own code.",
    "importing-and-cleaning-data-on-repeat":
      "Excel does this with Power Query. We found nothing like it in Univer’s documentation.",
    "several-people-editing-at-once":
      "Univer Sheets has this only in its commercial version.",
    pivottables:
      "PivotTables are in the commercial version. A free mod, Quick pivot, makes a one-time summary by group.",
    "charts-that-follow-your-data":
      "Univer Sheets has charts only in its commercial version.",
    "opens-and-saves-excel-files":
      "Univer Sheets needs its commercial version for this.",
    "sorting-and-filtering":
      "Both do this. In Univer Sheets, rows hidden by a filter were still there after a script deleted the visible ones.",
    "cell-formulas":
      "SUM, IF, XLOOKUP and FILTER all gave the right answers when a script typed them into Univer Sheets.",
  },
  questions: [
    [
      "Is Univer Sheets really free?",
      "**The core is, even in a product you sell.** It’s open source under the Apache 2.0 license. Excel files, charts, PivotTables, printing and live editing need the commercial version, from $99 a month.",
      "Univer’s prices",
      "https://univer.ai/pricing/",
    ],
    [
      "Can I use Univer Sheets without writing code?",
      "**Yes, for something simple.** The version in our Store opens as a plain spreadsheet and saves on your computer. It has no Excel files and no charts, so treat it as a private notepad for numbers.",
      "Get Univer Sheets",
      "/apps/store/univer/",
    ],
    [
      "Can several people edit the same Univer sheet?",
      "**Only in the commercial version.** It needs Univer’s server, which you run yourself. If you want free live editing, Google Sheets is a simpler choice.",
      "Univer’s prices",
      "https://univer.ai/pricing/",
    ],
    [
      "Does Univer Sheets work on a phone?",
      "**We haven’t tried it, so test it before you count on it.** Univer has a version of its controls for phones. An open bug report about version 1.0.4 says its cell menu left out Copy, Cut and Paste.",
      "The report about phones",
      "https://github.com/dream-num/univer/issues/8623",
    ],
    [
      "Can I add features to Univer Sheets?",
      "**Yes.** You can change the source code, write your own plugin, or start with a free mod from our Store, such as one that compares two sheets.",
      "See mods for Univer Sheets",
      "/apps/store/univer/",
    ],
  ],
  reports: [
    {
      name: "Univer Sheets",
      love: "One developer who builds with it calls it **very powerful**.",
      miss: "The same developer found it hard to set up and wanted **better documentation**.",
      quotes: [
        {
          text: "My experience with it has been that it’s very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42099219",
        },
      ],
    },
  ],
};
