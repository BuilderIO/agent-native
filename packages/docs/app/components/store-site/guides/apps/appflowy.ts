import { appflowyCrew, clipSlide } from "../clips";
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
    "AppFlowy lets you keep a project on your computer and see the same tasks on a board or a calendar. How much of a Notion workspace can you bring with you?",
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
    },
    clipSlide(appflowyCrew),
  ],
  originalLead: "/store-preview/guides/notion/official-notion.webp",
  verdict: {
    intro:
      "**Choose AppFlowy for a personal project you can start offline.** Keep a copy in Notion if you might move back. Dates shifted in our local spreadsheet imports, and none of the 12 pages we sent back to Notion looked right there, even though every edit survived.",
    good: [
      "**You can start without signing up.** AppFlowy opens to a page where you can mix text, pictures, checklists and tables. Used this way it’s free, and it keeps working when you’re offline.",
      "**One list can be a table, a board and a calendar.** Add a board or a calendar to a table and it shows the same rows, so there’s only one list to keep up to date. AppFlowy’s guide says tables can also link to each other and use formulas. We haven’t tried either.",
      "**AppFlowy recognizes more than text.** CSV imports pick out amounts, checkboxes and web links and turn repeated words into colored tags, though formulas arrive as plain results you’ll need to rebuild.",
      "**You can get your work back out.** Save a page as a PDF, a web page or Markdown, and a table as a CSV file. The Export Markdown mod in Apps & Mods saves a folder of pages at once. Keep separate copies of attachments, chats and databases.",
    ],
    bad: [
      "**Try a small project before you switch.** On a Mac set to US Pacific time, every date in our imported CSV files moved a day early. Pictures stored beside Markdown pages didn’t load until we gave the full path to each file.",
      "**Check each page if you move back to Notion.** AppFlowy exports Markdown with almost no blank lines. Importing its ZIP into Notion left headings below the title, quotes and tables as raw text, with marks such as ##, > and |, even though our edits came back on all 12 pages.",
      "**A team pays more than on Notion Plus.** AppFlowy lists Pro at $12 per person a month with annual billing. Notion Plus costs $10 on the same terms. AppFlowy’s cloud requires Pro to add members or use a timeline.",
      "**You need a second copy of important work.** In June 2026, one Linux user said AppFlowy “completely broke” after an update, and reinstalling didn’t help. Export any page you couldn’t replace.",
      "**You may need to split long pages.** AppFlowy rejected a 1.4 MB Markdown guide with “This request isn’t valid.” It accepted the same guide in three parts.",
    ],
  },
  headline: "How does AppFlowy feel next to Notion?",
  body: "**A project can start as a page of notes.** Nest a page for each part of the work and put a checklist beside a picture, just as you would in Notion.",
  result:
    "When the checklist needs deadlines, a table gives you a calendar view as well as a place to record each task.",
  snag: "If you need a timeline or forms, plan on signing in. We couldn’t use either without an account, and in AppFlowy’s cloud a timeline also requires Pro.",
  comparison: "Features",
  tradeoff:
    "**Decide who needs access before you move.** Notion’s free plan lets you invite up to ten guests. AppFlowy’s free cloud plan is for one person. Its separate free server allows up to three guests, but it doesn’t work with the desktop or mobile apps.",
  performance: notionPerformance.summary,
  compatibility: {
    heading: "Can you bring your Notion pages into AppFlowy?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try one small project first. Check deadlines and pictures in AppFlowy, then open an exported page in Notion to see whether the formatting holds.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Markdown pages (local)",
          cells: [
            { status: "partial", text: "Opens; images missing" },
            "Give each picture its full file path. Our local pictures stayed on “Loading image…” until we did.",
          ],
        },
        {
          app: "CSV tables (local)",
          cells: [
            { status: "partial", text: "Imports; dates shifted" },
            "Check deadlines. On a Mac set to US Pacific time, March 4 became March 3. Formulas arrive as results, so you’ll need to rebuild them.",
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
            { status: "unknown", text: "Cloud import documented" },
            "AppFlowy’s guide describes a separate cloud import; we didn’t test it.",
          ],
        },
      ],
      caption:
        "We used AppFlowy 0.15.3 on a Mac without an account. The 12 pages we sent back to Notion contained no pictures. The Compatibility grade covers opening ten other pages from a published Notion handbook export. All ten showed the expected text at the start and end.",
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
      body: "**Moving a project with deadlines or photos takes care.** Check dates against your original calendar. Every CSV date we imported on a Mac set to US Pacific time moved a day early. March 4 became March 3, and it was still wrong after we exported the table again. Pictures stored beside Markdown pages didn’t load until we gave the full path to each file. If you track due dates or keep notes full of pictures, try a few pages before you move the rest.",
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
      heading: "Can you get your work out of AppFlowy again?",
      body: "**Yes, but expect to reformat pages in Notion.** All 12 pages kept our edits when we imported the Markdown ZIP files into Notion, but none looked right. Notion showed formatting marks such as ## where we expected a subheading. We didn’t try importing the unpacked files separately.\n\nFor a copy to read, save a page as a PDF or HTML. Markdown exports put pictures in a companion folder. Tables save as PDF or CSV. The Export Markdown mod saves a whole workspace as nested folders but skips attachments, chats and databases.",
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
      body: "**It works well for tracking progress and deadlines together.** The board groups tasks by status, while the calendar shows when they’re due. Both views use the same row, so you only have to update it once. We could use both without an account. A timeline is a separate view that requires Pro in AppFlowy’s cloud.",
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
      "Both are documented (formulas arrived in version 0.14.5 in September 2026), though we haven’t tested either feature.",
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
      "For the feature check we used AppFlowy 0.15.3 on a Mac in December 2026 without an account. We imported two Markdown pages and three CSV files we made in Notion’s format. We made a board and a calendar and exported pages and tables. We didn’t sign in to Notion or AppFlowy’s cloud for this check. For Notion’s features and AppFlowy’s cloud imports, sharing, linked tables and formulas, we used the makers’ guides, pricing pages and release notes. On December 25, 2026, AppFlowy 0.15.3 and 0.16.0 both refused the 1.4 MB Markdown file on a Mac, signed out. Both versions accepted the file split into three.",
    ],
    [
      "For the Compatibility grade, we selected ten Markdown pages together from one public Notion export of the Blendle employee handbook. We used Text & Markdown in AppFlowy 0.15.3 on an offline Mac. We checked each title and compared the beginning and end of each page with the original text. We didn’t import a ZIP or a whole workspace. The titles included file IDs. We didn’t score layout, links, pictures or databases.",
    ],
    [
      "For the separate return test, we used 12 pages we’d made in Notion and exported as Markdown. We settled on the 12 before the two judges saw any of AppFlowy’s pages. We opened them in AppFlowy 0.15.3. Eleven ran on a rented Mac, without an account and with the app’s internet access blocked. The first ran on our own Mac, which was online, and we didn’t record whether AppFlowy itself went online or was signed in. On each main page we changed a short phrase, exported the page as Markdown and imported it back into Notion. We gave Notion the ZIP file exactly as AppFlowy saved it. We didn’t try unpacking it and importing the Markdown file by itself. The browser we used for Notion ran with a stand-in keychain instead of the Mac’s own password store. One page has a database, which we brought in as CSV and judged only inside AppFlowy. Another has two subpages, and we judged only its main page. We imported those parts later than planned, so we didn’t hold it against AppFlowy that they appeared as separate pages. None of the 12 pages had pictures. A page passed if it looked right in AppFlowy and again in Notion, with our edit in place. A title that appeared twice or picked up extra text from the file’s name didn’t fail a page by itself. The judges were two different AI models. They looked at pictures of every page, which we keep private.",
    ],
    [
      "Pictures: Without an account, AppFlowy imports text, Markdown and CSV files.",
    ],
  ],
};
