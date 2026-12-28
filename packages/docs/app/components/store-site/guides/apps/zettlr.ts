import { clipSlide, zettlrSearchClip } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zettlr: AppGuide = {
  id: "zettlr",
  name: "Zettlr",
  path: "/apps/reviews/zettlr/",
  quickTake:
    "Choose **Zettlr** for long drafts with citations. Turn on autosave before you start writing.",
  title:
    "Zettlr review: is it a good free Typora alternative for long writing in 2027?",
  description:
    "Zettlr is a free, open-source writing app for papers, theses and books, with citations, chapters and linked notes in one place. Before you export to Word or PDF, check what it does to linked note names.",
  intro:
    "Zettlr is a free Markdown editor for longer work, for writers whose **drafts grow into chapters with sources to cite**. Citations, linked notes and whole-document export come built in; short pieces need less machinery.",
  verdict: {
    intro:
      "A linked note’s name can disappear from a sentence when **Zettlr** removes the link during export.",
    good: [
      "**Citing a source takes a few letters.** Type @ and part of a name, pick the book, and Zettlr builds the reference list from a Zotero library. Typora has no Zotero link of its own.",
      "**Separate chapters become one document.** Put them in a project, choose their order and save them all as one file.",
      "**Changing a heading left the rest of the text intact.** On Linux, even files that looked different on screen kept every word when saved.",
    ],
    bad: [
      "**Autosave is off at first.** A forced quit on Linux loses unsaved work. Turn autosave on before you write anything.",
      "**Linked names can vanish from your finished document.** By default, export removes [[note name]] links completely, so read the finished document before you send it and check the “Unlink internal links” setting.",
      "**A print layout takes extra setup.** Zettlr’s guide recommends a separate program called LaTeX for a PDF laid out like a printed paper.",
      "**For a short piece, Typora gives you fewer settings to think about.**",
    ],
  },
  edition: "Tested December 2026 on Mac and Linux",
  speed: "Timed on a Mac against MarkText and Typora.",
  performance:
    "**Zettlr cut most of a book and saved it far faster than MarkText or Typora on a Mac.** It saved the whole book as a PDF faster than Typora but slower than MarkText, and opened it almost as quickly as Typora.",
  choice: "A free Typora alternative for papers, theses and books",
  reason:
    "Zettlr keeps notes, sources and chapters in one place for free. **For a thesis, paper or book, that covers citations, linked notes and exporting the whole thing as one document.**",
  window: {
    src: "/store-preview/guides/typora/intro-zettlr.webp",
    width: 1920,
    height: 1200,
    alt: "Zettlr with a chapter about Hokusai open, its files on the left and its headings on the right",
  },
  slides: [
    clipSlide(zettlrSearchClip),
    {
      src: "/store-preview/guides/zettlr/stations-zettlr.webp",
      alt: "Zettlr with a chapter open, showing a table of water levels at five places",
    },
    {
      src: "/store-preview/guides/zettlr/transect-zettlr.webp",
      alt: "Zettlr with a drawing, a diagram and a ring that shows 46 of 50 words written",
    },
  ],
  originalLead: "/store-preview/guides/typora/official-typora.webp",
  hideOriginalGallery: true,
  headline: "How does Zettlr feel next to Typora?",
  body: "The page itself is familiar. **Zettlr shows headings, pictures and tables as you type, but some symbols stay visible and some tables appear as plain text.**\n\nWhat’s around the page is different. Zettlr can show your files on one side, an outline on the other and a row of buttons on top.\n\nIt has a distraction-free mode for when you want them gone. Typora leaves you nearly alone with your words from the start.",
  result:
    "The outline is useful when you need to jump between sections of a long chapter. For a single page, you may prefer Typora’s simpler view.",
  snag: "Zettlr can leave a complicated table’s file intact and still make it hard to read.",
  comparison: "Features",
  tradeoff:
    "**Zettlr has a head start if your final draft goes to an editor in Word.** It includes Pandoc, the program Typora asks you to install separately for Word export.\n\nFor a typeset PDF, Zettlr’s guide recommends adding LaTeX.",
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
            { status: "partial", text: "4 of 20 Markdown files passed" },
            "Both use ordinary Markdown files, so there’s nothing to convert, and Typora can still open them. Your Typora theme stays behind.",
          ],
        },
        {
          app: "HTML <img> picture sizing in a file",
          cells: [
            { status: "partial", text: "Shown as code on Linux" },
            "Such code doesn’t work in a Word document or a PDF. **Rewrite it as an ordinary Markdown picture** and keep all pictures where they are beside your text.",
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
    body: "On Linux, Zettlr showed some tables as plain text, and in one file a diagram was also missing or drawn over its neighbor.\n\nNeither app syncs by itself, so keep your folder in Dropbox or iCloud if you use two computers.",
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
      body: "**You can cite a book from your Zotero library without leaving your draft.** Type @ and part of a name to bring up a book, then press Tab to add it.\n\nThe books you’ve cited are listed beside your page, and the finished list appears in your school’s or journal’s style when you export. Typora has no Zotero link of its own.\n\n**Zotero needs some setup first.** You save your library to a file, and a free Zotero add-on called Better BibTeX can keep that file up to date if you choose “Keep updated”.\n\nWe tried the suggestions with a small book file on Linux, not with Zotero itself, and citations look the same while you write, so export a page early to check the style.",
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
      id: "notes-in-zettlr",
      heading: "Can I link and search my notes in Zettlr?",
      body: "**Yes, and it suits notes that refer to each other.** One search covers a whole folder and shows the words around each match.\n\nTypora searches a folder too. Zettlr adds tags, a list of related notes and links written as [[note name]], and you can also open an Obsidian folder.\n\n**Export removes linked note names by default.** A sentence that uses a note’s name can end up with a gap.\n\nTo keep the name, go to Preferences → Import and Export → Internal links and choose “Unlink internal links”. Our Word and HTML exports then kept Workshop Plan as plain text, without the brackets or a clickable link. The default setting dropped the name from both files.\n\n**Close a file before you change it anywhere else.** Changing a file in another program while it is open in Zettlr (Linux) leaves the old text on screen until it is reopened, and one person says Zettlr is “always crashing” when that happens.",
      images: [
        {
          label: "Zettlr, one search across four chapters",
          ...clipSlide(zettlrSearchClip),
          width: zettlrSearchClip.width,
          height: zettlrSearchClip.height,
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
      id: "chapters-in-zettlr",
      heading: "Can Zettlr turn chapters into one document?",
      body: "**A project lets you choose which chapters to include and in what order.** Each chapter can stay in its own file.\n\nYou can leave out notes and earlier drafts even if they’re in the same folder. If you rename a chapter or add one, update the list yourself.\n\nWe haven’t exported a finished book from it. Typora users have asked for a way to combine files, and the request is still open.",
      images: [
        {
          label: "A chapter open in Preview in Zettlr on Linux",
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
      id: "learning-zettlr",
      heading: "What should I set up before I start a long draft?",
      body: "**Turn on autosave first.** It starts off, and twice on Linux we lost a new sentence when we forced Zettlr to quit.\n\nIt didn’t crash on its own when we used it. One Mac user reported nine crashes in versions 4.7 and 4.8, some within 15 minutes of opening the app.\n\nThe last two, in October 2026, came while writing in a chapter with about 300 pictures. That report is still open.\n\nA web page, Word document or simple PDF needs no extra software.\n\nFor a PDF laid out like a printed paper, you’ll usually need a free program called LaTeX.",
      images: [
        {
          label: "Zettlr, the export window among its panels",
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export window open over a chapter, between the list of files and the outline",
        },
      ],
      credit: [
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
      "We used Zettlr 4.11.1 in December 2026, on a Mac and on Linux (Debian 13). Zettlr 4.11.1 on Mac exported four chapters in order to one HTML file without an account. Two citation keys became (Nair 2025) and (Park 2024), with both sources in the bibliography. We wrote the library file by hand in Zotero’s CSL JSON format. We didn’t export it from Zotero. Four of the 20 Markdown files passed in Zettlr 4.11.1.",
    ],
    [
      "On Linux we wrote four short chapters, edited a table, cited books from a small file we made, and linked notes. We also tried a footnote, a formula, a diagram, the outline, two looks and the daily word count. The rest of the feature table comes from each app’s guides or code. We also forced Zettlr to quit twice. For the file check, we added two words to a heading in each of 20 public Markdown files, saved each one and compared the text by script. We didn’t edit the tables in those files. We counted all 20 files, including two translations of an introduction to Vue and a short footnote sample. A file passed in Zettlr if it displayed correctly before and after a small heading edit and the saved copy kept the rest of the file intact when reopened in Typora. In one file, Zettlr displayed HTML tags such as <table> as text both before and after the edit. We also opened each original in Typora 1.14.18’s free trial on a Mac, changed its first heading, saved it and opened it again. We counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text. AI models judged our screenshots. We settled how to treat those pictures, settings and marks after the first round, then had other AI models judge the affected file again in Typora, without seeing the earlier results. In Zettlr, that file failed because HTML showed as text, so we didn’t judge it again. For the copy saved by Zettlr and opened again in Typora, we counted only what had changed. Linux can behave differently from a Mac, above all when Zettlr quits or another program changes a file.",
    ],
    [
      "We didn’t connect Zotero itself. We didn’t find the map of links that Zettlr’s guide describes. In Zettlr 4.11.1 on a Mac, we exported a sentence containing [[Workshop Plan]] to Word and HTML with the default setting and again with “Unlink internal links”. The linked note was in the same folder. We checked the text and links inside all four files. Our information about PDF and slide export comes from Zettlr’s guides and code. Spelling suggestions worked, but we saw none for two sentences with wrong grammar. On a Mac we opened an exhibition plan in the free trial of Typora 1.14.18.",
    ],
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
      "Yes, almost every month, most recently in December 2026. Recent releases fixed security holes, so keep Zettlr up to date; it no longer runs on macOS 12.",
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
      "Yes, by opening the same folder. Pictures linked Obsidian’s own way won’t show until links are rewritten the standard way (an Obsidian setting does that for new ones), and Obsidian’s add-ons don’t carry over.",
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
      miss: "**Keeping open files up to date.** One person reports crashes when another program changes an open file. One using the Linux Flatpak needed another tool to open folders outside Documents.",
      quotes: [
        {
          text: "I was using Typora, but now I use Zettlr. It's free for every desktop platform and open source.",
          emphasis: "free for every desktop platform and open source",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38237220",
        },
        {
          text: "I used it exclusively for writing my Masters thesis and it won me over.",
          emphasis: "it won me over",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26724005",
        },
        {
          text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
          emphasis: "always crashing when markdown changes behind the scenes",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
        {
          text: "Only complaint I had was not being able to open other directories than /Documents. But I learned access can be given with Flatseal.",
          emphasis:
            "not being able to open other directories than /Documents. But I learned access can be given with Flatseal",
          source: "Flathub, 2025",
          href: "https://flathub.org/apps/com.zettlr.Zettlr",
        },
      ],
    },
  ],
  notes: {
    citations:
      "In Zettlr, choose a CSL JSON library under Settings > Citations to include citations and a bibliography in your export. Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it.",
    "one-document":
      "In Zettlr, choose Enable Project for the folder, put the chapters in order and choose a format under Profiles. Export the project for one document. File > Export saves only the current chapter. People have asked for this in Typora, and the request is still open.",
    "daily-count":
      "Typora counts the words in a document. There is no daily total in Typora itself. Its makers’ Writing Stats add-on counts the words you write each day, but it needs the Typora 2.0 beta.",
    "export-word":
      "Typora needs a free helper called Pandoc. Zettlr has it built in.",
    slides: "Zettlr slides open in a browser. Typora needs Pandoc for this.",
    "format-in-place":
      "Both format your writing as you type. Zettlr left some symbols visible and showed some tables as plain text on Linux.",
    tables: "",
    "export-pdf":
      "Zettlr makes a simple PDF on its own. A print layout usually requires LaTeX.",
    themes:
      "We tried dark mode, the Bielefeld theme and custom style rules on Linux.",
    phone: "Both are for computers only.",
    "mac-check": "",
    footnotes: "",
  },
};
