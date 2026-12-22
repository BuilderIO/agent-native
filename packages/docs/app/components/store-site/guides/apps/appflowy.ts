import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appflowy: AppGuide = {
  id: "appflowy",
  name: "AppFlowy",
  path: "/apps/reviews/appflowy/",
  title: "AppFlowy review: can you have Notion without the cloud?",
  description:
    "AppFlowy is a free, open-source app that works much like Notion and keeps your pages on your own computer. See what moves across from Notion, and what goes wrong.",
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
      caption: "One AppFlowy page can hold a picture, a checklist and a table.",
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
      "**One list can be a table, a board and a calendar.** Add a board or a calendar to a table and it shows the same rows, so there’s only one list to keep up to date. Tables can also link to each other and use formulas, though we haven’t tried either.",
      "**Most of a Notion table comes across.** Export from Notion as Markdown and CSV, and AppFlowy opens those files without an account. In files we made in Notion’s layout, it recognized amounts, checkboxes and web links, and turned repeated words into colored tags. Formulas arrive as plain results.",
      "**You can get your work back out.** Save a page as a PDF, a web page or Markdown, and a table as a CSV file. That’s one page at a time. A small add-on in our Store, called a mod, can save the whole workspace. It leaves out attachments and databases, so your tables and boards aren’t in it.",
    ],
    bad: [
      "**Dates and pictures can go wrong when you move.** Every date we brought in landed a day early, on a Mac set to US Pacific time. Pictures kept in a folder beside the page, the way Notion exports them, never appeared. Move one small table first and check it against Notion.",
      "**A team pays more than on Notion Plus.** Adding people to AppFlowy’s cloud takes Pro, at $12 a person each month when you pay for a year. Notion Plus is $10. The timeline needs Pro too, and forms need at least a free cloud account.",
      "**You need a second copy of important work.** Lost or unsynced work is the most common problem in the bug reports we read. Export any page you couldn’t replace.",
      "**It’s awkward on an iPad.** There is an app, but people describe it as a stretched phone app. If you work mostly on a tablet, try it there before you move anything.",
    ],
  },
  headline: "How does AppFlowy feel next to Notion?",
  body: "If you know Notion, you can skip the tour. **In AppFlowy, pages nest in a sidebar on the left, and one page can mix pictures, checklists and tables.** AppFlowy opens straight to a page, with no sign-up.",
  result:
    "AppFlowy feels close enough to Notion that you can start planning right away.",
  snag: "Without an account, the timeline and forms are switched off in AppFlowy. In its cloud, the timeline needs Pro.",
  comparison: "Features",
  tradeoff:
    "AppFlowy gives you Notion’s mix of pages and tables on your own computer. You give up easy sharing with a team. The app is open source. The server that syncs and shares isn’t.",
  compatibility: {
    heading: "Can you bring your Notion pages into AppFlowy?",
    body: "Yes, in one of two ways. Without an account, AppFlowy opens the Markdown and CSV files in a Notion export once you unzip it. **AppFlowy’s cloud takes the whole export and builds a new workspace from it**, and its free plan holds 100 MB. We tried the first way with files we made in Notion’s layout, and every date landed a day early on our Mac, set to US Pacific time.",
    evidence: {
      label: "How to move from Notion to AppFlowy’s cloud",
      href: "https://docs.appflowy.io/docs/guides/import-from-notion",
    },
  },
  takeaway:
    "**Switch to AppFlowy if you love how Notion works, mostly use it alone at a desk, and want your notes on your own computer.** Stay with Notion if a team shares your workspace. If you work from an iPad, neither app gets good reports there.",
  feedback:
    "AppFlowy has no overall grade yet, because its speed hasn’t been measured. There isn’t enough feedback in any one place to grade that either.",
  original: "notion",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "tables-boards-and-calendars-in-appflowy",
      heading: "Can one AppFlowy table be a board and a calendar too?",
      body: "Yes, and this is the best reason to choose it. We made a table of eight prints in AppFlowy, then added a board from the menu beside it. **It’s the same list, seen another way.** Our loan dates went onto a calendar just as easily, though each one landed a day early, as you’ll see below. If you plan on a timeline in Notion, you’ll have to pay for one here: in AppFlowy’s cloud it comes with Pro.",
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
    {
      kind: "images",
      id: "moving-dates-and-pictures-to-appflowy",
      heading: "Will my dates and pictures survive the move to AppFlowy?",
      body: "This is where AppFlowy struggles. It recognized our dates, amounts, checkboxes and links, and turned repeated words into colored tags. **But every date we brought in landed a day early.** Our Mac was set to US Pacific time, and yours may behave differently. Pictures stored in a folder beside the page, the way Notion exports them, never appeared. Import one small table first and check every date in it against Notion before you move the rest.",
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
        "Files we wrote ourselves in the layout Notion uses, not a real Notion export",
      ],
    },
    {
      kind: "images",
      id: "getting-work-out-of-appflowy",
      heading: "Can you get your work out of AppFlowy again?",
      body: "Yes. The Export button sits at the top of every AppFlowy page. **Choose PDF, a web page or Markdown.** Our Markdown file came with its pictures in a folder beside it. A table saves as PDF or CSV. A PDF that includes the pages inside a page needs AppFlowy Pro. You do this one page at a time. The Export Markdown mod in our Store can save a whole workspace at once, without its attachments and databases.",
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
  ],
  questions: [
    [
      "Is AppFlowy really free?",
      "On your own computer, yes, with no account. Its cloud has a free plan for one person. In that cloud, adding members or publishing pages needs AppFlowy Pro, at $12 a person each month paid yearly. Notion Plus is $10.",
      "AppFlowy pricing",
      "https://appflowy.com/pricing",
    ],
    [
      "Can AppFlowy import from Notion?",
      "Yes. AppFlowy opens Notion’s Markdown and CSV files on your computer, or its cloud takes the whole export. Check your dates and pictures afterwards.",
      "Moving from Notion to AppFlowy’s cloud",
      "https://docs.appflowy.io/docs/guides/import-from-notion",
    ],
    [
      "Does AppFlowy work without the internet?",
      "Yes. Without an account, everything you make in AppFlowy stays on your computer. You need a connection only to sync or share.",
      "AppFlowy on GitHub",
      "https://github.com/AppFlowy-IO/AppFlowy",
    ],
    [
      "Does AppFlowy work on iPhone and iPad?",
      "Yes, and on Android. On an iPad, people say AppFlowy looks like an enlarged phone app.",
      "AppFlowy’s iPhone and iPad reviews",
      "https://apps.apple.com/us/app/id6457261352?see-all=reviews",
    ],
    [
      "Does AppFlowy have formulas and linked tables?",
      "Yes. Links between tables came first, and formulas arrived in AppFlowy 0.14.5 in September 2026. We didn’t test either.",
      "AppFlowy 0.14.5, which added formulas",
      "https://github.com/AppFlowy-IO/AppFlowy/releases/tag/0.14.5",
    ],
  ],
  reports: [
    {
      name: "Notion",
      love: "**Notion keeps everything in one linked place.** People love how far its databases bend, and that a whole team can work in it.",
      miss: "**Notion’s phone app draws the most complaints**, then slow pages, then AI features people didn’t ask for. AppFlowy has AI too, so switching won’t end that.",
      quotes: [
        {
          text: "Notion is so good to me, and it gets better every year. It's also easy & intuitive. And free.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/breadsticc.art/post/3macqh2gscc2s",
        },
        {
          text: "The lag when typing has become incredibly slow. From what I can tell, I'm not alone in finding Notion painfully slow.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/cruftbox.com/post/3mkljptoedc22",
        },
        {
          text: "It was great before they put all their AI features front and center.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
        },
        {
          text: "Limiting our blocks now on the free plan, huh? Time to move on to another app, then. I suggest Obsidian.",
          source: "App Store (iPhone and iPad), 2026",
          href: "https://apps.apple.com/us/app/id1232780281?see-all=reviews",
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
      "Notion’s free plan takes ten guests and limits how much you can add. AppFlowy’s free cloud plan is for one person, and its free server takes one person and up to three guests.",
    comments: "",
    calendar: "",
    history: "Both keep seven days in their free cloud plans.",
  },
  method: [
    [
      "We used AppFlowy 0.15.3 on a Mac in December 2026, without an account. We brought in two Markdown pages and three CSV files that we wrote ourselves, made a board and a calendar, then saved pages and tables in each format. We didn’t sign in to AppFlowy’s cloud or to Notion. What we say about those comes from their makers’ pages and the people who use them.",
    ],
    [
      "The exhibition is a sample plan with made-up rooms, dates and amounts. The prints are real works by Katsushika Hokusai, from ",
      {
        text: "The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
      ".",
    ],
  ],
};
