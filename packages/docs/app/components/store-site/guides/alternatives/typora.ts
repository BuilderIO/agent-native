import { zettlrSearchClip } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typoraAlternatives: AlternativesGuide = {
  slug: "typora",
  lead: "Seeing a formatted page as you type is **handy for short drafts**. A thesis also needs citations and a way to organize chapters.",
  quickTake:
    "Keep **Typora** if you like its live formatting.\n**MarkText** gives you a similar view for free, with a risk of losing table text.\nChoose **Zettlr** for books and theses.",
  overview:
    "MarkText keeps Typora’s finished-page view. **Save a copy before editing tables.** On Linux, saving a heading change erased parts of an untouched table with a | inside a cell. Switching to source view first kept the text.\n\nZettlr kept the text intact and adds tools for citations and chapters. Some tables still looked like code in Zettlr.",
  original: {
    intro:
      "Typora is a paid Markdown editor where **your writing takes its finished shape as you type**.",
    slides: [
      {
        src: "/store-preview/guides/typora/plan-typora.webp",
        alt: "Typora with an exhibition plan titled Thirty-six Views of Mount Fuji, Hokusai’s Great Wave and a checklist",
      },
      {
        src: "/store-preview/guides/typora/table-typora.webp",
        alt: "Typora with a table of eight Hokusai prints, their sizes, rooms and status",
      },
      {
        src: "/store-preview/guides/typora/label-typora.webp",
        alt: "Typora with Hokusai’s Red Fuji above its wall label and a numbered list of rooms",
      },
      {
        src: "/store-preview/guides/typora/official-typora.webp",
        alt: "Typora with matching files in the sidebar and the search word highlighted in the open document",
        source: "https://typora.io/presskit.zip",
      },
    ],
    review: {
      intro:
        "**Typora is still the most polished single-page Markdown editor here for $14.99 once**, though it leaves out multi-chapter book export and built-in citations.",
      good: [
        "**You can see the page as you write.** Pictures, checklists and formatted text sit together on one clean page, and Typora says you can type straight into table cells.",
        "**You can rearrange a table without retyping it.** Typora says you can drag table columns into a new order.",
        "**You pay once.** Typora lists a price of $14.99 before tax for one person on three devices, with a 15-day free trial.",
      ],
      bad: [
        "**A folder of chapters stays separate.** Typora searches across a folder, but the request to export all chapters as one document is still open.",
        "**Connecting Zotero takes extra setup.** Typora has no built-in link. A free add-on calls for a separate plugin system and Better BibTeX in Zotero. We haven’t tried it.",
        "**Count the columns before editing a table.** Editing a cell and saving erased text in a row with more cells than headings, while editing the paragraph below left the extra text alone.",
        "**Replace All can stop partway in a very large file.** On a book-length file with thousands of matches, Typora stopped after 5,001 replacements and left the rest untouched, while Zettlr replaced all of them in one go.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "best markdown authoring experience out there",
          text: "Typora is the best markdown authoring experience out there, even surpassing obsidian imho.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46564048",
        },
        {
          kind: "good",
          emphasis: "Best $15 I have spent",
          text: "Best $15 I have spent.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40871213",
        },
        {
          kind: "bad",
          emphasis: "they felt too limited and sluggish",
          text: "I tried Typora, Coda, etc but they felt too limited and sluggish.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39766241",
        },
      ],
      questions: [
        {
          q: "Will your pictures still show if you leave Typora?",
          a: "**Ordinary Markdown image links will, as long as you bring their folder along.** If Typora copied pictures into a folder beside your writing, move that folder too with the same names. Pictures sized with HTML tags can show as code in Zettlr, so check any pages that use them.",
          sources: [["Typora’s guide", "https://support.typora.io/Images/"]],
        },
        {
          q: "Can you collaborate in Typora?",
          a: "**Not at the same time.** Your documents are ordinary files, so you can keep them in a shared Dropbox or Google Drive folder and take turns.",
          sources: [["Typora’s guide", "https://support.typora.io/Sync/"]],
        },
      ],
    },
  },
  apps: {
    marktext: {
      intro:
        "MarkText is a free Markdown editor that **formats your writing in place like Typora**.",
      slides: [
        {
          src: "/store-preview/guides/typora/table-marktext.webp",
          alt: "MarkText in a dark theme with a heading, a table, a block of code and a formula on one page",
          source: "https://github.com/marktext/marktext",
        },
        {
          src: "/store-preview/guides/marktext/restored-marktext.webp",
          alt: "MarkText using the Nord theme with files and section headings beside a draft about tides",
          width: 1920,
          height: 1200,
        },
      ],
      review: {
        intro:
          "**MarkText comes closest to Typora’s live-formatted page for free**, but a table-saving bug on Linux and a possible Mac launch block mean you should work on copies first.",
        good: [
          "**You can switch to the Markdown source.** Most formatting marks disappear as you type. On wide tables, editing in source view (Ctrl+E) first kept extra cells from being erased on save.",
          "**It helps you concentrate.** Focus mode fades everything but the paragraph you’re on, and Typewriter mode moves that paragraph toward the middle of the screen.",
          "**It’s free, with nothing to unlock.** There’s no trial or license to move between computers, and anyone can read or change its code.",
        ],
        bad: [
          "**It can lose table text without warning.** Saving after a title change can erase extra cells in rows wider than their headings for good, and Undo doesn’t bring them back; editing in source view (Ctrl+E) first kept the text.",
          "**An exported web page can link to a picture on your own computer.** Anyone opening it elsewhere would miss the picture.",
          "**A Word file takes extra setup.** MarkText requires a separate free tool called Pandoc, with its menu switched on in settings.",
          "**macOS blocks the MarkText download by default.** It’s unsigned, so you have to allow it before it opens.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "I use it daily for note-taking",
            text: "MarkText 0.21.1 is a huge step forward, thank you! I use it daily for note-taking on a Git-synced folder of Markdown files.",
            source: "GitHub, 2026",
            url: "https://github.com/marktext/marktext/issues/5696",
          },
          {
            kind: "bad",
            emphasis: "frustrated me too many times with lost data",
            text: "Mark Text is rather buggy and has frustrated me too many times with lost data to recommend it.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=29703314",
          },
        ],
        questions: [
          {
            q: "Is MarkText actively maintained again?",
            a: "**Yes, after a long pause.** Releases resumed in May 2026 after a gap of more than four years, most recently in December 2026.",
            sources: [
              [
                "MarkText’s releases",
                "https://github.com/marktext/marktext/releases",
              ],
            ],
          },
          {
            q: "How easy is it to move a Typora folder into MarkText?",
            a: "**Simple for files, though Typora’s themes stay behind.** Choose File, then Open Folder to see your files down the side, and pick from MarkText’s own themes instead.",
            sources: [
              ["MarkText’s guide", "https://marktext.me/docs/basics"],
              [
                "MarkText’s guide",
                "https://marktext.me/docs/key-bindings-macos",
              ],
              ["MarkText’s guide", "https://marktext.me/docs/themes"],
            ],
          },
        ],
      },
    },
    zettlr: {
      intro:
        "Zettlr is a free Markdown editor for **writing with sources, footnotes and deadlines**. Search across all files lists every match in your chapters, and picking a result opens that chapter at the match.",
      slides: [
        {
          src: "/store-preview/guides/typora/intro-zettlr.webp",
          alt: "Zettlr with four chapters on the left, Hokusai’s Great Wave in the first one, and a table of contents on the right",
        },
        {
          src: "/store-preview/guides/typora/search-zettlr.webp",
          alt: "Zettlr with six matches for “mountain” across four files, beside an open chapter",
        },
        {
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export menu open over a chapter, set to HTML",
        },
      ],
      review: {
        clip: zettlrSearchClip,
        intro:
          "Zettlr is **the stronger choice for theses, books and cited work**, though it takes more setup and leaves some Markdown symbols and tables looking like plain text.",
        good: [
          "**A folder can become a book.** Zettlr says you can keep each chapter in its own file, turn the folder into a project, and save them in order as one finished document.",
          "**You can cite a source as you write.** Zettlr says typing @ and part of a name brings up matching entries from a library you connect from Zotero.",
          "**Word export needs no extra installation.** Zettlr says it includes Pandoc, the tool you’d have to install separately for Typora, and can also turn Word documents into Markdown.",
        ],
        bad: [
          "**A PDF laid out like a printed paper takes extra setup.** Zettlr makes a simple PDF on its own, and says you usually need a free program called LaTeX for print-style layout.",
          "**It takes some learning.** Citations, projects and export profiles each have their own settings. If all you want is a page to write on, that’s a lot to walk past.",
          "**A table can look unfinished.** Some tables showed as plain text on Linux.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "entirely using Zettlr and pandoc",
            text: "I am not the primary intended audience, but I wrote my last sci-fi novel (The Grandmaster's Gamble) entirely using Zettlr and pandoc.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326193",
          },
          {
            kind: "bad",
            emphasis: "always crashing when markdown changes behind the scenes",
            text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47883809",
          },
          {
            kind: "bad",
            emphasis:
              "not being able to open other directories than /Documents",
            text: "Only complaint I had was not being able to open other directories than /Documents. But I learned access can be given with Flatseal.",
            source: "Flathub, 2025",
            url: "https://flathub.org/apps/com.zettlr.Zettlr",
          },
          {
            kind: "good",
            emphasis: "really good tool for scientific note taking",
            text: "All in all I think it is a really good tool for scientific note taking or as a Zettelkasten, although I'm using it less these days since I quit my PhD.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41326879",
          },
        ],
        questions: [
          {
            q: "How close is Zettlr’s view to Typora’s?",
            a: "**Not as seamless.** You can choose which elements display in finished form, but some symbols stay visible and a picture sized with an HTML tag appears as code.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/editor/appearance.html",
              ],
            ],
          },
          {
            q: "Do you need LaTeX to export from Zettlr?",
            a: "**Only for print-style PDFs.** You write in ordinary Markdown and can save to Word, a web page or a simple PDF on its own. For a PDF laid out like a printed paper, you usually need LaTeX.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
              ],
            ],
          },
          {
            q: "How well does Zettlr stay in sync with Zotero?",
            a: "**Well, once you add Better BibTeX.** Choose “Keep updated” when exporting your Zotero library with that free plugin, and Zettlr notices when the file changes. Without it, you’d export again after every new source.",
            sources: [
              [
                "Zettlr’s guide",
                "https://docs.zettlr.com/en/guides/reference-manager-integration.html",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I open my Typora folder in MarkText or Zettlr?",
    table: {
      takeaway:
        "Markdown files move; **themes and some table details do not come along unchanged**.",
      caption:
        "Keep a backup and check how tables look after you reopen the file.",
      columns: ["Markdown folder", "Tables", "What to expect"],
      rows: [
        {
          app: "MarkText",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Extra cells at risk" },
            "Choose File, then Open Folder. Typora’s themes won’t come along. Formatted view hid extra table cells and **erased them on save; source view kept them intact**.",
          ],
        },
        {
          app: "Zettlr",
          cells: [
            { status: "verified", text: "Opens the folder" },
            { status: "partial", text: "Some tables look like code" },
            "Check tables before you share a document. In one file, Zettlr showed HTML tags such as <table> as text before and after a heading edit.",
          ],
        },
      ],
    },
    body: "Saving a Word file from MarkText takes extra setup: install Pandoc and switch on its menu in settings. **Wide tables can lose extra cells on save.**",
    evidence: {
      label: "MarkText’s guide",
      href: "https://marktext.me/docs/basics",
    },
  },
  outside: [
    {
      id: "marktext",
      name: "MarkText",
      icon: "marktext.png",
      href: "https://marktext.me",
      action: "Visit MarkText",
    },
    {
      id: "zettlr",
      name: "Zettlr",
      icon: "zettlr.png",
      href: "https://www.zettlr.com",
      action: "Visit Zettlr",
    },
  ],
};
