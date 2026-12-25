import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zettlr: AppGuide = {
  id: "zettlr",
  name: "Zettlr",
  path: "/apps/reviews/zettlr/",
  title:
    "Zettlr review: is it a good free Typora alternative for long writing in 2027?",
  description:
    "Zettlr is a free, open-source writing app for papers, theses and books, with citations, chapters and linked notes in one place. Before you export to Word or PDF, check what it does to linked note names.",
  intro:
    "Zettlr is a free Markdown editor for longer work, with tools for citations, chapters, linked notes and Word files.",
  verdict: {
    intro:
      "Zettlr suits theses, papers and books, and it’s free, with sources, chapters and notes in one place. **Turn on autosave before you start, because it’s off at first.** If you link notes to each other, check the finished document before you send it. Zettlr’s code shows that the default export settings remove both the links and the names.",
    good: [
      "**Citing a source takes a few letters.** Type @ and part of a name, pick the book, and Zettlr builds the list of references. Zettlr’s guide shows how to use a library saved from Zotero. Typora has no Zotero link of its own.",
      "**Separate chapters become one document.** Its guide says you put them in a project, choose their order and save them all as one file.",
      "**It left our files alone.** We edited headings and saved the files on Linux; nothing else in them changed. They stay ordinary Markdown, so you can still open them in Typora.",
    ],
    bad: [
      "**Autosave is off at first.** A forced quit on Linux lost our unsaved sentence. Turn autosave on before you write anything.",
      "**Linked names can vanish from your finished document.** Zettlr’s code shows that its default settings remove links written as [[note name]] completely when you export. The settings also have a choice called “Unlink internal links”. Read the finished document before you send it.",
      "**A print layout takes extra setup.** Zettlr’s guide recommends a separate program called LaTeX for a PDF laid out like a printed paper.",
    ],
  },
  edition: "Tested December 2026 · Zettlr 4.11.1 · On a Mac and on Linux",
  choice: "The free app for papers, theses and books",
  reason:
    "Zettlr keeps notes, sources and chapters in one place for free. **For a thesis, paper or book, that covers citations, linked notes and exporting the whole thing as one document.**",
  window: {
    src: "/store-preview/guides/typora/intro-zettlr.webp",
    width: 1920,
    height: 1200,
    alt: "Zettlr with a chapter about Hokusai open, its files on the left and its headings on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/typora/search-zettlr.webp",
      alt: "Zettlr with a search for the word mountain, showing six matches in four chapters",
    },
    {
      src: "/store-preview/guides/zettlr/stations-zettlr.webp",
      alt: "Zettlr with a chapter open, showing a table of water levels at five places",
    },
    {
      src: "/store-preview/guides/zettlr/transect-zettlr.webp",
      alt: "Zettlr with a drawing, a diagram and a ring that shows 46 of 50 words written",
    },
  ],
  originalLead: "/store-preview/guides/typora/plan-typora.webp",
  headline: "How does Zettlr feel next to Typora?",
  body: "The page itself is familiar. **Zettlr shows headings, pictures and tables as you type, but some symbols stay visible and some tables appear as plain text.** What’s around the page is different. Zettlr can show your files on one side, an outline on the other and a row of buttons on top. It has a distraction-free mode for when you want them gone. Typora leaves you nearly alone with your words from the start.",
  result:
    "Writing in Zettlr feels much like Typora. Finding your way around takes longer.",
  snag: "Zettlr asks more of you. There are panels to learn, autosave starts off, and you have to check what an export does to linked notes.",
  comparison: "Features",
  tradeoff:
    "Zettlr costs nothing, and it handles citations, whole books and linked notes. You give up some of Typora’s calm, and you’ll spend longer setting it up.",
  compatibility: {
    heading: "Can Zettlr open my Typora files?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Read the finished document before you send it, especially anywhere a linked note’s name belongs in a sentence.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Typora Markdown folder",
          cells: [
            { status: "partial", text: "3 of 18 passed on Linux" },
            "Both use ordinary Markdown files, so there’s nothing to convert, and Typora can still open them. In our Linux test, 3 of 18 public files passed in Zettlr. Typora itself got 7 of those 18 right. Your Typora theme stays behind.",
          ],
        },
        {
          app: "HTML <img> picture sizing in a file",
          cells: [
            { status: "partial", text: "Shown as code on Linux" },
            "Zettlr’s guide says such code doesn’t work in a Word document or a PDF. Rewrite it as an ordinary Markdown picture and keep all pictures where they are beside your text.",
          ],
        },
        {
          app: "Linked notes ([[note name]]) exported to Word/PDF",
          cells: [
            { status: "missing", text: "Defaults remove links and names" },
            "Zettlr’s code shows that its default settings remove links written as [[note name]] completely when you export.",
          ],
        },
      ],
    },
    body: "**Look over your pictures, tables, formulas and diagrams before you switch.** On Linux, Zettlr showed some tables as plain text, and in one file a diagram was also missing or drawn over its neighbor. Neither app syncs by itself, so keep your folder in Dropbox or iCloud if you use two computers.",
    evidence: {
      label: "Zettlr’s guide to workspaces",
      href: "https://docs.zettlr.com/en/first-time-users/workspaces.html",
    },
  },
  takeaway:
    "**Choose Zettlr if you’re writing a thesis, a paper or a book, or you keep notes that refer to each other.** Stay with Typora if you mostly write single pages and want as little on the screen as possible.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "citations-in-zettlr",
      heading: "Does Zettlr work with Zotero?",
      body: "Yes. **Zettlr’s guide shows how to save your Zotero library to a file and get suggestions as you type.** Zettlr lists the books you’ve cited beside your page. Its guide says the finished list appears when you export. A free Zotero add-on, Better BibTeX, can keep that file up to date if you choose “Keep updated” when you save it. We didn’t test Zotero itself. We made a file of three books and used that on Linux. Typing @ and part of a name brought up the book, and the Tab key added it. While you write, citations always look the same. Zettlr’s guide says the style your school or journal wants is applied when you export. Typora has no Zotero link of its own. People have made add-ons for that, which we haven’t tried.",
      images: [
        {
          label: "Zettlr on Linux, two books cited in a chapter",
          src: "/store-preview/guides/zettlr/citations-zettlr.webp",
          alt: "Zettlr with a chapter that cites two books, and the two books listed under References beside it",
        },
      ],
      credit: [
        {
          text: "How citations work",
          href: "https://docs.zettlr.com/en/editor/citations.html",
        },
        {
          text: "Setting up Zotero",
          href: "https://docs.zettlr.com/en/guides/reference-manager-integration.html",
        },
      ],
    },
    {
      kind: "images",
      id: "chapters-in-zettlr",
      heading: "Can Zettlr turn chapters into one document?",
      body: "Yes. **Turn a folder into a project, choose the files and their order, and Zettlr exports them as one document.** Here, the folder on the left holds the four chapters of our sample guide. The outline on the right covers just the open chapter. You can keep notes and drafts in the same folder and leave them out. If you add or rename a chapter later, you have to update the list yourself. People have asked for this in Typora, and the request is still open.",
      images: [
        {
          label: "A chapter open in Preview in Zettlr 4.11.1 on Linux",
          src: "/store-preview/guides/zettlr/chapter-zettlr.webp",
          alt: "Zettlr in Preview with four chapters on the left and the open chapter’s table of contents on the right",
          width: 2880,
          height: 1800,
        },
      ],
      credit: [
        {
          text: "How to set up a project in Zettlr",
          href: "https://docs.zettlr.com/en/file-manager/projects.html",
        },
      ],
    },
    {
      kind: "images",
      id: "notes-in-zettlr",
      heading: "Can I link and search my notes in Zettlr?",
      body: "Yes. **One search covers a whole folder and shows the words around each match.** Typora searches a folder too. Zettlr adds tags, a list of related notes and links written as [[note name]]. Its guide also describes a map of how notes connect, in the window called More statistics. Check those links when you export, though. Zettlr’s code shows that its default settings remove them completely, so a sentence that uses a note’s name can end up with a gap. The import and export settings also have a choice called “Unlink internal links”. The code says it removes only the brackets, but we haven’t tried it. Zettlr’s guide explains how to open an Obsidian folder. Close a file in Zettlr before you change it anywhere else. When we changed an open file in another program on Linux, its tab showed the new title but the page kept the old text until we opened it again. One person says Zettlr is “always crashing” when that happens.",
      images: [
        {
          label: "Zettlr, one search across four chapters",
          src: "/store-preview/guides/typora/search-zettlr.webp",
          alt: "Zettlr with a search for the word mountain, showing six matches in four chapters",
        },
      ],
      credit: [
        {
          text: "Red Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36490",
        },
        {
          text: "Storm below Mount Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36492",
        },
        {
          text: "Related notes",
          href: "https://docs.zettlr.com/en/sidebar/related-files.html",
        },
        {
          text: "The map of links",
          href: "https://docs.zettlr.com/en/pkms/graph.html",
        },
        {
          text: "What the default settings do to linked names",
          href: "https://github.com/Zettlr/Zettlr/blob/v4.11.1/source/app/service-providers/config/get-config-template.ts#L361",
        },
        {
          text: "The setting for linked names",
          href: "https://github.com/Zettlr/Zettlr/blob/v4.11.1/source/win-preferences/schema/import-export.ts#L80-L89",
        },
        {
          text: "Using Zettlr with Obsidian",
          href: "https://docs.zettlr.com/en/getting-started/migrating-from-obsidian.html",
        },
        {
          text: "Crashes when a file changes",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
      ],
    },
    {
      kind: "images",
      id: "learning-zettlr",
      heading: "Is Zettlr hard to learn?",
      body: "**It depends on what you want to export.** Zettlr’s guides say a web page, a Word document or a simple PDF needs nothing extra. For a PDF laid out like a printed paper, you usually install a free program called LaTeX. Turn on autosave in the settings before you start, because it’s off at first. Twice on Linux, a forced quit lost a new sentence. People report crashes too. One Mac user reported nine crashes in versions 4.7 and 4.8, some within 15 minutes of opening Zettlr. The last two, in October 2026, came while writing in a chapter with about 300 pictures. The report is still open. Zettlr didn’t crash on its own while we used it on Linux.",
      images: [
        {
          label: "Zettlr, the export window among its panels",
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export window open over a chapter, between the list of files and the outline",
        },
      ],
      credit: [
        {
          text: "Red Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36490",
        },
        {
          text: "Storm below Mount Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36492",
        },
        {
          text: "Setting up LaTeX",
          href: "https://docs.zettlr.com/en/getting-started/installing-latex.html",
        },
        {
          text: "The report of nine crashes",
          href: "https://github.com/Zettlr/Zettlr/issues/6505",
        },
      ],
    },
  ],
  method: [
    [
      "We used Zettlr 4.11.1 in December 2026, on a Mac and on Linux (Debian 13). On the Mac we opened a guide in four chapters, searched it and looked at the export window.",
    ],
    [
      "On Linux we wrote four short chapters, edited a table, cited books from a small file we made, and linked notes. We also tried a footnote, a formula, a diagram, the outline, two looks and the daily word count. The rest of the feature table comes from each app’s guides or code. We also forced Zettlr to quit twice. For the file check, we added two words to a heading in each of 20 public Markdown files, saved each one and compared the text by script. We didn’t edit the tables in those files. We edited 20 files but count 18. Two are Chinese and Arabic translations of another one, an introduction to Vue. One of the 18 is only a short footnote sample. A file passed if it looked right in Zettlr and the saved copy opened in Typora with our edit in place and no new problems. We also opened each original in Typora 1.14.18’s free trial on a Mac, changed its first heading, saved it and opened it again. We counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text. AI models judged our screenshots. We settled how to treat those pictures, settings and marks after the first round, then had other AI models judge the affected file again in Typora, without seeing the earlier results. In Zettlr, that file failed because HTML showed as text, so we didn’t judge it again. For the copy saved by Zettlr and opened again in Typora, we counted only what had changed. Linux can behave differently from a Mac, above all when Zettlr quits or another program changes a file.",
    ],
    [
      "We didn’t connect Zotero itself. We didn’t find the map of links that Zettlr’s guide describes. We have no results of our own for PDFs, web pages, Word files or slides saved from Zettlr. What we say about those comes from its guides and its code. Spelling suggestions worked, but we saw none for two sentences with wrong grammar. On a Mac we opened an exhibition plan in the free trial of Typora 1.14.18.",
    ],
  ],
  credits: [
    {
      text: "The chapters about the coast are made up. The exhibition is a sample. The prints are real works by Katsushika Hokusai.",
    },
    {
      text: "Prints: The Met’s Open Access collection",
      href: "https://www.metmuseum.org/art/collection/search/45434",
    },
  ],
  questions: [
    [
      "Is Zettlr free?",
      "Yes. It’s free and open source, with nothing held back. Typora costs $14.99 once, before tax, after a free 15-day trial.",
      "Zettlr on GitHub",
      "https://github.com/Zettlr/Zettlr",
    ],
    [
      "Is Zettlr still being updated?",
      "Yes, almost every month. Version 4.11.1 came out on December 11, 2026. It fixed a security hole, and so did 4.11.0, so keep Zettlr up to date. It no longer runs on macOS 12.",
      "Zettlr’s releases",
      "https://github.com/Zettlr/Zettlr/releases",
    ],
    [
      "Can Zettlr save a Word document?",
      "Yes. Zettlr’s guides say it can save Word files without extra software and turn them into Markdown too.",
      "Zettlr’s guide to Word files",
      "https://docs.zettlr.com/en/export/custom-templates.html",
    ],
    [
      "Can Zettlr open my Obsidian notes?",
      "Yes, by opening the same folder. Pictures linked Obsidian’s own way won’t show until you rewrite those links the standard way. A setting in Obsidian does that for new ones. Obsidian’s add-ons don’t carry over.",
      "Moving from Obsidian",
      "https://docs.zettlr.com/en/getting-started/migrating-from-obsidian.html",
    ],
    [
      "Does Zettlr work on a phone or tablet?",
      "No. It’s for Mac, Windows and Linux. Your notes are ordinary files, so you can open them in another app on your phone if you sync the folder.",
      "Zettlr’s downloads",
      "https://www.zettlr.com/download",
    ],
  ],
  reports: [
    {
      name: "Zettlr",
      love: "**Writing a thesis.** One person used Zettlr for an entire master’s thesis. Another switched from Typora and liked that Zettlr is free and open source.",
      miss: "**Keeping open files up to date.** One person reports crashes when another program changes an open file. A longtime user switched to Obsidian.",
      quotes: [
        {
          text: "I was using Typora, but now I use Zettlr. It's free for every desktop platform and open source.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38237220",
        },
        {
          text: "I used it exclusively for writing my Masters thesis and it won me over.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26724005",
        },
        {
          text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
        {
          text: "I was a heavy Zettlr user for a few years, but I've since switched to Obsidian and haven't looked back.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41327990",
        },
      ],
    },
  ],
  notes: {
    citations:
      "In Zettlr, you first save your Zotero library to a file. Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it.",
    "one-document":
      "In Zettlr, a folder can become one project. People have asked for this in Typora, and the request is still open.",
    "daily-count":
      "Typora counts the words in a document. Its guide doesn’t mention a daily total, and its code isn’t public, so we can’t rule it out.",
    "export-word":
      "Typora needs a free helper called Pandoc. Zettlr has it built in.",
    slides:
      "Zettlr’s guide describes slides that open in a browser. Typora needs Pandoc for this.",
    "format-in-place":
      "Both format your writing as you type. Zettlr left some symbols visible and showed some tables as plain text on Linux.",
    tables: "",
    "export-pdf":
      "Zettlr’s guide says it makes a simple PDF on its own. A print layout usually requires LaTeX.",
    themes:
      "On Linux we tried Zettlr’s dark mode, the Bielefeld theme and our own style rules.",
    phone: "Both are for computers only.",
    "mac-check": "",
    footnotes: "",
  },
};
