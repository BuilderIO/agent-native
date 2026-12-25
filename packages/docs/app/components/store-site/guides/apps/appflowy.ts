import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appflowy: AppGuide = {
  id: "appflowy",
  name: "AppFlowy",
  path: "/apps/reviews/appflowy/",
  title: "AppFlowy review: can you have Notion without the cloud?",
  description:
    "AppFlowy suits people who like how Notion works but want their notes on their own computer. Keep Notion if other people depend on your workspace.",
  intro:
    "Can you take a project out of Notion and keep working offline? We turned a list of prints into a board in AppFlowy without an account. The surprise came when we checked the loan dates.",
  edition:
    "Tested December 2026 · AppFlowy 0.15.3 on a Mac, without an account (also runs on Windows, Linux, iPhone, iPad, Android and in a browser)",
  choice: "A free, open-source workspace much like Notion",
  reason:
    "AppFlowy suits people who like how Notion works but want their notes on their own computer. **Its tables turn into boards and calendars, as Notion’s do.**",
  window: {
    src: "/store-preview/guides/notion/grid-appflowy.webp",
    width: 1920,
    height: 1200,
    alt: "AppFlowy with eight Hokusai prints in a table, with colored tags for room and status",
  },
  slides: [
    {
      src: "/store-preview/guides/notion/plan-appflowy.webp",
      alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
    },
    {
      src: "/store-preview/guides/notion/import-appflowy.webp",
      alt: "AppFlowy’s import window with two choices, Text & Markdown and CSV",
      caption:
        "Without an account, AppFlowy imports text, Markdown and CSV files.",
    },
  ],
  originalLead: "/store-preview/guides/notion/official-notion.webp",
  verdict: {
    intro:
      "AppFlowy gives you Notion’s mix of pages, tables and boards without an account, and your work stays on your own computer. It suits one person at a desk much better than a team.",
    good: [
      "**You can start without signing up.** AppFlowy opens to a page where you can mix text, pictures, checklists and tables. Used this way it’s free, and it keeps working when you’re offline.",
      "**One list can be a table, a board and a calendar.** Add a board or a calendar to a table and it shows the same rows, so there’s only one list to keep up to date. AppFlowy says tables can also link to each other and use formulas.",
      "**AppFlowy recognizes more than text.** In our sample CSV files it picked out amounts, checkboxes and web links and turned repeated words into colored tags. You’ll need to rebuild formulas from their results.",
      "**You can get your work back out.** Save a page as a PDF, a web page or Markdown, and a table as a CSV file. The Export Markdown mod in Apps & Mods saves a folder of pages at once. Keep separate copies of attachments, chats and databases.",
    ],
    bad: [
      "**Check dates and pictures before you switch.** On a Mac set to US Pacific time, every date in our sample tables appeared a day early. Pictures stored beside our Markdown pages didn’t load. Try a small project first and compare it with the original.",
      "**Check each page if you move back to Notion.** AppFlowy exports Markdown with almost no blank lines. Importing its ZIP into Notion left headings below the title, quotes and tables as raw text, with marks such as ##, > and |, even though our edits came back on all 12 pages.",
      "**A team pays more than on Notion Plus.** AppFlowy lists Pro at $12 per person a month with annual billing. Notion Plus costs $10 on the same terms. AppFlowy’s cloud requires Pro to add members or use a timeline.",
      "**You need a second copy of important work.** In June 2026, one Linux user said AppFlowy “completely broke” after an update, and reinstalling didn’t help. Export any page you couldn’t replace.",
    ],
  },
  headline: "How does AppFlowy feel next to Notion?",
  body: "If you know Notion, you can skip the tour. **In AppFlowy, pages nest in a sidebar on the left, and one page can mix pictures, checklists and tables.** AppFlowy opens straight to a page, with no sign-up.",
  result:
    "The same list of tasks can fill a board or a calendar without making a second copy.",
  snag: "Without an account, we couldn’t use AppFlowy’s timeline or forms.",
  comparison: "Features",
  tradeoff:
    "AppFlowy gives you Notion’s mix of pages and tables on your own computer. Sharing takes more setup. AppFlowy publishes its app as open source and licenses its sync server separately.",
  compatibility: {
    heading: "Can you bring your Notion pages into AppFlowy?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try one small Notion project first and compare its dates, pictures and round-trip Markdown formatting.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Markdown pages (local)",
          cells: [
            { status: "partial", text: "Opens; images missing" },
            "In our sample files, local pictures stayed on “Loading image…” until given the full file path.",
          ],
        },
        {
          app: "CSV tables (local)",
          cells: [
            { status: "partial", text: "Imports; dates shifted" },
            "In our test on US Pacific time, dates moved a day early (March 4 became March 3). Formulas arrive as results, so you’ll need to rebuild them.",
          ],
        },
        {
          app: "Markdown ZIP back to Notion",
          cells: [
            { status: "missing", text: "0 of 12 looked right" },
            "Our edits returned on all 12 pages, but subheadings, quotes and tables appeared as raw ##, > and | text.",
          ],
        },
        {
          app: "Whole Notion workspace",
          cells: [
            { status: "unknown", text: "Cloud import documented" },
            "AppFlowy’s guide describes a separate cloud import; we didn’t test it.",
          ],
        },
      ],
      caption:
        "Local tests used AppFlowy 0.15.3 on a Mac without an account; the 12-page Notion round trip had no pictures.",
    },
    body: "**For a local copy, export Markdown and CSV from Notion**, unzip the download and import the pages and tables separately. In our test, the dates were still a day early when we exported the table again, so check deadlines before moving a live schedule.",
    evidence: {
      label: "How to move from Notion to AppFlowy’s cloud",
      href: "https://docs.appflowy.io/docs/guides/import-from-notion",
    },
  },
  takeaway:
    "**Choose AppFlowy if you mostly work alone and want to keep your pages, boards and calendars on your own computer.** Try one project first and check its dates and pictures. Stay with Notion if your team already shares databases and sets permissions page by page.",
  original: "notion",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "moving-dates-and-pictures-to-appflowy",
      heading: "Will my dates and pictures survive the move to AppFlowy?",
      body: "AppFlowy recognized dates from our sample CSV files, but in US Pacific time **a loan due on March 4 imported as March 3** and stayed a day early when exported back to CSV. Pictures stored beside Markdown pages got stuck on “Loading image…” until given the full path to each file. Compare a few deadlines and open a page with pictures before moving the rest.",
      images: [
        {
          label: "AppFlowy, dates a day early",
          src: "/store-preview/guides/notion/loans-appflowy.webp",
          alt: "AppFlowy with a table of loans. The Great Wave is due on March 3, and our file says March 4",
        },
        {
          label: "AppFlowy, a missing picture",
          src: "/store-preview/guides/notion/loading-appflowy.webp",
          alt: "AppFlowy with an imported page that says “Loading image…” where a print should be",
        },
      ],
      credit: [
        "We made these sample Markdown and CSV files ourselves using Notion’s file layout.",
      ],
    },
    {
      kind: "images",
      id: "getting-work-out-of-appflowy",
      heading: "Can you get your work out of AppFlowy again?",
      body: "**Individual pages export as PDF, HTML or Markdown.** Our Markdown file came with its pictures in a folder beside it. Tables save as PDF or CSV. To export a whole workspace, the Export Markdown mod creates a file for each document and folders for nested pages. It skips attachments, chats and databases.",
      images: [
        {
          label: "AppFlowy export menu",
          src: "/store-preview/guides/notion/export-appflowy.webp",
          alt: "AppFlowy’s export menu with PDF, HTML, Markdown and Copy to clipboard",
        },
      ],
      credit: [
        {
          text: "What each AppFlowy plan can export",
          href: "https://appflowy.com/pricing",
        },
      ],
    },
    {
      kind: "images",
      id: "tables-boards-and-calendars-in-appflowy",
      heading: "Can one AppFlowy table be a board and a calendar too?",
      body: "**You can group the prints by status without making a second list.** We added a board to the table of prints and used a calendar to see when loans were due. AppFlowy lists the timeline on its Pro plan.",
      images: [
        {
          label: "AppFlowy board",
          src: "/store-preview/guides/notion/board-appflowy.webp",
          alt: "AppFlowy with the same prints as cards, grouped by framed, at conservation and to frame",
        },
        {
          label: "AppFlowy calendar",
          src: "/store-preview/guides/notion/calendar-appflowy.webp",
          alt: "AppFlowy with exhibition tasks on a calendar for March 2027",
        },
      ],
      credit: [
        "A sample exhibition plan with made-up rooms, dates and amounts",
      ],
    },
  ],
  questions: [
    [
      "Is AppFlowy really free?",
      "Yes. You can work without an account on your own computer. AppFlowy lists a free cloud plan for one person. Adding members or publishing pages in its cloud requires Pro, at $12 per person a month with annual billing.",
      "AppFlowy pricing",
      "https://appflowy.com/pricing",
    ],
    [
      "Can AppFlowy import from Notion?",
      "AppFlowy’s guide describes a cloud import for the whole workspace. To keep your files local, export Markdown and CSV from Notion and bring the files into AppFlowy separately.",
      "Moving from Notion to AppFlowy’s cloud",
      "https://docs.appflowy.io/docs/guides/import-from-notion",
    ],
    [
      "Does AppFlowy work without the internet?",
      "Yes. We could work on local pages without an account. You’ll need a connection to sync or share them.",
      "AppFlowy on GitHub",
      "https://github.com/AppFlowy-IO/AppFlowy",
    ],
    [
      "Does AppFlowy work on iPhone and iPad?",
      "Yes. AppFlowy offers mobile apps for iPhone, iPad and Android.",
      "AppFlowy on GitHub",
      "https://github.com/AppFlowy-IO/AppFlowy",
    ],
    [
      "Does AppFlowy have formulas and linked tables?",
      "AppFlowy’s release notes describe both. Version 0.14.5 added formulas in September 2026. We didn’t test either feature.",
      "AppFlowy 0.14.5, which added formulas",
      "https://github.com/AppFlowy-IO/AppFlowy/releases/tag/0.14.5",
    ],
  ],
  reports: [
    {
      name: "Notion",
      love: "**Working together.** One person finds Notion’s collaboration tools “really powerful”.",
      miss: "**An easier way around.** One person finds Notion clunky to move through once pages sit under other pages.",
      quotes: [
        {
          text: "The collaborative components feel really powerful.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43378851",
        },
        {
          text: "Everything is in your face and navigation seems clunky when you organise things one under the other.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45214412",
        },
      ],
    },
  ],
  notes: {
    "page-access":
      "In AppFlowy’s cloud, sharing pages with other people needs Pro. Its free server allows it for up to three guests.",
    "own-server":
      "AppFlowy’s free server takes one person and up to three guests, and doesn’t work with the desktop or phone apps.",
    "open-source":
      "AppFlowy’s app is open source. The server that syncs and shares has a commercial license.",
    publish:
      "In AppFlowy’s cloud, publishing needs Pro. Its free server includes it.",
    whiteboard: "Notion can show a board from another app, such as Miro.",
    "import-files": "AppFlowy’s cloud can also take a whole Notion export.",
    "export-pdf": "",
    "invite-free":
      "Notion’s free plan lets you invite up to ten guests. AppFlowy’s free cloud plan is for one person, and its free server takes one person and up to three guests.",
    comments: "",
    calendar: "",
    history: "Both keep seven days in their free cloud plans.",
  },
  method: [
    [
      "Notion’s Development grade fell from A to B after we checked its full release list and found no entries for June or November.",
    ],
    [
      "For the feature check we used AppFlowy 0.15.3 on a Mac in December 2026 without an account. We imported two Markdown pages and three CSV files we made in Notion’s format. We made a board and a calendar and exported pages and tables. We didn’t sign in to Notion or AppFlowy’s cloud for this check. For Notion’s features and AppFlowy’s cloud imports, sharing, linked tables and formulas, we used the makers’ guides, pricing pages and release notes.",
    ],
    [
      "For the file test, we used 12 pages we’d made in Notion and exported as Markdown. We settled on the 12 before the two judges saw any of AppFlowy’s pages. We opened them in AppFlowy 0.15.3. Eleven ran on a rented Mac, without an account and with the app’s internet access blocked. The first ran on our own Mac, which was online, and we didn’t record whether AppFlowy itself went online or was signed in. On each main page we changed a short phrase, exported the page as Markdown and imported it back into Notion. We gave Notion the ZIP file exactly as AppFlowy saved it. We didn’t try unpacking it and importing the Markdown file by itself. The browser we used for Notion ran with a stand-in keychain instead of the Mac’s own password store. One page has a database, which we brought in as CSV and judged only inside AppFlowy. Another has two subpages, and we judged only its main page. We imported those parts later than planned, so we didn’t hold it against AppFlowy that they appeared as separate pages. None of the 12 pages had pictures. A page passed if it looked right in AppFlowy and again in Notion, with our edit in place. A title that appeared twice or picked up extra text from the file’s name didn’t fail a page by itself. The judges were two different AI models. They looked at pictures of every page, which we keep private.",
    ],
    [
      "Pictures: Without an account, AppFlowy imports text, Markdown and CSV files.",
    ],
  ],
  credits: [
    {
      text: "The exhibition is a sample plan with made-up rooms, dates and amounts. The prints are real works by Katsushika Hokusai.",
    },
    {
      text: "Prints: The Met’s Open Access collection",
      href: "https://www.metmuseum.org/art/collection/search/45434",
    },
  ],
};
