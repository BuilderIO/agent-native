import { marktextExport, marktextHandle } from "../clips";
import type { AppGuide } from "../types";
import { typoraPerformance } from "../typora-zettlr-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const marktext: AppGuide = {
  id: "marktext",
  name: "MarkText",
  path: "/apps/reviews/marktext/",
  quickTake:
    "Choose **MarkText** for notes that show formatting as you type. macOS may block the unsigned download.",
  title: "MarkText review: can a free app replace Typora in 2027?",
  description:
    "MarkText is a free, open-source Markdown editor that formats your writing in place, like Typora. It suits simple notes, but check tables before you save, and its Mac download is rejected by Mac checks.",
  intro:
    "MarkText is a free Markdown editor that works much like Typora, for people who want **that clean-page writing without paying**. It is being updated again after a four-year gap.",
  verdict: {
    intro:
      "**MarkText** can lose text when saving a table with a vertical bar inside a cell. Make a copy first.",
    good: [
      "**Simple notes look finished as you write.** Headings, bold text, links and lists turn into finished text as you type. Put your cursor back on a word and its symbols return.",
      "**Code, formulas and diagrams appear in the page.** You see colored code, equations and flowcharts right in the document.",
      "**It costs nothing, and it is being updated again.** After more than four years without a release, new versions have been coming since May 2026; Typora costs $14.99 once, before tax.",
    ],
    bad: [
      "**Make a copy before editing a table with a | inside a cell.** Saving one file lost about 8,000 words across 212 rows. Switching to source view (Ctrl+E) before editing kept the text.",
      "**Your Mac may block it at first.** The Mac download is unsigned, so macOS may refuse to open it until you allow it.",
      "**Pasted table rows and exported pictures can break.** Tab-separated text pasted into a table collapsed rows into a single cell, and an exported web page linked to a picture on our own computer.",
    ],
  },
  edition: "Tested December 2026 on Linux, with speed timed on a Mac",
  speed: "Timed on a Mac against Typora and Zettlr.",
  performanceText: typoraPerformance,
  performance:
    "**MarkText saved a whole book as a PDF fastest of the three editors we timed on a Mac, but was slowest to open it and to cut most of it and save.** Typora opened it fastest, and Zettlr cut and saved it fastest.",
  choice: "A free, open-source Typora alternative for Markdown editing",
  reason:
    "You write on one clean page and the Markdown symbols disappear as you type. **It’s free, open source and being updated again.**",
  window: {
    src: "/store-preview/guides/marktext/nord-marktext.webp",
    width: 1920,
    height: 1200,
    alt: "MarkText in a dark theme with three files open in tabs and the Passage report page beside its table of contents",
  },
  slides: [
    {
      src: "/store-preview/guides/marktext/equations-marktext.webp",
      alt: "MarkText showing two equations in a chapter about how far light can travel",
      width: 2880,
      height: 1800,
    },
  ],
  originalLead: "/store-preview/guides/typora/official-typora.webp",
  hideOriginalGallery: true,
  headline: "Is MarkText really like Typora?",
  body: "It’s built on the same idea. **You type on one page, and the Markdown turns into finished text where it stands.**\n\nBoth apps can dim everything but the part you’re writing. One person who had paid for Typora called MarkText “maybe 85% there” in 2022.",
  result:
    "MarkText puts open files in tabs across the top and your folder down the side. You can keep several folders in the same window.",
  snag: "If you share those files through Git, check what changed before you send them on. MarkText can rewrite spacing outside the paragraph you edited.",
  comparison: "Features",
  tradeoff:
    "MarkText gives you Typora’s way of writing for free and **can open several folders in one window**. Our Mac accepted Typora but blocked the unsigned MarkText download.\n\nMarkText also sometimes changes text or spacing outside the part you edited.",
  compatibility: {
    heading: "Can MarkText open my Typora files?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try it on copies first, and keep wide tables in source view until you trust a save.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Markdown files (shared with Typora)",
          cells: [
            { status: "partial", text: "8 of 18 passed on Linux" },
            "There’s nothing to convert, but MarkText can change text outside the part you edit. MarkText handled eight of the 18 public files correctly on Linux. Typora handled seven on a Mac.",
          ],
        },
        {
          app: "Wide table rows",
          cells: [
            { status: "missing", text: "Extra cells lost on save" },
            "Saving after a title change **erased cells beyond the last column heading**. Undo didn’t bring them back.",
          ],
        },
        {
          app: "Typora theme",
          cells: [
            { status: "missing", text: "Does not carry over" },
            "Your Typora theme stays behind. Pick a MarkText theme instead.",
          ],
        },
      ],
    },
    body: "**Keep pictures beside your files so links still work**, and choose where pasted pictures go in settings. Some extras, such as footnotes and highlights, are off until you turn them on in the Markdown preferences.",
    evidence: {
      label: "MarkText’s guide to Markdown",
      href: "https://marktext.me/docs/markdown-syntax",
    },
  },
  takeaway:
    "**Try MarkText for simple notes if you want Typora’s way of writing for free.** If you already use Typora on a Mac, we’d stay with it.\n\nOur Mac accepted Typora but blocked the unsigned MarkText download. We used Linux for the editing checks.\n\n**Wide tables can lose text on save in either app.** On a Mac, Typora also lost extra cells in rows wider than their headings when we edited the table and saved.\n\nEditing a paragraph below it left the cells alone.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "tables-in-marktext",
      heading: "Can I edit a table without typing Markdown?",
      body: "**Yes for tables you make yourself, less so for ones you paste.** You choose the table’s size and type straight into the cells, with no Markdown symbols showing, and you can drag rows and columns into a new order. For a row, hover just outside the table’s right edge, hold the handle there briefly, then drag. In our Linux test, that moved the Menu cards row above Poster run, and back again.\n\nPasted tab-separated text can land in a single cell, so check a pasted table before relying on it. Typora also lets you pick a size and type in the cells, so tables aren’t a reason to switch.",
      images: [
        {
          label: "MarkText, two tables in a passage report",
          src: "/store-preview/guides/marktext/tables-marktext.webp",
          alt: "MarkText showing two tables in a passage report, with no Markdown symbols",
        },
      ],
      credit: [
        {
          text: "MarkText’s editing guide",
          href: "https://marktext.me/docs/editing",
        },
        "Original screen recording of MarkText 0.24.0 on Linux with a fictional print shop table.",
      ],
      clip: marktextHandle,
    },
    {
      kind: "images",
      id: "folders-in-marktext",
      heading: "Can I keep a whole folder of notes in MarkText?",
      body: "**Open a folder and its files sit beside your page, ready to search all at once.** Click a match to open its file.\n\nFiles open in tabs, and the newest version lets you add more than one folder to a window. Like Typora, it doesn’t have links between notes written as [[note name]]. People have been asking for them in both apps for years, so for notes that link to each other, look at Zettlr.",
      images: [
        {
          label: "MarkText",
          src: "/store-preview/guides/marktext/search-marktext.webp",
          alt: "MarkText folder search listing matches for the word light in four files, beside the open Beacon log page",
          width: 1920,
          height: 1200,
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
      body: "**MarkText can export a long book as a PDF, but it leaves out page numbers.** On Linux, the exported text matched the book letter for letter. On a Mac, we used a copy built from source. The first eight and last four pages of its 592-page PDF had clean headings and paragraphs, with no text cut off.\n\nChoose Typora if you need page numbers. Both editors need a free helper called Pandoc for Word files. In MarkText, turn on Enable Pandoc conversion under Preferences → Images & export, then choose File → Convert with Pandoc → Word (.docx). Our Word file kept both heading levels, the paragraph and the three bullet points. We haven’t tested Word export in Typora.",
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
      clip: marktextExport,
    },
    {
      kind: "images",
      id: "files-in-marktext",
      heading: "Can I lose unsaved edits when I close MarkText?",
      body: "**Save everything before you update from 0.23.** Versions up to 0.23 could close without asking you to save, so unsaved text from the old version will not come back by itself in the new one.\n\nPeople have reported losing whole edits that way, one person twice, even though the text usually came back the next time MarkText opened. The developers say version 0.24 now asks before closing.\n\nOur unsaved heading came back once after a forced quit, but auto save is off until you turn it on, and text from the old version may still sit in a file it left on your computer.\n\nChanging one line can alter blank lines and spacing elsewhere. That is a nuisance if you share files through Git, where every change is recorded.\n\n**Tables carry a bigger risk.** A file with a | inside a cell can lose the ends of its rows on save: one lost about 8,000 words across 212 rows, another lost two rows.\n\nThe text was already gone when the file opened, and saving removed it for good. Editing in source view (Ctrl+E) first kept the text.",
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
      "We used MarkText 0.24.0 on Linux in December 2026. Our only Mac check inside MarkText was a PDF export from a copy we built from source.",
    ],
    [
      "On Linux we wrote and changed sample notes, tried colored code, equations and a flowchart, made a table, pasted a picture, searched a folder and saved a web page. We also opened 20 public files from open-source projects, added two words to each title, saved them and used a command-line tool to compare every line.",
    ],
    [
      "We edited 20 files but count 18. Two are Chinese and Arabic translations of another one, an introduction to Vue. One of the 18 is only a short footnote sample.",
    ],
    [
      "A file passed if it looked right in MarkText and the saved copy opened in Typora with our edit in place and no new problems. We also opened each original in Typora, changed its first heading, saved it and opened it again. We counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text.",
    ],
    [
      "AI models judged our screenshots. We settled how to treat those pictures, settings and marks after the first round, then had other AI models judge the affected file again in MarkText and Typora, without seeing the earlier results. For the copy saved by MarkText and opened again in Typora, we counted only what had changed.",
    ],
    [
      "On a separate Mac, we used MarkText 0.24.0 with Pandoc 3.15 to export a short Markdown file. We checked the document structure inside the .docx file for heading styles, paragraph text and list numbering. We didn’t check the layout in Word. In a separate MarkText 0.24.0 Linux run, we moved one table row up and dragged it back, and we did not test dragging columns. We checked the text of the Linux PDF. For the layout check, we built MarkText 0.24.0 from source because the official Mac download opened no window. We inspected 12 of 592 pages. The book contained no pictures, tables or code. The spelling check marked neither of our two misspellings, and we couldn’t find out why, so try it on your own computer before you rely on it.",
    ],
    [
      "We saw the missing table text ourselves, twice. What we say about unsaved edits lost in earlier versions comes from its users and its developers. The rest comes from MarkText’s guides, its code, its public bug reports and what people wrote on Hacker News. We reopened the saved copies in Typora 1.14.18 on a Mac in December 2026. In Typora’s free trial, we tried four small files with extra cells in a table. Typing in the table and saving removed those cells. Editing a paragraph below it left them alone.",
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
      "Yes, again. After a gap from March 2022 to May 2026, releases resumed, the latest in December 2026.",
      "MarkText’s releases",
      "https://github.com/marktext/marktext/releases",
    ],
    [
      "Can I open MarkText on a Mac?",
      "Our Mac blocked the unsigned download. We could use MarkText on Linux and export a PDF on a Mac with a copy built from source.",
      "MarkText 0.24.0 release notes",
      "https://github.com/marktext/marktext/releases/tag/v0.24.0",
    ],
    [
      "Can MarkText handle long documents?",
      "We haven’t measured long documents ourselves. Its makers say recent releases speed up large files, but one user still reports freezes while scrolling.",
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
      love: "**Writing in MarkText.** One person uses it daily for notes in a folder synced with Git.",
      miss: "In 2021 one person called MarkText “rather buggy” and said it had lost their data. The older complaint that nobody was updating it no longer holds.",
      quotes: [
        {
          text: "MarkText 0.21.1 is a huge step forward, thank you! I use it daily for note-taking on a Git-synced folder of Markdown files.",
          emphasis: "I use it daily for note-taking",
          source: "GitHub, 2026",
          href: "https://github.com/marktext/marktext/issues/5696",
        },
        {
          text: "Mark Text is rather buggy and has frustrated me too many times with lost data to recommend it.",
          emphasis: "frustrated me too many times with lost data",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=29703314",
        },
      ],
    },
  ],
  notes: {
    "mac-check":
      "A Mac’s own command-line check accepted Typora and rejected MarkText. Its Mac build is unsigned.",
    slides: "Typora needs a free helper called Pandoc for this.",
    citations:
      "Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it. We found no link to a reference manager in MarkText, and a request for citations is still open.",
    "one-document":
      "People have asked for this in both apps, and the requests are still open.",
    "daily-count":
      "Both count the words in a document. We found no daily total in MarkText’s code, and Typora has none built in either: its guide lists only document counts. Its makers’ Writing Stats add-on counts the words you write each day, but it needs the Typora 2.0 beta.",
    "format-in-place":
      "Both format your writing as you type. Some symbols stay visible, and others come back when you edit that part of the page.",
    tables:
      "MarkText can lose text from table rows wider than their headings. When we pasted two rows of tab-separated text, everything landed in one cell.",
    "export-word":
      "Both need a free helper called Pandoc. In MarkText, you also switch on its menu in the settings.",
    "export-pdf":
      "Typora can add page numbers. MarkText has no setting for them.",
    footnotes: "In MarkText, you turn them on in its Markdown preferences.",
    diagrams:
      "MarkText sends one kind, PlantUML, to a server on the web to be drawn. You can choose the server.",
    themes: "MarkText lists 33 themes.",
    phone: "Both are for computers only.",
  },
};
