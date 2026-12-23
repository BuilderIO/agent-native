import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const marktext: AppGuide = {
  id: "marktext",
  name: "MarkText",
  path: "/apps/reviews/marktext/",
  title: "MarkText review: can a free app replace Typora in 2027?",
  description:
    "MarkText is a free, open-source Markdown editor that formats your writing in place, like Typora. See how its tables, folders and exports compare with Typora’s, what can change in your files when you edit them, and what to know before you open it on a Mac.",
  intro:
    "MarkText is a free Markdown editor for Mac, Windows and Linux that works much like Typora. After four quiet years, it’s being updated again.",
  verdict: {
    intro:
      "MarkText gives you Typora’s idea for free. You write on one page, and many of the Markdown symbols disappear as you type. **It’s a pleasant place to write, but it can change parts of a file you never touched.** We used MarkText on Linux. We didn’t open the Mac version.",
    good: [
      "**Simple notes look finished as you write.** Headings, bold text, links and lists turned into finished text as we typed them. Put your cursor back on a word and its symbols return.",
      "**Code, formulas and diagrams appear in the page.** Colored code, equations and a flowchart all showed up right in the document.",
      "**It costs nothing, and it’s being updated again.** New versions have been coming out since May 2026, after more than four years without one. Typora costs $14.99 once, before tax.",
    ],
    bad: [
      "**It can lose table text without warning.** On Linux, MarkText 0.24.0 hid extra cells in table rows wider than their headings. Changing only the title on the formatted page and saving erased them, and Undo didn’t bring them back. On Linux, we kept the text by switching to source view with Ctrl+E before editing and saving.",
      "**Your Mac may block it at first.** MarkText’s release notes say the Mac download is unsigned. A Mac’s command-line check rejected our copy.",
      "**Check what you paste and export.** Rows of text we pasted into a table all landed in one cell. A command-line check of a web page we saved on Linux found a picture link pointing to our own computer.",
    ],
  },
  edition:
    "Tested December 2026 · MarkText 0.24.0 on Linux. We haven’t opened it on a Mac",
  choice: "A free, open-source editor built on Typora’s idea",
  reason:
    "MarkText suits people who want Typora’s single, clean page without paying for it. **It’s free, open source and being updated again.**",
  window: {
    src: "/store-preview/guides/marktext/coast-marktext.webp",
    width: 1920,
    height: 1200,
    alt: "MarkText with a short report about a stretch of coast, with a painted picture, headings and a short list",
  },
  slides: [
    {
      src: "/store-preview/guides/marktext/nord-marktext.webp",
      alt: "MarkText in a dark blue theme, with an outline beside the page",
      caption: "MarkText on Linux in Nord, one of its dark themes.",
    },
    {
      src: "/store-preview/guides/marktext/focus-marktext.webp",
      alt: "MarkText with one line bright and the rest of the page dimmed",
      caption:
        "MarkText’s focus mode fades everything but the paragraph you’re on.",
      source: "https://github.com/marktext/marktext",
      width: 1007,
      height: 444,
    },
  ],
  originalLead: "/store-preview/guides/typora/plan-typora.webp",
  headline: "Is MarkText really like Typora?",
  body: "It’s built on the same idea. **You type on one page, and the Markdown turns into finished text where it stands.** Put your cursor on a word and its symbols come back so you can edit them. That’s how it went when we typed headings, bold text, links and lists on Linux. Both apps can dim everything but the part you’re writing. One person who had paid for Typora called MarkText “maybe 85% there” in 2022.",
  result:
    "MarkText shows a finished page, with the picture and headings in place.",
  snag: "MarkText went more than four years without a finished release, from March 2022 to May 2026. Updates now come quickly, and some have brought new problems with them.",
  comparison: "Features",
  tradeoff:
    "MarkText costs nothing and gives you Typora’s way of writing, and it can open several folders in one window. A Mac’s command-line check accepted Typora and rejected MarkText. MarkText also sometimes changes text or spacing outside the part you edited.",
  compatibility: {
    heading: "Can MarkText open my Typora files?",
    body: "Yes. Both apps save ordinary Markdown files in your own folders, so there’s nothing to convert. **Try it on a copy first, because MarkText can change more of a file than you did.** On Linux, MarkText lost text from tables when we changed only a heading and saved the file. Some extras are off until you turn them on in MarkText’s Markdown preferences, including footnotes, highlights, superscript and GitHub-style callouts. Keep pictures in the same place beside your files, so the links still work. New ones you paste go to MarkText’s own folder unless you choose one beside your notes in the settings. Your Typora theme stays behind.",
    evidence: {
      label: "MarkText’s guide to Markdown",
      href: "https://marktext.me/docs/markdown-syntax",
    },
  },
  takeaway:
    "**Try MarkText if you want Typora’s page for free, or want an app whose code anyone can check.** Start with copies of your files. Think twice if you share files through Git, keep complicated tables or write very long documents. Typora can lose table text too. In separate tests on a Mac, we typed in tables whose rows had more cells than their headings. The extra cells were gone after saving. Stay with Typora if you’d rather not clear a security warning on your Mac.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "tables-in-marktext",
      heading: "Can MarkText edit tables without the symbols?",
      body: "Yes. **You pick how many rows and columns you want, then type in the cells.** We made one that way, filled it with the Tab key and added a row. Its guide says you can also drag rows and columns into a new order. Pasting is weaker. When we pasted rows of plain text with tabs between the values, they all landed in one cell. Typora’s table guide also shows how to pick a size and type in the cells.",
      images: [
        {
          label: "MarkText on Linux, tables of water depths and currents",
          src: "/store-preview/guides/marktext/ctable-marktext.webp",
          alt: "MarkText with a table of water depths at four places and another of tidal currents. One cell is being edited",
        },
        {
          label: "Typora, a table of prints",
          src: "/store-preview/guides/typora/table-typora.webp",
          alt: "Typora with a table of prints and no symbols showing",
        },
      ],
      credit: [
        {
          text: "MarkText’s editing guide",
          href: "https://marktext.me/docs/editing",
        },
        {
          text: "Prints by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/45434",
        },
      ],
    },
    {
      kind: "images",
      id: "folders-in-marktext",
      heading: "Can I keep a whole folder of notes in MarkText?",
      body: "Yes. **Open a folder and its files sit beside your page, ready to search all at once.** Our search for one word found eight matches in four files, and clicking one opened that file. Files open in tabs, and the newest version lets you add more than one folder to a window. Like Typora, it doesn’t have links between notes written as [[note name]]. People have been asking for them in both apps for years. For notes that link to each other, look at Zettlr.",
      images: [
        {
          label: "MarkText on Linux, one word found in four files",
          src: "/store-preview/guides/marktext/search-marktext.webp",
          alt: "MarkText with a folder search open. It lists matches for the word light in four files, beside the open page",
        },
      ],
      credit: [
        {
          text: "How folders work",
          href: "https://marktext.me/docs/basics",
        },
        {
          text: "The request for linked notes",
          href: "https://github.com/marktext/marktext/issues/2329",
        },
      ],
    },
    {
      kind: "images",
      id: "export-in-marktext",
      heading: "Can MarkText save a PDF or a Word document?",
      body: "Yes to both. **MarkText’s export guide lists three styles for PDFs and web pages.** Its settings guide explains how to turn on the menu for Pandoc, the free helper you need for Word documents. We saved a short report as a web page, checked its code with a command-line tool and found a link to a picture on our own computer, so check your pictures before you put one online. MarkText’s guide shows how to set the paper size, margins, header and footer. Its request for page numbers is still open. Typora’s export guide shows how to add them. We didn’t try Word files. Typora’s guide says it needs Pandoc for those too.",
      images: [],
      credit: [
        {
          text: "MarkText’s export guide",
          href: "https://marktext.me/docs/export",
        },
        {
          text: "The Pandoc setting",
          href: "https://marktext.me/docs/preferences",
        },
        {
          text: "The request for page numbers",
          href: "https://github.com/marktext/marktext/issues/1746",
        },
      ],
    },
    {
      kind: "images",
      id: "files-in-marktext",
      heading: "Will my files be safe in MarkText?",
      body: "Keep copies, because this is where MarkText struggles. **On Linux, we changed only the titles of Markdown files, but MarkText also changed blank lines and spacing elsewhere.** That’s a nuisance if you share files through Git, where every change is recorded. Two long technical files lost text. One lost the ends of 212 table rows, about 8,000 words, and the other lost the ends of two. It happened again when we repeated it. Both had the | sign inside a cell. That sign normally separates columns. Both are guides for programmers that mix that sign with code. In both files, the ends were already missing from MarkText’s page when we opened them. Changing the title was enough to remove them from both files. On Linux, we kept the text by switching to source view with Ctrl+E before editing and saving. MarkText has lost whole edits, too. Versions up to 0.23 could close without asking you to save. The text usually came back the next time, but one person reported losing it twice. The developers say version 0.24 now asks. On Linux, we used a command-line tool to force MarkText 0.24.0 to quit. Our unsaved heading was back when we reopened it. Save everything before you update from 0.23, because the new version won’t bring back unsaved text by itself. It may still be in a file the old version left on your computer. Auto save is off until you turn it on.",
      images: [
        {
          label:
            "MarkText on Linux, an unsaved heading back after a forced quit",
          src: "/store-preview/guides/marktext/restored-marktext.webp",
          alt: "MarkText after a restart, with a changed heading and a dot that marks unsaved work",
        },
      ],
      credit: [
        {
          text: "The report about spacing",
          href: "https://github.com/marktext/marktext/issues/2189",
        },
        {
          text: "Closing without asking",
          href: "https://github.com/marktext/marktext/issues/5596",
        },
        {
          text: "What the 0.24 update drops",
          href: "https://github.com/marktext/marktext/issues/6183",
        },
      ],
    },
  ],
  method: [
    [
      "We used MarkText 0.24.0 on Linux (Debian 13) in December 2026. A Mac’s command-line check rejected the download, so we didn’t open MarkText there. It may look or behave a little differently there.",
    ],
    [
      "On Linux we wrote and changed sample notes, tried colored code, equations and a flowchart, made a table, pasted a picture, searched a folder and saved a web page. We also opened 20 public files from open-source projects, added two words to each title, saved them and used a command-line tool to compare every line. We edited 20 files but count 18. Two are Chinese and Arabic translations of another one, an introduction to Vue. One of the 18 is only a short footnote sample. A file passed if it looked right in MarkText and the saved copy opened in Typora with our edit in place and no new problems. We also opened each original in Typora, changed its first heading, saved it and opened it again. We counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text. AI models judged our screenshots. We settled how to treat those pictures, settings and marks after the first round, then had other AI models judge the affected file again in MarkText and Typora, without seeing the earlier results. For the copy saved by MarkText and opened again in Typora, we counted only what had changed. We have no results of our own for PDFs or Word documents, and we didn’t drag table rows. What we say about PDFs comes from MarkText’s guide. The spelling check marked neither of our two misspellings, and we couldn’t find out why, so try it on your own computer before you rely on it.",
    ],
    [
      "We saw the missing table text ourselves, twice. What we say about unsaved edits lost in earlier versions comes from its users and its developers. The rest comes from MarkText’s guides, its code, its public bug reports and what people wrote on Hacker News. The focus mode picture is its maker’s and shows an older version. We reopened the saved copies in Typora 1.14.18 on a Mac in December 2026. In Typora’s free trial, we tried four small files with extra cells in a table. Typing in the table and saving removed those cells. Editing a paragraph below it left them alone.",
    ],
    [
      "The report about the coast is made up, and so is its picture. The exhibition is a sample plan. The prints are real works by Katsushika Hokusai, from ",
      {
        text: "The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
      ".",
    ],
  ],
  questions: [
    [
      "Is MarkText free?",
      "Yes. It’s free and open source, with no paid version. Typora costs $14.99 once, before tax, after a free 15-day trial.",
      "MarkText on GitHub",
      "https://github.com/marktext/marktext",
    ],
    [
      "Is MarkText still being updated?",
      "Yes, again. There was no finished release between March 2022 and May 2026. Version 0.24 came out on December 1, 2026.",
      "MarkText’s releases",
      "https://github.com/marktext/marktext/releases",
    ],
    [
      "Can I open MarkText on a Mac?",
      "MarkText offers a Mac version, but its release notes say the download is unsigned. A Mac’s own command-line check rejected our copy. We left that protection on and tested MarkText on Linux.",
      "MarkText 0.24.0 release notes",
      "https://github.com/marktext/marktext/releases/tag/v0.24.0",
    ],
    [
      "Can MarkText handle long documents?",
      "We haven’t measured its speed with them. Version 0.24 includes work to speed up large files, but someone using it still reports freezes while scrolling one.",
      "The report about scrolling",
      "https://github.com/marktext/marktext/issues/6247",
    ],
    [
      "Does MarkText have a phone app?",
      "No. It runs on Mac, Windows and Linux. Your notes are ordinary files, so you can open them in another app on your phone if you sync the folder.",
      "MarkText on GitHub",
      "https://github.com/marktext/marktext",
    ],
  ],
  reports: [
    {
      name: "MarkText",
      love: "**Writing in MarkText.** One person who switches between VS Code and MarkText says it does the job perfectly.",
      miss: "In 2021 one person called MarkText “rather buggy” and said it had lost their data. The older complaint that nobody was updating it no longer holds.",
      quotes: [
        {
          text: "I switch between VS Code and MarkText. It does the job perfectly.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44097718",
        },
        {
          text: "Mark Text is rather buggy and has frustrated me too many times with lost data to recommend it.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=29703314",
        },
      ],
    },
  ],
  notes: {
    "mac-check":
      "A Mac’s own command-line check accepted Typora and rejected MarkText. MarkText’s release notes say the Mac build is unsigned.",
    slides: "Typora needs a free helper called Pandoc for this.",
    citations:
      "Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it. We found no link to a reference manager in MarkText 0.24.0, and a request for citations is still open.",
    "one-document":
      "People have asked for this in both apps, and the requests are still open.",
    "daily-count":
      "Both count the words in a document. We found no daily total in MarkText 0.24.0’s code. Typora’s guide doesn’t mention one, and its code isn’t public, so we can’t rule it out.",
    "format-in-place":
      "Both format your writing as you type. Some symbols stay visible, and others come back when you edit that part of the page.",
    tables:
      "MarkText can lose text from table rows wider than their headings. When we pasted two rows of tab-separated text into it, everything landed in one cell.",
    "export-word":
      "Both need a free helper called Pandoc. In MarkText, you also switch on its menu in the settings.",
    "export-pdf":
      "Typora can add page numbers. MarkText has no setting for them.",
    footnotes: "In MarkText, you turn them on in its Markdown preferences.",
    diagrams:
      "MarkText sends one kind, PlantUML, to a server on the web to be drawn. You can choose the server.",
    themes: "MarkText’s guide lists 33 themes. We tried Nord on Linux.",
    phone: "Both are for computers only.",
  },
};
