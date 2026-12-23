import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typora: GuideData = {
  slug: "typora",
  grid: {
    apps: ["Typora", "MarkText", "Zettlr"],
    rows: [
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
        id: "citations",
        name: "Work with Zotero and other reference managers",
        values: ["partial", "missing", "verified"],
        sources: [
          "https://github.com/adam-coates/typora-plugin-zotero",
          "https://github.com/marktext/marktext/issues/1644",
          "https://docs.zettlr.com/en/editor/citations.html",
        ],
        note: "Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and a Zotero plugin called Better BibTeX, both set up by hand. We haven’t tried it. We found no link to a reference manager in MarkText 0.24.0, and a request for citations is still open. For Zettlr, you first save your Zotero library to a file.",
      },
      {
        id: "one-document",
        name: "Save several chapters as one document",
        values: ["missing", "missing", "verified"],
        sources: [
          "https://github.com/typora/typora-issues/issues/824",
          "https://github.com/marktext/marktext/issues/3695",
          "https://docs.zettlr.com/en/file-manager/projects.html",
        ],
        note: "In Zettlr, a folder can become one project. For Typora and MarkText, people have asked for this and the requests are still open.",
      },
      {
        id: "daily-count",
        name: "See how much you wrote each day",
        values: ["unknown", "missing", "verified"],
        sources: [
          "https://support.typora.io/Word-Count/",
          "https://github.com/marktext/marktext/blob/v0.24.0/packages/desktop/src/renderer/src/components/titleBar/documentStatistics.vue",
          "https://docs.zettlr.com/en/scientific-technical/writing-statistics.html",
        ],
        note: "Typora and MarkText count the words in a document. We found no daily total in MarkText 0.24.0’s code. Typora’s guide doesn’t mention one, and its code isn’t public, so we can’t rule it out.",
        tested: [2],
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
        tested: [0, 2],
      },
      {
        id: "format-in-place",
        name: "See the finished page as you type",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://typora.io/",
          "https://github.com/marktext/marktext",
          "https://docs.zettlr.com/en/editor/appearance.html",
        ],
        note: "All three turn Markdown into finished text as you type, and show the symbols again when you edit some parts.",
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
        id: "tables",
        name: "Edit tables without typing symbols",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.typora.io/Table-Editing/",
          "https://marktext.me/docs/editing",
          "https://docs.zettlr.com/en/editor/tables.html",
        ],
        note: "MarkText can lose text from table rows wider than their headings. When we pasted two rows of tab-separated text into it, everything landed in one cell.",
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
        id: "linux",
        name: "Works on Mac, Windows and Linux",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://www.zettlr.com/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Typora",
      love: "**Typora shows the finished page while you type**, and people love how little gets in the way. Its math, and how it handles pasted pictures, earn praise too.",
      miss: "**People miss editing tools** such as multiple cursors and the option to select a column of text. Others want better ways to organize notes, built-in syncing, or an app for their phone.",
      quotes: [
        {
          text: "Typora is the best markdown authoring experience out there, even surpassing obsidian imho. I wish I could use it every time I interact with markdown.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46564048",
        },
        {
          text: "Thinking and taking notes over typing on Typora is a godsend. Best $15 I have spent. Writing todos as checkable list items in markdown and hitting them off one by one and tracking notes on the same md under different headings works like a charm.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40871213",
        },
        {
          text: "I have recently come to dig Typora. If they would allow a Zotero connector, I would be one happy camper.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/krantz.io/post/3mil3p4tzd22g",
        },
        {
          text: "I like Typora, it's just not web-based so I can't use it from mobile and/or Chrome OS devices",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/tezrak.bsky.social/post/3laypq4mfjc2l",
        },
      ],
    },
    {
      name: "Zettlr",
      love: "**Writers like keeping plain text files** they can open in other apps. They can link notes offline and cite sources from Zotero.",
      miss: "**Notes with lots of equations can slow down.** One writer noticed this while taking scientific notes. Another reported crashes when a different program changed an open file.",
      quotes: [
        {
          text: "I was using Typora, but now I use Zettlr. It's free for every desktop platform and open source.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38237220",
        },
        {
          text: "Coolest feature: You can hyperlink your notes offline.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/noaharroyo.bsky.social/post/3m2xybcmags2l",
        },
        {
          text: "What I don't like is that the performance is quite bad, especially when there are many equations in a note.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41326879",
        },
        {
          text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Typora free?",
      "No. You can try it free for 15 days. After that it costs $14.99 once, before tax.",
      "Typora’s price",
      "https://store.typora.io/",
    ],
    [
      "Is Typora open source?",
      "No. MarkText and Zettlr are.",
      "Typora on GitHub",
      "https://github.com/typora/typora-issues",
    ],
    [
      "What is the best free Typora alternative?",
      "MarkText is the closest match, with the same single, clean page. Try it on copies first. When we changed the titles of 20 files on Linux, it dropped table text from two of them. Zettlr is the better choice for long or academic work.",
      "Zettlr",
      "https://www.zettlr.com/",
    ],
    [
      "Can I open Typora files in another app?",
      "Yes. They’re ordinary Markdown files, so nearly any Markdown editor can open them.",
      "Typora quick start",
      "https://support.typora.io/Quick-Start/",
    ],
    [
      "Does Typora work on iPhone or Android?",
      "No. It’s for Mac, Windows and Linux.",
      "Where Typora runs",
      "https://store.typora.io/",
    ],
  ],
  takeaway:
    "**Switch to MarkText** if you like how Typora works and want open source. Try it on copies first if your files have tables.\n\n**Switch to Zettlr** if you’re writing a thesis, a book or anything with sources.\n\n**Who should stay with Typora?** Stay if you’ve bought it and enjoy it. It’s polished, it’s still being updated, and your files are never locked in. You can change your mind any day.",
  method:
    "We opened an exhibition plan in Typora 1.14.18 and a four-chapter guide in Zettlr 4.11.1, both on a Mac. On Linux, we tried many of the features in the table in MarkText 0.24.0 and Zettlr 4.11.1, and saved a web page from MarkText. On Linux, we also changed the titles of the same 20 public files in MarkText and in Zettlr, saved them and compared them with the originals using a command-line tool. MarkText lost table text from two of them, about 8,000 words from one. Zettlr kept every word. Compatibility counts the files that looked right in the app, opened in Typora with our edit and looked right there too. On Linux, MarkText’s Focus and Typewriter modes worked together as described. We haven’t used MarkText on a Mac, tested its fixes for large documents or saved a Word file from it. Apart from that one web page, what we say about saving to other formats comes from the makers’ guides. The MarkText pictures here come from its maker, and so does the Typora picture of a folder search. Where the table doesn’t say we tested something, the answer comes from the maker’s guides, the app’s code, open requests on GitHub or, for Typora’s Zotero add-on, the add-on’s own page. For the row about Apple, we ran a Mac’s own command-line check on all three downloads without opening MarkText. Prices come from each maker’s own pages.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky and Linux app store reviews, so they show patterns, not what everyone thinks. Lists of bug reports are never scored, because people go there when something breaks. Most of the Typora reports come from Hacker News, which attracts programmers.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection.",
};
