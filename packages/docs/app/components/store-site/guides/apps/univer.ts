import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// launch, speed and performance are left out until the timings exist.
export const univer: AppGuide = {
  id: "univer",
  name: "Univer Sheets",
  path: "/apps/reviews/univer/",
  title: "Univer Sheets review: a free spreadsheet for your own app",
  description:
    "Univer Sheets embeds a free spreadsheet in your own web app, with formulas, sorting, filtering, comments and color rules. Excel files, charts and live editing are paid features, from $99 a month.",
  edition:
    "Reviewed December 2026 · Univer Sheets 1.6.3 · Compared with Microsoft Excel",
  intro:
    "Univer Sheets lets you build a spreadsheet into your app. For a quote form, **the difference between free and paid** may come down to what customers want to download.",
  choice: "A free, open-source spreadsheet for developers",
  reason:
    "Univer Sheets puts a working spreadsheet inside your own web app, free for commercial use. Excel files, charts, PivotTables and live editing are commercial features.",
  verdict: {
    intro:
      "Univer Sheets lets you build a spreadsheet into your app. For a quote form, **the difference between free and paid** may come down to what customers want to download.",
    good: [
      "**It works inside your own page.** Developers can embed a spreadsheet in a web page and choose where to save the data.",
      "**The core is free, even in a product you sell.** That covers formulas, sorting, filtering, comments and color rules.",
    ],
    bad: [
      "**Univer lists Excel import and export as paid features** in a finished product. Its commercial plans start at $99 a month.",
      "**Charts and PivotTables cost extra too.** Univer also lists printing, version history and live editing as paid features.",
      "**You need to write code to get the most from it.** One developer who uses it calls it very powerful but hard to use, with too little documentation.",
      "**Saving is your job.** Univer Sheets doesn’t store anything until a developer adds that. The Agent-Native version does save your sheet, but only on that computer.",
    ],
  },
  opensWithClip: true,
  slides: [],
  headline: "Will Univer Sheets feel familiar after Excel?",
  body: "**Excel users will recognize the formula bar, filters and cell formatting.** You can also sort a list, add comments and use color rules to highlight cells.",
  result:
    "If you need a summary by group, the free Quick pivot mod makes a copy of the totals. Run it again when the figures change.",
  snag: "Charts, live editing and Excel files are part of Univer’s paid version.",
  comparison: "Features",
  tradeoff:
    "The free version of Univer Sheets covers **formulas, sorting, filtering, comments and color rules**. Excel files, charts and live editing are in the commercial version.\n\nDevelopers can write plugins for Univer, but it can’t run Excel macros. If you just need to open Excel files for free, try LibreOffice Calc, GenOffice Sheets or GridCraft.",
  stories: [
    {
      kind: "story",
      id: "in-your-own-page",
      heading: "Can I build a quoting tool?",
      blocks: [
        {
          text: [
            "**Univer can put an editable price list beside a quote on your website.** In our furniture example the items total $3,140, with a 30% deposit of $942.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets on our test page",
              src: "/store-preview/guides/univer/quote-before.webp",
              alt: "A furniture quote with line items in Univer Sheets and a $3,140 total, a $942 deposit and a Send quote button beside the sheet",
              width: 1920,
              height: 880,
            },
          ],
        },
        {
          text: [
            "A developer still needs to add storage. The Send quote button belongs to our example page, and we didn’t try sending anything.",
          ],
        },
        {
          text: [
            "For a personal budget, GridCraft takes less setup and opens Excel files for free.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "how to add Univer Sheets to a page",
          href: "https://docs.univer.ai/guides/sheets",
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
            "**Univer charges for Excel files, charts, PivotTables, printing, version history and live editing.** Plans start at $99 a month or $1,000 a year.",
          ],
        },
        {
          text: [
            "Pricing depends on simultaneous editors and file exports, not the size of your audience. During development, you can try the tools with up to three live connections and ten watermark-free exports a month.",
          ],
        },
        {
          text: [
            "For a simple summary, the free Quick pivot mod makes a one-time copy of the totals. Run it again when the numbers change.",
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
    {
      kind: "story",
      id: "formulas",
      heading: "Which formulas can I use?",
      blocks: [
        {
          text: [
            "**The free tools cover totals and price lookups.** In our bird count, the Annual column adds the four seasons so you can compare places.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets on our test page",
              src: "/store-preview/workflows/office-univer.webp",
              alt: "Bird counts by place and season on our Univer Sheets test page, with =SUM(B2:E2) in the Annual column",
              width: 1440,
              height: 915,
            },
          ],
        },
        {
          text: [
            "In a separate check, XLOOKUP and FILTER worked, and changing a quantity updated the total. Check Univer’s list if you depend on a particular Excel function.",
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
      heading: "Is Univer useful for sales reports?",
      blocks: [
        {
          text: [
            "**Color bars make large orders stand out.** The same sheet shows 22,574 in sales overall and 9,698 in the South.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets · all regions",
              src: "/store-preview/guides/univer/univer-sales.webp",
              alt: "Sales with orange bars in the Total column and separate totals for all sales and the South",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "A region filter narrows the list to the orders behind the figures. Here, just three sales in the West remain in view.",
          ],
        },
        {
          images: [
            {
              label: "Univer Sheets · West only",
              src: "/store-preview/guides/univer/filter-west.webp",
              alt: "A sales list in Univer Sheets filtered to three rows from the West region",
              width: 1500,
              height: 560,
            },
          ],
        },
        {
          text: [
            "SUMIF can give you a regional total for free. If you need a PivotTable or a chart for a monthly meeting, Univer charges for both.",
          ],
        },
      ],
    },
  ],
  compatibility: {
    heading: "Can Univer Sheets open an Excel workbook?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Budget for the commercial version if people will bring Excel files.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Excel workbook (.xlsx), free version",
          cells: [
            { status: "missing", text: "Paid feature" },
            "Univer lists **Excel import and export as commercial features**, from $99 a month. We haven’t tried the commercial version.",
          ],
        },
        {
          app: "Small list, cells copied by hand",
          cells: [
            { status: "unknown", text: "Not tested" },
            "You can copy the cells, but check the result yourself.",
          ],
        },
        {
          app: "Sheet data in your own web app",
          cells: [
            { status: "partial", text: "You add the storage" },
            "Univer Sheets doesn’t store anything until a developer adds that. **Decide where changes are saved** before customers use it.",
          ],
        },
      ],
    },
    body: "**To work on a whole workbook without paying, consider LibreOffice Calc**, and check the copy in Excel before you send it.",
    evidence: {
      label: "See what’s in each version",
      href: "https://univer.ai/pricing/",
    },
  },
  takeaway:
    "**Choose Univer Sheets if you’re building an app and people need to work with rows and numbers in it.** A quote form, a price list or an order sheet are good fits.\n\nBudget for a commercial plan if they need charts or want to open and save Excel files. Paid plans start at $99 a month.\n\n**Stay with Excel if you just need a spreadsheet.**\n\nIf you want to stop paying for Excel, start with our guide to Excel alternatives instead.",
  feedback: "We don’t count bug reports here.",
  method: [
    [
      "The phone report concerns Univer 1.0.4. The embedded page looks different from the version offered in Apps & Mods. All nine formulas in the separate check gave the expected results.",
    ],
    [
      "Excel is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "Homebrew lists a new version of Excel for Mac in each of the 12 months we checked.",
    ],
    [
      "We checked Univer’s feature list, prices and documentation for the open-source edition and the paid tools. The Quick pivot details come from the mod’s notes, the phone problem from a public bug report and the way the Agent-Native version saves from its listing. A script used the free version of Univer Sheets, 1.6.3, in a browser. On a made-up list of 24 sales, it typed nine formulas, sorted the list and deleted filtered rows. It opened a comment and typed a draft, but didn’t post it. It also changed one number in a sample quote on a web page we made. We didn’t test the paid version or large sheets. In the Agent-Native version, we tried date and currency formats, a fill color and a border on December 24. We put together Univer Sheets 1.6.3 from its maker’s free packages and opened every menu. Nothing there opens or saves an Excel file. We checked in two runs, because the first one missed four small arrows. We didn’t try keyboard shortcuts, side panels or dropping a file on the sheet. The version you install with Get has four more free parts. We didn’t try Excel files in that one, but we searched the code its maker publishes for the same version and found no way to open or save Excel files there.",
    ],
    [
      "Univer Sheets’ features grade went from a D to a C because we now give half a point for features its maker sells in the paid commercial version. The free version didn’t change.",
    ],
  ],
  credits: [{ text: "Excel template: Microsoft" }],
  original: "excel",
  studies: {},
  notes: {
    "excel-macros":
      "Univer Sheets can’t run Excel macros. Developers can automate it with their own code.",
    "importing-and-cleaning-data-on-repeat":
      "Excel does this with Power Query. Nothing like it was found in Univer’s documentation.",
    "several-people-editing-at-once":
      "Univer Sheets has this only in its commercial version.",
    pivottables:
      "PivotTables are in the commercial version. A free mod, Quick pivot, makes a one-time summary by group.",
    "charts-that-follow-your-data":
      "Univer Sheets has charts only in its commercial version.",
    "opens-and-saves-excel-files":
      "Univer lists Excel import and export as paid features.",
    "sorting-and-filtering":
      "Both apps include sorting and filters. In Univer Sheets, sorting a list of 24 sales kept each row together, and deleting filtered rows left the hidden ones alone.",
    "cell-formulas":
      "Nine formulas tried in Univer Sheets gave the right answers. Check its list of supported functions before moving a workbook.",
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
      "**Yes, for something simple.** The Agent-Native version opens as a plain spreadsheet and saves on your computer. Univer lists Excel files and charts as paid features.",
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
      "**Try the phone controls before relying on them.** We haven’t tested them, and one user reported a missing Copy, Cut and Paste menu in a phone-sized browser.",
      "The report about phones",
      "https://github.com/dream-num/univer/issues/8623",
    ],
    [
      "Can I add features to Univer Sheets?",
      "**Yes.** You can change the source code, write your own plugin, or start with a free mod from Apps & Mods, such as one that compares two sheets.",
      "See mods for Univer Sheets",
      "/apps/store/univer/",
    ],
  ],
  reports: [
    {
      name: "Univer Sheets",
      love: "One developer who builds with it calls it **very powerful**.",
      miss: "The same developer found it hard to use and wanted **better documentation**.",
      quotes: [
        {
          text: "My experience with it has been that it’s very powerful, but quite difficult to use due to the boilerplate involved, the lacking documentation, and the fact that it seems to be developed mainly for the Chinese market.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42099219",
          emphasis: "very powerful, but quite difficult to use",
        },
      ],
    },
  ],
};
