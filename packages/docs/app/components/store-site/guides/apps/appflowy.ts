import { appflowyCrew, appflowyViews, clipSlide } from "../clips";
import { notionPerformance } from "../notion-performance";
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
    "Can you move a project out of Notion **without shifting deadlines or losing pictures** in your notes?",
  edition:
    "Reviewed December 2026 · Mac, without an account (also available on Windows, Linux, iPhone, iPad, Android and the web)",
  choice: "A free, open-source Notion alternative for notes and projects",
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
      src: "/store-preview/guides/notion/calendar-appflowy.webp",
      alt: "Exhibition tasks by date on AppFlowy’s calendar.",
    },
    {
      src: "/store-preview/guides/notion/plan-appflowy.webp",
      alt: "AppFlowy with part of Hokusai’s Great Wave, a checklist and a table of prints on one page",
    },
    {
      src: "/store-preview/guides/notion/import-appflowy.webp",
      alt: "AppFlowy’s import window with two choices, Text & Markdown and CSV",
    },
    clipSlide(appflowyCrew),
  ],
  originalLead: "/store-preview/guides/notion/official-notion.webp",
  verdict: {
    intro:
      "Can you move a project out of Notion **without shifting deadlines or losing pictures** in your notes?",
    good: [
      "**You can start without signing up.** AppFlowy opens to a page where you can mix text, pictures, checklists and tables. Used this way it’s free, and it keeps working when you’re offline.",
      "**One list can be a table, a board and a calendar.** A change to a task appears in all three views.",
      "**A CSV can become a working task list.** AppFlowy recognizes amounts, checkboxes and links and turns repeated words into colored tags. You’ll need to rebuild formulas because only the results carry over.",
      "**You can save pages as PDF, HTML or Markdown and tables as CSV.** The Export Markdown mod saves a folder of pages at once, but keep separate copies of attachments, chats and databases.",
    ],
    bad: [
      "**Imported CSV dates can shift a day early.** Pictures stored beside Markdown pages may not load unless you give each file’s full path (ours didn’t load without full paths).",
      "**Pages lost their formatting on the way back to Notion.** All 12 of our pages kept their edits, but headings, quotes and tables turned into plain text with visible formatting marks.",
      "**A team pays more than on Notion Plus.** AppFlowy lists Pro at $12 per person a month with annual billing. Notion Plus costs $10 on the same terms. AppFlowy’s cloud requires Pro to add members or use a timeline.",
      "**You need a second copy of important work.** In June 2026, one Linux user said AppFlowy “completely broke” after an update, and reinstalling didn’t help. Export any page you couldn’t replace.",
      "**Long pages may not import at all.** AppFlowy can reject a long Markdown page: a 1.4 MB guide got “This request isn’t valid.” Splitting that guide into three smaller files let it import.",
    ],
  },
  headline: "How does AppFlowy feel next to Notion?",
  body: "**You can plan a project on a calendar in either app.** Here AppFlowy shows exhibition dates and Notion shows a marketing campaign.\n\nFor the details, nest a page for each part of the work and put a checklist beside a picture, just as you would in Notion.",
  result:
    "When the checklist needs deadlines, a table gives you a calendar view as well as a place to record each task.",
  snag: "If you need a timeline or forms, plan on signing in. You can’t use either while signed out, and in AppFlowy’s cloud a timeline also requires Pro.",
  comparison: "Features",
  tradeoff:
    "**Decide who needs access before you move.** Notion’s free plan allows ten guests, while AppFlowy’s free cloud plan is for one person.\n\nAppFlowy’s separate free server allows up to three guests, but it doesn’t work with the desktop or mobile apps.",
  performance: notionPerformance.summary,
  compatibility: {
    heading: "Can you bring your Notion pages into AppFlowy?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Dates, pictures and formatting are where moving catches you.** Dates can shift a day early, pictures need full paths, and exported pages lose their formatting in Notion.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Markdown pages (local)",
          cells: [
            { status: "partial", text: "Opens; images missing" },
            "**Give each picture its full file path.** Local pictures can stay on “Loading image…” until you do (ours did).",
          ],
        },
        {
          app: "CSV tables (local)",
          cells: [
            { status: "partial", text: "Imports; dates shifted" },
            "Imported dates can land a day early on US Pacific time: **March 4 became March 3** in our files. Formulas arrive as results, so you’ll need to rebuild them.",
          ],
        },
        {
          app: "Markdown ZIP back to Notion",
          cells: [
            { status: "missing", text: "0 of 12 looked right" },
            "All 12 pages kept our edits, but Notion showed ##, > and | in place of subheadings, quotes and tables.",
          ],
        },
        {
          app: "Whole Notion workspace",
          cells: [
            {
              status: "verified",
              text: "Through AppFlowy’s cloud",
              source: "https://docs.appflowy.io/docs/guides/import-from-notion",
            },
            "You can import a whole workspace through AppFlowy’s cloud. We haven’t tried that option.",
          ],
        },
      ],
      caption:
        "We used AppFlowy 0.15.3 on a Mac without an account. The 12 pages we sent back to Notion contained no pictures. The Compatibility grade covers opening ten other pages from a published Notion handbook export. All ten showed the expected text at the start and end.",
    },
    body: "**For a local copy, export Markdown and CSV from Notion**, unzip the download and import the pages and tables separately. Dates that shifted a day early stayed shifted even after exporting the table again.",
    evidence: {
      label: "How to move from Notion to AppFlowy’s cloud",
      href: "https://docs.appflowy.io/docs/guides/import-from-notion",
    },
  },
  takeaway:
    "**Choose AppFlowy if you mostly work alone and want to keep your pages, boards and calendars on your own computer.** You can start offline without an account.\n\nImported CSV dates shifted a day early on US Pacific time, local pictures needed full file paths, and none of our 12 pages kept their formatting on the way back to Notion.\n\nStay with Notion if your team already shares databases and sets permissions page by page.",
  original: "notion",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "moving-dates-and-pictures-to-appflowy",
      heading: "Will AppFlowy keep my dates and pictures when I import notes?",
      body: "With our computer on US Pacific time, **dates in the imported CSV moved back one day.** Exporting the table again kept the wrong dates.\n\nAppFlowy showed “Loading image…” in place of a picture stored beside a Markdown page. Our pictures needed full file paths to load.",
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
    },
    {
      kind: "images",
      id: "getting-work-out-of-appflowy",
      heading: "What changes when I move pages back to Notion?",
      body: "**All 12 pages kept our edits, but none kept their formatting.** When we imported the Markdown ZIP files into Notion, some subheadings appeared as plain text with ## in front.\n\nWe didn’t try importing the unpacked files separately. For a copy to read, save a page as PDF or HTML and a table as PDF or CSV.\n\nMarkdown exports put pictures in a companion folder. The Export Markdown mod saves a workspace as nested folders but skips attachments, chats and databases.",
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
      heading: "Is AppFlowy good for planning a project?",
      body: "**You can see what’s late and what’s still in progress.** Move a task on the board or change its date on the calendar and you’re editing the same row.\n\nBoth views work without an account. A timeline requires Pro in AppFlowy’s cloud.",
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
      clip: appflowyViews,
    },
  ],
  questions: [
    [
      "Is AppFlowy really free?",
      "**Yes, for local work and a one-person cloud workspace.** Adding members or publishing pages in AppFlowy’s cloud needs Pro at $12 per person a month with annual billing.",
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
      "Yes. Local pages work offline without an account; you only need a connection to sync or share them.",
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
      "Yes. In a local table in AppFlowy 0.16.0 on a Mac, changing the quantity from 4 to 6 at a price of 25 updated the total from 100 to 150. We couldn’t verify the formula after reopening.\n\nIn a separate local workspace, we linked an order to a product. When we renamed Oak Shelf to Oak Shelf Deluxe, the order showed the new name right away. Both tables still linked to each other after we restarted AppFlowy.",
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
          emphasis: "collaborative components feel really powerful",
        },
        {
          text: "Everything is in your face and navigation seems clunky when you organise things one under the other.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45214412",
          emphasis: "navigation seems clunky",
        },
      ],
    },
  ],
  notes: {
    "format-pages":
      "Both support headings, lists, checkboxes and pictures. The Notion pages we used included all four.",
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
      "AppFlowy added formulas in version 0.14.5 in September 2026. Its Markdown exports had almost no blank lines, and none of our 12 pages looked right back in Notion.",
    ],
    [
      "Notion’s Development grade fell from A to B after we checked its full release list and found no entries for June or November.",
    ],
    [
      "For the feature check we used AppFlowy 0.15.3 on a Mac in December 2026 without an account. We imported two Markdown pages and three CSV files we made in Notion’s format. We made a board and a calendar and exported pages and tables. We didn’t sign in to Notion or AppFlowy’s cloud for this check. For Notion’s features and AppFlowy’s cloud imports and sharing, we used the makers’ guides, pricing pages and release notes. We tested a formula separately in a local workspace in AppFlowy 0.16.0 on a Mac. The total updated as we edited the quantity, but the app stalled on restart. In another local workspace in 0.16.0, we added a Relation to Orders and turned on Two-way relation. AppFlowy added a column in Products linking back to Orders. We checked both links after renaming the product and restarting the app. On December 25, 2026, AppFlowy 0.15.3 and 0.16.0 both refused the 1.4 MB Markdown file on a Mac, signed out. Both versions accepted the file split into three.",
    ],
    [
      "For the Compatibility grade, we selected ten Markdown pages together from one public Notion export of the Blendle employee handbook. We used Text & Markdown in AppFlowy 0.15.3 on an offline Mac. We checked each title and compared the beginning and end of each page with the original text. We didn’t import a ZIP or a whole workspace. The titles included file IDs. We didn’t score layout, links, pictures or databases.",
    ],
    [
      "For the separate return test, we used 12 pages we’d made in Notion and exported as Markdown. We settled on the 12 before the two judges saw any of AppFlowy’s pages. We opened them in AppFlowy 0.15.3. Eleven ran on a Mac without an account and with the app’s internet access blocked. The first ran on another Mac, which was online, and we didn’t record whether AppFlowy itself went online or was signed in. On each main page we changed a short phrase, exported the page as Markdown and imported it back into Notion. We gave Notion the ZIP file exactly as AppFlowy saved it. We didn’t try unpacking it and importing the Markdown file by itself. The browser we used for Notion ran with a stand-in keychain instead of the Mac’s own password store. One page has a database, which we brought in as CSV and judged only inside AppFlowy. Another has two subpages, and we judged only its main page. We imported those parts later than planned, so we didn’t hold it against AppFlowy that they appeared as separate pages. None of the 12 pages had pictures. A page passed if it looked right in AppFlowy and again in Notion, with our edit in place. A title that appeared twice or picked up extra text from the file’s name didn’t fail a page by itself. The judges were two different AI models. They looked at pictures of every page, which we keep private.",
    ],
    [
      "Pictures: Without an account, AppFlowy imports text, Markdown and CSV files.",
    ],
  ],
};
