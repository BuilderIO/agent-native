import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typora: GuideData = {
  slug: "typora",
  links: [
    {
      label: "Typora word count guide",
      href: "https://support.typora.io/Word-Count/",
    },
    {
      label: "Typora release history",
      href: "https://typora.io/releases/stable",
    },
  ],
  grid: {
    apps: ["Typora", "MarkText", "Zettlr"],
    rows: [
      {
        id: "format-in-place",
        name: "See the finished page as you type",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://typora.io/",
          "https://github.com/marktext/marktext",
          "https://docs.zettlr.com/en/editor/appearance.html",
        ],
        note: "All three format your writing as you type. MarkText and Zettlr can still leave some Markdown symbols visible.",
        tested: [1, 2],
      },
      {
        id: "paste-images",
        name: "Paste a picture straight in",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Images/",
          "https://marktext.me/docs/images",
          "https://github.com/Zettlr/Zettlr/blob/v4.11.1/source/app/service-providers/commands/save-image-from-clipboard.ts",
        ],
        tested: [1],
      },
      {
        id: "tables",
        name: "Edit tables without typing symbols",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Table-Editing/",
          "https://marktext.me/docs/editing",
          "https://docs.zettlr.com/en/editor/tables.html",
        ],
        note: "MarkText can lose text from table rows wider than their headings, and pasted tab-separated text can collapse into one cell.",
        tested: [1, 2],
      },
      {
        id: "outline",
        name: "See an outline of the page",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Outline/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/sidebar/table-of-contents.html",
        ],
        tested: [1, 2],
      },
      {
        id: "search-folder",
        name: "Search a whole folder",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Search/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/file-manager/search.html",
        ],
        tested: [1, 2],
      },
      {
        id: "export-pdf",
        name: "Save as a PDF",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
        ],
        note: "Zettlr makes a simple PDF on its own. One laid out like a printed paper needs another program, usually LaTeX.",
      },
      {
        id: "export-word",
        name: "Save as a Word document",
        values: ["partial", "partial", "verified"],
        sources: [
          "https://support.typora.io/Export/",
          "https://github.com/marktext/marktext/blob/v0.24.0/packages/desktop/src/main/utils/pandoc.ts",
          "https://docs.zettlr.com/en/export/custom-templates.html",
        ],
        note: "Typora and MarkText need a free helper called Pandoc for this. In MarkText, you also switch on its menu in the settings. Zettlr has it built in.",
      },
      {
        id: "footnotes",
        name: "Footnotes",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Markdown-Reference/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/syntax/footnotes.html",
        ],
        note: "In MarkText, you turn them on in its Markdown preferences.",
        tested: [1, 2],
      },
      {
        id: "math",
        name: "Math formulas",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Math/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/scientific-technical/math.html",
        ],
        tested: [1, 2],
      },
      {
        id: "diagrams",
        name: "Diagrams from text",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Draw-Diagrams-With-Markdown/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/scientific-technical/mermaid.html",
        ],
        tested: [1, 2],
      },
      {
        id: "citations",
        tested: [2],
        name: "Work with Zotero and other reference managers",
        values: ["partial", "missing", "verified"],
        sources: [
          "https://github.com/adam-coates/typora-plugin-zotero",
          "https://github.com/marktext/marktext/issues/1644",
          "https://docs.zettlr.com/en/editor/citations.html",
        ],
        note: "Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it. We found no link to a reference manager in MarkText’s code, and a request for citations is still open. In Zettlr, choose a CSL JSON library under Settings > Citations to include citations and a bibliography in your export.",
      },
      {
        id: "one-document",
        tested: [2],
        name: "Save several chapters as one document",
        values: ["missing", "missing", "verified"],
        sources: [
          "https://github.com/typora/typora-issues/issues/824",
          "https://github.com/marktext/marktext/issues/3695",
          "https://docs.zettlr.com/en/file-manager/projects.html",
        ],
        note: "In Zettlr, choose Enable Project for the folder, put the chapters in order and choose a format under Profiles. Export the project for one document. File > Export saves only the current chapter. For Typora and MarkText, people have asked for this and the requests are still open.",
      },
      {
        id: "slides",
        name: "Turn a document into slides",
        values: ["partial", "missing", "verified"],
        sources: [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/guides/presentations.html",
        ],
        note: "Zettlr’s slides open in a browser. Typora needs Pandoc for this.",
      },
      {
        id: "daily-count",
        name: "See how much you wrote each day",
        values: ["missing", "missing", "verified"],
        sources: [
          "https://extensions.typora.io/typora.writing-stats/",
          "https://github.com/marktext/marktext/blob/v0.24.0/packages/desktop/src/renderer/src/components/titleBar/documentStatistics.vue",
          "https://docs.zettlr.com/en/scientific-technical/writing-statistics.html",
        ],
        note: "Typora and MarkText count the words in a document, but neither keeps a daily total. Typora’s guide lists only document counts, and its release history adds no daily count. Its makers’ Writing Stats add-on counts the words you write each day, but it needs the Typora 2.0 beta.",
        tested: [2],
      },
      {
        id: "web-page",
        name: "Save as a web page",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
        ],
        tested: [1],
      },
      {
        id: "themes",
        name: "Change how it looks",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/About-Themes/",
          "https://marktext.me/docs/themes",
          "https://docs.zettlr.com/en/editor/appearance.html",
        ],
        tested: [1, 2],
      },
      {
        id: "plain-files",
        name: "Keeps ordinary files in your own folders",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/File-Management/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/first-time-users/workspaces.html",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "phone",
        name: "An app for your phone or tablet",
        values: ["missing", "missing", "missing"],
        sources: [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://www.zettlr.com/download",
        ],
        note: "All three are for computers only.",
      },
      {
        id: "linux",
        name: "Works on Mac, Windows and Linux",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://www.zettlr.com/",
        ],
      },
      {
        id: "mac-check",
        name: "Checked by Apple for Mac",
        values: ["verified", "missing", "verified"],
        sources: [
          "https://typora.io/releases/all",
          "https://github.com/marktext/marktext/releases/tag/v0.24.0",
          "https://github.com/Zettlr/Zettlr/blob/v4.11.1/forge.config.js",
        ],
        note: "A Mac’s own command-line check passed Typora and Zettlr and rejected MarkText. MarkText’s maker tells you to run a Terminal command before you open it.",
        tested: [0, 1, 2],
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://github.com/typora/typora-issues",
          "https://github.com/marktext/marktext",
          "https://github.com/Zettlr/Zettlr",
        ],
      },
    ],
  },
  gridIntro:
    "All three format Markdown as you type, paste pictures straight in and keep ordinary files in your own folders. **Zettlr pulls ahead for long or cited work**, adding multi-chapter export, built-in Word export and Zotero citations.\n\nMarkText matches Typora’s clean single page for free, though it lacks Apple’s Mac check and needs extra setup for Word files.",
  feedback: [
    {
      name: "Typora",
      love: "**Typora shows the finished page while you type**, and people love how little gets in the way. Its math, and how it handles pasted pictures, earn praise too.",
      miss: "**More speed and flexibility** when editing.",
      quotes: [
        {
          text: "Typora is the best markdown authoring experience out there, even surpassing obsidian imho. I wish I could use it every time I interact with markdown.",
          emphasis: "best markdown authoring experience out there",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46564048",
        },
        {
          text: "Thinking and taking notes over typing on Typora is a godsend. Best $15 I have spent. Writing todos as checkable list items in markdown and hitting them off one by one and tracking notes on the same md under different headings works like a charm.",
          emphasis: "Best $15 I have spent",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40871213",
        },
        {
          text: "I tried Typora, Coda, etc but they felt too limited and sluggish.",
          emphasis: "they felt too limited and sluggish",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39766241",
        },
      ],
    },
    {
      name: "Zettlr",
      love: "**Long and academic writing.** Users praise Zettlr for scientific note-taking and writing books with Pandoc.",
      miss: "**Stability when another program changes an open file.** External edits have triggered crashes.",
      quotes: [
        {
          text: "All in all I think it is a really good tool for scientific note taking or as a Zettelkasten, although I'm using it less these days since I quit my PhD.",
          emphasis: "really good tool for scientific note taking",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41326879",
        },
        {
          text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
          emphasis: "always crashing when markdown changes behind the scenes",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
        {
          text: "Only complaint I had was not being able to open other directories than /Documents. But I learned access can be given with Flatseal.",
          emphasis: "not being able to open other directories than /Documents",
          source: "Flathub, 2025",
          href: "https://flathub.org/apps/com.zettlr.Zettlr",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Typora free?",
      "**No.** You can try it free for 15 days. After that it costs $14.99 once, before tax.",
      "Typora’s price",
      "https://store.typora.io/",
    ],
    [
      "Is Typora open source?",
      "**No.** MarkText and Zettlr are.",
      "Typora on GitHub",
      "https://github.com/typora/typora-issues",
    ],
    [
      "What is the best free Typora alternative?",
      "**MarkText comes closest to Typora’s clean, single page.** Keep a copy of any file with tables. On Linux, part of a table disappeared after a heading change and a save.\n\nFor a thesis or a book with citations, choose Zettlr.",
      "Zettlr",
      "https://www.zettlr.com/",
    ],
    [
      "Will a whole novel slow down my typing?",
      "**It didn’t in any of the three apps.** With Moby-Dick in one file, typing in the middle of the book felt quick in Typora, MarkText and Zettlr. Each letter appeared in under an eighth of a second. Searching for a word near the end took about a quarter of a second or less.",
      "Typing and search results (M4 Mac)",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/typora-zettlr-mac/whole-novel.md",
    ],
    [
      "Can I open Typora files in another app?",
      "**Yes.** They’re ordinary Markdown files, so nearly any Markdown editor can open them.",
      "Typora quick start",
      "https://support.typora.io/Quick-Start/",
    ],
    [
      "Does Typora work on iPhone or Android?",
      "**No.** It’s for Mac, Windows and Linux.",
      "Where Typora runs",
      "https://store.typora.io/",
    ],
  ],
  takeaway:
    "**Switch to MarkText** if you like how Typora works and want open source. Try it on copies first if your files have tables.\n\n**Switch to Zettlr** if you’re writing a thesis, a book or anything with sources.\n\n**Who should stay with Typora?** Stay if you’ve bought it and enjoy it. It’s polished, it’s still being updated, and your files are never locked in. You can change your mind any day.",
  method:
    "We opened an exhibition plan in Typora 1.14.18 (free trial on a Mac) and a four-chapter guide in Zettlr 4.11.1, both on a Mac. Zettlr 4.11.1 on Mac exported four chapters in order to one HTML file without an account. Two citation keys became (Nair 2025) and (Park 2024), with both sources in the bibliography. We wrote the library file by hand in Zotero’s CSL JSON format. We didn’t export it from Zotero. On Linux, we tried many of the features in the table in MarkText 0.24.0 and Zettlr 4.11.1, and saved a web page from MarkText. On Linux, we changed a heading in each of the same 20 public files in MarkText and Zettlr, saved the files and compared them with the originals using a command-line tool. MarkText lost text from tables. We counted all 20 files for Zettlr. For MarkText and Typora we counted 18, excluding two translations of the same introduction to Vue. One file was a short footnote sample. A file passed in Zettlr if it displayed correctly before and after a small heading edit and the saved copy kept the rest of the file intact when reopened in Typora. MarkText had to display the file correctly and keep the edit without introducing new problems in Typora. We also opened each original in Typora, changed its first heading, saved it and opened it again. We counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text. AI models judged our screenshots. We settled how to treat those pictures, settings and marks after the first round, then had other AI models judge the affected file again in MarkText and Typora, without seeing the earlier results. In Zettlr, that file failed because HTML showed as text, so we didn’t judge it again. For the copy saved by the other editor and opened again in Typora, we counted only what had changed. On Linux, MarkText’s Focus and Typewriter modes worked together as described. The official MarkText download opened no window on the Mac we used for the PDF check. For a separate PDF check we built MarkText 0.24.0 from source on a Mac and inspected 12 of the book’s 592 pages. On Linux we checked the exported PDF’s text. We haven’t tested the fixes for large documents. In our Mac Replace All check on a book-length file with 5,881 matches, Typora replaced 5,001 and left 880 three times in a row (a second run changed nothing), while Zettlr replaced all 5,881 in one go. On a separate Mac we used MarkText 0.24.0 with Pandoc 3.15 to save a Word document. We checked the headings, paragraph and bullet list inside the .docx file without judging its layout in Word. Apart from the PDF, Word document and web page, what we say about saving to other formats comes from the makers’ guides. We took both the opening picture of MarkText and the one showing its outline. MarkText’s own picture shows a table and code. Typora’s shows a folder search. Where the table doesn’t say we tested something, the answer comes from the maker’s guides, the app’s code, open requests on GitHub or, for Typora’s Zotero add-on, the add-on’s own page. For the row about Apple, we ran a Mac’s own command-line check on all three downloads without opening MarkText. Prices come from each maker’s own pages.\n\nEach report is one person describing their own use. Each app’s sources are listed with its reports. The reports show patterns, not what everyone thinks. Lists of bug reports are never scored, because people go there when something breaks. Most of the Typora reports come from Hacker News, which attracts programmers.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
