import { univerQuickPivot, workflowImage } from "../../workflow-clips";
import {
  univerFilterRegion,
  univerFormulas,
  univerOwnPage,
  univerWhatCostsExtra,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// launch, speed and performance are left out until the timings exist.
export const univer: AppGuide = {
  id: "univer",
  name: "Univer Sheets",
  path: "/apps/reviews/univer/",
  quickTake:
    "Choose **Univer Sheets** to build a spreadsheet into your website. Budget for a paid plan if customers need charts.",
  title: "Univer Sheets review: a free spreadsheet for your own app",
  description:
    "Univer Sheets embeds a free spreadsheet in your own web app, with formulas, sorting, filtering, comments and color rules. Excel files, charts and live editing are paid features, from $99 a month.",
  edition: "Reviewed December 2026 · Compared with Microsoft Excel",
  intro:
    "Your customers can adjust quantities in a quote on your website. What will it cost to let them **download the quote as an Excel file**?",
  choice: "A free, open-source spreadsheet for web apps",
  reason:
    "**Put a spreadsheet inside your own app** for free, even if you sell it. Budget for a paid plan if customers need Excel files, charts, PivotTables or live editing.",
  verdict: {
    intro:
      "Customers can adjust a quote for free in **Univer Sheets**. Offering an Excel download costs extra.",
    good: [
      "**It works inside your own page.** Developers can embed a spreadsheet in a web page and choose where to save the data.",
      "**The core is free, even in a product you sell.** That covers formulas, sorting, filtering, comments and color rules.",
    ],
    bad: [
      "**You’ll need a paid plan to open and save Excel files** in a finished product. Plans start at $99 a month.",
      "**Charts and PivotTables cost extra too.** Univer also lists printing, version history and live editing as paid features.",
      "**You need to write code to get the most from it.** One developer who uses it calls it very powerful but hard to use, with too little documentation.",
      "**Decide where to save changes.** When you embed Univer, your developer has to add storage. In Agent-Native, your sheet saves only on that computer.",
    ],
  },
  opensWithClip: true,
  hideOriginalGallery: true,
  slides: [],
  headline: "Will Univer Sheets feel familiar after Excel?",
  body: "**Excel users will recognize the formula bar, filters and cell formatting.** You can also sort a list, add comments and use color rules to highlight cells.",
  result:
    "If you need a summary by group, the free Quick pivot mod makes a copy of the totals. Run it again when the figures change.",
  snag: "Charts, live editing and Excel files are part of Univer’s paid version.",
  comparison: "Features",
  tradeoff:
    "**You can build a working price list for free.** Sort items, filter rows, add comments and use formulas or color rules. You’ll pay for charts, live editing and Excel files.\n\nDevelopers can write plugins, but Univer can’t run Excel macros. To open Excel files for free, try LibreOffice Calc, GenOffice Sheets or GridCraft.",
  stories: [
    {
      kind: "story",
      id: "in-your-own-page",
      heading: "Can customers price an order on my website?",
      blocks: [
        {
          text: [
            "**Univer can put an editable price list beside a quote on your website.** Show customers the deposit alongside the total, like $942 down on a $3,140 order.",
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
            "Your developer supplies storage and the Send quote button. We didn’t try sending a quote.",
          ],
        },
        {
          text: [
            "For a personal budget, GridCraft takes less setup and opens Excel files for free.",
          ],
        },
      ],
      clip: univerOwnPage,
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
        {
          images: [
            {
              label: "Univer Sheets with the Quick pivot mod",
              ...workflowImage(univerQuickPivot),
            },
          ],
        },
      ],
      clip: univerWhatCostsExtra,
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
            "You can look up a price with XLOOKUP or narrow a list with FILTER. Univer lists the Excel functions it supports.",
          ],
        },
      ],
      clip: univerFormulas,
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
      heading: "Can I see which orders make up a region’s sales?",
      blocks: [
        {
          text: [
            "**Color bars make large orders stand out.** Compare a region’s sales with the overall total without switching sheets.",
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
            "Filter by region to see which orders make up its total. Choosing West leaves just the three matching sales in view.",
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
      clip: univerFilterRegion,
    },
  ],
  compatibility: {
    heading: "Can Univer Sheets open an Excel workbook?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Budget for Excel support** if customers need to bring in their own workbooks.",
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
            { status: "verified", text: "Pasted into separate cells" },
            "We pasted a small made-up list, and each value landed in its own cell.",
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
    body: "**LibreOffice Calc opens whole Excel workbooks for free.**",
    evidence: {
      label: "See what’s in each version",
      href: "https://univer.ai/pricing/",
    },
  },
  takeaway:
    "**Choose Univer Sheets if you’re building an app** with a quote form, a price list or an order sheet. Budget for a paid plan from $99 a month if customers need charts or want to open and save Excel files.\n\n**Stay with Excel if you just need a spreadsheet.** If you want to stop paying for Excel, start with our guide to Excel alternatives.",
  feedback: "We don’t count bug reports here.",
  method: [
    [
      "The phone report concerns Univer 1.0.4. The embedded page looks different from the version offered in Apps & Mods. All nine formulas in the separate check gave the expected results.",
    ],
    [
      "XLOOKUP and FILTER worked, and changing a quantity updated the total. The quote shows a 30% deposit and the sales example shows 22,574 overall and 9,698 in the South.",
    ],
    [
      "Excel is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Homebrew lists a new version of Excel for Mac in each of the 12 months we checked.",
    ],
    [
      "We checked Univer’s feature list, prices and documentation for the open-source edition and the paid tools. The Quick pivot details come from the mod’s notes, the phone problem from a public bug report and the way the Agent-Native version saves from its listing. A script used the free version of Univer Sheets, 1.6.3, in a browser. On a made-up list of 24 sales, it typed nine formulas, sorted the list and deleted filtered rows. It opened a comment and typed a draft, but didn’t post it. It also changed one number in a sample quote on a web page we made. We didn’t test the paid version. In the Agent-Native version, we tried date and currency formats, a fill color and a border on December 24. We put together Univer Sheets 1.6.3 from its maker’s free packages and opened every menu. Nothing there opens or saves an Excel file. We checked the menus twice, including the four arrows we missed the first time. We didn’t try keyboard shortcuts, side panels or dropping a file on the sheet. The version you install here has four more free parts. We didn’t try Excel files in that one, but we searched the code its maker publishes for the same version and found no way to open or save Excel files there.",
    ],
  ],
  credits: [{ text: "Excel template: Microsoft" }],
  original: "excel",
  studies: {},
  notes: {
    "print-sheet":
      "Excel lets you choose the area, orientation and scale. Printing in Univer Sheets requires a paid plan.",
    csv: "Excel opens CSV files in editable columns. We found no menu command to open a CSV in the Agent-Native version of Univer Sheets. In a local build from the Agent-Native source for Univer Sheets 1.6.3, dropping our CSV file onto the sheet left it unchanged.",
    tables:
      "Excel can add a total row. Univer Sheets adds filter buttons but no total row, and typing just below the table didn’t extend it.",
    "split-column":
      "Excel can split a column of names in one step. In Univer’s free web version, TEXTSPLIT split a name into two cells. We couldn’t confirm that in the Agent-Native version or find a menu command there. The free Split rows mod puts items in separate rows.",
    "format-cells":
      "Both let you format numbers, dates and currencies and set cell colors and borders.",
    "freeze-panes":
      "Both can keep the header row and first column in view as you scroll.",
    "several-sheets":
      "You can add, move and copy sheets in both apps. A formula on one sheet can read values from another.",
    "conditional-formatting":
      "Both can change a cell’s color when its value passes a limit you set.",
    lookups:
      "Both can find an exact match in another list, such as the price of a product.",
    "conditional-totals":
      "Both offer SUMIFS, COUNTIFS and AVERAGEIFS for calculations with several conditions.",
    dropdowns: "Both can limit entries to a list or a range of numbers.",
    "named-ranges":
      "In either app, you can name a range once and use its name in formulas.",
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
    "cell-formulas": "Nine formulas gave the right answers in Univer Sheets.",
  },
  questions: [
    [
      "What else can developers embed?",
      "**Jspreadsheet CE and FortuneSheet are free spreadsheet libraries under the MIT license.** We haven’t tried either one.",
      "Jspreadsheet CE",
      "https://github.com/jspreadsheet/ce",
    ],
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
      "**The editing menu can disappear on a small screen.** One user reported a missing Copy, Cut and Paste menu in a phone-sized browser, which we haven’t tested ourselves.",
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
        {
          text: "Formulas work, and the licence stays clean.",
          emphasis: "Formulas work",
          source: "DroidKernel, 2026 (Univer OSS, React StrictMode disabled)",
          href: "https://droidkernel.com/posts/droidkernel-diy-home-drive-sheets-docs-slides/",
        },
      ],
    },
  ],
};
